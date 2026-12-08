"use server";
import crypto from "node:crypto";
import { forbidden, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { withFlash } from "@/lib/flash";
import { readImportFile } from "@/lib/excel";
import { applyImport, savePending, takePending } from "@/lib/importer";

export async function checkImportAction(fd: FormData) {
  const u = await requireUser("canImport");
  const t = await getT();
  const f = fd.get("file");
  if (!(f instanceof File) || !f.name || !f.size) redirect(withFlash("/galchii", [["danger", t("imp.no_file")]]));
  const [recs, err] = await readImportFile(Buffer.from(await f.arrayBuffer()), t, f.name);
  if (err || !recs) redirect(withFlash("/galchii", [["danger", err ?? t("imp.err_not_excel")]]));
  const token = crypto.randomUUID();
  await savePending(token, u.id, { recs, submit: !!fd.get("submit"), filename: f.name });
  redirect(`/galchii?token=${token}`);
}

export async function confirmImportAction(fd: FormData) {
  const u = await requireUser("canImport");
  const t = await getT();
  const token = String(fd.get("token") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(token)) redirect("/galchii");
  const data = await takePending(token);
  if (!data) redirect(withFlash("/galchii", [["danger", t("imp.expired")]]));
  if (data.userId !== u.id) forbidden();
  const msgs = await applyImport(u, data, fd.get("conflict") === "overwrite", t);
  redirect(withFlash("/galchii", msgs));
}
