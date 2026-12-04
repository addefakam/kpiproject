-- KPI haaraa: foormulaa fi kkf ofumaan guutamu; jecha gargaarsaa haaromsi (kan bulchaan jijjiire hin tuqamu).
UPDATE "label" SET "text" = 'Herregni % KPI hundaaf tokko dha (Raawwii hanga ÷ Karoora hanga). Foormulaan, maddi daataa, yeroon gabaasaa fi abbaan qabeenyaa KPI jiran irraa ofumaan guutamu; galchuun hin barbaachisu.' WHERE "key" = 'hint.kpi_more_fields' AND "text" = 'Ibsa, foormulaa, madda daataa fi kkf booda koodii KPI tuquun gulaaluu dandeessa. Karoora waggaa gabatee armaan gadii keessatti galchi.';
-- KPI duraan foormulaa/yeroo gabaasaa malee uumaman: gatii KPI jiran keessatti baay'inaan fayyadame guuti.
UPDATE "kpi" SET "formula" = (SELECT "formula" FROM "kpi" WHERE "formula" IS NOT NULL AND "formula" <> '' GROUP BY "formula" ORDER BY COUNT(*) DESC LIMIT 1)
 WHERE ("formula" IS NULL OR "formula" = '');
UPDATE "kpi" SET "frequency" = (SELECT "frequency" FROM "kpi" WHERE "frequency" IS NOT NULL AND "frequency" <> '' GROUP BY "frequency" ORDER BY COUNT(*) DESC LIMIT 1)
 WHERE ("frequency" IS NULL OR "frequency" = '');
