import test, { after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { app, db } from "./api.ts";
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
after(async () => {
  server.close();
  await db.end();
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
