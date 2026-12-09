// KPI Damee tokkoo hunda gabatee tokko keessatti gulaali (bulchaa sirnaa qofa): maqaa, safartuu, kallattii,
// akkaataa karoora, akkaataa ida'amaa, saala, itti gaafatamaa, tartiiba, hojii irra jiraachuu fi aanaalee gabaasan.
// Olkaa'uun al tokko (mirkaneessa waliin); sarara jijjiirame qofatu olkaa'ama.
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { selection, int, type SP } from "@/lib/period";
import { sectorsFor } from "@/lib/view";
import { loadLocks, planLock } from "@/lib/locks";
import { PageHead, SelectF } from "@/components/ui";
import { saveSectorKpisAction } from "@/app/actions/kpibulk";
import wbMap from "@/seed/workbook_map.json";

export default async function SectorKpiBulkEdit({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const sp = await searchParams;
  const sel = await selection(sp);
  const fy = sel.fy;
  const sectors = await sectorsFor(u, false);
  let sectorId = int(sp, "sector");
  if (!sectors.some((s) => s.id === sectorId)) sectorId = sectors[0]?.id ?? null;
  const sector = sectors.find((s) => s.id === sectorId) ?? null;
  const ord = [{ sort: "asc" as const }, { name: "asc" as const }];
  const [kpis, units, directions, planMethods, aggregations, locs, locks] = await Promise.all([
    sectorId ? prisma.kpi.findMany({ where: { sectorId }, orderBy: [{ active: "desc" }, { sort: "asc" }, { code: "asc" }], include: { locations: true } }) : [],
    prisma.unit.findMany({ orderBy: ord, select: { id: true, name: true, active: true } }),
    prisma.direction.findMany({ orderBy: ord, select: { id: true, name: true } }),
    prisma.planMethod.findMany({ orderBy: ord, select: { id: true, name: true } }),
    prisma.aggregation.findMany({ orderBy: ord, select: { id: true, name: true } }),
    prisma.location.findMany({ where: { active: true }, select: { id: true, level: { select: { code: true } } } }),
    loadLocks(fy?.id),
  ]);
  // sadarkaa gabaasaa (Aanaa / KM / Aanaa+KM): KPI filannoo amma jiruun walsimu agarsiisi; kan hin simne "Filannoo ofii"
  const levels = Object.entries(((wbMap as any).reporting_levels ?? {}) as Record<string, string[]>);
  const sig = (ids: number[]) => [...ids].sort((a, b) => a - b).join(",");
  const levelSig = levels.map(([name, codes]) => [name, sig(locs.filter((l) => l.level && codes.includes(l.level.code)).map((l) => l.id))] as const).filter(([, s]) => s);
  const levelOf = (ids: number[]) => levelSig.find(([, s]) => s === sig(ids))?.[0] ?? "";
  const sectorLock = sectorId ? locks.plan.find((l) => l.kpiId === null && l.sectorId === sectorId) ?? null : null;
  const lockedN = kpis.filter((k) => planLock(locks, k)).length;
  const opts = (rows: { id: number; name: string }[], v: number | null) => (
    <><option value="" />{rows.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}{v && !rows.some((x) => x.id === v) ? <option value={v}>#{v}</option> : null}</>
  );
  return (
    <>
      <PageHead over={t("over.admin")} title={t("kbulk.title")} sub={t("kbulk.help")}>
        {sectorId ? <a className="btn" href={`/karoora?sector=${sectorId}${fy ? `&fy=${fy.id}` : ""}`}>← {t("nav.plans")}</a> : null}
      </PageHead>
      <form className="filters" method="get" key={`${sectorId}`}>
        <SelectF name="sector" label={t("flt.sector")} options={sectors} current={sectorId} />
        {fy ? <input type="hidden" name="fy" value={fy.id} /> : null}
      </form>
      {sectorLock || lockedN ? (
        <div className="lock-bar noprint on">
          <span className="lock-ico" aria-hidden>🔒</span>
          <span>{sectorLock ? <b>{t("lock.sector_is_locked")}</b> : t("lock.kpis_locked_n", { n: lockedN })} <span className="small">{t("kbulk.lock_note")}</span></span>
        </div>
      ) : null}
      {sectorId && !kpis.length ? <div className="flash info">{t("plan.empty_kpis")}</div> : null}
      {kpis.length ? (
        <form action={saveSectorKpisAction} data-dirty="" key={`k-${sectorId}-${String(sp.f ?? "")}`}>
          <input type="hidden" name="sector" value={sectorId ?? ""} /><input type="hidden" name="fy" value={fy?.id ?? ""} />
          <div className="tblwrap"><table className="tbl kbulk">
            <thead><tr>
              <th>{t("col.code")}</th><th>{t("f.kpi_name")}</th><th>{t("col.unit")}</th><th>{t("f.direction_id")}</th><th>{t("f.plan_method_id")}</th>
              <th>{t("f.aggregation_id")}</th><th>{t("f.gender_split")}</th><th>{t("f.locations")}</th><th>{t("f.owner")}</th><th>{t("f.sort")}</th><th>{t("f.active")}</th>
            </tr></thead>
            <tbody>
              {kpis.map((k) => {
                const p = `k_${k.id}_`;
                const lk = planLock(locks, k);
                const cur = levelOf(k.locations.map((l) => l.locationId));
                return (
                  <tr key={k.id} className={[lk ? "locked" : "", k.active ? "" : "inactive"].filter(Boolean).join(" ") || undefined}>
                    <td className="nowrap"><input type="hidden" name="ids" value={k.id} />{k.code}{lk ? <span className="lock-tag" title={t(lk.kpiId ? "lock.kpi_is_locked" : "lock.sector_is_locked")}>🔒</span> : null}
                      <div className="noprint small"><a href={`/bulchiinsa/kpi/${k.id}`} title={t("kbulk.more_hint")}>{t("kbulk.more")}</a></div></td>
                    <td><textarea name={p + "name"} rows={2} required defaultValue={k.name} className="kb-name" /></td>
                    <td><select name={p + "unitId"} defaultValue={k.unitId ?? ""}>{opts(units.filter((x) => x.active || x.id === k.unitId), k.unitId)}</select></td>
                    <td><select name={p + "directionId"} defaultValue={k.directionId ?? ""}>{opts(directions, k.directionId)}</select></td>
                    <td><select name={p + "planMethodId"} defaultValue={k.planMethodId ?? ""}>{opts(planMethods, k.planMethodId)}</select></td>
                    <td><select name={p + "aggregationId"} defaultValue={k.aggregationId ?? ""}>{opts(aggregations, k.aggregationId)}</select></td>
                    <td className="c"><input type="checkbox" name={p + "genderSplit"} value="1" defaultChecked={k.genderSplit} /></td>
                    <td>
                      <select name={p + "level"} defaultValue={cur}>
                        {cur ? null : <option value="">{t("loc.level_custom")} ({k.locations.length})</option>}
                        {levelSig.map(([name]) => <option key={name} value={name}>{name}</option>)}
                      </select>
                    </td>
                    <td><input name={p + "owner"} defaultValue={k.owner ?? ""} className="kb-owner" /></td>
                    <td><input name={p + "sort"} defaultValue={k.sort} className="kb-sort" inputMode="numeric" /></td>
                    <td className="c"><input type="checkbox" name={p + "active"} value="1" defaultChecked={k.active} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
          <p className="small muted">{t("kbulk.footer")}</p>
          <div className="bar-actions">
            <button className="btn primary" data-confirm={t("kbulk.confirm", { sector: sector?.name ?? "" })}>{t("kbulk.save")}</button>
          </div>
        </form>
      ) : null}
    </>
  );
}
