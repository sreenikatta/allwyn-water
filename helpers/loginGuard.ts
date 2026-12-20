import { sql } from "kysely";
import { db } from "./db";

/** Failed-attempt throttling for the code-based logins. */
export const loginGuard = {
  ipOf(request: Request): string {
    return request.headers.get("x-floot-client-ip") ?? "unknown";
  },

  async isBlocked(ip: string, scope: string, max = 10, minutes = 15): Promise<boolean> {
    const since = new Date(Date.now() - minutes * 60_000);
    const row = await db
      .selectFrom("loginAttempts")
      .select(sql<number>`count(*)::int`.as("n"))
      .where("ip", "=", ip)
      .where("scope", "=", scope)
      .where("createdAt", ">", since)
      .executeTakeFirstOrThrow();
    return row.n >= max;
  },

  async recordFailure(ip: string, scope: string): Promise<void> {
    await db.insertInto("loginAttempts").values({ ip, scope }).execute();
  },
};
