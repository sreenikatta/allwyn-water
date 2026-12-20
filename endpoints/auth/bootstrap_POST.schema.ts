import { z } from "zod";
import superjson from "superjson";
import type { AdminRole } from "../../helpers/schema";

export const schema = z.object({
  name: z.string().trim().min(2).max(40),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = {
  token: string;
  admin: { id: number; name: string; role: AdminRole };
};

export const postAuthBootstrap = async (body: InputType, init?: RequestInit): Promise<OutputType> => {
  const validatedInput = schema.parse(body);
  const result = await fetch(`/_api/auth/bootstrap`, {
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
