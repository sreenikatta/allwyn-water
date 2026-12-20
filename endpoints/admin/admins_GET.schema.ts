import superjson from "superjson";
import type { AdminRole } from "../../helpers/schema";

export type AdminRow = { id: number; name: string; role: AdminRole; active: boolean; createdAt: Date };
export type OutputType = { admins: AdminRow[] };

export const getAdminTeam = async (init?: RequestInit): Promise<OutputType> => {
  const result = await fetch("/_api/admin/admins", { ...init });
  if (!result.ok) throw new Error(superjson.parse<{ error: string }>(await result.text()).error);
  return superjson.parse<OutputType>(await result.text());
};
