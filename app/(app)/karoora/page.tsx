import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { selection, int, type SP } from "@/lib/period";
import { sectorsFor, locationsFor } from "@/lib/view";
import { fmtNum, fmtRaw } from "@/lib/format";
import { planEditable } from "@/lib/workflow";
import { PageHead, PeriodFilter, SelectF } from "@/components/ui";
import { savePlansAction } from "@/app/actions/entry";

export default async function PlansPage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser("canEnter");
  const t = await getT();
  const sp = await searchParams;
  const sel = await selection(sp);
  const fy = sel.fy;
  const [sectors, locations] = await Promise.all([sectorsFor(u, false), locationsFor(u, false)]);
  let sectorId = int(sp, "sector");
  if (!sectors.some((s) => s.id === sectorId)) sectorId = sectors[0]?.id ?? null;
  const kpis = sectorId ? await prisma.kpi.findMany({ where: { active: true, sectorId }, orderBy: [{ sort: "asc" }, { code: "asc" }], include: { unit: true, locations: true } }) : [];
  const applic = new Set(kpis.flatMap((k) => k.locations.map((l) => `${k.id}:${l.locationId}`)));
  const cols = locations.filter((l) => kpis.some((k) => applic.has(`${k.id}:${l.id}`)));
  const values = new Map<string, number | null>();
  if (fy) for (const p of await prisma.plan.findMany({ where: { fyId: fy.id, kpi: { sectorId: sectorId ?? -1 } } })) values.set(`${p.kpiId}:${p.locationId}`, p.annualPlan);
  const ok = planEditable(u, fy);
  return (
    <>
      <PageHead over={t("over.data")} title={t("plan.title")} sub={t("plan.help")} />
      <form className="filters" method="get" key={`${fy?.id}-${sectorId}`}>
        <SelectF name="sector" label={t("flt.sector")} options={sectors} current={sectorId} />
        <PeriodFilter sel={sel} t={t} showStatus={false} showPeriod={false} />
      </form>
      {fy?.plansLocked ? <div className="flash warning">{t("plan.locked")}</div> : null}
      <form action={savePlansAction} data-dirty="" key={`p-${fy?.id}-${sectorId}-${String(sp.f ?? "")}`}>
        <input type="hidden" name="fy" value={fy?.id ?? ""} /><input type="hidden" name="sector" value={sectorId ?? ""} />
        <div className="tblwrap"><table className="tbl">
          <thead><tr><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.unit")}</th>{cols.map((l) => <th key={l.id}>{l.name}</th>)}<th>{t("rep.total")}</th></tr></thead>
          <tbody>
            {kpis.map((k) => {
              let tot = 0, any = false;
              return (
                <tr key={k.id}><td>{k.code}</td><td>{k.name}</td><td className="small">{k.unit?.name ?? ""}</td>
                  {cols.map((l) => {
                    const key = `${k.id}:${l.id}`;
                    const v = values.get(key) ?? null;
                    if (v !== null && applic.has(key)) { tot += v; any = true; }
                    return <td key={l.id}>{applic.has(key) ? (ok ? <input className="num" name={`p_${k.id}_${l.id}`} defaultValue={fmtRaw(v)} /> : fmtNum(v)) : <span className="muted">–</span>}</td>;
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
