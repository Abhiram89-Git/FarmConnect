const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync, truncateSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, dirname } = require('node:path');
const sharp = require('sharp');
const createApp = require('./index');
const { backup, verify, restore, validate } = require('./recovery');

function temporaryDatabase(t) {
  const dir = mkdtempSync(join(tmpdir(), 'farmconnect-recovery-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'development.sqlite');
}

test('backup, verify and restore commands use the selected data directory and never replace the original', t => {
  const root = dirname(temporaryDatabase(t));
  const file = join(root, 'farm.sqlite');
  const db = createApp({ database: file }).locals.db;
  db.exec("INSERT INTO users(phone) VALUES ('test')");
  db.close();
  function run(...args) {
    const result = spawnSync(process.execPath, [join(__dirname, 'recovery.js'), ...args], {
      env: { ...process.env, DATA_DIR: root }, encoding: 'utf8', timeout: 10000
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }
  const folder = run('backup').replace('Verified backup folder: ', '');
  assert.equal(dirname(folder), join(root, 'backups'));
  assert.match(run('verify', folder), /verified/);
  const restored = run('restore', folder).replace('Restored to a new file; sign-in required: ', '');
  assert.notEqual(restored, file);
  const copy = new DatabaseSync(restored, { readOnly: true });
  try {
    assert.equal(copy.prepare('SELECT phone FROM users').get().phone, 'test');
  } finally {
    copy.close();
  }
});

test('restore a running WAL database after deletion and corruption without replacing the source', async t => {
  const file = temporaryDatabase(t);
  const db = createApp({ database: file, local: true }).locals.db;
  const photo = await sharp({ create: { width: 20, height: 15, channels: 3, background: 'green' } }).jpeg().toBuffer();
  let folder;
  try {
    db.exec(`
      INSERT INTO users(id, phone, name, operatorRegisteredAt) VALUES (1,'test1','Seller',123),(2,'test2','Farmer',NULL);
      INSERT INTO sessions VALUES ('test-session',1,9999999999999);
      INSERT INTO dealers(id,userId,shop,address,kind,licence,authority,expiry,pins,status,contactConsentAt)
        VALUES (1,1,'Test shop','Test address','fertilizer','TEST','Test issuer','2099-12-31','["507001"]','approved',123);
      INSERT INTO dealer_stock(id,dealerId,name,pack,price,quantity,updatedAt) VALUES (1,1,'Test stock','1 kg',115,7,123);
      INSERT INTO product_reviews(productId,userId,rating,comment,updatedAt) VALUES (1,2,4,'Test review',123);
      INSERT INTO listings(id,ownerId,kind,title,description,state,district,price,quantity,unit) VALUES
        (1,1,'equipment','Test service','','Telangana','Khammam',320,'1','hour'),
        (2,1,'crop','Cotton','','Telangana','Khammam',50,'2','kg');
      INSERT INTO bookings(listingId,requesterId,startDate,endDate,hours,total,status)
        VALUES (1,2,'2099-02-01','2099-02-01',1.5,480,'approved');
      INSERT INTO favourites VALUES (2,1);
      INSERT INTO demo_orders(userId,address,pin,items,total,createdAt) VALUES (2,'Test','507001','[]',360,123);
      INSERT INTO mandi_snapshots VALUES ('Telangana-mirror',123,'{"records":[]}');
    `);
    db.prepare('UPDATE listings SET photo=? WHERE id=2').run(photo);
    db.prepare('UPDATE dealer_stock SET photo=?').run(photo);
    folder = await backup(file);
    db.exec('DELETE FROM dealer_stock; DELETE FROM listings WHERE id=2');
    const recovered = await restore(folder);
    assert.notEqual(recovered, file);
    assert.equal(db.prepare('SELECT count(*) n FROM dealer_stock').get().n, 0);
    const copy = createApp({ database: recovered, local: true }).locals.db;
    try {
      validate(copy);
      assert.equal(copy.prepare('SELECT count(*) n FROM sessions').get().n, 0);
      assert.equal(copy.prepare('SELECT operatorRegisteredAt FROM users WHERE id=1').get().operatorRegisteredAt, 123);
      const stock = copy.prepare(`SELECT s.photo,s.price,s.quantity,r.rating,d.licence,d.contactConsentAt FROM dealer_stock s
        JOIN product_reviews r ON r.productId=s.id JOIN dealers d ON d.id=s.dealerId`).get();
      assert.deepEqual({ ...stock, photo: Buffer.from(stock.photo) },
        { photo, price: 115, quantity: 7, rating: 4, licence: 'TEST', contactConsentAt: 123 });
      assert.deepEqual(Buffer.from(copy.prepare('SELECT photo FROM listings WHERE id=2').get().photo), photo);
      const job = copy.prepare('SELECT b.total,b.hours,l.price FROM bookings b JOIN listings l ON b.listingId=l.id').get();
      assert.equal(job.total, 480);
      assert.equal(job.price * job.hours, job.total);
      assert.equal(copy.prepare('SELECT total FROM demo_orders').get().total, 360);
      assert.equal(copy.prepare('SELECT productId FROM favourites').get().productId, 1);
      assert.equal(copy.prepare('SELECT fetchedAt FROM mandi_snapshots').get().fetchedAt, 123);
    } finally {
      copy.close();
    }
  } finally {
    db.close();
  }
  truncateSync(file, 48);
  await assert.rejects(backup(file), /malformed|not a database|corrupt/i);
  await restore(folder);
  truncateSync(join(folder, 'development.sqlite'), 48);
  await assert.rejects(verify(folder), /checksum mismatch/);
  await assert.rejects(restore(folder), /checksum mismatch/);
});

test('abrupt process exit preserves committed changes but rolls back open transactions', t => {
  const file = temporaryDatabase(t);
  createApp({ database: file, local: true }).locals.db.close();
  const child = spawnSync(process.execPath, ['-e', `
    const db = new (require('node:sqlite').DatabaseSync)(process.argv[1]);
    db.exec("INSERT INTO users(phone) VALUES ('committed'); BEGIN; DELETE FROM users");
    process.exit(17);
  `, file], { timeout: 10000 });
  assert.equal(child.status, 17, child.stderr.toString());
  const db = new DatabaseSync(file);
  try {
    validate(db);
    assert.equal(db.prepare('SELECT phone FROM users').get().phone, 'committed');
  } finally {
    db.close();
  }
});

test('legacy profiles survive migration on an isolated restored copy', async t => {
  const file = temporaryDatabase(t);
  const old = new DatabaseSync(file);
  try {
    old.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY, phone TEXT UNIQUE, name TEXT, state TEXT, district TEXT);
      CREATE TABLE sessions(hash TEXT PRIMARY KEY,userId INTEGER REFERENCES users(id),expires INTEGER);
      INSERT INTO users VALUES(1,'test','Test','Telangana','Khammam')`);
    const copy = createApp({ database: await restore(await backup(file)), local: true }).locals.db;
    try {
      assert.deepEqual({ ...copy.prepare('SELECT district,operatorRegisteredAt FROM users').get() },
        { district: 'Khammam', operatorRegisteredAt: null });
      assert.equal(copy.prepare('SELECT count(*) n FROM dealers').get().n, 0);
      assert.equal(old.prepare('PRAGMA table_info(users)').all().length, 5);
    } finally {
      copy.close();
    }
  } finally {
    old.close();
  }
});
