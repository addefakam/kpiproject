import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getT, getLabels } from "@/lib/i18n";
import { TABLES, LABEL_KEYS } from "@/lib/adminmeta";
import { delegate, refOptions } from "@/lib/admin";
import { PageHead } from "@/components/ui";
import { Field } from "@/components/field";
import { saveTableAction } from "@/app/actions/admin";

export default async function TableEdit({ params, searchParams }: { params: Promise<{ table: string; rid: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireUser("canAdmin");
  const t = await getT();
  const labels = await getLabels();
  const { table, rid } = await params;
  const meta = TABLES[table];
  if (!meta) notFound();
  const id = rid === "haaraa" ? null : Number(rid);
  const row = id ? await delegate(meta.model).findUnique({ where: { id } }) : null;
  if (rid !== "haaraa" && !row) notFound();
  const refs: Record<string, [number, string][]> = {};
  for (const [f, ft] of meta.fields) if (ft.startsWith("ref:")) refs[f] = await refOptions(ft.slice(4));
  const f = (await searchParams).f ?? "";
  return (
    <>
      <PageHead over={t("over.admin")} title={`${t("tbl." + table)} – ${id ? t("btn.edit") : t("btn.new")}`}>
        <a className="btn" href={`/bulchiinsa/t/${table}`}>← {t("btn.back")}</a>
      </PageHead>
      <form action={saveTableAction} className="card form" key={f}>
        <input type="hidden" name="_table" value={table} /><input type="hidden" name="_id" value={id ?? ""} />
        {meta.fields.map(([fl, ft]) => <Field key={fl} f={fl} ft={ft} v={row ? row[fl] : ft === "bool" && fl === "active" ? true : null} refs={refs} t={t} labels={labels} lk={LABEL_KEYS[table + "." + fl]} ph={table === "sector" && fl === "code" ? t("code.auto") : undefined} />)}
        <div className="bar-actions">
          <button className="btn primary">{t("btn.save")}</button>
          {row ? <button className="btn danger" name="delete" value="1" data-confirm={t("adm.confirm_delete")}>{t("btn.delete")}</button> : null}
        </div>
      </form>
    </>
  );
}
