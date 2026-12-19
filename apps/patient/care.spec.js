const { test, expect } = require("@playwright/test");
test.use({ channel: "chrome", viewport: { width: 390, height: 844 } });
test("patient records, prescription, medicine log and follow-up booking", async ({
  page,
}) => {
  test.setTimeout(60000);
  const mobile =
    "694" + String(Math.floor(Math.random() * 10000000)).padStart(7, "0");
  const api = "http://localhost:4100/api/auth/";
  const headers = { "X-Patient-Client": "web" };
  const post = async (path, data) => {
    const r = await page.request.post(api + path, { headers, data });
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  const { mockOtp } = await post("request", { mobile });
  const { registration } = await post("verify", { mobile, code: mockOtp });
  expect(registration).toBeTruthy();
  const { patient } = await post("register", {
    registration,
    name: "Demo Owner",
  });
  headers["X-Account-Id"] = patient.id;
  const text = (label) => page.getByText(label, { exact: true }).first();
  const tap = (label) => text(label).click({ timeout: 6000 });
  const fill = (name, value) =>
    page
      .getByRole("textbox", { name, exact: true })
      .fill(value, { timeout: 6000 });
  const future = new Date(Date.now() + 2 * 86400000)
    .toISOString()
    .slice(0, 10)
    .split("-")
    .reverse()
    .join("");
  try {
    await post("family", { name: "Demo Child", relation: "child" });
    await page.goto("http://localhost:8094");
    await tap("English");
    await tap("Continue");
    await tap("Health records");
    await tap("Add past visit");
    await fill("Doctor or clinic", "Mock visit");
    await fill("Notes", "Prior visit notes");
    await tap("Save");
    await expect(text("Prior visit notes")).toBeVisible();
    await tap("Prescriptions");
    await tap("Upload prescription");
    await fill("Doctor or clinic", "Sample clinic");
    const file = page.waitForEvent("filechooser", { timeout: 6000 });
    await tap("Choose file");
    await (
      await file
    ).setFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await expect(page.getByText(/Attached · image/)).toBeVisible();
    await tap("Save");
    await tap("Open prescription");
    const download = page.waitForEvent("download", { timeout: 6000 });
    await tap("Download");
    expect((await download).suggestedFilename()).toMatch(/\.png$/);
    await tap("Add medicine reminder");
    await fill("Medicine name", "Demo medicine");
    await fill("Start date", future);
    await fill("Duration in days (1–90)", "3");
    await fill("Time 1", "0815");
    await tap("Add another time");
    await fill("Time 2", "2045");
    await tap("Save");
    await tap("Full schedule");
    await expect(page.getByText("Mark taken", { exact: true })).toHaveCount(6);
    await tap("Mark taken");
    await expect(text("Taken")).toBeVisible();
    await tap("Undo");
    await tap("Prescriptions");
    await tap("Schedule follow-up");
    await fill("Follow-up date", future);
    await fill("Time 1", "1030");
    await tap("Save");
    await expect(text("Sample clinic")).toBeVisible();
    await page.screenshot({ path: "test-results/followup.png" });
    await tap("Book follow-up");
    await tap("Dr Neeraj Adkar");
    await expect(text("Choose date")).toBeVisible();
    await tap("Back");
    await tap("Switch patient");
    await tap("Select");
    await tap("Back");
    await expect(text("Demo Child")).toBeVisible();
    await tap("Prescriptions");
    await expect(text("No prescriptions yet.")).toBeVisible();
    await tap("Medicines");
    await expect(text("No reminders yet.")).toBeVisible();
  } finally {
    expect(
      (await page.request.delete(api + "account", { headers })).ok(),
    ).toBeTruthy();
  }
});
test("foreground reminders have generic text and fire once", async ({
  page,
}) => {
  const mobile =
    "693" + String(Math.floor(Math.random() * 10000000)).padStart(7, "0");
  const api = "http://localhost:4100/api/auth/";
  const headers = { "X-Patient-Client": "web" };
  const post = async (path, data) => {
    const r = await page.request.post(api + path, { headers, data });
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  const { mockOtp } = await post("request", { mobile });
  const { registration } = await post("verify", { mobile, code: mockOtp });
  expect(registration).toBeTruthy();
  const { patient } = await post("register", {
    registration,
    name: "Private Test Name",
  });
  headers["X-Account-Id"] = patient.id;
  try {
    const { profiles } = await (
      await page.request.get(api + "family", { headers })
    ).json();
    const starts = new Date(Date.now() + 2 * 86400000)
      .toISOString()
      .slice(0, 10);
    const target = Date.parse(starts + "T08:00:00+05:30");
    await post("care/" + profiles[0].id + "/plans", {
      kind: "medicine",
      title: "Private Test Medicine",
      starts,
      days: 1,
      times: ["08:00"],
    });
    await page.addInitScript(() => {
      window.messages = [];
      window.Notification = class {
        static permission = "granted";
        constructor(title, opts) {
          window.messages.push([title, opts.body]);
        }
      };
    });
    await page.clock.install({ time: new Date(target - 120000) });
    await page.goto("http://localhost:8094");
    await page.getByText("English", { exact: true }).click();
    await page.getByText("Continue", { exact: true }).click();
    await expect(
      page.getByText("Health records", { exact: true }),
    ).toBeVisible();
    await page.clock.fastForward(125000);
    await expect(page.getByText("Reminders (1)")).toBeVisible();
    await page.clock.fastForward(20000);
    expect(await page.evaluate(() => window.messages)).toEqual([
      ["Dr Mama", "Check your medicine reminder"],
    ]);
    await page.getByText("Reminders (1)").click();
    await page.getByText("Mark taken").click();
    await expect(page.getByText("Taken", { exact: true })).toBeVisible();
    await page.getByText("Back", { exact: true }).click();
    await expect(
      page.getByText("Health records", { exact: true }),
    ).toBeVisible();
  } finally {
    expect(
      (await page.request.delete(api + "account", { headers })).ok(),
    ).toBeTruthy();
  }
});
