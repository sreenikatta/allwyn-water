import type { PayMode } from "./schema";

const MODE_LABEL: Record<PayMode, string> = {
  upi: "UPI",
  cash: "Cash",
  cheque: "Cheque",
  dd: "DD",
  bank_transfer: "Bank transfer",
};

/** Small display helpers shared by the member page and the admin screens. */
export const money = {
  rupees(amount: number): string {
    return `₹${amount.toLocaleString("en-IN")}`;
  },

  /** "2026-12" -> "December 2026" */
  period(period: string, locale: "te-IN" | "en-IN" = "en-IN"): string {
    const [y, m] = period.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  },

  /** "2026-03-24" -> "24/03/2026" */
  date(iso: string): string {
    const [y, m, d] = iso.slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  },

  mode(mode: PayMode, locale: "te-IN" | "en-IN" = "en-IN"): string {
    if (locale === "te-IN") return ({ upi: "UPI", cash: "నగదు", cheque: "చెక్", dd: "డీడీ", bank_transfer: "బ్యాంక్ బదిలీ" } as const)[mode];
    return MODE_LABEL[mode];
  },

  /** Allocation labels come from the server as a period ("2026-12") or "Opening arrears". */
  head(label: string, locale: "te-IN" | "en-IN" = "en-IN"): string {
    if (/^\d{4}-\d{2}$/.test(label)) return money.period(label, locale);
    if (locale === "te-IN" && label.toLowerCase() === "opening arrears") return "పాత బకాయి";
    return label;
  },
};
