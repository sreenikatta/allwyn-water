import superjson from "superjson";
import { sql } from "kysely";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./consumerDelete_POST.schema";

/**
 * Super Admin only. Removes a plot together with its bills, arrears and voided payment records.
 * A plot with a live (not void) receipt is refused: void those receipts first, or mark the plot inactive.
 */
export async function handle(request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can remove plots", 403);
    const input = schema.parse(superjson.parse(await request.text()));

    const result = await db.transaction().execute(async (trx): Promise<OutputType> => {
      const plot = await trx.selectFrom("consumers").select(["id", "plotNo"]).where("id", "=", input.consumerId).forUpdate().executeTakeFirst();
      if (!plot) httpFail.raise("Plot not found", 404);

      const entries = await trx
        .selectFrom("ledgerEntries")
        .select(["id", "kind", "period", "amount", "voidedAt"])
        .where("consumerId", "=", plot.id)
        .execute();
      const paymentIds = entries.filter((e) => e.kind === "payment").map((e) => e.id);

      if (paymentIds.length > 0) {
        const live = await trx
          .selectFrom("receipts")
          .select("id")
          .where("paymentId", "in", paymentIds)
          .where("voidedAt", "is", null)
          .limit(1)
          .executeTakeFirst();
        if (live) {
          httpFail.raise("This plot has receipts. Void its receipts first, or mark the plot inactive instead.", 409);
        }
      }

      const ids = entries.map((e) => e.id);
      if (ids.length > 0) {
        await trx
          .deleteFrom("paymentAllocations")
          .where((eb) => eb.or([eb("paymentId", "in", ids), eb("targetId", "in", ids)]))
          .execute();
        if (paymentIds.length > 0) await trx.deleteFrom("receipts").where("paymentId", "in", paymentIds).execute();

        // Keep each month's bill-run totals in step with the bills that are going away.
        const perPeriod = new Map<string, { count: number; total: number }>();
        for (const e of entries) {
          if (e.kind === "bill" && e.period && !e.voidedAt) {
            const cur = perPeriod.get(e.period) ?? { count: 0, total: 0 };
            cur.count += 1;
            cur.total += e.amount;
            perPeriod.set(e.period, cur);
          }
        }
        for (const [period, v] of perPeriod) {
          await trx
            .updateTable("billRuns")
            .set({
              billCount: sql<number>`greatest(bill_count - ${v.count}, 0)`,
              totalAmount: sql<number>`greatest(total_amount - ${v.total}, 0)`,
            })
            .where("period", "=", period)
            .execute();
        }
        await trx.deleteFrom("ledgerEntries").where("id", "in", ids).execute();
      }
      await trx.deleteFrom("consumers").where("id", "=", plot.id).execute();

      return { plotNo: plot.plotNo, billsRemoved: entries.filter((e) => e.kind === "bill").length };
    });
    return new Response(superjson.stringify(result satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
