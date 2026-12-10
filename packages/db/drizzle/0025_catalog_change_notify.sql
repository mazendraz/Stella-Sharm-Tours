-- Audit 2026-12 PERF-01: the API caches the built public catalog and clears it
-- on NOTIFY stella_catalog. Admin writes and worker jobs already notify; these
-- triggers make every other write (operator SQL, content fixes, restores)
-- clear it too, so withdrawn content never outlives its transaction
-- (BUG-05). NOTIFY is delivered at commit, never before the change is visible.
CREATE OR REPLACE FUNCTION "stella_catalog_changed"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('stella_catalog', TG_TABLE_NAME);
  RETURN NULL;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "settings_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "settings" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();--> statement-breakpoint
CREATE TRIGGER "collections_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "collections" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();--> statement-breakpoint
CREATE TRIGGER "trips_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "trips" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();--> statement-breakpoint
CREATE TRIGGER "trip_prices_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "trip_prices" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();--> statement-breakpoint
CREATE TRIGGER "trip_itinerary_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "trip_itinerary" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();--> statement-breakpoint
CREATE TRIGGER "trip_items_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "trip_items" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();--> statement-breakpoint
CREATE TRIGGER "trip_media_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "trip_media" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();--> statement-breakpoint
CREATE TRIGGER "package_items_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "package_items" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();--> statement-breakpoint
CREATE TRIGGER "media_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "media" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();--> statement-breakpoint
CREATE TRIGGER "hero_slides_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "hero_slides" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();--> statement-breakpoint
CREATE TRIGGER "content_translations_catalog_notify" AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "content_translations" FOR EACH STATEMENT EXECUTE FUNCTION "stella_catalog_changed"();
