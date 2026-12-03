// PowerPoint gabaasaa ofumaan qopheessuu (pptxgenjs, server irratti, diskii malee).
// Barreeffamni hundi label (jechoota) irraa, qindaa'inni (halluu, qubee, baay'ina) qindaa'ina irraa dhufa.
import PptxGenJS from "pptxgenjs";
import type { Band, Group, Row, Rule, Summary } from "./calc";
import type { TFn } from "./i18n";
import { fmtPct } from "./format";

type Slide = PptxGenJS.Slide;

export type DeckInput = {
  t: TFn;
  s: Record<string, string>; // qindaa'ina
  period: string; // "Bara Baajataa 2019 | Ji'a 5 – Sadaasa (hanga ammaa) | …"
  groups: Group[];
  rows: Row[];
  bySector: Summary[];
  byLocation: Summary[];
  total: Summary | null;
  bands: Band[];
  rules: Rule[];
  generatedAt: Date;
};

const W = 13.333, H = 7.5;
const hex = (c: string | undefined | null, d: string) => (c || d).replace("#", "").toUpperCase();
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) && v !== "" ? n : d; };
const chunk = <T,>(a: T[], n: number): T[][] => { const o: T[][] = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o.length ? o : [[]]; };

type Bar = { label: string; sub?: string; value: number | null; band: Band | null; right?: string };

