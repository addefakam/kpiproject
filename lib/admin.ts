import prisma from "./prisma";
import { parseNum } from "./format";
import { TABLES, type FType } from "./adminmeta";

export const delegate = (model: string) => (prisma as any)[model];

/** Filannoo ref: [id, maqaa] */
export async function refOptions(table: string): Promise<[number, string][]> {
  const meta = TABLES[table] ?? (table === "sector" ? { model: "sector", fields: [["name", "text"]], order: [{ sort: "asc" }] } : null);
  if (!meta) return [];
  const name = meta.fields.some(([f]) => f === "name") ? "name" : meta.fields[0][0];
  const rows = await delegate(meta.model).findMany({ orderBy: meta.order, select: { id: true, [name]: true } });
  return rows.map((r: any) => [r.id, String(r[name])]);
}

export function coerce(ft: FType, raw: FormDataEntryValue | null, present: boolean): unknown {
  if (ft === "bool") return present;
  if (raw === null) return null;
  const s = String(raw).trim();
  if (s === "") return null;
  if (ft === "int" || ft.startsWith("ref:")) { const n = Math.trunc(Number(s)); if (!Number.isFinite(n)) throw new Error("bad"); return n; }
  if (ft === "float") return parseNum(s);
  if (ft === "pct") { const v = parseNum(s.replace(/%$/, "")); return v !== null && (v > 1 || s.endsWith("%")) ? v / 100 : v; }
  return s;
}

/** Dogoggora Prisma: P2002 = walfakkaataa, P2003/P2014 = itti fayyadamaa jira */
export const prismaCode = (e: unknown) => (e && typeof e === "object" && "code" in e ? String((e as any).code) : "");
