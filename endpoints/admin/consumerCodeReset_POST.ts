import superjson from "superjson";
import { db } from "../../helpers/db";
import { consumerCode } from "../../helpers/consumerCode";
import { httpFail } from "../../helpers/httpFail";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./consumerCodeReset_POST.schema";

/** Super Admin only: rotate a member's code for all plots sharing the same phone. */
export async function handle(request: Request, { admin }: Context) {
  try {
    if (admin.role !== "super_admin") httpFail.raise("Only the Super Admin can reset member security codes", 403);
    const input = schema.parse(superjson.parse(await request.text()));
    const result = await db.transaction().execute(async (trx): Promise<OutputType> => {
      const target = await trx.selectFrom("consumers").select(["id", "phone"]).where("id", "=", input.consumerId).executeTakeFirst();
      if (!target) httpFail.raise("Member plot not found", 404);
      const loginCode = input.loginCode ?? consumerCode();
      const update = trx.updateTable("consumers").set({ loginCode });
      const rows = target.phone
        ? await update.where("phone", "=", target.phone).returning("id").execute()
        : await update.where("id", "=", target.id).returning("id").execute();
      return { loginCode, affectedPlots: rows.length };
    });
    return new Response(superjson.stringify(result satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
