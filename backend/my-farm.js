const { fail, text } = require('./account');
const { crops } = require('./crops');
const { validDate } = require('./dates');
const { priceSelection } = require('./services');
const { priceReminders, seriesKey } = require('./price-trends');

const day = 86400000;
const todayInIndia = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });

function schedule(crop, cycle = crop.id) {
  const start = Date.parse(crop.sowing);
  const days = (Date.parse(crop.harvest) - start) / day;
  const checkpoints = [
    ['sowing', 0], ['moisture', Math.round(days / 4)], ['nutrition', Math.round(days / 2)],
    ['water', Math.round(days * 3 / 4)], ['harvest', days]
  ];
  return checkpoints.map(([activity, offset]) => ({
    id: `${cycle}:${activity}`, cropId: crop.id, crop: crop.crop, activity,
    date: new Date(start + offset * day).toISOString().slice(0, 10), done: false
  }));
}

function decode(data) {
  if (data === null) return { revision: 0, crops: [], tasks: [], ledger: [] };
  const farm = JSON.parse(data);
  for (const crop of farm.crops) {
    if (crop.scheduled) continue;
    // Old snapshots have no scheduling metadata. Never re-create dismissed tasks.
    crop.scheduled = true;
    if (crop.harvest >= todayInIndia()) farm.tasks.push(...schedule(crop));
  }
  return farm;
}

function reminders(farm) {
  const today = todayInIndia();
  const end = new Date(Date.parse(today) + 7 * day).toISOString().slice(0, 10);
  return farm.tasks.filter(task => !task.done && task.date <= end).map(task => {
    const stage = task.date < today ? 'overdue' : task.date === today ? 'today' : 'upcoming';
    return { audience: 'farm', id: task.id, revision: farm.revision, day: today, stage, date: task.date,
      label: task.label, crop: task.crop, activity: task.activity,
      readAt: task.readStage === stage ? task.readAt : null };
  }).sort((a, b) => a.date.localeCompare(b.date));
}

function retireCycle(farm, id) {
  farm.tasks = farm.tasks.filter(task => task.cropId !== id || task.done);
  for (const task of farm.tasks) {
    if (task.cropId === id) delete task.cropId;
  }
}

function updateWatch(farm, body) {
  const watches = farm.watches ||= [];
  if (body.action === 'remove') {
    const index = watches.findIndex(row => row.id === body.id);
    if (index < 0) fail(404, 'Farm record unavailable.');
    watches.splice(index, 1);
    return;
  }
  const item = priceSelection(body);
  if (!item || body.action !== 'save') fail(400, 'Select a valid mandi report.');
  const index = watches.findIndex(row => row.state === item.state && seriesKey(row) === seriesKey(item));
  if (body.target != null) {
    if (!['above', 'below'].includes(body.direction)) fail(400, 'Select a valid price direction.');
    item.direction = body.direction;
    item.target = amount(body.target);
  }
  if (index < 0) watches.push({ ...item, id: farm.revision + 1 });
  else {
    const old = watches[index];
    if (old.target !== item.target || old.direction !== item.direction) watches[index] = { ...item, id: old.id };
  }
}

function amount(value) {
  if (!Number.isFinite(value) || value <= 0 || value > 1e9 || Math.round(value * 100) / 100 !== value) {
    fail(400, 'Enter a positive value with up to two decimals.');
  }
  return value;
}

function ledgerTags({ crop = '', category = '' }) {
  const categories = ['sales', 'seeds', 'fertilizer', 'protection', 'labour', 'equipment', 'irrigation', 'transport', 'other'];
  if ((crop !== '' && !crops.includes(crop)) || (category !== '' && !categories.includes(category))) {
    fail(400, 'Choose a valid crop and category.');
  }
  return { ...(crop && { crop }), ...(category && { category }) };
}

function entry(kind, body, id) {
  if (kind === 'crops') {
    const { crop, sowing, harvest } = body;
    if (!crops.includes(crop)) fail(400, 'Select a crop.');
    if (!validDate(sowing) || !validDate(harvest) || harvest <= sowing) fail(400, 'Harvest must be after sowing.');
    return { id, crop, sowing, harvest, scheduled: true };
  }
  const { date, type } = body;
  if (!validDate(date)) fail(400, 'Choose a valid date.');
  const label = text(body.label, 'description', 120);
  if (kind === 'tasks') return { id, label, date, done: false };
  if (!['income', 'expense'].includes(type)) fail(400, 'Choose income or expense.');
  return { id, label, date, type, paise: Math.round(amount(body.amount) * 100), ...ledgerTags(body) };
}

