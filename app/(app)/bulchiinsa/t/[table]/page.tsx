import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getT, snake } from "@/lib/i18n";
import { TABLES, LABEL_KEYS } from "@/lib/adminmeta";
import { delegate, refOptions } from "@/lib/admin";
import { fmtPct } from "@/lib/format";
import { PageHead } from "@/components/ui";

export default async function TableList({ params }: { params: Promise<{ table: string }> }) {
  await requireUser("canAdmin");
  const t = await getT();
  const { table } = await params;
  const meta = TABLES[table];
  if (!meta) notFound();
  const rows = await delegate(meta.model).findMany({ orderBy: meta.order });
  const refs: Record<string, Map<number, string>> = {};
  for (const [f, ft] of meta.fields) if (ft.startsWith("ref:")) refs[f] = new Map(await refOptions(ft.slice(4)));
  return (
    <>
      <PageHead over={t("over.admin")} title={t("tbl." + table)} sub={t("tblhelp." + table)}>
        <a className="btn" href="/bulchiinsa">← {t("nav.admin")}</a>
        <a className="btn primary" href={`/bulchiinsa/t/${table}/haaraa`}>{t("btn.new")}</a>
      </PageHead>
      <div className="tblwrap"><table className="tbl">
        <thead><tr>{meta.fields.map(([f]) => <th key={f}>{t("f." + (LABEL_KEYS[table + "." + f] ?? snake(f)))}</th>)}<th /></tr></thead>
        <tbody>{rows.map((r: any) => (
          <tr key={r.id}>
            {meta.fields.map(([f, ft]) => {
              const v = r[f];
              let out: React.ReactNode = v === null || v === undefined ? "" : String(v);
              if (ft === "bool") out = v ? t("yes") : t("no");
              else if (ft.startsWith("ref:")) out = refs[f].get(v) ?? "";
              else if (ft === "pct") out = fmtPct(v);
              else if (ft === "color") out = <span className="band" style={{ background: v }}>{v}</span>;
              else if (ft.startsWith("choice:")) out = t("kind." + v);
              return <td key={f}>{out}</td>;
            })}
            <td><a href={`/bulchiinsa/t/${table}/${r.id}`}>{t("btn.edit")}</a></td>
          </tr>))}
        </tbody>
      </table></div>
    </>
  );
}
