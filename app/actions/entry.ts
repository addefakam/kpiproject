"use server";
import { forbidden, redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser, scope } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { withFlash, type Flash } from "@/lib/flash";
import { parseNum } from "@/lib/format";
import { allRows } from "@/lib/calc";
import { entrySelection } from "@/lib/entrysel";
import { selection } from "@/lib/period";
import { sectorsFor, locationsFor, qs } from "@/lib/view";
import { audit } from "@/lib/audit";
import { loadLocks, planLock, entryLock } from "@/lib/locks";
import { editable, planEditable, submitRows, upsertEntry, upsertPlan, type EntryVals } from "@/lib/workflow";

const sp = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "")]));

export async function saveEntryAction(fd: FormData) {
  const u = await requireUser("canEnter");
  const t = await getT();
  const { sel, locId, sectorId, load } = await entrySelection(sp(fd, ["fy", "pt", "pno", "location", "sector"]), u);
  const { fy, pt, pno } = sel;
  const back = "/galtee" + qs({ fy: fy?.id, pt: pt?.id, pno, location: locId, sector: sectorId });
  if (!fy || !pt || !locId) redirect(back);
  const msgs: Flash[] = [];
  let changed = 0;
  const pok = planEditable(u, fy);
  // Cufaa: bulchaan ni darba; fayyadamaa kan biraaf sararri cufame ni dhiifama (server irratti)
  const locks = u.role.canAdmin ? { plan: [], entry: [] } : await loadLocks(fy.id);
  let locked = 0;
  for (const r of allRows(await load())) {
    const k = r.kpiId;
    const pLocked = !!planLock(locks, { id: k, sectorId: r.sectorId });
    const eLocked = !!entryLock(locks, pt.id, pno, r.sectorId, r.locationId);
    if (fd.has(`p_${k}`) && pok && !pLocked) {
      try {
        if (await upsertPlan(u, fy.id, locId, k, parseNum(fd.get(`p_${k}`)))) changed++;
      } catch { msgs.push(["danger", t("entry.bad_number", { code: r.code, value: fd.get(`p_${k}`) })]); }
    }
    if (!fd.has(`a_${k}`)) continue;
    if (eLocked) { locked++; continue; }
    const vals: EntryVals = { planOverride: null, actual: null, male: null, female: null, comment: null };
    for (const [key, f] of [["planOverride", "o"], ["actual", "a"], ["male", "m"], ["female", "f"]] as const) {
      const raw = fd.get(`${f}_${k}`);
      try { vals[key] = parseNum(raw); } catch { msgs.push(["danger", t("entry.bad_number", { code: r.code, value: raw })]); vals[key] = r[key]; }
    }
    if (!r.genderSplit) vals.male = vals.female = null;
    vals.comment = String(fd.get(`c_${k}`) ?? "").trim() || null;
    if (!(await editable(u, r.entryId ? r.status : null, fy))) continue;
    const existing = r.entryId ? await prisma.entry.findUnique({ where: { id: r.entryId } }) : null;
    if (await upsertEntry(u, fy, pt, pno, locId, k, vals, existing)) changed++;
  }
  msgs.push(["success", t("entry.saved", { n: changed })]);
  if (locked) msgs.push(["warning", t("lock.entry_skipped", { n: locked })]);
  if (fd.get("action") === "submit") {
    const [done, skipped] = await submitRows(u, allRows(await load()), fy, pt, pno);
    msgs.push([done ? "success" : "warning", t("entry.submitted", { n: done })]);
    for (const r of skipped) msgs.push(["warning", t("entry.need_comment", { code: r.code, flags: r.flags.join(", ") })]);
  }
  redirect(withFlash(back, msgs));
}

