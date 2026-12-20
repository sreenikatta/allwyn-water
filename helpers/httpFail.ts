import superjson from "superjson";
import { ZodError } from "zod";

type StatusError = Error & { status: number };

// Explicit type so TypeScript narrows after `if (!x) httpFail.raise(...)`.
interface HttpFail {
  raise(message: string, status?: number): never;
  toResponse(error: unknown): Response;
}

export const httpFail: HttpFail = {
  /** Throw an error that toResponse turns into a response with this status. */
  raise(message: string, status: number = 400): never {
    const error = new Error(message) as StatusError;
    error.status = status;
    throw error;
  },

  /** Turn anything thrown inside an endpoint into a JSON error response. */
  toResponse(error: unknown): Response {
    if (error instanceof ZodError) {
      const first = error.issues[0];
      const where = first?.path?.length ? `${first.path.join(".")}: ` : "";
      return new Response(
        superjson.stringify({ error: `${where}${first?.message ?? "Invalid input"}` }),
        { status: 400 },
      );
    }
    const status = (error as Partial<StatusError> | null)?.status;
    if (typeof status === "number") {
      return new Response(superjson.stringify({ error: (error as Error).message }), { status });
    }
    console.error("Unhandled endpoint error", error);
    return new Response(superjson.stringify({ error: "Something went wrong. Please try again." }), {
      status: 500,
    });
  },
};
