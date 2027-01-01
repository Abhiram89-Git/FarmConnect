const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Client } = require('pg');
const { connectionOptions } = require('./database');

const schema = ['postgres.sql', 'postgres-requests.sql'].map(file => readFileSync(join(__dirname, file), 'utf8')).join('\n');
const tables = [
  'users', 'listings', 'bookings', 'favourites', 'demo_orders', 'dealers',
  'dealer_stock', 'product_reviews', 'dealer_orders', 'order_notifications', 'mandi_snapshots',
  'buyer_requests', 'crop_offers'
];

async function copyFixtures(target, source, table) {
  const columns = source.prepare(`PRAGMA table_info(${table})`).all().map(row => row.name);
  if (!columns.length && ['buyer_requests', 'crop_offers'].includes(table)) return 0;
  const fields = columns.map(name => `"${name.replaceAll('"', '""')}"`).join(',');
  const params = columns.map((_, i) => `$${i + 1}`).join(',');
  const insert = `INSERT INTO ${table} (${fields}) VALUES (${params})`;
  let count = 0;
  for (const row of source.prepare(`SELECT * FROM ${table}`).iterate()) {
    await target.query(insert, columns.map(name => row[name]));
    count++;
  }
  return count;
}

async function loadTables(target, load) {
  // Preserve the original inbox instead of replaying notifications for imported orders.
  await target.exec(`ALTER TABLE demo_orders DISABLE TRIGGER demo_order_events;
    ALTER TABLE dealer_orders DISABLE TRIGGER dealer_order_placed;`);
  for (const table of tables) {
    const count = await load(table);
    const { rows } = await target.query(`SELECT count(*) AS total FROM ${table}`);
    if (Number(rows[0].total) !== count) throw new Error(`Row count mismatch: ${table}`);
    if (!['favourites', 'mandi_snapshots'].includes(table) && count) {
      await target.query(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), max(id)) FROM ${table}`);
    }
  }
  await target.exec(`ALTER TABLE demo_orders ENABLE TRIGGER demo_order_events;
    ALTER TABLE dealer_orders ENABLE TRIGGER dealer_order_placed;`);
}

async function initialize(target, fixtures) {
  return initializeSchema(target, fixtures && (table => copyFixtures(target, fixtures, table)));
}

async function initializeSchema(target, load) {
  await target.exec('BEGIN');
  try {
    await target.exec(schema);
    if (load) await loadTables(target, load);
    await target.exec('COMMIT');
  } catch (error) {
    await target.exec('ROLLBACK');
    throw error;
  }
}

async function main() {
  if (process.argv.length !== 3 || process.argv[2] !== '--empty') {
    throw new Error('Use npm run db:postgres -- --empty to create a new empty schema.');
  }
  const connectionString = process.env.POSTGRES_MIGRATION_URL;
  if (!connectionString) throw new Error('Set POSTGRES_MIGRATION_URL in the backend environment.');
  const client = new Client(connectionOptions(connectionString, process.env.POSTGRES_CA_FILE));
  try {
    await client.connect();
    await initialize({ exec: sql => client.query(sql) });
    console.log('Created empty farmconnect schema. No runtime settings changed.');
  } catch (error) {
    if (error.code === '42P06') throw new Error('The farmconnect schema already exists. No changes made.');
    throw new Error(`PostgreSQL setup failed (${error.code || 'connection or schema error'}). Check the target and permissions.`);
  } finally {
    await client.end();
  }
}

module.exports = { initialize, initializeSchema, tables };

if (require.main === module) {
  main().catch(error => {
    console.error(error.code ? `PostgreSQL setup failed: ${error.code}` : error.message);
    process.exitCode = 1;
  });
}
