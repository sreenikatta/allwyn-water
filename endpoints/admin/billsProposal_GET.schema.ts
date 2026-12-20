import { z } from "zod";
import superjson from "superjson";
import type { ProposedBill } from "../../helpers/billProposal";

export const schema = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must look like 2026-12"),
});

export type InputType = z.infer<typeof schema>;

export type OutputType = {
  period: string;
  approvedAt: Date | null;
  rows: ProposedBill[];
  total: number;
};

export const getAdminBillsProposal = async (params: InputType, init?: RequestInit): Promise<OutputType> => {
  const validated = schema.parse(params);
  const qs = new URLSearchParams({ period: validated.period });
  const result = await fetch(`/_api/admin/billsProposal?${qs}`, { method: "GET", ...init });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};
