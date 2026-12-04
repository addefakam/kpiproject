"use server";
import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser, hashPassword } from "@/lib/auth";
import { getT, snake } from "@/lib/i18n";
import { withFlash, type Flash } from "@/lib/flash";
import { audit } from "@/lib/audit";
import { settingNum } from "@/lib/settings";
import { fiscalYearDates } from "@/lib/period";
import { TABLES, REQUIRED, KPI_FIELDS } from "@/lib/adminmeta";
import { coerce, delegate, prismaCode } from "@/lib/admin";
import { importStandardWorkbook } from "@/lib/seed";

export async function saveTableAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const table = String(fd.get("_table"));
  const meta = TABLES[table];
  if (!meta) notFound();
  const id = Number(fd.get("_id")) || null;
  const list = `/bulchiinsa/t/${table}`, self = `${list}/${id ?? "haaraa"}`;
  const m = delegate(meta.model);
  if (fd.get("delete") && id) {
    const old = await m.findUnique({ where: { id } });
    try {
      await m.delete({ where: { id } });
    } catch (e) {
      redirect(withFlash(self, [["danger", prismaCode(e) === "P2025" ? t("err.404") : t("adm.in_use")]]));
    }
    await audit("delete", u.id, table, id, old);
    redirect(withFlash(list, [["success", t("adm.deleted")]]));
  }
  const vals: Record<string, unknown> = {};
  const errors: Flash[] = [];
  for (const [f, ft] of meta.fields) {
    try { vals[f] = coerce(ft, fd.get(f), fd.has(f)); } catch { errors.push(["danger", t("adm.bad_value", { field: t("f." + snake(f)) })]); }
    if (REQUIRED.has(f) && (vals[f] === null || vals[f] === "")) errors.push(["danger", t("adm.required", { field: t("f." + snake(f)) })]);
  }
  if (!errors.length && table === "fiscal_year" && vals.label && !(vals.startDate && vals.endDate)) {
    try {
      [vals.startDate, vals.endDate] = fiscalYearDates(String(vals.label), await settingNum("fy_start_eth_month", 11), await settingNum("fy_start_eth_day", 1));
    } catch { errors.push(["danger", t("adm.bad_value", { field: t("f.label") })]); }
  }
  if (errors.length) redirect(withFlash(self, errors));
  let newId = id;
  try {
    if (id) await m.update({ where: { id }, data: vals });
    else newId = (await m.create({ data: vals })).id;
  } catch (e) {
    redirect(withFlash(self, [["danger", prismaCode(e) === "P2002" ? t("adm.duplicate") : t("adm.bad_value", { field: String((e as Error).message).slice(0, 120) })]]));
  }
  if (table === "fiscal_year" && vals.isCurrent) await prisma.fiscalYear.updateMany({ where: { id: { not: newId! } }, data: { isCurrent: false } });
  await audit(id ? "update" : "create", u.id, table, newId, vals);
  redirect(withFlash(list, [["success", t("adm.saved")]]));
}

export async function saveKpiAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const id = Number(fd.get("_id")) || null;
  const self = `/bulchiinsa/kpi/${id ?? "haaraa"}`;
  if (fd.get("delete") && id) {
    const old = await prisma.kpi.findUnique({ where: { id } });
    try { await prisma.kpi.delete({ where: { id } }); } catch { redirect(withFlash(self, [["danger", t("adm.kpi_in_use")]])); }
    await audit("delete", u.id, "kpi", id, old);
    redirect(withFlash("/kpi", [["success", t("adm.deleted")]]));
  }
  const vals: Record<string, any> = {};
  const errors: Flash[] = [];
  for (const [f, ft] of KPI_FIELDS) {
    try { vals[f] = coerce(ft, fd.get(f), fd.has(f)); } catch { errors.push(["danger", t("adm.bad_value", { field: t("f." + snake(f)) })]); }
  }
  if (vals.code) vals.code = String(vals.code).toUpperCase();
  for (const f of ["code", "name", "sectorId"]) if (!vals[f]) errors.push(["danger", t("adm.required", { field: t("f." + snake(f)) })]);
  if (vals.sort === null) vals.sort = 0;
  if (errors.length) redirect(withFlash(self, errors));
  const chosen = fd.getAll("locations").map(Number).filter(Number.isInteger);
  let kid = id;
  try {
    if (id) await prisma.kpi.update({ where: { id }, data: vals as any });
    else kid = (await prisma.kpi.create({ data: vals as any })).id;
  } catch (e) {
    redirect(withFlash(self, [["danger", prismaCode(e) === "P2002" ? t("adm.duplicate") : t("adm.bad_value", { field: "" })]]));
  }
  await prisma.$transaction([
    prisma.kpiLocation.deleteMany({ where: { kpiId: kid! } }),
    prisma.kpiLocation.createMany({ data: chosen.map((locationId) => ({ kpiId: kid!, locationId })) }),
  ]);
  await audit(id ? "update" : "create", u.id, "kpi", kid, { ...vals, locations: chosen.sort() });
  redirect(withFlash(`/kpi/${kid}`, [["success", t("adm.saved")]]));
}

