
-- CreateTable
CREATE TABLE "week_entry" (
    "id" SERIAL NOT NULL,
    "fyId" INTEGER NOT NULL,
    "periodTypeId" INTEGER NOT NULL,
    "periodNo" INTEGER NOT NULL,
    "week" INTEGER NOT NULL,
    "locationId" INTEGER NOT NULL,
    "kpiId" INTEGER NOT NULL,
    "actual" DOUBLE PRECISION,
    "male" DOUBLE PRECISION,
    "female" DOUBLE PRECISION,
    "updatedBy" INTEGER,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "week_entry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "week_entry_fyId_periodTypeId_periodNo_idx" ON "week_entry"("fyId", "periodTypeId", "periodNo");

-- CreateIndex
CREATE UNIQUE INDEX "week_entry_fyId_periodTypeId_periodNo_week_locationId_kpiId_key" ON "week_entry"("fyId", "periodTypeId", "periodNo", "week", "locationId", "kpiId");

-- AddForeignKey
ALTER TABLE "week_entry" ADD CONSTRAINT "week_entry_fyId_fkey" FOREIGN KEY ("fyId") REFERENCES "fiscal_year"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "week_entry" ADD CONSTRAINT "week_entry_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "week_entry" ADD CONSTRAINT "week_entry_kpiId_fkey" FOREIGN KEY ("kpiId") REFERENCES "kpi"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Jechoota fuulaa galtee torbanaa (kuusdeeta jechoota qabu qofaaf; Bulchiinsa > Jechoota fuulaa irraa ni jijjiiramu)
INSERT INTO "label" ("key", "text") SELECT 'act.week_hide', 'Torban dhokse' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'act.week_show', 'Torban agarsiise' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'act.week_update', 'Torban jijjiire' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.close_confirm', '{period} cufuu? Raawwiin ji''aa daataa torbanoota hanga ammaa galfamanii ta''ee hafa; fayyadamaan biraa hin jijjiiru. Galtee Daataan ji''a itti aanutti darba.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.close_month', 'Ji''a kana cufi' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.help', 'Galtee torbanaan: torban tokko tokkoof raawwii torban sanaa qofa galchi. KPI baay''inaa: Raawwii Hanga Ammaa = Hanga ji''a darbee + ida''ama torbanootaa. KPI % fi KPI Gadi: gatii torban dhumaa.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.hidden', '{week} dhokfameera.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.hidden_tag', 'dhokfame' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.legacy', 'Gatii ji''aa kallattiin galfame (torban malee): {v}' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.mode_last', 'Torban dhumaa' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.mode_sum', 'Ida''ama torbanootaa' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.month_closed', '{period} cufameera. Gabaasni daataa torbanoota hanga cufaatti galfaman fayyadama.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.month_only', 'Ji''a kana' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.month_open', '{period}: galtee torbanaan banaa dha. Raawwiin ji''aa (Gabaasa) torbanoota hanga ammaa galfaman irraa ofumaan herregama.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.n', 'Torban {n}' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.none_visible', 'Torbanni galfamu ammaaf hin banamne. Bulchaa gaafadhu.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.prev_td', 'Hanga ji''a darbee' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.reopen_confirm', '{period} irra deebi''ee banuu? Fayyadamaan torbanoota ji''a kanaa irra deebi''ee galchuu/jijjiiruu ni danda''a.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.reopen_month', 'Ji''a kana irra deebi''ii bani' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.saved', 'Torbanoota {n} olkaa''aman; Raawwii ji''aa {m} haaromfame.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.shown', '{week} ni mul''ata.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.to_date', 'Raawwii Hanga Ammaa' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'week.visibility', 'Torbanoota (bulchaa: tuqii agarsiisi/dhoksi):' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
