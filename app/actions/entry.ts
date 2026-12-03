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
  const locIds = new Set((await locationsFor(u, false)).map((l) => l.id));
  const applic = await prisma.kpiLocation.findMany({ where: { kpi: { sectorId, active: true } }, include: { kpi: { select: { code: true } } } });
  const msgs: Flash[] = [];
  let changed = 0;
  for (const a of applic) {
    const key = `p_${a.kpiId}_${a.locationId}`;
    if (!fd.has(key) || !locIds.has(a.locationId)) continue;
    let v: number | null;
    try { v = parseNum(fd.get(key)); } catch { msgs.push(["danger", t("entry.bad_number", { code: a.kpi.code, value: fd.get(key) })]); continue; }
    if (await upsertPlan(u, fy.id, a.locationId, a.kpiId, v)) changed++;
  }
  msgs.push(["success", t("entry.saved", { n: changed })]);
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
