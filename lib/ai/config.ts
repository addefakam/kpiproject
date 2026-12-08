// Gaaffii AI: qindaa'ina (environment + kuusdeeta)
import { setting } from "@/lib/settings";
import { providerName } from "@/lib/ai/providers";

/** Furtuun API (ANTHROPIC_API_KEY ykn GEMINI_API_KEY) jiraachuu fi qindaa'inni 'ai_enabled' 1 ta'uu */
export async function aiEnabled() {
  if (!providerName()) return false;
  return (await setting("ai_enabled", "1")) !== "0";
}

/** Jalqaba guyyaa ammaa yeroo Itoophiyaa (UTC+3) */
export function dayStart(now = new Date()) {
  const off = 3 * 3600_000;
  const d = new Date(now.getTime() + off);
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() - off);
}
