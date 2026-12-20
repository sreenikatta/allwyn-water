import superjson from "superjson";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import type { OutputType } from "./status_GET.schema";

export async function handle(_request: Request) {
  try {
    const row = await db.selectFrom("admins").select("id").limit(1).executeTakeFirst();
    return new Response(superjson.stringify({ hasAdmin: !!row } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
