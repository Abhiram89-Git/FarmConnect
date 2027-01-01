const { text, fail, requirePhone } = require('./account');
const { transaction } = require('./database');

function amount(value) {
  if (!Number.isFinite(value) || value <= 0 || value > 1000000 || Math.round(value * 100) / 100 !== value) {
    fail(400, 'Enter a positive amount up to 1000000 with at most two decimals.');
  }
  return value;
}

module.exports = function registerRequests(app, db, requireUser, profile) {
  if (!db.postgres) db.exec(`
    CREATE TABLE IF NOT EXISTS buyer_requests (
      id INTEGER PRIMARY KEY, buyer INTEGER NOT NULL REFERENCES users(id), crop TEXT NOT NULL,
      district TEXT NOT NULL, state TEXT NOT NULL, kg REAL NOT NULL CHECK (kg>0),
      price REAL NOT NULL CHECK (price>0), closed INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS crop_offers (
      id INTEGER PRIMARY KEY, request INTEGER NOT NULL REFERENCES buyer_requests(id),
      seller INTEGER NOT NULL REFERENCES users(id), price REAL NOT NULL CHECK (price>0),
      revision INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL CHECK (status IN ('buyer','seller','accepted','declined')),
      UNIQUE(request,seller)
    )`);

  const members = [requireUser, requirePhone, profile];
  app.get('/api/requirements', ...members, async (req, res) => {
    const me = req.user.id;
    const rows = await db.prepare(`SELECT r.*, b.name, o.id AS offer, o.price AS bid, o.revision,
      o.status, s.name AS grower,
      CASE WHEN o.status='accepted' THEN CASE WHEN r.buyer=? THEN s.phone ELSE b.phone END END AS phone
      FROM buyer_requests r JOIN users b ON b.id=r.buyer
      LEFT JOIN crop_offers o ON o.request=r.id AND (r.buyer=? OR o.seller=?)
        AND o.seller IN (SELECT id FROM users WHERE "suspendedAt" IS NULL)
      LEFT JOIN users s ON s.id=o.seller
      WHERE b."suspendedAt" IS NULL
      AND (r.closed=0 OR r.buyer=? OR o.seller=?)
      ORDER BY r.closed, r.id DESC, o.id DESC`).all(me, me, me, me, me);
    const requests = new Map();
    for (const { offer, bid, revision, status, grower, phone, ...request } of rows) {
      if (!requests.has(request.id)) requests.set(request.id, { ...request, offers: [] });
      if (offer) requests.get(request.id).offers.push({ id: offer, price: bid, revision, status, grower, phone });
    }
    res.set('Cache-Control', 'private, no-store').json([...requests.values()]);
  });

  app.post('/api/requirements', ...members, async (req, res) => {
    const { id, state, district } = req.user;
    const { crop, kg, price } = req.body;
    const row = await db.prepare(`INSERT INTO buyer_requests(buyer,crop,state,district,kg,price)
      VALUES(?,?,?,?,?,?) RETURNING id`).get(id, text(crop, 'crop'), state, district, amount(kg), amount(price));
    res.status(201).json(row);
  });

  app.post('/api/requirements/:id', ...members, async (req, res) => {
    const { action, price, offer, revision } = req.body;
    const me = req.user.id;
    const stale = () => fail(409, 'Request or offer changed. Refresh the board.');
    if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(Number(req.params.id))) fail(400, 'Invalid request.');
    await transaction(db, 'market', async tx => {
      const row = await tx.prepare(`SELECT r.id,r.buyer FROM buyer_requests r JOIN users b ON b.id=r.buyer
        WHERE r.id=? AND r.closed=0 AND b."suspendedAt" IS NULL`).get(req.params.id);
      if (!row) stale();
      const buyer = row.buyer === me;
      if (action === 'offer' && !buyer) {
        const result = await tx.prepare(`INSERT INTO crop_offers(request,seller,price,status)
          VALUES(?,?,?,'buyer') ON CONFLICT(request,seller) DO NOTHING`).run(row.id, me, amount(price));
        if (!result.changes) stale();
        return;
      }
      if (action === 'close' && buyer) {
        await tx.prepare('UPDATE buyer_requests SET closed=1 WHERE id=?').run(row.id);
        return;
      }
      if (!Number.isSafeInteger(offer) || !['counter','accept','decline'].includes(action)) fail(400, 'Invalid request.');
      const current = await tx.prepare(`SELECT o.* FROM crop_offers o JOIN users s ON s.id=o.seller
        WHERE o.request=? AND o.id=? AND s."suspendedAt" IS NULL`).get(row.id, offer);
      if (!current || (!buyer && current.seller !== me)) fail(403, 'Not a participant.');
      if (revision !== current.revision || !['buyer','seller'].includes(current.status)) stale();
      if (action !== 'decline' && current.status !== (buyer ? 'buyer' : 'seller')) stale();
      let status = 'declined';
      if (action === 'counter') status = buyer ? 'seller' : 'buyer';
      if (action === 'accept') {
        await tx.prepare('UPDATE buyer_requests SET closed=1 WHERE id=?').run(row.id);
        status = 'accepted';
      }
      await tx.prepare('UPDATE crop_offers SET price=?,status=?,revision=revision+1 WHERE id=?')
        .run(action === 'counter' ? amount(price) : current.price, status, offer);
    });
    res.json({ ok: true });
  });
};
