import type { FType } from "@/lib/adminmeta";
import { snake, type TFn, type Labels } from "@/lib/i18n";

/** lk: furtuu label adda (fkn. KPI irratti 'name' → 'kpi_name' = Agarsiistuu); ph: placeholder */
export function Field({ f, ft, v, refs, t, labels, lk, ph, hint }: { f: string; ft: FType; v: unknown; refs: Record<string, [number, string][]>; t: TFn; labels: Labels; lk?: string; ph?: string; hint?: string }) {
  const key = lk ?? snake(f);
  const val = v === null || v === undefined ? "" : String(v);
  let input: React.ReactNode;
  if (ft === "bool") input = <input type="checkbox" name={f} value="1" defaultChecked={!!v} />;
  else if (ft === "textarea") input = <textarea name={f} rows={3} defaultValue={val} placeholder={ph} />;
  else if (ft.startsWith("ref:")) input = (
    <select name={f} defaultValue={val}><option value="" />{(refs[f] ?? []).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
  );
  else if (ft.startsWith("choice:")) input = (
    <select name={f} defaultValue={val}>{ft.slice(7).split(",").map((c) => <option key={c} value={c}>{t("kind." + c)}</option>)}</select>
  );
  else if (ft === "pct") input = <><input name={f} defaultValue={v === null || v === undefined ? "" : String(Math.round(Number(v) * 10000) / 100)} /> <small>%</small></>;
  else if (ft === "color") input = <input type="color" name={f} defaultValue={val || "#888888"} />;
  else if (ft === "date") input = <input type="date" name={f} defaultValue={val} />;
  else input = <input name={f} defaultValue={val} placeholder={ph} />;
  return (
    <label className={ft === "bool" ? "" : undefined}>{t("f." + key)}
      {input}
      <small className="hint">{hint ?? labels["hint." + key] ?? ""}</small>
    </label>
  );
}
