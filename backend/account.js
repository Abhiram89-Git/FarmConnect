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

function requirePhone(req, res, next) {
  if (!req.user.phone) fail(403, 'Sign in with your mobile number for this action.');
  next();
}

function setupAccounts(db) {
  const columns = db.prepare('PRAGMA table_info(users)').all();
  if (columns.some(column => column.name === 'googleId')) {
    if (!columns.some(column => column.name === 'suspendedAt')) db.exec('ALTER TABLE users ADD COLUMN suspendedAt INTEGER');
    if (!columns.some(column => column.name === 'profilePhoto')) db.exec('ALTER TABLE users ADD COLUMN profilePhoto BLOB');
    if (!columns.some(column => column.name === 'farmData')) db.exec('ALTER TABLE users ADD COLUMN farmData TEXT');
    return;
  }
  // SQLite cannot drop NOT NULL in place. Preserve user IDs and all referencing rows.
  db.exec('PRAGMA foreign_keys=OFF; BEGIN IMMEDIATE');
  try {
    db.exec(`CREATE TABLE users_new (
      id INTEGER PRIMARY KEY, phone TEXT UNIQUE, name TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT '', district TEXT NOT NULL DEFAULT '',
      operatorRegisteredAt INTEGER, googleId TEXT UNIQUE, suspendedAt INTEGER, profilePhoto BLOB, farmData TEXT,
      CHECK ((phone IS NULL) <> (googleId IS NULL))
    )`);
    if (columns.length) {
      const registered = columns.some(column => column.name === 'operatorRegisteredAt') ? 'operatorRegisteredAt' : 'NULL';
      db.exec(`INSERT INTO users_new(id,phone,name,state,district,operatorRegisteredAt)
        SELECT id,phone,name,state,district,${registered} FROM users;
        DROP TABLE users;`);
    }
    db.exec(`ALTER TABLE users_new RENAME TO users;
      CREATE TABLE IF NOT EXISTS sessions (
        hash TEXT PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
      )`);
    if (db.prepare('PRAGMA foreign_key_check').get()) throw new Error('Account migration found broken relationships.');
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  } finally {
    db.exec('PRAGMA foreign_keys=ON');
  }
}

const profileFields = `id, phone, name, state, district, "operatorRegisteredAt", "suspendedAt",
  CASE WHEN "profilePhoto" IS NOT NULL THEN 1 ELSE 0 END AS "hasProfilePhoto"`;

function requireSignedIn(req, res, next) {
  if (!req.user) fail(401, 'Sign in first.');
  next();
}

