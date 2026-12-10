// Ikoona Damee: maqaa Damee irraa (Afaan Oromoo / English) ikoona hiika isaatiin walsimu filata.
// Ikoonni PNG adii (lib/dameeIcons.data.ts) ta'ee PowerPoint keessa ni galfama; export yeroo hojjetamu interneetii hin barbaachisu.
// Damee haaraa yookaan hin beekamneef ikoona waliigalaa (generic) fayyadama.
import { DAMEE_ICON_PNG } from "./dameeIcons.data";

export type DameeIconKey = keyof typeof DAMEE_ICON_PNG;

// Tartiibni barbaachisaa dha: inni duraa kan walsime fudhatama (fkn. "Inshuraansii Fayyaa" -> health, "Daldalaa fi Investimantii" -> trade).
const RULES: [DameeIconKey, string[]][] = [
  ["health", ["fayya", "health", "hospit", "hakiim", "inshuraans", "insurance"]],
  ["education", ["barnoot", "barumsa", "mana barumsaa", "education", "school", "university"]],
  ["agriculture", ["qonna", "qonnaan", "horii", "beelada", "agri", "farm", "livestock", "bosona", "forest"]],
  ["savings", ["qusannoo", "liqii", "saving", "credit", "baankii", "bank", "maallaqa", "faayinaans", "finance"]],
  ["revenue", ["galii", "gibira", "taaksii", "revenue", "tax"]],
  ["trade", ["daldal", "invest", "trade", "commerce", "gabaa", "market"]],
  ["industry", ["interpraayiz", "industir", "industry", "enterprise", "warshaa", "factory", "manufactur"]],
  ["construction", ["konistiraakshin", "ijaarsa", "ijaar", "construction", "building", "manneen"]],
  ["land", ["lafa", "land", "kaadaastar", "cadastr", "magaalaa", "urban"]],
  ["safetynet", ["buusaa", "gonofaa", "nageenya nyaata", "safety", "food security", "deeggarsa", "social protection"]],
  ["water", ["bishaan", "water", "jallisii", "irrigation", "sanitation"]],
  ["roads", ["daandii", "road", "highway"]],
  ["transport", ["geejjib", "transport", "konkolaataa"]],
  ["energy", ["ibsaa", "energy", "electric", "power"]],
  ["social", ["dubartoota", "dargaggoo", "hojii fi dhimma", "hawaasummaa", "women", "youth", "labor", "social"]],
  ["admin", ["qopheess", "bulchiinsa", "administration", "cabinet", "office", "mootummaa", "nageenya"]],
];

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/['’`]/g, "");

/** Maqaa Damee irraa furtuu ikoonaa; hin walsimne yoo ta'e "generic". */
export function dameeIconKey(name: string | null | undefined): DameeIconKey {
  const n = norm(name ?? "");
  if (!n) return "generic";
  for (const [key, words] of RULES) if (words.some((w) => n.includes(w))) return key;
  return "generic";
}

/** pptxgenjs addImage({ data }) qophaa'e: "image/png;base64,..." */
export function dameeIconData(name: string | null | undefined): string {
  return "image/png;base64," + DAMEE_ICON_PNG[dameeIconKey(name)];
}
