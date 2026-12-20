import superjson from "superjson";
import { sql } from "kysely";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import type { Context } from "./_middleware";
import type { ConsumerRow, OutputType } from "./consumers_GET.schema";

export async function handle(_request: Request, _ctx: Context) {
  try {
    const res = await sql<ConsumerRow>`
      with tgt as (
        select e.consumer_id,
          sum(e.amount - coalesce(al.alloc, 0))::int as outstanding
        from ledger_entries e
        left join (
          select a.target_id, sum(a.amount) as alloc
          from payment_allocations a
          join ledger_entries p on p.id = a.payment_id and p.voided_at is null
          group by a.target_id
        ) al on al.target_id = e.id
        where e.kind in ('opening_arrears', 'bill') and e.voided_at is null
        group by e.consumer_id
      ),
      pay as (
        select p.consumer_id,
          sum(p.amount - coalesce(pa.alloc, 0))::int as credit
        from ledger_entries p
        left join (
          select payment_id, sum(amount) as alloc from payment_allocations group by payment_id
        ) pa on pa.payment_id = p.id
        where p.kind = 'payment' and p.voided_at is null
        group by p.consumer_id
      )
      select c.id, c.plot_no, c.name, c.phone, c.login_code, c.monthly_tariff, c.active,
        coalesce((select sum(e.amount) from ledger_entries e where e.consumer_id = c.id and e.kind = 'opening_arrears' and e.voided_at is null), 0)::int as opening_balance,
        coalesce(tgt.outstanding, 0)::int as outstanding,
        coalesce(pay.credit, 0)::int as credit
      from consumers c
      left join tgt on tgt.consumer_id = c.id
      left join pay on pay.consumer_id = c.id
      order by c.plot_no`.execute(db);
    return new Response(superjson.stringify({ consumers: res.rows } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
