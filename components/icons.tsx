// Mallattoolee salphaa (SVG, sarara) — meeshaa alaa malee
const P: Record<string, React.ReactNode> = {
  dashboard: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
  entry: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></>,
  plan: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  approve: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="m9 12 2 2 4-4" /></>,
  report: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  quality: <><path d="M12 3 4 6v6c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6z" /><path d="M12 8v4M12 16h.01" /></>,
  kpi: <><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M5 17a3 3 0 0 1 3-3h11" /></>,
  import: <><path d="M12 3v12M7 10l5 5 5-5" /><path d="M4 19h16" /></>,
  admin: <><path d="M12 3 4 6v6c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6z" /><path d="m9 12 2 2 4-4" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M17 6l3 3" /></>,
  logout: <><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" /><path d="M14 8l-4 4 4 4M10 12h10" /></>,
  shield: <><path d="M12 3 4 6v6c0 4.4 3.4 8.2 8 9 4.6-.8 8-4.6 8-9V6z" /><path d="m9 12 2 2 4-4" /></>,
  chevron: <path d="m15 6-6 6 6 6" />,
  plus: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14.2a5 5 0 0 1 5.5 4.8" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  role: <><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M17 6l3 3" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  chat: <><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" /><path d="M8 10h.01M12 10h.01M16 10h.01" /></>,
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg className="ico" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[name]}
    </svg>
  );
}

/** Alaabaa (logoo durtii): diimaa-adii-gurraacha fi odaa. logo_url yoo jiraate suuraan sun bakka bu'a. */
export function Flag({ url, w = 64 }: { url?: string; w?: number }) {
  if (url) return <img src={url} alt="" className="flag-img" style={{ width: w, height: (w * 2) / 3 }} />;
  return (
    <svg className="flag-img" width={w} height={(w * 2) / 3} viewBox="0 0 60 40" aria-hidden="true">
      <rect width="60" height="13.4" fill="#d52b1e" /><rect y="13.3" width="60" height="13.4" fill="#fff" /><rect y="26.6" width="60" height="13.4" fill="#111" />
      <g fill="#1e7b34"><rect x="29" y="18" width="2" height="8" /><ellipse cx="30" cy="17" rx="7" ry="4" /><ellipse cx="25" cy="18.5" rx="3.5" ry="2.4" /><ellipse cx="35" cy="18.5" rx="3.5" ry="2.4" /></g>
    </svg>
  );
}

/** Geengoo raawwii (0–1) */
export function Ring({ v, color, size = 30 }: { v: number | null | undefined; color?: string; size?: number }) {
  const r = 12, c = 2 * Math.PI * r, f = v === null || v === undefined ? 0 : Math.max(0, Math.min(1, v));
  return (
    <svg className="ring" width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <circle cx="15" cy="15" r={r} fill="none" stroke="#e5e8ec" strokeWidth="3.5" />
      <circle cx="15" cy="15" r={r} fill="none" stroke={color ?? "#1f8a4c"} strokeWidth="3.5" strokeLinecap="round"
        strokeDasharray={`${c * f} ${c}`} transform="rotate(-90 15 15)" />
    </svg>
  );
}
