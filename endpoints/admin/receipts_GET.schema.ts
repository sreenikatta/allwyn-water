import { z } from "zod";
import superjson from "superjson";
import type { ReceiptView } from "../../helpers/ledger";

/** What the URL carries: every value arrives as a string. */
export const urlSchema = z.object({
  consumerId: z.coerce.number().int().positive().optional(),
  includeVoid: z.enum(["1", "0"]).optional(),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
});

export type Params = { consumerId?: number; includeVoid?: boolean; limit?: number };

export type OutputType = { receipts: ReceiptView[] };

export const getAdminReceipts = async (params: Params, init?: RequestInit): Promise<OutputType> => {
  const qs = new URLSearchParams();
  if (params.consumerId !== undefined) qs.set("consumerId", String(params.consumerId));
  if (params.includeVoid !== undefined) qs.set("includeVoid", params.includeVoid ? "1" : "0");
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  const result = await fetch(`/_api/admin/receipts?${qs}`, { method: "GET", ...init });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};
