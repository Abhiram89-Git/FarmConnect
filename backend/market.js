const { text, fail, requireAdmin, requirePhone, requireSignedIn } = require('./account');
const { photoUpload, sendPhoto } = require('./photos');
const { crops } = require('./crops');
const { districtName } = require('./telangana');
const { transaction } = require('./database');
const { validDate } = require('./dates');

const visibleListings = `FROM listings l JOIN users u ON u.id=l."ownerId"
  WHERE u."suspendedAt" IS NULL AND l.active=1 AND (l.kind='crop' OR l.unit IN ('acre','hour'))`;
const listingQuery = `SELECT l.id, l.kind, l.title, l.description, l.state, l.district,
  l.quantity, l.price, l.unit, l.machine, l.crop, CASE WHEN l.photo IS NOT NULL THEN 1 ELSE 0 END AS "hasPhoto", l."ownerId", u.name "ownerName",
  CASE WHEN u.phone IS NOT NULL THEN 1 ELSE 0 END AS "phoneAccount",
  CASE WHEN u."profilePhoto" IS NOT NULL THEN 1 ELSE 0 END AS "hasOwnerPhoto" ${visibleListings}`;

function today() {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
}

function profile(req, res, next) {
  if (!req.user.name) fail(403, 'Complete your profile before posting or booking.');
  next();
}

function kindOf(kind) {
  if (!['crop', 'equipment'].includes(kind)) fail(400, 'Choose crop or equipment.');
  return kind;
}

