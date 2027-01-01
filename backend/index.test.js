const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const createApp = require('./index');

async function start(t, database = ':memory:', local = true, postgresPool) {
  let code;
  const app = createApp({ database, local, postgresPool, deliverCode: value => { code = value; } });
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  t.after(() => app.locals.db.close());
  await once(server, 'listening');

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);

  const base = `http://127.0.0.1:${server.address().port}/api`;
  function client() {
    let cookie = '';
    return async (path, method = 'GET', body, status = 200) => {
      const response = await fetch(base + path, {
        method, headers: { cookie, 'X-FarmConnect': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const result = response.headers.get('content-type') === 'image/jpeg'
        ? Buffer.from(await response.arrayBuffer()) : await response.json();
      assert.equal(response.status, status, `${method} ${path} ${JSON.stringify(result)}`);
      if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
      return result;
    };
  }
  async function login(number) {
    const request = client();
    const { id } = await request('/auth/code', 'POST', { phone: `+91900000000${number}` });
    await request('/auth/verify', 'POST', { id, code });
    await request('/profile', 'PUT', { name: `Test ${number}`, state: 'Tamil Nadu', district: 'Salem' });
    return request;
  }
  return { client, login, getCode: () => code, db: app.locals.db };
}

test('full-lot offers alternate privately and only the accepted pair receives contact details', async t => {
  const { login, client } = await start(t);
  const buyer = await login(1), seller = await login(2), other = await login(3);
  const path = '/requirements';
  const request = { crop: 'Rice', kg: 500, price: 25 };
  await buyer(path, 'POST', { ...request, kg: 0 }, 400);
  const { id } = await buyer(path, 'POST', request, 201);
  const url = `${path}/${id}`;
  const bid = { action: 'offer', price: 30 };
  await buyer(url, 'POST', bid, 400);
  await seller(url, 'POST', bid);
  await seller(url, 'POST', bid, 409);
  assert.deepEqual((await other(path))[0].offers, []);
  const [offer] = (await buyer(path))[0].offers;
  assert.equal(offer.phone, null);
  const reply = { action: 'accept', offer: offer.id, revision: 1 };
  await other(url, 'POST', reply, 403);
  await seller(url, 'POST', reply, 409);
  await other(url, 'POST', bid);
  await buyer(url, 'POST', { ...reply, action: 'counter', price: 28.5 });
  await seller(url, 'POST', reply, 409);
  await seller(url, 'POST', { ...reply, revision: 2 });
  const [deal] = (await seller(path))[0].offers;
  assert.equal(deal.price, 28.5);
  assert.equal(deal.phone, '+919000000001');
  assert.equal((await buyer(path))[0].offers.find(o => o.id === offer.id).phone, '+919000000002');
  const [lost] = (await other(path))[0].offers;
  assert.equal(lost.phone, null);
  await buyer(url, 'POST', { ...reply, offer: lost.id }, 409);
  const { id: listing, ownerId } = await seller('/listings', 'POST', item, 201);
  const publicProfile = `/businesses/${ownerId}`;
  const visitor = client();
  assert.deepEqual(await visitor(publicProfile), {
    name: 'Test 2', hasPhoto: 0, accepted: 1,
    listings: [{ id: listing, title: 'Tomato', kind: 'crop', state: 'Tamil Nadu', district: 'Salem', price: 25, unit: 'kg' }]
  });
  await seller(`/listings/${listing}`, 'DELETE');
  await visitor(publicProfile, 'GET', undefined, 404);
});

test('readiness detects database failures without exposing internals or failing liveness', async t => {
  const { client, db } = await start(t);
  const call = client();
  t.mock.method(console, 'error', () => {});
  assert.deepEqual(await call('/ready'), { status: 'ready' });
  db.exec('PRAGMA query_only=ON');
  assert.deepEqual(await call('/ready', 'GET', undefined, 503), { status: 'unavailable' });
  db.exec('PRAGMA query_only=OFF');
  assert.deepEqual(await call('/ready'), { status: 'ready' });
  db.exec('DROP TABLE sessions');
  assert.deepEqual(await call('/ready', 'GET', undefined, 503), { status: 'unavailable' });
  assert.deepEqual(await call('/health'), { status: 'ok' });
});

test('production monitoring records latency and readiness errors without raw request data', async t => {
  const env = process.env;
  process.env = { ...env, NODE_ENV: 'production' };
  t.after(() => { process.env = env; });
  const logs = [];
  const errors = [];
  t.mock.method(console, 'log', text => logs.push(text));
  t.mock.method(console, 'error', text => errors.push(text));
  const { client, db } = await start(t, ':memory:', false);
  const call = client();
  await call('/private-path?town=private-town', 'POST', { name: 'private-name' }, 404);
  const request = JSON.parse(logs.at(-1));
  assert.equal(request.route, 'unmatched');
  assert.equal(request.status, 404);
  assert.ok(Number.isFinite(request.durationMs) && request.durationMs >= 0);
  db.exec('DROP TABLE sessions');
  await call('/ready?town=private-town', 'GET', undefined, 503);
  const failure = JSON.parse(errors.at(-1));
  assert.equal(failure.route, '/api/ready');
  assert.equal(failure.status, 503);
  assert.ok(failure.errorCode);
  assert.doesNotMatch([...logs, ...errors].join(''), /private-|no such table|sessions/);
});

test('OTP is single use and a signed-out session cannot edit the profile', async t => {
  const { client, getCode } = await start(t);
  const call = client();
  assert.deepEqual(await call('/health'), { status: 'ok' });
  const { id } = await call('/auth/code', 'POST', { phone: '+919000000000' });
  await call('/auth/verify', 'POST', { id, code: '000000' }, 400);
  const user = await call('/auth/verify', 'POST', { id, code: getCode() });
  await client()('/auth/verify', 'POST', { id, code: getCode() }, 400);
  assert.deepEqual((await call('/session')).user, user);
  await call('/logout', 'POST');
  await call('/profile', 'PUT', {}, 401);
});

const application = {
  contactConsent: true,
  shop: 'Example Farm', address: 'Test Street', kind: 'fertilizer', licence: 'TEST-1',
  authority: 'Example Authority', expiry: '2099-12-30', pins: ['507001', '507002']
};
const stock = { name: 'Compost', pack: '5 kg', price: 180, quantity: 5 };

test('dealer approval is disabled in test mode and unapproved dealers cannot publish', async t => {
  const { login, client } = await start(t);
  await client()('/dealer', 'GET', undefined, 401);
  const owner = await login(1);
  await owner('/dealer', 'POST', { ...application, pins: ['123'] }, 400);
  await owner('/dealer', 'POST', { ...application, contactConsent: false }, 400);
  await owner('/dealer', 'POST', { ...application, expiry: '2001-01-01' }, 400);
  await owner('/dealer', 'POST', application, 201);
  assert.ok((await owner('/dealer')).dealer.contactConsentAt);
  const details = await owner('/dealer');
  assert.equal(details.reviewEnabled, false);
  assert.equal(details.dealer.status, 'pending');
  await owner('/dealer/reviews', 'GET', undefined, 403);
  await owner('/dealer/reviews/1', 'PATCH', { status: 'approved', revision: 1 }, 403);
  await owner('/dealer/stock', 'POST', stock, 403);
});

function googleClaims() {
  return { firebase: { sign_in_provider: 'google.com' }, uid: 'test-google', aud: 'farm-test',
    auth_time: Date.now() / 1000, email_verified: true, email: 'farmer@example.test', phone_number: '+919000000000' };
}

test('Google sessions are separate from phone accounts and cannot exercise phone-only privileges', async t => {
  const env = process.env;
  process.env = { ...env, FIREBASE_PROJECT_ID: 'farm-test', GOOGLE_SIGN_IN_ENABLED: 'true',
    DEALER_ADMIN_PHONE: '+919000000000', DEALER_COD_ENABLED: 'true' };
  t.after(() => { process.env = env; });
  const { client } = await start(t, ':memory:', false);
  const call = client();
  const claims = googleClaims();
  t.mock.method(require('firebase-admin/auth').getAuth(), 'verifyIdToken', async () => claims);
  const login = status => call('/auth/firebase', 'POST', { token: 'fixture' }, status);
  assert.equal((await call('/session')).googleEnabled, true);
  claims.email_verified = false;
  await login(401);
  claims.email_verified = true;
  claims.auth_time -= 3600;
  await login(401);
  claims.auth_time = Date.now() / 1000;
  const google = await login(200);
  assert.equal(google.phone, null);
  assert.equal(google.googleId, undefined);
  await call('/my-farm', 'PATCH', { revision: 0, kind: 'farm', action: 'save', name: 'Google farm', acres: 1 });
  assert.equal((await call('/my-farm')).name, 'Google farm');
  const profile = { name: 'Test farmer', state: 'Tamil Nadu', district: 'Salem' };
  await call('/profile', 'PUT', { ...profile, phone: claims.phone_number });
  assert.equal((await call('/session')).user.phone, null);
  for (const path of ['/listings', '/bookings', '/dealer', '/dealer-orders']) {
    await call(path, 'POST', {}, 403);
  }
  await call('/dealer/reviews', 'GET', undefined, 403);
  await call('/favourites/1', 'PUT', { saved: true });
  await call('/orders', 'POST', { ...profile, address: 'Test', pin: '600001', items: [{ id: 1, quantity: 1 }] }, 201);
  await call('/logout', 'POST');
  claims.firebase.sign_in_provider = 'phone';
  assert.notEqual((await login(200)).id, google.id);
  assert.deepEqual(await call('/favourites'), []);
  claims.firebase.sign_in_provider = 'google.com';
  assert.equal((await login(200)).name, profile.name);
  assert.deepEqual(await call('/favourites'), [1]);
});

test('only the configured Google UID can administer reviews and see platform counts', async t => {
  const env = process.env;
  process.env = { ...env, FIREBASE_PROJECT_ID: 'farm-test', GOOGLE_SIGN_IN_ENABLED: 'true',
    DEALER_ADMIN_PHONE: '', DEALER_ADMIN_GOOGLE_UID: 'test-google' };
  t.after(() => { process.env = env; });
  const { client } = await start(t, ':memory:', false);
  const admin = client();
  const other = client();
  t.mock.method(require('firebase-admin/auth').getAuth(), 'verifyIdToken', async uid => ({ ...googleClaims(), uid }));
  await other('/admin/overview', 'GET', undefined, 401);
  await other('/admin/launch', 'GET', undefined, 401);
  await other('/admin/users', 'GET', undefined, 401);
  await other('/auth/firebase', 'POST', { token: 'another', admin: true });
  assert.equal((await other('/dealer')).reviewEnabled, true);
  await other('/admin/overview', 'GET', undefined, 403);
  await other('/admin/launch', 'GET', undefined, 403);
  await other('/admin/users', 'GET', undefined, 403);
  await other('/dealer/moderation', 'GET', undefined, 403);
  const login = await admin('/auth/firebase', 'POST', { token: 'test-google' });
  assert.equal(login.admin, true);
  assert.equal(login.googleId, undefined);
  const profile = await admin('/profile', 'PUT', { name: 'Reviewer', state: 'Tamil Nadu', district: 'Salem' });
  assert.equal(profile.admin, true);
  assert.equal(profile.googleId, undefined);
  assert.deepEqual((await admin('/session')).user, profile);
  assert.deepEqual(await admin('/admin/overview'), {
    accounts: 2, activeDealers: 0, pendingDealers: 0, dealerOrders: 0, demoOrders: 0
  });
  assert.deepEqual(await admin('/dealer/reviews'), []);
  assert.deepEqual(await admin('/dealer/moderation'), []);
  const expected = { id: login.id, name: 'Reviewer', state: 'Tamil Nadu', district: 'Salem', provider: 'google', admin: true, suspendedAt: null };
  for (const q of ['review', 'SALEM', 'Tamil%20Nadu']) {
    assert.deepEqual(await admin(`/admin/users?provider=google&q=${q}`), { users: [expected], hasMore: false });
  }
  for (const filter of ['provider=phone', 'q=%25', 'q=_']) {
    assert.deepEqual((await admin(`/admin/users?${filter}`)).users, []);
  }
  for (const filter of ['page=0', 'page=1.5', 'provider=unknown']) {
    await admin(`/admin/users?${filter}`, 'GET', undefined, 400);
  }
  for (let i = 0; i < 9; i++) await other('/auth/firebase', 'POST', { token: `fixture-${i}` });
  const first = await admin('/admin/users');
  assert.equal(first.users.length, 10);
  assert.equal(first.hasMore, true);
  assert.deepEqual(first.users.at(-1), expected);
  const last = await admin('/admin/users?page=2');
  assert.equal(last.users.length, 1);
  assert.ok(last.users[0].id < expected.id);
  assert.equal(last.hasMore, false);
  await admin('/dealer', 'POST', {}, 403);
  await admin('/dealer-orders', 'POST', {}, 403);
});

async function approvedShop(t, checkout = false, postgresPool) {
  const env = process.env;
  process.env = { ...env, FIREBASE_PROJECT_ID: 'farm-test', DEALER_ADMIN_PHONE: '+919000000000',
    DEALER_COD_ENABLED: String(checkout), GOOGLE_SIGN_IN_ENABLED: String(Boolean(postgresPool)) };
  t.after(() => { process.env = env; });
  const { client, db } = await start(t, postgresPool ? null : ':memory:', false, postgresPool);
  const { getAuth } = require('firebase-admin/auth');
  t.mock.method(getAuth(), 'verifyIdToken', async phone => phone === 'google' ? googleClaims() : ({
    firebase: { sign_in_provider: 'phone' }, auth_time: Date.now() / 1000, phone_number: phone
  }));
  const [admin, owner, buyer, guest] = [client(), client(), client(), client()];
  await admin('/auth/firebase', 'POST', { token: '+919000000000' });
  await owner('/auth/firebase', 'POST', { token: '+919000000001' });
  await buyer('/auth/firebase', 'POST', { token: '+919000000002' });
  await owner('/dealer', 'POST', application, 201);
  assert.equal((await admin('/admin/overview')).pendingDealers, 1);
  const [review] = await admin('/dealer/reviews');
  assert.equal(review.licence, application.licence);
  const path = `/dealer/reviews/${review.id}`;
  const approval = { status: 'approved', revision: review.revision, checks: { identity: true, licence: true, scope: true } };
  await admin(path, 'PATCH', { ...approval, checks: { identity: true } }, 400);
  await owner(path, 'PATCH', approval, 403);
  await admin(path, 'PATCH', approval);
  assert.deepEqual((await admin('/dealer/reviews?status=approved')).map(row => row.id), [review.id]);
  assert.deepEqual(await admin('/dealer/reviews?status=pending'), []);
  return { admin, owner, buyer, guest, path, approval, review, db };
}

test('launch report counts only visible inventory and distinct PINs, not demo stock', async t => {
  const coverage = require('./launch-coverage');
  const { owner, db } = await approvedShop(t);
  assert.equal((await coverage(db)).stock.products, 0);
  const { id } = await owner('/dealer/stock', 'POST', stock, 201);
  assert.deepEqual({ ...(await coverage(db)).stock }, { dealers: 1, products: 1, pins: 2 });
  await owner(`/dealer/stock/${id}`, 'PATCH', { archived: true });
  assert.equal((await coverage(db)).stock.dealers, 0);
});

test('dealer photos are normalized, PIN restricted, preserved on edits and removable', async t => {
  const sharp = require('sharp');
  const { owner, guest, buyer } = await approvedShop(t);
  const photo = (await sharp({ create: { width: 1200, height: 600, channels: 3, background: 'green' } })
    .withMetadata().png().toBuffer()).toString('base64');
  const { id } = await owner('/dealer/stock', 'POST', { ...stock, photo }, 201);
  const path = `/dealer/stock/${id}`;
  const url = `/dealer-products/${id}/photo?pin=`;
  await guest(url + '507003', 'GET', undefined, 404);
  await buyer(path + '/photo', 'GET', undefined, 403);
  await owner(path, 'PATCH', { photo: 'invalid' }, 400);
  await owner(path, 'PATCH', { price: 100 });
  const image = await sharp(await guest(url + '507001')).metadata();
  assert.equal(image.format, 'jpeg');
  assert.equal(image.width, 960);
  assert.equal(image.exif, undefined);
  await owner(path, 'PATCH', { archived: true });
  await guest(url + '507001', 'GET', undefined, 404);
  assert.ok(Buffer.isBuffer(await owner(path + '/photo')));
  await owner(path, 'PATCH', { archived: false, photo: null });
  await guest(url + '507001', 'GET', undefined, 404);
});

test('dealer label crops are explicit, editable and preserved through stock updates', async t => {
  const { owner, guest } = await approvedShop(t);
  const url = '/dealer-products?pin=507001';
  await owner('/dealer/stock', 'POST', { ...stock, crops: ['all'] }, 400);
  const { id } = await owner('/dealer/stock', 'POST', stock, 201);
  assert.deepEqual((await guest(url))[0].crops, []);
  const path = `/dealer/stock/${id}`;
  await owner(path, 'PATCH', { crops: ['cotton', 'green-gram', 'cotton'] });
  await owner(path, 'PATCH', { quantity: 2 });
  assert.deepEqual((await guest(url))[0].crops, ['cotton', 'green-gram']);
  await owner(path, 'PATCH', { crops: [] });
  assert.deepEqual((await owner('/dealer')).stock[0].crops, []);
});

test('manual licence review gates PIN-specific inventory and signed-in contact', async t => {
  const { admin, owner, buyer, guest, path, approval, review } = await approvedShop(t);
  await admin(path, 'PATCH', approval, 409);
  await owner('/dealer/stock', 'POST', { ...stock, quantity: -1 }, 400);
  const { id } = await owner('/dealer/stock', 'POST', stock, 201);
  const contact = `/dealer-products/${id}/contact?pin=507001`;
  const [item] = await guest('/dealer-products?pin=507002');
  assert.equal(item.quantity, 5);
  assert.equal(item.checkoutEnabled, false);
  await buyer('/dealer-orders', 'POST', {}, 403);
  assert.equal(item.phone, undefined);
  assert.equal(item.licence, undefined);
  assert.deepEqual(await guest('/dealer-products?pin=507003'), []);
  await guest(contact, 'GET', undefined, 401);
  assert.equal((await buyer(contact)).phone, '+919000000001');
  await buyer(`/dealer/stock/${id}`, 'PATCH', stock, 403);
  await owner(`/dealer/stock/${id}`, 'PATCH', { ...stock, quantity: 0 });
  await buyer(contact, 'GET', undefined, 404);
  await owner(`/dealer/stock/${id}`, 'PATCH', stock);
  await admin(path, 'PATCH', { status: 'rejected', revision: review.revision + 1 });
  await owner('/dealer/reviews?status=rejected', 'GET', undefined, 403);
  await admin('/dealer/reviews?status=unknown', 'GET', undefined, 400);
  assert.deepEqual(await admin('/dealer/reviews'), []);
  const [revoked] = await admin('/dealer/reviews?status=rejected');
  assert.equal(revoked.id, review.id);
  await admin(path, 'PATCH', { status: 'rejected', revision: revoked.revision }, 409);
  assert.deepEqual(await guest('/dealer-products?pin=507001'), []);
  await owner('/dealer', 'POST', application, 409);
  assert.equal((await owner('/dealer')).stock[0].id, id);
  await owner('/dealer', 'POST', { ...application, confirmClearStock: true }, 201);
  assert.deepEqual(await admin('/dealer/reviews?status=rejected'), []);
  assert.deepEqual((await owner('/dealer')).stock, []);
});

async function checkoutShop(t, postgresPool) {
  const shop = await approvedShop(t, true, postgresPool);
  const { id } = await shop.owner('/dealer/stock', 'POST', stock, 201);
  const order = {
    ...stock, productId: id, dealerId: shop.review.id, requestId: crypto.randomUUID(),
    quantity: 3, address: 'Test address', pin: '507001', consent: true
  };
  return { ...shop, order };
}

test('suspension protects admins, hides dealer stock and preserves existing order management', async t => {
  const { admin, buyer, owner, guest, order } = await checkoutShop(t);
  const { id } = await buyer('/dealer-orders', 'POST', order, 201);
  const ownerId = (await owner('/session')).user.id;
  const adminId = (await admin('/session')).user.id;
  const path = `/admin/users/${ownerId}/suspension`;
  const suspend = { suspend: true, suspendedAt: null, confirmed: true };
  await guest(path, 'PATCH', suspend, 401);
  await buyer(path, 'PATCH', suspend, 403);
  await admin(`/admin/users/${adminId}/suspension`, 'PATCH', suspend, 403);
  await admin(path, 'PATCH', { ...suspend, confirmed: false }, 400);
  await admin(path, 'PATCH', suspend);
  await admin(path, 'PATCH', suspend, 409);
  const { suspendedAt } = (await owner('/session')).user;
  assert.ok(suspendedAt);
  assert.equal((await admin('/admin/users')).users.find(row => row.id === ownerId).suspendedAt, suspendedAt);
  assert.deepEqual(await guest('/dealer-products?pin=507001'), []);
  await buyer(`/dealer-products/${order.productId}/contact?pin=507001`, 'GET', undefined, 404);
  await buyer('/dealer-orders', 'POST', { ...order, quantity: 1, requestId: crypto.randomUUID() }, 409);
  for (const route of ['/dealer/stock', '/listings', '/bookings', '/orders', '/dealer-orders', '/chat']) {
    await owner(route, 'POST', {}, 403);
  }
  assert.equal((await owner('/dealer')).orders[0].id, id);
  await owner(`/dealer-orders/${id}`, 'PATCH', { status: 'confirmed' });
  await buyer(`/dealer-orders/${id}`, 'PATCH', { status: 'cancelled' });
  assert.ok((await owner('/notifications')).length);
  await admin(path, 'PATCH', { suspend: false, suspendedAt: suspendedAt - 1, confirmed: true }, 409);
  await admin(path, 'PATCH', { suspend: false, suspendedAt, confirmed: true });
  assert.equal((await guest('/dealer-products?pin=507001'))[0].quantity, stock.quantity);
  assert.equal((await owner('/session')).user.suspendedAt, null);
});

test('confirmed announcements reach current accounts once with independent read receipts', async t => {
  const { admin, buyer, owner, guest } = await approvedShop(t);
  const path = '/admin/announcements';
  const body = { message: 'Market update', confirmed: true, requestId: crypto.randomUUID() };
  await guest(path, 'POST', body, 401);
  await buyer(path, 'POST', body, 403);
  await admin(path, 'POST', { ...body, confirmed: false }, 400);
  for (const message of [' ', 'a'.repeat(501)]) await admin(path, 'POST', { ...body, message }, 400);
  assert.deepEqual(await admin('/notifications'), []);
  assert.deepEqual(await admin(path, 'POST', body), { recipients: 3 });
  await guest('/auth/firebase', 'POST', { token: '+919000000003' });
  assert.deepEqual(await admin(path, 'POST', body), { recipients: 3 });
  await admin(path, 'POST', { ...body, message: 'Changed' }, 409);
  assert.deepEqual(await guest('/notifications'), []);
  for (const call of [buyer, owner, admin]) {
    const rows = await call('/notifications');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].announcement, body.message);
    assert.equal(rows[0].audience, 'announcement');
    assert.equal(rows[0].broadcastId, undefined);
    assert.equal(rows[0].readAt, null);
    if (call === buyer) await buyer('/notifications/read', 'PATCH', { through: rows[0].id });
  }
  assert.ok((await buyer('/notifications'))[0].readAt);
});

