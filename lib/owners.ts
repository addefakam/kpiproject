// Itti gaafatamtoota (kpi.owner / sector.owner) fi fayyadamtoota isaaniif uumaman.
import prisma from "./prisma";
import { setting } from "./settings";

export type Owner = { name: string; sectors: string[]; kpiCount: number; users: { id: number; username: string; active: boolean }[] };

/** Itti gaafatamtoota hunda: KPI irratti (yoo duwwaa ta'e abbaa damee) galmeeffaman */
export async function listOwners(): Promise<Owner[]> {
  const [kpis, sectors, users] = await Promise.all([
    prisma.kpi.findMany({ where: { active: true }, select: { owner: true, sector: { select: { name: true, owner: true, sort: true } } } }),
    prisma.sector.findMany({ where: { active: true }, select: { name: true, owner: true, sort: true } }),
    prisma.user.findMany({ where: { owner: { not: null } }, select: { id: true, username: true, active: true, owner: true }, orderBy: { username: "asc" } }),
  ]);
  const m = new Map<string, { name: string; sectors: Map<string, number>; kpiCount: number }>();
  const get = (n: string) => { let o = m.get(n); if (!o) { o = { name: n, sectors: new Map(), kpiCount: 0 }; m.set(n, o); } return o; };
  for (const s of sectors) if (s.owner?.trim()) get(s.owner).sectors.set(s.name, s.sort);
  for (const k of kpis) {
    const n = k.owner?.trim() ? k.owner : k.sector.owner;
    if (!n?.trim()) continue;
    const o = get(n);
    o.kpiCount++;
    o.sectors.set(k.sector.name, k.sector.sort);
  }
  for (const u of users) if (u.owner && !m.has(u.owner)) get(u.owner);
  return [...m.values()].map((o) => ({
    name: o.name, kpiCount: o.kpiCount,
    sectors: [...o.sectors.entries()].sort((a, b) => a[1] - b[1]).map(([n]) => n),
    users: users.filter((u) => u.owner === o.name).map(({ owner: _o, ...u }) => u),
  })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Maqaa seenii itti gaafatamaa irraa: "W/ra Lafaa" → "wra.lafaa" (addaa) */
export async function ownerUsername(owner: string, taken?: Set<string>): Promise<string> {
  const base = owner.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "").slice(0, 40).replace(/\.+$/, "") || "user";
  const used = taken ?? new Set((await prisma.user.findMany({ select: { username: true } })).map((u) => u.username.toLowerCase()));
  for (let i = 1; ; i++) { const c = i === 1 ? base : `${base}${i}`; if (!used.has(c)) return c; }
}

/** Gahee durtii itti gaafatamaaf (qindaa'ina 'owner_role'; yoo hin jiraanne gahee galtee + mirkaneessaa, bulchaa/ilaalaa hin taane) */
export async function ownerRoleId(): Promise<number | null> {
  const name = (await setting("owner_role", "")).trim();
  if (name) { const r = await prisma.role.findUnique({ where: { name } }); if (r) return r.id; }
  const r = await prisma.role.findFirst({ where: { canAdmin: false, canViewAll: false, canEnter: true }, orderBy: [{ canApprove: "desc" }, { sort: "asc" }] });
  return r?.id ?? null;
}
