"use server";
import { forbidden, redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser, scope } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { withFlash, type Flash } from "@/lib/flash";
import { parseNum } from "@/lib/format";
import { allRows } from "@/lib/calc";
import { entrySelection, ALL_LOC } from "@/lib/entrysel";
import { selection } from "@/lib/period";
import { sectorsFor, locationsFor, qs } from "@/lib/view";
import { audit } from "@/lib/audit";
import { loadLocks, planLock, entryLock } from "@/lib/locks";
import { editable, planEditable, submitRows, upsertEntry, upsertPlan, type EntryVals } from "@/lib/workflow";
import { weekCfg, weeklyFor, weeksFor, loadWeeks, prevToDate } from "@/lib/weekly";
import { monthFromWeeks, weekMode, type WeekVal } from "@/lib/weekcalc";
import { addMonth, shiftLater } from "@/lib/monthly";

const sp = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "")]));

/**
 * Galtee Daataa: Damee tokkoof KPI hunda (Aanaa tokko yookaan Aanaalee hunda) al tokkoon olkaa'a.
 * Maqaan seelii `{a|m|f|c}_{kpiId}_{locationId}`. Seeliin foormii keessa hin jirre gatii duraanii eega
 * (fkn. Karoora Hanga jijjiirame, yaada matrix keessatti hin mul'anne).
 */
