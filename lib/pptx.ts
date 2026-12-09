// PowerPoint gabaasaa ofumaan qopheessuu (pptxgenjs, server irratti, diskii malee).
// Barreeffamni hundi label (jechoota) irraa, qindaa'inni (halluu, qubee, baay'ina, daangaa) qindaa'ina irraa dhufa.
// Sarara (bar) hundi fuula bal'inaa (KPI/aanaa) isaatti hidhama: slideshow keessatti tuquun bal'ina ilaaluun ni danda'ama.
import PptxGenJS from "pptxgenjs";
import { groupTotal, type Band, type Group, type Row, type Rule, type Summary } from "./calc";
import type { TFn } from "./i18n";
import { fmtNum, fmtPct } from "./format";

type Slide = PptxGenJS.Slide;

export type DeckInput = {
  t: TFn;
  s: Record<string, string>; // qindaa'ina
  period: string;
  groups: Group[];
  rows: Row[];
  bySector: Summary[];
  byLocation: Summary[];
  total: Summary | null;
  bands: Band[];
  rules: Rule[];
  generatedAt: Date;
  baseUrl?: string; // teessoo sirnaa (linkii 'sirna keessatti bani')
  query?: string; // ?fy=..&pt=..&pno=..
};

const W = 13.333, H = 7.5;
const hex = (c: string | undefined | null, d: string) => (c || d).replace("#", "").toUpperCase();
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) && v !== undefined && v !== "" ? n : d; };
const chunk = <T,>(a: T[], n: number): T[][] => { const o: T[][] = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o.length ? o : [[]]; };
const byVal = <T,>(a: T[], f: (x: T) => number | null) => a.filter((x) => f(x) !== null).sort((x, y) => f(y)! - f(x)!);

const kt = groupTotal;

// Bal'ina barreeffamaa tilmaamaa (inch) qubee Calibri'f: gabatee auto-fit fi chart'f.
const EM: Record<string, number> = { " ": 0.23, ".": 0.25, ",": 0.25, "'": 0.22, "%": 0.72, "–": 0.5, "-": 0.31, "/": 0.39, "■": 0.6, "…": 0.69, "(": 0.3, ")": 0.3 };
const textW = (s: string, fs: number, bold = false) => {
  let em = 0;
  for (const ch of s) em += EM[ch] ?? (/[0-9]/.test(ch) ? 0.507 : /[A-Z]/.test(ch) ? 0.6 : /[ijlrtf]/.test(ch) ? 0.32 : /[mw]/.test(ch) ? 0.78 : 0.5);
  return (em * fs * (bold ? 1.05 : 1)) / 72;
};
/** Header'n sarara `n` (≤ 3) keessatti yoo cabe bal'ina xiqqaa barbaachisu (jechoota hin cabsu). */
const wrapW = (s: string, fs: number, n: number) => {
  const ws = s.split(/\s+/);
  const tw = (a: string[]) => textW(a.join(" "), fs, true);
  let best = tw(ws);
  if (n >= 2) for (let i = 1; i < ws.length; i++) {
    best = Math.min(best, Math.max(tw(ws.slice(0, i)), tw(ws.slice(i))));
    if (n >= 3) for (let k = i + 1; k < ws.length; k++) best = Math.min(best, Math.max(tw(ws.slice(0, i)), tw(ws.slice(i, k)), tw(ws.slice(k))));
  }
  return best;
};
/**
 * Gabatee auto-fit: qubee guddaa (16 pt irraa gadi) kan bal'ina `maxW` fi dheerina `maxH` keessatti galu filata.
 * Bal'inni kolomii tokkoon tokkoon qabiyyee (fi mata duree sarara 1–3 ta'e) isaatiin; dheerinni sararaa bakka jiru guuta.
 * Kolomiin 0 maqaa (■ + maqaa) dha: dheeraan ni gabaabbata. `layout(TW)`: bal'ina dhumaa irratti bal'ina hafe qooda.
 */
const fitTable = (heads: string[], cells: string[][], maxW: number, maxH: number, boldCols: number[] = []) => {
  const pad = 0.14 + 0.03, nr = Math.max(cells.length, 1), NAME_MAX = 2.8;
  const nameFull = (fs: number) => Math.max(0, ...cells.map((r) => textW("■ " + r[0], fs))) + pad;
  const calc = (fs: number) => {
    const hfs = Math.min(16, Math.max(12, fs + 1));
    const body = heads.map((_, j) => (j === 0 ? Math.min(nameFull(fs) - pad, NAME_MAX) : Math.max(0, ...cells.map((r) => textW(r[j], fs, boldCols.includes(j))))));
    let lines = 1, colW: number[] = [];
    for (lines = 1; lines <= 3; lines++) {
      colW = heads.map((h, j) => Math.max(body[j], wrapW(h, hfs, lines)) + pad);
      if (colW.reduce((a, b) => a + b, 0) <= maxW) break;
    }
    lines = Math.min(lines, 3);
    const w = colW.reduce((a, b) => a + b, 0);
    const hh = (lines * hfs * 1.2) / 72 + 0.12, rh = (fs * 1.25 + 5) / 72;
    return { fs, hfs, colW, w, hh, rh, ok: w <= maxW && hh + nr * rh <= maxH };
  };
  let r = calc(9);
  for (let fs = 16; fs >= 9; fs -= 0.5) { const c = calc(fs); if (c.ok) { r = c; break; } }
  if (r.w > maxW) { const k = maxW / r.w; r.colW = r.colW.map((c) => c * k); r.w = maxW; }
  // Sarara bakka jiru guutuu (qubee 2.1× ol hin bal'atu)
  r.rh = Math.max(0.15, Math.min((maxH - r.hh) / nr, (r.fs * 2.1) / 72));
  const layout = (TW: number) => {
    const colW = [...r.colW];
    // Bal'ina hafe: dura maqaa guutuu, kan hafe kolomiiwwan lakkoofsaaf walqixa
    let spare = TW - colW.reduce((a, b) => a + b, 0);
    const grow = Math.max(0, Math.min(spare, nameFull(r.fs) - colW[0]));
    colW[0] += grow; spare -= grow;
    if (spare > 0) for (let j = 1; j < colW.length; j++) colW[j] += spare / (colW.length - 1);
    const nameW = colW[0] - pad - textW("■ ", r.fs);
    const names = cells.map((row) => { let n = row[0]; while (n.length > 4 && textW(n, r.fs) > nameW) n = clip(n, n.length - 1); return n; });
    return { colW, names };
  };
  return { ...r, layout };
};

/** Sarara meeqa: barreeffamni (bold) bal'ina `w` (inch) keessatti jechaan cabee yoo galu. */
const wrapCount = (s: string, fs: number, w: number) => {
  let n = 1, cur = "";
  for (const word of s.split(/\s+/).filter(Boolean)) {
    const next = cur ? cur + " " + word : word;
    if (!cur || textW(next, fs, true) <= w) { cur = next; continue; }
    n++; cur = word;
    // Jecha tokko qofti bal'ina caale: sarara dabalataa
    while (textW(cur, fs, true) > w && cur.length > 1) { n++; cur = cur.slice(Math.max(1, Math.floor(cur.length * w / textW(cur, fs, true)))); }
  }
  return n;
};
const STRIP_HEAD = 2.5; // bal'ina mata duree sarara Hubannoo (inch)
const STRIP_GAP = (fs: number) => Math.round(fs * 0.25); // paraSpaceAfter (pt)
const BULLET_IN = 14 / 72; // indent bullet (inch)
const LINE = 1.22; // dheerina sararaa PowerPoint (single) / qubee
/** Dheerina tarreeffama qabxiiwwanii (inch) qubee `fs` fi bal'ina `w` irratti. */
const bulletsH = (pts: string[], fs: number, w: number, gapPt: number) =>
  pts.reduce((a, q) => a + wrapCount(q, fs, (w - BULLET_IN) * 0.97) * fs * LINE / 72, 0) + Math.max(0, pts.length - 1) * gapPt / 72;
/** Qabxiiwwan kolomii `cols` (1 ykn 2) tti qooduu: 2 yoo ta'e, qoodni dheerina olaanaa xiqqeessu filata (tartiibni ni eegama). */
const layoutBullets = (pts: string[], fs: number, w: number, gapPt: number, cols: number, colGap = 0.35) => {
  if (cols === 1 || pts.length < 2) return { cols: [pts], h: bulletsH(pts, fs, w, gapPt), cw: w };
  const cw = (w - colGap) / 2;
  let best = { cols: [pts], h: Infinity, cw };
  for (let k = 1; k < pts.length; k++) {
    const a = pts.slice(0, k), b = pts.slice(k), h = Math.max(bulletsH(a, fs, cw, gapPt), bulletsH(b, fs, cw, gapPt));
    if (h < best.h) best = { cols: [a, b], h, cw };
  }
  return best;
};
/** Dheerina xiqqaa (inch) qabxiiwwan hunda qubee `fs` irratti galchuuf barbaachisu (kolomii 1 ykn 2). */
const bulletsNeed = (pts: string[], fs: number, w: number, gapPt: number, maxCols = 1) =>
  Math.min(...Array.from({ length: maxCols }, (_, c) => layoutBullets(pts, fs, w, gapPt, c + 1).h));
