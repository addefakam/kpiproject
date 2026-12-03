import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireUser } from "@/lib/auth";
import { mdToHtml } from "@/lib/md";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";

export default async function HelpPage() {
  await requireUser();
  let text = "";
  try { text = await readFile(path.join(process.cwd(), "docs", "QAJEELFAMA_FAYYADAMAA.md"), "utf8"); } catch { text = ""; }
  const t = await getT();
  return (<><PageHead over={t("over.help")} title={t("nav.help")} /><div className="card doc" dangerouslySetInnerHTML={{ __html: mdToHtml(text) }} /></>);
}
