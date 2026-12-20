import { z } from "zod";
import superjson from "superjson";
import type { ReceiptView } from "../../helpers/ledger";

export const schema = z.object({
  query: z.string().trim().min(3, "Enter your plot number or phone number").max(40),
  code: z.string().trim().min(4, "Enter your security code").max(12),
});

export type InputType = z.infer<typeof schema>;

export type PlotView = {
  consumerId: number;
  plotNo: string;
  name: string;
  monthlyTariff: number;
  opening: { amount: number; outstanding: number } | null;
  bills: { period: string; amount: number; outstanding: number }[];
  totalDue: number;
  credit: number;
  receipts: ReceiptView[];
};

export type OutputType = { plots: PlotView[] };

export const postConsumerLookup = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validatedInput = schema.parse(body);
  const result = await fetch(`/_api/consumer/lookup`, {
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
