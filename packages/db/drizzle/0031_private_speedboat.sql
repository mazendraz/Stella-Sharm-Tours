DO $$
DECLARE boat_id uuid;
BEGIN
  UPDATE trips SET collection_id = (SELECT id FROM collections WHERE slug = 'sea'),
    format = 'private', duration_label = '{"en":"1–3 hours","it":"1–3 ore","es":"1–3 horas","fr":"1–3 heures","de":"1–3 Stunden","ru":"1–3 часа","tr":"1–3 saat"}'::jsonb, duration_minutes = NULL,
    summary = '{"en":"Private speedboat around Sharm El Sheikh and Tiran Bay for up to 5 guests","it":"Motoscafo privato lungo la costa di Sharm el-Sheikh e nella baia di Tiran per massimo 5 persone","es":"Lancha privada por la costa de Sharm el-Sheij y la bahía de Tirán para hasta 5 personas","fr":"Bateau rapide privé le long de la côte de Charm el-Cheikh et dans la baie de Tiran pour 5 personnes maximum","de":"Privates Schnellboot an der Küste von Scharm El-Scheich und in der Bucht von Tiran für bis zu 5 Personen","ru":"Частный скоростной катер у побережья Шарм-эль-Шейха и в бухте Тиран для группы до 5 человек","tr":"Şarm El-Şeyh kıyılarında ve Tiran Koyu’nda en fazla 5 kişilik özel sürat teknesi"}'::jsonb, updated_at = now()
  WHERE slug = 'private-speed-boat' RETURNING id INTO boat_id;
  IF boat_id IS NULL THEN RETURN; END IF;

  DELETE FROM trip_prices WHERE trip_id = boat_id AND unit = 'hour'
    AND valid_from IS NULL AND valid_to IS NULL;
  INSERT INTO trip_prices (trip_id, label, amount_eur, unit, is_primary, sort) VALUES
    (boat_id, '{"en":"1 hour","it":"1 ora","es":"1 hora","fr":"1 heure","de":"1 Stunde","ru":"1 час","tr":"1 saat"}'::jsonb, 100, 'boat', true, 0),
    (boat_id, '{"en":"2 hours","it":"2 ore","es":"2 horas","fr":"2 heures","de":"2 Stunden","ru":"2 часа","tr":"2 saat"}'::jsonb, 180, 'boat', false, 1),
    (boat_id, '{"en":"3 hours","it":"3 ore","es":"3 horas","fr":"3 heures","de":"3 Stunden","ru":"3 часа","tr":"3 saat"}'::jsonb, 240, 'boat', false, 2);

  DELETE FROM trip_items WHERE trip_id = boat_id AND type IN ('include','highlight');
  INSERT INTO trip_items (trip_id, type, text, sort) VALUES
    (boat_id, 'include', '{"en":"Hotel pickup & drop-off","it":"Trasferimento di andata e ritorno dall’hotel","es":"Recogida y regreso al hotel","fr":"Prise en charge et retour à l’hôtel","de":"Abholung und Rückfahrt zum Hotel","ru":"Трансфер из отеля и обратно","tr":"Otelden alınış ve otele dönüş"}'::jsonb, 0),
    (boat_id, 'include', '{"en":"Snorkelling equipment","it":"Attrezzatura da snorkeling","es":"Equipo de esnórquel","fr":"Matériel de snorkeling","de":"Schnorchelausrüstung","ru":"Снаряжение для снорклинга","tr":"Şnorkel ekipmanı"}'::jsonb, 1),
    (boat_id, 'include', '{"en":"All fees and tickets","it":"Tutte le tariffe e i biglietti","es":"Todas las tasas y entradas","fr":"Tous les frais et billets","de":"Alle Gebühren und Eintrittskarten","ru":"Все сборы и билеты","tr":"Tüm ücretler ve biletler"}'::jsonb, 2),
    (boat_id, 'include', '{"en":"Private speedboat","it":"Motoscafo privato","es":"Lancha rápida privada","fr":"Bateau rapide privé","de":"Privates Schnellboot","ru":"Частный скоростной катер","tr":"Özel sürat teknesi"}'::jsonb, 3),
    (boat_id, 'include', '{"en":"Soft drinks","it":"Bibite analcoliche","es":"Refrescos","fr":"Boissons sans alcool","de":"Alkoholfreie Getränke","ru":"Безалкогольные напитки","tr":"Alkolsüz içecekler"}'::jsonb, 4),
    (boat_id, 'highlight', '{"en":"Private speedboat around Sharm El Sheikh and Tiran Bay for up to 5 guests","it":"Motoscafo privato lungo la costa di Sharm el-Sheikh e nella baia di Tiran per massimo 5 persone","es":"Lancha privada por la costa de Sharm el-Sheij y la bahía de Tirán para hasta 5 personas","fr":"Bateau rapide privé le long de la côte de Charm el-Cheikh et dans la baie de Tiran pour 5 personnes maximum","de":"Privates Schnellboot an der Küste von Scharm El-Scheich und in der Bucht von Tiran für bis zu 5 Personen","ru":"Частный скоростной катер у побережья Шарм-эль-Шейха и в бухте Тиран для группы до 5 человек","tr":"Şarm El-Şeyh kıyılarında ve Tiran Koyu’nda en fazla 5 kişilik özel sürat teknesi"}'::jsonb, 0);
END $$;
