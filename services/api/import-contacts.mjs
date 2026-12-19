import { execFileSync } from "node:child_process";
import pg from "pg";
import { config } from "./db.mjs";
const records = JSON.parse(
  execFileSync(
    process.env.PYTHON || "python",
    ["read_contacts.py", "../../docs/Listofdoctor.pdf"],
    { encoding: "utf8" },
  ),
);
const db = new pg.Client({
  ...config,
  user: "postgres",
  password: process.env.DB_PASSWORD,
});
await db.connect();
try {
  await db.query("BEGIN");
  const { rows } = await db.query(
    "SELECT id,source_page,source_name FROM listings WHERE source_file='Listofdoctor.pdf'",
  );
  if (rows.length !== 17) throw Error("Unexpected pilot listing count");
  let total = 0;
  for (const row of rows) {
    const matches = records.filter(
      (r) => r.page === row.source_page && r.name === row.source_name,
    );
    if (matches.length !== 1)
      throw Error("Check PDF contact for listing " + row.id);
    const { phones } = matches[0];
    await db.query("UPDATE listings SET phones=$1 WHERE id=$2", [
      phones,
      row.id,
    ]);
    total += phones.length;
  }
  await db.query("COMMIT");
  console.log(
    "Imported",
    total,
    "contact entries for",
    rows.length,
    "listings",
  );
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
