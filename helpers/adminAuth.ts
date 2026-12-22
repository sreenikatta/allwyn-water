import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import type { AdminRole } from "./schema";

export type AuthedAdmin = { id: number; name: string; role: AdminRole };

const SESSION_HOURS = 24 * 365; // stays signed in until the admin taps Logout
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const adminAuth = {
  hashPassword(password: string): string {
    const salt = randomBytes(16);
    const hash = scryptSync(password, salt, 64);
    return `s1$${salt.toString("base64")}$${hash.toString("base64")}`;
  },

  verifyPassword(password: string, stored: string): boolean {
    const [version, saltB64, hashB64] = stored.split("$");
    if (version !== "s1" || !saltB64 || !hashB64) return false;
    const expected = Buffer.from(hashB64, "base64");
    const actual = scryptSync(password, Buffer.from(saltB64, "base64"), expected.length);
    return timingSafeEqual(actual, expected);
  },

  async createSession(adminId: number): Promise<string> {
    const token = randomBytes(32).toString("hex");
    await db
      .insertInto("adminSessions")
      .values({
        tokenHash: hashToken(token),
        adminId,
        expiresAt: new Date(Date.now() + SESSION_HOURS * 3_600_000),
      })
      .execute();
    return token;
  },

  async adminFromRequest(request: Request): Promise<AuthedAdmin | null> {
    const match = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get("authorization") ?? "");
    if (!match) return null;
    const row = await db
      .selectFrom("adminSessions")
      .innerJoin("admins", "admins.id", "adminSessions.adminId")
      .select(["admins.id", "admins.name", "admins.role"])
      .where("adminSessions.tokenHash", "=", hashToken(match[1]))
      .where("adminSessions.expiresAt", ">", new Date())
      .where("admins.active", "=", true)
      .executeTakeFirst();
    return row ?? null;
  },
};
