-- KPI haaraa: foormulaa fi kkf ofumaan guutamu; jecha gargaarsaa haaromsi (kan bulchaan jijjiire hin tuqamu).
UPDATE "label" SET "text" = 'Herregni % KPI hundaaf tokko dha (Raawwii hanga ÷ Karoora hanga). Foormulaan, maddi daataa fi yeroon gabaasaa KPI jiran irraa, itti gaafatamaan immoo damee filatame irraa ofumaan guutamu; galchuun hin barbaachisu.' WHERE "key" = 'hint.kpi_more_fields' AND "text" = 'Ibsa, foormulaa, madda daataa fi kkf booda koodii KPI tuquun gulaaluu dandeessa. Karoora waggaa gabatee armaan gadii keessatti galchi.';
-- KPI duraan foormulaa/yeroo gabaasaa malee uumaman: gatii KPI jiran keessatti baay'inaan fayyadame guuti.
UPDATE "kpi" SET "formula" = (SELECT "formula" FROM "kpi" WHERE "formula" IS NOT NULL AND "formula" <> '' GROUP BY "formula" ORDER BY COUNT(*) DESC LIMIT 1)
 WHERE ("formula" IS NULL OR "formula" = '');
UPDATE "kpi" SET "frequency" = (SELECT "frequency" FROM "kpi" WHERE "frequency" IS NOT NULL AND "frequency" <> '' GROUP BY "frequency" ORDER BY COUNT(*) DESC LIMIT 1)
 WHERE ("frequency" IS NULL OR "frequency" = '');
-- Itti gaafatamaa duwwaa: damee KPI sanaa (abbaa damee, yoo hin jiraanne maqaa damee).
UPDATE "kpi" k SET "owner" = COALESCE(NULLIF(s."owner", ''), s."name") FROM "sector" s
 WHERE s."id" = k."sectorId" AND (k."owner" IS NULL OR k."owner" = '');
INSERT INTO "label" ("key", "text") SELECT 'hint.sector_locked', 'Dameen KPI uumame booda hin jijjiiramu (koodiin KPI koodii damee irraa ijaarame). Damee biraaf KPI haaraa dabali.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
