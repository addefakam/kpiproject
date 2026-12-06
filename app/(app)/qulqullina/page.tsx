import { requireUser, can } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { activeRules, allRows, type Row } from "@/lib/calc";
import { filters, subtitle, computeF, qs } from "@/lib/view";
import { fmtNum, fmtPct } from "@/lib/format";
import { one, type SP } from "@/lib/period";
import { Flags, PageHead, PeriodFilter, SelectF, StatusBadge, Th } from "@/components/ui";

export default async function Quality({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser();
  const t = await getT();
  const sp = await searchParams;
  const sel = await filters(sp, u, t);
  const groups = await computeF(sel, { sectorId: sel.sectorId, locationId: sel.locationId });
  const rules = await activeRules();
  let flagged: Row[] = [];
  const missing: Row[] = [];
  const counts: Record<string, number> = Object.fromEntries(rules.map((r) => [r.code, 0]));
  for (const r of allRows(groups)) {
    if (r.reported) {
      if (r.flags.length) { flagged.push(r); for (const c of r.flags) counts[c] = (counts[c] ?? 0) + 1; }
    } else missing.push(r);
  }
  const only = one(sp, "rule");
  if (only) flagged = flagged.filter((r) => r.flags.includes(only));
  const base = { fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status };
  const enter = can(u, "canEnter");
  const fix = (r: Row) => "/galtee" + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, location: r.locationId, sector: r.sectorId }) + `#k${r.kpiId}`;
  return (
    <>
      <PageHead over={t("over.reports")} title={t("qc.title")} sub={await subtitle(sel, t)} />
      <form className="filters" method="get" key={JSON.stringify({ ...base, s: sel.sectorId, l: sel.locationId })}>
        <SelectF name="sector" label={t("flt.sector")} options={sel.sectors} current={sel.sectorId} blank={t("flt.all")} />
        <SelectF name="location" label={t("flt.location")} options={sel.locations} current={sel.locationId} blank={t("flt.all")} />
        <PeriodFilter sel={sel} t={t} status={sel.status} statusOpts={sel.statusOpts} />
      </form>
      <div className="tblwrap"><table className="tbl">
        <thead><tr><th>{t("f.code")}</th><th>{t("qc.rule")}</th><th>{t("qc.count")}</th><th>{t("qc.advice")}</th></tr></thead>
        <tbody>
          {rules.map((r) => (
            <tr key={r.id} className={only === r.code ? "sel" : ""}>
              <td><span className="flag">{r.code}</span></td><td>{r.name}</td>
              <td className="n">{counts[r.code] ? <a href={"/qulqullina" + qs({ rule: r.code, ...base, sector: sel.sectorId, location: sel.locationId })}>{counts[r.code]}</a> : 0}</td>
              <td className="small">{r.advice}</td>
            </tr>
          ))}
          <tr className="total"><td /><td>{t("qc.missing_rows")}</td><td className="n"><a href="#missing">{missing.length}</a></td><td className="small">{t("qc.missing_advice")}</td></tr>
        </tbody>
      </table></div>
      <p className="small muted">{t("qc.import_rules")}</p>
      <h2>{t("qc.flagged")} ({flagged.length}){only ? <> – {only} <a className="small" href={"/qulqullina" + qs(base)}>{t("qc.show_all")}</a></> : null}</h2>
      <div className="tblwrap"><table className="tbl">
        <thead><tr><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.location")}</th><Th t={t} k="col.annual_plan" /><Th t={t} k="col.actual" />
          <th>{t("col.male")}</th><th>{t("col.female")}</th><Th t={t} k="col.pct_annual" /><th>{t("col.flags")}</th><th>{t("col.comment")}</th><th>{t("col.status")}</th><th /></tr></thead>
        <tbody>
          {flagged.length ? flagged.map((r) => (
            <tr key={r.kpiId + "-" + r.locationId}>
              <td>{r.code}</td><td>{r.kpiName}</td><td>{r.locationName}</td><td className="n">{fmtNum(r.annualPlan)}</td><td className="n">{fmtNum(r.actual)}</td>
              <td className="n">{fmtNum(r.male)}</td><td className="n">{fmtNum(r.female)}</td><td className="n">{fmtPct(r.pctAnnual)}</td>
              <td><Flags codes={r.flags} /></td><td className="small">{r.comment ?? ""}</td><td><StatusBadge s={r.status} t={t} /></td>
              <td>{enter ? <a href={fix(r)}>{t("btn.fix")}</a> : null}</td>
            </tr>
          )) : <tr><td colSpan={12} className="muted">{t("qc.none")}</td></tr>}
        </tbody>
      </table></div>
      <h2 id="missing">{t("qc.missing_rows")} ({missing.length})</h2>
      <div className="tblwrap"><table className="tbl">
        <thead><tr><th>{t("col.sector")}</th><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.location")}</th><th>{t("col.status")}</th><th /></tr></thead>
        <tbody>
          {missing.length ? missing.map((r) => (
            <tr key={r.kpiId + "-" + r.locationId}>
              <td>{r.sectorName}</td><td>{r.code}</td><td>{r.kpiName}</td><td>{r.locationName}</td><td><StatusBadge s={r.status} t={t} /></td>
              <td>{enter ? <a href={fix(r)}>{t("btn.enter")}</a> : null}</td>
            </tr>
          )) : <tr><td colSpan={6} className="muted">{t("qc.none")}</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
