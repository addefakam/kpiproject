import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireUser } from "@/lib/auth";
import { mdToHtml } from "@/lib/md";

export default async function HelpPage() {
  await requireUser();
  let text = "";
  try { text = await readFile(path.join(process.cwd(), "docs", "QAJEELFAMA_FAYYADAMAA.md"), "utf8"); } catch { text = ""; }
  return <div className="card doc" dangerouslySetInnerHTML={{ __html: mdToHtml(text) }} />;
}
