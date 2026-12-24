-- Preserve any different schedule already set by staff.
WITH changed AS (
  UPDATE trips
  SET run_days = ARRAY[1,4,6]::smallint[],
      days_label = coalesce(days_label, '{}'::jsonb) || '{"en":"Monday · Thursday · Saturday","it":"Lunedì · Giovedì · Sabato","es":"Lunes · Jueves · Sábado","fr":"Lundi · Jeudi · Samedi","de":"Montag · Donnerstag · Samstag","ru":"Понедельник · Четверг · Суббота","tr":"Pazartesi · Perşembe · Cumartesi"}'::jsonb,
      updated_at = now()
  WHERE slug = 'st-catherine-monastery-dahab'
    AND run_days @> ARRAY[1,2,6]::smallint[]
    AND cardinality(run_days) = 3
  RETURNING id, days_label
)
UPDATE content_translations AS t
SET text = changed.days_label ->> t.locale,
    source_hash = '564897c5b84929a75476df668f5dd18f2c08fab1333ca20d0acbc9bd2a37f9c9',
    updated_at = now()
FROM changed
WHERE t.entity = 'trip' AND t.entity_id = changed.id::text
  AND t.field = 'days_label' AND t.locale IN ('it','es','fr','de','ru','tr');
