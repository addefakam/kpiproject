import prisma from "@/lib/prisma";
import { requireUser, scope } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { selection, int, type SP } from "@/lib/period";
import { sectorsFor, locationsFor } from "@/lib/view";
import { fmtNum, fmtRaw } from "@/lib/format";
import { planEditable } from "@/lib/workflow";
import { PageHead, PeriodFilter, SelectF } from "@/components/ui";
import { savePlansAction } from "@/app/actions/entry";
import { createSectorAction, createKpiAction, createUnitAction } from "@/app/actions/admin";
import { planRowAction, planYearAction } from "@/app/actions/plans";
import { planLockAction } from "@/app/actions/locks";
import { loadLocks, planLock } from "@/lib/locks";
import { LocationPicker } from "@/components/locpicker";
import { nextKpiCode } from "@/lib/codes";
import wbMap from "@/seed/workbook_map.json";

export default async function PlansPage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser("canEnter");
  const t = await getT();
  const sp = await searchParams;
  const sel = await selection(sp);
  const fy = sel.fy;
  const admin = !!u.role.canAdmin;
  const [sectors, locations] = await Promise.all([sectorsFor(u, false), locationsFor(u, false)]);
  let sectorId = int(sp, "sector");
  if (!sectors.some((s) => s.id === sectorId)) sectorId = sectors[0]?.id ?? null;
  const [, , kw] = scope(u);
  const kpis = sectorId ? await prisma.kpi.findMany({ where: { active: true, sectorId, ...(kw ? { AND: [kw] } : {}) }, orderBy: [{ sort: "asc" }, { code: "asc" }], include: { unit: true, locations: true, direction: true } }) : [];
  const applic = new Set(kpis.flatMap((k) => k.locations.map((l) => `${k.id}:${l.locationId}`)));
  // Kolomiin aanaa KPI tokko illee irraa gabaafamu qofa. Seeliin KPI × aanaa "Aanaalee gabaasan" keessatti filatame qofa galtee fudhata.
  const cols = locations.filter((l) => kpis.some((k) => applic.has(`${k.id}:${l.id}`)));
  const values = new Map<string, number | null>(), bases = new Map<string, number | null>();
  if (fy) for (const p of await prisma.plan.findMany({ where: { fyId: fy.id, kpi: { sectorId: sectorId ?? -1 } } })) { values.set(`${p.kpiId}:${p.locationId}`, p.annualPlan); bases.set(`${p.kpiId}:${p.locationId}`, p.baseline); }
  // KPI Gadi (xiqqaachuun gaarii): seeliin Ka'umsa fi Karoora lama qaba
  const reduce = (k: (typeof kpis)[number]) => k.direction?.higherIsBetter === false;
  const ok = planEditable(u, fy);
  // Cufaa bulchaa: Damee guutuu yookaan KPI tokko. Bulchaan ni gulaala (akeekkachiisa waliin); kan biraaf dubbisuu qofa.
  const locks = await loadLocks(fy?.id);
  const sectorLock = sectorId ? locks.plan.find((l) => l.kpiId === null && l.sectorId === sectorId) ?? null : null;
  const lockOf = (k: { id: number; sectorId: number }) => planLock(locks, k);
  const kpiLocks = kpis.filter((k) => locks.plan.some((l) => l.kpiId === k.id)).length;
  const lockUsers = new Map((locks.plan.length ? await prisma.user.findMany({ where: { id: { in: locks.plan.map((l) => l.createdBy ?? 0) } }, select: { id: true, username: true } }) : []).map((x) => [x.id, x.username]));
  const cellOk = (k: { id: number; sectorId: number }) => ok && (admin || !lockOf(k));
  const anyEditable = kpis.some(cellOk);
  // Sidebar irraa: ?add=sector | ?add=kpi unka walfakkaatu bana. Damee tokkollee yoo hin jiraanne, unka damee bana.
  const add = String(sp.add ?? "");
  // Unkaaleen tuqaa "Damee/KPI Haaraa Dabali" (cinaa Damee) qofaan banamu; damee yookaan KPI tokkollee yoo hin jiraanne ofumaan
  const openUnit = admin && add === "unit";
  const openSector = add === "sector" || (add === "kpi" && !sectorId) || (admin && !sectors.length);
  const openKpi = !openSector && !openUnit && add === "kpi";
  const unitNames = openUnit ? (await prisma.unit.findMany({ where: { active: true }, orderBy: [{ sort: "asc" }, { name: "asc" }], select: { name: true } })).map((x) => x.name).join(", ") : "";
  const prevFy = fy ? (await prisma.fiscalYear.findMany({ orderBy: { label: "desc" } })).find((f) => f.label < fy.label) ?? null : null;
  const closeHref = "/karoora?" + [sectorId ? `sector=${sectorId}` : "", fy ? `fy=${fy.id}` : ""].filter(Boolean).join("&");
  // Unka KPI haaraa: filannoo gulaalaa KPI guutuu wajjin tokko; koodiin itti aanu dursee agarsiifama
  const ord = [{ sort: "asc" as const }, { name: "asc" as const }];
  const form = admin && sectorId ? await (async () => {
    const [units, directions, planMethods, aggregations, locLevels, sector, codes] = await Promise.all([
      prisma.unit.findMany({ where: { active: true }, orderBy: ord, select: { id: true, name: true } }),
      prisma.direction.findMany({ orderBy: ord, select: { id: true, name: true } }),
      prisma.planMethod.findMany({ orderBy: ord, select: { id: true, name: true } }),
      prisma.aggregation.findMany({ orderBy: ord, select: { id: true, name: true } }),
      prisma.location.findMany({ where: { active: true }, select: { id: true, level: { select: { code: true, name: true } } } }),
      prisma.sector.findUnique({ where: { id: sectorId }, select: { code: true, name: true } }),
      // damee hundaaf koodii KPI itti aanu (filannoo Damee keessatti agarsiifama)
      Promise.all(sectors.map(async (x) => [x.id, x.name, await nextKpiCode(x.id)] as const)),
    ]);
    // aanaaleen sadarkaa durtii (workbook_map: location_levels.default) ofumaan filatamu; yoo hin jiraanne hunduu
    const lv = new Map(locLevels.map((l) => [l.id, l.level]));
    const dflt = (wbMap as any).location_levels?.default as string | undefined;
    const anyDefault = locations.some((l) => lv.get(l.id)?.code === dflt);
    const checked = new Set(locations.filter((l) => !anyDefault || lv.get(l.id)?.code === dflt).map((l) => l.id));
    const locs = locations.map((l) => ({ ...l, level: lv.get(l.id) ?? null }));
    return { units, directions, planMethods, aggregations, lv, checked, sector, codes, locs };
  })() : null;
  return (
    <>
      <PageHead over={t("over.data")} title={t("plan.title")} sub={t("plan.help")} />
      <form className="filters" method="get" key={`${fy?.id}-${sectorId}`}>
        <SelectF name="sector" label={t("flt.sector")} options={sectors} current={sectorId} />
        {admin ? (
          <div className="add-btns noprint">
            <a className="btn" href={`/karoora?add=sector${fy ? `&fy=${fy.id}` : ""}${sectorId ? `&sector=${sectorId}` : ""}#add-sector`}>+ {t("plan.add_sector")}</a>
            {sectorId ? <a className="btn" href={`/karoora?add=kpi&sector=${sectorId}${fy ? `&fy=${fy.id}` : ""}#add-kpi`}>+ {t("kpi.add")}</a> : null}
            <a className="btn" href={`/karoora?add=unit${fy ? `&fy=${fy.id}` : ""}${sectorId ? `&sector=${sectorId}` : ""}#add-unit`}>+ {t("unit.add")}</a>
            {sectorId ? <a className="btn" href={`/bulchiinsa/kpi-damee?sector=${sectorId}${fy ? `&fy=${fy.id}` : ""}`} title={t("kbulk.help")}>✎ {t("kbulk.open")}</a> : null}
          </div>
        ) : null}
        <PeriodFilter sel={sel} t={t} showStatus={false} showPeriod={false} />
      </form>
      {openUnit ? (
        <section id="add-unit" className="card noprint" style={{ maxWidth: 560, marginTop: 12 }}>
          <div className="add-head"><b>{t("unit.add")}</b><a className="muted" href={closeHref} title={t("btn.close")}>✕</a></div>
          <form action={createUnitAction} className="filters" style={{ marginTop: 10, alignItems: "end" }}>
            <input type="hidden" name="fy" value={fy?.id ?? ""} /><input type="hidden" name="sector" value={sectorId ?? ""} />
            <label>{t("f.unit_name")}<input name="name" required autoComplete="off" placeholder={t("unit.example")} /></label>
            <button className="btn primary" type="submit">{t("btn.new")}</button>
          </form>
          <p className="small muted">{t("unit.help", { list: unitNames })}</p>
        </section>
      ) : null}
      {admin && openSector ? (
        <section id="add-sector" className="card noprint" style={{ maxWidth: 460, marginTop: 12 }}>
          <div className="add-head"><b>{t("plan.add_sector")}</b>{sectors.length ? <a className="muted" href={closeHref} title={t("btn.close")}>✕</a> : null}</div>
          <form action={createSectorAction} className="filters" style={{ marginTop: 10, alignItems: "end" }}>
            <input type="hidden" name="fy" value={fy?.id ?? ""} />
            <label>{t("f.sector_name")}<input name="name" required autoComplete="off" /></label>
            <label>{t("f.owner")}<input name="owner" autoComplete="off" /></label>
            <label>{t("f.code")}<input value={t("code.auto")} readOnly disabled /></label>
            <button className="btn primary" type="submit">{t("btn.new")}</button>
          </form>
          <p className="small muted">{t("hint.sector_code_auto")}</p>
        </section>
      ) : null}
      {form && openKpi ? (
        <section id="add-kpi" className="card noprint" style={{ maxWidth: 680, marginTop: 12 }}>
          <div className="add-head"><b>{t("kpi.add")}</b><a className="muted" href={closeHref} title={t("btn.close")}>✕</a></div>
          <form action={createKpiAction} className="form" style={{ marginTop: 10 }}>
            <label>{t("kpi.sector_pick")}
              <select name="sectorId" defaultValue={sectorId!}>{form.codes.map(([id, n, c]) => <option key={id} value={id}>{n} ({c})</option>)}</select>
            </label>
            <label>{t("f.kpi_name")}<input name="name" required autoComplete="off" /></label>
            <label>{t("f.unit_id")}
              <select name="unitId"><option value="" />{form.units.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
              <small className="hint"><a href={`/karoora?add=unit&sector=${sectorId}${fy ? `&fy=${fy.id}` : ""}#add-unit`}>+ {t("unit.add")}</a></small>
            </label>
            <label>{t("f.direction_id")}
              <select name="directionId">{form.directions.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
            </label>
            <label>{t("f.plan_method_id")}
              <select name="planMethodId">{form.planMethods.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
            </label>
            <label>{t("f.aggregation_id")}
              <select name="aggregationId">{form.aggregations.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
            </label>
            <label><span><input type="checkbox" name="genderSplit" value="1" /> {t("f.gender_split")}</span></label>
            <LocationPicker t={t} locations={form.locs} chosen={form.checked} />
            <p className="small muted">{t("hint.kpi_more_fields")}</p>
            <div className="bar-actions"><button className="btn primary" type="submit">{t("btn.new")}</button></div>
          </form>
        </section>
      ) : null}
      {fy?.plansLocked ? <div className="flash warning">{t("plan.locked")}</div> : null}
      {fy && sectorId && (admin || sectorLock || kpiLocks) ? (
        <div className={`lock-bar noprint ${sectorLock ? "on" : ""}`}>
          <span className="lock-ico" aria-hidden>{sectorLock ? "🔒" : "🔓"}</span>
          <span>
            {sectorLock
              ? <><b>{t("lock.sector_is_locked")}</b> <span className="small muted">{t("lock.by", { user: lockUsers.get(sectorLock.createdBy ?? 0) ?? "", ts: sectorLock.createdAt.toISOString().slice(0, 16).replace("T", " ") })}</span>{admin ? <span className="small"> {t("lock.admin_can_edit")}</span> : <span className="small"> {t("lock.ask_admin")}</span>}</>
              : <>{t("lock.sector_is_open")}{kpiLocks ? <span className="small"> · {t("lock.kpis_locked_n", { n: kpiLocks })}</span> : null}</>}
          </span>
          {admin ? (
            <button className={`btn ${sectorLock ? "" : "warn"}`} form="plan-lock" name="op" value={sectorLock ? "unlock_sector" : "lock_sector"}
              data-confirm={t(sectorLock ? "lock.unlock_sector_confirm" : "lock.lock_sector_confirm", { fy: fy.label })}>
              {sectorLock ? "🔓 " + t("lock.unlock_sector") : "🔒 " + t("lock.lock_sector")}
            </button>
          ) : null}
        </div>
      ) : null}
      {admin && sectorId && !kpis.length ? <div className="flash info">{t("plan.empty_kpis")}</div> : null}
      {admin && fy ? (
        <details className="card noprint plan-manage" style={{ marginTop: 12 }}>
          <summary><b>{t("plan.manage")}</b> <span className="muted small">– {t("rep.fy")} {fy.label}</span></summary>
          <form action={planYearAction} className="filters" style={{ marginTop: 10, alignItems: "end" }}>
            <input type="hidden" name="fy" value={fy.id} /><input type="hidden" name="sector" value={sectorId ?? ""} />
            <button className="btn" name="op" value="new_fy">+ {t("plan.new_fy")}</button>
            {prevFy && sectorId ? <button className="btn" name="op" value="copy_prev" data-confirm={t("plan.copy_confirm", { from: prevFy.label, to: fy.label })}>{t("plan.copy_prev", { from: prevFy.label })}</button> : null}
            <button className="btn" name="op" value={fy.plansLocked ? "unlock" : "lock"}>{fy.plansLocked ? t("plan.unlock") : t("plan.lock")}</button>
            {sectorId ? <button className="btn danger" name="op" value="clear_sector" data-confirm={t("plan.clear_sector_confirm", { fy: fy.label })}>{t("plan.clear_sector")}</button> : null}
            {sectorId ? <a className="btn" href={`/bulchiinsa/t/sector/${sectorId}`}>{t("plan.edit_sector")}</a> : null}
          </form>
          <p className="small muted">{t("plan.manage_help")}</p>
        </details>
      ) : null}
      {kpis.length ? <p className="muted small">{t("plan.cells_help")}</p> : null}
      {kpis.some(reduce) ? <p className="muted small">↓ {t("plan.baseline_hint")}</p> : null}
      {admin ? <form id="plan-lock" action={planLockAction} hidden><input type="hidden" name="fy" value={fy?.id ?? ""} /><input type="hidden" name="sector" value={sectorId ?? ""} /></form> : null}
      {admin ? <form id="plan-row" action={planRowAction} hidden><input type="hidden" name="fy" value={fy?.id ?? ""} /><input type="hidden" name="sector" value={sectorId ?? ""} /></form> : null}
      <form action={savePlansAction} data-dirty="" key={`p-${fy?.id}-${sectorId}-${String(sp.f ?? "")}`}>
        <input type="hidden" name="fy" value={fy?.id ?? ""} /><input type="hidden" name="sector" value={sectorId ?? ""} />
        <div className="tblwrap"><table className="tbl">
          <thead><tr><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.unit")}</th>{cols.map((l) => <th key={l.id}>{l.name}</th>)}<th>{t("rep.total")}</th>{admin ? <th className="noprint" /> : null}</tr></thead>
          <tbody>
            {kpis.map((k) => {
              let tot = 0, any = false, btot = 0, bany = false;
              const lk = lockOf(k), edit = cellOk(k), red = reduce(k);
              return (
                <tr key={k.id} className={lk ? "locked" : undefined}><td className="nowrap">{admin ? <a href={`/bulchiinsa/kpi/${k.id}`}>{k.code}</a> : k.code}{lk ? <span className="lock-tag" title={t(lk.kpiId ? "lock.kpi_is_locked" : "lock.sector_is_locked")}>🔒</span> : null}</td><td>{k.name}</td><td className="small">{k.unit?.name ?? ""}{red ? <> <span className="lock-tag" title={t("tblhelp.direction")}>↓ {t("plan.reduce_tag")}</span></> : null}</td>
                  {cols.map((l) => {
                    const key = `${k.id}:${l.id}`;
                    const v = values.get(key) ?? null;
                    const cell = applic.has(key);
                    const b = bases.get(key) ?? null;
                    if (v !== null && cell) { tot += v; any = true; }
                    if (red && b !== null && cell) { btot += b; bany = true; }
                    if (!cell) return <td key={l.id}><span className="muted" title={t("plan.not_applicable")}>–</span></td>;
                    if (!red) return <td key={l.id}>{edit ? <input className="num" name={`p_${k.id}_${l.id}`} defaultValue={fmtRaw(v)} /> : fmtNum(v)}</td>;
                    return (
                      <td key={l.id} className="nowrap">{edit ? <>
                        <input className="num" name={`b_${k.id}_${l.id}`} defaultValue={fmtRaw(b)} placeholder={t("plan.baseline_ph")} title={t("col.baseline")} /><br />
                        <input className="num" name={`p_${k.id}_${l.id}`} defaultValue={fmtRaw(v)} placeholder={t("plan.target_ph")} title={t("plan.target_ph")} />
                      </> : <><span className="small muted">{t("col.baseline")}: {fmtNum(b) || "–"}</span><br />{fmtNum(v)}</>}</td>
                    );
                  })}
                  <td className="n">{red && bany ? <><span className="small muted">{t("col.baseline")}: {fmtNum(btot)}</span><br /></> : null}<b>{any ? fmtNum(tot) : ""}</b></td>
                  {admin ? (
                    <td className="noprint nowrap">
                      <a href={`/bulchiinsa/kpi/${k.id}`} title={t("plan.row_edit_hint")}>{t("btn.edit")}</a>{" · "}
                      {fy && !(lk && !lk.kpiId) ? <><button className="linkbtn" form="plan-lock" name="op" value={`${lk ? "unlock_kpi" : "lock_kpi"}:${k.id}`} title={t(lk ? "lock.unlock_kpi_hint" : "lock.lock_kpi_hint")}>{lk ? t("lock.unlock") : t("lock.lock")}</button>{" · "}</> : null}
                      <button className="linkbtn" form="plan-row" name="op" value={`clear:${k.id}`} data-confirm={t("plan.row_clear_confirm", { code: k.code })} title={t("plan.row_clear_hint")}>{t("plan.row_clear")}</button>{" · "}
                      <button className="linkbtn danger" form="plan-row" name="op" value={`remove:${k.id}`} data-confirm={t("plan.row_remove_confirm", { code: k.code })} title={t("plan.row_remove_hint")}>{t("btn.delete")}</button>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table></div>
        {anyEditable ? <div className="bar-actions"><button className="btn primary">{t("btn.save")}</button></div> : null}
      </form>
    </>
  );
}
