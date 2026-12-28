const { fail, text, requirePhone, requireAdmin, requireSignedIn } = require('./account');
const { photoUpload, sendPhoto } = require('./photos');
const { labelCrops } = require('./crops');
const registerDealerOrders = require('./dealer-orders');
const { transaction } = require('./database');
const coverage = require('./launch-coverage');
const { districts } = require('./telangana');

function withCrops(row) {
  return { ...row, crops: JSON.parse(row.crops) };
}

const pinPattern = /^[1-9]\d{5}$/;
const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

function dealerDetails(row) {
  const daysLeft = (Date.parse(row.expiry) - Date.parse(today())) / 86400000;
  return { ...row, pins: JSON.parse(row.pins), expired: daysLeft < 0, daysLeft };
}

function deliveryPins(pins) {
  if (!Array.isArray(pins) || !pins.length || pins.length > 50 ||
      pins.some(pin => typeof pin !== 'string' || !pinPattern.test(pin))) fail(400, 'Provide 1 to 50 six-digit delivery PIN codes.');
  return JSON.stringify([...new Set(pins)]);
}

function validateStock({ price, quantity }) {
  if (!Number.isSafeInteger(price) || price < 1 || price > 1000000 ||
      !Number.isSafeInteger(quantity) || quantity < 0 || quantity > 1000000) {
    fail(400, 'Enter a whole rupee price and a non-negative stock count up to 1000000.');
  }
}

