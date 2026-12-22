import { createHash } from "node:crypto";
import superjson from "superjson";
import { adminAuth } from "../../helpers/adminAuth";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./passwordChange_POST.schema";

export async function handle(request: Request, { admin }: Context) {
  try {
    const input = schema.parse(superjson.parse(await request.text()));
    if (input.newPassword === input.currentPassword) {
      httpFail.raise("The new password must be different from the current one", 400);
    }
    const row = await db
      .selectFrom("admins")
      .select("passwordHash")
      .where("id", "=", admin.id)
      .executeTakeFirstOrThrow();
    if (!adminAuth.verifyPassword(input.currentPassword, row.passwordHash)) {
      httpFail.raise("The current password is not correct", 403);
    }

    const others = await db.selectFrom("admins").select("passwordHash").where("active", "=", true).where("id", "<>", admin.id).execute();
    if (others.some((o) => adminAuth.verifyPassword(input.newPassword, o.passwordHash))) {
      httpFail.raise("This password is already used by another admin. Choose a different password, because the password decides who signs in.", 409);
    }

    const currentToken = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
    const currentHash = createHash("sha256").update(currentToken).digest("hex");
    await db.transaction().execute(async (trx) => {
      await trx
        .updateTable("admins")
        .set({ passwordHash: adminAuth.hashPassword(input.newPassword) })
        .where("id", "=", admin.id)
        .execute();
      // Every other device that was signed in as this admin is signed out.
      await trx
        .deleteFrom("adminSessions")
        .where("adminId", "=", admin.id)
        .where("tokenHash", "<>", currentHash)
        .execute();
    });
    return new Response(superjson.stringify({ ok: true } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
