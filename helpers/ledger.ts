import { sql, type Kysely } from "kysely";
import type { ApplyToPref, DB, PayMode } from "./schema";
import { httpFail } from "./httpFail";
import { receiptToken } from "./receiptToken";

type Ex = Kysely<DB>;

export type Target = {
  id: number;
  kind: "opening_arrears" | "bill";
  period: string | null;
  amount: number;
  outstanding: number;
};

export type ReceiptView = {
  receiptId: number;
  receiptNo: string;
  /** The date on the receipt (YYYY-MM-DD). Can be later than the payment date. */
  receiptDate: string;
  /** Unguessable token that opens this receipt's print page. */
  printToken: string;
  approvedAt: Date;
  approvedByName: string;
  voided: boolean;
  voidReason: string | null;
  paymentId: number;
  consumerId: number;
  plotNo: string;
  name: string;
  amount: number;
  payDate: string;
  payMode: PayMode;
  refNo: string | null;
  applyTo: ApplyToPref | null;
  note: string | null;
  allocations: { label: string; amount: number }[];
  advance: number;
};

type PaymentInput = {
  consumerId: number;
  amount: number;
  payDate: string;
  payMode: PayMode;
  refNo: string | null;
  applyTo: ApplyToPref;
  note: string | null;
  /** Typed by the committee from the receipt book. The system never generates it. */
  receiptNo: string;
  /** YYYY-MM-DD: the day the receipt is issued. */
  receiptDate: string;
  adminId: number;
};

/** Every bill / opening-arrears entry with what is still unpaid. Voided payments never count. */
async function targets(ex: Ex, consumerId: number): Promise<Target[]> {
  const res = await sql<Target>`
    select e.id, e.kind, e.period, e.amount,
      (e.amount - coalesce(sum(a.amount) filter (where p.voided_at is null), 0))::int as outstanding
    from ledger_entries e
    left join payment_allocations a on a.target_id = e.id
    left join ledger_entries p on p.id = a.payment_id
    where e.consumer_id = ${consumerId}
      and e.kind in ('opening_arrears', 'bill')
      and e.voided_at is null
    group by e.id
    order by e.period asc nulls first, e.id asc`.execute(ex);
  return res.rows;
}

async function credit(ex: Ex, consumerId: number): Promise<number> {
  const res = await sql<{ credit: number }>`
    select coalesce(sum(p.amount - coalesce(
      (select sum(a.amount) from payment_allocations a where a.payment_id = p.id), 0)), 0)::int as credit
    from ledger_entries p
    where p.consumer_id = ${consumerId} and p.kind = 'payment' and p.voided_at is null`.execute(ex);
  return res.rows[0]?.credit ?? 0;
}

async function allocate(
  ex: Ex,
  paymentId: number,
  consumerId: number,
  amount: number,
  applyTo: ApplyToPref,
): Promise<{ allocated: number; advance: number }> {
  let open = (await targets(ex, consumerId)).filter((t) => t.outstanding > 0);
  if (applyTo === "current") {
    const latest = await sql<{ period: string | null }>`
      select max(period) as period from ledger_entries
      where consumer_id = ${consumerId} and kind = 'bill' and voided_at is null`.execute(ex);
    const latestPeriod = latest.rows[0]?.period;
    const isCurrent = (t: Target) => t.kind === "bill" && t.period === latestPeriod;
    open = [...open.filter(isCurrent), ...open.filter((t) => !isCurrent(t))];
  }
  let remaining = amount;
  const rows: { paymentId: number; targetId: number; amount: number }[] = [];
  for (const t of open) {
    if (remaining <= 0) break;
    const part = Math.min(remaining, t.outstanding);
    rows.push({ paymentId, targetId: t.id, amount: part });
    remaining -= part;
  }
  if (rows.length > 0) await ex.insertInto("paymentAllocations").values(rows).execute();
  return { allocated: amount - remaining, advance: remaining };
}

