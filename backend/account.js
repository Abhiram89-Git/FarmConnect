const { randomBytes, randomInt, createHash } = require('node:crypto');
const { chatProvider } = require('./services');
const { districtName } = require('./telangana');
const { transaction } = require('./database');

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

function text(value, field, max = 80, optional = false) {
  if (optional && value == null) return '';
  if (typeof value !== 'string' || (!optional && !value.trim()) || value.trim().length > max) {
    fail(400, `Invalid ${field} (maximum ${max} characters).`);
  }
  return value.trim();
}

const digest = value => createHash('sha256').update(value).digest('hex');
const lifetime = 7 * 86400000;

function registerAccount(app, db, local, deliverCode = code => console.log(`Local test OTP: ${code}`)) {
  if (!db.postgres) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY, phone TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL DEFAULT '', district TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS sessions (
        hash TEXT PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
      );
    `);
    if (!db.prepare('PRAGMA table_info(users)').all().some(column => column.name === 'operatorRegisteredAt')) {
      db.exec('ALTER TABLE users ADD COLUMN operatorRegisteredAt INTEGER');
    }
  }
  const challenges = new Map();
  const cookie = local ? 'farm_test' : 'farm_session';
  const options = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/api' };
  const mode = local ? 'local' : process.env.FIREBASE_PROJECT_ID ? 'firebase' : 'disabled';
  app.use('/api', async (req, res, next) => {
    if (req.cookies[cookie]) {
      req.sessionHash = digest(req.cookies[cookie]);
      req.user = await db.prepare(`SELECT u.* FROM users u JOIN sessions s ON s."userId"=u.id
        WHERE s.hash=? AND s.expires>?`).get(req.sessionHash, Date.now());
    }
    next();
  });
  function requireUser(req, res, next) {
    if (!req.user) fail(401, 'Sign in first.');
    next();
  }
  async function login(req, res, phone) {
    const token = randomBytes(32).toString('hex');
    const user = await transaction(db, 'login', async db => {
      await db.prepare('INSERT INTO users(phone) VALUES(?) ON CONFLICT(phone) DO NOTHING').run(phone);
      const account = await db.prepare('SELECT * FROM users WHERE phone=?').get(phone);
      await db.prepare('DELETE FROM sessions WHERE expires<=? OR hash=?').run(Date.now(), req.sessionHash || '');
      await db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token), account.id, Date.now() + lifetime);
      return account;
    });
    res.cookie(cookie, token, { ...options, maxAge: lifetime }).json(user);
  }
  app.get('/api/session', (req, res) => {
    const aiProvider = chatProvider();
    res.json({ mode, user: req.user || null, aiConfigured: Boolean(aiProvider), aiProvider });
  });
  if (local) {
    app.post('/api/auth/code', (req, res) => {
      const { phone } = req.body;
      if (typeof phone !== 'string' || !/^\+91[6-9]\d{9}$/.test(phone)) fail(400, 'Enter an Indian mobile number.');
      const now = Date.now();
      for (const [key, challenge] of challenges) if (challenge.expires <= now) challenges.delete(key);
      const code = String(randomInt(100000, 1000000));
      const id = randomBytes(20).toString('hex');
      challenges.set(id, { phone, code, expires: now + 300000, tries: 5 });
      deliverCode(code);
      res.json({ id });
    });
    app.post('/api/auth/verify', (req, res) => {
      const { id, code } = req.body;
      const item = challenges.get(id);
      if (!item || item.expires <= Date.now()) fail(400, 'Code expired. Request another code.');
      if (--item.tries === 0) challenges.delete(id);
      if (item.code !== code) fail(400, 'Incorrect verification code.');
      challenges.delete(id);
      return login(req, res, item.phone);
    });
  } else if (mode === 'firebase') {
    const { initializeApp, getApps } = require('firebase-admin/app');
    const { getAuth } = require('firebase-admin/auth');
    const firebase = getApps()[0] || initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
    app.post('/api/auth/firebase', async (req, res) => {
      const token = text(req.body.token, 'ID token', 10000);
      let claims;
      try {
        claims = await getAuth(firebase).verifyIdToken(token);
      } catch (error) {
        if (!['auth/argument-error', 'auth/id-token-expired', 'auth/invalid-id-token'].includes(error.code)) throw error;
        fail(401, 'Phone verification failed. Request a new code.');
      }
      if (claims.firebase?.sign_in_provider !== 'phone' || !/^\+91[6-9]\d{9}$/.test(claims.phone_number) ||
          !(claims.auth_time > Date.now() / 1000 - 300)) fail(401, 'Verify your Indian mobile number again.');
      return login(req, res, claims.phone_number);
    });
  }
  app.put('/api/profile', requireUser, async (req, res) => {
    const { name, state, district } = req.body;
    const profile = await db.prepare('UPDATE users SET name=?, state=?, district=? WHERE id=? RETURNING *')
      .get(text(name, 'name'), text(state, 'state'), districtName(state.trim(), text(district, 'district')), req.user.id);
    res.json(profile);
  });
  app.post('/api/logout', async (req, res) => {
    if (req.sessionHash) await db.prepare('DELETE FROM sessions WHERE hash=?').run(req.sessionHash);
    res.clearCookie(cookie, options).json({ ok: true });
  });
  return requireUser;
}

module.exports = { registerAccount, fail, text };
