import superjson from "superjson";
import type { Context } from "./_middleware";
import type { OutputType } from "./me_GET.schema";

export async function handle(_request: Request, { admin }: Context) {
  return new Response(superjson.stringify({ admin } satisfies OutputType));
}
