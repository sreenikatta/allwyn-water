import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = {
  period: string;
  billedAmount: number;
  billedCount: number;
  collectedAmount: number;
  receiptCount: number;
  outstandingTotal: number;
  consumersWithDues: number;
  creditTotal: number;
  consumerCount: number;
};

export const getAdminSummary = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const qs = new URLSearchParams({ period: validated.period });
  const result = await fetch(`/_api/admin/summary?${qs}`, { method: "GET", ...init });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};
