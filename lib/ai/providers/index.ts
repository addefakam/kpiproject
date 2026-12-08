// Gaaffii AI: dhiyeessaa filachuu. ANTHROPIC_API_KEY yoo jiraate Claude; yoo hin jiraanne GEMINI_API_KEY yoo jiraate Gemini.
import type { AiProvider } from "./types";

export type ProviderName = "claude" | "gemini";

export function providerName(): ProviderName | null {
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "claude";
  if (process.env.GEMINI_API_KEY?.trim()) return "gemini";
  return null;
}

/** SDK dhiyeessaa filatame qofa fe'a */
export async function getProvider(): Promise<AiProvider | null> {
  const n = providerName();
  if (n === "claude") return (await import("./claude")).claude;
  if (n === "gemini") return (await import("./gemini")).gemini;
  return null;
}
