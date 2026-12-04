import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT, getLabels } from "@/lib/i18n";
import { KPI_FIELDS, LABEL_KEYS } from "@/lib/adminmeta";
import { nextKpiCode } from "@/lib/codes";
import { kpiDefaults } from "@/lib/kpidefaults";
import wbMap from "@/seed/workbook_map.json";
import { refOptions } from "@/lib/admin";
import { PageHead } from "@/components/ui";
import { Field } from "@/components/field";
import { saveKpiAction } from "@/app/actions/admin";

export default async function KpiEdit({ params, searchParams }: { params: Promise<{ rid: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireUser("canAdmin");
  const t = await getT();
  const labels = await getLabels();
  const { rid } = await params;
  // KPI haaraa: adeemsa tokko qofa (Karoora Waggaa > KPI Haaraa Dabali), koodii fi gatii durtii ofumaan
  if (rid === "haaraa") {
    const s = Number((await searchParams).sector) || null;
    redirect("/karoora?" + (s ? `sector=${s}&` : "") + "add=kpi#add-kpi");
  }
  const id = rid === "haaraa" ? null : Number(rid);
  let row: Record<string, unknown> | null = id ? await prisma.kpi.findUnique({ where: { id }, include: { locations: true } }) : null;
  if (rid !== "haaraa" && !row) notFound();
  const sp = await searchParams;
  const chosen = new Set(row ? (row.locations as { locationId: number }[]).map((l) => l.locationId) : []);
  const locations = await prisma.location.findMany({ orderBy: [{ sort: "asc" }, { name: "asc" }], include: { level: true } });
  let codeHint = t("code.auto_kpi");
  if (!row) {
    // KPI haaraa: damee ?sector= irraa, aanaalee sadarkaa durtii (workbook_map) ofumaan filataman
    const sectorId = Number(sp.sector) || (await prisma.sector.findFirst({ where: { active: true }, orderBy: [{ sort: "asc" }, { name: "asc" }] }))?.id || null;
    const dflt = (wbMap as any).location_levels?.default as string | undefined;
    const act = locations.filter((l) => l.active);
    const pick = act.some((l) => l.level?.code === dflt) ? act.filter((l) => l.level?.code === dflt) : act;
    for (const l of pick) chosen.add(l.id);
    const nc = sectorId ? await nextKpiCode(sectorId) : null;
    if (nc) codeHint = `${nc} (${t("code.auto")})`;
    const first = async (m: "direction" | "planMethod" | "aggregation") => ((await (prisma as any)[m].findFirst({ orderBy: { sort: "asc" } }))?.id ?? null);
    row = { active: true, sort: ((await prisma.kpi.aggregate({ _max: { sort: true } }))._max.sort ?? 0) + 1,
      sectorId, ...(await kpiDefaults(sectorId, [...chosen])), directionId: await first("direction"), planMethodId: await first("planMethod"), aggregationId: await first("aggregation") };
  }
  const refs: Record<string, [number, string][]> = {};
  for (const [f, ft] of KPI_FIELDS) if (ft.startsWith("ref:")) refs[f] = await refOptions(ft.slice(4));
  return (
    <>
      <PageHead over={t("over.admin")} title={`${t("tbl.kpi")} – ${row.code ? String(row.code) : t("btn.new")}`}>
        <a className="btn" href="/kpi">← {t("btn.back")}</a>
        {id ? <a className="btn" href={`/karoora?sector=${String(row.sectorId)}`}>{t("nav.plans")}</a> : null}
      </PageHead>
      <form action={saveKpiAction} className="card form" key={sp.f ?? ""}>
        <input type="hidden" name="_id" value={id ?? ""} />
        {/* Dameen KPI jiru hin jijjiiramu (koodiin KPI koodii damee irratti hundaa'a) */}
        {KPI_FIELDS.map(([f, ft]) => id && f === "sectorId" ? (
          <label key={f}>{t("f.sector_id")}
            <select disabled defaultValue={String(row!.sectorId)}>{refs.sectorId.map(([sid, n]) => <option key={sid} value={sid}>{n}</option>)}</select>
            <input type="hidden" name="sectorId" value={String(row!.sectorId)} />
            <small className="hint">{t("hint.sector_locked")}</small>
          </label>
        ) : <Field key={f} f={f} ft={ft} v={row![f]} refs={refs} t={t} labels={labels} lk={LABEL_KEYS["kpi." + f]} ph={f === "code" ? codeHint : undefined} />)}
        <fieldset><legend>{t("f.locations")}</legend>
          <p className="small muted">{t("hint.locations")}</p>
          {locations.map((l) => <label key={l.id} className="chk"><input type="checkbox" name="locations" value={l.id} defaultChecked={chosen.has(l.id)} /> {l.name} <small className="muted">({l.level?.name ?? ""})</small></label>)}
        </fieldset>
        <div className="bar-actions">
          <button className="btn primary">{t("btn.save")}</button>
          {id ? <button className="btn danger" name="delete" value="1" data-confirm={t("adm.confirm_delete")}>{t("btn.delete")}</button> : null}
        </div>
      </form>
    </>
  );
}
