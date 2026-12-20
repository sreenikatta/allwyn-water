import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10, "New password must be at least 10 characters").max(128),
});
export type InputType = z.infer<typeof schema>;
export type OutputType = { ok: true };

export const postAdminPasswordChange = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const result = await fetch("/_api/admin/passwordChange", {
    method: "POST",
    body: superjson.stringify(schema.parse(body)),
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};
