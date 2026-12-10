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
import { nextSectorCode, nextKpiCode } from "@/lib/codes";
import { kpiDefaults } from "@/lib/kpidefaults";
import { listOwners, ownerUsername, ownerRoleId } from "@/lib/owners";
import { dependents, forceDelete } from "@/lib/forcedelete";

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
    if (!old) redirect(withFlash(list, [["danger", t("err.404")]]));
    // "force": bulchaan erga waan itti hidhame arguun mirkaneesse booda, isaan wajjin haqi
    const force = fd.get("delete") === "force";
    const deps = force ? await dependents(table, id) : [];
    let res: "ok" | "self" = "ok";
    try {
      if (force) res = await forceDelete(table, id, u.id);
      else await m.delete({ where: { id } });
    } catch (e) {
      if (prismaCode(e) === "P2025") redirect(withFlash(list, [["danger", t("err.404")]]));
      // Bakka biraatti itti fayyadamaa jira: fuula mirkaneessaa (waan itti hidhame) agarsiisi
      redirect(withFlash(`${self}?haqi=1#fdel`, [["warning", t("fdel.in_use")]]));
    }
    if (res === "self") redirect(withFlash(self, [["danger", t("fdel.self")]]));
    await audit("delete", u.id, table, id, force ? { ...old, cascade: Object.fromEntries(deps.map((d) => [d.key, d.n])) } : old);
    redirect(withFlash(list, [["success", t("adm.deleted")]]));
  }
  const vals: Record<string, unknown> = {};
  const errors: Flash[] = [];
  // Koodii damee: duwwaa yoo ta'e ofumaan uumama (maqaa irraa)
  const autoCode = table === "sector";
  for (const [f, ft] of meta.fields) {
    try { vals[f] = coerce(ft, fd.get(f), fd.has(f)); } catch { errors.push(["danger", t("adm.bad_value", { field: t("f." + snake(f)) })]); }
    if (autoCode && f === "code") continue;
    if (REQUIRED.has(f) && (vals[f] === null || vals[f] === "")) errors.push(["danger", t("adm.required", { field: t("f." + snake(f)) })]);
  }
  if (autoCode && !errors.length) {
    if (vals.code) vals.code = String(vals.code).toUpperCase().replace(/\s+/g, "");
    else if (id) vals.code = (await prisma.sector.findUnique({ where: { id }, select: { code: true } }))?.code;
    else vals.code = await nextSectorCode(String(vals.name ?? ""));
  }
  if (!errors.length && table === "fiscal_year" && vals.label && !(vals.startDate && vals.endDate)) {
    try {
      [vals.startDate, vals.endDate] = fiscalYearDates(String(vals.label), await settingNum("fy_start_eth_month", 11), await settingNum("fy_start_eth_day", 1));
    } catch { errors.push(["danger", t("adm.bad_value", { field: t("f.label") })]); }
  }
  if (errors.length) redirect(withFlash(self, errors));
  // dirree lakkoofsaa duwwaa (tartiiba, guyyaa) null ta'uu hin danda'an: haaraaf tartiiba itti aanu, kaan 0
  if (meta.fields.some(([f]) => f === "sort") && vals.sort === null)
    vals.sort = id ? 0 : (((await m.aggregate({ _max: { sort: true } }))._max.sort as number | null) ?? 0) + 1;
  if (meta.fields.some(([f]) => f === "deadlineDays") && vals.deadlineDays === null) vals.deadlineDays = 0;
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
    if (!old) redirect(withFlash("/kpi", [["danger", t("err.404")]]));
    const force = fd.get("delete") === "force";
    const deps = force ? await dependents("kpi", id) : [];
    try {
      if (force) await forceDelete("kpi", id, u.id);
      else await prisma.kpi.delete({ where: { id } });
    } catch {
      redirect(withFlash(`${self}?haqi=1#fdel`, [["warning", t("fdel.in_use")]]));
    }
    await audit("delete", u.id, "kpi", id, force ? { ...old, cascade: Object.fromEntries(deps.map((d) => [d.key, d.n])) } : old);
    redirect(withFlash("/kpi", [["success", t("adm.deleted")]]));
  }
  const vals: Record<string, any> = {};
  const errors: Flash[] = [];
  for (const [f, ft] of KPI_FIELDS) {
    try { vals[f] = coerce(ft, fd.get(f), fd.has(f)); } catch { errors.push(["danger", t("adm.bad_value", { field: t("f." + snake(f)) })]); }
  }
  if (vals.code) vals.code = String(vals.code).toUpperCase().replace(/\s+/g, "");
  const old = id ? await prisma.kpi.findUnique({ where: { id }, select: { code: true, sectorId: true, owner: true, sector: { select: { owner: true, name: true } } } }) : null;
  if (!vals.name) errors.push(["danger", t("adm.required", { field: t("f.kpi_name") })]);
  if (!vals.sectorId || !(await prisma.sector.findUnique({ where: { id: vals.sectorId } }))) errors.push(["danger", t("adm.required", { field: t("f.sector_id") })]);
  // Koodii KPI: duwwaa yoo ta'e (KPI haaraa) koodii damee + lakkoofsa itti aanu; KPI jiru koodii isaa eeggata
  const info: Flash[] = [];
  if (!errors.length && old && vals.sectorId !== old.sectorId) {
    // Damee jijjiirame: koodiin KPI damee haaraa jalatti haaromfama (bulchaan koodii adda yoo hin galchine).
    // Daataan (karoora, galtee) kpiId irratti hidhame waan ta'eef hin badu.
    if (!vals.code || vals.code === old.code) {
      vals.code = await nextKpiCode(vals.sectorId);
      info.push(["info", t("kpi.code_changed", { old: old.code, code: vals.code })]);
    }
    // itti gaafatamaan damee duraanii irraa dhufe yoo ta'e, damee haaraa fudhata
    if (!vals.owner || vals.owner === (old.sector.owner || old.sector.name)) {
      const ns = await prisma.sector.findUnique({ where: { id: vals.sectorId }, select: { owner: true, name: true } });
      vals.owner = ns?.owner || ns?.name || null;
    }
  }
  if (!errors.length && !vals.code) vals.code = old ? old.code : await nextKpiCode(vals.sectorId);
  if (vals.sort === null) vals.sort = 0;
  if (errors.length) redirect(withFlash(self, errors));
  const chosen = fd.getAll("locations").map(Number).filter(Number.isInteger);
  // KPI aanaa tokko malee galtee/karoora hin qabu: yoo xiqqaate aanaa tokko barbaachisa
  if (!chosen.length) redirect(withFlash(self, [["danger", t("kpi.need_location")]]));
  if (id) {
    const had = new Set((await prisma.kpiLocation.findMany({ where: { kpiId: id } })).map((x) => x.locationId));
    const dropped = [...had].filter((l) => !chosen.includes(l));
    if (dropped.length) {
      const [p, e] = await Promise.all([prisma.plan.count({ where: { kpiId: id, locationId: { in: dropped } } }), prisma.entry.count({ where: { kpiId: id, locationId: { in: dropped } } })]);
      if (p + e) info.push(["warning", t("kpi.locations_hidden", { n: p + e })]);
    }
  }
  // KPI haaraa: foormulaa/madda daataa/yeroo/abbaa duwwaa yoo ta'an, KPI jiran irraa ofumaan guutamu
  if (!id) {
    const d = await kpiDefaults(vals.sectorId, chosen);
    for (const f of ["formula", "dataSource", "frequency", "owner"] as const) if (!vals[f]) vals[f] = d[f];
  }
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
  redirect(withFlash(`/kpi/${kid}`, [["success", t("adm.saved")], ...info]));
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
    owner: s("owner") || null,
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

