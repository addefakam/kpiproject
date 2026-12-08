// Gaaffii AI: walitti hidhaa (adapter) dhiyeessaa AI. Claude fi Gemini lamaanuu bifa kanaan hojjetu,
// kanaaf route chat meeshaalee, mirkaneessa, galmee fi daangaa tokkuma fayyadama.

export type ChatTurn = { role: "user" | "assistant"; text: string };

/** Meeshaa tokko raawwachuu: route kana kenna (runTool + kaardii mirkaneessaa + galmee) */
export type CallTool = (name: string, input: unknown) => Promise<{ content: string; isError?: boolean }>;

export type RunOpts = {
  system: string;
  history: ChatTurn[];
  signal: AbortSignal;
  maxRounds: number;
  /** Barreeffama deebii (stream) */
  onText: (d: string) => void;
  /** Meeshaan waamamuu jalqabe (UI "dubbisaa jira" agarsiisa) */
  onToolStart: (name: string) => void;
  callTool: CallTool;
};

/** Furtuu dogoggoraa UI (ai.err_*) */
export type UiError = "refusal" | "too_long" | "too_many_steps" | "busy" | "rate" | "config" | "failed";

export type RunResult = {
  inputTokens: number;
  outputTokens: number;
  /** Dogoggora xumuraa (yoo jiraate): log = ai_log keessatti, ui = ergaa fayyadamaa */
  error?: { log: string; ui: UiError };
};

export interface AiProvider {
  name: "claude" | "gemini";
  model: string;
  run(o: RunOpts): Promise<RunResult>;
  /** Dogoggora (exception) gara ergaa UI fi galmeetti jijjiiruu */
  classify(e: unknown): { log: string; ui: UiError };
}
