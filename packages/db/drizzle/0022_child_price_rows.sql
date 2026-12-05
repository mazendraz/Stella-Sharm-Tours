INSERT INTO trip_prices (trip_id, unit, sort)
SELECT t.id, 'child', COALESCE(MAX(p.sort) + 1, 0)
FROM trips t
LEFT JOIN trip_prices p ON p.trip_id = t.id
WHERE t.kind = 'trip'
GROUP BY t.id
HAVING COUNT(*) FILTER (WHERE p.unit = 'child') = 0;