/** Damee haaraa Karoora Waggaa fuula irraa uumi (bulchaa qofa). Koodiin damee ofumaan uumama. */
export async function createSectorAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ");
  const owner = String(fd.get("owner") ?? "").trim() || null;
  const fy = String(fd.get("fy") ?? "");
  const back = "/karoora" + (fy ? `?fy=${encodeURIComponent(fy)}&add=sector` : "?add=sector");
  if (!name) redirect(withFlash(back, [["danger", t("adm.required", { field: t("f.sector_name") })]]));
  if (await prisma.sector.findFirst({ where: { name: { equals: name, mode: "insensitive" } } })) redirect(withFlash(back, [["danger", t("plan.sector_exists", { name })]]));
  // tartiiba itti aanu: guddina sadarkaa ilaalcha keessatti
  const nextSort = ((await prisma.sector.aggregate({ _max: { sort: true } }))._max.sort ?? 0) + 1;
  let sid = 0, code = "";
  // koodiin walfakkaataan (bulchaa lama yeroo tokko) yoo uumame, irra deebi'ii yaali
  for (let attempt = 0; attempt < 3 && !sid; attempt++) {
    code = await nextSectorCode(name);
    try {
      sid = (await prisma.sector.create({ data: { code, name, owner, sort: nextSort, active: true } })).id;
    } catch (e) {
      if (prismaCode(e) !== "P2002" || attempt === 2) redirect(withFlash(back, [["danger", prismaCode(e) === "P2002" ? t("adm.duplicate") : t("adm.bad_value", { field: String((e as Error).message).slice(0, 120) })]]));
    }
  }
  await audit("create", u.id, "sector", sid, { code, name, owner });
  redirect(withFlash(`/karoora?sector=${sid}&add=kpi${fy ? `&fy=${encodeURIComponent(fy)}` : ""}#add-kpi`, [["success", t("plan.sector_created", { code, name })]]));
}

