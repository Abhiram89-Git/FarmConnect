const { fail, text, requirePhone, requireSignedIn } = require('./account');

const { transaction } = require('./database');

module.exports = function registerDealerOrders(app, db, requireUser, { checkoutEnabled, publicStock, today, pinPattern, requireAdmin }) {
  if (!db.postgres) {
    db.exec(`CREATE TABLE IF NOT EXISTS dealer_orders (
      id INTEGER PRIMARY KEY, buyerId INTEGER NOT NULL REFERENCES users(id),
      dealerId INTEGER NOT NULL REFERENCES dealers(id), productId INTEGER REFERENCES dealer_stock(id) ON DELETE SET NULL,
      requestId TEXT NOT NULL, shop TEXT NOT NULL, name TEXT NOT NULL, pack TEXT NOT NULL,
      price INTEGER NOT NULL, quantity INTEGER NOT NULL, address TEXT NOT NULL, pin TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'placed', placedAt INTEGER NOT NULL, confirmedAt INTEGER,
      dispatchedAt INTEGER, deliveredAt INTEGER, cancelledAt INTEGER, UNIQUE(buyerId,requestId)
    );
    CREATE INDEX IF NOT EXISTS dealer_orders_seller ON dealer_orders(dealerId,id);
    CREATE INDEX IF NOT EXISTS dealer_orders_product ON dealer_orders(productId,status);`);
  }
  const details = `o.id,o.shop,o.name,o.pack,o.price,o.quantity,o.price*o.quantity AS total,
    o.status,o."placedAt",o."confirmedAt",o."dispatchedAt",o."deliveredAt",o."cancelledAt"`;
  const buyers = db.prepare(`SELECT ${details},o.address,o.pin FROM dealer_orders o WHERE "buyerId"=? ORDER BY o.id DESC`);
  const sellers = db.prepare(`SELECT ${details},
    CASE WHEN o.status NOT IN ('cancelled','delivered') THEN o.address END AS address,
    CASE WHEN o.status NOT IN ('cancelled','delivered') THEN o.pin END AS pin,
    CASE WHEN o.status NOT IN ('cancelled','delivered') THEN u.phone END AS phone
    FROM dealer_orders o JOIN users u ON u.id=o."buyerId" WHERE o."dealerId"=? ORDER BY o.id DESC`);
  app.get('/api/dealer-orders', requireSignedIn, async (req, res) => res.json(await buyers.all(req.user.id)));

  app.get('/api/admin/analytics', requireUser, requireAdmin, async (req, res) => {
    const { days = '7' } = req.query;
    if (!['7', '30'].includes(days)) fail(400, 'Invalid analytics period.');
    const day = 86400000;
    const offset = 330 * 60000;
    const now = Date.now();
    const first = Math.floor((now + offset) / day) - Number(days) + 1;
    const start = first * day - offset;
    // Both databases use integer division for epoch milliseconds. Group by India calendar day.
    const rows = await db.prepare(`SELECT (stamp + ${offset}) / ${day} AS bucket,
      COUNT(*) FILTER (WHERE status <> 'demo') AS orders,
      COUNT(*) FILTER (WHERE status = 'demo') AS demos,
      COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled,
      COUNT(*) FILTER (WHERE status = 'delivered') AS delivered,
      SUM(CASE WHEN status = 'delivered' THEN amount ELSE 0 END) AS "deliveredValue"
      FROM (
        SELECT "placedAt" AS stamp, status, price * quantity AS amount
        FROM dealer_orders WHERE "placedAt" BETWEEN ? AND ?
        UNION ALL
        SELECT "createdAt", 'demo', 0 FROM demo_orders WHERE "createdAt" BETWEEN ? AND ?
      ) activity GROUP BY 1`).all(start, now, start, now);
    const daily = Array.from({ length: Number(days) }, (_, i) => ({
      date: new Date((first + i) * day).toISOString().slice(0, 10),
      orders: 0, demos: 0, cancelled: 0, delivered: 0, deliveredValue: 0
    }));
    for (const { bucket, ...counts } of rows) Object.assign(daily[bucket - first], counts);
    res.set('Cache-Control', 'no-store').json({ daily });
  });

  app.get('/api/admin/orders', requireUser, requireAdmin, async (req, res) => {
    const { type, status = 'all', id, page = '1' } = req.query;
    if (!['dealer', 'demo'].includes(type)) fail(400, 'Invalid order type.');
    const demo = type === 'demo';
    const statuses = demo ? ['placed', 'cancelled'] : ['placed', 'confirmed', 'dispatched', 'delivered', 'cancelled'];
    if (status !== 'all' && !statuses.includes(status)) fail(400, 'Invalid order status.');
    if (typeof page !== 'string' || !/^[1-9]\d{0,8}$/.test(page)) fail(400, 'Invalid page.');
    const conditions = [];
    const args = [];
    if (id !== undefined) {
      if (typeof id !== 'string' || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) fail(400, 'Invalid order ID.');
      conditions.push('o.id=?');
      args.push(Number(id));
    }
    if (status !== 'all') {
      conditions.push('o.status=?');
      args.push(status);
    }
    const source = demo ? `SELECT id, items, total, "createdAt" AS "placedAt", "cancelledAt",
      CASE WHEN "cancelledAt" IS NULL THEN 'placed' ELSE 'cancelled' END AS status FROM demo_orders`
      : `SELECT ${details} FROM dealer_orders o`;
    const size = 10;
    const rows = await db.prepare(`SELECT * FROM (${source}) o
      ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY o.id DESC LIMIT ? OFFSET ?`).all(...args, size + 1, (Number(page) - 1) * size);
    const orders = rows.slice(0, size);
    if (demo) {
      for (const order of orders) order.items = JSON.parse(order.items);
    }
    res.set('Cache-Control', 'no-store').json({ orders, hasMore: rows.length > size });
  });

  app.post('/api/dealer-orders', requireUser, requirePhone, async (req, res) => {
    if (!checkoutEnabled) fail(403, 'Dealer checkout is closed.');
    const { productId, quantity, pin, consent, requestId } = req.body;
    if (consent !== true) fail(400, 'Confirm sharing your phone and delivery address.');
    if (!Number.isSafeInteger(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99 ||
        typeof pin !== 'string' || !pinPattern.test(pin)) fail(400, 'Invalid product, quantity or delivery PIN.');
    if (typeof requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(requestId)) fail(400, 'Invalid checkout reference.');
    const address = text(req.body.address, 'delivery address', 240);
    const result = await transaction(db, 'dealers', async db => {
      const previous = await db.prepare('SELECT * FROM dealer_orders WHERE "buyerId"=? AND "requestId"=?').get(req.user.id, requestId);
      if (previous) {
        if (previous.productId !== productId || previous.quantity !== quantity || previous.pin !== pin ||
            previous.address !== address) fail(409, 'Order already submitted. Check My orders.');
        return { id: previous.id };
      }
      const item = await db.prepare(`SELECT s.name,s.pack,s.price,s.quantity,s."dealerId",d."userId",d.shop
        ${publicStock} AND s.id=?`).get(today(), pin, productId);
      if (!item || item.quantity < quantity) fail(409, 'Not enough stock for this PIN. Check stock again.');
      if (item.userId === req.user.id) fail(403, 'You cannot order your own stock.');
      if (item.price !== req.body.price || item.dealerId !== req.body.dealerId ||
          item.name !== req.body.name || item.pack !== req.body.pack) fail(409, 'Product changed. Check stock again.');
      const now = Date.now();
      await db.prepare('UPDATE dealer_stock SET quantity=quantity-?,"updatedAt"=? WHERE id=?').run(quantity, now, productId);
      return db.prepare(`INSERT INTO dealer_orders
        ("buyerId","dealerId","productId","requestId",shop,name,pack,price,quantity,address,pin,"placedAt")
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`)
        .get(req.user.id, item.dealerId, productId, requestId, item.shop, item.name, item.pack, item.price, quantity, address, pin, now);
    });
    res.status(201).json(result);
  });

  app.patch('/api/dealer-orders/:id', requireSignedIn, async (req, res) => {
    const { status } = req.body;
    if (!['confirmed', 'dispatched', 'delivered', 'cancelled'].includes(status)) fail(400, 'Invalid order status.');
    await transaction(db, 'dealers', async db => {
      const order = await db.prepare(`SELECT o.*,d.status AS approval,d.expiry,d."userId" AS "sellerId"
        FROM dealer_orders o JOIN dealers d ON d.id=o."dealerId"
        WHERE o.id=? AND (o."buyerId"=? OR d."userId"=?)`).get(req.params.id, req.user.id, req.user.id);
      if (!order) fail(404, 'Order not found.');
      const now = Date.now();
      if (status === 'cancelled') {
        if (!['placed', 'confirmed'].includes(order.status)) fail(409, 'This order can no longer be cancelled.');
        await db.prepare('UPDATE dealer_stock SET quantity=quantity+?,"updatedAt"=? WHERE id=?').run(order.quantity, now, order.productId);
      } else {
        if (order.sellerId !== req.user.id) fail(403, 'Only the seller can update delivery.');
        const next = { placed: 'confirmed', confirmed: 'dispatched', dispatched: 'delivered' };
        if (next[order.status] !== status) fail(409, 'Order status changed. Refresh the dashboard.');
        if (status !== 'delivered' && (order.approval !== 'approved' || order.expiry < today())) {
          fail(403, 'An active licence is required to confirm or dispatch.');
        }
      }
      await db.prepare(`UPDATE dealer_orders SET status=?,"${status}At"=? WHERE id=?`).run(status, now, order.id);
      const notifySeller = req.user.id === order.buyerId;
      await db.prepare(`INSERT INTO order_notifications("userId","orderId",audience,stage,"createdAt")
        VALUES(?,?,?,?,?)`).run(notifySeller ? order.sellerId : order.buyerId, order.id,
        notifySeller ? 'seller' : 'buyer', status, now);
    });
    res.json({ status });
  });
  return dealerId => sellers.all(dealerId);
};
