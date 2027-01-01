-- Roles add up: a user can be organizer (events), manager (fees and users) and/or admin (everything).
-- No role = regular user. Existing organizers had both events and fees/users, so they keep both.
ALTER TABLE "User" ADD COLUMN "roles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "User" SET "roles" = CASE "role"
  WHEN 'admin' THEN ARRAY['admin']
  WHEN 'organizer' THEN ARRAY['organizer', 'manager']
  WHEN 'event_manager' THEN ARRAY['organizer']
  ELSE ARRAY[]::TEXT[]
END;

ALTER TABLE "User" DROP COLUMN "role";
