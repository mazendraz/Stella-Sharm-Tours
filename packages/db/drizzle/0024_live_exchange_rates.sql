ALTER TABLE "booking_requests" ADD COLUMN "display_rate" numeric(10, 6);--> statement-breakpoint
ALTER TABLE "booking_requests" ADD CONSTRAINT "request_display_rate" CHECK ("booking_requests"."display_rate" is null or "booking_requests"."display_rate" between 0.1 and 10);--> statement-breakpoint
-- The worker stores the daily ECB euro rates in the `exchange_rates` setting.
-- Same signature, so the existing EXECUTE grant to the worker role is kept.
CREATE OR REPLACE FUNCTION public.worker_set_translation_status(setting_key text, payload jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF setting_key IS NULL OR setting_key NOT IN ('i18n_runtime', 'i18n_warning', 'i18n_budget_alert', 'exchange_rates') THEN
    RAISE insufficient_privilege USING MESSAGE = 'Worker cannot write this setting';
  END IF;
  INSERT INTO public.settings (key, value) VALUES (setting_key, payload)
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
END;
$$;--> statement-breakpoint
-- The staff e-mail shows the converted estimate the customer saw. The return
-- type changes, so the function is recreated; migrate re-grants EXECUTE to the
-- worker role (applyRuntimePrivileges) right after.
DROP FUNCTION public.worker_request_notification(uuid);--> statement-breakpoint
CREATE FUNCTION public.worker_request_notification(request_id uuid)
RETURNS TABLE (
  id uuid, ref text, name text, phone text, email text, start_date text,
  adults smallint, children smallint, format text, pickup_area text, hotel text,
  estimate_eur numeric, currency text, display_rate numeric, notes text
)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT r.id, r.ref, r.name, r.phone, r.email, r.start_date::text, r.adults,
         r.children, r.format, r.pickup_area, r.hotel, r.estimate_eur,
         r.currency, r.display_rate, r.notes
  FROM public.booking_requests AS r
  WHERE r.id = request_id AND r.anonymized_at IS NULL
    AND r.status <> 'spam' AND r.created_at >= public.request_retention_cutoff()
  FOR SHARE OF r
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.worker_request_notification(uuid) FROM PUBLIC;
