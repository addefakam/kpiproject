// Galchii Excel: mirkaneessa (C1, C2, C7 fi kkf), walitti bu'iinsa version, fi galchuu.
import prisma from "./prisma";
import { scope, kpiInScope, type CurrentUser } from "./auth";
import type { TFn } from "./i18n";
import { activeRules, allRows, compute, rowFlags, type Row } from "./calc";
import { settingNum } from "./settings";
import { numOrError, type ImportRec } from "./excel";
import { editable, planEditable, requiredCommentCodes, submitRows, upsertEntry, upsertPlan } from "./workflow";
import { audit } from "./audit";
import { lockCache, entryLock, planLock } from "./locks";
import type { Flash } from "./flash";
import type { PT } from "./period";

export type Conflict = { serverActual: number | null; serverAt: string | null; serverBy: string };
export type OkRec = {
  conflict: Conflict | null; line: string; fyId: number; ptId: number; pno: number; locId: number; kpiId: number;
  code: string; location: string; fy: string; pt: string; comment: string | null;
  annualPlan: number | null; planOverride: number | null; actual: number | null; male: number | null; female: number | null;
  /** Mirkaneessa C3–C6 (akeekkachiisa; sararri ni gala, garuu Yaada barbaachisuu danda'a) */
  flags: string[]; needComment: boolean;
};
export type ErrRec = { line: string; code: unknown; location: unknown; problems: string[] };

const NUMS = [["annual_plan", "annualPlan"], ["plan_override", "planOverride"], ["actual", "actual"], ["male", "male"], ["female", "female"]] as const;

