import superjson from "superjson";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import { ledger } from "../../helpers/ledger";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./paymentVoid_POST.schema";

export async function handle(request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can void receipts", 403);
    const input = schema.parse(superjson.parse(await request.text()));
    await db.transaction().execute((trx) => ledger.voidReceipt(trx, input.receiptId, admin.id, input.reason));
    return new Response(superjson.stringify({ ok: true } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
