const { DatabaseSync } = require('node:sqlite');
const { createHash } = require('node:crypto');
const { createReadStream, constants } = require('node:fs');
const { mkdir, mkdtemp, copyFile, readFile, writeFile, chmod } = require('node:fs/promises');
const { basename, dirname, join, resolve } = require('node:path');

async function checksum(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

function validate(db) {
  const checks = db.prepare('PRAGMA integrity_check').all();
  if (checks.length !== 1 || checks[0].integrity_check !== 'ok') throw new Error('SQLite integrity check failed.');
  if (db.prepare('PRAGMA foreign_key_check').get()) throw new Error('Broken database relationships.');
  // Older installations can lack the dealer and reporting tables.
  db.prepare('SELECT id, phone, name, state, district FROM users LIMIT 0').all();
  db.prepare('SELECT userId, expires FROM sessions LIMIT 0').all();
}

async function backup(file) {
  const name = basename(file);
  if (!['farm.sqlite', 'development.sqlite'].includes(name)) throw new Error('Unknown FarmConnect database.');
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const root = join(dirname(file), 'backups');
    await mkdir(root, { recursive: true, mode: 0o700 });
    const folder = await mkdtemp(join(root, `${name}-${Date.now()}-`));
    const snapshot = join(folder, name);
    // SQLite includes committed WAL pages, unlike copying a running database file.
    db.exec('PRAGMA busy_timeout=5000');
    db.prepare('VACUUM INTO ?').run(snapshot);
    await chmod(snapshot, 0o600);
    const manifest = { name, sha256: await checksum(snapshot) };
    await writeFile(join(folder, 'manifest.json'), JSON.stringify(manifest), { flag: 'wx', mode: 0o600 });
    await verify(folder);
    return folder;
  } finally {
    db.close();
  }
}

async function verify(folder) {
  const { name, sha256 } = JSON.parse(await readFile(join(folder, 'manifest.json'), 'utf8'));
  if (!['farm.sqlite', 'development.sqlite'].includes(name)) throw new Error('Unknown backup type.');
  const file = join(folder, name);
  if (await checksum(file) !== sha256) throw new Error('Backup checksum mismatch.');
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    validate(db);
  } finally {
    db.close();
  }
  return { name, sha256 };
}

async function restore(folder) {
  const { name, sha256 } = await verify(folder);
  const destination = await mkdtemp(join(dirname(folder), 'restored-'));
  const file = join(destination, name);
  await copyFile(join(folder, name), file, constants.COPYFILE_EXCL);
  await chmod(file, 0o600);
  if (await checksum(file) !== sha256) throw new Error('Restored copy checksum mismatch.');
  const db = new DatabaseSync(file);
  try {
    // Do not reactivate sign-ins that might have been revoked after the snapshot.
    db.exec('DELETE FROM sessions');
    validate(db);
  } finally {
    db.close();
  }
  return file;
}

async function main() {
  const [action, arg, ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error('Unexpected recovery arguments.');
  if (action === 'backup' && (!arg || arg === '--local')) {
    const local = arg === '--local';
    if (require('./database').databaseEngine(process.env, local) !== 'sqlite') {
      throw new Error('This command only backs up SQLite. Use PostgreSQL backup tooling for the selected database.');
    }
    const data = (!local && process.env.DATA_DIR) || join(__dirname, 'data');
    const folder = await backup(resolve(data, local ? 'development.sqlite' : 'farm.sqlite'));
    console.log('Verified backup folder:', folder);
  } else if (action === 'verify' && arg) {
    await verify(resolve(arg));
    console.log('Backup checksum, integrity and foreign keys verified.');
  } else if (action === 'restore' && arg) {
    console.log('Restored to a new file; sign-in required:', await restore(resolve(arg)));
  } else {
    throw new Error('Use backup [--local], verify <backup-folder> or restore <backup-folder>.');
  }
}

if (require.main === module) main().catch(error => {
  console.error('Recovery failed:', error.message);
  process.exitCode = 1;
});

module.exports = { backup, verify, restore, validate, checksum };