export async function saveUserAction(fd: FormData) {
  const me = await requireUser("canAdmin");
  const t = await getT();
  const id = Number(fd.get("_id")) || null;
  const self = `/bulchiinsa/fayyadamtoota/${id ?? "haaraa"}`;
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const vals: Record<string, any> = {
    username: s("username"), fullName: s("fullName") || null, phone: s("phone") || null, roleId: Number(fd.get("roleId")) || null,
    sectorId: Number(fd.get("sectorId")) || null, locationId: Number(fd.get("locationId")) || null, active: !!fd.get("active"),
  };
  const pw = String(fd.get("password") ?? "");
  const minlen = await settingNum("min_password_length", 6);
  const errors: Flash[] = [];
  if (!vals.username) errors.push(["danger", t("adm.required", { field: t("f.username") })]);
  if (!vals.roleId) errors.push(["danger", t("adm.required", { field: t("f.role_id") })]);
  if ((!id || pw) && pw.length < minlen) errors.push(["danger", t("auth.pw_short", { n: minlen })]);
  if (id && id === me.id && !vals.active) errors.push(["danger", t("adm.self_disable")]);
  if (errors.length) redirect(withFlash(self, errors));
  if (pw) { vals.passwordHash = await hashPassword(pw); vals.mustChangePw = !!fd.get("mustChangePw"); }
  let uid = id;
  try {
    if (id) await prisma.user.update({ where: { id }, data: vals });
    else uid = (await prisma.user.create({ data: vals as any })).id;
  } catch (e) {
    redirect(withFlash(self, [["danger", prismaCode(e) === "P2002" ? t("adm.duplicate") : t("adm.bad_value", { field: "" })]]));
  }
  const { passwordHash: _p, ...logged } = vals;
  void _p;
  await audit(id ? "update" : "create", me.id, "user", uid, logged);
  redirect(withFlash("/bulchiinsa/fayyadamtoota", [["success", t("adm.saved")]]));
}

export async function saveSettingsAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  for (const r of await prisma.setting.findMany()) {
    if (!fd.has(r.key)) continue;
    const v = String(fd.get(r.key));
    if (v !== (r.value ?? "")) {
      await prisma.setting.update({ where: { key: r.key }, data: { value: v } });
      await audit("setting", u.id, "setting", null, { key: r.key, old: r.value, new: v });
    }
  }
  redirect(withFlash("/bulchiinsa/qindaaina", [["success", t("adm.saved")]]));
}

export async function saveLabelsAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t0 = await getT();
  const term = String(fd.get("q") ?? "");
  let n = 0;
  const existing = new Map((await prisma.label.findMany()).map((l) => [l.key, l.text]));
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("L::") || typeof v !== "string") continue;
    const key = k.slice(3);
    if (existing.has(key) && existing.get(key) !== v && v.trim()) { await prisma.label.update({ where: { key }, data: { text: v } }); n++; }
  }
  await audit("labels", u.id, "label", null, { changed: n });
  redirect(withFlash("/bulchiinsa/jechoota" + (term ? `?q=${encodeURIComponent(term)}` : ""), [["success", t0("adm.saved")]]));
}

export async function workbookAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const f = fd.get("file");
  if (!(f instanceof File) || !f.size) redirect(withFlash("/bulchiinsa/workbook", [["danger", t("imp.no_file")]]));
  let stats: Record<string, unknown>;
  try {
    stats = await importStandardWorkbook(prisma, Buffer.from(await f.arrayBuffer()), !!fd.get("include_data"), u.id);
  } catch (e) {
    redirect(withFlash("/bulchiinsa/workbook", [["danger", t("wb.failed", { err: (e as Error).message })]]));
  }
  await audit("import_workbook", u.id, null, null, stats);
  const lines = Object.entries(stats).map(([k, v]) => `${t("tbl." + k) === "tbl." + k ? k : t("tbl." + k)}: ${Array.isArray(v) ? v.join(", ") : v}`).join(" · ");
  redirect(withFlash("/bulchiinsa/workbook", [["success", t("wb.done")], ["info", lines]]));
}

