# Sirna Gabaasa Raawwii KPI (Next.js 16 + Prisma + PostgreSQL)

Sirna weebii gabaasa raawwii KPI standaardii: damee fi aanaaleen daataa ofii isaanii galchu, mirkaneessaan mirkaneessa, gabaasni, daashboordiin fi mirkaneessi qulqullina daataa (C1–C8) ofumaan qophaa'u. Fuulli hundi Afaan Oromoo dha; barreeffamni fuulaa hundi kuusdeeta keessa jira (*Bulchiinsa > Jechoota fuulaa*).

*Qajeelfama fayyadamaa: `docs/QAJEELFAMA_FAYYADAMAA.md` (sirna keessatti **Gargaarsa** jalatti illee ni argama).*
*Vercel + Neon irratti dhaabuu: `docs/VERCEL_NEON.md`.*

## Teeknolojii

| Kutaa | Meeshaa |
|---|---|
| Framework | Next.js 16 (App Router, Server Components, Server Actions, `proxy.ts`) |
| Kuusdeeta | PostgreSQL (Neon), Prisma ORM 7 (`@prisma/adapter-pg`) |
| Seenii | Cookie JWT (`jose`), jecha icciitii `bcryptjs`, yaalii dogoggoraa booda cufamuu |
| Excel | `exceljs` (gabaasa, unka galtee Version dhokataa qabu, galchii, kuusaa) |

## Kompiitara kee irratti (development)

Node.js 20.9+ fi PostgreSQL barbaachisu.

```
cp .env.example .env          # DATABASE_URL fi SECRET_KEY guuti
npm install                   # prisma generate ofumaan ni kaasa
npx prisma migrate deploy     # gabatee uuma
SEED_ADMIN_PASSWORD='Jecha-Cimaa-1' npx prisma db seed   # gatii jalqabaa + bulchaa + workbook standaardii
npm run dev                   # http://localhost:3000
```

`npx prisma db seed` gatii jalqabaa (`seed/defaults.json`), jechoota fuulaa (`seed/labels_om.json`), bulchaa `admin` fi workbook standaardii (`seed/Gabaasa_KPI_Standaardii_KMDH.xlsx`: aanaa 4, damee 12, KPI 148, daataa Ji'a 5) galcha. `SEED_WORKBOOK=0` workbook hin galchu; `SEED_DATA=0` tarree/KPI qofa galcha.

Seed malee: `SETUP_TOKEN` `.env` keessa galchii `/qophii` bani; bulchaa uumtee workbook galchuu ni dandeessa (kuusdeetaan duwwaa yoo ta'e qofa hojjeta).

## Server ofii (LAN yookaan VPS)

```
npm ci && npm run build      # prisma generate + migrate deploy + next build
npm start                    # PORT=8080 npm start
```

Interneetii irratti HTTPS (fkn. Caddy) duratti kaa'i. Cookie'n seenii HTTPS irratti qofa "secure" ta'a; LAN http irrattis seeniin ni hojjeta (`COOKIE_SECURE=1` dirqamsiisa).

## Gaaffii AI (chat)

Fuula hunda irratti mallattoon **Gaaffii AI** (gubbaa mirgaa gadii) ni mul'ata yoo `GEMINI_API_KEY` (bilisaa) ykn `ANTHROPIC_API_KEY` jiraate fi qindaa'inni `ai_enabled` = `1` ta'e.

- Fayyadamaan daataa KPI gaafachuu danda'a: cuunfaa KPI, raawwii aanaa/dameedhaan, KPI gad aanaa, gabaasa hin galle/ergame, yeroo lama walbira qabuu. Deebiin Afaan Oromoo (durtii), Amaariffaa yookaan Ingiliffaan.
- Gaaffiin hundi daangaa fayyadamaa (damee, aanaa, itti gaafatamaa) server irratti eega; AI'n lakkoofsa hin uumu, daataa meeshaalee irraa qofa fayyadama.
- Ajaja: AI'n Raawwii (wixinee), Karoora Waggaa yookaan mirkaneessa/deebisuu (bulchaa qofa) **ni qopheessa** qofa. Kaardii mirkaneessaa irratti **Mirkaneessi** yoo tuqame qofa raawwatama (daqiiqaa 30 keessatti); mirgi irra deebi'ee ni mirkanaa'a.
- Galmee: ergaan hundi `ai_log` (gaaffii, meeshaalee, token), ajajni hundi `ai_action` fi seenaa jijjiiramaa (`audit`) keessatti.
- Daangaa guyyaa: `ai_daily_limit` (durtii 40; bulchaaf ×3).
- Dhiyeessaa AI: `ANTHROPIC_API_KEY` yoo jiraate Claude fayyadama; yoo hin jiraanne `GEMINI_API_KEY` yoo jiraate Google Gemini (sadarkaa bilisaa) fayyadama. Meeshaaleen, mirkaneessi, galmeen fi daangaan lamaanuu irratti tokkuma.
- Environment (Gemini): `GEMINI_API_KEY` (aistudio.google.com/apikey irraa bilisaan), `GEMINI_MODEL` (durtii `gemini-3.8-flash`).
- Environment (Claude): `ANTHROPIC_API_KEY`, `AI_MODEL` (durtii `claude-opus-5-5`), `AI_EFFORT` (durtii `medium`).
- Sadarkaa bilisaa Gemini daangaa gaaffii daqiiqaa fi guyyaa qaba; yoo irra ga'e fayyadamaan ergaa Afaan Oromoo "Daqiiqaa tokko booda yaali" arga. Hubachiisa: sadarkaa bilisaa irratti Google gaaffii fi deebii tajaajila isaa fooyyessuuf fayyadamuu danda'a.

Koodii: `app/api/ai/chat` (tools, stream), `lib/ai/providers/` (Claude / Gemini adapter), `app/api/ai/action` (mirkaneessa), `lib/ai/` (prompt, tools, actions), `components/aichat.tsx`.

## Caasaa

```
app/(app)/          fuulota (daashboordii, galtee, karoora, mirkaneessa, gabaasa, qulqullina, kpi, galchii, bulchiinsa)
app/actions/        server actions (seenii, galtee, mirkaneessa, galchii, bulchiinsa)
app/xlsx/[kind]/    Excel buusuu (dashboard, report, data, template, kpi, backup)
app/seeni, app/qophii   seenii fi qophii jalqabaa
lib/calc.ts         herrega: karoora hanga, %, sadarkaa, haala, ida'ama, C3–C8
lib/importer.ts     galchii Excel: C1, C2, C7, daangaa, walitti bu'iinsa Version
lib/workflow.ts     wixinee → ergame → mirkanaa'e / deebi'e
lib/seed.ts         gatii jalqabaa fi workbook standaardii
prisma/             schema.prisma, migrations/, seed.ts
seed/               defaults.json, labels_om.json, workbook_map.json, workbook
```

Gatiin tokkollee koodii keessatti hin galfamne: aanaa, damee, KPI, safartuu, kallattii, akkaataa karoora, ida'ama, gosa yeroo (Torban 52, Ji'a 12, Kurmaana 4), maqaa yeroo, bara baajataa, daangaa haalaa (85% / 60%), mirkaneessa C1–C8, gahee, fayyadamtoota, qindaa'ina fi jechoota fuulaa hundi kuusdeeta keessa jiru.