export async function validateImport(u: CurrentUser, recs: ImportRec[], t: TFn): Promise<[OkRec[], ErrRec[]]> {
  const fys = new Map((await prisma.fiscalYear.findMany()).map((f) => [f.label.trim(), f]));
  const pts = new Map((await prisma.periodType.findMany()).map((p) => [p.name.trim().toLowerCase(), p]));
  const locs = new Map<string, { id: number; name: string }>();
  for (const l of await prisma.location.findMany({ where: { active: true } })) {
    locs.set(l.name.trim().toLowerCase(), l);
    for (const a of (l.aliases ?? "").split(";")) if (a.trim()) locs.set(a.trim().toLowerCase(), l);
  }
  const kpis = new Map((await prisma.kpi.findMany({ where: { active: true }, include: { sector: { select: { owner: true } }, direction: { select: { higherIsBetter: true } } } })).map((k) => [k.code.trim().toUpperCase(), k]));
  const applic = new Set((await prisma.kpiLocation.findMany()).map((a) => `${a.kpiId}:${a.locationId}`));
  const ruleList = await activeRules();
  const rules = new Map(ruleList.map((r) => [r.kind, r.code]));
  const rowRules = ruleList.filter((r) => ["plan_missing", "actual_missing", "over_plan", "gender_mismatch"].includes(r.kind));
  const tol = await settingNum("gender_tolerance", 0.5);
  const needCodes = new Set(await requiredCommentCodes());
  const planCache = new Map<string, number | null>();
  const [sc, sl] = scope(u);
  const ok: OkRec[] = [], errs: ErrRec[] = [];
  const seen = new Map<string, string>();
  const locksOf = lockCache();
  const str = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());
  for (const rec of recs) {
    const line = `${rec.sheet} #${rec.line}`;
    const problems: string[] = [];
    const fy = rec.fiscal_year !== null && rec.fiscal_year !== undefined ? fys.get(str(rec.fiscal_year).split(".")[0]) : undefined;
    if (!fy) problems.push(t("imp.err_fy", { v: rec.fiscal_year }));
    const pt = pts.get(str(rec.period_type).toLowerCase());
    if (!pt) problems.push(t("imp.err_pt", { v: rec.period_type }));
    const pnoF = Number(rec.period_no);
    const pno = rec.period_no !== null && rec.period_no !== "" && Number.isFinite(pnoF) ? Math.trunc(pnoF) : null;
    if (pt && (pno === null || pno < 1 || pno > pt.periodsPerYear)) problems.push(t("imp.err_pno", { v: rec.period_no }));
    const loc = locs.get(str(rec.location).toLowerCase());
    if (!loc) problems.push(`${rules.get("unknown_location") ?? ""} ${t("imp.err_location", { v: rec.location })}`.trim());
    const kpi = kpis.get(str(rec.kpi_code).toUpperCase());
    if (!kpi) problems.push(`${rules.get("unknown_kpi") ?? ""} ${t("imp.err_kpi", { v: rec.kpi_code })}`.trim());
    if (kpi && loc) {
      if (!applic.has(`${kpi.id}:${loc.id}`)) problems.push(t("imp.err_not_applicable", { code: kpi.code, loc: loc.name }));
      if ((sc && kpi.sectorId !== sc) || (sl && loc.id !== sl) || !kpiInScope(u, kpi, loc.id)) problems.push(t("imp.err_scope"));
    }
    const nums: Record<string, number | null> = {};
    for (const [f, key] of NUMS) {
      const [v, bad] = numOrError(rec[f]);
      if (bad !== null) problems.push(t("imp.err_number", { col: t("imp.col." + f), v: bad }));
      nums[key] = v;
    }
    if (fy?.locked) problems.push(t("imp.err_locked", { v: fy.label }));
    // Cufaa bulchaa (Bara + Yeroo, Damee/Aanaa; Karoora Damee/KPI): fayyadamaa bulchaa hin taaneef sararri hin galu
    if (fy && pt && pno !== null && kpi && loc && !u.role.canAdmin) {
      const lk = await locksOf(fy.id);
      if (entryLock(lk, pt.id, pno, kpi.sectorId, loc.id)) problems.push(t("lock.imp_entry", { code: kpi.code, loc: loc.name }));
      if (nums.annualPlan !== null && planLock(lk, kpi)) problems.push(t("lock.imp_plan", { code: kpi.code }));
    }
    let existing: Awaited<ReturnType<typeof prisma.entry.findUnique>> = null;
    if (!problems.length) {
      const key = [fy!.id, pt!.id, pno, loc!.id, kpi!.id].join(":");
      if (seen.has(key)) problems.push(`${rules.get("duplicate") ?? ""} ${t("imp.err_duplicate", { line: seen.get(key) })}`.trim());
      else {
        seen.set(key, line);
        existing = await prisma.entry.findUnique({ where: { fyId_periodTypeId_periodNo_locationId_kpiId: { fyId: fy!.id, periodTypeId: pt!.id, periodNo: pno!, locationId: loc!.id, kpiId: kpi!.id } } });
        if (existing && !(await editable(u, existing.status, fy!))) problems.push(t("imp.err_not_editable", { status: t("status." + existing.status) }));
      }
    }
    if (problems.length) { errs.push({ line, code: rec.kpi_code, location: rec.location, problems }); continue; }
    if (!kpi!.genderSplit) nums.male = nums.female = null;
    const comment = rec.comment !== null && rec.comment !== undefined && rec.comment !== "" ? String(rec.comment).trim() || null : null;
    // Walitti bu'iinsa: unkaan erga buufamee booda galteen server irratti jijjiirameera?
    let conflict: Conflict | null = null;
    const fv = rec.version !== null && rec.version !== undefined && rec.version !== "" ? Math.trunc(Number(rec.version)) : null;
    if (fv !== null && Number.isFinite(fv)) {
      const serverVer = existing ? existing.version : 0;
      const same = !!existing && (["planOverride", "actual", "male", "female"] as const).every((f) => (existing![f] ?? null) === nums[f]) && (existing.comment || null) === comment;
      if (serverVer !== fv && !same) {
        const who = existing?.updatedBy ? await prisma.user.findUnique({ where: { id: existing.updatedBy }, select: { username: true } }) : null;
        conflict = { serverActual: existing?.actual ?? null, serverAt: existing?.updatedAt ? existing.updatedAt.toISOString().slice(0, 16).replace("T", " ") : null, serverBy: who?.username ?? "" };
      }
    }
    // C3–C6: karoorri faayilii keessa yoo hin jiraanne kan server irra jiru fayyadami
    let annual = nums.annualPlan;
    if (annual === null) {
      const pk = `${fy!.id}:${loc!.id}:${kpi!.id}`;
      if (!planCache.has(pk)) planCache.set(pk, (await prisma.plan.findUnique({ where: { fyId_locationId_kpiId: { fyId: fy!.id, locationId: loc!.id, kpiId: kpi!.id } } }))?.annualPlan ?? null);
      annual = planCache.get(pk)!;
    }
    const flags = rowFlags({ reported: true, annualPlan: annual, actual: nums.actual, male: nums.male, female: nums.female, genderSplit: kpi!.genderSplit, prevActual: null, higherIsBetter: kpi!.direction?.higherIsBetter !== false, baseline: null } as Row, rowRules, tol);
    const needComment = !comment && flags.some((f) => needCodes.has(f));
    ok.push({
      flags, needComment, conflict, line, fyId: fy!.id, ptId: pt!.id, pno: pno!, locId: loc!.id, kpiId: kpi!.id, code: kpi!.code, location: loc!.name, fy: fy!.label, pt: pt!.name, comment,
      annualPlan: nums.annualPlan, planOverride: nums.planOverride, actual: nums.actual, male: nums.male, female: nums.female,
    });
  }
  return [ok, errs];
}

