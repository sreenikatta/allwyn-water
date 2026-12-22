import { timingSafeEqual } from "node:crypto";
import { sign } from "./signedLink";

/** Unguessable token for a receipt's print page. */
export const receiptToken = (receiptId: number): string => sign(`receipt:${receiptId}`).slice(0, 24);

export const verifyReceiptToken = (receiptId: number, token: string): boolean => {
  const expected = Buffer.from(receiptToken(receiptId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
};
