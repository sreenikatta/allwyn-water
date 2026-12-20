import superjson from "superjson";
import { sql } from "kysely";
import { db } from "../../helpers/db";
import { adminAuth } from "../../helpers/adminAuth";
import { httpFail } from "../../helpers/httpFail";
import { schema, type OutputType } from "./bootstrap_POST.schema";

/** First-run setup: creates the Super Admin, and only while no admin exists. */
export async function handle(request: Request) {
  try {
    const input = schema.parse(superjson.parse(await request.text()));
    const admin = await db.transaction().execute(async (trx) => {
      await sql`select pg_advisory_xact_lock(7314)`.execute(trx);
      const existing = await trx.selectFrom("admins").select("id").limit(1).executeTakeFirst();
      if (existing) httpFail.raise("Setup is already done. Please sign in.", 409);
      return trx
        .insertInto("admins")
        .values({
          name: input.name,
          role: "super_admin",
          passwordHash: adminAuth.hashPassword(input.password),
        })
        .returning(["id", "name", "role"])
        .executeTakeFirstOrThrow();
    });
    const token = await adminAuth.createSession(admin.id);
    return new Response(superjson.stringify({ token, admin } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
