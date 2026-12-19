import test, { after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { app, db } from "./api.ts";
import { authDb } from "./auth.ts";
import { randomInt } from "node:crypto";
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
after(async () => {
  server.close();
  await db.end();
  await authDb.end();
});
async function get(route, status = 200) {
  const response = await fetch(
    "http://127.0.0.1:" + server.address().port + route,
  );
  assert.equal(response.status, status, route);
  return response.json();
}
test("healthy and bilingual catalog", async () => {
  assert.equal((await get("/health")).status, "ok");
  const catalog = await get("/api/catalog");
  assert.deepEqual(
    catalog.areas.slice(0, 2).map((x) => x.name),
    [
      ["कात्रज", "Katraj"],
      ["बिबवेवाडी", "Bibwewadi"],
    ],
  );
});
test("area and kind are applied together", async () => {
  for (const area of [0, 1]) {
    for (const kind of ["doctor", "hospital"]) {
      const items = await get("/api/providers?area=" + area + "&kind=" + kind);
      assert.ok(items.length);
      assert.ok(
        items.every(
          (row) => row.area === area && row.hospital === (kind === "hospital"),
        ),
      );
    }
  }
});
test("Marathi, English and literal matching", async () => {
  for (const term of ["pathology", "देशमुख", "yogesh lab"]) {
    const items = await get(
      "/api/providers?area=1&specialty=7&q=" + encodeURIComponent(term),
    );
    assert.ok(
      items.some((d) => d.name[1] === "Dr Yogesh S Deshmukh" && d.unverified),
    );
    assert.ok(items.every((d) => d.specialty === 7));
  }
  assert.deepEqual(await get("/api/providers?area=1&q=%25"), []);
});
test("detail and recent ordering", async () => {
  const items = await get("/api/providers?ids=12,10,11");
  assert.deepEqual(
    items.map((d) => d.id),
    [12, 10, 11],
  );
  const { phones, ...detail } = await get("/api/providers/12");
  assert.ok(Array.isArray(phones));
  assert.deepEqual(items[0], detail);
});
test("invalid requests", async () => {
  for (const suffix of [
    "",
    "?area=-1",
    "?area=0&kind=any",
    "?ids=1,,2",
    "?area=1&q=" + "a".repeat(121),
    "/invalid",
  ])
    await get("/api/providers" + suffix, 400);
  await get("/api/providers/99999999", 404);
});
test("GPS mode serves the pilot directory without receiving patient coordinates", async () => {
  const rows = await get("/api/providers?area=pilot&kind=doctor");
  assert.deepEqual([...new Set(rows.map((r) => r.area))].sort(), [0, 1]);
  assert.ok(
    rows.every(
      (r) => Array.isArray(r.languages) && r.windows.length && !r.phones,
    ),
  );
  const mapped = rows.filter((r) => r.latitude !== null);
  assert.ok(mapped.length >= 9);
  assert.ok(mapped.every((r) => Number.isFinite(r.longitude) && r.landmark));
});
test("API role has no access to underlying provider records", async () => {
  const { rows } = await db.query(
    "SELECT has_table_privilege(current_user,'providers','SELECT,UPDATE,INSERT,DELETE') AS direct, has_table_privilege(current_user,'public_directory','UPDATE,INSERT,DELETE') AS writes",
  );
  assert.deepEqual(rows, [{ direct: false, writes: false }]);
});
test("PDF locations are distinct, traceable and unverified", async () => {
  const records = (
    await Promise.all(
      [0, 1].map((i) => get("/api/providers?kind=doctor&area=" + i)),
    )
  )
    .flat()
    .filter((d) => d.source_file === "Listofdoctor.pdf");
  assert.equal(records.length, 17);
  assert.equal(new Set(records.map((d) => d.name[1])).size, 16);
  assert.ok(
    records.every(
      (d) =>
        d.fee === null &&
        d.demo_fee >= 300 &&
        d.demo_fee <= 800 &&
        d.unverified &&
        d.source_page &&
        d.address,
    ),
  );
  assert.equal(records.filter((d) => d.area === 0).length, 3);
  assert.equal(
    (await get("/api/providers?area=0&q=Wondercity"))[0].source_page,
    128,
  );
});
async function authCall(path, data, status = 200, token) {
  const response = await fetch(
    "http://127.0.0.1:" + server.address().port + "/api/auth/" + path,
    {
      method:
        path === "session" ? "GET" : path === "account" ? "DELETE" : "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Patient-Client": "native",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    },
  );
  assert.equal(response.status, status, path);
  return response.json();
}
const testMobile = () => "698" + randomInt(1000000, 10000000);
test("mock codes expire and cannot be reused after the attempt limit", async (t) => {
  const mobile = testMobile();
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  await authCall("request", { mobile: "1234" }, 400);
  const { mockOtp } = await authCall("request", { mobile });
  await authCall("request", { mobile }, 429);
  for (let i = 1; i <= 5; i++)
    await authCall("verify", { mobile, code: "000000" }, i < 5 ? 401 : 429);
  await authCall("verify", { mobile, code: mockOtp }, 429);
  t.mock.timers.tick(31000);
  const fresh = await authCall("request", { mobile });
  t.mock.timers.tick(300001);
  assert.equal(
    (await authCall("verify", { mobile, code: fresh.mockOtp }, 401)).error,
    "expired",
  );
});
test("native registration and session revocation", async (t) => {
  const mobile = testMobile();
  const { mockOtp } = await authCall("request", { mobile });
  const { registration } = await authCall("verify", { mobile, code: mockOtp });
  assert.ok(registration);
  await authCall("verify", { mobile, code: mockOtp }, 401);
  await authCall("register", { registration, name: " " }, 400);
  const payload = { registration, name: "नमुना रुग्ण" };
  const { patient, token } = await authCall("register", payload);
  t.after(() =>
    authDb.query("DELETE FROM patient_access.accounts WHERE id=$1", [
      patient.id,
    ]),
  );
  await authCall("register", payload, 401);
  assert.equal(patient.name, payload.name);
  assert.deepEqual(await authCall("session", null, 200, token), { patient });
  await authCall("account", null, 401);
  await authCall("logout", null, 200, token);
  assert.deepEqual(await authCall("session", null, 200, token), {
    patient: null,
  });
  const again = await authCall("request", { mobile });
  const next = await authCall("verify", { mobile, code: again.mockOtp });
  assert.deepEqual(next.patient, patient);
  await authCall("account", null, 200, next.token);
  assert.deepEqual(await authCall("session", null, 200, next.token), {
    patient: null,
  });
});
test("directory and patient data have separate permissions", async () => {
  const { rows } = await db.query(
    "SELECT has_schema_privilege(current_user,'patient_access','USAGE') AS access",
  );
  assert.equal(rows[0].access, false);
  const result = await authDb.query(
    "SELECT has_table_privilege(current_user,'providers','UPDATE') AS writes",
  );
  assert.equal(result.rows[0].writes, false);
});
async function createDemo(t, name) {
  const mobile = testMobile();
  const { mockOtp } = await authCall("request", { mobile });
  const { registration } = await authCall("verify", { mobile, code: mockOtp });
  const account = await authCall("register", { registration, name });
  t.after(() =>
    authDb.query("DELETE FROM patient_access.accounts WHERE id=$1", [
      account.patient.id,
    ]),
  );
  return account;
}
async function family(
  account,
  path = "",
  method = "GET",
  body = undefined,
  status = 200,
  owner = account.patient.id,
) {
  const response = await fetch(
    "http://127.0.0.1:" + server.address().port + "/api/auth/family" + path,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Patient-Client": "native",
        "X-Account-Id": owner,
        Authorization: "Bearer " + account.token,
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  const result = await response.json();
  assert.equal(
    response.status,
    status,
    method + " " + path + " " + (result.error ?? ""),
  );
  return result.profiles;
}
test("family profiles are account-scoped and active patient falls back to self", async (t) => {
  const a = await createDemo(t, "Owner A");
  const b = await createDemo(t, "Owner B");
  const [self] = await family(a);
  assert.ok(self.active && self.relation === "self");
  await family(a, "", "POST", { name: "Duplicate", relation: "self" }, 400);
  await family(a, "/" + self.id, "DELETE", undefined, 404);
  await family(a, "/" + self.id, "PUT", { ...self, name: "Updated Owner" });
  assert.equal(
    (await authCall("session", null, 200, a.token)).patient.name,
    "Updated Owner",
  );
  const data = {
    name: "Demo Parent",
    relation: "parent",
    gender: "female",
    dob: "1960-02-29",
    blood: "AB+",
    history: "Example note",
    address: "Katraj",
    emergency: "6999999999",
  };
  for (const invalid of [
    { dob: "2023-02-29" },
    { dob: "3000-01-01" },
    { emergency: "123" },
    { blood: "X+" },
    { photo: "not an image" },
  ]) {
    await family(a, "", "POST", { ...data, ...invalid }, 400);
  }
  const [, parent] = await family(a, "", "POST", data);
  assert.equal(parent.dob, data.dob);
  const path = "/" + parent.id;
  await family(b, "", "GET", undefined, 401, a.patient.id);
  await family(b, path, "PUT", data, 404);
  await family(b, path + "/activate", "POST", undefined, 404);
  await family(b, path, "DELETE", undefined, 404);
  assert.equal((await family(b)).length, 1);
  await family(a, path, "PUT", { ...data, relation: "self" }, 404);
  await family(a, path + "/activate", "POST");
  assert.equal((await family(a)).find((p) => p.active).name, data.name);
  const remaining = await family(a, path, "DELETE");
  assert.equal(remaining.length, 1);
  assert.ok(remaining[0].active);
  await family(a, "", "POST", data);
  await authCall("account", null, 200, a.token);
  await family(a, "", "GET", undefined, 401);
  assert.equal(
    (
      await authDb.query(
        "SELECT 1 FROM patient_access.profiles WHERE account_id=$1",
        [a.patient.id],
      )
    ).rowCount,
    0,
  );
});
async function visit(account, body, path = "", method = "POST") {
  const response = await fetch(
    "http://127.0.0.1:" +
      server.address().port +
      "/api/auth/appointments" +
      path,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Patient-Client": "native",
        "X-Account-Id": account.patient.id,
        Authorization: "Bearer " + account.token,
      },
      body: JSON.stringify(body),
    },
  );
  return { status: response.status, ...(await response.json()) };
}
test("only scheduled IST windows are bookable and patient ownership is checked", async (t) => {
  const a = await createDemo(t, "Appointment Owner"),
    b = await createDemo(t, "Other Owner");
  const [self] = await family(a);
  const { slots, duration } = await get("/api/providers/10/slots");
  assert.equal(duration, 15);
  assert.ok(slots.length);
  assert.ok(
    slots.every((s) => {
      const d = new Date(Date.parse(s) + 330 * 60000);
      return (
        d.getUTCDay() !== 0 &&
        d.getUTCHours() === 11 &&
        d.getUTCMinutes() % 15 === 0
      );
    }),
  );
  assert.deepEqual((await get("/api/providers/2/slots")).slots, []);
  const payload = { member: self.id, listing: 10, start: slots.at(-1) };
  assert.equal((await visit(b, payload)).status, 404);
  assert.equal(
    (await visit(a, { ...payload, start: "2020-01-01T00:00:00.000Z" })).status,
    409,
  );
  assert.equal(
    (
      await visit(a, {
        ...payload,
        start: new Date(Date.parse(payload.start) + 60000).toISOString(),
      })
    ).status,
    409,
  );
  assert.equal((await visit(a, { ...payload, listing: 2 })).status, 409);
  assert.equal((await visit({ ...a, token: "invalid" }, payload)).status, 401);
});
test("concurrent slot requests, conflict rollback, cancellation and rescheduling", async (t) => {
  const accounts = await Promise.all([
    createDemo(t, "Demo Booking A"),
    createDemo(t, "Demo Booking B"),
  ]);
  const profiles = await Promise.all(
    accounts.map(async (a) => (await family(a))[0]),
  );
  const { slots } = await get("/api/providers/10/slots");
  const [start, next, later] = slots.slice(-3);
  const attempts = await Promise.all(
    accounts.map((a, i) =>
      visit(a, { listing: 10, start, member: profiles[i].id }),
    ),
  );
  const winner = attempts.findIndex((r) => r.status === 201);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [201, 409]);
  const a = accounts[winner],
    b = accounts[1 - winner],
    first = attempts[winner].appointment;
  const path = "/" + first.id;
  assert.equal((await visit(b, { revision: 1 }, path + "/cancel")).status, 404);
  assert.equal(
    (await visit(b, { revision: 1, start: next }, path + "/reschedule")).status,
    404,
  );
  assert.equal((await visit(b, undefined, "", "GET")).appointments.length, 0);
  assert.ok(!(await get("/api/providers/10/slots")).slots.includes(start));
  const other = await visit(b, {
    listing: 10,
    start: next,
    member: profiles[1 - winner].id,
  });
  assert.equal(other.status, 201);
  assert.equal(
    (await visit(a, { revision: 1, start: next }, path + "/reschedule")).status,
    409,
  );
  assert.equal(
    (await visit(a, undefined, "", "GET")).appointments[0].starts_at,
    start,
  );
  const moved = await visit(
    a,
    { revision: 1, start: later },
    path + "/reschedule",
  );
  assert.equal(moved.appointment.starts_at, later);
  assert.ok((await get("/api/providers/10/slots")).slots.includes(start));
  assert.equal((await visit(a, { revision: 1 }, path + "/cancel")).status, 409);
  assert.equal(
    (await visit(a, { revision: 2 }, path + "/cancel")).appointment.status,
    "cancelled",
  );
  assert.equal(
    (await visit(a, { revision: 3, start }, path + "/reschedule")).status,
    409,
  );
  assert.ok((await get("/api/providers/10/slots")).slots.includes(later));
});
test("dependents cannot double book or be removed until upcoming visits are cancelled", async (t) => {
  const account = await createDemo(t, "Family Demo");
  const [, child] = await family(account, "", "POST", {
    name: "Demo Child",
    relation: "child",
  });
  const start = (await get("/api/providers/10/slots")).slots.at(-1);
  const payload = { member: child.id, listing: 10, start };
  const { appointment } = await visit(account, payload);
  assert.equal(appointment.member, "Demo Child");
  assert.equal(
    (await visit(account, { ...payload, listing: 16 })).error,
    "overlap",
  );
  await family(account, "/" + child.id, "DELETE", undefined, 409);
  await visit(account, { revision: 1 }, "/" + appointment.id + "/cancel");
  await family(account, "/" + child.id, "DELETE");
});
async function care(
  account,
  member,
  path = "",
  method = "GET",
  body = undefined,
  status = 200,
) {
  const res = await fetch(
    "http://127.0.0.1:" +
      server.address().port +
      "/api/auth/care/" +
      member +
      path,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Patient-Client": "native",
        "X-Account-Id": account.patient.id,
        Authorization: "Bearer " + account.token,
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  const result = await res.json();
  assert.equal(
    res.status,
    status,
    method + " " + path + " " + (result.error ?? ""),
  );
  return result;
}
test("prescriptions, patient boundaries and reminder schedules", async (t) => {
  const a = await createDemo(t, "Demo History A"),
    b = await createDemo(t, "Demo History B");
  const [self, child] = await family(a, "", "POST", {
    name: "Demo Child",
    relation: "child",
  });
  const m = self.id;
  const file = {
    visited: "2020-01-01",
    doctor: "Demo clinic",
    notes: "Mock file",
    mime: "application/pdf",
    data: Buffer.from("%PDF-1.4\n%%EOF").toString("base64"),
  };
  await care(a, m, "/records", "POST", { ...file, data: "AAAA" }, 400);
  await care(a, m, "/records", "POST", { ...file, visited: "2026-02-30" }, 400);
  const record = await care(a, m, "/records", "POST", file);
  const path = "/records/" + record.id;
  assert.equal((await care(a, m, path)).data, file.data);
  assert.ok(!("data" in (await care(a, m)).records[0]));
  assert.deepEqual((await care(a, child.id)).records, []);
  await care(a, child.id, path, "GET", undefined, 404);
  await care(b, m, path, "GET", undefined, 404);
  await care(b, m, path, "DELETE", undefined, 404);
  const starts = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const plan = {
    title: "Demo",
    starts,
    days: 2,
    times: ["08:15", "20:45"],
    kind: "medicine",
    record_id: record.id,
  };
  await care(a, child.id, "/plans", "POST", plan, 404);
  await care(a, m, "/plans", "POST", { ...plan, times: ["25:00"] }, 400);
  await care(a, m, "/plans", "POST", { ...plan, days: 0 }, 400);
  const { id } = await care(a, m, "/plans", "POST", plan);
  const first = (await care(a, m)).plans[0];
  assert.equal(first.events.length, 4);
  assert.equal(
    Date.parse(first.events[0].due),
    Date.parse(starts + "T08:15:00+05:30"),
  );
  const event = "/events/" + first.events[0].id;
  await care(a, child.id, event, "PUT", { state: "done" }, 404);
  await care(a, m, event, "PUT", { state: "done" });
  assert.equal((await care(a, "alerts")).alerts.length, 3);
  await care(a, m, event, "PUT", { state: "pending" });
  await care(a, m, "/plans", "POST", {
    ...plan,
    kind: "followup",
    times: ["14:30"],
    days: 1,
  });
  assert.equal((await care(a, "alerts")).alerts.length, 5);
  await care(a, m, path, "DELETE");
  assert.equal((await care(a, m)).plans[0].record_id, null);
  await care(a, m, "/plans/" + id, "DELETE");
  assert.equal((await care(a, "alerts")).alerts.length, 1);
  assert.equal((await care(b, "alerts")).alerts.length, 0);
});
