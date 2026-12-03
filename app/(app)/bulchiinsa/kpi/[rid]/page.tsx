import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT, getLabels } from "@/lib/i18n";
import { KPI_FIELDS } from "@/lib/adminmeta";
import { refOptions } from "@/lib/admin";
import { PageHead } from "@/components/ui";
import { Field } from "@/components/field";
import { saveKpiAction } from "@/app/actions/admin";

export default async function KpiEdit({ params, searchParams }: { params: Promise<{ rid: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireUser("canAdmin");
  const t = await getT();
  const labels = await getLabels();
  const { rid } = await params;
  const id = rid === "haaraa" ? null : Number(rid);
  let row: Record<string, unknown> | null = id ? await prisma.kpi.findUnique({ where: { id }, include: { locations: true } }) : null;
  if (rid !== "haaraa" && !row) notFound();
  const chosen = new Set(row ? (row.locations as { locationId: number }[]).map((l) => l.locationId) : []);
  if (!row) {
    const first = async (m: "direction" | "planMethod" | "aggregation") => ((await (prisma as any)[m].findFirst({ orderBy: { sort: "asc" } }))?.id ?? null);
    row = { active: true, sort: ((await prisma.kpi.aggregate({ _max: { sort: true } }))._max.sort ?? 0) + 1,
      directionId: await first("direction"), planMethodId: await first("planMethod"), aggregationId: await first("aggregation") };
  }
  const refs: Record<string, [number, string][]> = {};
  for (const [f, ft] of KPI_FIELDS) if (ft.startsWith("ref:")) refs[f] = await refOptions(ft.slice(4));
  const locations = await prisma.location.findMany({ orderBy: [{ sort: "asc" }, { name: "asc" }], include: { level: true } });
  return (
    <>
      <PageHead over={t("over.admin")} title={`${t("tbl.kpi")} – ${row.code ? String(row.code) : t("btn.new")}`}>
        <a className="btn" href="/kpi">← {t("btn.back")}</a>
      </PageHead>
      <form action={saveKpiAction} className="card form" key={(await searchParams).f ?? ""}>
        <input type="hidden" name="_id" value={id ?? ""} />
        {KPI_FIELDS.map(([f, ft]) => <Field key={f} f={f} ft={ft} v={row![f]} refs={refs} t={t} labels={labels} />)}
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
