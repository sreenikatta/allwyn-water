import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  id: z.number().int().positive().optional(),
  plotNo: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-D]-\d{1,3}(\/\d+)?$/, "Plot must look like A-001, B-147 or A-451/1"),
  name: z.string().trim().min(2, "Enter the owner's name").max(80),
  phone: z.string().trim().max(20).nullable().optional(),
  /** Optional custom member login code; omitted means keep/generate automatically. */
  loginCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,12}$/, "Security code must be 4–12 letters or numbers").optional(),
  monthlyTariff: z.number().int().min(0).max(100000),
  active: z.boolean(),
  /** Only used when creating a plot. */
  openingArrears: z.number().int().min(0).max(10_000_000).optional(),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = { consumerId: number; loginCode: string; created: boolean };

export const postAdminConsumer = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validatedInput = schema.parse(body);
  const result = await fetch(`/_api/admin/consumer`, {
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
