import prisma from "@/lib/prisma";
import labelsFile from "@/seed/labels_om.json";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { saveLabelsAction } from "@/app/actions/admin";

export default async function Labels({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireUser("canAdmin");
  const t = await getT();
  const sp = await searchParams;
  const term = (sp.q ?? "").trim();
  await prisma.label.createMany({ data: Object.entries(labelsFile as Record<string, string>).map(([key, text]) => ({ key, text })), skipDuplicates: true });
  const rows = await prisma.label.findMany({
    where: term ? { OR: [{ key: { contains: term, mode: "insensitive" } }, { text: { contains: term, mode: "insensitive" } }] } : {},
    orderBy: { key: "asc" },
  });
  return (
    <>
      <PageHead over={t("over.admin")} title={t("tbl.label")} sub={t("tblhelp.label")}><a className="btn" href="/bulchiinsa">← {t("nav.admin")}</a></PageHead>
      <form method="get" className="filters"><label>{t("btn.search")}<input name="q" defaultValue={term} /></label><button className="btn">{t("btn.search")}</button></form>
      <form action={saveLabelsAction} key={term + (sp.f ?? "")}>
        <input type="hidden" name="q" value={term} />
        <div className="tblwrap"><table className="tbl">
          <thead><tr><th>{t("f.key")}</th><th>{t("f.text")}</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.key}><td className="small"><code>{r.key}</code></td><td><input className="wide" name={"L::" + r.key} defaultValue={r.text} /></td></tr>)}</tbody>
        </table></div>
        <div className="bar-actions"><button className="btn primary">{t("btn.save")}</button></div>
      </form>
    </>
  );
}