test('SQLite upgrades an existing inbox without losing order alerts or triggers', t => {
  const root = mkdtempSync(join(tmpdir(), 'farm-inbox-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, 'test.db');
  const db = createApp({ database: file, local: true }).locals.db;
  db.exec(`DROP TABLE order_notifications;
    CREATE TABLE order_notifications(id INTEGER PRIMARY KEY,userId INTEGER,orderId INTEGER NOT NULL,
      audience TEXT,stage TEXT,createdAt INTEGER,readAt INTEGER);
    INSERT INTO users(phone) VALUES ('fictional');
    INSERT INTO order_notifications VALUES (8,1,2,'demo','placed',100,200);`);
  db.close();
  const upgraded = createApp({ database: file, local: true }).locals.db;
  try {
    upgraded.exec(`INSERT INTO demo_orders(userId,address,pin,items,total,createdAt) VALUES(1,'Test','507001','[]',100,300)`);
    assert.equal(upgraded.prepare('SELECT readAt FROM order_notifications WHERE id=8').get().readAt, 200);
    assert.equal(upgraded.prepare('SELECT stage FROM order_notifications WHERE id=9').get().stage, 'placed');
  } finally {
    upgraded.close();
  }
});

test('admin analytics groups by IST placement day and values only delivered dealer orders', async t => {
  const { buyer, owner, guest, admin, order, db } = await checkoutShop(t);
  await guest('/admin/analytics', 'GET', undefined, 401);
  await buyer('/admin/analytics', 'GET', undefined, 403);
  await guest('/admin/growth', 'GET', undefined, 401);
  await buyer('/admin/growth', 'GET', undefined, 403);
  await admin('/admin/analytics?days=365', 'GET', undefined, 400);
  const { id } = await buyer('/dealer-orders', 'POST', order, 201);
  const current = await admin('/admin/analytics');
  assert.equal(current.daily.length, 7);
  assert.equal(current.daily.at(-1).deliveredValue, 0);
  for (const status of ['confirmed', 'dispatched', 'delivered']) {
    await owner(`/dealer-orders/${id}`, 'PATCH', { status });
  }
  const firstDay = current.daily[0].date;
  const reviewPath = `/dealer-products/${order.productId}/reviews?pin=507001`;
  await buyer(reviewPath, 'PUT', { rating: 5, comment: 'Good packaging' });
  const [entry] = await admin('/dealer/moderation');
  await admin(`/dealer/moderation/${entry.id}`, 'PATCH', { status: 'approved', revision: entry.revision });
  assert.equal((await guest(reviewPath)).reviews[0].deliveryMatched, 1);
  db.prepare('UPDATE product_reviews SET updatedAt=1 WHERE id=?').run(entry.id);
  assert.equal((await guest(reviewPath)).reviews[0].deliveryMatched, 0);
  assert.equal((await admin('/admin/growth')).orders.recent, 0);
  const midnight = Date.parse(`${firstDay}T00:00:00+05:30`);
  const move = db.prepare('UPDATE dealer_orders SET placedAt=? WHERE id=?');
  move.run(midnight, id);
  assert.deepEqual((await admin('/admin/growth')).orders, { recent: 1, previous: 0, buyers: 1, products: 1 });
  const week = await admin('/admin/analytics?days=7');
  assert.deepEqual(week.daily[0], { date: firstDay, orders: 1, demos: 0, delivered: 1, cancelled: 0, deliveredValue: 540 });
  move.run(midnight - 1, id);
  assert.equal((await admin('/admin/growth')).orders.recent, 1);
  move.run(midnight - 86400001, id);
  assert.deepEqual((await admin('/admin/growth')).orders, { recent: 0, previous: 1, buyers: 0, products: 0 });
  move.run(midnight - 1, id);
  assert.ok((await admin('/admin/analytics')).daily.every(day => day.orders === 0));
  const month = await admin('/admin/analytics?days=30');
  assert.equal(month.daily.length, 30);
  assert.equal(month.daily.at(-8).deliveredValue, 540);
});

test('PostgreSQL serves authenticated app workflows without opening SQLite or a remote connection', async t => {
  const { PGlite } = require('@electric-sql/pglite');
  const pg = new PGlite();
  await require('./postgres').initialize(pg);
  await pg.exec('CREATE ROLE farmconnect_app');
  await pg.exec(readFileSync(join(__dirname, 'postgres-grants.sql'), 'utf8'));
  await pg.exec('SET ROLE farmconnect_app; SET search_path TO pg_catalog, farmconnect');
  const pool = {
    async query(sql, args) {
      const result = await pg.query(sql, args);
      // Match node-postgres, which returns bigint and numeric values as strings.
      for (const { name, dataTypeID } of result.fields) {
        if ([20, 1700].includes(dataTypeID)) {
          for (const row of result.rows) if (row[name] !== null) row[name] = String(row[name]);
        }
      }
      return { ...result, rowCount: result.affectedRows };
    },
    connect: async () => ({ query: pool.query, release() {} }),
    end: () => pg.close()
  };
  assert.throws(() => createApp({ local: true, postgresPool: pool }), /local OTP/);
  const { buyer, owner, admin, guest, order, db } = await checkoutShop(t, pool);
  const coverage = await require('./launch-coverage')(db);
  const item = { state: 'Tamil Nadu', district: 'Salem', commodity: 'Cotton', market: 'Town' };
  const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
  await require('./price-trends').collectPrices(db, item.state, { fetchedAt: Date.now(), records: [{ ...item, date, modal: 3600 }] });
  assert.deepEqual((await guest(`/prices/history?${new URLSearchParams(item)}`)).points, [{ date, modal: 3600 }]);
  const env = process.env;
  process.env = { ...env, DATA_GOV_IN_API_KEY: 'test' };
  try {
    const watches = [{ ...item, id: 7, target: 3500, direction: 'above' }];
    const highlights = await guest('/market-highlights?state=Tamil+Nadu&district=Salem');
    assert.equal(highlights[0].modal, 3600);
    assert.equal(highlights[0].market, 'Town');
    const alerts = await require('./price-trends').priceReminders(db, { watches, revision: 7 }, date);
    assert.equal(alerts[0].modal, 3600);
  } finally {
    process.env = env;
  }
  assert.deepEqual(coverage.stock, { dealers: 1, products: 1, pins: 2 });
  const launch = await admin('/admin/launch');
  assert.deepEqual(launch.stock, coverage.stock);
  assert.equal(launch.checkoutEnabled, true);
  assert.equal(launch.missingOperators.length, launch.districtCount);
  assert.deepEqual(await guest('/ready'), { status: 'ready' });
  const profile = { name: 'Test farmer', state: 'Tamil Nadu', district: 'Salem' };
  await owner('/profile', 'PUT', { ...profile, name: 'Operator' });
  await buyer('/profile', 'PUT', profile);
  assert.equal((await buyer('/session')).user.name, profile.name);
  await buyer('/my-farm', 'PATCH', { revision: 0, kind: 'farm', action: 'save', name: 'Test field', acres: 1.25 });
  await buyer('/my-farm', 'PATCH', { revision: 1, kind: 'ledger', action: 'add', type: 'income', label: 'Sale', amount: 53.01, date: '2026-12-26' });
  assert.equal((await buyer('/my-farm')).ledger[0].paise, 5301);
  assert.equal((await owner('/my-farm')).revision, 0);
  const reviewPath = `/dealer-products/${order.productId}/reviews?pin=507001`;
  await buyer(reviewPath, 'PUT', { rating: 4, comment: 'Test' });
  const [review] = await admin('/dealer/moderation');
  await admin(`/dealer/moderation/${review.id}`, 'PATCH', { status: 'approved', revision: review.revision });
  assert.equal((await guest('/dealer-products?pin=507001'))[0].rating, 4);
  const placed = await buyer('/dealer-orders', 'POST', order, 201);
  assert.deepEqual(await buyer('/dealer-orders', 'POST', order, 201), placed);
  await buyer('/dealer-orders', 'POST', { ...order, requestId: crypto.randomUUID() }, 409);
  assert.equal((await owner('/dealer')).stock[0].quantity, 2);
  await buyer(`/dealer-orders/${placed.id}`, 'PATCH', { status: 'cancelled' });
  const photo = (await require('sharp')({ create: { width: 20, height: 20, channels: 3, background: 'green' } })
    .png().toBuffer()).toString('base64');
  await owner(`/dealer/stock/${order.productId}`, 'PATCH', { previousQuantity: 5, quantity: 6, photo });
  assert.ok((await guest(`/dealer-products/${order.productId}/photo?pin=507001`)).length > 0);
  assert.equal((await owner('/dealer')).stock[0].quantity, 6);
  assert.deepEqual(await buyer('/favourites/1', 'PUT', { saved: true }), [1]);
  const demo = await buyer('/orders', 'POST', { ...profile, address: 'Test', pin: '600001', items: [{ id: 1, quantity: 1 }] }, 201);
  const demoPath = `/admin/orders?type=demo&id=${demo.id}`;
  const [snapshot] = (await admin(`${demoPath}&status=placed`)).orders;
  assert.equal(snapshot.items[0].name[0], 'Vermicompost');
  assert.equal(snapshot.total, demo.total);
  assert.deepEqual(Object.keys(snapshot).sort(), ['cancelledAt', 'id', 'items', 'placedAt', 'status', 'total']);
  await buyer(`/orders/${demo.id}/cancel`, 'POST', {});
  assert.deepEqual((await admin(`${demoPath}&status=placed`)).orders, []);
  assert.ok((await admin(`${demoPath}&status=cancelled`)).orders[0].cancelledAt);
  const { daily } = await admin('/admin/analytics');
  assert.equal(daily.reduce((n, day) => n + day.demos, 0), 1);
  assert.equal(daily.reduce((n, day) => n + day.orders, 0), 1);
  assert.equal(daily.reduce((n, day) => n + day.cancelled, 0), 1);
  assert.ok(daily.every(day => day.deliveredValue === 0));
  assert.equal((await admin(`/admin/orders?type=dealer&id=${placed.id}`)).orders[0].shop, application.shop);
  const [alert] = await buyer('/notifications');
  await buyer('/notifications/read', 'PATCH', { through: alert.id });
  assert.ok((await buyer('/notifications'))[0].readAt);
  await owner('/profile', 'PUT', { ...profile, name: 'Operator', photo });
  const listing = await owner('/listings', 'POST', {
    ...profile, title: 'Test tractor', kind: 'equipment', machine: 'tractor', unit: 'hour', price: 100, operatorConsent: true, photo
  }, 201);
  assert.equal(listing.hasPhoto, 1);
  assert.ok((await guest(`/listings/${listing.id}/photo`)).length > 0);
  assert.deepEqual(await guest(`/listings/${listing.id}/owner-photo`), await owner('/profile/photo'));
  assert.equal((await guest('/suggestions?q=TRACTOR'))[0].title, listing.title);
  assert.equal((await guest('/listings?kind=equipment&district=salem'))[0].ownerName, 'Operator');
  await buyer('/bookings', 'POST', { listingId: listing.id, startDate: '2099-01-01', hours: 1.5, location: 'Test' }, 201);
  const [booking] = await owner('/bookings');
  const suspendPath = `/admin/users/${listing.ownerId}/suspension`;
  assert.deepEqual((await admin('/admin/growth')).activity, { services: 1, requested: 1, growers: 0, crops: 0, reviews: 1 });
  assert.equal((await guest(reviewPath)).reviews[0].deliveryMatched, 0);
  await admin(suspendPath, 'PATCH', { suspend: true, suspendedAt: null, confirmed: true });
  assert.equal((await admin('/admin/growth')).activity.services, 0);
  assert.deepEqual(await guest('/suggestions?q=TRACTOR'), []);
  assert.deepEqual(await guest('/listings?kind=equipment'), []);
  await guest(`/listings/${listing.id}/owner-photo`, 'GET', undefined, 404);
  await guest(`/listings/${listing.id}/photo`, 'GET', undefined, 404);
  await owner('/profile', 'PUT', { ...profile, photo: null }, 403);
  await owner('/my-farm', 'GET', undefined, 403);
  await owner('/my-farm', 'PATCH', {}, 403);
  await buyer('/bookings', 'POST', { listingId: listing.id, startDate: '2099-01-02', hours: 1, location: 'Test' }, 404);
  await owner(`/bookings/${booking.id}`, 'PATCH', { status: 'approved' });
  assert.equal((await buyer('/bookings'))[0].status, 'approved');
  await admin(suspendPath, 'PATCH', { suspend: false, suspendedAt: (await owner('/session')).user.suspendedAt, confirmed: true });
  assert.equal((await guest('/suggestions?q=TRACTOR'))[0].title, listing.title);
  const nativeFetch = global.fetch;
  process.env.DATA_GOV_IN_API_KEY = 'test';
  let offline = false;
  t.mock.method(global, 'fetch', (url, options) => {
    if (String(url).startsWith('http://127.0.0.1:')) return nativeFetch(url, options);
    if (offline) return new Response(null, { status: 429 });
    return Response.json({ records: [{ state: 'Telangana', district: 'Khammam', commodity: 'Maize',
      market: 'Test', arrival_date: '20/01/2025', modal_price: '1800' }] });
  });
  const report = await guest('/prices?state=Telangana');
  offline = true;
  const cached = await guest('/prices?state=Telangana');
  assert.deepEqual(cached.records, report.records);
  assert.ok(Number.isSafeInteger(cached.cachedAt));
  await buyer('/logout', 'POST');
  await buyer('/orders', 'GET', undefined, 401);
  const google = await guest('/auth/firebase', 'POST', { token: 'google' });
  assert.equal(google.phone, null);
  await guest('/profile', 'PUT', profile);
  assert.equal((await guest('/session')).user.name, profile.name);
  const broadcast = { confirmed: true, requestId: crypto.randomUUID(), message: 'మార్కెట్ సమాచారం' };
  assert.deepEqual(await admin('/admin/announcements', 'POST', broadcast), { recipients: 4 });
  assert.equal((await guest('/notifications'))[0].announcement, broadcast.message);
  const directory = await admin(`/admin/users?provider=google&q=${encodeURIComponent(profile.district)}`);
  assert.deepEqual(directory.users.map(row => row.id), [google.id]);
  const phones = await admin('/admin/users?provider=phone');
  assert.ok(phones.users.length >= 3);
  assert.ok(phones.users.every(row => row.provider === 'phone' && !('phone' in row)));
  await guest('/dealer-orders', 'POST', order, 403);
  await pg.exec('RESET ROLE; ALTER TABLE farmconnect.users RENAME COLUMN "googleId" TO missing_google_id');
  t.mock.method(console, 'error', () => {});
  await guest('/ready', 'GET', undefined, 503);
});

test('dealer COD validates checkout and reserves once, then only the seller can advance the timeline', async t => {
  const { buyer, owner, guest, admin, order } = await checkoutShop(t);
  const path = '/dealer-orders';
  await guest('/admin/orders?type=dealer', 'GET', undefined, 401);
  await owner('/admin/orders?type=dealer', 'GET', undefined, 403);
  await buyer('/admin/orders?type=demo', 'GET', undefined, 403);
  for (const query of ['type=other', 'type=demo&status=delivered', 'type=dealer&page=0', 'type=dealer&id=1.5']) {
    await admin(`/admin/orders?${query}`, 'GET', undefined, 400);
  }
  await guest(path, 'POST', order, 401);
  await owner(path, 'POST', order, 403);
  await buyer(path, 'POST', { ...order, consent: false }, 400);
  await buyer(path, 'POST', { ...order, pin: '507003' }, 409);
  await buyer(path, 'POST', { ...order, price: 1 }, 409);
  const placed = await buyer(path, 'POST', order, 201);
  assert.deepEqual(await buyer(path, 'POST', order, 201), placed);
  await guest('/notifications', 'GET', undefined, 401);
  const [receipt] = await buyer('/notifications');
  assert.deepEqual(Object.keys(receipt).sort(), ['audience', 'createdAt', 'id', 'orderId', 'readAt', 'stage']);
  assert.equal(receipt.orderId, placed.id);
  assert.deepEqual((await owner('/notifications')).map(row => row.audience), ['seller']);
  assert.deepEqual(await admin('/notifications'), []);
  const update = `${path}/${placed.id}`;
  const dashboard = await owner('/dealer');
  assert.equal(dashboard.stock[0].quantity, 2);
  assert.equal(dashboard.orders[0].phone, '+919000000002');
  assert.equal(dashboard.orders[0].address, order.address);
  assert.equal(dashboard.orders[0].total, 540);
  await owner(`/dealer/stock/${order.productId}`, 'PATCH', { previousQuantity: 5, quantity: 4 }, 409);
  await admin(path, 'POST', { ...order, requestId: crypto.randomUUID() }, 409);
  assert.deepEqual(await admin(path), []);
  await admin(update, 'PATCH', { status: 'cancelled' }, 404);
  await buyer(update, 'PATCH', { status: 'confirmed' }, 403);
  await owner(update, 'PATCH', { status: 'dispatched' }, 409);
  await owner(update, 'PATCH', { status: 'confirmed' });
  await buyer('/notifications/read', 'PATCH', { through: receipt.id });
  assert.equal((await owner('/notifications'))[0].readAt, null);
  await owner(update, 'PATCH', { status: 'dispatched' });
  await buyer(update, 'PATCH', { status: 'cancelled' }, 409);
  await owner(update, 'PATCH', { status: 'cancelled' }, 409);
  await owner(update, 'PATCH', { status: 'delivered' });
  const [delivery] = await buyer(path);
  assert.equal(delivery.status, 'delivered');
  const lookup = `/admin/orders?type=dealer&id=${placed.id}`;
  const [summary] = (await admin(`${lookup}&status=delivered`)).orders;
  assert.equal(summary.total, 540);
  assert.equal(summary.deliveredAt, delivery.deliveredAt);
  for (const field of ['address', 'phone', 'pin', 'buyerId', 'requestId']) assert.ok(!(field in summary));
  assert.deepEqual(await admin(`${lookup}&status=placed`), { orders: [], hasMore: false });
  const inbox = await buyer('/notifications');
  assert.deepEqual(inbox.map(row => row.stage), ['delivered', 'dispatched', 'confirmed', 'placed']);
  assert.deepEqual(inbox.map(row => Boolean(row.readAt)), [false, false, false, true]);
  assert.equal(inbox[0].createdAt, delivery.deliveredAt);
  assert.ok(delivery.placedAt <= delivery.confirmedAt && delivery.confirmedAt <= delivery.dispatchedAt &&
    delivery.dispatchedAt <= delivery.deliveredAt);
  const [closed] = (await owner('/dealer')).orders;
  assert.equal(closed.phone, null);
  assert.equal(closed.address, null);
});

test('dealer COD competing orders cannot oversell and either party can release reserved stock only once', async t => {
  const { buyer, owner, admin, order, db } = await checkoutShop(t);
  const requests = await Promise.allSettled([buyer, admin].map(call =>
    call('/dealer-orders', 'POST', { ...order, requestId: crypto.randomUUID() }, 201)));
  assert.equal(requests.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(requests.find(r => r.status === 'rejected').reason.actual, 409);
  const [first] = (await owner('/dealer')).orders;
  await owner(`/dealer-orders/${first.id}`, 'PATCH', { status: 'cancelled' });
  await owner(`/dealer-orders/${first.id}`, 'PATCH', { status: 'cancelled' }, 409);
  const alerts = [...await buyer('/notifications'), ...await admin('/notifications')];
  assert.deepEqual(alerts.map(row => row.stage), ['cancelled', 'placed']);
  assert.equal((await owner('/dealer')).stock[0].quantity, 5);
  const { id } = await buyer('/dealer-orders', 'POST', order, 201);
  await owner(`/dealer-orders/${id}`, 'PATCH', { status: 'confirmed' });
  db.exec("UPDATE dealers SET expiry='2000-01-01'");
  await owner(`/dealer-orders/${id}`, 'PATCH', { status: 'dispatched' }, 403);
  await owner('/dealer', 'POST', { ...application, confirmClearStock: true }, 409);
  await buyer(`/dealer-orders/${id}`, 'PATCH', { status: 'cancelled' });
  assert.equal((await owner('/dealer')).stock[0].quantity, 5);
  assert.ok((await buyer('/dealer-orders'))[0].cancelledAt);
  const [notice] = await owner('/notifications');
  assert.equal(notice.orderId, id);
  assert.equal(notice.stage, 'cancelled');
  assert.equal(notice.audience, 'seller');
});

test('licence is valid through its last Indian calendar day and expired stock disappears', async t => {
  const { owner, admin, guest, db } = await approvedShop(t);
  await owner('/dealer/stock', 'POST', stock, 201);
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
  db.prepare('UPDATE dealers SET expiry=?').run(today);
  const { dealer } = await owner('/dealer');
  assert.equal(dealer.daysLeft, 0);
  assert.equal(dealer.active, true);
  assert.equal((await guest('/dealer-products?pin=507001')).length, 1);
  db.exec("UPDATE dealers SET expiry='2000-01-01'");
  assert.equal((await admin('/dealer/reviews'))[0].expired, true);
  assert.equal((await owner('/dealer')).dealer.active, false);
  assert.deepEqual(await guest('/dealer-products?pin=507001'), []);
  await owner('/dealer/stock', 'POST', stock, 403);
});

test('dealer profile, PIN coverage and archiving share the same visibility rules', async t => {
  const { owner, guest, review } = await approvedShop(t);
  const { id } = await owner('/dealer/stock', 'POST', stock, 201);
  const path = `/dealer/stock/${id}`;
  await owner(path, 'PATCH', { name: 'Local compost', pack: '10 kg' });
  await owner('/dealer/pins', 'PUT', { pins: ['000000'] }, 400);
  await owner('/dealer/pins', 'PUT', { pins: ['507003'] });
  const profile = `/dealers/${review.id}?pin=507003`;
  await guest(`/dealers/${review.id}?pin=507001`, 'GET', undefined, 404);
  const shop = await guest(profile);
  assert.equal(shop.products[0].name, 'Local compost');
  assert.equal(shop.products[0].pack, '10 kg');
  assert.equal(shop.licence, undefined);
  assert.equal(shop.phone, undefined);
  await owner(path, 'PATCH', { archived: true });
  await guest(profile, 'GET', undefined, 404);
  await owner(`/dealer-products/${id}/contact?pin=507003`, 'GET', undefined, 404);
  await owner(path, 'PATCH', { archived: false });
  assert.equal((await guest(profile)).products.length, 1);
});

test('only the current approved review counts; pending edits and identities stay private', async t => {
  const { admin, owner, guest, buyer } = await approvedShop(t);
  const { id } = await owner('/dealer/stock', 'POST', stock, 201);
  const path = `/dealer-products/${id}/reviews?pin=507001`;
  const review = { rating: 5, comment: 'Good packaging' };
  await guest(path, 'PUT', review, 401);
  await owner(path, 'PUT', review, 403);
  await buyer(path, 'PUT', { ...review, rating: 6 }, 400);
  await buyer(path, 'PUT', review);
  assert.equal((await buyer(path)).mine.status, 'pending');
  assert.deepEqual((await guest(path)).reviews, []);
  await buyer('/dealer/moderation', 'GET', undefined, 403);
  const [row] = await admin('/dealer/moderation');
  const decision = `/dealer/moderation/${row.id}`;
  await buyer(path, 'PUT', { rating: 4, comment: 'Updated' });
  await admin(decision, 'PATCH', { status: 'approved', revision: row.revision }, 409);
  const [edited] = await admin('/dealer/moderation');
  await admin(decision, 'PATCH', { status: 'approved', revision: edited.revision });
  const [item] = await guest('/dealer-products?pin=507001');
  assert.equal(item.rating, 4);
  assert.equal(item.reviewCount, 1);
  assert.equal((await owner('/dealer')).stock[0].rating, 4);
  const [published] = (await guest(path)).reviews;
  assert.equal(published.comment, 'Updated');
  assert.equal(published.deliveryMatched, 0);
  assert.equal(published.userId, undefined);
  await owner(`/dealer/stock/${id}`, 'PATCH', { name: 'Different product' }, 409);
  await buyer(path, 'PUT', review);
  assert.equal((await guest('/dealer-products?pin=507001'))[0].reviewCount, 0);
  assert.equal((await owner('/dealer')).stock[0].reviewCount, 0);
  const [pending] = await admin('/dealer/moderation');
  await admin(decision, 'PATCH', { status: 'rejected', revision: pending.revision });
  assert.equal((await buyer(path)).mine.status, 'rejected');
  assert.deepEqual((await guest(path)).reviews, []);
});

test('favourites sync across sessions, stay private and reject unknown products', async t => {
  const { client, login } = await start(t);
  await client()('/favourites', 'GET', undefined, 401);
  const first = await login(1);
  const second = await login(1);
  const other = await login(2);
  await first('/favourites/999', 'PUT', { saved: true }, 404);
  await first('/favourites/1', 'PUT', { saved: 'false' }, 400);
  assert.deepEqual(await first('/favourites/1', 'PUT', { saved: true }), [1]);
  assert.deepEqual(await second('/favourites'), [1]);
  assert.deepEqual(await other('/favourites'), []);
  await second('/favourites/1', 'PUT', { saved: false });
  assert.deepEqual(await first('/favourites'), []);
});

test('demo checkout uses catalog prices and keeps order history private', async t => {
  const { client, login } = await start(t);
  const guest = client();
  const [product] = await guest('/products');
  const line = { id: product.id, quantity: 2, price: 1 };
  const order = { address: 'Demo farm', state: 'Tamil Nadu', district: 'Salem', pin: '636001', items: [line] };
  await guest('/orders', 'POST', order, 401);
  await guest('/recent-purchases', 'GET', undefined, 401);
  const farmer = await login(1);
  await farmer('/orders', 'POST', { ...order, district: 'Ariyalur' }, 409);
  await farmer('/orders', 'POST', { ...order, state: 'Punjab' }, 400);
  for (const items of [[], [line, line], [{ id: -1, quantity: 1 }], [{ ...line, quantity: 0 }]]) {
    await farmer('/orders', 'POST', { ...order, items }, 400);
  }
  await farmer('/orders', 'POST', { ...order, pin: '123' }, 400);
  const placed = await farmer('/orders', 'POST', order, 201);
  assert.equal(placed.total, 2 * product.price);
  const history = await farmer('/orders');
  assert.equal(history.length, 1);
  assert.equal(history[0].address, 'Demo farm, Salem, Tamil Nadu');
  assert.deepEqual(history[0].items, [{ ...product, quantity: 2 }]);
  assert.deepEqual(await farmer('/recent-purchases'), [product.id]);
  const other = await login(2);
  assert.deepEqual(await other('/orders'), []);
  assert.deepEqual(await other('/recent-purchases'), []);
  const cancel = `/orders/${placed.id}/cancel`;
  await guest(cancel, 'POST', {}, 401);
  await other(cancel, 'POST', {}, 404);
  assert.equal((await farmer('/orders'))[0].cancelledAt, null);
  const cancelled = await farmer(cancel, 'POST', {});
  assert.ok(cancelled.cancelledAt);
  assert.deepEqual(await farmer(cancel, 'POST', {}), cancelled);
  assert.equal((await farmer('/orders'))[0].cancelledAt, cancelled.cancelledAt);
  const alerts = await farmer('/notifications');
  assert.deepEqual(alerts.map(row => [row.audience, row.stage]), [['demo', 'cancelled'], ['demo', 'placed']]);
  await other('/notifications/read', 'PATCH', { through: alerts[0].id });
  assert.ok((await farmer('/notifications')).every(row => !row.readAt));
  assert.deepEqual(await farmer('/recent-purchases'), []);
});

const item = { kind: 'crop', title: 'Tomato', state: 'Tamil Nadu', district: 'Salem', price: 25, quantity: '500', unit: 'kg' };

test('Telangana directory adds locations without inventing supply and tracks only active services', async t => {
  const coverage = require('./launch-coverage');
  const { login, db } = await start(t);
  const owner = await login(1);
  const locations = (await owner('/areas')).filter(row => row.state === 'Telangana');
  assert.equal(new Set(locations.map(row => row.district)).size, 33);
  assert.deepEqual(locations.find(row => row.district === 'Mulugu').stock, []);
  assert.deepEqual((await coverage(db)).operators, []);
  db.prepare('INSERT INTO mandi_snapshots VALUES (?,?,?)').run('Telangana-government', Date.now(), JSON.stringify({
    records: [
      { district: 'Khammam', commodity: 'Chilli', date: '05/02/2025' },
      { district: 'Khammam', commodity: 'Cotton', date: '2025-01-01' }
    ]
  }));
  assert.deepEqual((await coverage(db)).mandi, { districts: 1, crops: 2, latest: '2025-02-05', today: 0 });
  const { id } = await owner('/listings', 'POST', {
    ...item, kind: 'equipment', machine: 'tractor', operatorConsent: true, title: 'Tractor', unit: 'hour', state: 'Telangana', district: 'Rangareddy'
  }, 201);
  assert.deepEqual((await coverage(db)).operators, ['Ranga Reddy']);
  assert.equal((await owner('/listings?kind=equipment&state=Telangana&district=Ranga+Reddy')).length, 1);
  await owner(`/listings/${id}`, 'DELETE');
  assert.deepEqual((await coverage(db)).operators, []);
});
test('a second app instance reads saved listings and profiles from disk', async t => {
  const folder = mkdtempSync(join(tmpdir(), 'farmconnect-test-'));
  const file = join(folder, 'test.sqlite');
  const first = await start(t, file);
  const owner = await first.login(1);
  await owner('/listings', 'POST', item, 201);
  const second = await start(t, file);
  t.after(() => rmSync(folder, { recursive: true }));
  const [row] = await second.client()('/listings?kind=crop');
  assert.equal(row.ownerName, 'Test 1');
  assert.equal(row.title, item.title);
});
test('crop calendar schedules existing cycles once, reschedules pending checks and keeps completed history', async t => {
  const { login, db } = await start(t);
  const owner = await login(1);
  const crop = { id: 2, crop: 'paddy', sowing: '2096-02-28', harvest: '2096-03-03' };
  const farm = { revision: 2, name: 'Farm', acres: 1, crops: [crop], tasks: [], ledger: [] };
  db.prepare('UPDATE users SET farmData=? WHERE id=?').run(JSON.stringify(farm), (await owner('/session')).user.id);
  const save = (revision, body) => owner('/my-farm', 'PATCH', { revision, ...body });
  const { tasks } = await owner('/my-farm');
  assert.deepEqual(tasks.map(row => row.date), ['2096-02-28','2096-02-29','2096-03-01','2096-03-02','2096-03-03']);
  await save(2, { kind: 'tasks', action: 'toggle', id: tasks[1].id });
  await save(3, { kind: 'tasks', action: 'remove', id: tasks[2].id });
  const edited = await save(4, { ...crop, kind: 'crops', action: 'edit', harvest: '2096-03-11' });
  assert.equal(edited.tasks.length, 4);
  assert.equal(edited.tasks[1].date, '2096-02-29');
  assert.equal(edited.tasks[3].date, '2096-03-11');
  await save(5, { kind: 'crops', action: 'remove', id: 2 });
  const history = (await owner('/my-farm')).tasks;
  assert.equal(history.length, 1);
  assert.equal(history[0].done, true);
  assert.equal(history[0].crop, 'paddy');
  assert.equal(history[0].date, '2096-02-29');
});

test('price watches work without a farm, sync by account and only alert for matching current prices', async t => {
  const { login, client, db } = await start(t);
  const env = process.env;
  process.env = { ...env, DATA_GOV_IN_API_KEY: 'test' };
  t.after(() => { process.env = env; });
  const { collectPrices } = require('./price-trends');
  const owner = await login(1);
  const second = await login(1);
  const other = await login(2);
  await client()('/price-watches', 'GET', undefined, 401);
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
  const item = { state: 'Tamil Nadu', district: 'Salem', market: 'Town', commodity: 'Cotton', grade: 'A' };
  const save = (revision, fields, status) => owner('/my-farm', 'PATCH', {
    revision, kind: 'watches', action: 'save', ...item, ...fields
  }, status);
  await save(0, { target: -1, direction: 'above' }, 400);
  await save(0, { target: 2000, direction: 'above' });
  await save(1, { market: 'Other' });
  const collect = (modal, options = {}) => collectPrices(db, item.state, {
    records: [{ ...item, date: today, modal, ...options }], fetchedAt: Date.now()
  });
  await collect(2300, { grade: 'B' });
  await collect(2100, { date: new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10) });
  assert.deepEqual(await owner('/notifications'), []);
  await collect(2000);
  const [alert] = await second('/notifications');
  assert.equal(alert.audience, 'price');
  assert.equal(alert.modal, 2000);
  assert.deepEqual(await other('/notifications'), []);
  assert.deepEqual((await other('/price-watches')).watches, []);
  await owner('/my-farm', 'PATCH', { revision: 2, kind: 'reminders', action: 'read', day: today, priceIds: [alert.id] });
  assert.ok((await second('/notifications'))[0].readAt);
  await save(3, { target: 1900, direction: 'below' });
  assert.equal((await second('/price-watches')).watches.length, 2);
  assert.deepEqual(await owner('/notifications'), []);
  await collect(1800);
  assert.equal((await owner('/notifications'))[0].readAt, null);
  await save(4, { action: 'remove', id: alert.id });
  assert.deepEqual(await second('/notifications'), []);
});

test('farm bell covers overdue through seven days, isolates users and clears completed work', async t => {
  const { login } = await start(t);
  const owner = await login(1);
  const other = await login(2);
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
  const day = n => new Date(Date.parse(today) + n * 86400000).toISOString().slice(0, 10);
  const save = (revision, body) => owner('/my-farm', 'PATCH', { revision, ...body });
  await save(0, { kind: 'farm', action: 'save', name: 'Field', acres: 1 });
  await save(1, { kind: 'crops', action: 'add', crop: 'cotton', sowing: today, harvest: day(28) });
  await save(2, { kind: 'tasks', action: 'add', label: 'Repair pump', date: day(-1) });
  await save(3, { kind: 'tasks', action: 'add', label: 'Call dealer', date: day(8) });
  const dashboard = await owner('/my-farm/summary');
  assert.deepEqual(dashboard.harvests, [{ crop: 'cotton', harvest: day(28) }]);
  assert.ok(dashboard.overdue >= 1);
  const rows = await owner('/notifications');
  assert.deepEqual(rows.map(row => row.stage), ['overdue', 'today', 'upcoming']);
  assert.equal(rows[2].date, day(7));
  assert.deepEqual(await other('/notifications'), []);
  await save(4, { kind: 'reminders', action: 'read', day: today });
  assert.ok((await owner('/notifications')).every(row => row.readAt));
  await save(5, { kind: 'tasks', action: 'toggle', id: rows[1].id });
  assert.equal((await owner('/notifications')).length, 2);
  await save(6, { kind: 'tasks', action: 'toggle', id: rows[1].id });
  assert.equal((await owner('/notifications'))[1].readAt, null);
});

test('ledger tags validate on creation and can be changed or cleared without altering financial records', async t => {
  const { login } = await start(t);
  const owner = await login(1);
  const save = (revision, body, status) => owner('/my-farm', 'PATCH', { revision, kind: 'ledger', ...body }, status);
  await save(0, { kind: 'farm', action: 'save', name: 'Field', acres: 1 });
  const row = { action: 'add', label: 'Seeds', date: '2026-03-01', type: 'expense', amount: 30.05 };
  await save(1, { ...row, crop: 'invalid' }, 400);
  await save(1, { ...row, category: 'invalid' }, 400);
  const original = (await save(1, row)).ledger[0];
  const tag = { action: 'tag', id: original.id, crop: 'paddy', category: 'seeds' };
  await save(2, { ...tag, category: ['seeds'] }, 400);
  await save(2, { ...tag, amount: 99, type: 'income', label: 'Other' });
  assert.deepEqual((await owner('/my-farm')).ledger[0], { ...original, crop: 'paddy', category: 'seeds' });
  await save(2, tag, 409);
  const cleared = await save(3, { ...tag, crop: '', category: '' });
  assert.deepEqual(cleared.ledger, [original]);
  const added = await save(4, { ...row, category: 'labour' });
  assert.equal(added.ledger[1].category, 'labour');
});

test('private farm records validate timelines, money and concurrent edits', async t => {
  const { login, client } = await start(t);
  await client()('/my-farm', 'GET', undefined, 401);
  const owner = await login(1);
  const second = await login(1);
  const other = await login(2);
  const save = (revision, body, status) => owner('/my-farm', 'PATCH', { revision, action: 'add', ...body }, status);
  await save(0, { kind: 'farm', action: 'save', name: 'Farm', acres: 2.5 });
  const crop = { kind: 'crops', crop: 'paddy', sowing: '2026-02-10', harvest: '2026-06-15' };
  await save(1, { ...crop, harvest: '2026-02-29' }, 400);
  await save(1, { ...crop, harvest: crop.sowing }, 400);
  await save(1, crop);
  await save(2, { ...crop, crop: 'cotton' });
  await second('/my-farm', 'PATCH', { ...crop, action: 'add', revision: 1 }, 409);
  const task = await save(3, { kind: 'tasks', label: 'Inspect field', date: '2026-03-01' });
  const manual = task.tasks.find(row => row.label === 'Inspect field');
  await save(4, { kind: 'tasks', id: manual.id, action: 'toggle' });
  const expense = { kind: 'ledger', type: 'expense', label: 'Seeds', date: '2026-02-01', amount: 100.55 };
  await save(5, { ...expense, amount: 0.001 }, 400);
  await save(5, expense);
  const farm = await second('/my-farm');
  assert.equal(farm.tasks.find(row => row.id === manual.id).done, true);
  assert.equal(farm.ledger[0].paise, 10055);
  const summary = await owner('/my-farm/summary');
  assert.equal(summary.name, 'Farm');
  assert.equal(summary.pending, 10);
  assert.equal(summary.tasks.length, 2);
  assert.equal(summary.ledger, undefined);
  assert.deepEqual((await other('/my-farm/summary')).tasks, []);
  await client()('/my-farm/summary', 'GET', undefined, 401);
  assert.equal(farm.crops.length, 2);
  assert.equal((await other('/my-farm')).revision, 0);
  assert.equal((await owner('/session')).user.farmData, undefined);
  const edited = await save(6, { ...crop, action: 'edit', id: farm.crops[0].id, harvest: '2026-06-17' });
  assert.equal(edited.crops[0].harvest, '2026-06-17');
  assert.deepEqual((await save(7, { kind: 'ledger', action: 'remove', id: farm.ledger[0].id })).ledger, []);
});

test('profile photos persist across edits and are public only through visible listings', async t => {
  const { login, client } = await start(t);
  const owner = await login(1);
  const guest = client();
  const sharp = require('sharp');
  const photo = (await sharp({ create: { width: 640, height: 480, channels: 3, background: 'green' } })
    .png().toBuffer()).toString('base64');
  const details = { name: 'Farmer', district: 'Salem', state: 'Tamil Nadu' };
  await guest('/profile/photo', 'GET', undefined, 401);
  await owner('/profile', 'PUT', { ...details, photo });
  await owner('/profile', 'PUT', { ...details, name: 'New name' });
  assert.equal((await owner('/session')).user.hasProfilePhoto, 1);
  const saved = await owner('/profile/photo');
  const meta = await sharp(saved).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height], ['jpeg', 320, 240]);
  await owner('/profile', 'PUT', { ...details, photo: 'invalid' }, 400);
  assert.deepEqual(await owner('/profile/photo'), saved);
  const { id } = await owner('/listings', 'POST', item, 201);
  const url = `/listings/${id}/owner-photo`;
  const [listing] = await guest('/listings?kind=crop');
  assert.equal(listing.hasOwnerPhoto, 1);
  assert.equal(listing.profilePhoto, undefined);
  assert.deepEqual(await guest(url), saved);
  await owner('/profile', 'PUT', { ...details, photo: null });
  await guest(url, 'GET', undefined, 404);
  await owner('/profile/photo', 'GET', undefined, 404);
  await owner('/profile', 'PUT', { ...details, photo });
  await owner(`/listings/${id}`, 'DELETE');
  await guest(url, 'GET', undefined, 404);
  assert.deepEqual(await owner('/profile/photo'), saved);
});

