import superjson from "superjson";
import { db } from "../../helpers/db";
import { adminAuth } from "../../helpers/adminAuth";
import { httpFail } from "../../helpers/httpFail";
import { loginGuard } from "../../helpers/loginGuard";
import { schema, type OutputType } from "./login_POST.schema";

export async function handle(request: Request) {
  try {
    const parsed = schema.parse(superjson.parse(await request.text()));
    const trimmed = parsed.name.trim();
    const mobileDigits = trimmed.replace(/\D/g, "");
    const isMobile = /^\+?[\d\s()-]+$/.test(trimmed);
    if (isMobile && !/^\d{10}$/.test(mobileDigits)) httpFail.raise("Enter a valid 10-digit mobile number", 400);
    const input = { ...parsed, name: isMobile ? mobileDigits : trimmed };
    const ip = loginGuard.ipOf(request);
    if (await loginGuard.isBlocked(ip, "admin_login")) {
      httpFail.raise("Too many failed attempts. Please wait 15 minutes and try again.", 429);
    }
    const row = await db
      .selectFrom("admins")
      .select(["id", "name", "role", "passwordHash", "active"])
      .where("name", "ilike", input.name)
      .executeTakeFirst();
    if (!row || !row.active || !adminAuth.verifyPassword(input.password, row.passwordHash)) {
      await loginGuard.recordFailure(ip, "admin_login");
      httpFail.raise("Wrong name or password", 401);
    }
    const token = await adminAuth.createSession(row.id);
    return new Response(
      superjson.stringify({ token, admin: { id: row.id, name: row.name, role: row.role } } satisfies OutputType),
    );
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
