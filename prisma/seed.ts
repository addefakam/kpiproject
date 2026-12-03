// Seed: gatii jalqabaa + bulchaa jalqabaa + workbook standaardii (seed/Gabaasa_KPI_Standaardii_KMDH.xlsx)
// Fayyadama:  npx prisma db seed
//   SEED_ADMIN_USER / SEED_ADMIN_PASSWORD  (filannoo) bulchaa jalqabaa
//   SEED_WORKBOOK=0  workbook hin galchin;  SEED_DATA=0  tarree/KPI qofa (daataa malee)
import "dotenv/config";
import path from "node:path";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { seedDefaults, importStandardWorkbook } from "../lib/seed";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

async function main() {
  await seedDefaults(prisma);
  console.log("Gatii jalqabaa galfame.");
  let admin = await prisma.user.findFirst({ where: { role: { canAdmin: true } } });
  if (!admin) {
    const role = await prisma.role.findFirst({ where: { canAdmin: true }, orderBy: { sort: "asc" } });
    if (!role) throw new Error("Gahee bulchaa hin argamne");
    const username = process.env.SEED_ADMIN_USER || "admin";
    const given = process.env.SEED_ADMIN_PASSWORD;
    const pw = given || crypto.randomBytes(9).toString("base64url");
    admin = await prisma.user.create({ data: { username, fullName: "Bulchaa Sirnaa", passwordHash: await bcrypt.hash(pw, 10), roleId: role.id, mustChangePw: true } });
    console.log(`Bulchaan uumame: ${username}` + (given ? "" : `  jecha icciitii yeroof: ${pw}`));
  }
  if (process.env.SEED_WORKBOOK !== "0" && !(await prisma.kpi.count())) {
    const file = path.join(process.cwd(), "seed", "Gabaasa_KPI_Standaardii_KMDH.xlsx");
    const stats = await importStandardWorkbook(prisma, file, process.env.SEED_DATA !== "0", admin.id);
    console.log("Workbook galfame:", JSON.stringify(stats));
  }
}

main().then(() => prisma.$disconnect()).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