test('equipment photos are separate from owner photos and disappear on deactivation', async t => {
  const { login, client } = await start(t);
  const owner = await login(1);
  const guest = client();
  const sharp = require('sharp');
  const photo = (await sharp({ create: { width: 1200, height: 800, channels: 3, background: 'blue' } })
    .png().toBuffer()).toString('base64');
  const service = { ...item, kind: 'equipment', machine: 'other', title: 'Land levelling', unit: 'hour', operatorConsent: true, photo };
  await owner('/listings', 'POST', { ...service, crop: 'tomato' }, 400);
  const { id } = await owner('/listings', 'POST', service, 201);
  const [listing] = await guest('/listings?kind=equipment');
  assert.equal(listing.hasPhoto, 1);
  assert.equal(listing.hasOwnerPhoto, 0);
  assert.equal(listing.photo, undefined);
  const url = `/listings/${id}/photo`;
  const image = await sharp(await guest(url)).metadata();
  assert.deepEqual([image.format, image.width, image.height], ['jpeg', 960, 640]);
  await owner(`/listings/${id}`, 'DELETE');
  await guest(url, 'GET', undefined, 404);
});

test('seller photos are available only for active crops and not embedded in search', async t => {
  const { login, client } = await start(t);
  const owner = await login(1);
  const guest = client();
  const sharp = require('sharp');
  const photo = (await sharp({ create: { width: 30, height: 40, channels: 3, background: 'red' } })
    .png().toBuffer()).toString('base64');
  await owner('/listings', 'POST', { ...item, crop: 'invalid' }, 400);
  await owner('/listings', 'POST', { ...item, photo: 'not an image' }, 400);
  const { id } = await owner('/listings', 'POST', { ...item, crop: 'tomato', photo }, 201);
  const [listing] = await guest('/listings?kind=crop');
  assert.equal(listing.crop, 'tomato');
  assert.equal(listing.hasPhoto, 1);
  assert.equal(listing.photo, undefined);
  const url = `/listings/${id}/photo`;
  assert.equal((await sharp(await guest(url)).metadata()).format, 'jpeg');
  await owner(`/listings/${id}`, 'DELETE');
  await guest(url, 'GET', undefined, 404);
});

