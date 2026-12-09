import { requireUser, can, scope } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { kpiList } from "@/lib/kpis";
import { sectorsFor, qs } from "@/lib/view";
import { int, one, type SP } from "@/lib/period";
import { PageHead, SelectF } from "@/components/ui";

export default async function KpiList({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser();
  const t = await getT();
  const sp = await searchParams;
  const [sc, , kw] = scope(u, true);
  const sectorId = int(sp, "sector") ?? sc;
  const term = (one(sp, "q") ?? "").trim();
  const kpis = await kpiList(sectorId, term, kw);
  const admin = can(u, "canAdmin");
  return (
    <>
      <PageHead over={t("over.reports")} title={t("kpi.title")} sub={t("kpi.subtitle", { n: kpis.length })}>
        <a className="btn" href={"/xlsx/kpi" + qs({ sector: sectorId, q: term })}>{t("btn.excel")}</a>
        {admin ? <a className="btn" href={"/bulchiinsa/kpi-damee" + qs({ sector: sectorId })}>✎ {t(sectorId ? "kbulk.open" : "kbulk.title")}</a> : null}
      </PageHead>
      <form className="filters" method="get" key={`${sectorId}-${term}`}>
        <SelectF name="sector" label={t("flt.sector")} options={await sectorsFor(u, true)} current={sectorId} blank={t("flt.all")} />
        <label>{t("btn.search")}<input name="q" defaultValue={term} /></label><button className="btn">{t("btn.search")}</button>
      </form>
      <div className="tblwrap"><table className="tbl">
        <thead><tr><th>{t("f.code")}</th><th>{t("col.sector")}</th><th>{t("col.kpi")}</th><th>{t("col.unit")}</th><th>{t("f.direction_id")}</th>
          <th>{t("f.plan_method_id")}</th><th>{t("f.gender_split")}</th><th>{t("f.locations")}</th><th>{t("f.owner")}</th><th>{t("f.active")}</th>{admin ? <th /> : null}</tr></thead>
        <tbody>
          {kpis.map((k) => (
            <tr key={k.id} className={k.active ? "" : "inactive"}>
              <td><a href={`/kpi/${k.id}`}>{k.code}</a></td><td>{k.sectorName}</td><td>{k.name}</td><td>{k.unitName ?? ""}</td>
              <td>{k.directionName ?? ""}</td><td>{k.planMethodName ?? ""}</td><td>{k.genderSplit ? t("yes") : t("no")}</td><td className="small">{k.locationNames}</td>
              <td className="small">{k.owner ?? ""}</td><td>{k.active ? t("yes") : t("no")}</td>
              {admin ? <td><a href={`/bulchiinsa/kpi/${k.id}`}>{t("btn.edit")}</a></td> : null}
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}