export async function savePending(token: string, userId: number, payload: unknown) {
  await prisma.importPending.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 86400000) } } });
  await prisma.importPending.create({ data: { token, userId, payload: JSON.stringify(payload) } });
}
export async function peekPending(token: string) {
  const r = await prisma.importPending.findUnique({ where: { token } });
  return r ? { userId: r.userId, ...(JSON.parse(r.payload) as { recs: ImportRec[]; submit: boolean; filename: string }) } : null;
}
export async function takePending(token: string) {
  const r = await peekPending(token);
  if (r) await prisma.importPending.deleteMany({ where: { token } });
  return r;
}

/** Sarara mirkanaa'an galchi. Ergaa deebisa. */
export async function applyImport(u: CurrentUser, data: { recs: ImportRec[]; submit: boolean; filename: string }, overwrite: boolean, t: TFn): Promise<Flash[]> {
  let [ok] = await validateImport(u, data.recs, t);
  const conflicts = ok.filter((r) => r.conflict);
  if (!overwrite) ok = ok.filter((r) => !r.conflict);
  const fys = new Map((await prisma.fiscalYear.findMany()).map((f) => [f.id, f]));
  const pts = new Map((await prisma.periodType.findMany({ include: { names: { select: { number: true, name: true } } } })).map((p) => [p.id, p as PT]));
  let changed = 0, plans = 0;
  const touched = new Map<string, Set<number>>();
  for (const r of ok) {
    const fy = fys.get(r.fyId)!, pt = pts.get(r.ptId)!;
    if (r.annualPlan !== null && planEditable(u, fy) && (await upsertPlan(u, fy.id, r.locId, r.kpiId, r.annualPlan))) plans++;
    const existing = await prisma.entry.findUnique({ where: { fyId_periodTypeId_periodNo_locationId_kpiId: { fyId: fy.id, periodTypeId: pt.id, periodNo: r.pno, locationId: r.locId, kpiId: r.kpiId } } });
    if (await upsertEntry(u, fy, pt, r.pno, r.locId, r.kpiId, { planOverride: r.planOverride, actual: r.actual, male: r.male, female: r.female, comment: r.comment }, existing)) changed++;
    const k = [fy.id, pt.id, r.pno, r.locId].join(":");
    if (!touched.has(k)) touched.set(k, new Set());
    touched.get(k)!.add(r.kpiId);
  }
  await audit("import_excel", u.id, null, null, { file: data.filename, rows: ok.length, changed, plans, conflicts: conflicts.length, conflict_action: overwrite ? "overwrite" : "skip" });
  const msgs: Flash[] = [["success", t("imp.done", { n: changed, p: plans })]];
  if (conflicts.length && !overwrite) msgs.push(["warning", t("imp.conflicts_skipped", { n: conflicts.length })]);
  if (data.submit) {
    let total = 0;
    const [sc, , kw] = scope(u);
    for (const [k, kpiIds] of touched) {
      const [fyId, ptId, pno, locId] = k.split(":").map(Number);
      const fy = fys.get(fyId)!;
      const rows = allRows(await compute(fy, pts.get(ptId)!, pno, { locationId: locId, scopeSector: sc, scopeKpi: kw })).filter((x) => kpiIds.has(x.kpiId));
      const [done, skipped] = await submitRows(u, rows, fy, pts.get(ptId)!, pno);
      total += done;
      for (const x of skipped) msgs.push(["warning", t("entry.need_comment", { code: x.code, flags: x.flags.join(", ") })]);
    }
    msgs.push(["success", t("entry.submitted", { n: total })]);
  }
  return msgs;
}