/** KPI haaraa Karoora Waggaa fuula irraa uumi (bulchaa qofa). Damee filatamaa irratti; koodiin KPI ofumaan (koodii damee + lakkoofsa). */
export async function createKpiAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ");
  const sectorId = Number(fd.get("sectorId")) || null;
  const num = (k: string) => Number(fd.get(k)) || null;
  const fy = String(fd.get("fy") ?? "");
  const back = "/karoora" + (sectorId ? `?sector=${sectorId}&add=kpi${fy ? `&fy=${encodeURIComponent(fy)}` : ""}` : (fy ? `?fy=${encodeURIComponent(fy)}` : ""));
  if (!name) redirect(withFlash(back, [["danger", t("adm.required", { field: t("f.kpi_name") })]]));
  // damee jiraachuu mirkaneessi: redirect 'never' ta'uun sectorId lakkoofsaa gadi buusa
  if (!sectorId || !(await prisma.sector.findUnique({ where: { id: sectorId } }))) redirect(withFlash(back, [["danger", t("adm.required", { field: t("f.sector_id") })]]));
  if (await prisma.kpi.findFirst({ where: { sectorId, name: { equals: name, mode: "insensitive" } } })) redirect(withFlash(back, [["danger", t("kpi.exists", { name })]]));
  const chosen = fd.getAll("locations").map(Number).filter(Number.isInteger);
  if (!chosen.length) redirect(withFlash(back, [["danger", t("kpi.need_location")]]));
  // gulaalaa KPI wajjin walgitu: filannoon hin kennamne yoo ta'e direction/planMethod/aggregation jalqabaa
  const [direction, planMethod, aggregation, maxSort] = await Promise.all([
    prisma.direction.findFirst({ orderBy: { sort: "asc" } }),
    prisma.planMethod.findFirst({ orderBy: { sort: "asc" } }),
    prisma.aggregation.findFirst({ orderBy: { sort: "asc" } }),
    prisma.kpi.aggregate({ _max: { sort: true } }),
  ]);
  const def = await kpiDefaults(sectorId, chosen);
  const data = {
    name, sectorId, unitId: num("unitId"), ...def,
    directionId: num("directionId") ?? direction?.id ?? null, planMethodId: num("planMethodId") ?? planMethod?.id ?? null,
    aggregationId: num("aggregationId") ?? aggregation?.id ?? null, genderSplit: fd.has("genderSplit"),
    sort: (maxSort._max.sort ?? 0) + 1, active: true,
  };
  let kid = 0, code = "";
  for (let attempt = 0; attempt < 3 && !kid; attempt++) {
    code = (await nextKpiCode(sectorId))!;
    try {
      kid = (await prisma.kpi.create({ data: { ...data, code } })).id;
    } catch (e) {
      if (prismaCode(e) !== "P2002" || attempt === 2) redirect(withFlash(back, [["danger", prismaCode(e) === "P2002" ? t("adm.duplicate") : t("adm.bad_value", { field: String((e as Error).message).slice(0, 120) })]]));
    }
  }
  if (chosen.length) await prisma.kpiLocation.createMany({ data: chosen.map((locationId) => ({ kpiId: kid, locationId })), skipDuplicates: true });
  await audit("create", u.id, "kpi", kid, { ...data, code, locations: chosen.sort((a, b) => a - b) });
  redirect(withFlash(`/karoora?sector=${sectorId}&add=kpi${fy ? `&fy=${encodeURIComponent(fy)}` : ""}`, [["success", t("kpi.created", { code, name })]]));
}