/**
 * Qabxiiwwan sanduuqa keessatti auto-fit: qubee guddaa (`max` irraa gara `min`tti, 0.5 pt) kan qabxiiwwan hunda
 * bal'ina `w` fi dheerina `h` keessatti galchu filata (yoo `maxCols` = 2, kolomii lamaanis ni yaalama).
 * `min` irrattillee yoo hin galle, qabxiiwwan dhumaa (barbaachisummaa gadi aanaa) ni hafu.
 */
const fitBullets = (pts: string[], w: number, h: number, max: number, min: number, gap: (fs: number) => number, maxCols = 1) => {
  const tryFit = (q: string[], fs: number) => {
    for (let c = 1; c <= maxCols; c++) { const L = layoutBullets(q, fs, w, gap(fs), c); if (L.h <= h) return L; }
    return null;
  };
  for (let fs = max; fs >= min; fs -= 0.5) { const L = tryFit(pts, fs); if (L) return { fs, ...L }; }
  const shown = [...pts];
  while (shown.length > 1) { shown.pop(); const L = tryFit(shown, min); if (L) return { fs: min, ...L }; }
  return { fs: min, cols: [shown], h, cw: w };
};

type Bar = { label: string; sub?: string; value: number | null; band: Band | null; right?: string; link?: number; annual?: number | null; color?: string };

