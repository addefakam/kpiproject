import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function makeClient(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url || !url.trim()) {
    throw new Error(
      "DATABASE_URL hin qindoofne. Vercel → Settings → Environment Variables keessatti " +
        "DATABASE_URL galchi (Production fi Preview), achiis irra deebi'ii deploy godhi. " +
        "(DATABASE_URL is not set.)",
    );
  }
  const adapter = new PrismaPg({ connectionString: url });
  return new PrismaClient({ adapter });
}

function getClient(): PrismaClient {
  if (!globalForPrisma.prisma) globalForPrisma.prisma = makeClient();
  return globalForPrisma.prisma;
}

// Walitti hidhamiinsi yeroo jalqabaa itti fayyadamamu qofa uumama (lazy),
// kanaaf ijaarsi (next build) URL malee hin kufu.
export const prisma = new Proxy({} as PrismaClient, {
  get(_t, prop) {
    const c = getClient();
    const v = Reflect.get(c, prop, c);
    return typeof v === "function" ? v.bind(c) : v;
  },
});
export default prisma;
