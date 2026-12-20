import { httpFail } from "./httpFail";

/** Store phones as the plain 10-digit Indian mobile number; null when blank. */
export function normalizePhone(raw: string | null | undefined): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length === 0) return null;
  if (digits.length < 10) return httpFail.raise(`Phone number "${raw}" must have 10 digits`, 400);
  return digits.slice(-10);
}
