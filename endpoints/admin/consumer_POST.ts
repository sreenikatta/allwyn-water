import superjson from "superjson";
import { db } from "../../helpers/db";
import { consumerCode } from "../../helpers/consumerCode";
import { httpFail } from "../../helpers/httpFail";
import { normalizePhone } from "../../helpers/phoneNumber";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./consumer_POST.schema";

export async function handle(request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can add or edit plots", 403);
    const input = schema.parse(superjson.parse(await request.text()));
    const phone = normalizePhone(input.phone);

    const result = await db.transaction().execute(async (trx): Promise<OutputType> => {
      const samePlot = await trx
        .selectFrom("consumers")
        .select("id")
        .where("plotNo", "=", input.plotNo)
        .executeTakeFirst();

      if (input.id) {
        if (samePlot && samePlot.id !== input.id) httpFail.raise(`Plot ${input.plotNo} already exists`, 409);
        const updated = await trx
          .updateTable("consumers")
          .set({
            plotNo: input.plotNo,
            name: input.name,
            phone,
            monthlyTariff: input.monthlyTariff,
            active: input.active,
          })
          .where("id", "=", input.id)
          .returning(["id", "loginCode"])
          .executeTakeFirst();
        if (!updated) httpFail.raise("Plot not found", 404);
        if (input.loginCode) {
          const linked = trx.updateTable("consumers").set({ loginCode: input.loginCode });
          if (phone) await linked.where("phone", "=", phone).execute();
          else await linked.where("id", "=", input.id).execute();
        }
        return { consumerId: updated.id, loginCode: input.loginCode ?? updated.loginCode, created: false };
      }

      if (samePlot) httpFail.raise(`Plot ${input.plotNo} already exists`, 409);
      // Same phone = same owner: share the security code so all their plots open together.
      const sibling = phone
        ? await trx.selectFrom("consumers").select("loginCode").where("phone", "=", phone).limit(1).executeTakeFirst()
        : undefined;
      const loginCode = input.loginCode ?? sibling?.loginCode ?? consumerCode();
      if (input.loginCode && phone && sibling) {
        await trx.updateTable("consumers").set({ loginCode }).where("phone", "=", phone).execute();
      }
      const created = await trx
        .insertInto("consumers")
        .values({
          plotNo: input.plotNo,
          name: input.name,
          phone,
          loginCode,
          monthlyTariff: input.monthlyTariff,
          active: input.active,
        })
        .returning("id")
        .executeTakeFirstOrThrow();
      if (input.openingArrears && input.openingArrears > 0) {
        await trx
          .insertInto("ledgerEntries")
          .values({
            consumerId: created.id,
            kind: "opening_arrears",
            amount: input.openingArrears,
            note: "Opening arrears",
            createdBy: admin.id,
          })
          .execute();
      }
      return { consumerId: created.id, loginCode, created: true };
    });
    return new Response(superjson.stringify(result satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
