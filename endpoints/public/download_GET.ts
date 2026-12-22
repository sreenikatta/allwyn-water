import { db } from "../../helpers/db";
import { csvText } from "../../helpers/csvText";
import { statementRows, statementTable } from "../../helpers/statement";
import { verify } from "../../helpers/signedLink";
import { schema as statementSchema } from "../admin/statement_GET.schema";

const text = (message: string, status: number) =>
  new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

/** Serves a statement file for a signed, short-lived link created by an admin. */
export async function handle(request: Request) {
  try {
    const q = Object.fromEntries(new URL(request.url).searchParams) as Record<string, string>;
    const payload = [q.kind, q.from, q.to, q.by, q.format, q.exp].join("|");
    if (q.kind !== "statement" || !q.sig || !verify(payload, q.sig)) return text("This download link is not valid.", 403);
    if (!Number.isFinite(Number(q.exp)) || Date.now() > Number(q.exp)) {
      return text("This download link has expired. Please create it again from the app.", 410);
    }
    const params = statementSchema.parse({ from: q.from, to: q.to, by: q.by });
    const table = statementTable(await statementRows(db, params), params);
    const base = `ahcwa-statement-${params.from}-to-${params.to}`;

    if (q.format === "xlsx") {
      const XLSX = await import("xlsx");
      const sheet = XLSX.utils.aoa_to_sheet(table);
      sheet["!cols"] = [{ wch: 6 }, { wch: 10 }, { wch: 28 }, { wch: 13 }, { wch: 14 }, { wch: 10 }, { wch: 16 }, { wch: 14 }, { wch: 10 }];
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Statement");
      const file = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
      return new Response(new Uint8Array(file), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${base}.xlsx"`,
          "Cache-Control": "no-store",
        },
      });
    }
    return new Response("\uFEFF" + csvText.stringify(table), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${base}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("download failed", error);
    return text("Could not create the file. Please try again.", 500);
  }
}
