const { districtName, districts } = require('./telangana');

module.exports = async function coverage(db) {
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const pins = db.postgres ? 'json_array_elements_text(d.pins::json)' : 'json_each(d.pins)';
  const stock = await db.prepare(`SELECT COUNT(DISTINCT d.id) dealers, COUNT(DISTINCT s.id) products,
      COUNT(DISTINCT p.value) pins
    FROM dealers d JOIN dealer_stock s ON d.id=s."dealerId"
    JOIN users u ON u.id=d."userId" AND u."suspendedAt" IS NULL CROSS JOIN ${pins} p
    WHERE d.status='approved' AND d.expiry>=?
      AND s.quantity>0 AND s.archived=0`).get(today);
  const rows = await db.prepare(`SELECT DISTINCT kind, district FROM listings
    WHERE active=1 AND "ownerId" IN (SELECT id FROM users WHERE "suspendedAt" IS NULL) AND lower(state)='telangana'
      AND (kind='crop' OR (kind='equipment' AND unit IN ('acre','hour')))`).all();
  const covered = kind => rows.filter(row => row.kind === kind).map(row => districtName('Telangana', row.district));
  const snapshot = await db.prepare('SELECT payload FROM mandi_snapshots WHERE name=?').get('Telangana-government');
  const reports = snapshot ? JSON.parse(snapshot.payload).records : [];
  const dates = reports.map(row => row.date.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1'));
  const reporting = new Set(reports.map(row => row.district));
  const mandi = {
    districts: districts.filter(name => reporting.has(name)).length,
    crops: new Set(reports.map(row => row.commodity)).size,
    latest: dates.sort().at(-1),
    today: dates.filter(date => date === today).length
  };
  return { stock, operators: covered('equipment'), crops: covered('crop'), mandi };
};
