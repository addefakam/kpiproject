# Deploying on Vercel + Neon (Next.js 16 + Prisma)

This version is built with **Next.js 16 (App Router)**, **Prisma ORM 7** and **PostgreSQL**. Vercel runs the app and Neon holds the database, so every office reaches the same system over the internet with HTTPS, whatever network it is on. Nothing is written to Vercel's disk. Import previews are kept in the database, and backups download as an Excel file.

## 1. Put the code on GitHub

1. Unzip `Sirna_Gabaasa_KPI_Next.zip`.
2. On GitHub, create a new **private** repository (e.g. `kpi-gabaasa-next`) with no README.
3. Push the code:
   ```
   cd Sirna_Gabaasa_KPI_Next
   git init
   git add .
   git commit -m "Sirna Gabaasa KPI (Next.js + Prisma)"
   git branch -M main
   git remote add origin https://github.com/<your-username>/kpi-gabaasa-next.git
   git push -u origin main
   ```
   `.gitignore` already leaves out `node_modules`, `.next`, `generated/` and `.env`. Never commit `.env`.

## 2. Create the Vercel project and connect Neon

1. In Vercel, click **Add New > Project** and import the repository. The framework preset is **Next.js**. Leave the build command as it is: `package.json` already runs `prisma generate && prisma migrate deploy && next build`.
2. Connect Neon. Choose one of these:
   - **Vercel > Storage > Neon** (connect your existing Neon database to this project). Vercel then adds `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) for you.
   - **Manual setup.** In the Neon console, click **Connect** and copy two strings. The **Pooled** one (host contains `-pooler`) goes in `DATABASE_URL`. The **Direct** one goes in `DATABASE_URL_UNPOOLED`.
3. Under **Settings > Environment Variables**, add these for *Production* and *Preview*:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | Neon pooled string (added automatically when you use the Storage integration) |
   | `DATABASE_URL_UNPOOLED` | Neon direct string. Migrations and seeding use it. |
   | `SECRET_KEY` | A long random string, e.g. the output of `openssl rand -base64 32`. It signs login cookies. |
   | `SETUP_TOKEN` | Any secret word. You type it once on the first-run page. |
   | `GEMINI_API_KEY` | Optional, free. Google Gemini API key from aistudio.google.com/apikey. Turns on the **Gaaffii AI** chat when `ANTHROPIC_API_KEY` is not set. |
   | `GEMINI_MODEL` | Optional. Default `gemini-3.8-flash`. |
   | `ANTHROPIC_API_KEY` | Optional, paid. Claude API key from console.anthropic.com. If set, the chat uses Claude instead of Gemini. Never put either key in client code. |
   | `AI_MODEL` / `AI_EFFORT` | Optional, Claude only. Defaults `claude-opus-5-5` and `medium`. |

4. Under **Settings > Functions > Function Region**, pick the region closest to your Neon region (for example `iad1` for `aws-us-east-1`, or `fra1` for `aws-eu-central-1`). Every page makes several database queries, so a matching region makes pages noticeably faster.
5. Click **Deploy**. The build log should show `Applying migration ..._init` and then `All migrations have been successfully applied`.

## 3. First run: create the admin and load the workbook

Pick one way.

**A. In the browser (easiest).** Open `https://<your-project>.vercel.app`. When the database is empty, the app redirects to `/qophii`. Enter the `SETUP_TOKEN`, an admin username and a password of 8+ characters, and keep "Workbook standaardii galchi" ticked. It loads 4 locations, 12 sectors, 148 KPIs and the 270 Ji'a 5 entries from the approved workbook. When it finishes, you go to the login page. After the first user exists, `/qophii` turns itself off. You can then delete `SETUP_TOKEN`.

**B. From your computer:**
```
npm install
# put DATABASE_URL and DATABASE_URL_UNPOOLED (from Neon) in .env
SEED_ADMIN_USER=admin SEED_ADMIN_PASSWORD='Strong-Password-1' npx prisma db seed
```

## 4. Test checklist

1. Log in as admin. **Bulchiinsa > Fayyadamtoota > Haaraa dabali**: create one user of each kind:
   - a data enterer for sector *Interpraayizii* and location *Horaa*
   - an approver for *Interpraayizii*
   - a viewer (*Hoggansa*)
2. **Daashboordii** for *Ji'a 5 – Sadaasa* should show the workbook figures: % plan-to-date, band colours and the 10 weakest KPIs.
3. Log in as the enterer.
   - On **Galtee Daataa**, choose *Ji'a 6*. You see only Horaa / Interpraayizii.
   - Type actuals. The % updates as you type.
   - Click **Olkaa'ii ergi**. A row flagged C5 or C8 without a comment is held back with a message.
4. Log in as the approver. **Mirkaneessa**: approve some rows, and return one with a reason. The enterer then sees the reason and can fix the row.
5. **Galchii Excel**:
   - Download the template, fill it in and upload it, then confirm.
   - Change a row on the web, then upload the old file again. The preview shows a **conflict** (server value vs file value). The default is to keep the server value.
6. **Gabaasa**: Excel download and Print / PDF work. **Bulchiinsa > Kuusaa** downloads a full Excel backup.
7. **Bulchiinsa > Daangaa haalaa**: change green from 85 to 90 and check that the bands change. Then set it back.

## 5. Day-to-day

- **Updating the code:** push to `main` and Vercel redeploys. New Prisma migrations (`prisma/migrations/`) are applied during the build.
- **Changing the schema:** edit `prisma/schema.prisma`, then run `npx prisma migrate dev --name <change>` locally against a Neon *branch* or a local Postgres. Commit the new migration folder and push.
- **Backups:** Neon keeps point-in-time history (*Branches > Restore*). Also download **Bulchiinsa > Kuusaa** weekly.
- **Limits:**
  - On Vercel, an uploaded Excel file must be under about 4.5 MB, which is the function request limit. A full month's template is roughly 30 KB.
  - Login sessions last `session_minutes` (Qindaa'ina waliigalaa).

## 6. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Build fails at `prisma migrate deploy` with P1001 | `DATABASE_URL_UNPOOLED` / `DATABASE_URL` is missing or wrong. Check the env vars for the environment being built (Preview vs Production). |
| Error page: "SECRET_KEY environment variable is missing" | Add `SECRET_KEY` (16+ characters) and redeploy. |
| `/qophii` says the database is not ready | `SETUP_TOKEN` is not set. Add it and redeploy. |
| Logged in but sent back to the login page | Usually an old cookie from another deployment. Log out or clear cookies for the site. |
| Pages are slow | The Vercel function region is far from the Neon region (step 2.4). |
