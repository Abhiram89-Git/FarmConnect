const assert = require('node:assert/strict');
const test = require('node:test');
const database = require('./database');

test('Netlify preserves listing queries, JPEG bytes and secure sign-out cookies', async t => {
  const env = process.env;
  process.env = { ...env, FIREBASE_PROJECT_ID: '', POSTGRES_URL: 'postgres://pilot@db.invalid/test' };
  t.after(() => { process.env = env; });
  const photo = Buffer.from([255, 216, 255, 217]);
  const queries = [];
  t.mock.method(database, 'runtimePool', () => ({
    async query(sql, args) {
      queries.push(args);
      return { fields: [], rows: sql.includes('SELECT l.photo') ? [{ photo }] : [] };
    }
  }));
  const { handler } = require('./netlify/functions/api');
  const headers = { 'x-nf-client-connection-ip': '192.0.2.1', 'x-farmconnect': '1' };
  const log = t.mock.method(console, 'error', () => {});
  const validUrl = process.env.POSTGRES_URL;
  delete process.env.POSTGRES_URL;
  const check = () => handler({ path: '/api/ready', httpMethod: 'GET', headers }, {});
  assert.equal((await check()).statusCode, 503);
  process.env.POSTGRES_URL = 'not a valid URL';
  const invalid = await check();
  assert.equal(invalid.statusCode, 503);
  assert.deepEqual(JSON.parse(invalid.body), { error: 'Database configuration unavailable.' });
  assert.deepEqual(log.mock.calls.map(call => call.arguments), [['POSTGRES_URL_MISSING'], ['POSTGRES_URL_INVALID']]);
  log.mock.restore();
  process.env.POSTGRES_URL = validUrl;
  const listings = await handler({
    path: '/api/listings', httpMethod: 'GET', headers,
    queryStringParameters: { kind: 'equipment', q: 'seed drill' }
  }, {});
  assert.equal(listings.statusCode, 200);
  assert.deepEqual(queries[0], ['equipment', 'seed drill', '', '']);
  const image = await handler({ path: '/api/listings/1/photo', httpMethod: 'GET', headers }, {});
  assert.equal(image.isBase64Encoded, true);
  assert.deepEqual(Buffer.from(image.body, 'base64'), photo);
  const logout = await handler({ path: '/api/logout', httpMethod: 'POST', headers }, {});
  assert.match(logout.headers['set-cookie'], /^farm_session=; Path=\/api; .*HttpOnly; Secure; SameSite=Lax/);
});
