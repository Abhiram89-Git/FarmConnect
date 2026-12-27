const assert = require('node:assert/strict');
const test = require('node:test');
const { appendFile, cp, mkdir, mkdtemp, readdir, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { basename, join } = require('node:path');
const { readFileSync } = require('node:fs');
const { backup, scheduledBackup, restore, verify } = require('./postgres-recovery');
const { PGlite } = require('@electric-sql/pglite');
const createApp = require('./index');
const { initialize } = require('./postgres');
const { databaseEngine, runtimePool } = require('./database');

test('PostgreSQL is opt-in, excludes local OTP and never falls back to a migration login', () => {
  const env = { POSTGRES_MIGRATION_URL: 'postgresql://postgres.example:dummy@localhost:5432/test' };
  assert.equal(databaseEngine(env, false), 'sqlite');
  env.DB_ENGINE = 'postgres';
  assert.equal(databaseEngine(env, true), 'sqlite');
  assert.equal(databaseEngine(env, false), 'postgres');
  assert.throws(() => runtimePool(env), /database URL/);
  assert.throws(() => runtimePool({ ...env, POSTGRES_URL: env.POSTGRES_MIGRATION_URL }), /runtime role/);
  assert.throws(() => databaseEngine({ DB_ENGINE: 'postgre' }, false), /DB_ENGINE/);
});

test('empty PostgreSQL setup matches the SQLite tables and refuses an existing schema', async t => {
  const target = new PGlite();
  t.after(() => target.close());
  const source = createApp({ database: ':memory:', local: true }).locals.db;
  t.after(() => source.close());
  await initialize(target);
  const expected = source.prepare(`SELECT m.name, p.name AS field FROM sqlite_schema m,
    pragma_table_info(m.name) p WHERE m.type='table' AND m.name NOT LIKE 'sqlite_%'`).all();
  const { rows } = await target.query(`SELECT table_name AS name, column_name AS field
    FROM information_schema.columns WHERE table_schema='farmconnect'`);
  const keys = list => list.map(row => `${row.name}.${row.field}`).sort();
  assert.deepEqual(keys(rows), keys(expected));
  assert.deepEqual((await target.query('SELECT * FROM farmconnect.users')).rows, []);
  await target.exec("INSERT INTO farmconnect.users(phone) VALUES ('fictional')");
  await assert.rejects(initialize(target), { code: '42P06' });
  assert.deepEqual((await target.query('SELECT phone FROM farmconnect.users')).rows, [{ phone: 'fictional' }]);
});

test('Google migration preserves existing phone accounts and enforces separate unique identities', async t => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(`CREATE SCHEMA farmconnect;
    CREATE TABLE farmconnect.users (id serial PRIMARY KEY, phone text NOT NULL UNIQUE);
    INSERT INTO farmconnect.users(phone) VALUES ('original')`);
  await pg.exec(readFileSync(join(__dirname, 'postgres-google.sql'), 'utf8'));
  await pg.exec(`INSERT INTO farmconnect.users("googleId") VALUES ('google')`);
  assert.deepEqual((await pg.query('SELECT * FROM farmconnect.users ORDER BY id')).rows, [
    { id: 1, phone: 'original', googleId: null }, { id: 2, phone: null, googleId: 'google' }
  ]);
  await assert.rejects(pg.exec(`INSERT INTO farmconnect.users("googleId") VALUES ('google')`), { code: '23505' });
  await assert.rejects(pg.exec(`UPDATE farmconnect.users SET phone='other' WHERE id=2`), { code: '23514' });
});

test('announcement migration preserves existing order references and read times', async t => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(`CREATE SCHEMA farmconnect;
    CREATE TABLE farmconnect.order_notifications ("userId" bigint, "orderId" bigint NOT NULL, audience text, "readAt" bigint);
    INSERT INTO farmconnect.order_notifications VALUES (1,2,'buyer',300)`);
  await pg.exec(readFileSync(join(__dirname, 'postgres-announcements.sql'), 'utf8'));
  await pg.exec(`INSERT INTO farmconnect.order_notifications ("userId",audience,announcement,"broadcastId")
    VALUES (1,'announcement','Update','test')`);
  assert.deepEqual((await pg.query(`SELECT "orderId","readAt" FROM farmconnect.order_notifications WHERE audience='buyer'`)).rows,
    [{ orderId: 2, readAt: 300 }]);
});