function registerAccount(app, db, local, deliverCode = code => console.log(`Local test OTP: ${code}`)) {
  if (!db.postgres) setupAccounts(db);
  const challenges = new Map();
  const cookie = local ? 'farm_test' : 'farm_session';
  const options = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/api' };
  const mode = local ? 'local' : process.env.FIREBASE_PROJECT_ID ? 'firebase' : 'disabled';
  const googleEnabled = mode === 'firebase' && process.env.GOOGLE_SIGN_IN_ENABLED === 'true';
  app.locals.googleEnabled = googleEnabled;
  const adminPhone = mode === 'firebase' && process.env.DEALER_ADMIN_PHONE;
  if (adminPhone && !/^\+91[6-9]\d{9}$/.test(adminPhone)) throw new Error('Invalid DEALER_ADMIN_PHONE. Use +91 and ten digits.');
  const adminUid = googleEnabled && process.env.DEALER_ADMIN_GOOGLE_UID;
  if (adminUid && (adminUid.length > 128 || adminUid.trim() !== adminUid)) throw new Error('Invalid DEALER_ADMIN_GOOGLE_UID.');
  const adminId = adminUid && digest(`${process.env.FIREBASE_PROJECT_ID}:${adminUid}`);
  app.locals.reviewEnabled = Boolean(adminPhone || adminId);
  const fields = adminId ? `${profileFields}, "googleId"` : profileFields;
  const isAdminAccount = account => Boolean((adminPhone && account.phone === adminPhone) || (adminId && account.googleId === adminId));
  app.locals.isAdminAccount = isAdminAccount;
  function publicProfile({ googleId, ...profile }) {
    if (isAdminAccount({ phone: profile.phone, googleId })) profile.admin = true;
    return profile;
  }
  app.use('/api', async (req, res, next) => {
    if (req.cookies[cookie]) {
      req.sessionHash = digest(req.cookies[cookie]);
      const account = await db.prepare(`SELECT ${fields} FROM users u JOIN sessions s ON s."userId"=u.id
        WHERE s.hash=? AND s.expires>?`).get(req.sessionHash, Date.now());
      if (account) req.user = publicProfile(account);
    }
    next();
  });
  const requireUser = [requireSignedIn, (req, res, next) => {
    if (req.user.suspendedAt != null) fail(403, 'Account suspended. Only existing orders and bookings can be managed.');
    next();
  }];
  app.patch('/api/admin/users/:id/suspension', requireUser, requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const { suspend, confirmed, suspendedAt } = req.body;
    if (!Number.isSafeInteger(id) || id < 1 || confirmed !== true || typeof suspend !== 'boolean' ||
        (suspend ? suspendedAt !== null : !Number.isSafeInteger(suspendedAt))) fail(400, 'Confirm the account status change.');
    const target = await db.prepare(`SELECT ${fields} FROM users WHERE id=?`).get(id);
    if (!target) fail(404, 'Account not found.');
    if (id === req.user.id || (suspend && isAdminAccount(target))) fail(403, 'Administrator accounts cannot be suspended.');
    const updated = suspend
      ? await db.prepare('UPDATE users SET "suspendedAt"=? WHERE id=? AND "suspendedAt" IS NULL').run(Date.now(), id)
      : await db.prepare('UPDATE users SET "suspendedAt"=NULL WHERE id=? AND "suspendedAt"=?').run(id, suspendedAt);
    if (!updated.changes) fail(409, 'Account status changed. Refresh the dashboard.');
    res.json({ ok: true });
  });
  async function login(req, res, identity, google = false) {
    const column = google ? '"googleId"' : 'phone';
    const token = randomBytes(32).toString('hex');
    const user = await transaction(db, 'login', async db => {
      await db.prepare(`INSERT INTO users(${column}) VALUES(?) ON CONFLICT(${column}) DO NOTHING`).run(identity);
      const account = await db.prepare(`SELECT ${fields} FROM users WHERE ${column}=?`).get(identity);
      await db.prepare('DELETE FROM sessions WHERE expires<=? OR hash=?').run(Date.now(), req.sessionHash || '');
      await db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token), account.id, Date.now() + lifetime);
      return account;
    });
    res.cookie(cookie, token, { ...options, maxAge: lifetime }).json(publicProfile(user));
  }
  app.get('/api/session', (req, res) => {
    const aiProvider = chatProvider();
    res.json({ mode, googleEnabled, user: req.user || null, aiConfigured: Boolean(aiProvider), aiProvider });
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
        fail(401, 'Verification failed. Sign in again.');
      }
      if (claims.firebase?.sign_in_provider === 'google.com') {
        if (!googleEnabled) fail(403, 'Google sign-in is disabled.');
        if (!claims.uid || claims.email_verified !== true || !claims.email ||
            !(claims.auth_time > Date.now() / 1000 - 300)) fail(401, 'Verify your Google account again.');
        return login(req, res, digest(`${claims.aud}:${claims.uid}`), true);
      }
      if (claims.firebase?.sign_in_provider !== 'phone' || !/^\+91[6-9]\d{9}$/.test(claims.phone_number) ||
          !(claims.auth_time > Date.now() / 1000 - 300)) fail(401, 'Verify your Indian mobile number again.');
      return login(req, res, claims.phone_number);
    });
  }
  const { profilePhotoUpload, sendPhoto } = require('./photos');
  app.get('/api/profile/photo', requireSignedIn, async (req, res) => {
    sendPhoto(res, await db.prepare('SELECT "profilePhoto" AS photo FROM users WHERE id=?').get(req.user.id));
  });
  app.put('/api/profile', requireUser, profilePhotoUpload, async (req, res) => {
    const { name, state, district, photo } = req.body;
    const values = [text(name, 'name'), text(state, 'state'), districtName(state.trim(), text(district, 'district'))];
    if (photo !== undefined) values.push(photo);
    const profile = await db.prepare(`UPDATE users SET name=?, state=?, district=?${photo === undefined ? '' : ', "profilePhoto"=?'}
      WHERE id=? RETURNING ${fields}`).get(...values, req.user.id);
    res.json(publicProfile(profile));
  });
  app.post('/api/logout', async (req, res) => {
    if (req.sessionHash) await db.prepare('DELETE FROM sessions WHERE hash=?').run(req.sessionHash);
    res.clearCookie(cookie, options).json({ ok: true });
  });
  return requireUser;
}

function requireAdmin(req, res, next) {
  if (req.user.admin !== true) fail(403, 'Admin access required.');
  next();
}

module.exports = { registerAccount, requireSignedIn, requirePhone, requireAdmin, fail, text };
