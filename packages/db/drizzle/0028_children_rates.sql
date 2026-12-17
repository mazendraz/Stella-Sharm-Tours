-- Never overwrite a manual price. Dated rates remain independent.
DO $rates$
DECLARE
  conflicts text;
BEGIN
  LOCK TABLE trip_prices IN SHARE ROW EXCLUSIVE MODE;
  CREATE TEMP TABLE stella_rates_0028 ON COMMIT DROP AS
  WITH rates(slug, amount) AS (
  VALUES
    ('cairo-bus-old-museum', 40),
    ('cairo-bus-gem', 80),
    ('cairo-plane-1-day', 225),
    ('luxor-plane-1-day', 220),
    ('mount-sinai-st-catherine', 25),
    ('st-catherine-monastery-dahab', 25),
    ('petra-bus-ferry', 220),
    ('ras-mohammed-bus', 15),
    ('ras-mohammed-white-island-boat', 20),
    ('ras-mohammed-white-island-vip-boat', 40),
    ('ras-mohammed-white-island-assal-vip', 30),
    ('sea-scope-submarine', 15),
    ('super-safari-5in1', 20),
    ('red-canyon-three-pools', 20),
    ('red-canyon-blue-hole', 40),
    ('dolphin-show', 15),
    ('romantic-dinner-cruise', 20),
    ('aqua-park', 30),
    ('cairo-bus-2-days', 160),
    ('cairo-alexandria-bus-2-days', 170),
    ('jerusalem-bethlehem', 300),
    ('tiran-island-boat', 15),
    ('glass-bottom-boat', 10),
    ('stella-sharm-7in1', 50),
    ('dahab-day-trip', 15),
    ('water-activities', NULL),
    ('quad-bike-safari', NULL),
    ('arabian-night-safari', NULL),
    ('desert-horse-riding', NULL),
    ('horse-riding-by-sea-nabq', NULL),
    ('spa-turkish-bath', NULL),
    ('camping-nabq', NULL),
    ('cairo-plane-2-days-private', NULL)
  )
  SELECT r.slug, r.amount, t.id
  FROM rates r LEFT JOIN trips t ON t.slug = r.slug AND t.kind = 'trip';

  SELECT string_agg(format('%s existing EUR [%s], requested EUR %s',
    slug, existing, amount), ' | ' ORDER BY slug)
  INTO conflicts FROM (
    SELECT r.slug, r.amount,
      string_agg(coalesce(p.amount_eur::text, 'blank'), ', ') AS existing
    FROM stella_rates_0028 r JOIN trip_prices p ON p.trip_id = r.id
    WHERE p.unit = 'child' AND p.valid_from IS NULL AND p.valid_to IS NULL
    GROUP BY r.slug, r.amount
    HAVING count(*) > 1 OR bool_or(p.amount_eur IS NOT NULL AND p.amount_eur IS DISTINCT FROM r.amount)
  ) discrepancies;
  IF conflicts IS NOT NULL THEN
    RAISE EXCEPTION 'Review child prices before migration: %', conflicts;
  END IF;

  UPDATE trip_prices p SET amount_eur = r.amount
  FROM stella_rates_0028 r WHERE p.trip_id = r.id AND p.unit = 'child'
    AND p.valid_from IS NULL AND p.valid_to IS NULL AND p.amount_eur IS NULL AND r.amount IS NOT NULL;

  INSERT INTO trip_prices (trip_id, unit, amount_eur, sort)
  SELECT r.id, 'child', r.amount,
    COALESCE((SELECT MAX(sort)+1 FROM trip_prices WHERE trip_id=r.id),0)
  FROM stella_rates_0028 r WHERE r.id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM trip_prices p WHERE p.trip_id=r.id AND p.unit='child'
      AND p.valid_from IS NULL AND p.valid_to IS NULL
  );
  DROP TABLE stella_rates_0028;
END;
$rates$;
