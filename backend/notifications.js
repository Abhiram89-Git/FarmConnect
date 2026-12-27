const { fail, requireAdmin, requireSignedIn, text } = require('./account');
const { transaction } = require('./database');
const { farmReminders } = require('./my-farm');

function setupInbox(db) {
  const columns = db.prepare('PRAGMA table_info(order_notifications)').all();
  const migrate = columns.length && !columns.some(column => column.name === 'announcement');
  db.exec('BEGIN IMMEDIATE');
  try {
    if (migrate) db.exec(`DROP TRIGGER IF EXISTS demo_order_placed;
      DROP TRIGGER IF EXISTS demo_order_cancelled;
      DROP TRIGGER IF EXISTS dealer_order_placed;
      ALTER TABLE order_notifications RENAME TO previous_inbox;`);
    db.exec(`CREATE TABLE IF NOT EXISTS order_notifications (
      id INTEGER PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users(id),
      orderId INTEGER, audience TEXT NOT NULL, stage TEXT NOT NULL,
      createdAt INTEGER NOT NULL, readAt INTEGER, announcement TEXT, broadcastId TEXT,
      UNIQUE(broadcastId,userId),
      CHECK ((audience='announcement' AND orderId IS NULL AND announcement IS NOT NULL AND broadcastId IS NOT NULL)
        OR (audience<>'announcement' AND orderId IS NOT NULL AND announcement IS NULL AND broadcastId IS NULL))
    );`);
    if (migrate) db.exec(`INSERT INTO order_notifications(id,userId,orderId,audience,stage,createdAt,readAt)
      SELECT id,userId,orderId,audience,stage,createdAt,readAt FROM previous_inbox;
      DROP TABLE previous_inbox;`);
    db.exec(`CREATE INDEX IF NOT EXISTS notification_inbox ON order_notifications(userId,id);

    CREATE TRIGGER IF NOT EXISTS demo_order_placed AFTER INSERT ON demo_orders
    BEGIN
      INSERT INTO order_notifications(userId,orderId,audience,stage,createdAt)
      VALUES(NEW.userId,NEW.id,'demo','placed',NEW.createdAt);
    END;
    CREATE TRIGGER IF NOT EXISTS demo_order_cancelled AFTER UPDATE OF cancelledAt ON demo_orders
    WHEN OLD.cancelledAt IS NULL AND NEW.cancelledAt IS NOT NULL
    BEGIN
      INSERT INTO order_notifications(userId,orderId,audience,stage,createdAt)
      VALUES(NEW.userId,NEW.id,'demo','cancelled',NEW.cancelledAt);
    END;
    CREATE TRIGGER IF NOT EXISTS dealer_order_placed AFTER INSERT ON dealer_orders
    BEGIN
      INSERT INTO order_notifications(userId,orderId,audience,stage,createdAt)
      VALUES(NEW.buyerId,NEW.id,'buyer','placed',NEW.placedAt),
        ((SELECT userId FROM dealers WHERE id=NEW.dealerId),NEW.id,'seller','placed',NEW.placedAt);
    END;`);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

module.exports = function registerNotifications(app, db, requireUser) {
  if (!db.postgres) setupInbox(db);
  app.post('/api/admin/announcements', requireUser, requireAdmin, async (req, res) => {
    const message = text(req.body.message, 'announcement', 500);
    const { requestId, confirmed } = req.body;
    if (confirmed !== true || typeof requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(requestId)) {
      fail(400, 'Confirm the announcement before sending.');
    }
    const key = `${req.user.id}:${requestId}`;
    const recipients = await transaction(db, 'announcements', async db => {
      // Retrying a send must not include accounts created after the original broadcast.
      const previous = await db.prepare(`SELECT announcement, COUNT(*) AS recipients FROM order_notifications
        WHERE "broadcastId"=? GROUP BY announcement`).get(key);
      if (previous) {
        if (previous.announcement !== message) fail(409, 'Announcement reference already used.');
        return previous.recipients;
      }
      const result = await db.prepare(`INSERT INTO order_notifications("userId",audience,stage,"createdAt",announcement,"broadcastId")
        SELECT id,'announcement','published',?,?,? FROM users`).run(Date.now(), message, key);
      return result.changes;
    });
    res.json({ recipients });
  });

  app.get('/api/notifications', requireSignedIn, async (req, res) => {
    const rows = await db.prepare(`SELECT id,"orderId",audience,stage,"createdAt","readAt",announcement FROM order_notifications
      WHERE "userId"=? AND ("readAt" IS NULL OR id IN (
        SELECT id FROM order_notifications WHERE "userId"=? ORDER BY id DESC LIMIT 30
      )) ORDER BY id DESC`).all(req.user.id, req.user.id);
    const inbox = rows.map(({ announcement, ...row }) => announcement === null ? row : { ...row, announcement });
    if (req.user.suspendedAt == null) {
      const { farmData } = await db.prepare('SELECT "farmData" FROM users WHERE id=?').get(req.user.id);
      if (farmData) inbox.push(...await farmReminders(db, farmData));
    }
    res.json(inbox);
  });

  app.patch('/api/notifications/read', requireSignedIn, async (req, res) => {
    const { through } = req.body;
    if (!Number.isSafeInteger(through) || through < 1) fail(400, 'Invalid notification reference.');
    await db.prepare(`UPDATE order_notifications SET "readAt"=?
      WHERE "userId"=? AND id<=? AND "readAt" IS NULL`).run(Date.now(), req.user.id, through);
    res.json({ ok: true });
  });
};
