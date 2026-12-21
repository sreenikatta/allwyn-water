import type { Config } from "@netlify/functions";
import superjson from "superjson";
import { routes, middleware } from "../generated/routes.gen";

/**
 * Serves every endpoint under /_api/<folder>/<name> exactly like the Floot runtime did:
 *   GET/POST /_api/admin/consumers  ->  endpoints/admin/consumers_GET.ts  handle(request, ctx)
 * A folder's _middleware.ts `before(request)` runs first and returns a Response (stop) or a context.
 */
export default async (original: Request): Promise<Response> => {
  const url = new URL(original.url);
  const path = url.pathname.replace(/^\/_api\//, "").replace(/\/+$/, "");
  const route = routes[`${original.method} ${path}`];
  if (!route) {
    return new Response(superjson.stringify({ error: "Not found" }), { status: 404 });
  }

  // Netlify passes the caller's IP in its own header; the login throttle reads x-floot-client-ip.
  const headers = new Headers(original.headers);
  headers.set("x-floot-client-ip", original.headers.get("x-nf-client-connection-ip") ?? "unknown");
  const hasBody = original.method !== "GET" && original.method !== "HEAD";
  const request = new Request(original.url, {
    method: original.method,
    headers,
    body: hasBody ? await original.arrayBuffer() : undefined,
  });

  const folder = path.split("/").slice(0, -1).join("/");
  const mw = middleware[folder];
  let ctx: unknown = undefined;
  if (mw) {
    const result = await mw.before(request);
    if (result instanceof Response) return result;
    ctx = result;
  }
  return (await route.handle(request, ctx)) as Response;
};

export const config: Config = { path: "/_api/*" };
