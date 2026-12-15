// Galtee ji'aa: fayyadamaan Raawwii HANGA AMMAA (jalqaba bara baajataa irraa walitti ida'ame) galcha.
// KPI baay'inaa irratti sirni Raawwii Ji'a Kanaa ofumaan herrega: Hanga Ammaa − Hanga ji'a darbee (ji'a 1ffaa: Hanga ji'a darbee = 0).
// entry.actual yeroo hunda HANGA AMMAA ta'ee kuufama (gabaasa, daashboordii, PPT, Excel jijjiirama malee hojjetu);
// Raawwiin Ji'a Kanaa yeroo hunda isa kana irraa herregama, kanaaf ji'a duraa sirreessuun gatii hin badu.
// KPI % / Gadi / giddugaleessaa (weekMode "last") gatii ji'a sanaa akkuma jirutti fudhatu.

/** Galtee ji'aa: Raawwii Ji'a Kanaa ni agarsiifamaa? (durtii: eeyyee; galteen torbanaa yoo banaa ta'e hin hojjetu) */
export const incEnabled = (s: Record<string, string>) => (s["monthly_increment"] ?? "1") !== "0" && (s["weekly_entry"] ?? "0") !== "1";

const r9 = (n: number) => Math.round(n * 1e9) / 1e9;

/** Raawwii Ji'a Kanaa = Hanga Ammaa − Hanga ji'a darbee (hin jiru = 0). Hanga Ammaa duwwaa yoo ta'e null (hin gabaafamne). */
export function monthOf(toDate: number | null, prevToDate: number | null) {
  return toDate === null ? null : r9(toDate - (prevToDate ?? 0));
}
