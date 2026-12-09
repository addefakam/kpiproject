-- Raawwii ji'aa torbanoota irraa herregame (true) vs gatii ji'aa kallattiin galfame (false; hanga cufaa ji'aatti hin jijjiiramu)
ALTER TABLE "entry" ADD COLUMN "weekly" BOOLEAN NOT NULL DEFAULT false;
-- Galtee torbanaa duraan galfame: gatiin ji'aa isaa torbanoota irraa dha
UPDATE "entry" e SET "weekly" = true WHERE EXISTS (
  SELECT 1 FROM "week_entry" w WHERE w."fyId" = e."fyId" AND w."periodTypeId" = e."periodTypeId" AND w."periodNo" = e."periodNo"
    AND w."locationId" = e."locationId" AND w."kpiId" = e."kpiId");

-- Jechoota fuulaa
UPDATE "label" SET "text" = 'Gatii ji''aa duraanii (Gabaasa irratti hanga cufaatti): {v}' WHERE "key" = 'week.legacy' AND "text" = 'Gatii ji''aa kallattiin galfame (torban malee): {v}';
UPDATE "label" SET "text" = '{period} cufuu? Raawwiin ji''aa daataa torbanoota hanga ammaa galfamanii ta''a (gatiin ji''aa duraanii torbanoota qabu bakka bu''a); fayyadamaan biraa hin jijjiiru. Galtee Daataan ji''a itti aanutti darba.' WHERE "key" = 'week.close_confirm' AND "text" = '{period} cufuu? Raawwiin ji''aa daataa torbanoota hanga ammaa galfamanii ta''ee hafa; fayyadamaan biraa hin jijjiiru. Galtee Daataan ji''a itti aanutti darba.';
INSERT INTO "label" ("key", "text") SELECT 'week.legacy_hint', 'Gatiin ji''aa duraanii hin jijjiiramu. Torbanoonni cinaatti kuufamu; bulchaan ji''a yoo cufe Raawwiin ji''aa torbanoota irraa herregamee bakka bu''a.' WHERE EXISTS (SELECT 1 FROM "label") ON CONFLICT ("key") DO NOTHING;
