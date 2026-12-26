const serverless = require('serverless-http');
const createApp = require('../../index');
const { runtimePool } = require('../../database');

// Reuse connections on warm invocations. Never store customer data on ephemeral disk.
process.env.NODE_ENV = 'production';
const pool = runtimePool({ ...process.env, POSTGRES_CA_FILE: 'prod-ca-2021.crt' });
const handle = serverless(createApp({ postgresPool: pool }), { binary: ['image/jpeg'] });

exports.handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  const sourceIp = event.headers['x-nf-client-connection-ip'];
  return handle({ ...event, requestContext: { identity: { sourceIp } } }, context);
};
