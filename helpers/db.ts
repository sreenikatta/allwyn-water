import { Kysely, CamelCasePlugin } from "kysely";
import { PostgresJSDialect } from "kysely-postgres-js";
import postgres from "postgres";
import { DB, kyselyIdentifierOverrides } from "./schema";

class AppCamelCasePlugin extends CamelCasePlugin {
  protected override snakeCase(str: string): string {
    return kyselyIdentifierOverrides[str] ?? super.snakeCase(str);
  }
}

// Set DATABASE_URL in Netlify -> Site settings -> Environment variables (your Neon connection string).
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

export const db = new Kysely<DB>({
  plugins: [new AppCamelCasePlugin()],
  dialect: new PostgresJSDialect({
    postgres: postgres(url, { prepare: false, idle_timeout: 10, max: 3 }),
  }),
});