export async function buildDeck(d: DeckInput): Promise<Buffer> {
  const { t, s } = d;
  const C = {
    ink: hex(s.ppt_color_ink, "1D2329"), muted: hex(s.ppt_color_muted, "6B7480"), line: hex(s.ppt_color_line, "E5E8EC"),
    soft: hex(s.ppt_color_soft, "F4F6F8"), accent: hex(s.ppt_color_accent, "1D2329"),
    red: hex(s.ppt_flag_top, "D52B1E"), black: hex(s.ppt_flag_bottom, "111111"), green: hex(s.ppt_flag_tree, "1E7B34"), none: "C4CAD1",
  };
  const F = { head: s.ppt_font_head || "Georgia", body: s.ppt_font_body || "Calibri" };
  const perKpi = Math.max(4, num(s.ppt_kpis_per_slide, 10));
  const perLoc = Math.max(4, num(s.ppt_locations_per_slide, 14));
  const target = num(s.report_chart_target, 1);
  const cmax = Math.max(num(s.report_chart_max, 1.5), target * 1.05);
  const org = s.org_name || "";
  const title = s.ppt_title || t("ppt.title");

  const p = new PptxGenJS();
  p.layout = "LAYOUT_WIDE";
  p.author = org; p.company = org; p.title = `${title} – ${d.period}`;
  p.theme = { headFontFace: F.head, bodyFontFace: F.body };

  let page = 0;
  const flag = (sl: Slide, x: number, y: number, w: number) => {
    const h = w * (40 / 60), b = h / 3;
    sl.addShape(p.ShapeType.rect, { x, y, w, h: b, fill: { color: C.red }, line: { color: C.red, width: 0 } });
    sl.addShape(p.ShapeType.rect, { x, y: y + b, w, h: b, fill: { color: "FFFFFF" }, line: { color: "FFFFFF", width: 0 } });
    sl.addShape(p.ShapeType.rect, { x, y: y + 2 * b, w, h: b, fill: { color: C.black }, line: { color: C.black, width: 0 } });
    const k = w / 60;
    sl.addShape(p.ShapeType.rect, { x: x + 29 * k, y: y + 18 * k, w: 2 * k, h: 7 * k, fill: { color: C.green }, line: { color: C.green, width: 0 } });
    sl.addShape(p.ShapeType.ellipse, { x: x + 23 * k, y: y + 13 * k, w: 14 * k, h: 8 * k, fill: { color: C.green }, line: { color: C.green, width: 0 } });
    sl.addShape(p.ShapeType.ellipse, { x: x + 21.5 * k, y: y + 16 * k, w: 7 * k, h: 4.8 * k, fill: { color: C.green }, line: { color: C.green, width: 0 } });
    sl.addShape(p.ShapeType.ellipse, { x: x + 31.5 * k, y: y + 16 * k, w: 7 * k, h: 4.8 * k, fill: { color: C.green }, line: { color: C.green, width: 0 } });
    sl.addShape(p.ShapeType.rect, { x, y, w, h, fill: { type: "none" } as never, line: { color: C.line, width: 0.5 } });
  };

  /** Fuula qabiyyee: mata duree, sarara bandii, miila. */
  const content = (over: string, ttl: string, sub?: string) => {
    const sl = p.addSlide();
    page++;
    sl.background = { color: "FFFFFF" };
    flag(sl, 0.55, 0.42, 0.66);
    sl.addText(over.toUpperCase(), { x: 1.4, y: 0.33, w: 9, h: 0.3, fontFace: F.body, fontSize: 10, color: C.muted, charSpacing: 1.5, margin: 0 });
    sl.addText(ttl, { x: 1.4, y: 0.6, w: 11.4, h: 0.55, fontFace: F.head, fontSize: 24, bold: true, color: C.ink, margin: 0, fit: "shrink" });
    if (sub) sl.addText(sub, { x: 1.4, y: 1.13, w: 11.4, h: 0.3, fontFace: F.body, fontSize: 11, color: C.muted, margin: 0 });
    sl.addShape(p.ShapeType.rect, { x: 0, y: 1.55, w: W, h: 0.035, fill: { color: C.red }, line: { color: C.red, width: 0 } });
    sl.addShape(p.ShapeType.rect, { x: 0, y: 1.6, w: W, h: 0.035, fill: { color: C.black }, line: { color: C.black, width: 0 } });
    sl.addShape(p.ShapeType.line, { x: 0.55, y: 7.0, w: W - 1.1, h: 0, line: { color: C.line, width: 0.75 } });
    sl.addText(`${org}  ·  ${d.period}`, { x: 0.55, y: 7.05, w: 10.5, h: 0.3, fontFace: F.body, fontSize: 9, color: C.muted, margin: 0 });
    sl.addText(String(page), { x: W - 1.55, y: 7.05, w: 1, h: 0.3, fontFace: F.body, fontSize: 9, color: C.muted, align: "right", margin: 0 });
    return sl;
  };

  const legend = (sl: Slide, x: number, y: number) => {
    let cx = x;
    for (const b of d.bands) {
      sl.addShape(p.ShapeType.roundRect, { x: cx, y: y + 0.07, w: 0.14, h: 0.14, rectRadius: 0.03, fill: { color: hex(b.color, C.none) }, line: { color: hex(b.color, C.none), width: 0 } });
      const txt = `${b.name} ≥ ${fmtPct(b.minPct)}`;
      sl.addText(txt, { x: cx + 0.2, y, w: 2, h: 0.28, fontFace: F.body, fontSize: 9.5, color: C.ink, margin: 0 });
      cx += 0.35 + txt.length * 0.075;
    }
    sl.addShape(p.ShapeType.rect, { x: cx, y: y + 0.03, w: 0.025, h: 0.22, fill: { color: C.ink }, line: { color: C.ink, width: 0 } });
    sl.addText(`${t("rep.target")} ${fmtPct(target)}`, { x: cx + 0.08, y, w: 2, h: 0.28, fontFace: F.body, fontSize: 9.5, color: C.ink, margin: 0 });
  };

  /** Sarara (bar) toorbaan: maqaa | sarara | gatii. */
  const bars = (sl: Slide, items: Bar[], x: number, y: number, w: number, h: number, labelW: number) => {
    const n = Math.max(items.length, 1);
    const rowH = Math.min(h / n, 0.55);
    const valW = 0.85, rightW = items.some((i) => i.right) ? 0.8 : 0;
    const tx = x + labelW + 0.15, tw = w - labelW - 0.15 - valW - rightW;
    const bh = Math.min(rowH * 0.42, 0.22);
    const tgX = tx + (Math.min(target, cmax) / cmax) * tw;
    items.forEach((it, i) => {
      const ry = y + i * rowH;
      if (i % 2 === 1) sl.addShape(p.ShapeType.rect, { x, y: ry, w, h: rowH, fill: { color: "FAFBFC" }, line: { color: "FAFBFC", width: 0 } });
      const fs = rowH < 0.4 ? 9.5 : 11;
      sl.addText(
        it.sub ? [{ text: it.label, options: { fontSize: fs, color: C.ink, breakLine: true } }, { text: it.sub, options: { fontSize: fs - 2, color: C.muted } }] : it.label,
        { x, y: ry, w: labelW, h: rowH, fontFace: F.body, fontSize: fs, color: C.ink, valign: "middle", margin: [0, 4, 0, 0], fit: "shrink" },
      );
      const by = ry + (rowH - bh) / 2;
      sl.addShape(p.ShapeType.line, { x: tx, y: by + bh, w: tw, h: 0, line: { color: C.line, width: 0.5 } });
      if (it.value === null) {
        sl.addText(t("rep.no_data"), { x: tx, y: ry, w: tw, h: rowH, fontFace: F.body, fontSize: 9, italic: true, color: C.muted, valign: "middle", margin: 0 });
      } else {
        const bw = Math.max(0.03, (Math.max(0, Math.min(it.value, cmax)) / cmax) * tw);
        const col = hex(it.band?.color, C.none);
        sl.addShape(p.ShapeType.rect, { x: tx, y: by, w: bw, h: bh, fill: { color: col }, line: { color: col, width: 0 } });
      }
      sl.addText(it.value === null ? "–" : fmtPct(it.value), { x: tx + tw, y: ry, w: valW, h: rowH, fontFace: F.body, fontSize: fs, bold: true, color: C.ink, align: "right", valign: "middle", margin: 0 });
      if (it.right) sl.addText(it.right, { x: tx + tw + valW, y: ry, w: rightW, h: rowH, fontFace: F.body, fontSize: fs - 1.5, color: C.muted, align: "right", valign: "middle", margin: 0 });
    });
    sl.addShape(p.ShapeType.line, { x: tgX, y: y - 0.05, w: 0, h: n * rowH + 0.1, line: { color: C.ink, width: 1.25, dashType: "dash" } });
  };

  const tile = (sl: Slide, x: number, y: number, w: number, label: string, value: string, note: string, color?: string) => {
    sl.addShape(p.ShapeType.roundRect, { x, y, w, h: 1.45, rectRadius: 0.12, fill: { color: "FFFFFF" }, line: { color: C.line, width: 0.75 } });
    if (color) sl.addShape(p.ShapeType.rect, { x: x + 0.25, y: y + 0.22, w: 0.5, h: 0.05, fill: { color }, line: { color, width: 0 } });
    sl.addText(label, { x: x + 0.25, y: y + 0.3, w: w - 0.5, h: 0.3, fontFace: F.body, fontSize: 10.5, color: C.muted, margin: 0 });
    sl.addText(value, { x: x + 0.25, y: y + 0.58, w: w - 0.5, h: 0.5, fontFace: F.head, fontSize: 26, bold: true, color: C.ink, margin: 0 });
    sl.addText(note, { x: x + 0.25, y: y + 1.07, w: w - 0.5, h: 0.25, fontFace: F.body, fontSize: 9.5, color: C.muted, margin: 0 });
  };

  const sumBar = (x: Summary): Bar => ({ label: x.name, value: x.avgTd, band: x.band, right: `${x.reported}/${x.expected}` });
  const valued = (a: Summary[]) => a.filter((x) => x.avgTd !== null).sort((a2, b2) => b2.avgTd! - a2.avgTd!);

  // 1. Fuula mata duree
  {
    const sl = p.addSlide(); page++;
    sl.background = { color: "FFFFFF" };
    sl.addShape(p.ShapeType.rect, { x: 8.55, y: 0, w: W - 8.55, h: H, fill: { color: C.accent }, line: { color: C.accent, width: 0 } });
    flag(sl, 0.8, 0.75, 1.5);
    if (s.banner_top) sl.addText(s.banner_top, { x: 0.8, y: 1.95, w: 7.3, h: 0.5, fontFace: F.body, fontSize: 11, color: C.muted, margin: 0 });
    sl.addText(title, { x: 0.8, y: 2.55, w: 7.4, h: 1.5, fontFace: F.head, fontSize: 38, bold: true, color: C.ink, valign: "top", margin: 0, fit: "shrink" });
    sl.addShape(p.ShapeType.rect, { x: 0.8, y: 4.2, w: 1.2, h: 0.06, fill: { color: C.red }, line: { color: C.red, width: 0 } });
    sl.addText(org, { x: 0.8, y: 4.45, w: 7.3, h: 0.5, fontFace: F.head, fontSize: 20, color: C.ink, margin: 0 });
    sl.addText(d.period, { x: 0.8, y: 5.0, w: 7.3, h: 0.7, fontFace: F.body, fontSize: 12, color: C.muted, valign: "top", margin: 0 });
    sl.addText(t("ppt.generated", { date: d.generatedAt.toISOString().slice(0, 10) }), { x: 0.8, y: 6.7, w: 7.3, h: 0.3, fontFace: F.body, fontSize: 9.5, color: C.muted, margin: 0 });
    const stats: [string, string][] = [
      [String(d.bySector.length), t("ppt.stat_sectors")],
      [String(d.byLocation.length), t("ppt.stat_locations")],
      [String(d.groups.length), t("ppt.stat_kpis")],
      [fmtPct(d.total?.avgTd ?? null) || "–", t("dash.tile_avg_td")],
    ];
    stats.forEach(([v, l], i) => {
      const y = 1.05 + i * 1.45;
      sl.addText(v, { x: 9.15, y, w: 3.7, h: 0.75, fontFace: F.head, fontSize: 36, bold: true, color: "FFFFFF", margin: 0 });
      sl.addText(l, { x: 9.15, y: y + 0.72, w: 3.7, h: 0.35, fontFace: F.body, fontSize: 12, color: "C9CED4", margin: 0 });
    });
    if (s.banner_right) sl.addText(s.banner_right, { x: 9.15, y: 6.7, w: 3.7, h: 0.3, fontFace: F.body, fontSize: 9.5, color: "C9CED4", margin: 0 });
  }

  // 2. Cuunfaa waliigalaa
  {
    const sl = content(t("ppt.over_summary"), t("ppt.summary_title"), d.period);
    const tt = d.total;
    const tw = (W - 1.1 - 0.3 * 3) / 4;
    tile(sl, 0.55, 1.95, tw, t("dash.tile_completeness"), fmtPct(tt?.completeness ?? null) || "–", tt ? `${tt.reported} / ${tt.expected}` : "", "1F8A4C");
    tile(sl, 0.55 + (tw + 0.3), 1.95, tw, t("dash.tile_avg_td"), fmtPct(tt?.avgTd ?? null) || "–", tt?.band?.name ?? "", hex(tt?.band?.color, C.none));
    tile(sl, 0.55 + 2 * (tw + 0.3), 1.95, tw, t("dash.tile_avg_annual"), fmtPct(tt?.avgAnnual ?? null) || "–", "", "1F8A4C");
    tile(sl, 0.55 + 3 * (tw + 0.3), 1.95, tw, t("dash.col.flagged"), String(tt?.flagged ?? 0), `${t("dash.col.missing")}: ${tt?.missing ?? 0}`, C.red);

    // Raabsa haala (band)
    sl.addText(t("ppt.band_split"), { x: 0.55, y: 3.75, w: 6, h: 0.35, fontFace: F.head, fontSize: 15, bold: true, color: C.ink, margin: 0 });
    const counts = d.bands.map((b) => tt?.bands[b.id] ?? 0);
    const totalN = counts.reduce((a, b) => a + b, 0) || 1;
    let cx = 0.55; const bw = 6.0;
    d.bands.forEach((b, i) => {
      const w = (counts[i] / totalN) * bw;
      if (w > 0) sl.addShape(p.ShapeType.rect, { x: cx, y: 4.25, w: Math.max(w - 0.03, 0.02), h: 0.42, fill: { color: hex(b.color, C.none) }, line: { color: hex(b.color, C.none), width: 0 } });
      cx += w;
    });
    d.bands.forEach((b, i) => {
      const y = 4.9 + i * 0.42;
      sl.addShape(p.ShapeType.roundRect, { x: 0.55, y: y + 0.08, w: 0.18, h: 0.18, rectRadius: 0.03, fill: { color: hex(b.color, C.none) }, line: { color: hex(b.color, C.none), width: 0 } });
      sl.addText(b.name, { x: 0.85, y, w: 2.8, h: 0.34, fontFace: F.body, fontSize: 12, color: C.ink, margin: 0 });
      sl.addText(`${counts[i]}`, { x: 3.7, y, w: 1, h: 0.34, fontFace: F.body, fontSize: 12, bold: true, color: C.ink, align: "right", margin: 0 });
      sl.addText(fmtPct(counts[i] / totalN), { x: 4.75, y, w: 1.8, h: 0.34, fontFace: F.body, fontSize: 11, color: C.muted, align: "right", margin: 0 });
    });

    // Ergaa ijoo (ofumaan)
    const sx = 7.3, sw = W - 0.55 - sx;
    sl.addShape(p.ShapeType.roundRect, { x: sx, y: 3.75, w: sw, h: 3.0, rectRadius: 0.12, fill: { color: C.soft }, line: { color: C.soft, width: 0 } });
    sl.addText(t("ppt.key_points"), { x: sx + 0.3, y: 3.9, w: sw - 0.6, h: 0.35, fontFace: F.head, fontSize: 15, bold: true, color: C.ink, margin: 0 });
    const vs = valued(d.bySector), vl = valued(d.byLocation);
    const pts: string[] = [];
    if (vs.length) pts.push(t("ppt.pt_best_sector", { name: vs[0].name, pct: fmtPct(vs[0].avgTd) }));
    if (vs.length > 1) pts.push(t("ppt.pt_low_sector", { name: vs[vs.length - 1].name, pct: fmtPct(vs[vs.length - 1].avgTd) }));
    if (vl.length) pts.push(t("ppt.pt_best_location", { name: vl[0].name, pct: fmtPct(vl[0].avgTd) }));
    if (vl.length > 1) pts.push(t("ppt.pt_low_location", { name: vl[vl.length - 1].name, pct: fmtPct(vl[vl.length - 1].avgTd) }));
    const met = d.groups.filter((g) => g.total?.pctTd !== null && g.total?.pctTd !== undefined && g.total.pctTd >= target).length;
    pts.push(t("ppt.pt_kpis_met", { n: met, total: d.groups.length, pct: fmtPct(target) }));
    sl.addText(pts.map((x) => ({ text: x, options: { bullet: { indent: 14 }, breakLine: true, paraSpaceAfter: 6 } })),
      { x: sx + 0.3, y: 4.35, w: sw - 0.6, h: 2.3, fontFace: F.body, fontSize: 12, color: C.ink, valign: "top", margin: 0, fit: "shrink" });
  }

  // 3. Damee wal bira qabuu
  const secSorted = [...valued(d.bySector), ...d.bySector.filter((x) => x.avgTd === null)];
  for (const [i, part] of chunk(secSorted, perLoc).entries()) {
    const sl = content(t("ppt.over_compare"), t("ppt.sector_compare") + (i ? ` (${i + 1})` : ""), `${t("dash.col.avg_td")} · ${t("ppt.right_reported")}`);
    legend(sl, 0.55, 1.8);
    bars(sl, part.map(sumBar), 0.55, 2.25, W - 1.1, 4.6, 3.6);
  }

  // 4. Aanaalee wal bira qabuu (sadarkaan)
  const locSorted = [...valued(d.byLocation), ...d.byLocation.filter((x) => x.avgTd === null)];
  for (const [i, part] of chunk(locSorted, perLoc).entries()) {
    const sl = content(t("ppt.over_compare"), t("ppt.location_compare") + (i ? ` (${i + 1})` : ""), `${t("dash.col.avg_td")} · ${t("ppt.right_reported")}`);
    legend(sl, 0.55, 1.8);
    bars(sl, part.map((x, j) => ({ ...sumBar(x), label: `${i * perLoc + j + 1}. ${x.name}` })), 0.55, 2.25, W - 1.1, 4.6, 3.6);
  }

  // 5. Damee tokkoon tokkoon
  for (const sec of d.bySector) {
    const gs = d.groups.filter((g) => g.sectorId === sec.id);
    if (!gs.length) continue;
    const ranked = gs.filter((g) => g.total?.pctTd !== null && g.total?.pctTd !== undefined).sort((a, b) => b.total!.pctTd! - a.total!.pctTd!);
    for (const [i, part] of chunk(gs, perKpi).entries()) {
      const sl = content(t("ppt.over_sector"), sec.name + (i ? ` (${i + 1})` : ""), `${t("rep.chart_kpi")} · ${t("col.pct_td")}`);
      legend(sl, 0.55, 1.8);
      bars(sl, part.map((g) => ({ label: clip(`${g.code} · ${g.kpiName}`, 58), sub: g.unit ?? undefined, value: g.total?.pctTd ?? null, band: g.total?.band ?? null, right: g.total ? `${g.total.reported}/${g.total.expected}` : "" })),
        0.55, 2.25, 8.4, 4.6, 3.6);
      // gama mirgaa: cuunfaa damee
      const px = 9.3, pw = W - 0.55 - px;
      sl.addShape(p.ShapeType.roundRect, { x: px, y: 1.95, w: pw, h: 4.9, rectRadius: 0.12, fill: { color: C.soft }, line: { color: C.soft, width: 0 } });
      sl.addText(t("dash.col.avg_td"), { x: px + 0.25, y: 2.1, w: pw - 0.5, h: 0.3, fontFace: F.body, fontSize: 10, color: C.muted, margin: 0 });
      sl.addText(fmtPct(sec.avgTd) || "–", { x: px + 0.25, y: 2.38, w: pw - 0.5, h: 0.55, fontFace: F.head, fontSize: 28, bold: true, color: C.ink, margin: 0 });
      if (sec.band) sl.addText(sec.band.name, { x: px + 0.25, y: 2.95, w: 1.6, h: 0.3, fontFace: F.body, fontSize: 10, bold: true, color: "FFFFFF", fill: { color: hex(sec.band.color, C.none) }, align: "center", margin: 0 });
      sl.addText([
        { text: `${t("rep.tip_reported")}: `, options: { color: C.muted } }, { text: `${sec.reported}/${sec.expected}`, options: { bold: true, breakLine: true } },
        { text: `${t("dash.col.flagged")}: `, options: { color: C.muted } }, { text: String(sec.flagged), options: { bold: true } },
      ], { x: px + 0.25, y: 3.35, w: pw - 0.5, h: 0.6, fontFace: F.body, fontSize: 10.5, color: C.ink, margin: 0, valign: "top" });
      const topBot = (lbl: string, list: Group[], y: number) => {
        sl.addText(lbl, { x: px + 0.25, y, w: pw - 0.5, h: 0.3, fontFace: F.head, fontSize: 12, bold: true, color: C.ink, margin: 0 });
        sl.addText(list.length ? list.map((g) => ({ text: `${g.code}  ${fmtPct(g.total!.pctTd)}`, options: { breakLine: true } })) : "–",
          { x: px + 0.25, y: y + 0.32, w: pw - 0.5, h: 0.9, fontFace: F.body, fontSize: 10.5, color: C.ink, valign: "top", margin: 0 });
      };
      topBot(t("ppt.top_kpis"), ranked.slice(0, 3), 4.1);
      topBot(t("ppt.low_kpis"), ranked.length > 3 ? ranked.slice(-3).reverse() : [], 5.45);
    }
  }

  // 6. Qulqullina daataa
  {
    const sl = content(t("ppt.over_quality"), t("ppt.quality_title"), d.period);
    const cnt = new Map<string, number>();
    for (const r of d.rows) for (const f of r.flags) cnt.set(f, (cnt.get(f) ?? 0) + 1);
    const head = (x: string, align: "left" | "right" = "left") => ({ text: x, options: { bold: true, color: "FFFFFF", fill: { color: C.accent }, align } });
    const ruleRows = d.rules.filter((r) => cnt.get(r.code)).map((r) => [r.code, clip(r.name, 70), { text: String(cnt.get(r.code)), options: { align: "right" as const } }]);
    sl.addText(t("ppt.quality_rules"), { x: 0.55, y: 1.85, w: 7, h: 0.35, fontFace: F.head, fontSize: 14, bold: true, color: C.ink, margin: 0 });
    sl.addTable([[head(t("ppt.col_rule")), head(t("dash.col.name")), head(t("ppt.col_count"), "right")], ...(ruleRows.length ? ruleRows : [[t("ppt.none"), "", ""]])] as PptxGenJS.TableRow[],
      { x: 0.55, y: 2.3, w: 7.2, colW: [0.9, 5.3, 1.0], fontFace: F.body, fontSize: 10, color: C.ink, border: { type: "solid", color: C.line, pt: 0.5 }, rowH: 0.3, autoPage: false });
    const miss = [...d.bySector].sort((a, b) => b.missing - a.missing).slice(0, 12)
      .map((x) => [clip(x.name, 34), { text: `${x.missing}`, options: { align: "right" as const } }, { text: fmtPct(x.completeness), options: { align: "right" as const } }]);
    sl.addText(t("ppt.quality_missing"), { x: 8.1, y: 1.85, w: 4.7, h: 0.35, fontFace: F.head, fontSize: 14, bold: true, color: C.ink, margin: 0 });
    sl.addTable([[head(t("col.sector")), head(t("dash.col.missing"), "right"), head(t("dash.tile_completeness"), "right")], ...miss] as PptxGenJS.TableRow[],
      { x: 8.1, y: 2.3, w: 4.68, colW: [2.2, 1.24, 1.24], fontFace: F.body, fontSize: 10, color: C.ink, border: { type: "solid", color: C.line, pt: 0.5 }, rowH: 0.3, autoPage: false });
  }

  // 7. Xumura
  {
    const sl = p.addSlide(); page++;
    sl.background = { color: C.accent };
    flag(sl, W / 2 - 0.9, 1.6, 1.8);
    sl.addText(s.ppt_closing_title || t("ppt.closing_title"), { x: 1, y: 3.1, w: W - 2, h: 1, fontFace: F.head, fontSize: 40, bold: true, color: "FFFFFF", align: "center", margin: 0 });
    sl.addText(s.ppt_closing_text || t("ppt.closing_text"), { x: 1.5, y: 4.15, w: W - 3, h: 0.8, fontFace: F.body, fontSize: 14, color: "C9CED4", align: "center", margin: 0, fit: "shrink" });
    sl.addText(org, { x: 1, y: 5.6, w: W - 2, h: 0.4, fontFace: F.head, fontSize: 16, color: "FFFFFF", align: "center", margin: 0 });
    if (s.banner_top) sl.addText(s.banner_top, { x: 1, y: 6.05, w: W - 2, h: 0.35, fontFace: F.body, fontSize: 10, color: "C9CED4", align: "center", margin: 0 });
  }

  const out = await p.write({ outputType: "nodebuffer" });
  return out as Buffer;
}
