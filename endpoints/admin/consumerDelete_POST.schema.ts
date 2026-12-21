import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({ consumerId: z.number().int().positive() });
export type InputType = z.infer<typeof schema>;
export type OutputType = { plotNo: string; billsRemoved: number };

export const postAdminConsumerDelete = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const result = await fetch("/_api/admin/consumerDelete", {
    method: "POST",
    body: superjson.stringify(schema.parse(body)),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};