export async function buildDeck(d: DeckInput): Promise<Buffer> {
  const { t, s, bands } = d;
  const C = {
    ink: hex(s.ppt_color_ink, "1D2329"), muted: hex(s.ppt_color_muted, "6B7480"), line: hex(s.ppt_color_line, "E5E8EC"),
    soft: hex(s.ppt_color_soft, "F4F6F8"), accent: hex(s.ppt_color_accent, "1D2329"), link: hex(s.ppt_color_link, "1F4E79"),
    // Mata-duree fuulaa, mataa gabatee fi maqaa axis X: halluu ifa ta'e (gurraacha miti)
    title: hex(s.ppt_color_title, "0B5C6B"), th: hex(s.ppt_color_table_head, "164E63"),
    box: hex(s.ppt_color_insight_box, "0B5C6B"), boxAccent: hex(s.ppt_color_insight_accent, "FBBF24"), axis: hex(s.ppt_color_axis, "334155"),
    red: hex(s.ppt_flag_top, "D52B1E"), black: hex(s.ppt_flag_bottom, "111111"), green: hex(s.ppt_flag_tree, "1E7B34"), none: "C4CAD1",
  };
  const F = { head: s.ppt_font_head || "Georgia", body: s.ppt_font_body || "Calibri" };
  const perKpi = Math.max(4, num(s.ppt_kpis_per_slide, 10));
  const perLoc = Math.max(4, num(s.ppt_locations_per_slide, 14));
  const target = num(s.report_chart_target, 1);
  const cmax = Math.max(num(s.report_chart_max, 1.5), target * 1.05);
  // Fuulonni cuunfaa (cuunfaa, wal bira qabuu, damee, qulqullina) durtiidhaan hin jiran: deck = fuula mata duree + fuula bal'ina KPI/aanaa + xumura.
  // Kan duraa deebisuuf: qindaa'ina ppt_overview_slides = 1
  const overview = (s.ppt_overview_slides ?? "0") === "1";
  const withDetails = !overview || (s.ppt_detail_slides ?? "1") !== "0";
  const org = s.org_name || "";
  const title = s.ppt_title || t("ppt.title");
  // Daangaa hubannoo: band olaanaa (gaarii) fi band itti aanu (balaa) kuusdeeta irraa; qindaa'inaan jijjiiramuu danda'a
  const sortedBands = [...bands].sort((a, b) => b.minPct - a.minPct);
  const goodMin = num(s.ppt_good_threshold, sortedBands[0]?.minPct ?? target);
  const riskMin = num(s.ppt_risk_threshold, sortedBands[1]?.minPct ?? goodMin);
  const bandOf = (v: number | null) => (v === null ? null : sortedBands.find((b) => v >= b.minPct) ?? sortedBands[sortedBands.length - 1] ?? null);
  const base = (s.app_base_url || d.baseUrl || "").replace(/\/$/, "");

  // ---- Karoora fuulotaa (lakkoofsa fuulaa dursee beekuun linkii hidhuuf) ----
  const secSorted = [...byVal(d.bySector, (x) => x.avgTd), ...d.bySector.filter((x) => x.avgTd === null)];
  const locSorted = [...byVal(d.byLocation, (x) => x.avgTd), ...d.byLocation.filter((x) => x.avgTd === null)];
  const secGroups = new Map<number, Group[]>(d.bySector.map((x) => [x.id, d.groups.filter((g) => g.sectorId === x.id)]));
  let n = 0;
  const P = { title: ++n, howto: 0, summary: 0, secCmp: 0, locCmp: 0, sector: new Map<number, number>(), quality: 0, closing: 0, kpi: new Map<number, number>(), loc: new Map<number, number>() };
  if (overview) {
    P.howto = ++n; P.summary = ++n;
    P.secCmp = n + 1; n += chunk(secSorted, perLoc).length;
    P.locCmp = n + 1; n += chunk(locSorted, perLoc).length;
    for (const x of d.bySector) { const gs = secGroups.get(x.id)!; if (!gs.length) continue; P.sector.set(x.id, n + 1); n += chunk(gs, perKpi).length; }
    P.quality = ++n;
    P.closing = ++n;
  }
  if (withDetails) {
    for (const x of d.bySector) for (const g of secGroups.get(x.id)!) P.kpi.set(g.kpiId, ++n);
    for (const l of locSorted) P.loc.set(l.id, ++n);
  }
  if (!overview) P.closing = ++n; // xumurri dhuma irratti

  // Aanaa / Waajjira tokkoon tokkoon halluu dhaabbataa (akkuma Gabaasa irratti)
  const LOC_PALETTE = ["1F8A4C", "2F6FB0", "C77708", "8E44AD", "C0392B", "16A085", "B9770E", "0B6E7A", "7A4F8D", "5A6B7A"];
  const locOrder = [...new Map(d.rows.map((r) => [r.locationId, r.lsort])).entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id);
  const locColor = (id: number) => LOC_PALETTE[Math.max(0, locOrder.indexOf(id)) % LOC_PALETTE.length];

  const p = new PptxGenJS();
  p.layout = "LAYOUT_WIDE";
  p.author = org; p.company = org; p.title = `${title} – ${d.period}`;
  p.theme = { headFontFace: F.head, bodyFontFace: F.body };

  let page = 0;
  const noLine = (c: string) => ({ color: c, width: 0 });
  const flag = (sl: Slide, x: number, y: number, w: number) => {
    const h = w * (40 / 60), b = h / 3, k = w / 60;
    sl.addShape(p.ShapeType.rect, { x, y, w, h: b, fill: { color: C.red }, line: noLine(C.red) });
    sl.addShape(p.ShapeType.rect, { x, y: y + b, w, h: b, fill: { color: "FFFFFF" }, line: noLine("FFFFFF") });
    sl.addShape(p.ShapeType.rect, { x, y: y + 2 * b, w, h: b, fill: { color: C.black }, line: noLine(C.black) });
    sl.addShape(p.ShapeType.rect, { x: x + 29 * k, y: y + 18 * k, w: 2 * k, h: 7 * k, fill: { color: C.green }, line: noLine(C.green) });
    sl.addShape(p.ShapeType.ellipse, { x: x + 23 * k, y: y + 13 * k, w: 14 * k, h: 8 * k, fill: { color: C.green }, line: noLine(C.green) });
    sl.addShape(p.ShapeType.ellipse, { x: x + 21.5 * k, y: y + 16 * k, w: 7 * k, h: 4.8 * k, fill: { color: C.green }, line: noLine(C.green) });
    sl.addShape(p.ShapeType.ellipse, { x: x + 31.5 * k, y: y + 16 * k, w: 7 * k, h: 4.8 * k, fill: { color: C.green }, line: noLine(C.green) });
    sl.addShape(p.ShapeType.rect, { x, y, w, h, fill: { color: "FFFFFF", transparency: 100 }, line: { color: C.line, width: 0.5 } });
  };
  /** Bakka tuqamu (hotspot) hin mul'anne: slideshow keessatti fuula biraatti geessa. */
  const hot = (sl: Slide, x: number, y: number, w: number, h: number, slide: number | undefined, tip: string) => {
    if (!slide) return;
    sl.addShape(p.ShapeType.rect, { x, y, w, h, fill: { color: "FFFFFF", transparency: 100 }, line: { color: "FFFFFF", transparency: 100, width: 0 }, hyperlink: { slide, tooltip: tip } });
  };
  const linkBtn = (sl: Slide, x: number, y: number, w: number, text: string, link: PptxGenJS.HyperlinkProps) => {
    sl.addText(text, { x, y, w, h: 0.32, fontFace: F.body, fontSize: 10.5, color: C.link, bold: true, align: "center", valign: "middle", margin: 0,
      fill: { color: "FFFFFF" }, line: { color: C.link, width: 0.75 }, rectRadius: 0.06, shape: p.ShapeType.roundRect, hyperlink: link });
  };

  /** Fuula qabiyyee: mata duree, sarara bandii, miila. */
  const content = (over: string, ttl: string, sub?: string, back?: { slide?: number; url?: string; label: string }) => {
    const sl = p.addSlide();
    page++;
    sl.background = { color: "FFFFFF" };
    flag(sl, 0.55, 0.42, 0.66);
    sl.addText(over.toUpperCase(), { x: 1.4, y: 0.33, w: 8.6, h: 0.3, fontFace: F.body, fontSize: 10, color: C.muted, charSpacing: 1.5, margin: 0 });
    sl.addText(ttl, { x: 1.4, y: 0.6, w: back ? 9.4 : 11.4, h: 0.58, fontFace: F.head, fontSize: ttl.length > 62 ? 24 : ttl.length > 46 ? 28 : 32, bold: true, color: C.title, margin: 0, fit: "shrink" });
    if (sub) sl.addText(sub, { x: 1.4, y: 1.18, w: 11.4, h: 0.3, fontFace: F.body, fontSize: 11, color: C.muted, margin: 0 });
    if (back) linkBtn(sl, W - 0.55 - 2.3, 0.45, 2.3, back.label, back.url ? { url: back.url, tooltip: back.label } : { slide: back.slide, tooltip: back.label });
    sl.addShape(p.ShapeType.rect, { x: 0, y: 1.55, w: W, h: 0.035, fill: { color: C.red }, line: noLine(C.red) });
    sl.addShape(p.ShapeType.rect, { x: 0, y: 1.6, w: W, h: 0.035, fill: { color: C.black }, line: noLine(C.black) });
    sl.addShape(p.ShapeType.line, { x: 0.55, y: 7.0, w: W - 1.1, h: 0, line: { color: C.line, width: 0.75 } });
    sl.addText(`${org}  ·  ${d.period}`, { x: 0.55, y: 7.05, w: 10.5, h: 0.3, fontFace: F.body, fontSize: 9, color: C.muted, margin: 0 });
    sl.addText(String(page), { x: W - 1.55, y: 7.05, w: 1, h: 0.3, fontFace: F.body, fontSize: 9, color: C.muted, align: "right", margin: 0 });
    return sl;
  };

  const legend = (sl: Slide, x: number, y: number, clickHint = true) => {
    let cx = x;
    for (const b of sortedBands) {
      sl.addShape(p.ShapeType.roundRect, { x: cx, y: y + 0.07, w: 0.14, h: 0.14, rectRadius: 0.03, fill: { color: hex(b.color, C.none) }, line: noLine(hex(b.color, C.none)) });
      const txt = `${b.name} ≥ ${fmtPct(b.minPct)}`;
      sl.addText(txt, { x: cx + 0.2, y, w: 2, h: 0.28, fontFace: F.body, fontSize: 9.5, color: C.ink, margin: 0 });
      cx += 0.35 + txt.length * 0.075;
    }
    sl.addShape(p.ShapeType.rect, { x: cx, y: y + 0.03, w: 0.025, h: 0.22, fill: { color: C.ink }, line: noLine(C.ink) });
    sl.addText(`${t("rep.target")} ${fmtPct(target)}`, { x: cx + 0.08, y, w: 2, h: 0.28, fontFace: F.body, fontSize: 9.5, color: C.ink, margin: 0 });
    if (clickHint && withDetails) sl.addText("☞ " + t("ppt.click_hint"), { x: W - 0.55 - 5, y, w: 5, h: 0.28, fontFace: F.body, fontSize: 9.5, italic: true, color: C.link, align: "right", margin: 0 });
  };

  /** Sarara toorbaan: maqaa | sarara | gatii. Sarara hundi fuula bal'inaatti hidhama. */
  const bars = (sl: Slide, items: Bar[], x: number, y: number, w: number, h: number, labelW: number) => {
    const cnt = Math.max(items.length, 1);
    const rowH = Math.min(h / cnt, 0.55);
    const valW = 1.1, rightW = items.some((i) => i.right) ? 0.8 : 0;
    // % karoora waggaa: kolomii dabalataa (yoo jiraate)
    const annW = items.some((i) => i.annual !== undefined) ? 0.95 : 0;
    const tx = x + labelW + 0.15, tw = w - labelW - 0.15 - valW - annW - rightW;
    const bh = Math.min(rowH * 0.42, 0.22);
    const tgX = tx + (Math.min(target, cmax) / cmax) * tw;
    items.forEach((it, i) => {
      const ry = y + i * rowH;
      if (i % 2 === 1) sl.addShape(p.ShapeType.rect, { x, y: ry, w, h: rowH, fill: { color: "FAFBFC" }, line: noLine("FAFBFC") });
      const fs = rowH < 0.4 ? 14 : 16;
      const lfs = rowH < 0.3 ? 14 : rowH < 0.4 ? 16 : 18; // maqaa axis: guddaa fi ifa
      const lcol = C.axis;
      sl.addText(
        it.sub ? [{ text: it.label, options: { fontSize: lfs, bold: true, color: lcol, breakLine: true } }, { text: it.sub, options: { fontSize: fs - 1, color: C.muted } }] : [{ text: it.label, options: { bold: true, color: lcol } }],
        { x, y: ry, w: labelW, h: rowH, fontFace: F.body, fontSize: lfs, color: lcol, valign: "middle", margin: [0, 4, 0, 0], fit: "shrink" },
      );
      const by = ry + (rowH - bh) / 2;
      sl.addShape(p.ShapeType.line, { x: tx, y: by + bh, w: tw, h: 0, line: { color: C.line, width: 0.5 } });
      if (it.value === null) {
        sl.addText(t("rep.no_data"), { x: tx, y: ry, w: tw, h: rowH, fontFace: F.body, fontSize: 9, italic: true, color: C.muted, valign: "middle", margin: 0 });
      } else {
        const bw = Math.max(0.03, (Math.max(0, Math.min(it.value, cmax)) / cmax) * tw);
        const col = hex(it.band?.color, C.none);
        sl.addShape(p.ShapeType.rect, { x: tx, y: by, w: bw, h: bh, fill: { color: col }, line: noLine(col) });
      }
      sl.addText(it.value === null ? "–" : fmtPct(it.value), { x: tx + tw, y: ry, w: valW, h: rowH, fontFace: F.body, fontSize: fs, bold: true, color: C.ink, align: "right", valign: "middle", margin: 0 });
      if (annW) sl.addText(it.annual === null || it.annual === undefined ? "–" : fmtPct(it.annual), { x: tx + tw + valW, y: ry, w: annW, h: rowH, fontFace: F.body, fontSize: fs - 0.5, color: "1F8A4C", align: "right", valign: "middle", margin: 0 });
      if (it.right) sl.addText(it.right, { x: tx + tw + valW + annW, y: ry, w: rightW, h: rowH, fontFace: F.body, fontSize: fs - 1.5, color: C.muted, align: "right", valign: "middle", margin: 0 });
      hot(sl, x, ry, w, rowH, it.link, t("ppt.open_detail", { name: it.label }));
    });
    sl.addShape(p.ShapeType.line, { x: tgX, y: y - 0.05, w: 0, h: cnt * rowH + 0.1, line: { color: C.ink, width: 1.25, dashType: "dash" } });
  };

  /** Column (gara olii) aanaaleef: fuula bal'ina KPI irratti. */
  const columns = (sl: Slide, items: Bar[], x: number, y: number, w: number, h: number) => {
    const axisW = 0.45, labH = 0.7, valH = 0.34;
    const px = x + axisW, pw = w - axisW, ph = h - labH - valH, py = y + valH;
    const cnt = Math.max(items.length, 1), cw = pw / cnt, bw = Math.min(cw * 0.6, 0.7);
    // Maqaa axis X: hanga danda'ametti guddaa (≤ 20 pt), jecha dheeraa citu malee bal'ina kolomii keessa akka galu
    const longest = Math.max(4, ...items.map((it) => Math.max(...clip(it.label, 22).split(/\s+/).map((w) => w.length))));
    const xfs = Math.round(Math.max(16, Math.min(24, (cw * 0.97 * 72) / (0.56 * longest))));
    const yOf = (v: number) => py + ph - (Math.max(0, Math.min(v, cmax)) / cmax) * ph;
    const step = cmax > 2 ? 0.5 : 0.25;
    for (let v = 0; v <= cmax + 1e-9; v += step) {
      sl.addShape(p.ShapeType.line, { x: px, y: yOf(v), w: pw, h: 0, line: { color: v === 0 ? C.line : "EEF0F3", width: 0.5 } });
      sl.addText(`${Math.round(v * 100)}%`, { x, y: yOf(v) - 0.1, w: axisW - 0.06, h: 0.2, fontFace: F.body, fontSize: 12, bold: true, color: C.axis, align: "right", margin: 0 });
    }
    sl.addShape(p.ShapeType.line, { x: px, y: yOf(target), w: pw, h: 0, line: { color: C.ink, width: 1.25, dashType: "dash" } });
    items.forEach((it, i) => {
      const cx = px + i * cw + (cw - bw) / 2;
      if (it.value !== null) {
        const top = yOf(it.value), col = it.color ?? hex(it.band?.color, C.none);
        sl.addShape(p.ShapeType.rect, { x: cx, y: top, w: bw, h: Math.max(py + ph - top, 0.02), fill: { color: col }, line: noLine(col) });
        sl.addText(fmtPct(it.value), { x: px + i * cw, y: top - valH, w: cw, h: valH, fontFace: F.body, fontSize: 15, bold: true, color: C.ink, align: "center", valign: "bottom", margin: 0 });
      } else {
        sl.addText("–", { x: px + i * cw, y: py + ph - valH, w: cw, h: valH, fontFace: F.body, fontSize: 9, color: C.muted, align: "center", margin: 0 });
      }
      sl.addText(clip(it.label, 22), { x: px + i * cw, y: py + ph + 0.04, w: cw, h: labH - 0.04, fontFace: F.body, fontSize: xfs, bold: true, color: C.axis, align: "center", valign: "top", margin: 0, fit: "shrink" });
      hot(sl, px + i * cw, py, cw, ph + labH, it.link, t("ppt.open_detail", { name: it.label }));
    });
  };

  /** Column chart keessatti maqaan aanaa hundi (jecha tokkoon tokkoon) qubee `minFs` ol ta'een ni gala? */
  const columnsFit = (items: Bar[], w: number, minFs: number) => {
    const cw = (w - 0.45) / Math.max(items.length, 1);
    return items.every((it) => clip(it.label, 22).split(/\s+/).every((wd) => textW(wd, minFs, true) <= cw * 0.95));
  };
  /** Sarara toorbaa aanaaleef (chart dhiphaa): maqaa guddaa bitaa | sarara halluu aanaa | %; sarara target daashii. */
  const locBars = (sl: Slide, items: Bar[], x: number, y: number, w: number, h: number) => {
    const cnt = Math.max(items.length, 1), rowH = Math.min(h / cnt, 0.5);
    const fs = Math.max(10, Math.min(16, Math.floor(((rowH * 72) / 1.3) * 2) / 2));
    const valW = textW("888.8%", fs, true) + 0.08;
    const labelW = Math.min(w * 0.42, Math.max(...items.map((it) => textW(it.label, fs, true))) + 0.1);
    const tx = x + labelW + 0.1, tw = w - labelW - 0.1 - valW;
    const bh = Math.min(rowH * 0.55, 0.26);
    items.forEach((it, i) => {
      const ry = y + i * rowH;
      if (i % 2 === 1) sl.addShape(p.ShapeType.rect, { x, y: ry, w, h: rowH, fill: { color: "FAFBFC" }, line: noLine("FAFBFC") });
      sl.addText(it.label, { x, y: ry, w: labelW, h: rowH, fontFace: F.body, fontSize: fs, bold: true, color: C.axis, valign: "middle", margin: 0, fit: "shrink" });
      const by = ry + (rowH - bh) / 2;
      if (it.value !== null) {
        const col = it.color ?? hex(it.band?.color, C.none);
        sl.addShape(p.ShapeType.rect, { x: tx, y: by, w: Math.max(0.03, (Math.max(0, Math.min(it.value, cmax)) / cmax) * tw), h: bh, fill: { color: col }, line: noLine(col) });
      }
      sl.addText(it.value === null ? "–" : fmtPct(it.value), { x: tx + tw, y: ry, w: valW, h: rowH, fontFace: F.body, fontSize: fs, bold: true, color: C.ink, align: "right", valign: "middle", margin: 0 });
      hot(sl, x, ry, w, rowH, it.link, t("ppt.open_detail", { name: it.label }));
    });
    const tgX = tx + (Math.min(target, cmax) / cmax) * tw;
    sl.addShape(p.ShapeType.line, { x: tgX, y: y - 0.05, w: 0, h: cnt * rowH + 0.1, line: { color: C.ink, width: 1.25, dashType: "dash" } });
    sl.addText(fmtPct(target), { x: tgX - 0.4, y: y + cnt * rowH + 0.05, w: 0.8, h: 0.22, fontFace: F.body, fontSize: 11, bold: true, color: C.axis, align: "center", margin: 0 });
  };
  const tile = (sl: Slide, x: number, y: number, w: number, label: string, value: string, note: string, color?: string, h = 1.45) => {
    sl.addShape(p.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.12, fill: { color: "FFFFFF" }, line: { color: C.line, width: 0.75 } });
    if (color) sl.addShape(p.ShapeType.rect, { x: x + 0.22, y: y + (h < 1.2 ? 0.1 : 0.2), w: 0.5, h: 0.05, fill: { color }, line: noLine(color) });
    // Fagoo irraa akka dubbifamuuf: qubee guddaa fi halluu dukkanaa'aa
    const big = h > 1.2 && w > 2.2, tall = !big && h >= 1.45; // tall: tile dheeraa fi dhiphaa (barreeffamni sarara 2)
    const short = !big && !tall && h < 1.2; // tile gabaabaa (fuula bal'ina KPI): yaadannoo malee
    const ly = y + (short ? 0.2 : 0.25), labH = big ? 0.32 : short ? 0.42 : 0.44, valY = ly + labH + 0.02, noteH = tall ? 0.42 : big ? 0.3 : 0.22;
    sl.addText(label, { x: x + 0.16, y: ly, w: w - 0.26, h: labH, fontFace: F.body, fontSize: big ? 15 : 13, bold: true, color: C.ink, valign: "top", margin: 0, fit: "shrink" });
    sl.addText(value, { x: x + 0.16, y: valY, w: w - 0.26, h: big ? 0.55 : 0.4, fontFace: F.head, fontSize: big ? 32 : 24, bold: true, color: C.ink, valign: "top", margin: 0, fit: "shrink" });
    if (note && !short) sl.addText(note, { x: x + 0.16, y: y + h - noteH - 0.05, w: w - 0.26, h: noteH, fontFace: F.body, fontSize: big ? 14 : 12, bold: true, color: C.axis, valign: "bottom", margin: 0, fit: "shrink" });
  };

  /** Hubannoo (insight) tarreeffama. */
  const insights = (sl: Slide, x: number, y: number, w: number, h: number, head: string, pts: string[]) => {
    // Sanduuqa cimaa: bakka duubaa teal dukkanaa'aa, barreeffama adii, akka fagoo irraa mul'atuuf
    sl.addShape(p.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.12, fill: { color: C.box }, line: noLine(C.box) });
    const cmp = h < 1.4; // sanduuqa gabaabaa: mata duree xiqqoo
    sl.addShape(p.ShapeType.rect, { x: x + 0.25, y: y + (cmp ? 0.47 : 0.6), w: 0.9, h: 0.06, fill: { color: C.boxAccent }, line: noLine(C.boxAccent) });
    sl.addText(head, { x: x + 0.25, y: y + (cmp ? 0.08 : 0.13), w: w - 0.5, h: cmp ? 0.36 : 0.45, fontFace: F.head, fontSize: cmp ? 18 : 22, bold: true, color: "FFFFFF", margin: 0, fit: "shrink" });
    // Auto-fit: qubee guddaa (≤ 24 pt, ≥ 14 pt) kan qabxiiwwan hunda sanduuqa keessatti galchu; fit "shrink" akka eegumsaatti
    const bw = w - 0.5, bh = h - (cmp ? 0.66 : 0.9);
    const { fs, cols: [shown] } = fitBullets(pts, bw, bh, cmp ? 20 : 24, 14, (f) => Math.round(f * 0.4));
    sl.addText(shown.length ? shown.map((x2) => ({ text: x2, options: { bullet: { indent: 14 }, breakLine: true, paraSpaceAfter: Math.round(fs * 0.4) } })) : t("ppt.none"),
      { x: x + 0.25, y: y + (cmp ? 0.6 : 0.78), w: bw, h: bh, fontFace: F.body, fontSize: fs, bold: true, color: "FFFFFF", valign: "top", margin: 0, fit: "shrink" });
  };

  /** Hubannoo sarara bal'aa (gadi fuulaa): mata duree bitaa, qabxiiwwan mirgaa. */
  const insightsStrip = (sl: Slide, x: number, y: number, w: number, h: number, head: string, pts: string[]) => {
    sl.addShape(p.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.1, fill: { color: C.box }, line: noLine(C.box) });
    const hw = STRIP_HEAD;
    sl.addText(head, { x: x + 0.2, y, w: hw - 0.2, h: h - 0.12, fontFace: F.head, fontSize: 19, bold: true, color: "FFFFFF", valign: "middle", margin: 0, fit: "shrink" });
    sl.addShape(p.ShapeType.rect, { x: x + 0.2, y: y + h - 0.16, w: 0.9, h: 0.06, fill: { color: C.boxAccent }, line: noLine(C.boxAccent) });
    const bx = x + hw + 0.1, bw = w - hw - 0.3, bh = h - 0.14;
    // Auto-fit: qubee guddaa (≤ 22 pt, ≥ 14 pt) kan qabxiiwwan hunda sarara kana keessatti galchu; qabxiiwwan
    // baay'ee yoo ta'an kolomii lamatti qoodamu. fit "shrink" akka eegumsaatti (PowerPoint).
    const { fs, cols, cw } = fitBullets(pts, bw, bh, 22, 14, STRIP_GAP, 2);
    const para = (q: string[]) => q.map((x2) => ({ text: x2, options: { bullet: { indent: 14 }, breakLine: true, paraSpaceAfter: STRIP_GAP(fs) } }));
    if (!pts.length) sl.addText(t("ppt.none"), { x: bx, y: y + 0.06, w: bw, h: h - 0.12, fontFace: F.body, fontSize: fs, bold: true, color: "FFFFFF", valign: "middle", margin: 0 });
    cols.forEach((q, c) => sl.addText(para(q), { x: bx + c * (cw + 0.35), y: y + 0.06, w: cw, h: h - 0.12, fontFace: F.body, fontSize: fs, bold: true, color: "FFFFFF", valign: "middle", margin: 0, fit: "shrink" }));
  };
  /** Dheerina sarara Hubannoo (inch) qabxiiwwan hunda qubee `fs` irratti galchuuf barbaachisu. */
  const stripNeed = (w: number, pts: string[], fs: number) => bulletsNeed(pts, fs, w - STRIP_HEAD - 0.3, STRIP_GAP(fs), 2) + 0.16;

  const sumBar = (x: Summary, link?: number): Bar => ({ label: x.name, value: x.avgTd, band: x.band, annual: x.avgAnnual, right: `${x.reported}/${x.expected}`, link });
  const barsSub = (first: string) => `${first} · ${t("dash.col.avg_annual")} · ${t("ppt.right_reported")}`;

  // ---- Hubannoo ofumaan (seerota irratti hundaa'e) ----
  const sectorInsights = (sec: Summary, gs: Group[]): string[] => {
    const out: string[] = [];
    const vals = byVal(gs, (g) => kt(g)?.pctTd ?? null);
    const met = vals.filter((g) => kt(g)!.pctTd! >= target).length;
    out.push(t("ppt.in_headline", { avg: fmtPct(sec.avgTd) || "–", band: sec.band?.name ?? "–", met, total: gs.length, target: fmtPct(target) }));
    if (vals.length) out.push(t("ppt.in_best", { code: vals[0].code, name: clip(vals[0].kpiName, 40), pct: fmtPct(kt(vals[0])!.pctTd) }));
    const risk = vals.filter((g) => kt(g)!.pctTd! < riskMin);
    if (risk.length) {
      const worst = risk[risk.length - 1];
      const wt = kt(worst)!;
      const gap = wt.planTd !== null && wt.actual !== null ? wt.planTd - wt.actual : null;
      out.push(t("ppt.in_worst", { code: worst.code, name: clip(worst.kpiName, 40), pct: fmtPct(wt.pctTd), gap: gap !== null && gap > 0 ? fmtNum(gap) : "–", unit: worst.unit ?? "" }));
    }
    const rows = gs.flatMap((g) => g.rows);
    const locs = new Map<string, number[]>();
    for (const r of rows) if (r.pctTd !== null) { const a = locs.get(r.locationName) ?? []; a.push(r.pctTd); locs.set(r.locationName, a); }
    const lag = [...locs.entries()].map(([k, a]) => [k, a.reduce((x2, y2) => x2 + y2, 0) / a.length] as const).filter(([, v]) => v < riskMin).sort((a, b) => a[1] - b[1]);
    if (lag.length) out.push(t("ppt.in_lagging", { list: lag.slice(0, 3).map(([k, v]) => `${k} (${fmtPct(v)})`).join(", "), pct: fmtPct(riskMin) }));
    if (sec.missing || sec.flagged) out.push(t("ppt.in_quality", { missing: sec.missing, flagged: sec.flagged }));
    if (risk.length) out.push(t("ppt.in_action", { list: risk.slice(-3).reverse().map((g) => g.code).join(", ") }));
    else if (vals.length && met === vals.length) out.push(t("ppt.in_keep"));
    return out;
  };

  // 1. Fuula mata duree
  {
    const sl = p.addSlide(); page++;
    sl.background = { color: "FFFFFF" };
    sl.addShape(p.ShapeType.rect, { x: 8.55, y: 0, w: W - 8.55, h: H, fill: { color: C.accent }, line: noLine(C.accent) });
    flag(sl, 0.8, 0.75, 1.5);
    if (s.banner_top) sl.addText(s.banner_top, { x: 0.8, y: 1.95, w: 7.3, h: 0.5, fontFace: F.body, fontSize: 11, color: C.muted, margin: 0 });
    sl.addText(title, { x: 0.8, y: 2.55, w: 7.4, h: 1.5, fontFace: F.head, fontSize: 40, bold: true, color: C.title, valign: "top", margin: 0, fit: "shrink" });
    sl.addShape(p.ShapeType.rect, { x: 0.8, y: 4.2, w: 1.2, h: 0.06, fill: { color: C.red }, line: noLine(C.red) });
    sl.addText(org, { x: 0.8, y: 4.45, w: 7.3, h: 0.5, fontFace: F.head, fontSize: 20, color: C.ink, margin: 0 });
    sl.addText(d.period, { x: 0.8, y: 5.0, w: 7.3, h: 0.7, fontFace: F.body, fontSize: 12, color: C.muted, valign: "top", margin: 0 });
    sl.addText(t("ppt.generated", { date: d.generatedAt.toISOString().slice(0, 10) }), { x: 0.8, y: 6.7, w: 7.3, h: 0.3, fontFace: F.body, fontSize: 9.5, color: C.muted, margin: 0 });
    const stats: [string, string, number | undefined][] = [
      [String(d.bySector.length), t("ppt.stat_sectors"), overview ? P.secCmp : P.title + 1],
      [String(d.byLocation.length), t("ppt.stat_locations"), overview ? P.locCmp : P.loc.get(locSorted[0]?.id ?? -1)],
      [String(d.groups.length), t("ppt.stat_kpis"), overview ? P.summary : P.title + 1],
      [fmtPct(d.total?.avgTd ?? null) || "–", t("dash.tile_avg_td"), overview ? P.summary : undefined],
    ];
    stats.forEach(([v, l, link], i) => {
      const y = 1.05 + i * 1.45;
      sl.addText(v, { x: 9.15, y, w: 3.7, h: 0.75, fontFace: F.head, fontSize: 36, bold: true, color: "FFFFFF", margin: 0 });
      sl.addText(l, { x: 9.15, y: y + 0.72, w: 3.7, h: 0.35, fontFace: F.body, fontSize: 12, color: "C9CED4", margin: 0 });
      hot(sl, 9.0, y, 3.9, 1.15, link, l);
    });
    if (s.banner_right) sl.addText(s.banner_right, { x: 9.15, y: 6.7, w: 3.7, h: 0.3, fontFace: F.body, fontSize: 9.5, color: "C9CED4", margin: 0 });
  }

  // 2–8: fuulota cuunfaa (yoo ppt_overview_slides = 1 qofa)
  if (overview) {
  // 2. Akkaataa itti dubbisan + qabiyyee
  {
    const sl = content(t("ppt.over_howto"), t("ppt.howto_title"));
    sl.addText(t("ppt.howto_measure"), { x: 0.55, y: 1.9, w: 6.6, h: 0.35, fontFace: F.head, fontSize: 14, bold: true, color: C.ink, margin: 0 });
    sl.addText(t("rep.footnote"), { x: 0.55, y: 2.3, w: 6.6, h: 1.3, fontFace: F.body, fontSize: 11, color: C.ink, valign: "top", margin: 0, fit: "shrink" });
    sl.addText(t("ppt.howto_bands"), { x: 0.55, y: 3.7, w: 6.6, h: 0.35, fontFace: F.head, fontSize: 14, bold: true, color: C.ink, margin: 0 });
    sortedBands.forEach((b, i) => {
      const y = 4.12 + i * 0.42, next = sortedBands[i - 1];
      sl.addShape(p.ShapeType.roundRect, { x: 0.55, y: y + 0.06, w: 0.2, h: 0.2, rectRadius: 0.03, fill: { color: hex(b.color, C.none) }, line: noLine(hex(b.color, C.none)) });
      sl.addText([{ text: b.name + "  ", options: { bold: true } }, { text: next ? `${fmtPct(b.minPct)} – ${fmtPct(next.minPct)}` : `≥ ${fmtPct(b.minPct)}`, options: { color: C.muted } }],
        { x: 0.9, y, w: 6, h: 0.32, fontFace: F.body, fontSize: 11.5, color: C.ink, margin: 0 });
    });
    const ty = 4.12 + sortedBands.length * 0.42 + 0.1;
    sl.addShape(p.ShapeType.line, { x: 0.6, y: ty + 0.16, w: 0.5, h: 0, line: { color: C.ink, width: 1.25, dashType: "dash" } });
    sl.addText(t("ppt.howto_target", { pct: fmtPct(target) }), { x: 1.25, y: ty, w: 5.9, h: 0.32, fontFace: F.body, fontSize: 11, color: C.ink, margin: 0 });
    if (withDetails) sl.addText("☞ " + t("ppt.howto_click"), { x: 0.55, y: ty + 0.45, w: 6.6, h: 0.6, fontFace: F.body, fontSize: 11, italic: true, color: C.link, valign: "top", margin: 0, fit: "shrink" });
    const cx = 7.7, cw = W - 0.55 - cx;
    sl.addShape(p.ShapeType.roundRect, { x: cx, y: 1.9, w: cw, h: 4.9, rectRadius: 0.12, fill: { color: C.soft }, line: noLine(C.soft) });
    sl.addText(t("ppt.contents"), { x: cx + 0.3, y: 2.05, w: cw - 0.6, h: 0.35, fontFace: F.head, fontSize: 14, bold: true, color: C.ink, margin: 0 });
    const toc: [string, number][] = [[t("ppt.summary_title"), P.summary], [t("ppt.sector_compare"), P.secCmp], [t("ppt.location_compare"), P.locCmp],
      ...[...P.sector.entries()].map(([id, sn]) => [d.bySector.find((x) => x.id === id)!.name, sn] as [string, number]), [t("ppt.quality_title"), P.quality]];
    const rh = Math.min(0.3, 4.2 / toc.length);
    toc.forEach(([label, sn], i) => {
      const y = 2.5 + i * rh;
      sl.addText([{ text: label, options: { color: C.link, hyperlink: { slide: sn, tooltip: label } } }], { x: cx + 0.3, y, w: cw - 1.1, h: rh, fontFace: F.body, fontSize: rh < 0.26 ? 9.5 : 11, valign: "middle", margin: 0 });
      sl.addText(String(sn), { x: cx + cw - 0.8, y, w: 0.5, h: rh, fontFace: F.body, fontSize: 10, color: C.muted, align: "right", valign: "middle", margin: 0 });
    });
  }

  // 3. Cuunfaa waliigalaa
  {
    const sl = content(t("ppt.over_summary"), t("ppt.summary_title"), d.period);
    const tt = d.total;
    const tw = (W - 1.1 - 0.3 * 3) / 4;
    tile(sl, 0.55, 1.95, tw, t("dash.tile_completeness"), fmtPct(tt?.completeness ?? null) || "–", tt ? `${tt.reported} / ${tt.expected}` : "", "1F8A4C");
    tile(sl, 0.55 + (tw + 0.3), 1.95, tw, t("dash.tile_avg_td"), fmtPct(tt?.avgTd ?? null) || "–", tt?.band?.name ?? "", hex(tt?.band?.color, C.none));
    tile(sl, 0.55 + 2 * (tw + 0.3), 1.95, tw, t("dash.tile_avg_annual"), fmtPct(tt?.avgAnnual ?? null) || "–", "", "1F8A4C");
    tile(sl, 0.55 + 3 * (tw + 0.3), 1.95, tw, t("dash.col.flagged"), String(tt?.flagged ?? 0), `${t("dash.col.missing")}: ${tt?.missing ?? 0}`, C.red);
    hot(sl, 0.55 + 3 * (tw + 0.3), 1.95, tw, 1.45, P.quality, t("ppt.quality_title"));

    sl.addText(t("ppt.band_split"), { x: 0.55, y: 3.75, w: 6, h: 0.35, fontFace: F.head, fontSize: 15, bold: true, color: C.ink, margin: 0 });
    const counts = sortedBands.map((b) => tt?.bands[b.id] ?? 0);
    const totalN = counts.reduce((a, b) => a + b, 0) || 1;
    let cx = 0.55; const bw = 6.0;
    sortedBands.forEach((b, i) => {
      const w = (counts[i] / totalN) * bw;
      if (w > 0) sl.addShape(p.ShapeType.rect, { x: cx, y: 4.25, w: Math.max(w - 0.03, 0.02), h: 0.42, fill: { color: hex(b.color, C.none) }, line: noLine(hex(b.color, C.none)) });
      cx += w;
    });
    sortedBands.forEach((b, i) => {
      const y = 4.9 + i * 0.42;
      sl.addShape(p.ShapeType.roundRect, { x: 0.55, y: y + 0.08, w: 0.18, h: 0.18, rectRadius: 0.03, fill: { color: hex(b.color, C.none) }, line: noLine(hex(b.color, C.none)) });
      sl.addText(b.name, { x: 0.85, y, w: 2.8, h: 0.34, fontFace: F.body, fontSize: 12, color: C.ink, margin: 0 });
      sl.addText(`${counts[i]}`, { x: 3.7, y, w: 1, h: 0.34, fontFace: F.body, fontSize: 12, bold: true, color: C.ink, align: "right", margin: 0 });
      sl.addText(fmtPct(counts[i] / totalN), { x: 4.75, y, w: 1.8, h: 0.34, fontFace: F.body, fontSize: 11, color: C.muted, align: "right", margin: 0 });
    });
    sl.addText(t("ppt.band_note"), { x: 0.55, y: 4.9 + sortedBands.length * 0.42 + 0.05, w: 6.2, h: 0.5, fontFace: F.body, fontSize: 9.5, italic: true, color: C.muted, valign: "top", margin: 0, fit: "shrink" });

    const vs = byVal(d.bySector, (x) => x.avgTd), vl = byVal(d.byLocation, (x) => x.avgTd);
    const pts: string[] = [];
    if (tt) pts.push(t("ppt.pt_overall", { avg: fmtPct(tt.avgTd), band: tt.band?.name ?? "–", reported: tt.reported, expected: tt.expected }));
    if (vs.length) pts.push(t("ppt.pt_best_sector", { name: vs[0].name, pct: fmtPct(vs[0].avgTd) }));
    if (vs.length > 1) pts.push(t("ppt.pt_low_sector", { name: vs[vs.length - 1].name, pct: fmtPct(vs[vs.length - 1].avgTd) }));
    if (vl.length) pts.push(t("ppt.pt_best_location", { name: vl[0].name, pct: fmtPct(vl[0].avgTd) }));
    if (vl.length > 1) pts.push(t("ppt.pt_low_location", { name: vl[vl.length - 1].name, pct: fmtPct(vl[vl.length - 1].avgTd) }));
    const met = d.groups.filter((g) => (kt(g)?.pctTd ?? -1) >= target).length;
    pts.push(t("ppt.pt_kpis_met", { n: met, total: d.groups.length, pct: fmtPct(target) }));
    const riskSec = vs.filter((x) => x.avgTd! < riskMin).map((x) => x.name);
    if (riskSec.length) pts.push(t("ppt.pt_risk_sectors", { list: riskSec.slice(0, 4).join(", "), pct: fmtPct(riskMin) }));
    insights(sl, 7.3, 3.75, W - 0.55 - 7.3, 3.05, t("ppt.key_points"), pts);
  }

  // 4. Damee wal bira qabuu
  for (const [i, part] of chunk(secSorted, perLoc).entries()) {
    const sl = content(t("ppt.over_compare"), t("ppt.sector_compare") + (i ? ` (${i + 1})` : ""), barsSub(t("dash.col.avg_td")));
    legend(sl, 0.55, 1.8);
    bars(sl, part.map((x) => sumBar(x, P.sector.get(x.id))), 0.55, 2.25, W - 1.1, 4.6, 3.6);
  }

  // 5. Aanaalee wal bira qabuu (sadarkaan)
  for (const [i, part] of chunk(locSorted, perLoc).entries()) {
    const sl = content(t("ppt.over_compare"), t("ppt.location_compare") + (i ? ` (${i + 1})` : ""), barsSub(t("dash.col.avg_td")));
    legend(sl, 0.55, 1.8);
    bars(sl, part.map((x, j) => ({ ...sumBar(x, P.loc.get(x.id)), label: `${i * perLoc + j + 1}. ${x.name}` })), 0.55, 2.25, W - 1.1, 4.6, 3.6);
  }

  // 6. Damee tokkoon tokkoon (+ hubannoo)
  for (const sec of d.bySector) {
    const gs = secGroups.get(sec.id)!;
    if (!gs.length) continue;
    const ins = sectorInsights(sec, gs);
    for (const [i, part] of chunk(gs, perKpi).entries()) {
      const sl = content(t("ppt.over_sector"), sec.name + (i ? ` (${i + 1})` : ""), `${t("rep.chart_kpi")} · ${t("col.pct_td")} · ${t("col.pct_annual")} · ${t("ppt.right_reported")}`, { slide: P.secCmp, label: "← " + t("ppt.back_sectors") });
      legend(sl, 0.55, 1.8);
      bars(sl, part.map((g) => ({ label: clip(`${g.code} · ${g.kpiName}`, 58), sub: g.unit ?? undefined, value: kt(g)?.pctTd ?? null, band: kt(g)?.band ?? null, annual: kt(g)?.pctAnnual ?? null, right: kt(g) ? `${kt(g)!.reported}/${kt(g)!.expected}` : "", link: P.kpi.get(g.kpiId) })),
        0.55, 2.25, 7.75, 4.6, 3.3);
      const px = 8.5, pw = W - 0.55 - px;
      const hw = (pw - 0.15) / 2;
      tile(sl, px, 2.0, hw, t("dash.col.avg_td"), fmtPct(sec.avgTd) || "–", `${sec.band?.name ?? ""} · ${t("rep.tip_reported")} ${sec.reported}/${sec.expected}`, hex(sec.band?.color, C.none), 1.55);
      tile(sl, px + hw + 0.15, 2.0, hw, t("dash.col.avg_annual"), fmtPct(sec.avgAnnual) || "–", `${t("dash.col.flagged")} ${sec.flagged}`, "1F8A4C", 1.55);
      insights(sl, px, 3.7, pw, 3.15, t("ppt.insights"), ins);
    }
  }

  // 7. Qulqullina daataa
  {
    const sl = content(t("ppt.over_quality"), t("ppt.quality_title"), d.period, { slide: P.summary, label: "← " + t("ppt.back_summary") });
    const cnt = new Map<string, number>();
    for (const r of d.rows) for (const f of r.flags) cnt.set(f, (cnt.get(f) ?? 0) + 1);
    const head = (x: string, align: "left" | "right" = "left") => ({ text: x, options: { bold: true, fontSize: 14, color: "FFFFFF", fill: { color: C.th }, align, valign: "middle" as const } });
    const HR = 0.45; // mataa gabatee (14 pt)
    const ruleRows = d.rules.filter((r) => cnt.get(r.code)).map((r) => [r.code, clip(r.name, 70), { text: String(cnt.get(r.code)), options: { align: "right" as const } }]);
    sl.addText(t("ppt.quality_rules"), { x: 0.55, y: 1.85, w: 7, h: 0.35, fontFace: F.head, fontSize: 14, bold: true, color: C.ink, margin: 0 });
    sl.addTable([[head(t("ppt.col_rule")), head(t("dash.col.name")), head(t("ppt.col_count"), "right")], ...(ruleRows.length ? ruleRows : [[t("ppt.none"), "", ""]])] as PptxGenJS.TableRow[],
      { x: 0.55, y: 2.3, w: 7.2, colW: [0.9, 5.3, 1.0], fontFace: F.body, fontSize: 13, color: C.ink, border: { type: "solid", color: C.line, pt: 0.5 }, rowH: [HR, ...Array(Math.max(ruleRows.length, 1)).fill(0.36)], autoPage: false });
    const qy = 2.3 + HR + 0.36 * Math.max(ruleRows.length, 1) + 0.3;
    const advice = d.rules.filter((r) => cnt.get(r.code) && r.advice).slice(0, 4).map((r) => `${r.code}: ${r.advice}`);
    if (advice.length) insights(sl, 0.55, qy, 7.2, Math.min(6.85 - qy, 2.6), t("ppt.quality_advice"), advice);
    const miss = [...d.bySector].sort((a, b) => b.missing - a.missing).slice(0, 12)
      .map((x) => [clip(x.name, 34), { text: `${x.missing}`, options: { align: "right" as const } }, { text: fmtPct(x.completeness), options: { align: "right" as const } }]);
    sl.addText(t("ppt.quality_missing"), { x: 8.1, y: 1.85, w: 4.7, h: 0.35, fontFace: F.head, fontSize: 14, bold: true, color: C.ink, margin: 0 });
    sl.addTable([[head(t("col.sector")), head(t("dash.col.missing"), "right"), head(t("dash.tile_completeness"), "right")], ...miss] as PptxGenJS.TableRow[],
      { x: 8.1, y: 2.3, w: 4.68, colW: [1.9, 1.39, 1.39], fontFace: F.body, fontSize: 13, color: C.ink, border: { type: "solid", color: C.line, pt: 0.5 }, rowH: [0.75, ...miss.map(() => 0.36)], autoPage: false });
  }

  // 8. Xumura
  closing();
  }

  function closing() {
    const sl = p.addSlide(); page++;
    sl.background = { color: C.accent };
    flag(sl, W / 2 - 0.9, 1.6, 1.8);
    sl.addText(s.ppt_closing_title || t("ppt.closing_title"), { x: 1, y: 3.1, w: W - 2, h: 1, fontFace: F.head, fontSize: 40, bold: true, color: "FFFFFF", align: "center", margin: 0 });
    sl.addText(s.ppt_closing_text || t("ppt.closing_text"), { x: 1.5, y: 4.15, w: W - 3, h: 0.8, fontFace: F.body, fontSize: 14, color: "C9CED4", align: "center", margin: 0, fit: "shrink" });
    sl.addText(org, { x: 1, y: 5.6, w: W - 2, h: 0.4, fontFace: F.head, fontSize: 16, color: "FFFFFF", align: "center", margin: 0 });
    if (s.banner_top) sl.addText(s.banner_top, { x: 1, y: 6.05, w: W - 2, h: 0.35, fontFace: F.body, fontSize: 10, color: "C9CED4", align: "center", margin: 0 });
    if (overview && withDetails) sl.addText(t("ppt.appendix_note"), { x: 1, y: 6.6, w: W - 2, h: 0.3, fontFace: F.body, fontSize: 9.5, italic: true, color: "C9CED4", align: "center", margin: 0 });
  }

  // 9. Dabaleeyii: fuula bal'ina KPI tokkoon tokkoon
  if (withDetails) {
    for (const sec of d.bySector) {
      const gs = secGroups.get(sec.id)!;
      for (const [gi, g] of gs.entries()) {
        const tt = kt(g);
        const sl = content(`${t("ppt.over_detail")} · ${sec.name}`, clip(`${g.code} · ${g.kpiName}`, 70), [g.unit, t("col.pct_td") + ": " + (fmtPct(tt?.pctTd ?? null) || "–"), t("col.pct_annual") + ": " + (fmtPct(tt?.pctAnnual ?? null) || "–")].filter(Boolean).join(" · "),
          overview ? { slide: P.sector.get(sec.id)! + Math.floor(gi / perKpi), label: "← " + clip(sec.name, 22) }
            : base ? { url: `${base}/kpi/${g.kpiId}${d.query ?? ""}`, label: t("ppt.open_in_system") + " ↗" } : undefined);
        const tw = (W - 1.1 - 0.2 * 5) / 6;
        const tl: [string, string, string, string?][] = [
          [t("col.annual_plan"), fmtNum(tt?.annualPlan ?? null) || "–", ""],
          [t("col.plan_td"), fmtNum(tt?.planTd ?? null) || "–", ""],
          [t("col.actual"), fmtNum(tt?.actual ?? null) || "–", g.genderSplit && tt ? `${t("col.male")} ${fmtNum(tt.male) || "–"} · ${t("col.female")} ${fmtNum(tt.female) || "–"}` : ""],
          [t("col.pct_td"), fmtPct(tt?.pctTd ?? null) || "–", tt?.band?.name ?? "", hex(tt?.band?.color, C.none)],
          [t("col.pct_annual"), fmtPct(tt?.pctAnnual ?? null) || "–", ""],
          [t("rep.tip_reported"), tt ? `${tt.reported}/${tt.expected}` : "–", ""],
        ];
        tl.forEach(([l, v, nt, col], i) => tile(sl, 0.55 + i * (tw + 0.2), 1.78, tw, l, v, nt, col, 1.07));
        const rs = [...g.rows].sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));
        // Raawwii Aanaa / Waajjira tokkoon tokkoon (halluu adda addaa) + gabatee isaa.
        // Chart dhiphaa (bitaa) + gabatee bal'aa (mirgaa): bal'inni kolomii gabatee qabiyyee isaatiin (auto-fit) murtaa'a,
        // qubeen hanga danda'ametti guddaa (≤ 16 pt) akka fagoodhaa dubbifamuuf; bal'inni hafe chart'f kenname.
        const TY = 2.93, GAP = 0.25, SB = 6.9; // SY: sarara Hubannoo gadi fuulaa (dheerinni isaa qabxiiwwan irratti hundaa'a)
        const CH_MIN = 4.0, CH_MAX = 5.0; // bal'ina chart (inch)
        const byLoc = [...g.rows].sort((a, b) => a.lsort - b.lsort);
        // Lakkoofsa guddaa (≥ 100,000) qabxii malee, akka gabatee keessatti hin cabneef
        const big = (v: number | null) => (v !== null && Math.abs(v) >= 100000 ? fmtNum(Math.round(v)) : fmtNum(v)) || "–";
        const heads: [string, "left" | "right"][] = [[t("col.location"), "left"], [t("col.annual_plan"), "right"], [t("col.plan_td"), "right"], [t("col.actual"), "right"], [t("col.pct_td"), "right"], [t("col.pct_annual"), "right"]];
        const cells = byLoc.map((r) => [r.locationName, big(r.annualPlan), big(r.planTd), big(r.actual), fmtPct(r.pctTd) || "–", fmtPct(r.pctAnnual) || "–"]);
        const pts: string[] = [];
        const ok = rs.filter((r) => r.pctTd !== null);
        if (ok.length > 1) pts.push(t("ppt.kd_best", { name: ok[0].locationName, pct: fmtPct(ok[0].pctTd) }));
        if (ok.length > 1) pts.push(t("ppt.kd_low", { name: ok[ok.length - 1].locationName, pct: fmtPct(ok[ok.length - 1].pctTd) }));
        if (tt && tt.planTd !== null && tt.actual !== null) {
          const gap = tt.planTd - tt.actual;
          pts.push(gap > 0 ? t("ppt.kd_gap", { gap: fmtNum(gap), unit: g.unit ?? "" }) : t("ppt.kd_over", { gap: fmtNum(-gap), unit: g.unit ?? "" }));
        }
        if (g.genderSplit && tt && tt.male !== null && tt.female !== null && tt.male + tt.female > 0) pts.push(t("ppt.kd_gender", { pct: fmtPct(tt.female / (tt.male + tt.female)) }));
        const miss = rs.filter((r) => !r.reported).map((r) => r.locationName);
        if (miss.length) pts.push(t("ppt.kd_missing", { list: miss.join(", ") }));
        const flagged = rs.filter((r) => r.flags.length).map((r) => `${r.locationName} (${r.flags.join(", ")})`);
        if (flagged.length) pts.push(t("ppt.kd_flags", { list: flagged.slice(0, 4).join("; ") }));
        for (const r of rs.filter((x) => x.comment).slice(0, 2)) pts.push(`${r.locationName}: “${clip(r.comment!, 90)}”`);
        const tMaxW = W - 0.55 - (0.5 + CH_MIN + GAP), fitAt = (sy: number) => fitTable(heads.map((h) => h[0]), cells, tMaxW, sy - 0.08 - TY, [3, 4]);
        // Sarara Hubannoo: qabxiiwwan hunda 18 pt irratti galchuuf ni dheerata (0.85″ irraa hanga 2.1″), garuu
        // qubeen gabatee 14 pt (ykn kan duraan ture) gadi hin bu'u.
        const need = Math.min(2.1, stripNeed(W - 1.1, pts, 18));
        const tMin = Math.min(14, fitAt(6.0).fs);
        let SY = 6.0;
        while (SB - (SY - 0.05) < need && SY - 0.05 >= TY + 1.6 && fitAt(SY - 0.05).fs >= tMin) SY -= 0.05;
        const fit = fitAt(SY);
        // Bal'ina hafe: dura chart (hanga CH_MAX), kan hafe kolomii gabateetti qoodama
        const spare = W - 0.55 - (0.5 + CH_MIN + GAP) - fit.w;
        const chW = CH_MIN + Math.min(spare, CH_MAX - CH_MIN);
        const TX = 0.5 + chW + GAP, TW = W - 0.55 - TX;
        const { colW, names } = fit.layout(TW);
        sl.addText(t("ppt.by_location"), { x: 0.55, y: TY, w: chW, h: 0.3, fontFace: F.head, fontSize: 13, bold: true, color: C.ink, margin: 0 });
        const locItems: Bar[] = byLoc.map((r) => ({ label: r.locationName, value: r.pctAnnual, band: r.band, color: locColor(r.locationId), link: P.loc.get(r.locationId) }));
        // Maqaan aanaa column jalatti ≥ 14 pt hin gallu yoo ta'e, sarara toorbaa (maqaa bitaa, guddaa) fayyadami
        if (columnsFit(locItems, chW, 14)) columns(sl, locItems, 0.5, TY + 0.32, chW, SY - TY - 0.37);
        else locBars(sl, locItems, 0.55, TY + 0.4, chW - 0.05, SY - TY - 0.7);
        {
          const M = [0.03, 0.07, 0.03, 0.07]; // inch
          const th = (x: string, align: "left" | "right") => ({ text: x, options: { bold: true, fontSize: fit.hfs, color: "FFFFFF", fill: { color: C.th }, align, valign: "middle" as const, margin: M } });
          const cell = (x: string, extra: Record<string, unknown> = {}) => ({ text: x, options: { align: "right" as const, valign: "middle" as const, margin: M, ...extra } });
          const trows = byLoc.map((r, i) => [
            { text: [{ text: "■ ", options: { color: locColor(r.locationId) } }, { text: names[i] }], options: { valign: "middle" as const, margin: M } },
            cell(cells[i][1]), cell(cells[i][2]), cell(cells[i][3], { bold: true }),
            cell(cells[i][4], { color: hex(r.band?.color, C.ink), bold: true }), cell(cells[i][5]),
          ]);
          sl.addTable([heads.map(([h, a]) => th(h, a)), ...trows] as unknown as PptxGenJS.TableRow[],
            { x: TX, y: TY, w: TW, colW, fontFace: F.body, fontSize: fit.fs, color: C.ink, border: { type: "solid", color: C.line, pt: 0.5 }, rowH: [fit.hh, ...trows.map(() => fit.rh)], autoPage: false });
        }
        {
          insightsStrip(sl, 0.55, SY + 0.05, W - 1.1, SB - SY - 0.05, t("ppt.insights"), pts);
        }
        if (base && overview) linkBtn(sl, W - 0.55 - 2.6, 1.15, 2.6, t("ppt.open_in_system") + " ↗", { url: `${base}/kpi/${g.kpiId}${d.query ?? ""}`, tooltip: t("ppt.open_in_system") });
      }
    }
    // Fuula bal'ina aanaa
    for (const [li, loc] of locSorted.entries()) {
      const sl = content(t("ppt.over_detail_loc"), loc.name, `${t("dash.col.avg_td")}: ${fmtPct(loc.avgTd) || "–"} · ${t("dash.col.avg_annual")}: ${fmtPct(loc.avgAnnual) || "–"} · ${t("rep.tip_reported")}: ${loc.reported}/${loc.expected}`,
        overview ? { slide: P.locCmp + Math.floor(li / perLoc), label: "← " + t("ppt.back_locations") } : undefined);
      const rows = d.rows.filter((r) => r.locationId === loc.id);
      const secMap = new Map<number, { name: string; vals: number[] }>();
      for (const r of rows) { const e = secMap.get(r.sectorId) ?? { name: r.sectorName, vals: [] }; if (r.pctTd !== null) e.vals.push(r.pctTd); secMap.set(r.sectorId, e); }
      const secItems = [...secMap.entries()].map(([id, e]) => { const v = e.vals.length ? e.vals.reduce((a, b) => a + b, 0) / e.vals.length : null; return { label: e.name, value: v, band: bandOf(v), link: P.sector.get(id) } as Bar; })
        .sort((a, b) => (b.value ?? -1) - (a.value ?? -1)).slice(0, perLoc);
      legend(sl, 0.55, 1.8);
      bars(sl, secItems, 0.55, 2.25, 7.6, 4.6, 2.9);
      const okr = byVal(rows, (r) => r.pctTd);
      const pts: string[] = [];
      pts.push(t("ppt.ld_rank", { rank: li + 1, total: locSorted.length, pct: fmtPct(loc.avgTd) || "–", band: loc.band?.name ?? "–" }));
      const strong = okr.filter((r) => r.pctTd! >= goodMin).length, weak = okr.filter((r) => r.pctTd! < riskMin).length;
      pts.push(t("ppt.ld_split", { strong, weak, total: rows.length }));
      if (okr.length) pts.push(t("ppt.ld_best", { list: okr.slice(0, 3).map((r) => `${r.code} (${fmtPct(r.pctTd)})`).join(", ") }));
      if (okr.length > 3) pts.push(t("ppt.ld_low", { list: okr.slice(-3).reverse().map((r) => `${r.code} (${fmtPct(r.pctTd)})`).join(", ") }));
      if (loc.missing || loc.flagged) pts.push(t("ppt.in_quality", { missing: loc.missing, flagged: loc.flagged }));
      insights(sl, 8.5, 2.25, W - 0.55 - 8.5, 4.6, t("ppt.insights"), pts);
    }
  }

  if (!overview) closing();

  const out = await p.write({ outputType: "STREAM", compression: true });
  return out as Buffer;
}
