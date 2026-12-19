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
if (!/^(VOICE_MOCK_MODE|SARVAM_API_KEY)=/m.test(readFileSync(file, "utf8"))) {
  appendFileSync(file, "\nVOICE_MOCK_MODE=true\n");
}
if (!/^AUTH_PASSWORD=/m.test(readFileSync(file, "utf8"))) {
  appendFileSync(
    file,
    "\nAUTH_PASSWORD=" + randomBytes(24).toString("hex") + "\n",
  );
}
