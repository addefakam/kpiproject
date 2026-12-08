-- Galtee Daataa Damee tokkoon: KPI hunda gabatee tokko (yookaan KPI × Aanaa matrix) keessatti al tokkoon guutuu
INSERT INTO "label" ("key", "text") SELECT 'entry.all_locations', 'Aanaalee hunda (KPI × Aanaa)' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.help_damee', 'Damee tokko filadhu: KPI Damee sanaa hundi gabatee tokko keessatti ni mul''atu. Raawwii HANGA AMMAA hunda guutii al tokko olkaa''i. Raawwiin yoo hin jirre 0 galchi; duwwaa hin dhiisin. Enter''n gara Raawwii itti aanutti darba.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.plan_link', 'Karoora Waggaa jijjiiri' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.not_applicable', 'KPI kun Aanaa kana irraa hin gabaafamu' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.sum_filled', 'Raawwii guutame' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.sum_empty', 'Duwwaa (C4)' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.sum_flagged', 'Mirkaneessa qaba' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.sum_bad', 'Lakkoofsa miti' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.save_all', 'Hunda olkaa''i' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.confirm_save_all', '{sector} · {location}: Raawwii {filled}/{total} guutameera; {empty} duwwaa, {flagged} mirkaneessa qaba, {bad} lakkoofsa miti (hin olkaa''amu). Hunda olkaa''uu barbaaddaa?' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.confirm_save_submit', '{sector} · {location}: Raawwii {filled}/{total} guutameera; {empty} duwwaa, {flagged} mirkaneessa qaba, {bad} lakkoofsa miti (hin olkaa''amu). Olkaa''ee mirkaneessaaf erguu barbaaddaa?' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.male_short', 'Dh' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.female_short', 'Du' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'entry.plan_short', 'K:' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
