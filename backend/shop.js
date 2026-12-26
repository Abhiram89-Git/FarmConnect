const { text, fail, requireSignedIn } = require('./account');
const { districts } = require('./telangana');

const products = [
  { id: 1, shop: 'Green Acre', kind: 'fertilizer', name: ['Vermicompost', 'மண்புழு உரம்', 'వర్మీ కంపోస్ట్', 'केंचुआ खाद'], pack: '5 kg', price: 180 },
  { id: 2, shop: 'Field Basket', kind: 'pesticide', name: ['Neem oil spray', 'வேப்ப எண்ணெய் தெளிப்பு', 'వేప నూనె స్ప్రే', 'नीम तेल स्प्रे'], pack: '500 ml', price: 245 },
  { id: 3, shop: 'Field Basket', kind: 'fertilizer', name: ['Organic manure', 'இயற்கை உரம்', 'సేంద్రియ ఎరువు', 'जैविक खाद'], pack: '10 kg', price: 320 },
  { id: 4, shop: 'Green Acre', kind: 'pesticide', name: ['Insecticidal soap', 'பூச்சிக்கொல்லி சோப்பு', 'కీటకనాశక సబ్బు', 'कीटनाशक साबुन'], pack: '250 ml', price: 155 },
  { id: 5, shop: 'Green Acre', kind: 'fertilizer', name: ['Seaweed fertilizer', 'கடற்பாசி உரம்', 'సముద్రపు నాచు ఎరువు', 'समुद्री शैवाल खाद'], pack: '1 L', price: 390 },
  { id: 6, shop: 'Field Basket', kind: 'pesticide', name: ['Botanical pest spray', 'மூலிகை பூச்சி விரட்டி', 'మూలికల స్ప్రే', 'वनस्पति कीट स्प्रे'], pack: '1 L', price: 425 }
];

const telanganaDemoStock = {
  Hyderabad: [2, 3, 5], Khammam: [1, 2, 4, 5], 'Ranga Reddy': [1, 3, 6], Siddipet: [2, 3, 4, 6]
};
const areas = [
  ['Tamil Nadu', 'Salem', [1, 2, 3, 5]],
  ['Tamil Nadu', 'Coimbatore', [1, 2, 4, 6]],
  ['Tamil Nadu', 'Ariyalur', [2, 3, 4]],
  ['Tamil Nadu', 'Chennai', [1, 4, 5]],
  ['Tamil Nadu', 'Madurai', [1, 3, 6]],
  ['Andhra Pradesh', 'Guntur', [1, 2, 5, 6]],
  ...districts.map(name => ['Telangana', name, telanganaDemoStock[name] || []]),
  ['Karnataka', 'Mysuru', [1, 4, 6]],
  ['Maharashtra', 'Pune', [2, 3, 4, 5]],
  ['Punjab', 'Ludhiana', [1, 2, 3, 6]],
  ['Uttar Pradesh', 'Lucknow', [3, 4, 5]]
].map(([state, district, stock]) => ({ state, district, stock }));

module.exports = function registerShop(app, db, requireUser) {
  if (!db.postgres) {
    db.exec(`CREATE TABLE IF NOT EXISTS favourites (
      userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      productId INTEGER NOT NULL,
      PRIMARY KEY (userId, productId)
    );
    CREATE TABLE IF NOT EXISTS demo_orders (
      id INTEGER PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users(id),
      address TEXT NOT NULL, pin TEXT NOT NULL, items TEXT NOT NULL,
      total INTEGER NOT NULL, createdAt INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS demo_orders_user ON demo_orders(userId, id);`);
    if (!db.prepare('PRAGMA table_info(demo_orders)').all().some(column => column.name === 'cancelledAt')) {
      db.exec('ALTER TABLE demo_orders ADD COLUMN cancelledAt INTEGER');
    }
  }
  app.get('/api/products', (req, res) => res.json(products));
  const favourites = db.prepare('SELECT "productId" FROM favourites WHERE "userId"=? ORDER BY "productId"');
  const save = db.prepare('INSERT INTO favourites("userId", "productId") VALUES (?, ?) ON CONFLICT DO NOTHING');
  const remove = db.prepare('DELETE FROM favourites WHERE "userId"=? AND "productId"=?');
  async function listFavourites(req, res) {
    res.json((await favourites.all(req.user.id)).map(row => row.productId));
  }
  app.get('/api/favourites', requireUser, listFavourites);
  app.put('/api/favourites/:id', requireUser, async (req, res) => {
    const product = products.find(item => String(item.id) === req.params.id);
    if (!product) fail(404, 'Product not found.');
    if (typeof req.body.saved !== 'boolean') fail(400, 'Choose whether to save the product.');
    await (req.body.saved ? save : remove).run(req.user.id, product.id);
    return listFavourites(req, res);
  });
  app.get('/api/areas', (req, res) => res.json(areas));
  app.get('/api/recent-purchases', requireUser, async (req, res) => {
    const orders = await db.prepare(`SELECT items FROM demo_orders
      WHERE "userId"=? AND "cancelledAt" IS NULL ORDER BY id DESC LIMIT 6`).all(req.user.id);
    res.json(orders.flatMap(order => JSON.parse(order.items).map(item => item.id)));
  });
  app.get('/api/orders', requireSignedIn, async (req, res) => {
    const orders = await db.prepare(`SELECT id, address, pin, items, total, "createdAt", "cancelledAt"
      FROM demo_orders WHERE "userId"=? ORDER BY id DESC`).all(req.user.id);
    res.json(orders.map(order => ({ ...order, items: JSON.parse(order.items) })));
  });
  app.post('/api/orders/:id/cancel', requireSignedIn, async (req, res) => {
    const order = await db.prepare(`UPDATE demo_orders SET "cancelledAt"=COALESCE("cancelledAt", ?)
      WHERE id=? AND "userId"=? RETURNING id, "cancelledAt"`).get(Date.now(), req.params.id, req.user.id);
    if (!order) fail(404, 'Order not found.');
    res.json(order);
  });
  app.post('/api/orders', requireUser, async (req, res) => {
    const address = text(req.body.address, 'delivery address', 240);
    const area = areas.find(row => row.state === req.body.state && row.district === req.body.district);
    if (!area) fail(400, 'Select a supported demo delivery district.');
    const pin = text(req.body.pin, 'PIN code', 6);
    if (!/^[1-9]\d{5}$/.test(pin)) fail(400, 'Enter a valid six-digit PIN code.');
    const cart = req.body.items;
    if (!Array.isArray(cart) || !cart.length || cart.length > products.length) fail(400, 'Invalid cart.');
    const seen = new Set();
    const items = cart.map(line => {
      const product = products.find(item => item.id === line?.id);
      if (!product || seen.has(product.id) || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 99) {
        fail(400, 'Invalid product or quantity.');
      }
      if (!area.stock.includes(product.id)) fail(409, 'Product unavailable in the selected district.');
      seen.add(product.id);
      return { ...product, quantity: line.quantity };
    });
    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const result = await db.prepare(`INSERT INTO demo_orders("userId",address,pin,items,total,"createdAt")
      VALUES (?,?,?,?,?,?) RETURNING id`).get(req.user.id, `${address}, ${area.district}, ${area.state}`, pin, JSON.stringify(items), total, Date.now());
    res.status(201).json({ id: result.id, total, demo: true });
  });
};
