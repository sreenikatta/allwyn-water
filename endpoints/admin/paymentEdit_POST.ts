import superjson from "superjson";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import { ledger } from "../../helpers/ledger";
import { paymentEditChangesBalance } from "../../helpers/paymentEdit";
import { periods } from "../../helpers/periods";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./paymentEdit_POST.schema";

/**
 * Editing a receipt. Receipt number, receipt date, payment date, mode, reference and note are only labels,
 * so they are saved in place. Changing the plot, amount or where it is applied reverses the old receipt
 * exactly and re-issues it, all inside one database transaction.
 */
export async function handle(request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can edit receipts", 403);
    const input = schema.parse(superjson.parse(await request.text()));
    if (Number.isNaN(Date.parse(input.payDate))) httpFail.raise("Payment date is not valid", 400);
    if (input.payDate > periods.today()) httpFail.raise("Payment date cannot be in the future", 400);
    if (Number.isNaN(Date.parse(input.receiptDate))) httpFail.raise("Receipt date is not valid", 400);
    if (input.receiptDate > periods.today()) httpFail.raise("Receipt date cannot be in the future", 400);
    const receiptNo = input.receiptNo.trim();

    const receipt = await db.transaction().execute(async (trx) => {
      const existing = await trx.selectFrom("receipts as r")
        .innerJoin("ledgerEntries as p", "p.id", "r.paymentId")
        .select(["r.id as receiptId", "r.receiptNo", "r.voidedAt as receiptVoidedAt", "p.id as paymentId", "p.consumerId", "p.amount", "p.applyTo"])
        .where("r.id", "=", input.receiptId)
        .forUpdate()
        .executeTakeFirst();
      if (!existing) httpFail.raise("Receipt not found", 404);
      if (existing.receiptVoidedAt) httpFail.raise("This receipt is already void", 409);

      const balanceChanged = paymentEditChangesBalance(existing, input);
      if (!balanceChanged) {
        const clash = await trx.selectFrom("receipts")
          .select("id")
          .where("receiptNo", "=", receiptNo)
          .where("voidedAt", "is", null)
          .where("id", "<>", input.receiptId)
          .executeTakeFirst();
        if (clash) httpFail.raise(`Receipt number ${receiptNo} is already used`, 409);

        // Labels only: saving them must never allocate the same money a second time.
        await trx.updateTable("ledgerEntries").set({
          payDate: input.payDate,
          payMode: input.payMode,
          refNo: input.refNo?.trim() || null,
          note: input.note?.trim() || null,
        }).where("id", "=", existing.paymentId).execute();
        await trx.updateTable("receipts").set({
          receiptNo,
          approvedAt: new Date(`${input.receiptDate}T12:00:00+05:30`),
        }).where("id", "=", input.receiptId).execute();
        const [view] = await ledger.receiptsView(trx, { receiptId: input.receiptId, includeVoid: true, limit: 1 });
        return view;
      }

      await ledger.voidReceipt(trx, input.receiptId, admin.id, "Edited and re-issued");
      const made = await ledger.recordPayment(trx, {
        consumerId: input.consumerId,
        amount: input.amount,
        payDate: input.payDate,
        payMode: input.payMode,
        refNo: input.refNo?.trim() || null,
        applyTo: input.applyTo,
        note: input.note?.trim() || null,
        receiptNo,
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
