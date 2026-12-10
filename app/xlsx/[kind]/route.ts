// Faayilii Excel buusuu: daashboordii, gabaasa, daataa, unka galtee, hiika KPI, kuusaa
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser, scope } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { allRows, compute, getBands, summarize, withAll } from "@/lib/calc";
import { filters, subtitle, computeF } from "@/lib/view";
import { reportData } from "@/lib/reports";
import { reportColumns } from "@/lib/repcols";
import { kpiList } from "@/lib/kpis";
import { selection, int, one, periodLabel, spFrom, type SP } from "@/lib/period";
import { setting } from "@/lib/settings";
import { audit } from "@/lib/audit";
import * as X from "@/lib/excel";

const file = (buf: Buffer, name: string) =>
  new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name.replace(/[^\w\- .]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "no-store",
    },
  });

const BACKUP_TABLES = ["setting", "label", "locationLevel", "location", "sector", "unit", "direction", "planMethod", "aggregation", "periodType",
  "periodName", "fiscalYear", "ratingBand", "checkRule", "kpi", "kpiLocation", "role", "user", "plan", "entry", "audit"] as const;

export async function GET(req: Request, ctx: { params: Promise<{ kind: string }> }) {
  const { kind } = await ctx.params;
  const sp: SP = spFrom(new URL(req.url).searchParams);
  const t = await getT();

  if (kind === "dashboard") {
    const u = await requireUser();
    const sel = await filters(sp, u, t);
    const bands = await getBands();
    const rows = allRows(await computeF(sel));
    const buf = await X.dashboardWorkbook(t("dash.title"), await subtitle(sel, t),
      withAll(summarize(rows, bands, (r) => [r.sectorId, r.sectorName, r.ssort]), sel.sectors), summarize(rows, bands, (r) => [r.locationId, r.locationName, r.lsort]), bands, t);
    return file(buf, t("xl.file_dashboard") + ".xlsx");
  }
  if (kind === "report") {
    const u = await requireUser();
    const { mode, groups, title, sub } = await reportData(sp, u, t);
    const { cols } = await reportColumns(sp, u.id, mode);
    return file(await X.reportWorkbook(groups, title, sub, mode, t, cols), title.slice(0, 60) + ".xlsx");
  }
  if (kind === "data") {
    const u = await requireUser();
    const sel = await filters(sp, u, t);
    if (!sel.fy || !sel.pt) notFound();
    const periods = one(sp, "all_periods") ? Array.from({ length: sel.pno }, (_, i) => i + 1) : [sel.pno];
    const out: X.DataRow[] = [];
    for (const p of periods) {
      for (const r of allRows(await computeF({ ...sel, status: "all" }, { sectorId: int(sp, "sector"), locationId: int(sp, "location") }, p)))
        if (r.reported || one(sp, "include_missing")) out.push({ ...r, fyLabel: sel.fy.label, ptName: sel.pt.name, periodNo: p });
    }
    const sub = `${await setting("org_name", "")} | ${t("rep.fy")} ${sel.fy.label} | ${periodLabel(sel.pt, sel.pno)}`;
    return file(await X.dataWorkbook(out, t("xl.data_title"), sub, t), t("xl.file_data") + ".xlsx");
  }
  if (kind === "template") {
    const u = await requireUser("canEnter");
    const sel = await selection(sp);
    if (!sel.fy || !sel.pt) notFound();
    const [sc, sl, kw] = scope(u);
    const rows = allRows(await compute(sel.fy, sel.pt, sel.pno, { sectorId: int(sp, "sector"), locationId: int(sp, "location"), scopeSector: sc, scopeLocation: sl, scopeKpi: kw }));
    const buf = await X.templateWorkbook(rows, sel.fy.label, sel.pt.name, sel.pno, t("imp.template_title") + " – " + periodLabel(sel.pt, sel.pno), t);
    return file(buf, t("xl.file_template") + ".xlsx");
  }
  if (kind === "kpi") {
    const u = await requireUser();
    const [sc, , kw] = scope(u, true);
    const kpis = await kpiList(int(sp, "sector") ?? sc, (one(sp, "q") ?? "").trim(), kw);
    return file(await X.kpiDictionaryWorkbook(kpis as any, t("kpi.title"), await setting("org_name", ""), t), t("xl.file_kpis") + ".xlsx");
  }
  if (kind === "backup") {
    const u = await requireUser("canAdmin");
    await audit("backup", u.id);
    const tables: [string, Record<string, unknown>[]][] = [];
    for (const m of BACKUP_TABLES) {
      let rows = (await (prisma as any)[m].findMany()) as Record<string, unknown>[];
      tables.push([m, rows]);
    }
    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
    return file(await X.backupWorkbook(tables), `kpi_backup_${stamp}.xlsx`);
  }
  notFound();
}
