import { z } from "zod";
import superjson from "superjson";
import type { AdminRole } from "../../helpers/schema";

export const schema = z.object({
  name: z.string().trim().min(2).max(80),
  password: z.string().min(10).max(128),
  role: z.enum(["treasurer", "secretary"]),
});
export type InputType = z.infer<typeof schema>;
export type OutputType = { admin: { id: number; name: string; role: AdminRole; active: boolean } };

export const postAdminCreate = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const result = await fetch("/_api/admin/adminCreate", {
    method: "POST", body: superjson.stringify(schema.parse(body)), ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};
