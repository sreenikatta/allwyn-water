import { createHmac, timingSafeEqual } from "node:crypto";

// Signs short links (receipt pages, statement downloads). Add RECEIPT_SECRET in Netlify to use your own key;
// otherwise the database password is used as the key, which only the server knows.
const secret = () => process.env.RECEIPT_SECRET || process.env.DATABASE_URL || "ahcwa-local-key";

export const sign = (payload: string): string => createHmac("sha256", secret()).update(payload).digest("hex");

export const verify = (payload: string, signature: string): boolean => {
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
};
