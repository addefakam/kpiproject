-- Koodii damee/KPI ofumaan fi 'Agarsiistuu': jechoota fuulaa kuusdeeta keessa jiran haaromsi.
-- Kan bulchaan jijjiire hin tuqamu (jechi durii yoo jiraate qofa haaromfama).
UPDATE "label" SET "text" = 'KPI haaraan {code} – {name} uumameera. Karoora waggaa aanaalee galchi.' WHERE "key" = 'kpi.created' AND "text" = 'KPI haaraan uumameera.';
UPDATE "label" SET "text" = 'Dameen haaraan {code} – {name} uumameera. Amma KPI damee kanaa dabali.' WHERE "key" = 'plan.sector_created' AND "text" = 'Dameen haaraan uumameera.';
UPDATE "label" SET "text" = 'Slideshow keessatti sarara (bar/column) ykn agarsiistuu KPI yookaan maqaa aanaa tokko tuquun fuula bal''inaa isaatti si geessa. Gubbaa mirgaa irratti ''←'' tuquun deebi''i.' WHERE "key" = 'ppt.howto_click' AND "text" = 'Slideshow keessatti sarara (bar/column) ykn maqaa KPI/aanaa tokko tuquun fuula bal''inaa isaatti si geessa. Gubbaa mirgaa irratti ''←'' tuquun deebi''i.';
INSERT INTO "label" ("key", "text") SELECT 'code.auto', 'Ofumaan uumama' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'code.auto_kpi', 'Duwwaa dhiisi: koodii damee + lakkoofsa itti aanu ofumaan uumama' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'f.kpi_name', 'Agarsiistuu' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'f.sector_name', 'Maqaa damee' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'hint.kpi_code_auto', 'Ofumaan: koodii damee ({prefix}) + lakkoofsa itti aanu.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'hint.kpi_more_fields', 'Ibsa, foormulaa, madda daataa fi kkf booda koodii KPI tuquun gulaaluu dandeessa. Karoora waggaa gabatee armaan gadii keessatti galchi.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'hint.kpi_name', 'Agarsiistuu (KPI) raawwii safaramu, fkn. "Interpraayizii gurmaa''an".' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'hint.sector_code_auto', 'Koodiin damee qubee 2 maqaa damee irraa ofumaan uumama (fkn. Galii → GL). Koodiin KPI damee kanaa koodii kana fayyadamu (GL01, GL02 …).' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kpi.all_locations', 'Hunda filadhu' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'kpi.exists', 'Agarsiistuun "{name}" damee kana keessatti duraan jira.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
INSERT INTO "label" ("key", "text") SELECT 'plan.sector_exists', 'Dameen "{name}" duraan jira.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
