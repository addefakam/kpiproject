// Ikoonota Damee PowerPoint'f (PNG adii, duuba iftoominaan) qopheessa -> lib/dameeIcons.data.ts
// Madda: Lucide (lucide-static, ISC license). Yeroo ikoonni haaraan dabalamu qofa hojjechiisi:
//   npm pack lucide-static && tar xzf lucide-static-*.tgz   (kallattii biraatti)
//   node scripts/build-ppt-icons.mjs <lucide>/package/icons [chrome]
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// furtuu ikoonii -> maqaa ikoonii Lucide
export const ICONS = {
  industry: "factory", savings: "piggy-bank", health: "heart-pulse", construction: "hard-hat", revenue: "coins",
  trade: "handshake", education: "graduation-cap", land: "map", agriculture: "wheat", safetynet: "hand-heart",
  transport: "bus", admin: "landmark", water: "droplet", roads: "route", energy: "zap", social: "users", generic: "layers",
};

const [dir, chrome = "google-chrome"] = process.argv.slice(2);
if (!dir) { console.error("usage: node scripts/build-ppt-icons.mjs <lucide-static/icons> [chrome]"); process.exit(1); }
const SIZE = 192;
const tmp = mkdtempSync(join(tmpdir(), "ppt-icons-"));
const out = {};
for (const [key, name] of Object.entries(ICONS)) {
  const svg = readFileSync(join(dir, `${name}.svg`), "utf8").replace(/<!--.*?-->/s, "")
    .replace('stroke="currentColor"', 'stroke="#FFFFFF"').replace(/width="24"/, `width="${SIZE}"`).replace(/height="24"/, `height="${SIZE}"`);
  const html = join(tmp, `${key}.html`), png = join(tmp, `${key}.png`);
  writeFileSync(html, `<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--default-background-color=00000000",
    `--window-size=${SIZE},${SIZE}`, `--screenshot=${png}`, `file://${html}`], { stdio: "ignore" });
  out[key] = readFileSync(png).toString("base64");
}
const body = Object.entries(out).map(([k, v]) => `  ${k}: "${v}",`).join("\n");
writeFileSync(new URL("../lib/dameeIcons.data.ts", import.meta.url),
  `// OFUMAAN UUMAME (scripts/build-ppt-icons.mjs) – harkaan hin gulaalin.\n// Ikoonota Lucide (https://lucide.dev), ISC License © Lucide Contributors. PNG ${SIZE}px, sarara adii.\n` +
  `export const DAMEE_ICON_PNG = {\n${body}\n} as const;\n`);
console.log("ok", Object.keys(out).length);
