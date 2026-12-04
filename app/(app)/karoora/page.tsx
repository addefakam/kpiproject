import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { selection, int, type SP } from "@/lib/period";
import { sectorsFor, locationsFor } from "@/lib/view";
import { fmtNum, fmtRaw } from "@/lib/format";
import { planEditable } from "@/lib/workflow";
import { PageHead, PeriodFilter, SelectF } from "@/components/ui";
import { savePlansAction } from "@/app/actions/entry";
import { createSectorAction, createKpiAction } from "@/app/actions/admin";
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
  const kpis = sectorId ? await prisma.kpi.findMany({ where: { active: true, sectorId }, orderBy: [{ sort: "asc" }, { code: "asc" }], include: { unit: true, locations: true } }) : [];
  const applic = new Set(kpis.flatMap((k) => k.locations.map((l) => `${k.id}:${l.locationId}`)));
  // Bulchaan kartoora guutuu (aanaa hunda) argata; mit-bulchaa kpiLocation walitti hidhame qofa.
  const cols = admin ? locations : locations.filter((l) => kpis.some((k) => applic.has(`${k.id}:${l.id}`)));
  const values = new Map<string, number | null>();
  if (fy) for (const p of await prisma.plan.findMany({ where: { fyId: fy.id, kpi: { sectorId: sectorId ?? -1 } } })) values.set(`${p.kpiId}:${p.locationId}`, p.annualPlan);
  const ok = planEditable(u, fy);
  // Sidebar irraa: ?add=sector | ?add=kpi unka walfakkaatu bana. Damee tokkollee yoo hin jiraanne, unka damee bana.
  const add = String(sp.add ?? "");
  // Unkaaleen tuqaa "Damee/KPI Haaraa Dabali" (cinaa Damee) qofaan banamu; damee yookaan KPI tokkollee yoo hin jiraanne ofumaan
  const openSector = add === "sector" || (add === "kpi" && !sectorId) || (admin && !sectors.length);
  const openKpi = !openSector && (add === "kpi" || kpis.length === 0);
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
    return { units, directions, planMethods, aggregations, lv, checked, sector, codes };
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
          </div>
        ) : null}
        <PeriodFilter sel={sel} t={t} showStatus={false} showPeriod={false} />
      </form>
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
            <fieldset><legend>{t("f.locations")}</legend>
              <p className="small muted">{t("hint.locations")}</p>
              <label className="chk"><input type="checkbox" data-checkall=".kloc" /> <b>{t("kpi.all_locations")}</b></label>
              {locations.map((l) => <label key={l.id} className="chk"><input type="checkbox" className="kloc" name="locations" value={l.id} defaultChecked={form.checked.has(l.id)} /> {l.name} <small className="muted">({form.lv.get(l.id)?.name ?? ""})</small></label>)}
            </fieldset>
            <p className="small muted">{t("hint.kpi_more_fields")}</p>
            <div className="bar-actions"><button className="btn primary" type="submit">{t("btn.new")}</button></div>
          </form>
        </section>
      ) : null}
      {fy?.plansLocked ? <div className="flash warning">{t("plan.locked")}</div> : null}
      {admin && sectorId && !kpis.length ? <div className="flash info">{t("plan.empty_kpis")}</div> : null}
      {admin && kpis.length ? <p className="muted small">{t("plan.admin_full")}</p> : null}
      <form action={savePlansAction} data-dirty="" key={`p-${fy?.id}-${sectorId}-${String(sp.f ?? "")}`}>
        <input type="hidden" name="fy" value={fy?.id ?? ""} /><input type="hidden" name="sector" value={sectorId ?? ""} />
        <div className="tblwrap"><table className="tbl">
          <thead><tr><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.unit")}</th>{cols.map((l) => <th key={l.id}>{l.name}</th>)}<th>{t("rep.total")}</th></tr></thead>
          <tbody>
            {kpis.map((k) => {
              let tot = 0, any = false;
              return (
                <tr key={k.id}><td>{admin ? <a href={`/bulchiinsa/kpi/${k.id}`}>{k.code}</a> : k.code}</td><td>{k.name}</td><td className="small">{k.unit?.name ?? ""}</td>
                  {cols.map((l) => {
                    const key = `${k.id}:${l.id}`;
                    const v = values.get(key) ?? null;
                    const cell = admin || applic.has(key);
                    if (v !== null && cell) { tot += v; any = true; }
                    return <td key={l.id}>{cell ? (ok ? <input className="num" name={`p_${k.id}_${l.id}`} defaultValue={fmtRaw(v)} /> : fmtNum(v)) : <span className="muted">–</span>}</td>;
                  })}
                  <td className="n"><b>{any ? fmtNum(tot) : ""}</b></td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
        {ok && kpis.length ? <div className="bar-actions"><button className="btn primary">{t("btn.save")}</button></div> : null}
      </form>
    </>
  );
}
