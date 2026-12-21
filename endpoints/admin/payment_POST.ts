import superjson from "superjson";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import { ledger } from "../../helpers/ledger";
import { periods } from "../../helpers/periods";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./payment_POST.schema";

export async function handle(request: Request, { admin }: Context) {
  try {
    const input = schema.parse(superjson.parse(await request.text()));
    if (Number.isNaN(Date.parse(input.payDate))) httpFail.raise("Payment date is not valid", 400);
    if (input.payDate > periods.today()) httpFail.raise("Payment date cannot be in the future", 400);
    if (Number.isNaN(Date.parse(input.receiptDate))) httpFail.raise("Receipt date is not valid", 400);
    if (input.receiptDate > periods.today()) httpFail.raise("Receipt date cannot be in the future", 400);

    const receipt = await db.transaction().execute(async (trx) => {
      const made = await ledger.recordPayment(trx, {
        consumerId: input.consumerId,
        amount: input.amount,
        payDate: input.payDate,
        payMode: input.payMode,
        refNo: input.refNo?.trim() || null,
        applyTo: input.applyTo,
        note: input.note?.trim() || null,
        receiptNo: input.receiptNo.trim(),
        receiptDate: input.receiptDate,
        adminId: admin.id,
      });
      const [view] = await ledger.receiptsView(trx, { receiptId: made.receiptId, includeVoid: true, limit: 1 });
      return view;
    });
    return new Response(superjson.stringify({ receipt } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