export async function savePlansAction(fd: FormData) {
  const u = await requireUser("canEnter");
  const t = await getT();
  const sel = await selection(sp(fd, ["fy"]));
  const fy = sel.fy;
  const sectors = await sectorsFor(u, false);
  let sectorId = Number(fd.get("sector")) || null;
  if (!sectors.some((s) => s.id === sectorId)) sectorId = sectors[0]?.id ?? null;
  if (!fy || !sectorId || !planEditable(u, fy)) forbidden();
  const locs = await locationsFor(u, false);
  const [, , kw] = scope(u);
  const kpis = await prisma.kpi.findMany({ where: { sectorId, active: true, ...(kw ? { AND: [kw] } : {}) }, select: { id: true, code: true, sectorId: true } });
  const locks = u.role.canAdmin ? { plan: [], entry: [] } : await loadLocks(fy.id);
  // Karoorri aanaalee KPI sanaaf filataman (Hiika KPI → "Aanaalee gabaasan") qofaaf fudhatama; bulchaafis.
  const linked = new Set((await prisma.kpiLocation.findMany({ where: { kpi: { sectorId, active: true } }, select: { kpiId: true, locationId: true } })).map((r) => `${r.kpiId}:${r.locationId}`));
  const msgs: Flash[] = [];
  let changed = 0, skipped = 0, locked = 0;
  for (const k of kpis) {
    const isLocked = !!planLock(locks, k);
    for (const l of locs) {
      const key = `p_${k.id}_${l.id}`;
      if (!fd.has(key)) continue;
      if (!linked.has(`${k.id}:${l.id}`)) { if (String(fd.get(key)).trim()) skipped++; continue; }
      if (isLocked) { locked++; continue; }
      let v: number | null;
      try { v = parseNum(fd.get(key)); } catch { msgs.push(["danger", t("entry.bad_number", { code: k.code, value: fd.get(key) })]); continue; }
      if (await upsertPlan(u, fy.id, l.id, k.id, v)) changed++;
    }
  }
  msgs.push(["success", t("entry.saved", { n: changed })]);
  if (skipped) msgs.push(["warning", t("plan.not_applicable_skipped", { n: skipped })]);
  if (locked) msgs.push(["warning", t("lock.plan_skipped", { n: locked })]);
  redirect(withFlash("/karoora" + qs({ fy: fy.id, sector: sectorId }), msgs));
}

/** Mirkaneessa: bulchaa qofa. Bulchaan galtee haala kamiyyuu (ergame, deebi'e, wixinee, mirkanaa'e) itti gaafatamaa hundaaf bulcha. */
export async function approveAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const ids = fd.getAll("ids").map(Number).filter(Number.isInteger);
  const action = String(fd.get("action") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  const g = (k: string) => (fd.get(k) as string) || null;
  const back = "/mirkaneessa" + qs({ fy: g("fy"), pt: g("pt"), pno: g("pno"), sector: g("sector"), location: g("location"), owner: g("owner"), st: g("st") });
  if (action === "return" && !reason) redirect(withFlash(back, [["danger", t("appr.need_reason")]]));
  let n = 0, skipped = 0;
  for (const id of ids) {
    const e = await prisma.entry.findUnique({ where: { id }, include: { fy: { select: { locked: true } } } });
    if (!e || e.fy.locked) { skipped++; continue; }
    if (action === "approve") {
      if (e.status === "approved" || e.actual === null) { skipped++; continue; }
      await prisma.entry.update({ where: { id }, data: { status: "approved", approvedBy: u.id, approvedAt: new Date(), returnReason: null } });
      await audit("entry_approve", u.id, "entry", id, { from: e.status });
    } else if (action === "return") {
      if (e.status === "returned" || e.status === "draft") { skipped++; continue; }
      await prisma.entry.update({ where: { id }, data: { status: "returned", returnReason: reason } });
      await audit("entry_return", u.id, "entry", id, { from: e.status, reason });
    } else continue;
    n++;
  }
  const msgs: Flash[] = [["success", t(action === "approve" ? "appr.done_approve" : "appr.done_return", { n })]];
  if (skipped) msgs.push(["warning", t("appr.skipped", { n: skipped })]);
  redirect(withFlash(back, msgs));
}
