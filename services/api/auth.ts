import express, { type Request, type Response } from "express";
import { randomBytes, randomInt, createHash } from "node:crypto";
import pg from "pg";
import { familyRouter } from "./family.ts";
import { careRouter } from "./care.ts";
import { appointmentRouter } from "./appointments.ts";
// @ts-expect-error Config is also shared with the plain JS migration runner.
import { config } from "./db.mjs";

export const authDb = new pg.Pool({
  ...config,
  user: "patient_auth",
  password: process.env.AUTH_PASSWORD,
  max: 4,
});
authDb.on("error", () => console.error("Lost idle auth database connection"));
export const auth = express.Router();
const ttl = 300000;
const sessionAge = 7 * 86400000;
const cookie = "dr_mama_local";
const options = {
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/api/auth",
};
const makeToken = () => randomBytes(32).toString("hex");
const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const challenges = new Map<
  string,
  { code: string; expires: number; attempts: number }
>();
const registrations = new Map<string, { mobile: string; expires: number }>();

function fail(res: Response, error: string, status = 400) {
  return res.status(status).json({ error });
}
function sessionKey(req: Request) {
  const value =
    req.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1] ??
    req
      .get("cookie")
      ?.split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith(cookie + "="))
      ?.slice(cookie.length + 1);
  return hash(value ?? "");
}
async function signIn(
  req: Request,
  res: Response,
  patient: { id: string; mobile: string; name: string },
) {
  const token = makeToken();
  await authDb.query(
    "DELETE FROM patient_access.sessions WHERE expires_at<=now()",
  );
  await authDb.query(
    "INSERT INTO patient_access.sessions(digest,account_id,expires_at) VALUES($1,$2,now()+interval '7 days')",
    [hash(token), patient.id],
  );
  if (req.get("x-patient-client") === "web") {
    res.cookie(cookie, token, { ...options, maxAge: sessionAge });
    return res.json({ patient });
  }
  return res.json({ patient, token });
}

// Local simulator only. No SMS provider and no real proof of phone ownership.
auth.use((req, res, next) => {
  if (
    process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1", "10.0.2.2"].includes(req.hostname)
  ) {
    fail(res, "disabled", 403);
    return;
  }
  const origin = req.get("origin");
  if (
    (origin &&
      !/^http:\/\/(localhost|127\.0\.0\.1):(8094|8081)$/.test(origin)) ||
    !["web", "native"].includes(req.get("x-patient-client") ?? "")
  ) {
    fail(res, "forbidden", 403);
    return;
  }
  for (const [id, entry] of challenges)
    if (entry.expires <= Date.now()) challenges.delete(id);
  for (const [id, entry] of registrations)
    if (entry.expires <= Date.now()) registrations.delete(id);
  next();
});
auth.use("/care", careRouter(authDb, sessionKey));
auth.use("/family", familyRouter(authDb, sessionKey));
auth.use(express.json({ limit: "2kb" }));
auth.use("/appointments", appointmentRouter(authDb, sessionKey));
auth.post("/request", (req, res) => {
  const mobile = req.body?.mobile;
  if (typeof mobile !== "string" || !/^[6-9]\d{9}$/.test(mobile))
    return fail(res, "mobile");
  const last = challenges.get(mobile);
  if (last && last.expires - ttl + 30000 > Date.now()) {
    res.set(
      "Retry-After",
      String(Math.ceil((last.expires - ttl + 30000 - Date.now()) / 1000)),
    );
    return fail(res, "wait", 429);
  }
  if (challenges.size >= 500) return fail(res, "wait", 429);
  const code = String(randomInt(100000, 1000000));
  challenges.set(mobile, { code, expires: Date.now() + ttl, attempts: 5 });
  return res.json({ mockOtp: code, expiresIn: 300, resendAfter: 30 });
});
auth.post("/verify", async (req, res) => {
  const { mobile, code } = req.body ?? {};
  const item = challenges.get(mobile);
  if (!item) return fail(res, "expired", 401);
  if (item.attempts <= 0) return fail(res, "locked", 429);
  if (item.code !== code) {
    item.attempts--;
    return fail(
      res,
      item.attempts ? "incorrect" : "locked",
      item.attempts ? 401 : 429,
    );
  }
  challenges.delete(mobile);
  const { rows } = await authDb.query(
    "SELECT id,name,mobile FROM patient_access.accounts WHERE mobile=$1",
    [mobile],
  );
  if (rows.length) return signIn(req, res, rows[0]);
  const registration = makeToken();
  registrations.set(registration, { mobile, expires: Date.now() + ttl });
  return res.json({ registration });
});
auth.post("/register", async (req, res) => {
  const { registration, name } = req.body ?? {};
  const entry = registrations.get(registration);
  if (!entry) return fail(res, "expired", 401);
  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.length > 80 ||
    !/[\p{L}]/u.test(name) ||
    /[\p{Cc}]/u.test(name)
  )
    return fail(res, "name");
  registrations.delete(registration);
  const { rows } = await authDb.query(
    "INSERT INTO patient_access.accounts(mobile,name) VALUES ($1,$2) ON CONFLICT(mobile) DO NOTHING RETURNING id,mobile,name",
    [entry.mobile, name.trim()],
  );
  if (!rows.length) return fail(res, "expired", 409);
  return signIn(req, res, rows[0]);
});
auth.get("/session", async (req, res) => {
  const { rows } = await authDb.query(
    "SELECT a.id,a.mobile,a.name FROM patient_access.accounts a JOIN patient_access.sessions s ON s.account_id=a.id WHERE digest=$1 AND expires_at>now()",
    [sessionKey(req)],
  );
  return res.json({ patient: rows[0] ?? null });
});
auth.post("/logout", async (req, res) => {
  await authDb.query("DELETE FROM patient_access.sessions WHERE digest=$1", [
    sessionKey(req),
  ]);
  res.clearCookie(cookie, options).json({ patient: null });
});
auth.delete("/account", async (req, res) => {
  const result = await authDb.query(
    "DELETE FROM patient_access.accounts WHERE id=(SELECT account_id FROM patient_access.sessions WHERE digest=$1 AND expires_at>now())",
    [sessionKey(req)],
  );
  if (!result.rowCount) return fail(res, "expired", 401);
  res.clearCookie(cookie, options).json({ patient: null });
});
