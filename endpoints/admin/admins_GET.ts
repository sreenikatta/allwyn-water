import superjson from "superjson";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import type { Context } from "./_middleware";
import type { OutputType } from "./admins_GET.schema";

export async function handle(_request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can manage committee accounts", 403);
    const admins = await db.selectFrom("admins").select(["id", "name", "role", "active", "createdAt"]).orderBy("createdAt", "asc").execute();
    return new Response(superjson.stringify({ admins } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
