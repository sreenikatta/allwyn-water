import superjson from "superjson";
import { db } from "../../helpers/db";
import { consumerCode } from "../../helpers/consumerCode";
import { httpFail } from "../../helpers/httpFail";
import { normalizePhone } from "../../helpers/phoneNumber";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./consumersImport_POST.schema";

const DEFAULT_TARIFF = 300;

/** All-or-nothing import: any bad row stops the whole file so the ledger never half-loads. */
export async function handle(request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can import plots", 403);
    const input = schema.parse(superjson.parse(await request.text()));

    const seen = new Set<string>();
    for (const row of input.rows) {
      if (seen.has(row.plotNo)) httpFail.raise(`Plot ${row.plotNo} appears more than once in the file`, 400);
      seen.add(row.plotNo);
    }

    const result = await db.transaction().execute(async (trx): Promise<OutputType> => {
      const existing = await trx.selectFrom("consumers").select(["id", "plotNo", "phone", "loginCode"]).execute();
      const byPlot = new Map(existing.map((c) => [c.plotNo, c]));
      const codeByPhone = new Map<string, string>();
      for (const c of existing) if (c.phone) codeByPhone.set(c.phone, c.loginCode);
      const withOpening = new Set(
        (
          await trx
            .selectFrom("ledgerEntries")
            .select("consumerId")
            .where("kind", "=", "opening_arrears")
            .where("voidedAt", "is", null)
            .execute()
        ).map((r) => r.consumerId),
      );

      let created = 0;
      let updated = 0;
      let arrearsAdded = 0;
      let arrearsSkipped = 0;

      for (const row of input.rows) {
        const phone = normalizePhone(row.phone);
        let consumerId: number;
        const found = byPlot.get(row.plotNo);
        if (found) {
          await trx
            .updateTable("consumers")
            .set({
              name: row.name,
              phone,
              ...(row.monthlyTariff !== undefined ? { monthlyTariff: row.monthlyTariff } : {}),
            })
            .where("id", "=", found.id)
            .execute();
          consumerId = found.id;
          updated++;
        } else {
          const loginCode = (phone ? codeByPhone.get(phone) : undefined) ?? consumerCode();
          if (phone) codeByPhone.set(phone, loginCode);
          const inserted = await trx
            .insertInto("consumers")
            .values({
              plotNo: row.plotNo,
              name: row.name,
              phone,
              loginCode,
              monthlyTariff: row.monthlyTariff ?? DEFAULT_TARIFF,
            })
            .returning("id")
            .executeTakeFirstOrThrow();
          consumerId = inserted.id;
          created++;
        }

        if (row.openingArrears && row.openingArrears > 0) {
          if (withOpening.has(consumerId)) {
            arrearsSkipped++;
          } else {
            await trx
              .insertInto("ledgerEntries")
              .values({
                consumerId,
                kind: "opening_arrears",
                amount: row.openingArrears,
                note: "Opening arrears (imported)",
                createdBy: admin.id,
              })
              .execute();
            withOpening.add(consumerId);
            arrearsAdded++;
          }
        }
      }
      return { total: input.rows.length, created, updated, arrearsAdded, arrearsSkipped };
    });
    return new Response(superjson.stringify(result satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