/** Safartuu haaraa (fkn. Lakkoofsa, %, Hektaara) Karoora Waggaa fuula irraa uumi (bulchaa qofa) */
export async function createUnitAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ");
  const fy = Number(fd.get("fy")) || null, sector = Number(fd.get("sector")) || null;
  const q = (add: string) => "/karoora?" + [sector ? `sector=${sector}` : "", fy ? `fy=${fy}` : "", add].filter(Boolean).join("&");
  if (!name) redirect(withFlash(q("add=unit"), [["danger", t("adm.required", { field: t("f.unit_name") })]]));
  const ex = await prisma.unit.findFirst({ where: { name: { equals: name, mode: "insensitive" } } });
  if (ex) {
    if (!ex.active) await prisma.unit.update({ where: { id: ex.id }, data: { active: true } });
    redirect(withFlash(q("add=unit"), [[ex.active ? "warning" : "success", t(ex.active ? "unit.exists" : "unit.reactivated", { name: ex.name })]]));
  }
  const sort = ((await prisma.unit.aggregate({ _max: { sort: true } }))._max.sort ?? 0) + 1;
  const row = await prisma.unit.create({ data: { name, sort, active: true } });
  await audit("create", u.id, "unit", row.id, { name });
  // KPI haaraa uumuuf deebi'i: safartuun haaraan filannoo keessatti argama
  redirect(withFlash(q(sector ? "add=kpi" : "") + (sector ? "#add-kpi" : ""), [["success", t("unit.created", { name })]]));
}

/** Itti gaafatamaa tokkoof (yookaan hundaaf: _all) fayyadamaa uumi. Fayyadamaan KPI itti gaafatamummaa isaa qofa arga/gulaala. */
export async function createOwnerUsersAction(fd: FormData) {
  const me = await requireUser("canAdmin");
  const t = await getT();
  const list = "/bulchiinsa/itti-gaafatamtoota";
  const pw = String(fd.get("password") ?? "");
  const minlen = await settingNum("min_password_length", 6);
  if (pw.length < minlen) redirect(withFlash(list, [["danger", t("auth.pw_short", { n: minlen })]]));
  const roleId = Number(fd.get("roleId")) || (await ownerRoleId());
  if (!roleId || !(await prisma.role.findUnique({ where: { id: roleId } }))) redirect(withFlash(list, [["danger", t("adm.required", { field: t("f.role_id") })]]));
  const owners = await listOwners();
  const one = String(fd.get("owner") ?? "");
  const targets = one ? owners.filter((o) => o.name === one) : owners.filter((o) => !o.users.length);
  if (!targets.length) redirect(withFlash(list, [["info", t("own.none_to_create")]]));
  const hash = await hashPassword(pw);
  const taken = new Set((await prisma.user.findMany({ select: { username: true } })).map((u) => u.username.toLowerCase()));
  const made: string[] = [];
  for (const o of targets) {
    const wanted = one ? String(fd.get("username") ?? "").trim().toLowerCase() : "";
    if (wanted && taken.has(wanted)) redirect(withFlash(list, [["danger", t("adm.duplicate")]]));
    const username = wanted || (await ownerUsername(o.name, taken));
    taken.add(username);
    const row = await prisma.user.create({ data: { username, fullName: (one && String(fd.get("fullName") ?? "").trim()) || o.name, passwordHash: hash, roleId, owner: o.name, mustChangePw: true, active: true } });
    await audit("create", me.id, "user", row.id, { username, owner: o.name, roleId });
    made.push(username);
  }
  redirect(withFlash(list, [["success", t("own.created", { n: made.length, list: made.join(", ") })]]));
}