module.exports = function registerFarm(app, db, requireUser) {
  const read = db.prepare('SELECT "farmData" FROM users WHERE id=?');
  app.get('/api/my-farm/summary', requireUser, async (req, res) => {
    const farm = decode((await read.get(req.user.id)).farmData);
    const today = todayInIndia();
    const tasks = farm.tasks.filter(row => !row.done).sort((a, b) => a.date.localeCompare(b.date));
    const active = farm.crops.filter(row => row.sowing <= today && row.harvest >= today)
      .sort((a, b) => a.harvest.localeCompare(b.harvest));
    res.set('Cache-Control', 'private, no-store').json({
      name: farm.name, acres: farm.acres,
      active: active.length, today, overdue: tasks.filter(row => row.date < today).length,
      harvests: active.slice(0, 3).map(({ crop, harvest }) => ({ crop, harvest })),
      pending: tasks.length, tasks: tasks.slice(0, 2)
    });
  });
  app.get('/api/price-watches', requireUser, async (req, res) => {
    const { revision, watches = [] } = decode((await read.get(req.user.id)).farmData);
    res.json({ revision, watches });
  });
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
    } else if (kind === 'watches') {
      updateWatch(farm, req.body);
    } else if (kind === 'reminders' && action === 'read') {
      const alerts = reminders(farm);
      const { priceIds = [] } = req.body;
      if (!Array.isArray(priceIds) || !priceIds.every(Number.isSafeInteger)) fail(400, 'Invalid notification reference.');
      if ((!alerts.length && !priceIds.length) || req.body.day !== todayInIndia()) fail(409, conflict);
      const seen = new Set(priceIds);
      for (const watch of farm.watches || []) {
        if (seen.has(watch.id)) {
          watch.readDay = req.body.day;
          watch.readAt = Date.now();
        }
      }
      const stages = new Map(alerts.map(row => [row.id, row.stage]));
      for (const task of farm.tasks) {
        if (stages.has(task.id)) {
          task.readStage = stages.get(task.id);
          task.readAt = Date.now();
        }
      }
    } else {
      if (!farm.name || !['crops', 'tasks', 'ledger'].includes(kind)) fail(400, 'Invalid farm update.');
      const rows = farm[kind];
      if (action === 'add') {
        const row = entry(kind, req.body, revision + 1);
        rows.push(row);
        if (kind === 'crops') farm.tasks.push(...schedule(row));
      } else {
        const index = rows.findIndex(row => row.id === id);
        if (index < 0) fail(404, 'Farm record unavailable.');
        if (action === 'remove') {
          rows.splice(index, 1);
          if (kind === 'crops') retireCycle(farm, id);
        } else if (kind === 'ledger' && action === 'tag') {
          const { label, date, type, paise } = rows[index];
          rows[index] = { id, label, date, type, paise, ...ledgerTags(req.body) };
        } else if (kind === 'tasks' && action === 'toggle') {
          rows[index].done = !rows[index].done;
          delete rows[index].readStage;
          delete rows[index].readAt;
        } else if (kind === 'crops' && action === 'edit') {
          const previousCrop = rows[index];
          const crop = entry(kind, req.body, id);
          rows[index] = crop;
          if (crop.crop !== previousCrop.crop) {
            retireCycle(farm, id);
            farm.tasks.push(...schedule(crop, revision + 1));
          } else {
            const dates = new Map(schedule(crop).map(task => [task.activity, task.date]));
            for (const task of farm.tasks) {
              if (task.cropId === id && !task.done && task.date !== dates.get(task.activity)) {
                task.date = dates.get(task.activity);
                delete task.readStage;
                delete task.readAt;
              }
            }
          }
        } else fail(400, 'Invalid farm update.');
      }
    }
    farm.revision++;
    // Match the exact snapshot so concurrent saves cannot overwrite each other.
    const updated = await db.prepare(`UPDATE users SET "farmData"=? WHERE id=? AND "suspendedAt" IS NULL
      AND ${previous === null ? '"farmData" IS NULL' : '"farmData"=?'}`)
      .run(JSON.stringify(farm), req.user.id, ...(previous === null ? [] : [previous]));
    if (!updated.changes) fail(409, conflict);
    res.json(kind === 'watches' ? { revision: farm.revision, watches: farm.watches } : farm);
  });
};

module.exports.farmReminders = async (db, data) => {
  const farm = decode(data);
  return [...reminders(farm), ...await priceReminders(db, farm, todayInIndia())];
};
