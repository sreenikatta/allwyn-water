import superjson from "superjson";
import { db } from "../../helpers/db";
import { adminAuth } from "../../helpers/adminAuth";
import { httpFail } from "../../helpers/httpFail";
import { loginGuard } from "../../helpers/loginGuard";
import { schema, type OutputType } from "./login_POST.schema";

const ROLE_ORDER = { super_admin: 0, treasurer: 1, secretary: 2 } as const;

/**
 * Committee sign-in. The username is simply "admin" and the PASSWORD decides which account
 * (Super Admin, Treasurer or Secretary) signs in. Signing in with an individual name or
 * mobile number plus that person's password keeps working too.
 */
export async function handle(request: Request) {
  try {
    const parsed = schema.parse(superjson.parse(await request.text()));
    const trimmed = parsed.name.trim();
    const generic = trimmed.toLowerCase() === "admin";
    const mobileDigits = trimmed.replace(/\D/g, "");
    const isMobile = /^\+?[\d\s()-]+$/.test(trimmed);
    if (isMobile && !/^\d{10}$/.test(mobileDigits)) httpFail.raise("Enter a valid 10-digit mobile number", 400);
    const wanted = (isMobile ? mobileDigits : trimmed).toLowerCase();

    const ip = loginGuard.ipOf(request);
    if (await loginGuard.isBlocked(ip, "admin_login")) {
      httpFail.raise("Too many failed attempts. Please wait 15 minutes and try again.", 429);
    }

    const accounts = await db
      .selectFrom("admins")
      .select(["id", "name", "role", "passwordHash"])
      .where("active", "=", true)
      .execute();
    const candidates = (generic ? accounts : accounts.filter((a) => a.name.toLowerCase() === wanted)).sort(
      (a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role],
    );
    const row = candidates.find((a) => adminAuth.verifyPassword(parsed.password, a.passwordHash));
    if (!row) {
      await loginGuard.recordFailure(ip, "admin_login");
      httpFail.raise(generic ? "Wrong password" : "Wrong name or password", 401);
    }
    const token = await adminAuth.createSession(row.id);
    return new Response(
      superjson.stringify({ token, admin: { id: row.id, name: row.name, role: row.role } } satisfies OutputType),
    );
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
