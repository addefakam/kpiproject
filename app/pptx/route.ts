// PowerPoint gabaasaa buusuu: daataa yeroo filatame irraa ofumaan qophaa'a (server irratti, diskii malee).
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { activeRules, allRows, getBands, summarize, withAll } from "@/lib/calc";
import { filters, subtitle, computeF } from "@/lib/view";
import { getSettings } from "@/lib/settings";
import { audit } from "@/lib/audit";
import { many, one, spFrom, type SP } from "@/lib/period";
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
  // Aanaa / Waajjira tokko (yoo filatame, daangaa fayyadamaa keessatti qofa): sadarkaan aanaalee hunda keessatti dura herregama
  const locAll = one(sp, "location");
  const locId = sel.locations.some((l) => String(l.id) === locAll) ? Number(locAll) : null;
  const locRanks = new Map<number, [number, number]>();
  if (locId) {
    const ranked = summarize(allRows(groups), bands, (r) => [r.locationId, r.locationName, r.lsort]).filter((x) => x.avgTd !== null).sort((a, b) => b.avgTd! - a.avgTd!);
    const i = ranked.findIndex((x) => x.id === locId);
    if (i >= 0) locRanks.set(locId, [i + 1, ranked.length]);
    // Group.total aanaalee hundaa ti: aanaa tokkoof sarara isaa qofa (groupTotal ofumaan) fayyadami
    groups = groups.map((g) => ({ ...g, total: null, rows: g.rows.filter((r) => r.locationId === locId) })).filter((g) => g.rows.length);
  }
  const rows = allRows(groups);
  // Daangaa deck: Damee fi/yookaan Aanaa filatame (mata duree fi maqaa faayilii irratti)
  const secNames = pick.size ? sel.sectors.filter((x) => pick.has(x.id)).map((x) => x.name) : [];
  const locName = locId ? sel.locations.find((l) => l.id === locId)?.name ?? "" : "";
  const scope = [
    secNames.length ? `${t("col.sector")}: ${secNames.length <= 3 ? secNames.join(", ") : t("rep.n_sectors", { n: secNames.length })}` : "",
    locName ? `${t("col.location")}: ${locName}` : "",
  ].filter(Boolean);
  // maqaa dhaabbataa irraa kan hafe: bara, yeroo, haala daataa (+ damee/aanaa filatame)
  const period = (await subtitle(sel, t, scope.join(" · "))).split(" | ").filter((x) => x !== (s.org_name ?? "")).join(" · ");
  const url = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const q = new URLSearchParams();
  for (const k of ["fy", "pt", "pno", "status"]) { const v = url.searchParams.get(k); if (v) q.set(k, v); }
  const buf = await buildDeck({
    t, s, period, baseUrl: /^(localhost|127\.|0\.0\.0\.0)/.test(host) ? undefined : `${proto}://${host}`, query: q.toString() ? "?" + q.toString() : "", groups, rows, bands, rules, generatedAt: new Date(), locRanks,
    // Raawwii Dameedhaan: Dameelee hunda (daangaa fayyadamaa keessatti; yoo filataman, kanneen filataman qofa) agarsiisi,
    // kanneen daataa hin qabne illee (akkuma Daashboordii fi Excel irratti)
    // Aanaa tokko yoo filatame: Damee KPI Aanaa sanaaf ramadame qabu qofa
    bySector: locId ? summarize(rows, bands, (r) => [r.sectorId, r.sectorName, r.ssort])
      : withAll(summarize(rows, bands, (r) => [r.sectorId, r.sectorName, r.ssort]), pick.size ? sel.sectors.filter((x) => pick.has(x.id)) : sel.sectors),
    byLocation: summarize(rows, bands, (r) => [r.locationId, r.locationName, r.lsort]),
    total: summarize(rows, bands, () => [0, "", 0])[0] ?? null,
  });
  await audit("ppt_export", u.id, "report", null, period).catch(() => undefined);
  const scopeName = [secNames.length === 1 ? secNames[0] : "", locName].filter(Boolean).join(" ");
  const name = `${t("ppt.file")} ${scopeName} ${sel.fy?.label ?? ""} ${sel.pt?.name ?? ""} ${sel.pno}.pptx`.replace(/\s+/g, " ");
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename="${name.replace(/[^\w\- .]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "no-store",
    },
  });
}
