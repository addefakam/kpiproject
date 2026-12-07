// Gaaffii AI: kaardii mirkaneessaa irratti "Mirkaneessi" / "Dhiisi"
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { decideAction } from "@/lib/ai/actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const u = await getUser();
  if (!u || u.mustChangePw) return Response.json({ error: "auth" }, { status: 401 });
  // CSRF: browser ofii irraa qofa (cookie sameSite=lax illee ni gargaara)
  const origin = req.headers.get("origin"), host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return Response.json({ error: "origin" }, { status: 403 });
  let b: { id?: unknown; decision?: unknown };
  try { b = await req.json(); } catch { return Response.json({ error: "bad_request" }, { status: 400 }); }
  const id = Number(b.id);
  const decision = b.decision === "confirm" ? "confirm" : b.decision === "cancel" ? "cancel" : null;
  if (!Number.isInteger(id) || !decision) return Response.json({ error: "bad_request" }, { status: 400 });
  const r = await decideAction(u, id, decision);
  if (r.status === "done") revalidatePath("/", "layout");
  return Response.json(r);
}
