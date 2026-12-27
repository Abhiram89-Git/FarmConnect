const { transaction } = require('./database')

const day = 86400000
const fields = ['commodity', 'variety', 'grade', 'district', 'market']
const seriesKey = row => JSON.stringify(fields.map(key => row[key] || ''))
const snapshot = (state, date) => `mandi:${state}:${Date.parse(date) / day % 31}`
const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)

function selection(input, states) {
  const row = { state: input.state }
  for (const field of fields) {
    const value = input[field] ?? ''
    if (typeof value !== 'string' || value.length > 160) return null
    row[field] = value.trim()
  }
  return states.includes(row.state) && row.commodity && row.market && row.district ? row : null
}

async function collectPrices(db, state, result) {
  if (result.limited || result.cachedAt) return
  const days = new Map()
  const cutoff = Date.parse(today()) - 30 * day
  for (const row of result.records) {
    const date = row.date.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1')
    if (Date.parse(date) < cutoff) continue
    const item = selection({ ...row, state }, [state])
    if (!item) continue
    if (!days.has(date)) days.set(date, {})
    const values = days.get(date)
    const key = seriesKey(item)
    // Do not pick an arbitrary quote if the feed disagrees for one series and day.
    values[key] = key in values && values[key] !== row.modal ? null : row.modal
  }
  if (!days.size) return
  await transaction(db, `prices:${state}`, async store => {
    const read = store.prepare('SELECT payload FROM mandi_snapshots WHERE name=?')
    const save = store.prepare(`INSERT INTO mandi_snapshots(name,"fetchedAt",payload) VALUES (?,?,?)
      ON CONFLICT(name) DO UPDATE SET "fetchedAt"=excluded."fetchedAt",payload=excluded.payload`)
    for (const [date, values] of days) {
      const name = snapshot(state, date)
      const saved = await read.get(name)
      const old = saved && JSON.parse(saved.payload)
      if (old?.date > date || (old?.date === date && old.fetchedAt > result.fetchedAt)) continue
      if (old?.date === date && Object.entries(values).every(([key, price]) => old.prices[key] === price)) continue
      const prices = old?.date === date ? { ...old.prices, ...values } : values
      await save.run(name, result.fetchedAt, JSON.stringify({ date, prices, fetchedAt: result.fetchedAt }))
    }
  })
}

async function priceHistory(db, item) {
  const end = today()
  const start = Date.parse(end) - 30 * day
  const key = seriesKey(item)
  const prefix = `mandi:${item.state}:%`
  // Keep statewide JSON in PostgreSQL instead of transferring 31 complete reports per chart.
  const rows = db.postgres
    ? await db.prepare(`SELECT payload::json->>'date' AS date, payload::json->'prices'->>CAST(? AS text) AS modal
        FROM mandi_snapshots WHERE name LIKE ? AND "fetchedAt">=?`).all(key, prefix, start)
    : db.prepare('SELECT payload FROM mandi_snapshots WHERE name LIKE ? AND "fetchedAt">=?').all(prefix, start)
      .map(({ payload }) => {
        const { date, prices } = JSON.parse(payload)
        return { date, modal: prices[key] }
      })
  const points = rows.filter(row => Date.parse(row.date) >= start && row.date <= end && Number(row.modal) > 0)
    .map(row => ({ date: row.date, modal: Number(row.modal) }))
  return { today: end, points: points.sort((a, b) => a.date.localeCompare(b.date)) }
}

async function marketHighlights(db, state, district) {
  const start = Date.parse(today()) - 6 * day
  const prefix = `mandi:${state}:%`
  if (db.postgres) {
    // Keep statewide JSON on the database server; return only three local quotes.
    return db.prepare(`WITH quotes AS (
      SELECT payload::json->>'date' AS date, entry.key::json AS series, entry.value::float8 AS modal
      FROM mandi_snapshots, LATERAL json_each_text(payload::json->'prices') AS entry
      WHERE name LIKE ? AND "fetchedAt">=? AND payload::json->>'date'>=?
        AND entry.value IS NOT NULL AND (?='' OR entry.key::json->>3=?)
    ), latest AS (
      SELECT DISTINCT ON (series->>0) series->>0 AS commodity, series->>1 AS variety,
        series->>2 AS grade, series->>3 AS district, series->>4 AS market, modal, date
      FROM quotes ORDER BY series->>0, date DESC, series::text
    ) SELECT * FROM latest ORDER BY date DESC, commodity LIMIT 3`)
      .all(prefix, start, new Date(start).toISOString().slice(0, 10), district, district)
  }
  const saved = await db.prepare('SELECT payload FROM mandi_snapshots WHERE name LIKE ? AND "fetchedAt">=?')
    .all(prefix, start)
  const reports = saved.map(row => JSON.parse(row.payload)).filter(row => Date.parse(row.date) >= start)
    .sort((a, b) => b.date.localeCompare(a.date))
  const highlights = new Map()
  for (const { date, prices } of reports) {
    for (const [key, modal] of Object.entries(prices)) {
      const [commodity, variety, grade, place, market] = JSON.parse(key)
      if (!modal || (district && place !== district) || highlights.has(commodity)) continue
      highlights.set(commodity, { commodity, variety, grade, district: place, market, modal, date })
      if (highlights.size === 3) return [...highlights.values()]
    }
  }
  return [...highlights.values()]
}

async function priceReminders(db, farm, date) {
  const watches = (farm.watches || []).filter(row => row.target)
  if (!watches.length || !process.env.DATA_GOV_IN_API_KEY?.trim()) return []
  const requested = watches.map(row => ({ id: row.id, slot: snapshot(row.state, date), series: seriesKey(row) }))
  const prices = new Map()
  if (db.postgres) {
    const matches = await db.prepare(`SELECT w.id, s.payload::json->'prices'->>w.series AS modal
      FROM json_to_recordset(CAST(? AS json)) AS w(id bigint, slot text, series text)
      JOIN mandi_snapshots s ON s.name=w.slot WHERE s.payload::json->>'date'=?`).all(JSON.stringify(requested), date)
    for (const row of matches) prices.set(row.id, Number(row.modal))
  } else {
    const read = db.prepare('SELECT payload FROM mandi_snapshots WHERE name=?')
    const saved = new Map()
    for (const { id, slot, series } of requested) {
      if (!saved.has(slot)) {
        const row = read.get(slot)
        saved.set(slot, row && JSON.parse(row.payload))
      }
      const data = saved.get(slot)
      if (data?.date === date) prices.set(id, data.prices[series])
    }
  }
  const alerts = []
  for (const row of watches) {
    const modal = prices.get(row.id)
    if (!modal || (row.direction === 'above' ? modal < row.target : modal > row.target)) continue
    alerts.push({ ...row, modal, date, day: date, revision: farm.revision, audience: 'price',
      readAt: row.readDay === date ? row.readAt : null })
  }
  return alerts
}

module.exports = { collectPrices, priceHistory, priceReminders, marketHighlights, selection, seriesKey }
