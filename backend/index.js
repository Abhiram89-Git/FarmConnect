const express = require('express');
const { rateLimit } = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const { registerAccount, fail } = require('./account');
const registerMarket = require('./market');
const registerFarm = require('./my-farm');
const registerShop = require('./shop');
const registerDealers = require('./dealers');
const registerNotifications = require('./notifications');
const registerServices = require('./services');
const { databaseEngine, postgresStore, runtimePool } = require('./database');

function monitorRequest(req, res, next) {
  const started = performance.now();
  res.once('close', () => {
    const status = res.writableFinished ? res.statusCode : null;
    const entry = JSON.stringify({
      time: new Date().toISOString(),
      event: status === null ? 'request_aborted' : 'request',
      method: req.method,
      route: req.route?.path || 'unmatched',
      status,
      durationMs: Math.round(performance.now() - started),
      errorCode: res.locals.errorCode
    });
    if (status >= 500) console.error(entry);
    else if (status === null || status === 429) console.warn(entry);
    else console.log(entry);
  });
  next();
}

function openSqlite(database, local) {
  const { DatabaseSync } = require('node:sqlite');
  if (!database) {
    const folder = (!local && process.env.DATA_DIR) || path.join(__dirname, 'data');
    mkdirSync(folder, { recursive: true });
    database = path.join(folder, local ? 'development.sqlite' : 'farm.sqlite');
  }
  const db = new DatabaseSync(database);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
  return db;
}

function createApp({ database, local = false, deliverCode, postgresPool } = {}) {
  if (local && process.env.NODE_ENV === 'production') throw new Error('Local OTP is disabled in production');
  if (postgresPool && (local || database)) throw new Error('PostgreSQL cannot be combined with local OTP or a SQLite file.');
  const db = postgresPool ? postgresStore(postgresPool) : openSqlite(database, local);
  const app = express();
  app.locals.db = db;
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  const production = process.env.NODE_ENV === 'production';
  if (production) app.use('/api', monitorRequest);
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (local && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.ip)) {
      fail(403, 'Test mode is available on this computer only.');
    }
    if (!['GET', 'HEAD'].includes(req.method) && req.get('X-FarmConnect') !== '1') {
      fail(403, 'Use the FarmConnect app to submit this request.');
    }
    next();
  });
  app.use(express.json({ limit: '24kb', type: req =>
    req.is('application/json') && !/^\/api\/(?:dealer\/stock(?:\/\d+)?|listings|profile|crop-check)\/?$/i.test(req.path)
  }), cookieParser());
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.get('/api/ready', async (req, res) => {
    try {
      // Probe real tables without reading account details or writing on every poll.
      await db.prepare('SELECT EXISTS(SELECT 1 FROM users), EXISTS(SELECT 1 FROM sessions)').get();
      if (db.postgres) {
        await db.prepare('SELECT announcement, "broadcastId" FROM order_notifications LIMIT 0').get();
        await db.prepare('SELECT "suspendedAt", "profilePhoto", "farmData" FROM users LIMIT 0').get();
      }
      if (db.postgres && app.locals.googleEnabled) {
        await db.prepare('SELECT "googleId" FROM users LIMIT 0').get();
      }
      const readOnly = db.postgres
        ? (await db.prepare('SHOW transaction_read_only').get()).transaction_read_only === 'on'
        : db.prepare('PRAGMA query_only').get().query_only;
      if (!readOnly) return res.json({ status: 'ready' });
      res.locals.errorCode = 'DB_QUERY_ONLY';
    } catch (error) {
      res.locals.errorCode = error.code || 'DB_UNAVAILABLE';
    }
    if (!production) console.error('Database readiness failed:', res.locals.errorCode);
    res.status(503).json({ status: 'unavailable' });
  });
  app.use('/api', rateLimit({ windowMs: 60000, limit: 180, message: { error: 'Too many requests. Please wait a minute.' } }));
  app.use('/api/auth', rateLimit({ windowMs: 600000, limit: 25, message: { error: 'Too many login attempts. Try again in 10 minutes.' } }));
  app.use('/api', (req, res, next) => {
    if (req.body === undefined) req.body = {};
    next();
  });
  if (db.postgres) app.param('id', (req, res, next, id) => {
    if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id))) fail(400, 'Invalid ID.');
    next();
  });
  const requireUser = registerAccount(app, db, local, deliverCode);
  registerFarm(app, db, requireUser);
  registerMarket(app, db, requireUser);
  registerShop(app, db, requireUser);
  const firebase = !local && Boolean(process.env.FIREBASE_PROJECT_ID);
  registerDealers(app, db, requireUser, firebase && process.env.DEALER_COD_ENABLED === 'true');
  registerNotifications(app, db, requireUser);
  registerServices(app, requireUser);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status || 500;
    if (status >= 500) {
      res.locals.errorCode = error.code || 'REQUEST_FAILED';
      if (!production) console.error('Request failed:', req.method, req.route?.path, res.locals.errorCode);
    }
    const message = error.type === 'entity.parse.failed' ? 'Invalid JSON.' :
      status === 500 ? 'Server error. Please try again.' : error.message;
    res.status(status).json({ error: message });
  });
  return app;
}

module.exports = createApp;

if (require.main === module) {
  const port = process.env.PORT === undefined ? 5000 : Number(process.env.PORT);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const local = process.argv.includes('--local-otp');
  if (process.platform === 'win32' && process.env.NODE_ENV !== 'production') {
    require('./local-network')();
  }
  const engine = databaseEngine(process.env, local);
  const app = createApp({ local, postgresPool: engine === 'postgres' ? runtimePool(process.env) : undefined });
  const host = local ? '127.0.0.1' : process.env.HOST || '127.0.0.1';
  app.listen(port, host, () => {
    console.log(`FarmConnect backend running at http://${host}:${port} (${engine})`);
    if (local) console.warn('LOCAL TEST MODE: no SMS sent. Use fictional data only.');
  }).on('error', (error) => {
    console.error('Failed to start FarmConnect backend:', error);
    process.exitCode = 1;
  });
}