export async function saveEntryAction(fd: FormData) {
  const u = await requireUser("canEnter");
  const t = await getT();
  const { sel, locId, allLoc, sectorId, load } = await entrySelection(sp(fd, ["fy", "pt", "pno", "location", "sector"]), u);
  const { fy, pt, pno } = sel;
  const back = "/galtee" + qs({ fy: fy?.id, pt: pt?.id, pno, location: allLoc ? ALL_LOC : locId, sector: sectorId, wk: String(fd.get("wk") ?? "") || null });
  if (!fy || !pt || !(locId || allLoc)) redirect(back);
  const msgs: Flash[] = [];
  let changed = 0, locked = 0, rolled = 0;
  // Cufaa: bulchaan ni darba; fayyadamaa kan biraaf sararri cufame ni dhiifama (server irratti)
  const locks = u.role.canAdmin ? { plan: [], entry: [] } : await loadLocks(fy.id);
  const cfg = await weekCfg();
  if (weeklyFor(cfg, pt)) {
    // Galtee torbanaa: torbanoota olkaa'i, Raawwii ji'aa (hanga ammaa) torbanoota irraa herregi
    const weeks = weeksFor(cfg, !!u.role.canAdmin);
    const loc = allLoc ? null : locId;
    const [wMap, prevMap] = await Promise.all([loadWeeks(fy.id, pt.id, pno, loc), prevToDate(fy.id, pt.id, pno, loc)]);
    let wChanged = 0;
    for (const r of allRows(await load())) {
      const id = `${r.kpiId}_${r.locationId}`, k = `${r.kpiId}:${r.locationId}`;
      const fields = weeks.flatMap((w) => ["a", "m", "f"].map((f) => `w${w}${f}_${id}`));
      if (!fields.some((f) => fd.has(f)) && !fd.has(`c_${id}`)) continue;
      if (entryLock(locks, pt.id, pno, r.sectorId, r.locationId)) { locked++; continue; }
      if (!(await editable(u, r.entryId ? r.status : null, fy))) continue;
      const before = wMap.get(k) ?? [];
      const now = new Map<number, WeekVal>(before.map((w) => [w.week, { ...w }]));
      let bad = false, rowChanged = false;
      for (const w of weeks) {
        if (!["a", "m", "f"].some((f) => fd.has(`w${w}${f}_${id}`))) continue;
        const cur = now.get(w) ?? { week: w, actual: null, male: null, female: null };
        const v: WeekVal = { ...cur };
        for (const [key, f] of [["actual", "a"], ["male", "m"], ["female", "f"]] as const) {
          if (!fd.has(`w${w}${f}_${id}`)) continue;
          const raw = fd.get(`w${w}${f}_${id}`);
          try { v[key] = parseNum(raw); } catch { bad = true; msgs.push(["danger", t("entry.bad_number", { code: `${r.code} (${r.locationName}) ${t("week.n", { n: w })}`, value: raw })]); }
        }
        if (!r.genderSplit) v.male = v.female = null;
        if (v.actual === cur.actual && v.male === cur.male && v.female === cur.female) continue;
        const where = { fyId_periodTypeId_periodNo_week_locationId_kpiId: { fyId: fy.id, periodTypeId: pt.id, periodNo: pno, week: w, locationId: r.locationId, kpiId: r.kpiId } };
        if (v.actual === null && v.male === null && v.female === null) {
          await prisma.weekEntry.deleteMany({ where: where.fyId_periodTypeId_periodNo_week_locationId_kpiId });
          now.delete(w);
        } else {
          await prisma.weekEntry.upsert({ where, update: { actual: v.actual, male: v.male, female: v.female, updatedBy: u.id, updatedAt: new Date() },
            create: { ...where.fyId_periodTypeId_periodNo_week_locationId_kpiId, actual: v.actual, male: v.male, female: v.female, updatedBy: u.id, updatedAt: new Date() } });
          now.set(w, v);
        }
        await audit("week_update", u.id, "week_entry", r.entryId, { kpi: r.code, location: r.locationName, period: pno, week: w, old: { actual: cur.actual, male: cur.male, female: cur.female }, new: { actual: v.actual, male: v.male, female: v.female } });
        rowChanged = true;
      }
      if (bad && !rowChanged) continue;
      if (rowChanged) wChanged++;
      const vals: EntryVals = { planOverride: r.planOverride, actual: r.actual, male: r.male, female: r.female, comment: r.comment };
      const existing = r.entryId ? await prisma.entry.findUnique({ where: { id: r.entryId } }) : null;
      // Gatii ji'aa duraanii (kallattiin galfame): hanga bulchaan ji'a cufutti hin jijjiiramu; torbanoonni cinaatti kuufamu
      const legacy = !!existing && !existing.weekly && existing.actual !== null;
      if (legacy) {
        if (fd.has(`c_${id}`)) vals.comment = String(fd.get(`c_${id}`) ?? "").trim() || null;
        if (await upsertEntry(u, fy, pt, pno, r.locationId, r.kpiId, vals, existing, false)) changed++;
        continue;
      }
      const wk = [...now.values()];
      const mode = weekMode({ unit: r.unit, higherIsBetter: r.higherIsBetter, aggKind: r.aggKind });
      const m = monthFromWeeks(mode, wk, prevMap.get(k) ?? null, r.genderSplit);
      if (m) Object.assign(vals, m);
      // torbanoota hunda haqe: Raawwiin ji'aa duwwaa ta'a; torbanni duraan hin jirre (daataa ji'aa duraanii) hin tuqamu
      else if (before.length) vals.actual = vals.male = vals.female = null;
      if (fd.has(`c_${id}`)) vals.comment = String(fd.get(`c_${id}`) ?? "").trim() || null;
      if (await upsertEntry(u, fy, pt, pno, r.locationId, r.kpiId, vals, existing, true)) changed++;
    }
    msgs.push(["success", t("week.saved", { n: wChanged, m: changed })]);
  } else for (const r of allRows(await load())) {
    const id = `${r.kpiId}_${r.locationId}`;
    // KPI baay'inaa (r.inc): raawwii ji'a kanaa qofa (mo/mm/mf) galfama; Hanga Ammaa = hanga ji'a darbee + ji'a kana
    const fa = r.inc ? "mo" : "a", fm = r.inc ? "mm" : "m", ff = r.inc ? "mf" : "f";
    if (![fa, fm, ff, "c"].some((f) => fd.has(`${f}_${id}`))) continue;
    if (entryLock(locks, pt.id, pno, r.sectorId, r.locationId)) { locked++; continue; }
    if (!(await editable(u, r.entryId ? r.status : null, fy))) continue;
    const vals: EntryVals = { planOverride: r.planOverride, actual: r.actual, male: r.male, female: r.female, comment: r.comment };
    const prev = { actual: r.prevActual, male: r.prevMale, female: r.prevFemale };
    for (const [key, f] of [["actual", fa], ["male", fm], ["female", ff]] as const) {
      if (!fd.has(`${f}_${id}`)) continue;
      const raw = fd.get(`${f}_${id}`);
      try {
        const v = parseNum(raw);
        vals[key] = r.inc ? addMonth(prev[key], v) : v;
      } catch { msgs.push(["danger", t("entry.bad_number", { code: `${r.code} (${r.locationName})`, value: raw })]); }
    }
    if (!r.genderSplit) vals.male = vals.female = null;
    if (fd.has(`c_${id}`)) vals.comment = String(fd.get(`c_${id}`) ?? "").trim() || null;
    const existing = r.entryId ? await prisma.entry.findUnique({ where: { id: r.entryId } }) : null;
    if (await upsertEntry(u, fy, pt, pno, r.locationId, r.kpiId, vals, existing)) {
      changed++;
      // ji'oonni itti aanan raawwii ji'a isaanii qofa eeggatu: Hanga Ammaa isaanii garaagarummaa kanaan socho'a
      if (r.inc) rolled += await shiftLater(u.id, fy.id, pt.id, pno, r.kpiId, r.locationId, prev,
        { actual: existing?.actual ?? null, male: existing?.male ?? null, female: existing?.female ?? null },
        { actual: vals.actual, male: vals.male, female: vals.female });
    }
  }
  if (!weeklyFor(cfg, pt)) msgs.push(["success", t("entry.saved", { n: changed })]);
  if (rolled) msgs.push(["info", t("entry.rolled", { n: rolled })]);
  if (locked) msgs.push(["warning", t("lock.entry_skipped", { n: locked })]);
  if (fd.get("action") === "submit") {
    const [done, skipped] = await submitRows(u, allRows(await load()), fy, pt, pno);
    msgs.push([done ? "success" : "warning", t("entry.submitted", { n: done })]);
    for (const r of skipped) msgs.push(["warning", t("entry.need_comment", { code: `${r.code} (${r.locationName})`, flags: r.flags.join(", ") })]);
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
  const kpis = await prisma.kpi.findMany({ where: { sectorId, active: true, ...(kw ? { AND: [kw] } : {}) }, select: { id: true, code: true, sectorId: true, direction: { select: { higherIsBetter: true } } } });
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
      // KPI Gadi: Ka'umsa (b_) karoora wajjin
      const bkey = `b_${k.id}_${l.id}`;
      let b: number | null | undefined;
      if (k.direction?.higherIsBetter === false && fd.has(bkey)) {
        try { b = parseNum(fd.get(bkey)); } catch { msgs.push(["danger", t("entry.bad_number", { code: k.code, value: fd.get(bkey) })]); continue; }
      }
      if (await upsertPlan(u, fy.id, l.id, k.id, v, b)) changed++;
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
