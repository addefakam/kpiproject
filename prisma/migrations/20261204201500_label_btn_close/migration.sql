INSERT INTO "label" ("key", "text") SELECT 'btn.close', 'Cufi' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
