BEGIN;
ALTER TABLE farmconnect.order_notifications
  ALTER COLUMN "orderId" DROP NOT NULL,
  ADD COLUMN announcement text,
  ADD COLUMN "broadcastId" text,
  ADD UNIQUE ("broadcastId", "userId"),
  ADD CHECK ((audience = 'announcement' AND "orderId" IS NULL AND announcement IS NOT NULL AND "broadcastId" IS NOT NULL)
    OR (audience <> 'announcement' AND "orderId" IS NOT NULL AND announcement IS NULL AND "broadcastId" IS NULL));
COMMIT;
