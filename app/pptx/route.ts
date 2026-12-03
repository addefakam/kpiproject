// PowerPoint gabaasaa buusuu: daataa yeroo filatame irraa ofumaan qophaa'a (server irratti, diskii malee).
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { activeRules, allRows, getBands, summarize } from "@/lib/calc";
import { filters, subtitle, computeF } from "@/lib/view";
import { getSettings } from "@/lib/settings";
import { audit } from "@/lib/audit";
import { many, spFrom, type SP } from "@/lib/period";
import { buildDeck } from "@/lib/pptx";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function GET(req: Request) {
  const u = await requireUser();
  const t = await getT();
  const sp: SP = spFrom(new URL(req.url).searchParams);
  const sel = await filters(sp, u, t);
  let [groups, bands, rules, s] = await Promise.all([computeF(sel), getBands(), activeRules(), getSettings()]);
  // Dameelee filataman (yoo jiraatan) qofa
  const allowed = new Set(sel.sectors.map((x) => x.id));
  const pick = new Set(many(sp, "sector").map(Number).filter((n) => allowed.has(n)));
  if (pick.size) groups = groups.filter((g) => pick.has(g.sectorId));
  const rows = allRows(groups);
  // maqaa dhaabbataa irraa kan hafe: bara, yeroo, haala daataa
  const period = (await subtitle(sel, t)).split(" | ").filter((x) => x !== (s.org_name ?? "")).join(" · ");
  const url = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const q = new URLSearchParams();
  for (const k of ["fy", "pt", "pno", "status"]) { const v = url.searchParams.get(k); if (v) q.set(k, v); }
  const buf = await buildDeck({
    t, s, period, baseUrl: /^(localhost|127\.|0\.0\.0\.0)/.test(host) ? undefined : `${proto}://${host}`, query: q.toString() ? "?" + q.toString() : "", groups, rows, bands, rules, generatedAt: new Date(),
    bySector: summarize(rows, bands, (r) => [r.sectorId, r.sectorName, r.ssort]),
    byLocation: summarize(rows, bands, (r) => [r.locationId, r.locationName, r.lsort]),
    total: summarize(rows, bands, () => [0, "", 0])[0] ?? null,
  });
  await audit("ppt_export", u.id, "report", null, period).catch(() => undefined);
  const name = `${t("ppt.file")} ${sel.fy?.label ?? ""} ${sel.pt?.name ?? ""} ${sel.pno}.pptx`.replace(/\s+/g, " ");
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename="${name.replace(/[^\w\- .]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "no-store",
    },
  });
}
