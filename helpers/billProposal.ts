import { sql, type Kysely } from "kysely";
import type { DB } from "./schema";

export type ProposedBill = { consumerId: number; plotNo: string; name: string; amount: number };

/** Active plots with a tariff that do not yet have a (non-void) bill for the period. */
export async function billProposal(ex: Kysely<DB>, period: string): Promise<ProposedBill[]> {
  const res = await sql<ProposedBill>`
    select c.id as consumer_id, c.plot_no, c.name, c.monthly_tariff as amount
    from consumers c
    where c.active and c.monthly_tariff > 0
      and not exists (
        select 1 from ledger_entries e
        where e.consumer_id = c.id and e.kind = 'bill' and e.period = ${period} and e.voided_at is null
      )
    order by c.plot_no`.execute(ex);
  return res.rows;
}
