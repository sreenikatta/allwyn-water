import { z } from "zod";
import superjson from "superjson";
import type { ReceiptView } from "../../helpers/ledger";

export const paymentFields = {
  consumerId: z.number().int().positive(),
  amount: z.number().int().min(1, "Enter the amount received").max(1_000_000),
  payDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the payment date"),
  payMode: z.enum(["upi", "cash", "cheque", "dd", "bank_transfer"]),
  refNo: z.string().trim().max(60).nullable().optional(),
  applyTo: z.enum(["arrears", "current"]),
  note: z.string().trim().max(200).nullable().optional(),
  /** Typed from the paper receipt book. The system does not generate receipt numbers. */
  receiptNo: z.string().trim().min(1, "Enter the receipt number").max(20),
  /** The date on the receipt: it can be later than the payment date. */
  receiptDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the receipt date"),
};

export const schema = z.object(paymentFields);

export type InputType = z.infer<typeof schema>;

export type OutputType = { receipt: ReceiptView };

export const postAdminPayment = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validatedInput = schema.parse(body);
  const result = await fetch(`/_api/admin/payment`, {
    method: "POST",
    body: superjson.stringify(validatedInput),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};
