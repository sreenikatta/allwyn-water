import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  /** The total the admin reviewed; the approval is refused if the list has changed since. */
  expectedTotal: z.number().int().min(0),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = { period: string; count: number; total: number; creditApplied: number };

export const postAdminBillsApprove = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validatedInput = schema.parse(body);
  const result = await fetch(`/_api/admin/billsApprove`, {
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
