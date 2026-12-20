import superjson from "superjson";
import { adminAuth, type AuthedAdmin } from "../../helpers/adminAuth";

export type Context = { admin: AuthedAdmin };

/** Every endpoint in this folder needs a signed-in admin. */
export async function before(request: Request): Promise<Response | Context> {
  const admin = await adminAuth.adminFromRequest(request);
  if (!admin) {
    return new Response(superjson.stringify({ error: "Please sign in again" }), { status: 401 });
  }
  return { admin };
}
