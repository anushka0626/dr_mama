const { test, expect } = require("@playwright/test");
test.use({ channel: "chrome", viewport: { width: 390, height: 844 } });
test("guest picks a slot, registers, books, reschedules and cancels", async ({
  page,
}) => {
  test.setTimeout(70000);
  const mobile =
    "696" + String(Math.floor(Math.random() * 10000000)).padStart(7, "0");
  const text = (value) => page.getByText(value, { exact: true }).first();
  const tap = (value) => text(value).click({ timeout: 7000 });
  const api = "http://localhost:4100/api/auth/";
  const headers = { "X-Patient-Client": "web" };
  await page.goto("http://localhost:8094");
  await tap("English");
  await tap("Continue");
  await tap("All doctors");
  await tap("Dr Neeraj Adkar");
  await tap("Book appointment");
  const slots = page.getByRole("button", { name: /^\d{1,2}:\d\d/ });
  await slots.first().click({ timeout: 7000 });
  await page.screenshot({ path: "test-results/booking.png" });
  await tap("Sign in to book");
  await page.getByRole("textbox").fill(mobile);
  await tap("Get mock OTP");
  const [code] = (await page.getByText(/Mock OTP ·/).innerText()).match(
    /\d{6}/,
  );
  await page.getByRole("textbox").fill(code);
  await tap("Verify code");
  await page.getByRole("textbox").fill("Demo Visitor");
  await tap("Create account");
  await expect(text("Demo Visitor")).toBeVisible();
  const patient = (
    await (await page.request.get(api + "session", { headers })).json()
  ).patient;
  expect(patient.mobile).toBe(mobile);
  headers["X-Account-Id"] = patient.id;
  const list = async () =>
    (await (await page.request.get(api + "appointments", { headers })).json())
      .appointments;
  try {
    await tap("Review appointment");
    await tap("Confirm booking");
    await expect(text("Appointment booked")).toBeVisible();
    const [original] = await list();
    expect(original.member).toBe("Demo Visitor");
    await page.reload();
    await page.getByLabel("My appointments", { exact: true }).click();
    await tap("Reschedule");
    await slots.first().click();
    await tap("Review appointment");
    await tap("Confirm reschedule");
    await expect(text("Appointment rescheduled")).toBeVisible();
    const [moved] = await list();
    expect(moved.starts_at).not.toBe(original.starts_at);
    await tap("My appointments");
    await page.screenshot({ path: "test-results/visits.png" });
    await tap("Cancel appointment");
    await tap("Keep appointment");
    await tap("Cancel appointment");
    await tap("Yes, cancel");
    await expect(text("Demo Visitor")).toBeVisible();
    expect((await list())[0].status).toBe("cancelled");
    const response = await page.request.get(
      "http://127.0.0.1:4100/api/providers/10/slots",
    );
    expect((await response.json()).slots).toContain(moved.starts_at);
  } finally {
    expect(
      (await page.request.delete(api + "account", { headers })).ok(),
    ).toBeTruthy();
  }
});
test("Marathi family selection and booking on a compact screen", async ({
  page,
}) => {
  test.setTimeout(55000);
  await page.setViewportSize({ width: 340, height: 700 });
  const mobile =
    "695" + String(Math.floor(Math.random() * 10000000)).padStart(7, "0");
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
    name: "नमुना पालक",
  });
  headers["X-Account-Id"] = patient.id;
  try {
    const { profiles } = await post("family", {
      relation: "child",
      name: "नमुना मुलगा",
    });
    const tap = (label) =>
      page.getByText(label, { exact: true }).first().click({ timeout: 8000 });
    await page.goto("http://localhost:8094");
    await tap("पुढे जा");
    await tap("सर्व डॉक्टर");
    await tap("डॉ. नीरज आडकर");
    await tap("भेट ठरवा");
    await tap("नमुना मुलगा");
    await page
      .getByRole("button", { name: /^[०-९0-9]{1,2}:/ })
      .first()
      .click();
    await tap("भेट तपासा");
    await expect(page.getByText("नमुना मुलगा", { exact: true })).toBeVisible();
    await tap("भेट निश्चित करा");
    await expect(page.getByText("भेट निश्चित झाली")).toBeVisible();
    await page.screenshot({ path: "test-results/receipt-mr.png" });
    const { appointments } = await (
      await page.request.get(api + "appointments", { headers })
    ).json();
    expect(appointments[0].member_id).toBe(profiles[1].id);
    const blocked = await page.request.delete(
      api + "family/" + profiles[1].id,
      { headers },
    );
    expect(blocked.status()).toBe(409);
    await tap("माझ्या भेटी");
    await tap("भेट रद्द करा");
    await tap("होय, रद्द करा");
    await expect(page.getByText("नमुना मुलगा")).toBeVisible();
  } finally {
    expect(
      (await page.request.delete(api + "account", { headers })).ok(),
    ).toBeTruthy();
  }
});
