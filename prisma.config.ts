import "dotenv/config";
import { defineConfig } from "prisma/config";

// CLI (migrate/seed) walitti hidhamiinsa kallattii (unpooled) fayyadama yoo jiraate (Neon + Vercel).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL || process.env.DATABASE_URL || "",
  },
});
