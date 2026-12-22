import superjson from "superjson";
import { sql } from "kysely";
import { db } from "../../helpers/db";
import { adminAuth } from "../../helpers/adminAuth";
import { httpFail } from "../../helpers/httpFail";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./adminCreate_POST.schema";

export async function handle(request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can create committee accounts", 403);
    const parsed = schema.parse(superjson.parse(await request.text()));
    const trimmed = parsed.name.trim();
    const mobileDigits = trimmed.replace(/\D/g, "");
    const isMobile = /^\+?[\d\s()-]+$/.test(trimmed);
    if (isMobile && !/^\d{10}$/.test(mobileDigits)) httpFail.raise("Enter a valid 10-digit mobile number or a name", 400);
    const input = { ...parsed, name: isMobile ? mobileDigits : trimmed };
    const created = await db.transaction().execute(async (trx) => {
      await sql`select pg_advisory_xact_lock(7316)`.execute(trx);
      const duplicate = await trx.selectFrom("admins").select("id").where(sql<boolean>`lower(name) = lower(${input.name})`).executeTakeFirst();
      if (duplicate) httpFail.raise("An admin with this name already exists", 409);
      const activeAdmins = await trx.selectFrom("admins").select("passwordHash").where("active", "=", true).execute();
      if (activeAdmins.some((a) => adminAuth.verifyPassword(input.password, a.passwordHash))) {
        httpFail.raise("This password is already used by another admin. Choose a different password, because the password decides who signs in.", 409);
      }
      return trx.insertInto("admins").values({ name: input.name, role: input.role, passwordHash: adminAuth.hashPassword(input.password), active: true })
        .returning(["id", "name", "role", "active"]).executeTakeFirstOrThrow();
    });
    return new Response(superjson.stringify({ admin: created } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
