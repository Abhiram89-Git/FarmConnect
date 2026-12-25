const { Pool } = require('pg');
const { readFileSync } = require('node:fs');

function connectionOptions(connectionString, caFile) {
  if (!connectionString || !URL.canParse(connectionString)) throw new Error('A PostgreSQL database URL is required.');
  const url = new URL(connectionString);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || url.pathname.length < 2 ||
      url.search || url.hash || url.port === '6543') {
    throw new Error('Use a direct or session PostgreSQL URL with a database name and no query parameters or fragment.');
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const ssl = local ? false : { rejectUnauthorized: true };
  if (ssl && caFile) ssl.ca = readFileSync(caFile, 'utf8');
  return { connectionString, ssl, connectionTimeoutMillis: 10000, statement_timeout: 30000 };
}

function databaseEngine(env, local) {
  const engine = local ? 'sqlite' : env.DB_ENGINE || 'sqlite';
  if (!['sqlite', 'postgres'].includes(engine)) throw new Error('DB_ENGINE must be sqlite or postgres.');
  return engine;
}

function runtimePool(env) {
  const options = connectionOptions(env.POSTGRES_URL, env.POSTGRES_CA_FILE);
  const username = decodeURIComponent(new URL(options.connectionString).username);
  if (!username || /^postgres(?:\.|$)/i.test(username) || env.POSTGRES_URL === env.POSTGRES_MIGRATION_URL) {
    throw new Error('Use a separate runtime role, not the migration credential.');
  }
  const pool = new Pool({
    ...options,
    max: 5,
    onConnect: async client => {
      await client.query('SET search_path TO pg_catalog, farmconnect');
      await client.query('SELECT 1 FROM farmconnect.users, farmconnect.sessions LIMIT 0');
    }
  });
  pool.on('error', error => console.error('PostgreSQL pool error:', error.code || error.name));
  return pool;
}

function postgresStore(client) {
  return {
    postgres: true,
    prepare(sql) {
      let index = 0;
      const statement = sql.replaceAll('?', () => `$${++index}`);
      async function rows(...args) {
        const result = await client.query(statement, args);
        // pg returns bigint and numeric as strings. IDs and totals must match the SQLite API.
        for (const { name, dataTypeID } of result.fields) {
          if (dataTypeID !== 20 && dataTypeID !== 1700) continue;
          for (const row of result.rows) {
            if (row[name] === null) continue;
            const number = Number(row[name]);
            if (!Number.isFinite(number) || Math.abs(number) > Number.MAX_SAFE_INTEGER) {
              throw new RangeError('Database value exceeds the supported numeric range.');
            }
            row[name] = number;
          }
        }
        return result.rows;
      }
      return {
        all: rows,
        get: async (...args) => (await rows(...args))[0],
        run: async (...args) => ({ changes: (await client.query(statement, args)).rowCount })
      };
    },
    async transaction(domain, action) {
      const connection = await client.connect();
      let discard = false;
      try {
        await connection.query('BEGIN');
        // Serialize multi-step writes in each domain across backend instances.
        await connection.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`farmconnect:${domain}`]);
        const result = await action(postgresStore(connection));
        await connection.query('COMMIT');
        return result;
      } catch (error) {
        try {
          await connection.query('ROLLBACK');
        } catch (rollbackError) {
          discard = true;
          throw new AggregateError([error, rollbackError], 'Transaction rollback failed');
        }
        throw error;
      } finally {
        connection.release(discard);
      }
    },
    close: () => client.end()
  };
}

async function transaction(db, domain, action) {
  if (db.postgres) return db.transaction(domain, action);
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = await action(db);
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

module.exports = { connectionOptions, databaseEngine, runtimePool, postgresStore, transaction };
