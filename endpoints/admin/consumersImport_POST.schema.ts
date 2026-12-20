import { z } from "zod";
import superjson from "superjson";

export const rowSchema = z.object({
  plotNo: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-D]-\d{1,3}(\/\d+)?$/, "Plot must look like A-001, B-147 or A-451/1"),
  name: z.string().trim().min(2, "Name is missing").max(80),
  phone: z.string().trim().max(30).nullable().optional(),
  monthlyTariff: z.number().int().min(0).max(100000).optional(),
  openingArrears: z.number().int().min(0).max(10_000_000).optional(),
});

export const schema = z.object({
  rows: z.array(rowSchema).min(1, "The file has no rows").max(2000),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = {
  total: number;
  created: number;
  updated: number;
  arrearsAdded: number;
  arrearsSkipped: number;
};

export const postAdminConsumersImport = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validatedInput = schema.parse(body);
  const result = await fetch(`/_api/admin/consumersImport`, {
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
