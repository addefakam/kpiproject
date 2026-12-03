// Ijaarsa (build) irratti migration kan fiigu yoo URL kuusa deetaa jiraate qofa.
// Yoo hin jiraanne, ijaarsi hin kufu; akeekkachiisa ifa ta'e qofa barreessa.
import { spawnSync } from "node:child_process";
import "dotenv/config";

const url =
  process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL || process.env.DATABASE_URL || "";

if (!url.trim()) {
  console.warn(
    "\n[migrate] DATABASE_URL hin argamne: 'prisma migrate deploy' darbameera.\n" +
      "[migrate] Vercel → Settings → Environment Variables keessatti DATABASE_URL (fi DATABASE_URL_UNPOOLED)\n" +
      "[migrate] Production fi Preview lachuuf galchi, achiis irra deebi'ii deploy godhi.\n",
  );
  process.exit(0);
}

const r = spawnSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", shell: process.platform === "win32" });
process.exit(r.status ?? 1);
