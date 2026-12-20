import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  consumerId: z.number().int().positive(),
  loginCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,12}$/, "Security code must be 4–12 letters or numbers").optional(),
});
export type InputType = z.infer<typeof schema>;
export type OutputType = { loginCode: string; affectedPlots: number };

export const postAdminConsumerCodeReset = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const result = await fetch("/_api/admin/consumerCodeReset", {
    method: "POST",
    body: superjson.stringify(schema.parse(body)),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};
