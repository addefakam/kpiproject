// Ijaarsa (build) irratti migration kan fiigu yoo URL kuusa deetaa jiraate qofa.
// - URL hin jiru: darba (akeekkachiisa qofa).
// - Dura 'migrate status' ilaala: migration haaraan yoo hin jiraanne, 'deploy' hin fiigu
//   (ijaarsota walfaana fiigan gidduutti lock (P1002) irraa baraara).
// - Neon yeroo hirribaa ka'u yookaan lock yoo qabame: yeroo muraasa irra deebi'ee yaala.
import { spawnSync } from "node:child_process";
import "dotenv/config";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL || process.env.DATABASE_URL || "";

if (!url.trim()) {
  console.warn(
    "\n[migrate] DATABASE_URL hin argamne: 'prisma migrate deploy' darbameera.\n" +
      "[migrate] Vercel → Settings → Environment Variables keessatti DATABASE_URL (fi DATABASE_URL_UNPOOLED)\n" +
      "[migrate] Production fi Preview lachuuf galchi, achiis irra deebi'ii deploy godhi.\n",
  );
  process.exit(0);
}
if (!process.env.DATABASE_URL_UNPOOLED && !process.env.DIRECT_URL && /-pooler\./.test(url)) {
  console.warn("[migrate] Akeekkachiisa: URL pooled (…-pooler…) fayyadamaa jira. Migration-iif DATABASE_URL_UNPOOLED galchi.");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prisma = (args) => {
  const r = spawnSync("npx", ["prisma", ...args], { encoding: "utf8", shell: process.platform === "win32" });
  const out = (r.stdout || "") + (r.stderr || "");
  return { code: r.status ?? 1, out };
};
const DELAYS = [0, 5000, 15000, 30000, 45000];

let lastOut = "";
for (const [i, d] of DELAYS.entries()) {
  if (d) { console.log(`[migrate] Irra deebi'ee yaaluu ${i}/${DELAYS.length - 1} (sekondii ${d / 1000} booda)…`); await sleep(d); }

  const st = prisma(["migrate", "status"]);
  if (st.code === 0 && /up to date/i.test(st.out)) {
    console.log("[migrate] Kuusdeetaan haaraa dha: migration haaraan hin jiru.");
    process.exit(0);
  }
  const pending = /not yet been applied|following migration|have not yet been applied/i.test(st.out);
  if (st.code !== 0 && !pending) {
    lastOut = st.out;
    console.warn("[migrate] 'migrate status' hin milkoofne:\n" + st.out.trim().split("\n").slice(-4).join("\n"));
    continue; // kuusdeetaan hin dammaqne / walitti hidhamiinsi hin argamne: irra deebi'i
  }

  const dep = prisma(["migrate", "deploy"]);
  process.stdout.write(dep.out);
  if (dep.code === 0) process.exit(0);
  lastOut = dep.out;
}

// Preview (PR) irratti: kuusdeetaan yoo hin dammaqin ijaarsa hin dhaabin (production irratti garuu dhaabi,
// akka koodiin migration malee hin baane). Migrationiin yeroo production deploy godhamu ni fiiga.
if (process.env.VERCEL_ENV === "preview") {
  console.warn("[migrate] Preview: migration hin milkoofne, garuu ijaarsi itti fufa. Dogoggora dhumaa:\n" + lastOut);
  process.exit(0);
}
console.error("[migrate] Migration hin milkoofne. Dogoggora dhumaa:\n" + lastOut);
process.exit(1);
