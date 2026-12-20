import superjson from "superjson";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./openingBalance_POST.schema";

export async function handle(request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can correct opening balances", 403);
    const input = schema.parse(superjson.parse(await request.text()));
    const result = await db.transaction().execute(async (trx): Promise<OutputType> => {
      const consumer = await trx.selectFrom("consumers").select("id").where("id", "=", input.consumerId).executeTakeFirst();
      if (!consumer) httpFail.raise("Plot not found", 404);
      const old = await trx.selectFrom("ledgerEntries").select(["id", "amount"]).where("consumerId", "=", input.consumerId).where("kind", "=", "opening_arrears").where("voidedAt", "is", null).orderBy("id", "asc").execute();
      const oldAmount = old.reduce((sum, entry) => sum + entry.amount, 0);
      const oldIds = old.map((entry) => entry.id);
      const allocations = oldIds.length ? await trx.selectFrom("paymentAllocations").innerJoin("ledgerEntries as p", "p.id", "paymentAllocations.paymentId").select(["paymentAllocations.id", "paymentAllocations.amount", "paymentAllocations.paymentId"]).where("paymentAllocations.targetId", "in", oldIds).where("p.voidedAt", "is", null).orderBy("paymentAllocations.id", "asc").execute() : [];
      const allocated = allocations.reduce((sum, row) => sum + row.amount, 0);
      let remaining = Math.min(input.amount, allocated);
      const retained: number[] = [];
      for (const row of allocations) {
        const keep = Math.min(row.amount, remaining);
        remaining -= keep;
        if (keep > 0) {
          await trx.updateTable("paymentAllocations").set({ amount: keep }).where("id", "=", row.id).execute();
          retained.push(row.id);
        } else {
          await trx.deleteFrom("paymentAllocations").where("id", "=", row.id).execute();
        }
      }
      if (oldIds.length) {
        await trx.updateTable("ledgerEntries").set({ voidedAt: new Date(), voidedBy: admin.id, voidReason: `Opening balance corrected: ${input.reason}` }).where("id", "in", oldIds).execute();
      }
      let newTargetId: number | null = null;
      if (input.amount > 0) {
        const inserted = await trx.insertInto("ledgerEntries").values({ consumerId: input.consumerId, kind: "opening_arrears", amount: input.amount, note: `Corrected opening balance (was ₹${oldAmount}). Reason: ${input.reason}`, createdBy: admin.id }).returning("id").executeTakeFirstOrThrow();
        newTargetId = inserted.id;
      }
      if (newTargetId && retained.length) await trx.updateTable("paymentAllocations").set({ targetId: newTargetId }).where("id", "in", retained).execute();
      return { consumerId: input.consumerId, oldAmount, newAmount: input.amount, adjustedAllocations: retained.length };
    });
    return new Response(superjson.stringify(result satisfies OutputType));
  } catch (error) { return httpFail.toResponse(error); }
}
