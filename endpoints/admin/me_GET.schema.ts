import superjson from "superjson";
import type { AdminRole } from "../../helpers/schema";

export type OutputType = { admin: { id: number; name: string; role: AdminRole } };

export const getAdminMe = async (init?: RequestInit): Promise<OutputType> => {
  const result = await fetch(`/_api/admin/me`, { method: "GET", ...init });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};