module.exports = function registerMarket(app, db, requireUser) {
  require('./buyer-requests')(app, db, requireUser, profile);
  if (!db.postgres) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS listings (
        id INTEGER PRIMARY KEY, ownerId INTEGER NOT NULL REFERENCES users(id),
        kind TEXT NOT NULL CHECK(kind IN ('crop','equipment')), title TEXT NOT NULL,
        description TEXT NOT NULL, state TEXT NOT NULL, district TEXT NOT NULL,
        price REAL NOT NULL CHECK(price>0), quantity TEXT NOT NULL, unit TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1
      );
      CREATE INDEX IF NOT EXISTS listing_kind ON listings(kind,active);
      CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY, listingId INTEGER NOT NULL REFERENCES listings(id),
        requesterId INTEGER NOT NULL REFERENCES users(id), startDate TEXT NOT NULL, endDate TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','cancelled'))
      );
      CREATE INDEX IF NOT EXISTS schedule ON bookings(listingId,status,startDate,endDate);
    `);
    const fields = db.prepare('PRAGMA table_info(listings)').all().map(column => column.name);
    if (!fields.includes('machine')) db.exec('ALTER TABLE listings ADD COLUMN machine TEXT');
    if (!fields.includes('crop')) db.exec('ALTER TABLE listings ADD COLUMN crop TEXT');
    if (!fields.includes('photo')) db.exec('ALTER TABLE listings ADD COLUMN photo BLOB');
    const columns = db.prepare('PRAGMA table_info(bookings)').all().map(column => column.name);
    if (!columns.includes('acres')) db.exec('ALTER TABLE bookings ADD COLUMN acres REAL');
    if (!columns.includes('hours')) db.exec('ALTER TABLE bookings ADD COLUMN hours REAL');
    if (!columns.includes('location')) db.exec('ALTER TABLE bookings ADD COLUMN location TEXT');
    if (!columns.includes('total')) db.exec('ALTER TABLE bookings ADD COLUMN total REAL');
  }
  const listing = `${listingQuery} AND l.id=?`;
  const conflict = `SELECT 1 FROM bookings WHERE "listingId"=? AND status='approved'
    AND "startDate"<=? AND "endDate">=?`;
  const position = db.postgres ? 'strpos' : 'instr';
  app.get('/api/admin/growth', requireUser, requireAdmin, async (req, res) => {
    const end = Date.parse(`${today()}T00:00:00+05:30`);
    const week = 7 * 86400000;
    const activity = await db.prepare(`SELECT
      COUNT(*) FILTER (WHERE l.kind='crop') AS crops,
      COUNT(DISTINCT l."ownerId") FILTER (WHERE l.kind='crop') AS growers,
      COUNT(*) FILTER (WHERE l.kind='equipment') AS services,
      COUNT(*) FILTER (WHERE l.kind='equipment' AND l.id IN
        (SELECT "listingId" FROM bookings WHERE status IN ('pending','approved'))) AS requested,
      (SELECT COUNT(*) FROM product_reviews WHERE status='approved') AS reviews
      ${visibleListings}`).get();
    const orders = await db.prepare(`SELECT
      COUNT(*) FILTER (WHERE "placedAt">=?) AS recent,
      COUNT(*) FILTER (WHERE "placedAt"<?) AS previous,
      COUNT(DISTINCT "buyerId") FILTER (WHERE "placedAt">=?) AS buyers,
      COUNT(DISTINCT "productId") FILTER (WHERE "placedAt">=?) AS products
      FROM dealer_orders WHERE "placedAt">=? AND "placedAt"<? AND status<>'cancelled'`)
      .get(end - week, end - week, end - week, end - week, end - 2 * week, end);
    res.set('Cache-Control', 'private, no-store').json({ activity, orders });
  });
  app.get('/api/suggestions', async (req, res) => {
    const query = text(req.query.q, 'search', 150);
    const state = text(req.query.state, 'state', 80, true);
    const district = text(req.query.district, 'district', 80, true);
    res.json(await db.prepare(`SELECT title, kind FROM listings
      WHERE active=1 AND "ownerId" IN (SELECT id FROM users WHERE "suspendedAt" IS NULL)
      AND (kind='crop' OR unit IN ('acre','hour')) AND ${position}(lower(title), lower(?))>0
      AND ${position}(lower(state), lower(?))>0 AND ${position}(lower(district), lower(?))>0
      GROUP BY title, kind ORDER BY ${position}(lower(title), lower(?)), lower(title) LIMIT 5`).all(query, state, district, query));
  });
  app.get('/api/listings', async (req, res) => {
    const { kind, q, state, district, id } = req.query;
    if (id !== undefined) {
      if (typeof id !== 'string' || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) fail(400, 'Invalid listing ID.');
      return res.json(await db.prepare(`${listing} AND l.kind=?`).all(Number(id), kindOf(kind)));
    }
    const rows = await db.prepare(`${listingQuery} AND l.kind=?
      AND ${position}(lower(l.title || ' ' || l.description || ' ' || u.name || ' ' || l.district || ' ' || l.state),lower(?))>0
      AND ${position}(lower(l.state),lower(?))>0 AND ${position}(lower(l.district),lower(?))>0 ORDER BY l.id DESC`)
      .all(kindOf(kind), text(q, 'search', 150, true), text(state, 'state', 80, true), text(district, 'district', 80, true));
    res.json(rows);
  });
  app.get('/api/businesses/:id', async (req, res) => {
    if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(Number(req.params.id))) fail(400, 'Invalid ID.');
    const listings = await db.prepare(`SELECT l.id,l.kind,l.title,l.district,l.state,l.price,l.unit,
      u.name, CASE WHEN u."profilePhoto" IS NOT NULL THEN 1 ELSE 0 END AS "hasPhoto"
      ${visibleListings} AND l."ownerId"=? ORDER BY l.id DESC`).all(req.params.id);
    if (!listings.length) fail(404, 'Listing unavailable.');
    const { accepted } = await db.prepare(`SELECT COUNT(*) AS accepted FROM crop_offers o
      JOIN buyer_requests r ON r.id=o.request WHERE o.status='accepted' AND (o.seller=? OR r.buyer=?)`)
      .get(req.params.id, req.params.id);
    const { name, hasPhoto } = listings[0];
    res.json({ name, hasPhoto, accepted, listings: listings.map(({ name, hasPhoto, ...item }) => item) });
  });
  app.get('/api/listings/:id/owner-photo', async (req, res) => {
    sendPhoto(res, await db.prepare(`SELECT u."profilePhoto" AS photo ${visibleListings} AND l.id=?`).get(req.params.id));
  });
  app.get('/api/listings/:id/photo', async (req, res) => {
    sendPhoto(res, await db.prepare(`SELECT l.photo ${visibleListings} AND l.id=?`).get(req.params.id));
  });
  app.post('/api/listings', requireUser, requirePhone, profile, photoUpload, async (req, res) => {
    const { kind, title, description, state, district, price, unit, quantity } = req.body;
    kindOf(kind);
    const crop = req.body.crop ?? null;
    if (kind !== 'crop' && crop !== null) fail(400, 'Only crop listings accept crop categories.');
    if (crop !== null && crop !== 'other' && !crops.includes(crop)) fail(400, 'Invalid crop category.');
    if (!Number.isFinite(price) || price <= 0 || price > 1e9 || Math.abs(Math.round(price * 100) / 100 - price) > 1e-8) {
      fail(400, 'Enter a positive price in rupees with up to two decimal places.');
    }
    if (kind === 'equipment' && (!['acre', 'hour'].includes(unit) || Math.round(price * 100) / 100 !== price)) {
      fail(400, 'Enter a service rate per acre or hour with up to two decimal places.');
    }
    const machine = kind === 'equipment' ? text(req.body.machine, 'tool', 40) : null;
    const amount = kind === 'equipment' ? '1' : text(quantity, 'quantity', 30);
    if (!/^\d+(\.\d+)?$/.test(amount) || Number(amount) <= 0) fail(400, 'Enter a positive quantity.');
    let created;
    await transaction(db, 'market', async db => {
      if (kind === 'equipment' && !req.user.operatorRegisteredAt) {
        if (req.body.operatorConsent !== true) fail(400, 'Confirm operator registration before publishing a service.');
        await db.prepare('UPDATE users SET "operatorRegisteredAt"=? WHERE id=? AND "operatorRegisteredAt" IS NULL')
          .run(Date.now(), req.user.id);
      }
      const result = await db.prepare(`INSERT INTO listings("ownerId",kind,title,description,state,district,price,quantity,unit,machine,crop,photo)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`).get(req.user.id, kind, text(title, 'title', 120), text(description, 'description', 1500, true),
        text(state, 'state'), districtName(state.trim(), text(district, 'district')), price, amount, text(unit, 'unit', 30), machine, crop, req.body.photo ?? null);
      created = await db.prepare(listing).get(result.id);
      if (!created) fail(409, 'Listing unavailable. Refresh your account.');
      if (kind === 'equipment') {
        created.operatorRegisteredAt = (await db.prepare('SELECT "operatorRegisteredAt" FROM users WHERE id=?').get(req.user.id)).operatorRegisteredAt;
      }
    });
    res.status(201).json(created);
  });
  app.get('/api/listings/:id/contact', requireUser, async (req, res) => {
    const owner = await db.prepare(`SELECT u.name,u.phone FROM listings l JOIN users u ON u.id=l."ownerId"
      WHERE l.id=? AND u."suspendedAt" IS NULL AND l.active=1 AND l.kind='crop'`).get(req.params.id);
    if (!owner) fail(404, 'Listing unavailable.');
    res.json(owner);
  });
  app.delete('/api/listings/:id', requireUser, async (req, res) => {
    await transaction(db, 'market', async db => {
      const item = await db.prepare(listing).get(req.params.id);
      if (!item || item.ownerId !== req.user.id) fail(403, 'Only the owner can remove this listing.');
      if (await db.prepare(conflict).get(item.id, '9999-12-31', today())) fail(409, 'An approved booking is still active.');
      await db.prepare('UPDATE listings SET active=0 WHERE id=?').run(item.id);
      await db.prepare(`UPDATE bookings SET status='rejected' WHERE "listingId"=? AND status='pending'`).run(item.id);
    });
    res.json({ ok: true });
  });
  app.get('/api/bookings', requireSignedIn, async (req, res) => {
    res.json(await db.prepare(`SELECT b.*,l.title,l.price,l.unit,l.machine,l."ownerId",o.name "ownerName",r.name "requesterName",
      CASE WHEN b.status='approved' THEN CASE WHEN l."ownerId"=? THEN r.phone ELSE o.phone END END phone
      FROM bookings b JOIN listings l ON b."listingId"=l.id JOIN users o ON l."ownerId"=o.id
      JOIN users r ON b."requesterId"=r.id WHERE l."ownerId"=? OR b."requesterId"=? ORDER BY b.id DESC`)
      .all(req.user.id, req.user.id, req.user.id));
  });
  app.post('/api/bookings', requireUser, requirePhone, profile, async (req, res) => {
    const { listingId, startDate, acres, hours } = req.body;
    if (!Number.isSafeInteger(listingId) || !validDate(startDate) || startDate < today() ||
        (req.body.endDate !== undefined && req.body.endDate !== startDate)) fail(400, 'Choose one service date from today onwards.');
    const location = text(req.body.location, 'farm location', 240);
    let total;
    await transaction(db, 'market', async db => {
      const item = await db.prepare(listing).get(listingId);
      if (!item || item.kind !== 'equipment') fail(404, 'Equipment unavailable.');
      if (item.ownerId === req.user.id) fail(403, 'You cannot book your own service.');
      const amount = item.unit === 'hour' ? hours : acres;
      if ((hours !== undefined && acres !== undefined) || !Number.isFinite(amount) ||
          amount <= 0 || Math.round(amount * 100) / 100 !== amount) {
        fail(400, `Enter positive ${item.unit}s only, with up to two decimal places.`);
      }
      const hundredths = Math.round(amount * 100);
      const charge = Math.round(item.price * 100) * hundredths;
      if (!Number.isSafeInteger(charge) || charge < 50) fail(400, 'Service total is outside the supported range.');
      total = Math.round(charge / 100) / 100;
      if (await db.prepare(`SELECT 1 FROM bookings WHERE "listingId"=? AND "requesterId"=? AND "startDate"=?
        AND lower(location)=lower(?) AND status IN ('pending','approved')`)
        .get(listingId, req.user.id, startDate, location)) fail(409, 'Already requested.');
      await db.prepare('INSERT INTO bookings("listingId","requesterId","startDate","endDate",acres,hours,location,total) VALUES(?,?,?,?,?,?,?,?)')
        .run(listingId, req.user.id, startDate, startDate, acres ?? null, hours ?? null, location, total);
    });
    res.status(201).json({ ok: true, total });
  });
  app.patch('/api/bookings/:id', requireSignedIn, async (req, res) => {
    const { status } = req.body;
    if (!['approved', 'rejected', 'cancelled'].includes(status)) fail(400, 'Invalid booking status.');
    await transaction(db, 'market', async db => {
      const b = await db.prepare(`SELECT b.*, l."ownerId", l.unit FROM bookings b JOIN listings l ON l.id=b."listingId" WHERE b.id=?`)
        .get(req.params.id);
      if (!b) fail(404, 'Booking not found.');
      const cancelling = status === 'cancelled';
      if ((cancelling ? b.requesterId : b.ownerId) !== req.user.id) fail(403, 'Not your booking action.');
      if (b.status !== 'pending' && !(cancelling && b.status === 'approved' && b.endDate >= today())) {
        fail(409, 'Booking status already changed.');
      }
      if (status === 'approved' && b.startDate < today()) fail(409, 'Date has passed.');
      if (status === 'approved' && b.unit === 'day') {
        if (await db.prepare(conflict).get(b.listingId, b.endDate, b.startDate)) fail(409, 'Dates unavailable.');
        await db.prepare(`UPDATE bookings SET status='rejected' WHERE id<>? AND "listingId"=? AND status='pending'
          AND "startDate"<=? AND "endDate">=?`).run(b.id, b.listingId, b.endDate, b.startDate);
      }
      await db.prepare('UPDATE bookings SET status=? WHERE id=?').run(status, b.id);
    });
    res.json({ ok: true });
  });
};
