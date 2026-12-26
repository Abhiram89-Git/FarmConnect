BEGIN;
ALTER TABLE farmconnect.users
  ADD COLUMN "googleId" text UNIQUE,
  ALTER COLUMN phone DROP NOT NULL,
  ADD CONSTRAINT users_one_identity CHECK ((phone IS NULL) <> ("googleId" IS NULL));
COMMIT;
