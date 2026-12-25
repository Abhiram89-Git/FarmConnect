const { fail } = require('./account');

module.exports = function registerNotifications(app, db, requireUser) {
  if (!db.postgres) {
    db.exec(`CREATE TABLE IF NOT EXISTS order_notifications (
      id INTEGER PRIMARY KEY, userId INTEGER NOT NULL REFERENCES users(id),
      orderId INTEGER NOT NULL, audience TEXT NOT NULL, stage TEXT NOT NULL,
      createdAt INTEGER NOT NULL, readAt INTEGER
    );
    CREATE INDEX IF NOT EXISTS notification_inbox ON order_notifications(userId,id);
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
  }
  app.get('/api/notifications', requireUser, async (req, res) => {
    const rows = await db.prepare(`SELECT id,"orderId",audience,stage,"createdAt","readAt" FROM order_notifications
      WHERE "userId"=? AND ("readAt" IS NULL OR id IN (
        SELECT id FROM order_notifications WHERE "userId"=? ORDER BY id DESC LIMIT 30
      )) ORDER BY id DESC`).all(req.user.id, req.user.id);
    res.json(rows);
  });

  app.patch('/api/notifications/read', requireUser, async (req, res) => {
    const { through } = req.body;
    if (!Number.isSafeInteger(through) || through < 1) fail(400, 'Invalid notification reference.');
    await db.prepare(`UPDATE order_notifications SET "readAt"=?
      WHERE "userId"=? AND id<=? AND "readAt" IS NULL`).run(Date.now(), req.user.id, through);
    res.json({ ok: true });
  });
};