module.exports = function registerDealers(app, db, requireUser, checkoutEnabled = false) {
  const { reviewEnabled } = app.locals;
  if (!db.postgres) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS dealers (
        id INTEGER PRIMARY KEY, userId INTEGER UNIQUE NOT NULL REFERENCES users(id),
        shop TEXT NOT NULL, address TEXT NOT NULL, kind TEXT NOT NULL,
        licence TEXT NOT NULL, authority TEXT NOT NULL, expiry TEXT NOT NULL,
        pins TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
        revision INTEGER NOT NULL DEFAULT 1, reviewedBy INTEGER REFERENCES users(id), reviewedAt INTEGER
      );
      CREATE TABLE IF NOT EXISTS dealer_stock (
        id INTEGER PRIMARY KEY, dealerId INTEGER NOT NULL REFERENCES dealers(id),
        name TEXT NOT NULL, pack TEXT NOT NULL, price INTEGER NOT NULL, quantity INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS dealer_stock_owner ON dealer_stock(dealerId);
      CREATE TABLE IF NOT EXISTS product_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT, productId INTEGER NOT NULL REFERENCES dealer_stock(id) ON DELETE CASCADE,
        userId INTEGER NOT NULL REFERENCES users(id), rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
        comment TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', revision INTEGER NOT NULL DEFAULT 1,
        reviewedBy INTEGER REFERENCES users(id), updatedAt INTEGER NOT NULL, UNIQUE(productId,userId)
      );
      CREATE INDEX IF NOT EXISTS product_reviews_status ON product_reviews(status,productId);
    `);
    if (!db.prepare('PRAGMA table_info(dealers)').all().some(column => column.name === 'contactConsentAt')) {
      db.exec('ALTER TABLE dealers ADD COLUMN contactConsentAt INTEGER');
    }
    const columns = db.prepare('PRAGMA table_info(dealer_stock)').all().map(column => column.name);
    if (!columns.includes('archived')) {
      db.exec('ALTER TABLE dealer_stock ADD COLUMN archived INTEGER NOT NULL DEFAULT 0');
    }
    if (!columns.includes('photo')) db.exec('ALTER TABLE dealer_stock ADD COLUMN photo BLOB');
    if (!columns.includes('crops')) db.exec("ALTER TABLE dealer_stock ADD COLUMN crops TEXT NOT NULL DEFAULT '[]'");
  }
  const byUser = 'SELECT * FROM dealers WHERE "userId"=?';
  const pinsTable = db.postgres ? 'json_array_elements_text(d.pins::json)' : 'json_each(d.pins)';
  const isAdmin = user => user.admin === true;
  const active = dealer => dealer?.status === 'approved' && dealer.expiry >= today();
  const ratings = `(SELECT ROUND(AVG(rating),1) FROM product_reviews WHERE "productId"=s.id AND status='approved') AS rating,
    (SELECT COUNT(*) FROM product_reviews WHERE "productId"=s.id AND status='approved') AS "reviewCount"`;
  const publicStock = `FROM dealer_stock s JOIN dealers d ON d.id=s."dealerId"
    JOIN users seller ON seller.id=d."userId" AND seller."suspendedAt" IS NULL
    WHERE d.status='approved' AND d.expiry>=? AND s.quantity>0 AND s.archived=0
    AND EXISTS (SELECT 1 FROM ${pinsTable} WHERE value=?)`;
  const sellerOrders = registerDealerOrders(app, db, requireUser, { checkoutEnabled, publicStock, today, pinPattern, requireAdmin });

  app.get('/api/dealer', requireSignedIn, async (req, res) => {
    const dealer = await db.prepare(byUser).get(req.user.id);
    const stock = dealer ? (await db.prepare(`SELECT id,"dealerId",name,pack,price,quantity,"updatedAt",archived,crops,CASE WHEN photo IS NOT NULL THEN 1 ELSE 0 END AS "hasPhoto",${ratings}
      FROM dealer_stock s WHERE "dealerId"=? ORDER BY id DESC`).all(dealer.id)).map(withCrops) : [];
    res.json({
      dealer: dealer ? { ...dealerDetails(dealer), active: active(dealer) } : null,
      stock, orders: dealer ? await sellerOrders(dealer.id) : [], admin: isAdmin(req.user), reviewEnabled
    });
  });

  app.post('/api/dealer', requireUser, requirePhone, async (req, res) => {
    const { shop, address, kind, licence, authority, expiry, pins } = req.body;
    if (req.body.contactConsent !== true) fail(400, 'Confirm consent for signed-in farmers to contact you.');
    if (!['fertilizer', 'pesticide'].includes(kind)) fail(400, 'Select a licence category.');
    if (typeof expiry !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(expiry) || !Number.isFinite(Date.parse(expiry)) ||
        new Date(expiry).toISOString().slice(0, 10) !== expiry || expiry < today()) fail(400, 'Enter a valid licence expiry date.');
    const values = [req.user.id, text(shop, 'shop'), text(address, 'shop address', 240), kind,
      text(licence, 'licence number'), text(authority, 'issuing authority'), expiry, deliveryPins(pins), Date.now()];
    await transaction(db, 'dealers', async db => {
      const previous = await db.prepare(byUser).get(req.user.id);
      if (previous && previous.status !== 'rejected' && previous.expiry >= today()) fail(409, 'Application already submitted.');
      if (previous) {
        if (await db.prepare(`SELECT 1 FROM dealer_orders WHERE "dealerId"=? AND status IN ('placed','confirmed')`).get(previous.id)) {
          fail(409, 'Cancel outstanding reservations before reapplying.');
        }
        if (req.body.confirmClearStock !== true && await db.prepare('SELECT 1 FROM dealer_stock WHERE "dealerId"=?').get(previous.id)) {
          fail(409, 'Confirm removal of existing stock and reviews before reapplying.');
        }
        await db.prepare('DELETE FROM dealer_stock WHERE "dealerId"=?').run(previous.id);
      }
      await db.prepare(`INSERT INTO dealers("userId",shop,address,kind,licence,authority,expiry,pins,"contactConsentAt") VALUES(?,?,?,?,?,?,?,?,?)
        ON CONFLICT("userId") DO UPDATE SET shop=excluded.shop,address=excluded.address,kind=excluded.kind,
        licence=excluded.licence,authority=excluded.authority,expiry=excluded.expiry,pins=excluded.pins,
        "contactConsentAt"=excluded."contactConsentAt",status='pending',revision=dealers.revision+1,"reviewedBy"=NULL,"reviewedAt"=NULL`).run(...values);
    });
    res.status(201).json({ status: 'pending' });
  });

  app.get('/api/admin/launch', requireUser, requireAdmin, async (req, res) => {
    const { stock, operators, crops, mandi } = await coverage(db);
    const missing = names => districts.filter(name => !names.includes(name));
    res.set('Cache-Control', 'private, no-store').json({
      checkoutEnabled, stock, mandi, districtCount: districts.length,
      missingCrops: missing(crops), missingOperators: missing(operators)
    });
  });

  app.get('/api/admin/overview', requireUser, requireAdmin, async (req, res) => {
    res.json(await db.prepare(`SELECT
      (SELECT COUNT(*) FROM users) AS accounts,
      (SELECT COUNT(*) FROM dealers d JOIN users u ON u.id=d."userId"
        WHERE u."suspendedAt" IS NULL AND d.status='approved' AND d.expiry>=?) AS "activeDealers",
      (SELECT COUNT(*) FROM dealers WHERE status='pending') AS "pendingDealers",
      (SELECT COUNT(*) FROM dealer_orders) AS "dealerOrders",
      (SELECT COUNT(*) FROM demo_orders) AS "demoOrders"`).get(today()));
  });
  app.get('/api/admin/users', requireUser, requireAdmin, async (req, res) => {
    const { provider = 'all', page = '1' } = req.query;
    const query = text(req.query.q, 'search', 80, true);
    if (!['all', 'google', 'phone'].includes(provider)) fail(400, 'Invalid sign-in method.');
    if (typeof page !== 'string' || !/^[1-9]\d{0,8}$/.test(page)) fail(400, 'Invalid page.');
    const conditions = [];
    const args = [];
    if (provider !== 'all') conditions.push(provider === 'google' ? 'phone IS NULL' : 'phone IS NOT NULL');
    if (query) {
      const pattern = `%${query.replace(/[!%_]/g, '!$&')}%`;
      conditions.push(`(LOWER(name) LIKE LOWER(?) ESCAPE '!' OR LOWER(district) LIKE LOWER(?) ESCAPE '!'
        OR LOWER(state) LIKE LOWER(?) ESCAPE '!')`);
      args.push(pattern, pattern, pattern);
    }
    const size = 10;
    const rows = await db.prepare(`SELECT id, name, district, state, phone, "googleId", "suspendedAt",
      CASE WHEN phone IS NULL THEN 'google' ELSE 'phone' END AS provider
      FROM users ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY id DESC LIMIT ? OFFSET ?`).all(...args, size + 1, (Number(page) - 1) * size);
    const users = rows.slice(0, size).map(({ phone, googleId, ...profile }) => ({
      ...profile, admin: app.locals.isAdminAccount({ phone, googleId })
    }));
    res.set('Cache-Control', 'no-store').json({ users, hasMore: rows.length > size });
  });
  app.get('/api/dealer/reviews', requireUser, requireAdmin, async (req, res) => {
    const { status } = req.query;
    if (status !== undefined && !['pending', 'approved', 'rejected'].includes(status)) fail(400, 'Invalid dealer status.');
    const rows = await db.prepare(`SELECT d.*,u.name,u.phone FROM dealers d JOIN users u ON u.id=d."userId"
      WHERE d."userId"<>? AND ${status ? 'd.status=?' : "d.status<>'rejected'"}
      ORDER BY d.status DESC,d.id`).all(req.user.id, ...(status ? [status] : []));
    res.set('Cache-Control', 'no-store').json(rows.map(dealerDetails));
  });
  app.patch('/api/dealer/reviews/:id', requireUser, requireAdmin, async (req, res) => {
    const { status, revision, checks } = req.body;
    if (status === 'approved' && !(checks?.identity === true && checks.licence === true && checks.scope === true)) {
      fail(400, 'Complete all manual licence checks before approving.');
    }
    if (!['approved', 'rejected'].includes(status) || !Number.isSafeInteger(revision)) fail(400, 'Invalid review.');
    const result = await transaction(db, 'dealers', db => db.prepare(`UPDATE dealers SET status=?,"reviewedBy"=?,"reviewedAt"=?,revision=revision+1
      WHERE id=? AND "userId"<>? AND revision=? AND status<>'rejected'
      AND (?='rejected' OR (status='pending' AND expiry>=?))`)
      .run(status, req.user.id, Date.now(), req.params.id, req.user.id, revision, status, today()));
    if (!result.changes) fail(409, 'Application changed or expired. Refresh the review list.');
    res.json({ status });
  });

  async function checkDealer(db, req) {
    req.dealer = await db.prepare(byUser).get(req.user.id);
    if (!active(req.dealer)) fail(403, 'An approved, current licence is required.');
  }
  async function requireDealer(req, res, next) {
    await checkDealer(db, req);
    next();
  }
  function dealerWrite(action, status = 200) {
    return async (req, res) => {
      const result = await transaction(db, 'dealers', async db => {
        await checkDealer(db, req);
        return action(db, req);
      });
      res.status(status).json(result);
    };
  }
  app.put('/api/dealer/pins', requireUser, dealerWrite(async (db, req) => {
    await db.prepare('UPDATE dealers SET pins=?,revision=revision+1 WHERE id=?').run(deliveryPins(req.body.pins), req.dealer.id);
    return { ok: true };
  }));
  const stockWrite = [requireUser, requireDealer, photoUpload];
  app.post('/api/dealer/stock', stockWrite, dealerWrite(async (db, req) => {
    const { name, pack, price, quantity } = req.body;
    validateStock(req.body);
    return db.prepare(`INSERT INTO dealer_stock("dealerId",name,pack,price,quantity,"updatedAt",photo,crops)
      VALUES (?,?,?,?,?,?,?,?) RETURNING id`).get(req.dealer.id, text(name, 'product'), text(pack, 'pack', 40), price, quantity,
        Date.now(), req.body.photo ?? null, labelCrops(req.body.crops ?? []));
  }, 201));
  app.patch('/api/dealer/stock/:id', stockWrite, dealerWrite(async (db, req) => {
    const item = await db.prepare('SELECT id,name,pack,price,quantity,archived FROM dealer_stock WHERE id=? AND "dealerId"=?').get(req.params.id, req.dealer.id);
    if (!item) fail(404, 'Product not found.');
    const { name = item.name, pack = item.pack, price = item.price, quantity = item.quantity, archived = Boolean(item.archived) } = req.body;
    if (req.body.quantity !== undefined && (checkoutEnabled || req.body.previousQuantity !== undefined) &&
        req.body.previousQuantity !== item.quantity) fail(409, 'Stock changed. Refresh the dashboard before updating.');
    const reserved = (await db.prepare(`SELECT SUM(quantity) AS count FROM dealer_orders
      WHERE "productId"=? AND status IN ('placed','confirmed')`).get(item.id)).count;
    if (reserved && (name !== item.name || pack !== item.pack || quantity + reserved > 1000000)) {
      fail(409, 'Keep the original product and pack and allow space for reserved stock.');
    }
    if (typeof archived !== 'boolean') fail(400, 'Invalid archive setting.');
    validateStock({ price, quantity });
    const product = text(name, 'product'), size = text(pack, 'pack', 40);
    if ((product !== item.name || size !== item.pack) && await db.prepare('SELECT 1 FROM product_reviews WHERE "productId"=?').get(item.id)) {
      fail(409, 'This product has reviews. Archive it and add a new product to change its name or pack.');
    }
    const labels = req.body.crops === undefined ? null : labelCrops(req.body.crops);
    await db.prepare(`UPDATE dealer_stock SET name=?,pack=?,price=?,quantity=?,archived=?,"updatedAt"=?,crops=COALESCE(?,crops),
      photo=CASE WHEN ?=1 THEN ? ELSE photo END WHERE id=? AND "dealerId"=?`)
      .run(product, size, price, quantity, Number(archived), Date.now(), labels, Number(req.body.photo !== undefined),
        req.body.photo ?? null, item.id, req.dealer.id);
    return { ok: true };
  }));
  function requirePin(req, res, next) {
    if (typeof req.query.pin !== 'string' || !pinPattern.test(req.query.pin)) fail(400, 'Enter a valid delivery PIN code.');
    next();
  }
  app.get('/api/dealer/stock/:id/photo', requireUser, requireDealer, async (req, res) => {
    sendPhoto(res, await db.prepare('SELECT photo FROM dealer_stock WHERE "dealerId"=? AND id=?').get(req.dealer.id, req.params.id));
  });
  app.get('/api/dealer-products/:id/photo', requirePin, async (req, res) => {
    sendPhoto(res, await db.prepare(`SELECT s.photo ${publicStock} AND s.id=?`).get(today(), req.query.pin, req.params.id));
  });
  const productList = `SELECT s.id,s.name,s.pack,s.price,s.quantity,s."updatedAt",s.crops,CASE WHEN s.photo IS NOT NULL THEN 1 ELSE 0 END AS "hasPhoto",d.shop,d.kind,d.id AS "dealerId",d."userId" AS "sellerId",
    ${ratings}
    ${publicStock}`;
  app.get('/api/dealer-products', requirePin, async (req, res) => {
    res.json((await db.prepare(`${productList} ORDER BY s."updatedAt" DESC,s.id DESC`).all(today(), req.query.pin)).map(publicItem(req.user)));
  });
  function publicItem(user) {
    return ({ sellerId, ...row }) => ({ ...withCrops(row), checkoutEnabled: checkoutEnabled && sellerId !== user?.id });
  }
  app.get('/api/dealers/:id', requirePin, async (req, res) => {
    const products = await db.prepare(`${productList} AND d.id=? ORDER BY s.name`).all(today(), req.query.pin, req.params.id);
    if (!products.length) fail(404, 'No stock available from this dealer for this PIN.');
    const { shop, kind } = products[0];
    res.json({ shop, kind, products: products.map(publicItem(req.user)) });
  });
  app.get('/api/dealer-products/:id/contact', requireUser, requirePin, async (req, res) => {
    const contact = await db.prepare(`SELECT (SELECT phone FROM users WHERE id=d."userId") AS phone
      ${publicStock} AND s.id=?`).get(today(), req.query.pin, req.params.id);
    if (!contact) fail(404, 'Product no longer available here.');
    res.json(contact);
  });

  async function checkProduct(db, req) {
    const product = await db.prepare(`SELECT s.id,d."userId" ${publicStock} AND s.id=?`).get(today(), req.query.pin, req.params.id);
    if (!product) fail(404, 'Product no longer available here.');
    req.product = product;
  }
  async function visibleProduct(req, res, next) {
    await checkProduct(db, req);
    next();
  }
  app.get('/api/dealer-products/:id/reviews', requirePin, visibleProduct, async (req, res) => {
    const reviews = await db.prepare(`SELECT r.rating,r.comment,r."updatedAt",
      CASE WHEN EXISTS (SELECT 1 FROM dealer_orders o
        WHERE o."productId"=r."productId" AND o."buyerId"=r."userId"
          AND o.status='delivered' AND o."deliveredAt"<=r."updatedAt") THEN 1 ELSE 0 END AS "deliveryMatched"
      FROM product_reviews r WHERE r."productId"=? AND r.status='approved' ORDER BY r."updatedAt" DESC,r.id DESC`).all(req.product.id);
    const mine = req.user && await db.prepare('SELECT rating,comment,status FROM product_reviews WHERE "productId"=? AND "userId"=?')
      .get(req.product.id, req.user.id);
    res.json({ reviews, mine: mine || null, canReview: Boolean(req.user && req.user.id !== req.product.userId && !isAdmin(req.user)),
      reviewEnabled });
  });
  app.put('/api/dealer-products/:id/reviews', requireUser, requirePin, async (req, res) => {
    const { rating, comment } = req.body;
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(400, 'Choose a rating from 1 to 5.');
    await transaction(db, 'dealers', async db => {
      await checkProduct(db, req);
      if (req.user.id === req.product.userId || isAdmin(req.user)) fail(403, 'You cannot review this product.');
      await db.prepare(`INSERT INTO product_reviews("productId","userId",rating,comment,"updatedAt") VALUES(?,?,?,?,?)
        ON CONFLICT("productId","userId") DO UPDATE SET rating=excluded.rating,comment=excluded.comment,
        "updatedAt"=excluded."updatedAt",revision=product_reviews.revision+1,status='pending',"reviewedBy"=NULL`)
        .run(req.product.id, req.user.id, rating, text(comment, 'review', 500), Date.now());
    });
    res.json({ status: 'pending' });
  });
  app.get('/api/dealer/moderation', requireUser, requireAdmin, async (req, res) => {
    res.json(await db.prepare(`SELECT r.id,r.revision,r.rating,r.comment,s.name,s.pack,d.shop
      FROM product_reviews r JOIN dealer_stock s ON r."productId"=s.id JOIN dealers d ON d.id=s."dealerId"
      WHERE r.status='pending' AND r."userId"<>? AND d."userId"<>? ORDER BY r."updatedAt"`).all(req.user.id, req.user.id));
  });
  app.patch('/api/dealer/moderation/:id', requireUser, requireAdmin, async (req, res) => {
    const { status, revision } = req.body;
    if (!['approved', 'rejected'].includes(status) || !Number.isSafeInteger(revision)) fail(400, 'Invalid review decision.');
    const result = await db.prepare(`UPDATE product_reviews SET status=?,"reviewedBy"=? WHERE id=? AND revision=?
      AND status='pending' AND "userId"<>? AND "productId" NOT IN (SELECT s.id FROM dealer_stock s JOIN dealers d ON s."dealerId"=d.id WHERE d."userId"=?)`)
      .run(status, req.user.id, req.params.id, revision, req.user.id, req.user.id);
    if (!result.changes) fail(409, 'Review changed. Refresh before moderating.');
    res.json({ status });
  });
};
