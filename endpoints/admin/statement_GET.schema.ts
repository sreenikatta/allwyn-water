import { z } from "zod";
import superjson from "superjson";
import type { StatementRow } from "../../helpers/statement";

export const schema = z.object({
  from: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose the starting month"),
  to: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose the ending month"),
  by: z.enum(["receipt", "payment"]),
});
export type InputType = z.infer<typeof schema>;
export type OutputType = InputType & { rows: StatementRow[] };

export const getAdminStatement = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const v = schema.parse(params);
  const qs = new URLSearchParams({ from: v.from, to: v.to, by: v.by });
  const result = await fetch(`/_api/admin/statement?${qs}`, { method: "GET", ...init });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};
