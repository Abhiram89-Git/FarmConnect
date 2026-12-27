const { fail, text } = require('./account');
const { crops } = require('./crops');
const { validDate } = require('./dates');

function amount(value) {
  if (!Number.isFinite(value) || value <= 0 || value > 1e9 || Math.round(value * 100) / 100 !== value) {
    fail(400, 'Enter a positive value with up to two decimals.');
  }
  return value;
}

function entry(kind, body, id) {
  if (kind === 'crops') {
    const { crop, sowing, harvest } = body;
    if (!crops.includes(crop)) fail(400, 'Select a crop.');
    if (!validDate(sowing) || !validDate(harvest) || harvest <= sowing) fail(400, 'Harvest must be after sowing.');
    return { id, crop, sowing, harvest };
  }
  const { date, type } = body;
  if (!validDate(date)) fail(400, 'Choose a valid date.');
  const label = text(body.label, 'description', 120);
  if (kind === 'tasks') return { id, label, date, done: false };
  if (!['income', 'expense'].includes(type)) fail(400, 'Choose income or expense.');
  return { id, label, date, type, paise: Math.round(amount(body.amount) * 100) };
}

module.exports = function registerFarm(app, db, requireUser) {
  const read = db.prepare('SELECT "farmData" FROM users WHERE id=?');
  function decode(data) {
    return data === null ? { revision: 0, crops: [], tasks: [], ledger: [] } : JSON.parse(data);
  }
  app.get('/api/my-farm', requireUser, async (req, res) => res.json(decode((await read.get(req.user.id)).farmData)));
  app.patch('/api/my-farm', requireUser, async (req, res) => {
    const { kind, action, revision, id } = req.body;
    const { farmData: previous } = await read.get(req.user.id);
    const farm = decode(previous);
    const conflict = 'Farm updated elsewhere. Reload before editing.';
    if (revision !== farm.revision) fail(409, conflict);
    if (kind === 'farm' && action === 'save') {
      farm.name = text(req.body.name, 'farm name');
      farm.acres = amount(req.body.acres);
    } else {
      if (!farm.name || !['crops', 'tasks', 'ledger'].includes(kind)) fail(400, 'Invalid farm update.');
      const rows = farm[kind];
      if (action === 'add') {
        rows.push(entry(kind, req.body, revision + 1));
      } else {
        const index = rows.findIndex(row => row.id === id);
        if (index < 0) fail(404, 'Farm record unavailable.');
        if (action === 'remove') rows.splice(index, 1);
        else if (kind === 'tasks' && action === 'toggle') rows[index].done = !rows[index].done;
        else if (kind === 'crops' && action === 'edit') rows[index] = entry(kind, req.body, id);
        else fail(400, 'Invalid farm update.');
      }
    }
    farm.revision++;
    // Match the exact snapshot so concurrent saves cannot overwrite each other.
    const updated = await db.prepare(`UPDATE users SET "farmData"=? WHERE id=? AND "suspendedAt" IS NULL
      AND ${previous === null ? '"farmData" IS NULL' : '"farmData"=?'}`)
      .run(JSON.stringify(farm), req.user.id, ...(previous === null ? [] : [previous]));
    if (!updated.changes) fail(409, conflict);
    res.json(farm);
  });
};
