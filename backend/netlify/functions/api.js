const serverless = require('serverless-http');
const createApp = require('../../index');
const { runtimePool } = require('../../database');

let handle;

exports.handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  if (!handle) {
    process.env.NODE_ENV = 'production';
    const url = process.env.POSTGRES_URL;
    if (!url || !URL.canParse(url)) {
      console.error(url ? 'POSTGRES_URL_INVALID' : 'POSTGRES_URL_MISSING');
      return {
        statusCode: 503,
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
        body: JSON.stringify({ error: 'Database configuration unavailable.' })
      };
    }
    const pool = runtimePool({
      POSTGRES_URL: url,
      POSTGRES_CA_FILE: 'prod-ca-2021.crt',
      POSTGRES_MIGRATION_URL: process.env.POSTGRES_MIGRATION_URL
    });
    handle = serverless(createApp({ postgresPool: pool }), { binary: ['image/jpeg'] });
  }
  const sourceIp = event.headers['x-nf-client-connection-ip'];
  return handle({ ...event, requestContext: { identity: { sourceIp } } }, context);
};
