import pg from "pg";
import { readFileSync, readdirSync } from "node:fs";
import { config } from "./db.mjs";
const client = new pg.Client({
  ...config,
  user: "postgres",
  password: process.env.DB_PASSWORD,
});
await client.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(94001)");
  await client.query(
    "CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())",
  );
  for (const name of readdirSync("migrations")
    .filter((x) => x.endsWith(".sql"))
    .sort()) {
    if (
      (await client.query("SELECT 1 FROM migrations WHERE name=$1", [name]))
        .rowCount
    )
      continue;
    await client.query(readFileSync("migrations/" + name, "utf8"));
    await client.query("INSERT INTO migrations(name) VALUES ($1)", [name]);
    console.log("Applied", name);
  }
  if (!process.env.API_PASSWORD) throw Error("Missing API_PASSWORD");
  if (!process.env.AUTH_PASSWORD)
    throw Error("Run npm run setup for local auth");
  await client.query(
    "ALTER ROLE patient_auth PASSWORD " +
      pg.escapeLiteral(process.env.AUTH_PASSWORD),
  );
  await client.query(
    "DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='directory_reader') THEN CREATE ROLE directory_reader LOGIN; END IF; END $$",
  );
  await client.query(
    "ALTER ROLE directory_reader PASSWORD " +
      pg.escapeLiteral(process.env.API_PASSWORD),
  );
  await client.query(
    "GRANT SELECT ON areas,specialties,public_directory TO directory_reader",
  );
  await client.query("COMMIT");
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  await client.end();
}
