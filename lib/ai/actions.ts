// Gaaffii AI: ajaja qophaa'e (proposal) kuusuu fi erga fayyadamaan "Mirkaneessi" tuqee booda raawwachuu.
// Mirgi fi daangaan yeroo raawwii irra deebi'ee ni mirkanaa'a; gochi hundi ai_action fi audit keessatti galmaa'a.
import prisma from "@/lib/prisma";
import { can, kpiInScope, type CurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { editable, planEditable, upsertEntry, upsertPlan } from "@/lib/workflow";
import { locationsFor } from "@/lib/view";
import { entryLockedFor, planLockedFor } from "@/lib/locks";
import type { PT } from "@/lib/period";
import type { Proposal } from "./tools";

/** Ajajni daqiiqaa kana booda mirkaneessuu hin danda'amu */
const TTL_MIN = 30;

export type ActionCard = { id: number; kind: string; title: string; head: string[]; rows: string[][]; note?: string; status: string; result?: string };

export async function saveProposal(u: CurrentUser, p: Proposal): Promise<ActionCard> {
  const summary = JSON.stringify({ title: p.title, head: p.head, rows: p.rows, note: p.note });
  const a = await prisma.aiAction.create({ data: { userId: u.id, kind: p.kind, payload: JSON.stringify(p.payload), summary } });
  return { id: a.id, kind: p.kind, title: p.title, head: p.head, rows: p.rows, note: p.note, status: "proposed" };
}

type RaawwiiPayload = { fyId: number; ptId: number; pno: number; items: { kpiId: number; locationId: number; actual: number; male: number | null; female: number | null; comment: string | null }[] };
type KarooraPayload = { fyId: number; items: { kpiId: number; locationId: number; value: number }[] };
type ApprovalPayload = { action: "approve" | "return"; reason: string; ids: number[] };

export async function decideAction(u: CurrentUser, id: number, decision: "confirm" | "cancel"): Promise<{ status: string; result: string }> {
  const a = await prisma.aiAction.findUnique({ where: { id } });
  if (!a || a.userId !== u.id) return { status: "failed", result: "not_found" };
  if (a.status !== "proposed") return { status: a.status, result: a.result ?? "" };
  // gaaffii walfakkaatu lama (tuqii lama) akka hin raawwatamneef: proposed → running dura qabadhu
  const lock = await prisma.aiAction.updateMany({ where: { id, status: "proposed" }, data: { status: "running" } });
  if (!lock.count) return { status: "failed", result: "busy" };
  const finish = async (status: string, result: string) => {
    await prisma.aiAction.update({ where: { id }, data: { status, result, decidedAt: new Date() } });
    await audit("ai_" + status, u.id, "ai_action", id, { kind: a.kind, result });
    return { status, result };
  };
  if (decision === "cancel") return finish("cancelled", "");
  if (Date.now() - a.ts.getTime() > TTL_MIN * 60_000) return finish("expired", "");
  try {
    const payload = JSON.parse(a.payload);
    const n = a.kind === "raawwii" ? await runRaawwii(u, payload) : a.kind === "karoora" ? await runKaroora(u, payload) : a.kind === "approval" ? await runApproval(u, payload) : null;
    if (n === null) return finish("failed", "unknown_kind");
    return finish("done", JSON.stringify(n));
  } catch (e) {
    return finish("failed", e instanceof Error ? e.message.slice(0, 300) : "error");
  }
}

async function runRaawwii(u: CurrentUser, p: RaawwiiPayload) {
  if (!can(u, "canEnter")) throw new Error("no_permission");
  const fy = await prisma.fiscalYear.findUnique({ where: { id: p.fyId } });
  const pt = (await prisma.periodType.findUnique({ where: { id: p.ptId }, include: { names: { select: { number: true, name: true } } } })) as PT | null;
  if (!fy || !pt) throw new Error("period_missing");
  const locs = new Set((await locationsFor(u, false)).map((l) => l.id));
  let saved = 0, skipped = 0;
  for (const it of p.items) {
    const k = await prisma.kpi.findUnique({ where: { id: it.kpiId }, include: { sector: true, locations: { where: { locationId: it.locationId } } } });
    if (!k || !k.active || !k.locations.length || !locs.has(it.locationId) || !kpiInScope(u, k, it.locationId)) { skipped++; continue; }
    const ex = await prisma.entry.findUnique({ where: { fyId_periodTypeId_periodNo_locationId_kpiId: { fyId: fy.id, periodTypeId: pt.id, periodNo: p.pno, locationId: it.locationId, kpiId: k.id } } });
    if (!(await editable(u, ex?.status ?? null, fy))) { skipped++; continue; }
    if (await entryLockedFor(u, fy.id, pt.id, p.pno, it.locationId, k.id)) { skipped++; continue; }
    const vals = { planOverride: ex?.planOverride ?? null, actual: it.actual, male: k.genderSplit ? it.male : null, female: k.genderSplit ? it.female : null, comment: it.comment };
    if (await upsertEntry(u, fy, pt, p.pno, it.locationId, k.id, vals, ex)) saved++;
  }
  return { saved, skipped };
}

async function runKaroora(u: CurrentUser, p: KarooraPayload) {
  const fy = await prisma.fiscalYear.findUnique({ where: { id: p.fyId } });
  if (!fy || !planEditable(u, fy)) throw new Error("no_permission");
  const locs = new Set((await locationsFor(u, false)).map((l) => l.id));
  let saved = 0, skipped = 0;
  for (const it of p.items) {
    const k = await prisma.kpi.findUnique({ where: { id: it.kpiId }, include: { sector: true, locations: { where: { locationId: it.locationId } } } });
    if (!k || !k.active || !k.locations.length || !locs.has(it.locationId) || !kpiInScope(u, k, it.locationId)) { skipped++; continue; }
    if (await planLockedFor(u, fy.id, k.id)) { skipped++; continue; }
    if (await upsertPlan(u, fy.id, it.locationId, k.id, it.value)) saved++;
  }
  return { saved, skipped };
}

/** Akkuma approveAction (app/actions/entry.ts): bulchaa qofa */
async function runApproval(u: CurrentUser, p: ApprovalPayload) {
  if (!u.role.canAdmin) throw new Error("no_permission");
  if (p.action === "return" && !p.reason) throw new Error("reason_required");
  let saved = 0, skipped = 0;
  for (const id of p.ids) {
    const e = await prisma.entry.findUnique({ where: { id }, include: { fy: { select: { locked: true } } } });
    if (!e || e.fy.locked) { skipped++; continue; }
    if (p.action === "approve") {
      if (e.status === "approved" || e.actual === null) { skipped++; continue; }
      await prisma.entry.update({ where: { id }, data: { status: "approved", approvedBy: u.id, approvedAt: new Date(), returnReason: null } });
      await audit("entry_approve", u.id, "entry", id, { from: e.status, via: "ai" });
    } else {
      if (e.status === "returned" || e.status === "draft") { skipped++; continue; }
      await prisma.entry.update({ where: { id }, data: { status: "returned", returnReason: p.reason } });
      await audit("entry_return", u.id, "entry", id, { from: e.status, reason: p.reason, via: "ai" });
    }
    saved++;
  }
  return { saved, skipped };
}