test('public search filters by location, hides phones and respects ownership', async t => {
  const { client, login } = await start(t);
  const owner = await login(1);
  const buyer = await login(2);
  const { id } = await owner('/listings', 'POST', item, 201);
  const search = '/listings?kind=crop&q=tom&state=tamil&district=salem';
  const rows = await client()(search);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].phone, undefined);
  const shared = `/listings?kind=crop&id=${id}`;
  assert.deepEqual(await client()(shared), rows);
  assert.deepEqual(await client()(`/listings?kind=equipment&id=${id}`), []);
  await client()('/listings?kind=crop&id=invalid', 'GET', undefined, 400);
  assert.deepEqual(await client()('/suggestions?q=TOM'), [{ title: item.title, kind: 'crop' }]);
  assert.deepEqual(await client()('/suggestions?q=TOM&district=Pune'), []);
  assert.deepEqual(await buyer('/listings?kind=crop&district=Chennai'), []);
  await client()(`/listings/${id}/contact`, 'GET', undefined, 401);
  assert.equal((await buyer(`/listings/${id}/contact`)).phone, '+919000000001');
  await buyer(`/listings/${id}`, 'DELETE', undefined, 403);
  await owner(`/listings/${id}`, 'DELETE');
  assert.deepEqual(await buyer(search), []);
  assert.deepEqual(await client()(shared), []);
  assert.deepEqual(await client()('/suggestions?q=tom'), []);
});

