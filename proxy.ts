// Fuula eegamaa irratti cookie seenii hin jiru yoo ta'e gara /seeni (mirkaneessi guutuun fuula keessatti godhama)
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = ["/seeni", "/qophii"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (!req.cookies.has("kpi_session")) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "auth" }, { status: 401 });
    const url = req.nextUrl.clone();
    url.pathname = "/seeni";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/|favicon.ico|robots.txt).*)"] };
