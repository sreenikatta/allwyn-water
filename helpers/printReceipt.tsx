import type { ReceiptView } from "./ledger";
import type { AppLanguage } from "./language";

/** Opens the receipt as its own page in the browser, where Print / Save as PDF works (also from the Android app). */
export function printReceipt(r: ReceiptView, language: AppLanguage = "en"): void {
  const url = `/_api/public/receipt?id=${r.receiptId}&t=${encodeURIComponent(r.printToken)}&lang=${language}`;
  const opened = window.open(url, "_blank");
  if (!opened) window.location.assign(url);
}
