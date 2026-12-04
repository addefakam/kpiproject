// Koodii Damee fi Koodii KPI ofumaan uumuu.
// - Koodii damee: qubee guddaa 2 (fkn. HG, FY, KN) maqaa damee irraa; walfakkaatu yoo jiraate kan biraa yaala.
// - Koodii KPI: koodii damee + lakkoofsa tartiibaa (fkn. HG08), lakkoofsa guddaa damee sanaa irratti 1 ida'uun.
import prisma from "./prisma";

/** Jechoota xixiqqoo qubee jalqabaa keessatti hin lakkaa'amne */
const STOP = new Set(["FI", "KAN", "KA", "IRRA", "KEESSA", "AND", "OF", "THE", "YKN", "YOOKAAN"]);

const letters = (s: string) => s.toUpperCase().normalize("NFD").replace(/[^A-Z\s]/g, " ");

/** Koodii damee filatamoo maqaa irraa (tartiibaan): qubee jalqabaa jechootaa, achii qubee maqaa keessaa, achii lakkoofsa. */
export function sectorCodeCandidates(name: string): string[] {
  const words = letters(name).split(/\s+/).filter(Boolean);
  const main = words.filter((w) => !STOP.has(w));
  const ws = main.length ? main : words;
  const flat = ws.join("");
  const out: string[] = [];
  const push = (c: string) => { if (c.length === 2 && !out.includes(c)) out.push(c); };
  if (ws.length >= 2) push(ws[0][0] + ws[1][0]);
  if (flat.length) {
    // qubee jalqabaa + dubbifamaa (consonant) itti aanu, achii qubee kamiyyuu
    for (const ch of flat.slice(1)) if (!"AEIOU".includes(ch)) push(flat[0] + ch);
    for (const ch of flat.slice(1)) push(flat[0] + ch);
    for (let i = 1; i < ws.length; i++) for (const ch of ws[i]) push(ws[i][0] + ch);
  }
  const first = flat[0] ?? "D";
  for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") push(first + ch);
  return out;
}

/** Koodii damee haaraa addaa ta'e. Hunduu yoo qabaman, qubee 2 + lakkoofsa (fkn. HG2). */
export async function nextSectorCode(name: string): Promise<string> {
  const taken = new Set((await prisma.sector.findMany({ select: { code: true } })).map((s) => s.code.toUpperCase()));
  // prefix KPI jiran (damee haqame irraa hafan) illee hin fayyadamin: koodii KPI walitti hin makamne
  for (const k of await prisma.kpi.findMany({ select: { code: true } })) {
    const p = k.code.toUpperCase().match(/^([A-Z]+)\d+$/)?.[1];
    if (p) taken.add(p);
  }
  const cands = sectorCodeCandidates(name);
  for (const c of cands) if (!taken.has(c)) return c;
  for (let n = 2; ; n++) for (const c of cands) if (!taken.has(c + n)) return c + n;
}

/** Prefix KPI damee tokkoo: koodii damee (qubee/lakkoofsa qofa, qubee guddaa). */
export const kpiPrefix = (sectorCode: string) => sectorCode.toUpperCase().replace(/[^A-Z0-9]/g, "") || "K";

/** Koodii KPI itti aanu damee tokkoof (fkn. HG07 → HG08). Lakkoofsi yoo xiqqaate dijiitii 2. */
export async function nextKpiCode(sectorId: number): Promise<string | null> {
  const sec = await prisma.sector.findUnique({ where: { id: sectorId }, select: { code: true } });
  if (!sec) return null;
  const prefix = kpiPrefix(sec.code);
  const rx = new RegExp(`^${prefix}(\\d+)$`);
  const codes = (await prisma.kpi.findMany({ where: { code: { startsWith: prefix } }, select: { code: true } })).map((k) => k.code.toUpperCase());
  const taken = new Set(codes);
  let max = 0, width = 2;
  for (const c of codes) {
    const m = c.match(rx);
    if (m) { max = Math.max(max, Number(m[1])); width = Math.max(width, m[1].length); }
  }
  for (let n = max + 1; ; n++) {
    const c = prefix + String(n).padStart(width, "0");
    if (!taken.has(c)) return c;
  }
}
