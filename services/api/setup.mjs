import { randomBytes } from "node:crypto";
import {
  writeFileSync,
  existsSync,
  readFileSync,
  appendFileSync,
} from "node:fs";
const file = new URL("../../.env", import.meta.url);
if (!existsSync(file)) {
  const password = () => randomBytes(24).toString("hex");
  writeFileSync(
    file,
    `DB_PASSWORD=${password()}\nAPI_PASSWORD=${password()}\n`,
    { flag: "wx", mode: 0o600 },
  );
}
if (!/^AUTH_PASSWORD=/m.test(readFileSync(file, "utf8"))) {
  appendFileSync(
    file,
    "\nAUTH_PASSWORD=" + randomBytes(24).toString("hex") + "\n",
  );
}
