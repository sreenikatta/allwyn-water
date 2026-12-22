import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  kind: z.literal("statement"),
  from: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  to: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  by: z.enum(["receipt", "payment"]),
  format: z.enum(["csv", "xlsx"]),
});
export type InputType = z.infer<typeof schema>;
export type OutputType = { url: string };

export const postAdminExportLink = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const result = await fetch("/_api/admin/exportLink", {
    method: "POST",
    body: superjson.stringify(schema.parse(body)),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};
