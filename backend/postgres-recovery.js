const { PGlite } = require('@electric-sql/pglite');
const { mkdir, mkdtemp, open, readFile, readdir, rename, rmdir, unlink, writeFile } = require('node:fs/promises');
const { basename, join } = require('node:path');
const { databaseEngine, runtimePool } = require('./database');
const { initializeSchema, tables } = require('./postgres');
const { checksum } = require('./recovery');

async function exportTable(client, folder, table) {
  const file = join(folder, `${table}.jsonl`);
  const { fields } = await client.query(`SELECT * FROM farmconnect.${table} LIMIT 0`);
  const output = await open(file, 'wx', 0o600);
  let count = 0;
  try {
    // Keep photos bounded in memory and bigint values out of JS number conversions.
    await client.query(`DECLARE snapshot_rows CURSOR FOR
      SELECT row_to_json(t)::text AS record FROM farmconnect.${table} t`);
    while (true) {
      const { rows } = await client.query('FETCH 32 FROM snapshot_rows');
      if (!rows.length) break;
      await output.writeFile(rows.map(row => `${row.record}\n`).join(''));
      count += rows.length;
    }
    await client.query('CLOSE snapshot_rows');
  } finally {
    await output.close();
  }
  return { columns: fields.map(field => field.name), count, sha256: await checksum(file) };
}

async function backup(client, root) {
  await mkdir(root, { recursive: true, mode: 0o700 });
  const folder = await mkdtemp(join(root, `postgres-${Date.now()}-`));
  const manifest = { version: 2, tables: {} };
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    await client.query('SET LOCAL row_security = off');
    for (const table of tables) manifest.tables[table] = await exportTable(client, folder, table);
  } finally {
    await client.query('ROLLBACK');
  }
  await writeFile(join(folder, 'manifest.json'), JSON.stringify(manifest), { flag: 'wx', mode: 0o600 });
  await verify(folder);
  return folder;
}

async function scheduledBackup(client, root) {
  const scheduled = join(root, 'scheduled');
  const folder = await backup(client, scheduled);
  // Only a completed offline restore promotes a snapshot into the retention set.
  const destination = join(scheduled, `verified-${basename(folder)}`);
  await rename(folder, destination);
  const snapshots = (await readdir(scheduled, { withFileTypes: true }))
    .filter(entry => entry.isDirectory() && /^verified-postgres-\d{13}-[a-zA-Z0-9]{6}$/.test(entry.name))
    .map(entry => entry.name).sort().reverse();
  const files = new Set(['manifest.json', ...tables.map(table => `${table}.jsonl`)]);
  for (const name of snapshots.slice(30)) {
    const old = join(scheduled, name);
    const entries = await readdir(old, { withFileTypes: true });
    if (entries.length !== files.size || entries.some(entry => !entry.isFile() || !files.has(entry.name))) {
      throw new Error('Unexpected scheduled backup contents; retention stopped.');
    }
    for (const file of files) await unlink(join(old, file));
    await rmdir(old);
  }
  return destination;
}

async function restore(folder, target) {
  const manifest = JSON.parse(await readFile(join(folder, 'manifest.json'), 'utf8'));
  if (![1, 2].includes(manifest.version)) throw new Error('Unsupported backup version.');
  await initializeSchema(target, async table => {
    if (manifest.version === 1 && ['buyer_requests', 'crop_offers'].includes(table)) return 0;
    const file = join(folder, `${table}.jsonl`);
    const entry = manifest.tables?.[table];
    if (!entry || await checksum(file) !== entry.sha256) throw new Error(`Checksum mismatch: ${table}`);
    const { fields } = await target.query(`SELECT * FROM ${table} LIMIT 0`);
    const columns = entry.columns.slice();
    // Phone-only backups predate the nullable Google identity.
    if (table === 'users' && !columns.includes('googleId')) columns.push('googleId');
    if (table === 'users' && !columns.includes('suspendedAt')) columns.push('suspendedAt');
    if (table === 'users' && !columns.includes('profilePhoto')) columns.push('profilePhoto');
    if (table === 'users' && !columns.includes('farmData')) columns.push('farmData');
    if (table === 'order_notifications' && !columns.includes('announcement') && !columns.includes('broadcastId')) {
      columns.push('announcement', 'broadcastId');
    }
    if (JSON.stringify(fields.map(field => field.name).sort()) !== JSON.stringify(columns.sort())) {
      throw new Error(`Schema mismatch: ${table}`);
    }
    const input = await open(file, 'r');
    try {
      for await (const line of input.readLines({ autoClose: false })) {
        await target.query(`INSERT INTO ${table} SELECT * FROM json_populate_record(NULL::${table}, $1::json)`, [line]);
      }
    } finally {
      await input.close();
    }
    return entry.count;
  });
}

async function verify(folder) {
  const target = new PGlite();
  try {
    await restore(folder, target);
  } finally {
    await target.close();
  }
}

async function main() {
  const [action, folder, ...extra] = process.argv.slice(2);
  if (action === 'verify' && folder && !extra.length) {
    await verify(folder);
    console.log('Checksums and offline PostgreSQL restore passed.');
    return;
  }
  if (!['backup', 'scheduled'].includes(action) || folder !== '--confirm' || extra.length || databaseEngine(process.env) !== 'postgres') {
    throw new Error('Use DB_ENGINE=postgres and db:pg-backup -- --confirm, or db:pg-verify -- <folder>.');
  }
  const pool = runtimePool(process.env);
  try {
    const client = await pool.connect();
    try {
      const run = action === 'scheduled' ? scheduledBackup : backup;
      const destination = await run(client, join(__dirname, 'data', 'backups'));
      console.log('Backup and offline restore passed:', destination);
    } finally {
      client.release(true);
    }
  } finally {
    await pool.end();
  }
}

module.exports = { backup, scheduledBackup, restore, verify };

if (require.main === module) main().catch(error => {
  console.error('PostgreSQL recovery failed:', error.code || (error.constructor === Error ? error.message : error.name));
  process.exitCode = 1;
});