export const ledger = {
  targets,
  credit,

  /** Advance money from earlier payments is applied to newly approved bills, oldest first. */
  async autoApplyCredit(ex: Ex, consumerId: number): Promise<void> {
    const res = await sql<{ id: number; remaining: number }>`
      select p.id, (p.amount - coalesce(
        (select sum(a.amount) from payment_allocations a where a.payment_id = p.id), 0))::int as remaining
      from ledger_entries p
      where p.consumer_id = ${consumerId} and p.kind = 'payment' and p.voided_at is null
      order by p.pay_date asc, p.id asc`.execute(ex);
    for (const p of res.rows) {
      if (p.remaining > 0) await allocate(ex, p.id, consumerId, p.remaining, "arrears");
    }
  },

  /** Record a payment, apply it to the chosen heads and issue the receipt, all in the caller's transaction. */
  async recordPayment(ex: Ex, input: PaymentInput): Promise<{ receiptId: number; receiptNo: string }> {
    const consumer = await ex
      .selectFrom("consumers")
      .select("id")
      .where("id", "=", input.consumerId)
      .executeTakeFirst();
    if (!consumer) httpFail.raise("Plot not found", 404);

    if (input.refNo && input.payMode !== "cash") {
      const dup = await ex
        .selectFrom("ledgerEntries")
        .select("id")
        .where("kind", "=", "payment")
        .where("voidedAt", "is", null)
        .where("payMode", "=", input.payMode)
        .where(sql<boolean>`lower(ref_no) = lower(${input.refNo})`)
        .executeTakeFirst();
      if (dup) httpFail.raise(`Reference ${input.refNo} is already recorded on another receipt`, 409);
    }

    const receiptNo = input.receiptNo.trim();
    if (!receiptNo) httpFail.raise("Enter the receipt number from your receipt book", 400);
    const taken = await ex
      .selectFrom("receipts")
      .select("id")
      .where("receiptNo", "=", receiptNo)
      .where("voidedAt", "is", null)
      .executeTakeFirst();
    if (taken) httpFail.raise(`Receipt number ${receiptNo} is already used`, 409);

    const payment = await ex
      .insertInto("ledgerEntries")
      .values({
        consumerId: input.consumerId,
        kind: "payment",
        amount: input.amount,
        payDate: input.payDate,
        payMode: input.payMode,
        refNo: input.refNo,
        applyTo: input.applyTo,
        note: input.note,
        createdBy: input.adminId,
      })
      .returning("id")
      .executeTakeFirstOrThrow();

    await allocate(ex, payment.id, input.consumerId, input.amount, input.applyTo);

    const receipt = await ex
      .insertInto("receipts")
      .values({
        receiptNo,
        paymentId: payment.id,
        approvedBy: input.adminId,
        approvedAt: new Date(`${input.receiptDate}T12:00:00+05:30`),
      })
      .returning("id")
      .executeTakeFirstOrThrow();
    return { receiptId: receipt.id, receiptNo };
  },

  /** Void a receipt and its payment. Allocations stop counting at once, so balances reverse exactly. */
  async voidReceipt(
    ex: Ex,
    receiptId: number,
    adminId: number,
    reason: string,
  ): Promise<{
    receiptNo: string;
    consumerId: number;
    amount: number;
    payDate: string;
    payMode: PayMode;
    refNo: string | null;
    applyTo: ApplyToPref | null;
    note: string | null;
  }> {
    const res = await sql<{
      paymentId: number;
      receiptNo: string;
      voidedAt: Date | null;
      consumerId: number;
      amount: number;
      payDate: string;
      payMode: PayMode;
      refNo: string | null;
      applyTo: ApplyToPref | null;
      note: string | null;
    }>`
      select r.payment_id, r.receipt_no, r.voided_at, p.consumer_id, p.amount,
        to_char(p.pay_date, 'YYYY-MM-DD') as pay_date, p.pay_mode, p.ref_no, p.apply_to, p.note
      from receipts r join ledger_entries p on p.id = r.payment_id
      where r.id = ${receiptId} for update of r`.execute(ex);
    const row = res.rows[0];
    if (!row) httpFail.raise("Receipt not found", 404);
    if (row.voidedAt) httpFail.raise("This receipt is already void", 409);

    await ex
      .updateTable("ledgerEntries")
      .set({ voidedAt: new Date(), voidedBy: adminId, voidReason: reason })
      .where("id", "=", row.paymentId)
      .execute();
    await ex.updateTable("receipts").set({ voidedAt: new Date() }).where("id", "=", receiptId).execute();
    return {
      receiptNo: row.receiptNo,
      consumerId: row.consumerId,
      amount: row.amount,
      payDate: row.payDate,
      payMode: row.payMode,
      refNo: row.refNo,
      applyTo: row.applyTo,
      note: row.note,
    };
  },

  async receiptsView(
    ex: Ex,
    opts: { consumerId?: number; receiptId?: number; includeVoid: boolean; limit: number },
  ): Promise<ReceiptView[]> {
    const res = await sql<Omit<ReceiptView, "allocations" | "advance" | "voided" | "printToken"> & { receiptVoidedAt: Date | null }>`
      select r.id as receipt_id, r.receipt_no, r.approved_at, r.voided_at as receipt_voided_at,
        to_char(r.approved_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as receipt_date,
        ad.name as approved_by_name, p.id as payment_id, p.amount, p.void_reason,
        to_char(p.pay_date, 'YYYY-MM-DD') as pay_date, p.pay_mode, p.ref_no, p.apply_to, p.note,
        c.id as consumer_id, c.plot_no, c.name
      from receipts r
      join ledger_entries p on p.id = r.payment_id
      join consumers c on c.id = p.consumer_id
      join admins ad on ad.id = r.approved_by
      where (${opts.consumerId ?? null}::int is null or p.consumer_id = ${opts.consumerId ?? null}::int)
        and (${opts.receiptId ?? null}::int is null or r.id = ${opts.receiptId ?? null}::int)
        and (${opts.includeVoid} or r.voided_at is null)
      order by r.approved_at desc, r.id desc
      limit ${opts.limit}`.execute(ex);
    if (res.rows.length === 0) return [];

    const ids = res.rows.map((r) => r.paymentId);
    const allocRes = await sql<{ paymentId: number; amount: number; kind: string; period: string | null }>`
      select a.payment_id, a.amount, e.kind, e.period
      from payment_allocations a join ledger_entries e on e.id = a.target_id
      where a.payment_id in (${sql.join(ids)})
      order by e.period asc nulls first, a.id asc`.execute(ex);

    return res.rows.map((r) => {
      const mine = allocRes.rows.filter((a) => a.paymentId === r.paymentId);
      const allocated = mine.reduce((s, a) => s + a.amount, 0);
      const { receiptVoidedAt, ...rest } = r;
      return {
        ...rest,
        voided: receiptVoidedAt !== null,
        printToken: receiptToken(r.receiptId),
        allocations: mine.map((a) => ({
          label: a.kind === "opening_arrears" ? "Opening arrears" : (a.period ?? "Bill"),
          amount: a.amount,
        })),
        advance: r.amount - allocated,
      };
    });
  },
};
