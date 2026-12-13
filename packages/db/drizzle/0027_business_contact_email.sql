-- Update the former public address while preserving custom contact settings.
UPDATE public.settings
SET value = jsonb_set(value, '{email}', to_jsonb('info@stellasharmtours.com'::text)),
    updated_at = now()
WHERE key = 'contacts' AND lower(btrim(value->>'email')) = 'stellasharmtour@gmail.com';
