// Galtee ji'aa "ji'a kana qofa": fayyadamaan raawwii ji'a sanaa qofa galcha; sirni Raawwii Hanga Ammaa
// (jalqaba bara baajataa irraa walitti ida'ame) ofumaan herrega: Hanga ji'a darbee + Ji'a kana.
// entry.actual yeroo hunda HANGA AMMAA ta'ee hafa (gabaasa, daashboordii, PPT, Excel jijjiirama malee hojjetu).
// KPI % / Gadi / giddugaleessaa (weekMode "last") gatii ji'a sanaa akkuma jirutti fudhatu.
import prisma from "./prisma";
import { audit } from "./audit";

export type Cum = { actual: number | null; male: number | null; female: number | null };

/** Galteen "ji'a kana qofa" ni hojjeta? (durtii: eeyyee; galteen torbanaa yoo banaa ta'e hin hojjetu) */
export const incEnabled = (s: Record<string, string>) => (s["monthly_increment"] ?? "1") !== "0" && (s["weekly_entry"] ?? "0") !== "1";

const r9 = (n: number) => Math.round(n * 1e9) / 1e9;

/** Hanga Ammaa = hanga ji'a darbee + ji'a kana. Ji'i kun duwwaa yoo ta'e null (hin gabaafamne). */
export function addMonth(prev: number | null, month: number | null) {
  return month === null ? null : r9((prev ?? 0) + month);
}

/**
 * Raawwiin ji'a pno jijjiirame: ji'oota itti aanan (Raawwii qaban) garaagarummaa sanaan sochoosi, akka raawwiin
 * ji'a isaanii qofa (Hanga Ammaa − hanga ji'a darbee) hin jijjiiramneef. Ji'oonni cufaman illee ni sochou: ida'amni waggaa sirrii ta'a.
 * oldV/newV: Hanga Ammaa ji'a pno (null = hin gabaafamne → hanga ji'a darbee `prev` fayyada).
 */
export async function shiftLater(userId: number | null, fyId: number, ptId: number, pno: number, kpiId: number, locationId: number,
  prev: Cum, oldV: Cum, newV: Cum) {
  const d = (f: keyof Cum) => {
    const o = oldV[f] ?? prev[f], n = newV[f] ?? prev[f];
    return r9((n ?? 0) - (o ?? 0));
  };
  const delta = { actual: d("actual"), male: d("male"), female: d("female") };
  if (!delta.actual && !delta.male && !delta.female) return 0;
  const later = await prisma.entry.findMany({ where: { fyId, periodTypeId: ptId, kpiId, locationId, periodNo: { gt: pno }, actual: { not: null } }, orderBy: { periodNo: "asc" } });
  for (const e of later) {
    const nv = {
      actual: e.actual === null ? null : r9(e.actual + delta.actual),
      male: e.male === null ? null : r9(e.male + delta.male),
      female: e.female === null ? null : r9(e.female + delta.female),
    };
    await prisma.entry.update({ where: { id: e.id }, data: { ...nv, updatedBy: userId, updatedAt: new Date(), version: { increment: 1 } } });
    await audit("entry_update", userId, "entry", e.id, { period: e.periodNo, old: { actual: e.actual, male: e.male, female: e.female }, new: nv, roll_from: pno });
  }
  return later.length;
}
