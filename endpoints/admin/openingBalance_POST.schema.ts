import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  consumerId: z.number().int().positive(),
  amount: z.number().int().min(0).max(10_000_000),
  reason: z.string().trim().min(3).max(240),
});

export type InputType = z.infer<typeof schema>;
export type OutputType = { consumerId: number; oldAmount: number; newAmount: number; adjustedAllocations: number };

export const postOpeningBalance = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const result = await fetch("/_api/admin/openingBalance", {
    method: "POST", body: superjson.stringify(schema.parse(body)), ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};
