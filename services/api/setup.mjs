import { randomBytes } from "node:crypto";
import { writeFileSync, existsSync } from "node:fs";
const file = new URL("../../.env", import.meta.url);
if (!existsSync(file)) {
  const password = () => randomBytes(24).toString("hex");
  writeFileSync(
    file,
    `DB_PASSWORD=${password()}\nAPI_PASSWORD=${password()}\n`,
    { flag: "wx", mode: 0o600 },
  );
}
