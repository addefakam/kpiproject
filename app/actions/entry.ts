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
  for (const r of allRows(await load())) {
    const k = r.kpiId;
    if (fd.has(`p_${k}`) && pok) {
      try {
        if (await upsertPlan(u, fy.id, locId, k, parseNum(fd.get(`p_${k}`)))) changed++;
      } catch { msgs.push(["danger", t("entry.bad_number", { code: r.code, value: fd.get(`p_${k}`) })]); }
    }
    if (!fd.has(`a_${k}`)) continue;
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
  if (fd.get("action") === "submit") {
    const [done, skipped] = await submitRows(u, allRows(await load()), fy);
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
  const kpis = await prisma.kpi.findMany({ where: { sectorId, active: true }, select: { id: true, code: true } });
  const linked = new Set((await prisma.kpiLocation.findMany({ where: { kpi: { sectorId, active: true } }, select: { kpiId: true, locationId: true } })).map((r) => `${r.kpiId}:${r.locationId}`));
  const admin = !!u.role.canAdmin;
  // Bulchaan kartoora guutuu (KPI × Aanaa hunda) gula; mit-bulchaa kpiLocation walitti hidhame qofa.
  const msgs: Flash[] = [];
  let changed = 0;
  let linksMade = 0;
  for (const k of kpis) {
    for (const l of locs) {
      const key = `p_${k.id}_${l.id}`;
      if (!fd.has(key)) continue;
      const combo = `${k.id}:${l.id}`;
      if (!admin && !linked.has(combo)) continue;
      let v: number | null;
      try { v = parseNum(fd.get(key)); } catch { msgs.push(["danger", t("entry.bad_number", { code: k.code, value: fd.get(key) })]); continue; }
      // Bulchaan gatii galchuun KPI san aanaa sanaatti hidhata (records guutuu).
      if (admin && v !== null && !linked.has(combo)) {
        try { await prisma.kpiLocation.create({ data: { kpiId: k.id, locationId: l.id } }); linked.add(combo); linksMade++; } catch { /* waldaa: duraan jira */ }
      }
      if (await upsertPlan(u, fy.id, l.id, k.id, v)) changed++;
    }
  }
  msgs.push(["success", t("entry.saved", { n: changed })]);
  if (admin && linksMade) msgs.push(["info", t("plan.links_made", { n: linksMade })]);
  redirect(withFlash("/karoora" + qs({ fy: fy.id, sector: sectorId }), msgs));
}

export async function approveAction(fd: FormData) {
  const u = await requireUser("canApprove");
  const t = await getT();
  const [sc, sl] = scope(u);
  const ids = fd.getAll("ids").map(Number).filter(Number.isInteger);
  const action = String(fd.get("action") ?? "");
  const reason = String(fd.get("reason") ?? "").trim();
  const back = "/mirkaneessa" + qs({ fy: fd.get("fy") as string, pt: fd.get("pt") as string, pno: fd.get("pno") as string, sector: fd.get("sector") as string, location: fd.get("location") as string });
  if (action === "return" && !reason) redirect(withFlash(back, [["danger", t("appr.need_reason")]]));
  let n = 0;
  for (const id of ids) {
    const e = await prisma.entry.findUnique({ where: { id }, include: { kpi: { select: { sectorId: true } }, fy: { select: { locked: true } } } });
    if (!e || e.status !== "submitted" || e.fy.locked) continue;
    if ((sc && e.kpi.sectorId !== sc) || (sl && e.locationId !== sl)) continue;
    if (action === "approve") {
      await prisma.entry.update({ where: { id }, data: { status: "approved", approvedBy: u.id, approvedAt: new Date(), returnReason: null } });
      await audit("entry_approve", u.id, "entry", id);
    } else {
      await prisma.entry.update({ where: { id }, data: { status: "returned", returnReason: reason } });
      await audit("entry_return", u.id, "entry", id, reason);
    }
    n++;
  }
  redirect(withFlash(back, [["success", t(action === "approve" ? "appr.done_approve" : "appr.done_return", { n })]]));
}
