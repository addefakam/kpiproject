-- Cufaa daataa: bulchaan Karoora Waggaa (Damee/KPI) fi Galtee Daataa (Bara + Yeroo, Damee/Aanaa) cufa/bana
CREATE TABLE "data_lock" (
    "id" SERIAL NOT NULL,
    "kind" TEXT NOT NULL,
    "fyId" INTEGER NOT NULL,
    "sectorId" INTEGER,
    "kpiId" INTEGER,
    "periodTypeId" INTEGER,
    "periodNo" INTEGER,
    "locationId" INTEGER,
    "note" TEXT,
    "createdBy" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "data_lock_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "data_lock_kind_fyId_idx" ON "data_lock"("kind", "fyId");
ALTER TABLE "data_lock" ADD CONSTRAINT "data_lock_fyId_fkey" FOREIGN KEY ("fyId") REFERENCES "fiscal_year"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "data_lock" ADD CONSTRAINT "data_lock_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "sector"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "data_lock" ADD CONSTRAINT "data_lock_kpiId_fkey" FOREIGN KEY ("kpiId") REFERENCES "kpi"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "data_lock" ADD CONSTRAINT "data_lock_periodTypeId_fkey" FOREIGN KEY ("periodTypeId") REFERENCES "period_type"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "data_lock" ADD CONSTRAINT "data_lock_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "location"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Jechoota UI (Afaan Oromoo)
INSERT INTO "label" ("key", "text") SELECT 'act.lock', 'Cufe' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'act.unlock', 'Bane' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'tbl.data_lock', 'Cufaa daataa' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.title', 'Cufaa Daataa' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.help', 'Bulchaan sirnaa qofatu daataa cufa yookaan bana. Yeroo cufamee jiru fayyadamaan biraa Karoora Waggaa yookaan Galtee Daataa hin galchu, hin jijjiiru, hin ergu; Galchii hedduu (Excel/CSV) fi Gaaffii AI dabalatee. Cufuu fi banuun hundi seenaa keessatti galmaa''a.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.lock', 'Cufi' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.unlock', 'Bani' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.locked', 'Cufameera' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.by', '({user}, {ts})' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.admin_can_edit', 'Bulchaa waan taateef ni gulaalta; fayyadamaan biraa hin danda''u.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.ask_admin', 'Jijjiiruuf bulchaa sirnaa gaafadhu.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.sector_is_locked', 'Karoorri Waggaa Damee kanaa cufameera.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.sector_is_open', 'Karoorri Waggaa Damee kanaa banaa dha.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.kpi_is_locked', 'Karoorri Waggaa KPI kanaa cufameera.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.kpis_locked_n', 'KPI {n} cufameera (🔒)' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.lock_sector', 'Karoora Damee cufi' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.unlock_sector', 'Karoora Damee bani' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.lock_sector_confirm', 'Karoora Waggaa {fy} Damee kanaa KPI hundaaf cufuu? Fayyadamaan biraa hin jijjiiru.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.unlock_sector_confirm', 'Karoora Waggaa {fy} Damee kanaa banuu?' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.lock_kpi_hint', 'Karoora Waggaa KPI kanaa qofa cufi' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.unlock_kpi_hint', 'Karoora Waggaa KPI kanaa bani' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.sector_locked', 'Karoorri Waggaa Damee ''{name}'' cufameera.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.sector_unlocked', 'Karoorri Waggaa Damee ''{name}'' baname.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.kpi_locked', 'Karoorri Waggaa KPI {code} cufameera.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.kpi_unlocked', 'Karoorri Waggaa KPI {code} baname.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.plan_skipped', 'Seelii {n} karoora cufame keessa jiru hin olkaa''amne.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.entry_skipped', 'Sarara {n} galtee cufame keessa jiru hin olkaa''amne.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.imp_entry', 'Galteen {code} / {loc} yeroo kanaaf bulchaan cufameera.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.imp_plan', 'Karoorri Waggaa {code} bulchaan cufameera (kolomii karoora waggaa duwwaa godhi).' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.entry_open', 'Galtee Daataa {period} banaa dha.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.entry_all_locked', 'Galtee Daataa {period} cufameera.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.entry_some_locked', 'KPI {n} galtee {period} cufameera (🔒).' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.entry_row_hint', 'Galteen yeroo kanaa bulchaan cufameera' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.lock_period', 'Yeroo kana cufi' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.unlock_period', 'Yeroo kana bani' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.lock_period_confirm', 'Galtee Daataa {period} Damee fi Aanaa hundaaf cufuu? Fayyadamaan biraa hin galchu, hin jijjiiru, hin ergu.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.unlock_period_confirm', 'Galtee Daataa {period} banuu?' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.manage_link', 'Cufaa hunda ilaali' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.add_entry', 'Galtee Daataa cufi' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.add_entry_help', 'Bara fi Yeroo filadhu. Damee yookaan Aanaa duwwaa yoo dhiifte, hundaaf ni cufama. ''Yeroo hunda'' bara guutuu gosa yeroo kanaaf cufa.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.all_periods', 'Yeroo hunda' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.whole_year', 'Bara guutuu' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.all_kpis', 'KPI hunda' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.note', 'Yaada' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.note_ph', 'fkn. Gabaasni ji''aa xumurame' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.need_fy', 'Bara baajataa filadhu.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.exists', 'Cufaan kun duraanuu jira.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.gone', 'Cufaan kun hin jiru (duraan baname).' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.entry_locked', 'Galtee Daataa cufameera: {what}' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.unlocked', 'Baname: {what}' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.unlock_confirm', 'Banuu: {what}?' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.entry_list', 'Galtee Daataa cufame ({fy})' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.plan_list', 'Karoora Waggaa cufame ({fy})' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.plan_help', 'Karoora Waggaa Damee yookaan KPI tokko cufuuf fuula Karoora Waggaa irratti ''Karoora Damee cufi'' yookaan sarara KPI irratti ''Cufi'' tuqi.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.level', 'Sadarkaa' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.level_sector', 'Damee' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.level_kpi', 'KPI' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.locked_by', 'Kan cufe' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.locked_at', 'Yeroo cufame' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.none', 'Cufaan hin jiru.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'lock.log', 'Seenaa cufuu fi banuu' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
