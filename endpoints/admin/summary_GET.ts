import superjson from "superjson";
import { sql } from "kysely";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./summary_GET.schema";

export async function handle(request: Request, _ctx: Context) {
  try {
    const { period } = schema.parse({ period: new URL(request.url).searchParams.get("period") });
    const res = await sql<Omit<OutputType, "period">>`
      with tgt as (
        select e.id, e.consumer_id,
          e.amount - coalesce(sum(a.amount) filter (where p.voided_at is null), 0) as outstanding
        from ledger_entries e
        left join payment_allocations a on a.target_id = e.id
        left join ledger_entries p on p.id = a.payment_id
        where e.kind in ('opening_arrears', 'bill') and e.voided_at is null
        group by e.id
      ),
      pay as (
        select p.id, p.amount - coalesce((select sum(a.amount) from payment_allocations a where a.payment_id = p.id), 0) as remaining
        from ledger_entries p where p.kind = 'payment' and p.voided_at is null
      )
      select
        (select coalesce(sum(amount), 0) from ledger_entries where kind = 'bill' and period = ${period} and voided_at is null)::int as billed_amount,
        (select count(*) from ledger_entries where kind = 'bill' and period = ${period} and voided_at is null)::int as billed_count,
        (select coalesce(sum(amount), 0) from ledger_entries where kind = 'payment' and voided_at is null and to_char(pay_date, 'YYYY-MM') = ${period})::int as collected_amount,
        (select count(*) from receipts r join ledger_entries p on p.id = r.payment_id where r.voided_at is null and to_char(p.pay_date, 'YYYY-MM') = ${period})::int as receipt_count,
        (select coalesce(sum(outstanding), 0) from tgt)::int as outstanding_total,
        (select count(distinct consumer_id) from tgt where outstanding > 0)::int as consumers_with_dues,
        (select coalesce(sum(remaining), 0) from pay)::int as credit_total,
        (select count(*) from consumers where active)::int as consumer_count`.execute(db);
    return new Response(superjson.stringify({ period, ...res.rows[0] } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