test('daily listings stay out of service search while old bookings keep their dates and price', async t => {
  const { login, db } = await start(t);
  const owner = await login(1);
  const farmer = await login(2);
  const { id } = await owner('/listings', 'POST', { ...item, kind: 'equipment', machine: 'tractor', operatorConsent: true, title: 'Tractor', unit: 'acre' }, 201);
  db.prepare("UPDATE listings SET unit='day' WHERE id=?").run(id);
  const requester = (await farmer('/session')).user.id;
  db.prepare("INSERT INTO bookings(listingId, requesterId, startDate, endDate) VALUES(?,?,'2024-01-01','2024-01-03')").run(id, requester);
  assert.deepEqual(await farmer('/listings?kind=equipment'), []);
  assert.deepEqual(await farmer('/suggestions?q=tractor'), []);
  const [old] = await farmer('/bookings');
  assert.deepEqual([old.unit, old.price, old.startDate, old.endDate], ['day', 25, '2024-01-01', '2024-01-03']);
  await farmer('/bookings', 'POST', { listingId: id, startDate: '2099-01-01', acres: 1, location: 'Farm' }, 404);
});

test('first service registers the operator atomically with consent, never on crop listings', async t => {
  const { login } = await start(t);
  const owner = await login(1);
  const service = { ...item, kind: 'equipment', machine: 'tractor', title: 'Ploughing', unit: 'hour' };
  await owner('/listings', 'POST', { ...item, operatorConsent: true }, 201);
  await owner('/listings', 'POST', service, 400);
  await owner('/listings', 'POST', { ...service, operatorConsent: 'true' }, 400);
  await owner('/listings', 'POST', { ...service, operatorConsent: true, title: '' }, 400);
  assert.equal((await owner('/session')).user.operatorRegisteredAt, null);
  const first = await owner('/listings', 'POST', { ...service, operatorConsent: true }, 201);
  assert.ok(first.operatorRegisteredAt);
  assert.equal((await owner('/session')).user.operatorRegisteredAt, first.operatorRegisteredAt);
  const next = await owner('/listings', 'POST', { ...service, unit: 'acre' }, 201);
  assert.equal(next.operatorRegisteredAt, first.operatorRegisteredAt);
  assert.equal((await owner('/listings?kind=equipment'))[0].operatorRegisteredAt, undefined);
});

