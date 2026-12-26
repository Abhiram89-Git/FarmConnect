const assert = require('node:assert/strict');
const test = require('node:test');
const database = require('./database');

test('Netlify preserves listing queries, JPEG bytes and secure sign-out cookies', async t => {
  const env = process.env;
  process.env = { ...env, FIREBASE_PROJECT_ID: '' };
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
