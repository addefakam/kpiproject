-- Raawwii Dameedhaan: bulchaan tartiiba Dameewwanii ▲▼ n jijjiira (sector.sort)
INSERT INTO "label" ("key", "text") SELECT 'dash.col.order', 'Tartiiba' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'dash.move_up', 'Ol kaasi' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'dash.move_down', 'Gadi buusi' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
