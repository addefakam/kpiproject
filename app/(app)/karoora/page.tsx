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

export default async function PlansPage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser("canEnter");
  const t = await getT();
  const sp = await searchParams;
  const sel = await selection(sp);
  const fy = sel.fy;
  const [sectors, locations, units] = await Promise.all([
    sectorsFor(u, false),
    locationsFor(u, false),
    prisma.unit.findMany({ where: { active: true }, orderBy: [{ sort: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  let sectorId = int(sp, "sector");
  if (!sectors.some((s) => s.id === sectorId)) sectorId = sectors[0]?.id ?? null;
  const kpis = sectorId ? await prisma.kpi.findMany({ where: { active: true, sectorId }, orderBy: [{ sort: "asc" }, { code: "asc" }], include: { unit: true, locations: true } }) : [];
  const applic = new Set(kpis.flatMap((k) => k.locations.map((l) => `${k.id}:${l.locationId}`)));
  const admin = !!u.role.canAdmin;
  // Bulchaan kartoora guutuu (aanaa hunda) argata; mit-bulchaa kpiLocation walitti hidhame qofa.
  const cols = admin ? locations : locations.filter((l) => kpis.some((k) => applic.has(`${k.id}:${l.id}`)));
  const values = new Map<string, number | null>();
  if (fy) for (const p of await prisma.plan.findMany({ where: { fyId: fy.id, kpi: { sectorId: sectorId ?? -1 } } })) values.set(`${p.kpiId}:${p.locationId}`, p.annualPlan);
  const ok = planEditable(u, fy);
  // Sidebar irraa: ?add=sector | ?add=kpi unka walfakkaatu bana. Damee tokkollee yoo hin jiraanne, unka damee bana.
  const add = String(sp.add ?? "");
  const openSector = add === "sector" || (add === "kpi" && !sectorId);
  return (
    <>
      <PageHead over={t("over.data")} title={t("plan.title")} sub={t("plan.help")} />
      <form className="filters" method="get" key={`${fy?.id}-${sectorId}`}>
        <SelectF name="sector" label={t("flt.sector")} options={sectors} current={sectorId} />
        <PeriodFilter sel={sel} t={t} showStatus={false} showPeriod={false} />
      </form>
      {admin ? (
        <details key={`s-${add}`} id="add-sector" className="card noprint" style={{ maxWidth: 460, marginTop: 12 }} open={openSector}>
          <summary><b>{t("plan.add_sector")}</b></summary>
          <form action={createSectorAction} className="filters" style={{ marginTop: 10, alignItems: "end" }}>
            <input type="hidden" name="fy" value={fy?.id ?? ""} />
            <label>{t("f.code")}<input name="code" required autoComplete="off" /></label>
            <label>{t("f.name")}<input name="name" required autoComplete="off" /></label>
            <button className="btn primary" type="submit">{t("btn.new")}</button>
          </form>
        </details>
      ) : null}
      {admin && sectorId ? (
        <details key={`k-${add}-${sectorId}`} id="add-kpi" className="card noprint" style={{ maxWidth: 620, marginTop: 12 }} open={add === "kpi" || kpis.length === 0}>
          <summary><b>{t("kpi.add")}</b></summary>
          <form action={createKpiAction} className="form" style={{ marginTop: 10 }}>
            <input type="hidden" name="sectorId" value={sectorId} />
            <input type="hidden" name="fy" value={fy?.id ?? ""} />
            <label>{t("f.code")}<input name="code" required autoComplete="off" /></label>
            <label>{t("f.name")}<input name="name" required autoComplete="off" /></label>
            <label>{t("f.unit_id")}
              <select name="unitId"><option value="" />{units.map((un) => <option key={un.id} value={un.id}>{un.name}</option>)}</select>
            </label>
            <fieldset><legend>{t("f.locations")}</legend>
              <p className="small muted">{t("hint.locations")}</p>
              {locations.map((l) => <label key={l.id} className="chk"><input type="checkbox" name="locations" value={l.id} /> {l.name}</label>)}
            </fieldset>
            <div className="bar-actions"><button className="btn primary" type="submit">{t("btn.new")}</button></div>
          </form>
        </details>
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