test('hourly services accept only hours and keep the rounded charge in history', async t => {
  const { login } = await start(t);
  const owner = await login(1);
  const farmer = await login(2);
  const { id } = await owner('/listings', 'POST', {
    ...item, kind: 'equipment', title: 'Ploughing', machine: 'tractor', operatorConsent: true, price: 500.01, unit: 'hour'
  }, 201);
  assert.equal((await farmer('/listings?kind=equipment'))[0].unit, 'hour');
  const job = { listingId: id, startDate: '2099-02-01', location: 'Farm' };
  for (const quantity of [{ acres: 1 }, { hours: 1, acres: 2 }, { hours: 0 }, { hours: 0.123 }]) {
    await farmer('/bookings', 'POST', { ...job, ...quantity }, 400);
  }
  await farmer('/bookings', 'POST', { ...job, hours: 1.5, total: 2 }, 201);
  const [booking] = await owner('/bookings');
  assert.equal(booking.hours, 1.5);
  assert.equal(booking.acres, null);
  assert.equal(booking.total, 750.02);
});

test('per-acre jobs use the operator rate and allow independent approvals on the same day', async t => {
  const { login } = await start(t);
  const owner = await login(1);
  const renter = await login(2);
  const other = await login(3);
  const service = { ...item, kind: 'equipment', title: 'Ploughing', machine: 'tractor', operatorConsent: true, price: 800.02, unit: 'acre' };
  await owner('/listings', 'POST', { ...service, unit: 'day' }, 400);
  const { id } = await owner('/listings', 'POST', service, 201);
  await renter(`/listings/${id}/contact`, 'GET', undefined, 404);
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const request = { listingId: id, startDate: today, acres: 1.25, location: 'East field', total: 1 };
  await owner('/bookings', 'POST', request, 403);
  await renter('/bookings', 'POST', { ...request, startDate: '2099-02-30' }, 400);
  for (const acres of [0, -1, 1.001, '2']) await renter('/bookings', 'POST', { ...request, acres }, 400);
  await renter('/bookings', 'POST', { ...request, location: '  ' }, 400);
  await renter('/bookings', 'POST', request, 201);
  await renter('/bookings', 'POST', request, 409);
  const [booking] = await owner('/bookings');
  assert.equal(booking.total, 1000.03);
  assert.equal(booking.location, request.location);
  assert.equal(booking.acres, 1.25);
  assert.equal(booking.phone, null);
  assert.deepEqual(await other('/bookings'), []);
  const url = `/bookings/${booking.id}`;
  await renter(url, 'PATCH', { status: 'approved' }, 403);
  const overlap = { ...request, location: 'West field' };
  await other('/bookings', 'POST', overlap, 201);
  await owner(url, 'PATCH', { status: 'approved' });
  const [second] = await other('/bookings');
  assert.equal(second.status, 'pending');
  await owner(`/bookings/${second.id}`, 'PATCH', { status: 'approved' });
  assert.equal((await renter('/bookings'))[0].phone, '+919000000001');
  await other('/bookings', 'POST', overlap, 409);
  await owner(`/listings/${id}`, 'DELETE', undefined, 409);
  await renter(url, 'PATCH', { status: 'cancelled' });
  assert.equal((await other('/bookings'))[0].status, 'approved');
  await renter('/bookings', 'POST', request, 201);
});
