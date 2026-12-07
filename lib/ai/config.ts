// Gaaffii AI: qindaa'ina (environment + kuusdeeta)
import { setting } from "@/lib/settings";

/** Moodela Claude (jijjiiruuf: AI_MODEL) */
export const AI_MODEL = process.env.AI_MODEL?.trim() || "claude-opus-5-5";
/** Gadi fageenya yaadaa: low | medium | high (AI_EFFORT) */
export const AI_EFFORT = (["low", "medium", "high", "xhigh", "max"].includes(process.env.AI_EFFORT ?? "") ? process.env.AI_EFFORT : "medium") as "low" | "medium" | "high" | "xhigh" | "max";

/** Furtuun API jiraachuu fi qindaa'inni 'ai_enabled' 1 ta'uu */
export async function aiEnabled() {
  if (!process.env.ANTHROPIC_API_KEY?.trim()) return false;
  return (await setting("ai_enabled", "1")) !== "0";
}

/** Jalqaba guyyaa ammaa yeroo Itoophiyaa (UTC+3) */
export function dayStart(now = new Date()) {
  const off = 3 * 3600_000;
  const d = new Date(now.getTime() + off);
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() - off);
}
