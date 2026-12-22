import { sql, type Kysely } from "kysely";
import type { DB } from "./schema";

export type StatementBy = "receipt" | "payment";

export type StatementRow = {
  plotNo: string;
  name: string;
  phone: string | null;
  active: boolean;
  /** Amount payable on the first day of the period. Negative means advance paid. */
  openingBalance: number;
  billed: number;
  collected: number;
  /** Payable at the end of the period (negative = advance). */
  closingBalance: number;
};

/**
 * One row per plot for the months from..to (YYYY-MM, inclusive).
 * Opening balance = old arrears + bills before the period - payments before the period.
 * Payments are counted by receipt date (default) or by the date the member paid.
 */
export async function statementRows(
  ex: Kysely<DB>,
  p: { from: string; to: string; by: StatementBy },
): Promise<StatementRow[]> {
  const dateOf = p.by === "payment" ? sql.raw("pay.pay_date") : sql.raw("(r.approved_at at time zone 'Asia/Kolkata')::date");
  const res = await sql<StatementRow>`
    with charges as (
      select consumer_id,
        coalesce(sum(amount) filter (where kind = 'opening_arrears' or (kind = 'bill' and period < ${p.from}::text)), 0)::int as ob_charges,
        coalesce(sum(amount) filter (where kind = 'bill' and period >= ${p.from}::text and period <= ${p.to}::text), 0)::int as billed
      from ledger_entries
      where voided_at is null and kind in ('opening_arrears', 'bill')
      group by consumer_id
    ),
    paid as (
      select pay.consumer_id,
        coalesce(sum(pay.amount) filter (where ${dateOf} < to_date(${p.from}::text || '-01', 'YYYY-MM-DD')), 0)::int as ob_paid,
        coalesce(sum(pay.amount) filter (where ${dateOf} >= to_date(${p.from}::text || '-01', 'YYYY-MM-DD')
          and ${dateOf} < (to_date(${p.to}::text || '-01', 'YYYY-MM-DD') + interval '1 month')), 0)::int as collected
      from ledger_entries pay
      join receipts r on r.payment_id = pay.id and r.voided_at is null
      where pay.kind = 'payment' and pay.voided_at is null
      group by pay.consumer_id
    )
    select c.plot_no, c.name, c.phone, c.active,
      (coalesce(ch.ob_charges, 0) - coalesce(pd.ob_paid, 0))::int as opening_balance,
      coalesce(ch.billed, 0)::int as billed,
      coalesce(pd.collected, 0)::int as collected,
      (coalesce(ch.ob_charges, 0) - coalesce(pd.ob_paid, 0) + coalesce(ch.billed, 0) - coalesce(pd.collected, 0))::int as closing_balance
    from consumers c
    left join charges ch on ch.consumer_id = c.id
    left join paid pd on pd.consumer_id = c.id
    order by c.plot_no`.execute(ex);
  return res.rows;
}

/** The statement as a table (title lines, header, one row per plot, TOTAL) for CSV and Excel files. */
export function statementTable(
  rows: StatementRow[],
  meta: { from: string; to: string; by: StatementBy },
): (string | number)[][] {
  const totals = { ob: 0, billed: 0, collected: 0, pay: 0, adv: 0 };
  const body = rows.map((r, i) => {
    const pay = Math.max(r.closingBalance, 0);
    const adv = Math.max(-r.closingBalance, 0);
    totals.ob += r.openingBalance;
    totals.billed += r.billed;
    totals.collected += r.collected;
    totals.pay += pay;
    totals.adv += adv;
    return [i + 1, r.plotNo, r.name, r.phone ?? "", r.openingBalance, r.billed, r.collected, pay, adv];
  });
  return [
    ["Allwyn Housing Colony Welfare Association · Phase 2"],
    [`Water bill statement: ${meta.from} to ${meta.to} (payments counted by ${meta.by === "payment" ? "payment date" : "receipt date"})`],
    ["Opening balance (OB) is the amount payable on the first day of the period; a negative figure means advance paid."],
    [],
    ["Sl.No", "Plot no", "Name", "Mobile", "Opening balance (OB)", "Billed", "Payment collected", "Balance payable", "Advance"],
    ...body,
    ["", "", "TOTAL", "", totals.ob, totals.billed, totals.collected, totals.pay, totals.adv],
  ];
}
