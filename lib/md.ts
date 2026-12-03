// Markdown salphaa gara HTML (mata duree, tarree, gabatee, bold, code). Barreeffamni dura ni "escape" ta'a.
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function mdToHtml(text: string) {
  const out: string[] = [];
  let inList = false, inTable = false;
  const isItem = (s: string) => /^\s*([-*]|\d+\.)\s/.test(s);
  for (const line of text.split(/\r?\n/)) {
    const s = line.trimEnd();
    if (inList && !isItem(s)) { out.push("</ul>"); inList = false; }
    if (inTable && !s.startsWith("|")) { out.push("</table>"); inTable = false; }
    const e = esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");
    if (s.startsWith("#")) {
      const lvl = Math.min(s.length - s.replace(/^#+/, "").length, 4);
      out.push(`<h${lvl + 1}>${e.replace(/^#+/, "").trim()}</h${lvl + 1}>`);
    } else if (isItem(s)) {
      if (!inList) { out.push("<ul>"); inList = true; }
      out.push("<li>" + e.replace(/^\s*(?:[-*]|\d+\.)\s+/, "") + "</li>");
    } else if (s.startsWith("|")) {
      const cells = e.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      if (cells.filter(Boolean).every((c) => /^:?-+:?$/.test(c))) continue;
      if (!inTable) { out.push('<table class="tbl">'); inTable = true; }
      out.push("<tr>" + cells.map((c) => `<td>${c}</td>`).join("") + "</tr>");
    } else if (s === "") out.push("");
    else out.push(`<p>${e}</p>`);
  }
  if (inList) out.push("</ul>");
  if (inTable) out.push("</table>");
  return out.join("\n");
}
