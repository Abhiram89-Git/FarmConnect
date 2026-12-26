const { PGlite } = require('@electric-sql/pglite');
const { mkdir, mkdtemp, open, readFile, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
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
  const manifest = { version: 1, tables: {} };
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

async function restore(folder, target) {
  const manifest = JSON.parse(await readFile(join(folder, 'manifest.json'), 'utf8'));
  if (manifest.version !== 1) throw new Error('Unsupported backup version.');
  await initializeSchema(target, async table => {
    const file = join(folder, `${table}.jsonl`);
    const entry = manifest.tables?.[table];
    if (!entry || await checksum(file) !== entry.sha256) throw new Error(`Checksum mismatch: ${table}`);
    const { fields } = await target.query(`SELECT * FROM ${table} LIMIT 0`);
    const columns = entry.columns.slice();
    // Phone-only backups predate the nullable Google identity.
    if (table === 'users' && !columns.includes('googleId')) columns.push('googleId');
    if (table === 'users' && !columns.includes('suspendedAt')) columns.push('suspendedAt');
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
  if (action !== 'backup' || folder !== '--confirm' || extra.length || databaseEngine(process.env) !== 'postgres') {
    throw new Error('Use DB_ENGINE=postgres and db:pg-backup -- --confirm, or db:pg-verify -- <folder>.');
  }
  const pool = runtimePool(process.env);
  try {
    const client = await pool.connect();
    try {
      const destination = await backup(client, join(__dirname, 'data', 'backups'));
      console.log('Backup and offline restore passed:', destination);
    } finally {
      client.release(true);
    }
  } finally {
    await pool.end();
  }
}

module.exports = { backup, restore, verify };

if (require.main === module) main().catch(error => {
  console.error('PostgreSQL recovery failed:', error.code || (error.constructor === Error ? error.message : error.name));
  process.exitCode = 1;
});
