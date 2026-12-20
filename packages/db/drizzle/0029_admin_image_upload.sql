-- Keep existing rows and the default for non-dashboard imports unchanged.
ALTER TABLE "media" DROP CONSTRAINT "media_rights",
  ADD CONSTRAINT "media_rights" CHECK (
    rights_status IN ('owned', 'licensed', 'permission', 'unknown')
    OR (rights_status = 'admin_upload' AND kind = 'image')
  );
