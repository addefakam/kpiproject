import { cache } from "react";
import prisma from "./prisma";
import labelsFile from "@/seed/labels_om.json";

export type Labels = Record<string, string>;

/** Jechoota UI kuusdeeta irraa (gaaffii tokkoof al tokko). Kuusdeetaan duwwaa yoo ta'e faayilii irraa. */
export const getLabels = cache(async (): Promise<Labels> => {
  try {
    const rows = await prisma.label.findMany();
    if (rows.length) return { ...(labelsFile as Labels), ...Object.fromEntries(rows.map((r) => [r.key, r.text])) };
  } catch {
    /* kuusdeetaan hin qophoofne */
  }
  return labelsFile as Labels;
});

export function tr(labels: Labels, key: string, params?: Record<string, unknown>): string {
  let s = labels[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split("{" + k + "}").join(String(v ?? ""));
  return s;
}

export async function getT() {
  const labels = await getLabels();
  return (key: string, params?: Record<string, unknown>) => tr(labels, key, params);
}

export type TFn = (key: string, params?: Record<string, unknown>) => string;

/** snake_case furtuu label (f.level_id) camelCase irraa */
export const snake = (s: string) => s.replace(/[A-Z]/g, (m) => "_" + m.toLowerCase());
