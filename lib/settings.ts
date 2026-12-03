import { cache } from "react";
import prisma from "./prisma";
import defaults from "@/seed/defaults.json";

const FILE: Record<string, string> = Object.fromEntries((defaults.settings as { key: string; value: string }[]).map((s) => [s.key, s.value]));

export const getSettings = cache(async (): Promise<Record<string, string>> => {
  try {
    const rows = await prisma.setting.findMany();
    // gatii seed/defaults.json jalatti: qindaa'inni haaraan kuusdeeta durii keessa yoo hin jiraanne durtiin isaa ni fayyada
    return { ...FILE, ...Object.fromEntries(rows.map((r) => [r.key, r.value ?? ""])) };
  } catch {
    return { ...FILE };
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