test('a pre-announcement inbox can be backed up and verified before migrating', async t => {
  const root = await mkdtemp(join(tmpdir(), 'farmconnect-old-inbox-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const source = new PGlite();
  t.after(() => source.close());
  await initialize(source);
  await source.exec(`SET search_path TO farmconnect;
    ALTER TABLE users DROP COLUMN "suspendedAt", DROP COLUMN "profilePhoto", DROP COLUMN "farmData";
    ALTER TABLE order_notifications DROP COLUMN announcement, DROP COLUMN "broadcastId", ALTER COLUMN "orderId" SET NOT NULL;
    INSERT INTO users(phone) VALUES ('fictional');
    INSERT INTO demo_orders("userId",address,pin,items,total,"createdAt") VALUES (1,'Test','507001','[]',100,1000);`);
  await backup(source, root);
  await source.exec(readFileSync(join(__dirname, 'postgres-suspension.sql'), 'utf8'));
  await source.exec(readFileSync(join(__dirname, 'postgres-profile-photo.sql'), 'utf8'));
  await source.exec(readFileSync(join(__dirname, 'postgres-my-farm.sql'), 'utf8'));
  assert.deepEqual((await source.query('SELECT "farmData" FROM farmconnect.users')).rows, [{ farmData: null }]);
  assert.deepEqual((await source.query('SELECT "profilePhoto" FROM farmconnect.users')).rows, [{ profilePhoto: null }]);
  assert.deepEqual((await source.query('SELECT "suspendedAt" FROM farmconnect.users')).rows, [{ suspendedAt: null }]);
});

test('scheduled retention keeps 30 verified copies and leaves manual and unfinished folders alone', async t => {
  const root = await mkdtemp(join(tmpdir(), 'farmconnect-schedule-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const source = new PGlite();
  t.after(() => source.close());
  await initialize(source);
  const manual = await backup(source, root);
  const scheduled = join(root, 'scheduled');
  await mkdir(join(scheduled, 'postgres-1000000000000-abcdef'), { recursive: true });
  const previous = Array.from({ length: 30 }, (_, i) => `verified-postgres-${1000000000000 + i}-abcdef`);
  for (const name of previous) await cp(manual, join(scheduled, name), { recursive: true });
  const latest = await scheduledBackup(source, root);
  const verified = async () => (await readdir(scheduled)).filter(name => name.startsWith('verified-')).sort();
  assert.deepEqual(await verified(), [...previous.slice(1), basename(latest)]);
  assert.ok((await readdir(scheduled)).includes('postgres-1000000000000-abcdef'));
  assert.ok((await readdir(manual)).includes('manifest.json'));
  const before = await verified();
  await source.exec('ALTER TABLE farmconnect.users ADD COLUMN unexpected text');
  await assert.rejects(scheduledBackup(source, root), /Schema mismatch: users/);
  assert.deepEqual(await verified(), before);
});

test('PostgreSQL backup restores photos, IDs and inbox without sessions and rejects corruption', async t => {
  const root = await mkdtemp(join(tmpdir(), 'farmconnect-pg-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const source = new PGlite();
  t.after(() => source.close());
  await initialize(source);
  await source.exec(`
    SET search_path TO farmconnect;
    INSERT INTO users(phone) SELECT 'test-' || n FROM generate_series(1,35) n;
    UPDATE users SET "farmData"='{"name":"Test field"}' WHERE id=1;
    INSERT INTO sessions VALUES ('fictional',1,1800000000000);
    INSERT INTO listings("ownerId",kind,title,description,state,district,price,quantity,unit,photo)
      VALUES (1,'crop','వరి',E'first\\nsecond','Telangana','Khammam',100,'1','kg',decode('00ff','hex'));
    INSERT INTO demo_orders("userId",address,pin,items,total,"createdAt")
      VALUES (1,'Test','507001','[]',100,1800000000000);
    UPDATE order_notifications SET "readAt"=1800000000001;
  `);
  const folder = await backup(source, root);
  const target = new PGlite();
  t.after(() => target.close());
  await restore(folder, target);
  const query = async sql => (await target.query(sql)).rows;
  assert.deepEqual(await query('SELECT * FROM farmconnect.sessions'), []);
  assert.equal((await query('SELECT "farmData" FROM farmconnect.users WHERE id=1'))[0].farmData, '{"name":"Test field"}');
  assert.deepEqual(await query(`SELECT title,description,encode(photo,'hex') AS photo FROM farmconnect.listings`),
    [{ title: 'వరి', description: 'first\nsecond', photo: '00ff' }]);
  assert.deepEqual(await query('SELECT "readAt" FROM farmconnect.order_notifications'), [{ readAt: 1800000000001 }]);
  assert.deepEqual(await query(`INSERT INTO farmconnect.users(phone) VALUES ('another') RETURNING id`), [{ id: 36 }]);
  await appendFile(join(folder, 'users.jsonl'), '{}\n');
  await assert.rejects(verify(folder), /Checksum mismatch: users/);
});

test('fictional SQLite transfer rolls back failures, preserves linked records and resumes order events', async t => {
  const target = new PGlite();
  t.after(() => target.close());
  const source = createApp({ database: ':memory:', local: true }).locals.db;
  t.after(() => source.close());
  source.exec(`
    INSERT INTO users(id,phone,name) VALUES (7,'fictional-1','రైతు'),(21,'fictional-2','Test dealer');
    INSERT INTO sessions VALUES ('unused-test-session',7,1800000000000);
    INSERT INTO listings(id,ownerId,kind,title,description,state,district,price,quantity,unit)
      VALUES (2,21,'equipment','Tractor','','Telangana','Khammam',125.50,'1','hour');
    INSERT INTO bookings(listingId,requesterId,startDate,endDate,hours,total)
      VALUES (2,7,'2030-01-01','2030-01-01',1.5,188.25);
    INSERT INTO favourites VALUES (7,1);
    INSERT INTO demo_orders(userId,address,pin,items,total,createdAt) VALUES (7,'Test','507001','[]',100,1800000000000);
    INSERT INTO dealers(id,userId,shop,address,kind,licence,authority,expiry,pins)
      VALUES (4,21,'Test','Test','fertilizer','TEST','Test','2030-01-01','["507001"]');
    INSERT INTO dealer_stock(id,dealerId,name,pack,price,quantity,updatedAt,photo)
      VALUES (3,4,'Test','1 kg',100,5,1800000000000,X'00ff01');
    INSERT INTO product_reviews(productId,userId,rating,comment,updatedAt) VALUES (3,7,4,'Test',1800000000000);
    INSERT INTO dealer_orders(buyerId,dealerId,productId,requestId,shop,name,pack,price,quantity,address,pin,placedAt)
      VALUES (7,4,3,'test-1','Test','Test','1 kg',100,1,'Test','507001',1800000000000);
    UPDATE order_notifications SET readAt=1800000000010 WHERE audience='buyer';
    INSERT INTO mandi_snapshots VALUES ('test',1800000000000,'[]');
    PRAGMA foreign_keys=OFF;
    INSERT INTO favourites VALUES (999,2);
  `);
  await assert.rejects(initialize(target, source), { code: '23503' });
  assert.equal((await target.query("SELECT to_regnamespace('farmconnect') AS name")).rows[0].name, null);
  source.exec('DELETE FROM favourites WHERE userId=999; PRAGMA foreign_keys=ON');
  await initialize(target, source);
  await target.exec('SET search_path TO farmconnect');
  const query = async sql => (await target.query(sql)).rows;
  assert.deepEqual(await query('SELECT * FROM sessions'), []);
  assert.deepEqual(await query(`SELECT name,hours,total FROM bookings JOIN users ON users.id="requesterId"`),
    [{ name: 'రైతు', hours: 1.5, total: 188.25 }]);
  assert.deepEqual(Array.from((await query('SELECT photo FROM dealer_stock'))[0].photo), [0, 255, 1]);
  assert.equal((await query(`INSERT INTO users(phone) VALUES ('fictional-3') RETURNING id`))[0].id, 22);
  const inbox = await query('SELECT * FROM order_notifications');
  assert.equal(inbox.length, 3);
  assert.equal(inbox.find(row => row.audience === 'buyer').readAt, 1800000000010);
  await target.exec(`
    UPDATE demo_orders SET "cancelledAt"=1800000000100;
    UPDATE demo_orders SET "cancelledAt"=1800000000200;
    INSERT INTO dealer_orders("buyerId","dealerId","productId","requestId",shop,name,pack,price,quantity,address,pin,"placedAt")
      VALUES (7,4,3,'test-2','Test','Test','1 kg',100,1,'Test','507001',1800000000300);
  `);
  assert.deepEqual(await query('SELECT audience,stage FROM order_notifications WHERE id>3 ORDER BY id'), [
    { audience: 'demo', stage: 'cancelled' }, { audience: 'buyer', stage: 'placed' },
    { audience: 'seller', stage: 'placed' }
  ]);
});