/** Damee haaraa Karoora Waggaa fuula irraa uumi (bulchaa qofa). */
export async function createSectorAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  const name = String(fd.get("name") ?? "").trim();
  const fy = String(fd.get("fy") ?? "");
  const back = "/karoora" + (fy ? `?fy=${encodeURIComponent(fy)}` : "");
  const errors: Flash[] = [];
  if (!code) errors.push(["danger", t("adm.required", { field: t("f.code") })]);
  if (!name) errors.push(["danger", t("adm.required", { field: t("f.name") })]);
  if (errors.length) redirect(withFlash(back, errors));
  // tartiiba itti aanu: guddina sadarkaa ilaalcha keessatti
  const nextSort = ((await prisma.sector.aggregate({ _max: { sort: true } }))._max.sort ?? 0) + 1;
  let sid: number;
  try {
    sid = (await prisma.sector.create({ data: { code, name, sort: nextSort, active: true } })).id;
  } catch (e) {
    redirect(withFlash(back, [["danger", prismaCode(e) === "P2002" ? t("adm.duplicate") : t("adm.bad_value", { field: String((e as Error).message).slice(0, 120) })]]));
  }
  await audit("create", u.id, "sector", sid, { code, name });
  redirect(withFlash(`/karoora?sector=${sid}${fy ? `&fy=${encodeURIComponent(fy)}` : ""}`, [["success", t("plan.sector_created")]]));
}

/** KPI haaraa Karoora Waggaa fuula irraa uumi (bulchaa qofa). Damee filatamaa irratti. */
export async function createKpiAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  const name = String(fd.get("name") ?? "").trim();
  const sectorId = Number(fd.get("sectorId")) || null;
  const unitId = Number(fd.get("unitId")) || null;
  const fy = String(fd.get("fy") ?? "");
  const back = "/karoora" + (sectorId ? `?sector=${sectorId}${fy ? `&fy=${encodeURIComponent(fy)}` : ""}` : (fy ? `?fy=${encodeURIComponent(fy)}` : ""));
  const errors: Flash[] = [];
  if (!code) errors.push(["danger", t("adm.required", { field: t("f.code") })]);
  if (!name) errors.push(["danger", t("adm.required", { field: t("f.name") })]);
  if (errors.length) redirect(withFlash(back, errors));
  // damee jiraachuu mirkaneessi: redirect 'never' ta'uun sectorId lakkoofsaa gadi buusa
  if (!sectorId || !(await prisma.sector.findUnique({ where: { id: sectorId } }))) redirect(withFlash(back, [["danger", t("adm.required", { field: t("flt.sector") })]]));
  const chosen = fd.getAll("locations").map(Number).filter(Number.isInteger);
  // gulaalaa KPI wajjin walgitu: direction/planMethod/aggregation jalqabaa + tartiiba itti aanu
  const [direction, planMethod, aggregation, maxSort] = await Promise.all([
    prisma.direction.findFirst({ orderBy: { sort: "asc" } }),
    prisma.planMethod.findFirst({ orderBy: { sort: "asc" } }),
    prisma.aggregation.findFirst({ orderBy: { sort: "asc" } }),
    prisma.kpi.aggregate({ _max: { sort: true } }),
  ]);
  let kid: number;
  try {
    kid = (await prisma.kpi.create({
      data: { code, name, sectorId, unitId: unitId || null,
        directionId: direction?.id ?? null, planMethodId: planMethod?.id ?? null, aggregationId: aggregation?.id ?? null,
        sort: (maxSort._max.sort ?? 0) + 1, active: true },
    })).id;
  } catch (e) {
    redirect(withFlash(back, [["danger", prismaCode(e) === "P2002" ? t("adm.duplicate") : t("adm.bad_value", { field: String((e as Error).message).slice(0, 120) })]]));
  }
  if (chosen.length) await prisma.kpiLocation.createMany({ data: chosen.map((locationId) => ({ kpiId: kid, locationId })) });
  await audit("create", u.id, "kpi", kid, { code, name, sectorId, unitId: unitId || null, locations: chosen.sort() });
  redirect(withFlash(`/karoora?sector=${sectorId}${fy ? `&fy=${encodeURIComponent(fy)}` : ""}`, [["success", t("kpi.created")]]));
}
