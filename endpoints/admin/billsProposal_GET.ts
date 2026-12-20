import superjson from "superjson";
import { billProposal } from "../../helpers/billProposal";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./billsProposal_GET.schema";

export async function handle(request: Request, _ctx: Context) {
  try {
    const { period } = schema.parse({ period: new URL(request.url).searchParams.get("period") });
    const run = await db.selectFrom("billRuns").select("approvedAt").where("period", "=", period).executeTakeFirst();
    const rows = await billProposal(db, period);
    const total = rows.reduce((s, r) => s + r.amount, 0);
    return new Response(superjson.stringify({ period, approvedAt: run?.approvedAt ?? null, rows, total } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
