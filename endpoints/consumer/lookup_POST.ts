import superjson from "superjson";
import { db } from "../../helpers/db";
import { httpFail } from "../../helpers/httpFail";
import { ledger } from "../../helpers/ledger";
import { loginGuard } from "../../helpers/loginGuard";
import { schema, type OutputType, type PlotView } from "./lookup_POST.schema";

/** Public: a member sees only the plots that match BOTH their plot/phone and their security code. */
export async function handle(request: Request) {
  try {
    const input = schema.parse(superjson.parse(await request.text()));
    const ip = loginGuard.ipOf(request);
    if (await loginGuard.isBlocked(ip, "consumer_lookup", 15)) {
      httpFail.raise("Too many wrong attempts. Please wait 15 minutes, or ask the committee for your code.", 429);
    }

    const plotQuery = input.query.toUpperCase().replace(/\s+/g, "");
    const digits = input.query.replace(/\D/g, "");
    const code = input.code.toUpperCase();

    const candidates = await db
      .selectFrom("consumers")
      .selectAll()
      .where((eb) =>
        eb.or([
          eb("plotNo", "=", plotQuery),
          ...(digits.length >= 10 ? [eb("phone", "=", digits.slice(-10))] : []),
        ]),
      )
      .execute();
    const first = candidates.find((c) => c.loginCode === code);
    if (!first) {
      await loginGuard.recordFailure(ip, "consumer_lookup");
      httpFail.raise("Plot / phone or security code is wrong", 401);
    }

    // One owner with several plots: same phone and same code shows all of them together.
    const consumers = first.phone
      ? await db
          .selectFrom("consumers")
          .selectAll()
          .where("phone", "=", first.phone)
          .where("loginCode", "=", code)
          .orderBy("plotNo")
          .execute()
      : [first];

    const plots: PlotView[] = [];
    for (const c of consumers) {
      const all = await ledger.targets(db, c.id);
      const opening = all.find((t) => t.kind === "opening_arrears") ?? null;
      const bills = all
        .filter((t) => t.kind === "bill" && t.period)
        .map((t) => ({ period: t.period as string, amount: t.amount, outstanding: t.outstanding }))
        .sort((a, b) => b.period.localeCompare(a.period));
      const totalDue = all.reduce((s, t) => s + t.outstanding, 0);
      const receipts = await ledger.receiptsView(db, { consumerId: c.id, includeVoid: false, limit: 200 });
      plots.push({
        consumerId: c.id,
        plotNo: c.plotNo,
        name: c.name,
        monthlyTariff: c.monthlyTariff,
        opening: opening ? { amount: opening.amount, outstanding: opening.outstanding } : null,
        bills,
        totalDue,
        credit: await ledger.credit(db, c.id),
        receipts,
      });
    }
    return new Response(superjson.stringify({ plots } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
