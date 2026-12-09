-- KPI Damee tokkoo hunda al tokkoon gulaaluu (bulchaa)
INSERT INTO "label" ("key", "text") SELECT 'kbulk.title', 'KPI Damee hunda gulaali' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kbulk.open', 'KPI Damee kanaa hunda gulaali' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kbulk.help', 'Bulchaa sirnaa qofaaf: Damee tokko filadhuu KPI isaa hunda gabatee tokko keessatti gulaali, sana booda al tokko olkaa''i. Sarara jijjiirame qofatu olkaa''ama; jijjiiramni hundi seenaa keessatti galmaa''a.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kbulk.save', 'Jijjiirama hunda olkaa''i' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kbulk.confirm', 'Jijjiirama KPI Damee "{sector}" hunda olkaa''uu?' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kbulk.saved', 'KPI {n} olkaa''ameera: {list}' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kbulk.no_changes', 'Jijjiiramni hin jiru.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kbulk.more', 'Dirree biroo' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kbulk.more_hint', 'Ibsa, foormulaa, madda daataa, yeroo gabaasaa, yaadannoo fi aanaalee tokko tokkoon gulaaluuf' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kbulk.footer', 'Aanaalee gabaasan: sadarkaa filadhu (Aanaa, KM yookaan Aanaa+KM). ''Filannoo ofii'' akkuma jirutti hafa; aanaa tokko tokkoon filachuuf ''Dirree biroo'' tuqi. Koodiin KPI asitti hin jijjiiramu.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kbulk.lock_note', 'Cufaan Karoora Waggaa fi Galtee Daataa qofa dhorka; bulchaan hiika KPI ni gulaala.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
