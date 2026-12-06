-- Damee "Qusannoo fi Liqii" haqi; KPI isaa hunda (karoora, galtee, aanaalee wajjin) gara
-- "Interpraayizii fi Industirii" tti dabarsi. Daataan tokkollee hin badu: karoorri fi galteen KPI irratti
-- hidhamanii jiru (sector irratti miti), kanaaf KPI qofa sochoosuun gahaa dha.
-- Koodiin KPI (FY01…) hin jijjiiramu (Excel galchii fi seenaan koodii fayyadamu).
-- Yoo Dameen lamaan keessaa tokko hin jiraanne (fkn. maqaan jijjiirame), homaa hin godhu.
DO $$
DECLARE
  src INT;
  dst INT;
  base INT;
BEGIN
  SELECT id INTO src FROM "sector" WHERE "name" = 'Qusannoo fi Liqii';
  SELECT id INTO dst FROM "sector" WHERE "name" = 'Interpraayizii fi Industirii';
  IF src IS NULL OR dst IS NULL OR src = dst THEN
    RAISE NOTICE 'merge_qusannoo: sector not found, skipped';
    RETURN;
  END IF;

  -- KPI: tartiiba isaanii eegaa KPI Interpraayizii booda kaa'i
  SELECT COALESCE(MAX("sort"), 0) INTO base FROM "kpi" WHERE "sectorId" = dst;
  UPDATE "kpi" k SET "sectorId" = dst, "sort" = base + r.rn
  FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY "sort", id) AS rn FROM "kpi" WHERE "sectorId" = src) r
  WHERE k.id = r.id;

  -- Fayyadamtoota Damee kanaaf daangeffaman
  UPDATE "app_user" SET "sectorId" = dst WHERE "sectorId" = src;

  -- Maqaa fi koodii durii akka maqaa biraa (alias) galmeessi: Excel irra deebi'ee galchuun Damee hin uumu
  UPDATE "sector" d SET "aliases" = NULLIF(CONCAT_WS(';', NULLIF(d."aliases", ''), s."name", s."code", NULLIF(s."aliases", '')), '')
  FROM "sector" s WHERE d.id = dst AND s.id = src;

  DELETE FROM "sector" WHERE id = src;

  -- Tartiiba Dameewwanii 1..n tti sirreessi
  UPDATE "sector" x SET "sort" = r.rn
  FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY "sort", "name") AS rn FROM "sector") r
  WHERE x.id = r.id;
END $$;
