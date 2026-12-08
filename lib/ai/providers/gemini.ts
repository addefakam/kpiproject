// Gaaffii AI: dhiyeessaa Google Gemini (GEMINI_API_KEY, sadarkaa bilisaa aistudio.google.com).
// Meeshaaleen (tools) Claude fayyadamu sana Gemini "function calling" tiin ni hojjetu (parametersJsonSchema).
import { ApiError, FinishReason, GoogleGenAI, type Content, type FunctionCall, type Part } from "@google/genai";
import { TOOLS } from "@/lib/ai/tools";
import type { AiProvider, RunOpts, RunResult } from "./types";

/** Moodela Gemini (jijjiiruuf: GEMINI_MODEL). Durtiin sadarkaa bilisaa irratti argama. */
export const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";

const DECLS = TOOLS.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.input_schema }));
const BLOCKED = new Set<string>([FinishReason.SAFETY, FinishReason.BLOCKLIST, FinishReason.PROHIBITED_CONTENT, FinishReason.SPII, FinishReason.RECITATION]);

/** Deebii meeshaa (JSON barreeffamaa) gara object Gemini barbaadutti */
function responseObj(content: string, isError?: boolean): Record<string, unknown> {
  if (isError) return { error: content };
  try {
    const v = JSON.parse(content);
    return v && typeof v === "object" && !Array.isArray(v) ? v : { result: v };
  } catch { return { result: content }; }
}

async function run(o: RunOpts): Promise<RunResult> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
  const contents: Content[] = o.history.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.text }] }));
  let inputTokens = 0, outputTokens = 0, wrote = false, lastNl = true;
  for (let round = 0; round < o.maxRounds; round++) {
    const stream = await ai.models.generateContentStream({
      model: GEMINI_MODEL,
      contents,
      config: {
        systemInstruction: o.system,
        tools: [{ functionDeclarations: DECLS }],
        maxOutputTokens: 16000,
        abortSignal: o.signal,
      },
    });
    // Qaamota (parts) akkuma dhufanitti kuusna: thoughtSignature isaan keessa jiru deebi'ee ergamuu qaba
    const parts: Part[] = [];
    const calls: FunctionCall[] = [];
    let finish: string | undefined, blocked: string | undefined, usage: { in: number; out: number } | null = null;
    let roundStart = true;
    for await (const chunk of stream) {
      if (chunk.promptFeedback?.blockReason) blocked = String(chunk.promptFeedback.blockReason);
      if (chunk.usageMetadata) {
        const u = chunk.usageMetadata;
        usage = { in: u.promptTokenCount ?? 0, out: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) };
      }
      const cand = chunk.candidates?.[0];
      if (!cand) continue;
      if (cand.finishReason) finish = cand.finishReason;
      for (const p of cand.content?.parts ?? []) {
        parts.push(p);
        if (p.functionCall?.name) { calls.push(p.functionCall); o.onToolStart(p.functionCall.name); }
        else if (p.text && !p.thought) {
          // Marsaa haaraa keessatti barreeffamni yoo itti fufe, keeyyata addaan baasi
          if (roundStart && wrote && !lastNl) o.onText("\n\n");
          roundStart = false; wrote = true; lastNl = p.text.endsWith("\n\n");
          o.onText(p.text);
        }
      }
    }
    if (usage) { inputTokens += usage.in; outputTokens += usage.out; }
    if (blocked || (finish && BLOCKED.has(finish) && !calls.length)) return { inputTokens, outputTokens, error: { log: `gemini_blocked_${blocked ?? finish}`, ui: "refusal" } };
    if (finish === FinishReason.MAX_TOKENS && calls.length) return { inputTokens, outputTokens, error: { log: "max_tokens", ui: "too_long" } };
    if (finish === FinishReason.MALFORMED_FUNCTION_CALL && !calls.length) return { inputTokens, outputTokens, error: { log: "gemini_malformed_call", ui: "failed" } };
    if (!calls.length) return { inputTokens, outputTokens };
    contents.push({ role: "model", parts });
    const results: Part[] = [];
    for (const call of calls) {
      const r = await o.callTool(call.name!, call.args ?? {});
      results.push({ functionResponse: { ...(call.id ? { id: call.id } : {}), name: call.name!, response: responseObj(r.content || "{}", r.isError) } });
    }
    contents.push({ role: "user", parts: results });
  }
  return { inputTokens, outputTokens, error: { log: "too_many_steps", ui: "too_many_steps" } };
}

export const gemini: AiProvider = {
  name: "gemini",
  model: GEMINI_MODEL,
  run,
  classify(e) {
    if (e instanceof ApiError) {
      const msg = e.message ?? "";
      const log = `gemini_${e.status}: ${msg}`.slice(0, 300);
      // Sadarkaa bilisaa: daangaa daqiiqaa/guyyaa (429 RESOURCE_EXHAUSTED)
      if (e.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) return { log, ui: "rate" };
      if (e.status === 401 || e.status === 403 || /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(msg)) return { log, ui: "config" };
      if (e.status === 400 && /location is not supported|FAILED_PRECONDITION/i.test(msg)) return { log, ui: "config" };
      if (e.status === 404) return { log, ui: "config" }; // moodelli hin argamne (GEMINI_MODEL)
      if (e.status === 500 || e.status === 503 || e.status === 504) return { log, ui: "busy" };
      return { log, ui: "failed" };
    }
    return { log: e instanceof Error ? e.message : "error", ui: "failed" };
  },
};
