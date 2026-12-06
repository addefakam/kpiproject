-- Gabaasa: column % hin qabne irratti "Karoora hin galmoofne"
INSERT INTO "label" ("key", "text") SELECT 'rep.no_plan', 'Karoora hin galmoofne' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
