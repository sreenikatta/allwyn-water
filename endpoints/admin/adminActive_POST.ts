import superjson from "superjson";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./adminActive_POST.schema";

export async function handle(request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can change committee access", 403);
    const input = schema.parse(superjson.parse(await request.text()));
    const target = await db.selectFrom("admins").select(["id", "role"]).where("id", "=", input.id).executeTakeFirst();
    if (!target) httpFail.raise("Admin account not found", 404);
    if (target.role === "super_admin") httpFail.raise("The Super Admin account cannot be disabled here", 403);
    await db.updateTable("admins").set({ active: input.active }).where("id", "=", input.id).execute();
    return new Response(superjson.stringify({ ok: true } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
