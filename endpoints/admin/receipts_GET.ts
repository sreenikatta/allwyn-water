import superjson from "superjson";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import { ledger } from "../../helpers/ledger";
import type { Context } from "./_middleware";
import { urlSchema, type OutputType } from "./receipts_GET.schema";

export async function handle(request: Request, _ctx: Context) {
  try {
    const raw = Object.fromEntries(new URL(request.url).searchParams);
    const params = urlSchema.parse(raw);
    const receipts = await ledger.receiptsView(db, {
      consumerId: params.consumerId,
      includeVoid: params.includeVoid === "1",
      limit: params.limit ?? 300,
    });
    return new Response(superjson.stringify({ receipts } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
