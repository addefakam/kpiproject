-- Gabaasa: chaartii Agarsiistuu × Aanaa (Damee tokkoon tokkoon) fi gabatee isaa
INSERT INTO "label" ("key", "text") SELECT 'rep.chart_kpi_by_aanaa', 'Agarsiistuu Aanaa / Waajjiraan' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'rep.chart_kpi_by_aanaa_hint', 'Agarsiistuu tokkoon tokkoon: raawwii Aanaa / Waajjira hundaa fi Ida''ama. Gabatee ilaaluuf chaartii tuqi.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'rep.show_table', 'Gabatee' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
