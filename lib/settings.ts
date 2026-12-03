import { cache } from "react";
import prisma from "./prisma";

export const getSettings = cache(async (): Promise<Record<string, string>> => {
  try {
    const rows = await prisma.setting.findMany();
    return Object.fromEntries(rows.map((r) => [r.key, r.value ?? ""]));
  } catch {
    return {};
  }
});

export async function setting(key: string, def = ""): Promise<string> {
  const s = await getSettings();
  const v = s[key];
  return v === undefined || v === "" ? def : v;
}

export async function settingNum(key: string, def = 0): Promise<number> {
  const n = Number(await setting(key, String(def)));
  return Number.isFinite(n) ? n : def;
}
