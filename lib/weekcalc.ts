// Galtee torbanaa: herrega Raawwii ji'aa torbanoota irraa (server fi browser lamaanuu fayyadamu; import hin qabu).
//
// Raawwiin ji'aa (entry.actual) yeroo hunda HANGA AMMAA (jalqaba bara baajataa irraa walitti ida'ame) dha.
//  - "sum"  (KPI baay'ina/hanga): Raawwii Hanga Ammaa = Raawwii hanga ji'a darbee + ida'ama torbanoota ji'a kanaa
//  - "last" (KPI %, KPI Gadi, KPI giddugaleessaan walitti qabamu): gatii torban dhumaa galfame
// Torbanni galfame tokkollee yoo hin jiraanne, gatiin ji'aa hin jijjiiramu (daataa ji'aa duraanii akkuma jirutti).

export type WeekMode = "sum" | "last";
export type WV = { actual: number | null; male: number | null; female: number | null };
export type WeekVal = WV & { week: number };

const PCT = /%|dhibbeentaa|parsantii|pirsantii|percent/i;

/** KPI kana torbanoota irraa akkamitti ji'aaf walitti qabna */
export function weekMode(k: { unit: string | null; higherIsBetter: boolean; aggKind: string }): WeekMode {
  if (!k.higherIsBetter) return "last";
  if (k.unit && PCT.test(k.unit)) return "last";
  if (k.aggKind === "avg") return "last";
  return "sum";
}

const round = (n: number) => Math.round(n * 1e9) / 1e9;

/** Gatii ji'aa (hanga ammaa) torbanoota irraa. prev = Raawwii hanga ji'a darbee (sum qofaaf). null = torbanni hin jiru. */
export function monthFromWeeks(mode: WeekMode, weeks: WeekVal[], prev: WV | null, split: boolean): WV | null {
  const ws = weeks.filter((w) => w.actual !== null || w.male !== null || w.female !== null).sort((a, b) => a.week - b.week);
  if (!ws.length) return null;
  if (mode === "last") {
    const l = ws[ws.length - 1];
    return { actual: l.actual, male: split ? l.male : null, female: split ? l.female : null };
  }
  const sum = (f: keyof WV) => {
    const v = ws.map((w) => w[f]).filter((x): x is number => x !== null);
    return v.length ? round((prev?.[f] ?? 0) + v.reduce((a, b) => a + b, 0)) : null;
  };
  return { actual: sum("actual"), male: split ? sum("male") : null, female: split ? sum("female") : null };
}

/** Ji'a kana qofa (torbanoota ida'ama / torban dhumaa) agarsiisuuf */
export function monthOnly(mode: WeekMode, weeks: WeekVal[]): number | null {
  const v = weeks.filter((w) => w.actual !== null).sort((a, b) => a.week - b.week);
  if (!v.length) return null;
  return mode === "last" ? v[v.length - 1].actual : round(v.reduce((a, b) => a + (b.actual ?? 0), 0));
}
