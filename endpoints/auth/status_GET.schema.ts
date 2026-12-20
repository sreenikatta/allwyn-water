export type OutputType = { hasAdmin: boolean };

import superjson from "superjson";

export const getAuthStatus = async (init?: RequestInit): Promise<OutputType> => {
  const result = await fetch(`/_api/auth/status`, { method: "GET", ...init });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};
