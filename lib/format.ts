// Bifa lakkoofsaa fi % (gabaasaa fi input)
export function parseNum(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/[\s ]/g, "");
  if (s === "" || s === "-") return null;
  if (s.includes(",") && !s.includes(".")) {
    const parts = s.split(",");
    s = parts.length === 2 && parts[1].length !== 3 ? parts[0] + "." + parts[1] : s.replace(/,/g, "");
  } else s = s.replace(/,/g, "");
  let pct = false;
  if (s.endsWith("%")) { pct = true; s = s.slice(0, -1); }
  if (!/^-?\d*\.?\d+(e[-+]?\d+)?$/i.test(s)) throw new Error("NaN");
  const n = Number(s);
  return pct ? n / 100 : n;
}

export function fmtNum(v: number | null | undefined, places = 2): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "";
  if (Math.abs(v - Math.round(v)) < 1e-9) return Math.round(v).toLocaleString("en-US");
  return v.toLocaleString("en-US", { minimumFractionDigits: places, maximumFractionDigits: places });
}

export function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "";
  return (v * 100).toFixed(1) + "%";
}

/** Gatii input: hin marsamu, akka gatiin hin jijjiiramneef */
export function fmtRaw(v: number | null | undefined): string {
  if (v === null || v === undefined) return "";
  return String(v);
}
