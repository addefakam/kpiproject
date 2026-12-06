"use server";
// Tartiiba Dameewwanii (Raawwii Dameedhaan): bulchaa qofa. Tartiibni kun bakka Dameewwan hundi itti tarreeffaman
// (Daashboordii, Gabaasa, filannoo, Excel/PPT) irratti hojjeta, sababni isaas hundi sector.sort fayyadamu.
import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { requireUser, can } from "@/lib/auth";
import { audit } from "@/lib/audit";

/** fd: id (Damee), dir ("up" | "down"), ids (tartiiba gabatee keessatti mul'atu, comma'n addaan baafame). */
export async function moveSectorAction(fd: FormData) {
  const u = await requireUser();
  if (!can(u, "canAdmin")) throw new Error("forbidden");
  const id = Number(fd.get("id"));
  const dir = String(fd.get("dir"));
  const visible = String(fd.get("ids") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const i = visible.indexOf(id);
  const j = dir === "up" ? i - 1 : dir === "down" ? i + 1 : -1;
  if (i < 0 || j < 0 || j >= visible.length) return;
  const other = visible[j];

  await prisma.$transaction(async (tx) => {
    // Dameewwan hunda 1..n tti sirreessi (sort walfakkaatu yoo jiraate), achiis lamaan walitti jijjiiri
    const all = await tx.sector.findMany({ orderBy: [{ sort: "asc" }, { name: "asc" }], select: { id: true, sort: true } });
    const pos = new Map(all.map((s, k) => [s.id, k + 1]));
    if (!pos.has(id) || !pos.has(other)) return;
    const a = pos.get(id)!, b = pos.get(other)!;
    pos.set(id, b); pos.set(other, a);
    for (const s of all) {
      const want = pos.get(s.id)!;
      if (s.sort !== want) await tx.sector.update({ where: { id: s.id }, data: { sort: want } });
    }
  });
  await audit("reorder", u.id, "sector", id, { dir, swappedWith: other });
  revalidatePath("/", "layout");
}
