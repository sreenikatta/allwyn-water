import superjson from "superjson";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import { statementRows } from "../../helpers/statement";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./statement_GET.schema";

export async function handle(request: Request, _ctx: Context) {
  try {
    const params = schema.parse(Object.fromEntries(new URL(request.url).searchParams));
    if (params.from > params.to) httpFail.raise("The starting month cannot be after the ending month", 400);
    const rows = await statementRows(db, params);
    return new Response(superjson.stringify({ ...params, rows } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
