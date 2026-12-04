// Ergaa (flash) URL keessaan: redirect booda fuula itti aanu irratti mul'ata
export type Flash = [string, string]; // [gosa, barreeffama]

export function withFlash(url: string, msgs: Flash[]): string {
  if (!msgs.length) return url;
  const enc = Buffer.from(JSON.stringify(msgs), "utf8").toString("base64url");
  // #hash yoo jiraate, f= hash dura galuu qaba (yoo kana hin taane ergaan hin mul'atu)
  const i = url.indexOf("#");
  const [base, hash] = i < 0 ? [url, ""] : [url.slice(0, i), url.slice(i)];
  return base + (base.includes("?") ? "&" : "?") + "f=" + enc + hash;
}

export function readFlash(f?: string | string[]): Flash[] {
  const v = Array.isArray(f) ? f[0] : f;
  if (!v) return [];
  try {
    return JSON.parse(Buffer.from(v, "base64url").toString("utf8"));
  } catch {
    return [];
  }
}
