import superjson from "superjson";
import { httpFail } from "../../helpers/httpFail";
import { sign } from "../../helpers/signedLink";
import type { Context } from "./_middleware";
import { schema, type OutputType } from "./exportLink_POST.schema";

/**
 * Gives a download link that is valid for 10 minutes. Opening it in the browser downloads the file,
 * which also works from the Android app (files cannot be saved from inside the app's own window).
 */
export async function handle(request: Request, _ctx: Context) {
  try {
    const input = schema.parse(superjson.parse(await request.text()));
    if (input.from > input.to) httpFail.raise("The starting month cannot be after the ending month", 400);
    const exp = Date.now() + 10 * 60 * 1000;
    const payload = [input.kind, input.from, input.to, input.by, input.format, exp].join("|");
    const qs = new URLSearchParams({
      kind: input.kind,
      from: input.from,
      to: input.to,
      by: input.by,
      format: input.format,
      exp: String(exp),
      sig: sign(payload),
    });
    return new Response(superjson.stringify({ url: `/_api/public/download?${qs}` } satisfies OutputType));
  } catch (error) {
    return httpFail.toResponse(error);
  }
}
