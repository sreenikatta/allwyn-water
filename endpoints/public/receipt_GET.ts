import { db } from "../../helpers/db";
import { ledger } from "../../helpers/ledger";
import { buildReceiptHtml } from "../../helpers/receiptHtml";
import { verifyReceiptToken } from "../../helpers/receiptToken";

const text = (message: string, status: number) =>
  new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

/** A receipt as its own printable page. The link carries a secret token, so it cannot be guessed. */
export async function handle(request: Request) {
  try {
    const url = new URL(request.url);
    const id = Number(url.searchParams.get("id"));
    const token = url.searchParams.get("t") ?? "";
    const language = url.searchParams.get("lang") === "en" ? "en" : "te";
    if (!Number.isInteger(id) || id <= 0 || !verifyReceiptToken(id, token)) return text("This receipt link is not valid.", 404);
    const [receipt] = await ledger.receiptsView(db, { receiptId: id, includeVoid: true, limit: 1 });
    if (!receipt) return text("Receipt not found.", 404);
    return new Response(buildReceiptHtml(receipt, language, true), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("receipt page failed", error);
    return text("Could not open the receipt. Please try again.", 500);
  }
}
