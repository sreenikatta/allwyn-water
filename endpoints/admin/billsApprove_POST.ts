import superjson from "superjson";
import { sql } from "kysely";
import { billProposal } from "../../helpers/billProposal";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import { ledger } from "../../helpers/ledger";
import { periods } from "../../helpers/periods";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./billsApprove_POST.schema";

export async function handle(request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can approve monthly bills", 403);
    const input = schema.parse(superjson.parse(await request.text()));
    if (input.period > periods.current()) httpFail.raise("You cannot bill a future month", 400);

    const result = await db.transaction().execute(async (trx): Promise<OutputType> => {
      await sql`select pg_advisory_xact_lock(7315)`.execute(trx);
      const rows = await billProposal(trx, input.period);
      if (rows.length === 0) httpFail.raise("Nothing left to bill for this month", 400);
      const total = rows.reduce((s, r) => s + r.amount, 0);
      if (total !== input.expectedTotal) {
        httpFail.raise("The list changed since you reviewed it. Reload the page and check it again.", 409);
      }

      for (let i = 0; i < rows.length; i += 500) {
        await trx
          .insertInto("ledgerEntries")
          .values(
            rows.slice(i, i + 500).map((r) => ({
              consumerId: r.consumerId,
              kind: "bill" as const,
              period: input.period,
              amount: r.amount,
              createdBy: admin.id,
            })),
          )
          .execute();
      }

      await trx
        .insertInto("billRuns")
        .values({ period: input.period, approvedBy: admin.id, billCount: rows.length, totalAmount: total })
        .onConflict((oc) =>
          oc.column("period").doUpdateSet((eb) => ({
            billCount: eb("billRuns.billCount", "+", rows.length),
            totalAmount: eb("billRuns.totalAmount", "+", total),
          })),
        )
        .execute();

      // Advance payments made earlier are applied to the new bills straight away.
      const ids = rows.map((r) => r.consumerId);
      const withCredit = await sql<{ consumerId: number }>`
        select distinct p.consumer_id
        from ledger_entries p
        where p.kind = 'payment' and p.voided_at is null
          and p.consumer_id in (${sql.join(ids)})
          and p.amount > coalesce((select sum(a.amount) from payment_allocations a where a.payment_id = p.id), 0)`.execute(trx);
      for (const c of withCredit.rows) await ledger.autoApplyCredit(trx, c.consumerId);

      return { period: input.period, count: rows.length, total, creditApplied: withCredit.rows.length };
    });
    return new Response(superjson.stringify(result satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
