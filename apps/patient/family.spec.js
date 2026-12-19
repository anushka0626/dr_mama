const { test, expect } = require("@playwright/test");
test.use({ channel: "chrome", viewport: { width: 390, height: 844 } });
test("self profile, photo, family switching and removal", async ({ page }) => {
  test.setTimeout(65000);
  const mobile =
    "697" + String(Math.floor(Math.random() * 10000000)).padStart(7, "0");
  const text = (label) => page.getByText(label, { exact: true }).first();
  const tap = (label) => text(label).click({ timeout: 7000 });
  const input = (label) =>
    page.getByRole("textbox", { name: label, exact: true });
  await page.goto("http://localhost:8094");
  await tap("English");
  await tap("Continue");
  await page.getByLabel("Settings").click();
  await tap("Sign in or register");
  await input("Mobile number").fill(mobile);
  await tap("Get mock OTP");
  const [code] = (await page.getByText(/Mock OTP ·/).innerText()).match(
    /\d{6}/,
  );
  await input("Verify OTP").fill(code);
  await tap("Verify code");
  await input("Your name").fill("Demo Owner");
  await tap("Create account");
  await expect(text("Demo Owner")).toBeVisible();
  const owner = (
    await (
      await page.request.get("http://localhost:4100/api/auth/session", {
        headers: { "X-Patient-Client": "web" },
      })
    ).json()
  ).patient;
  expect(owner.mobile).toBe(mobile);
  try {
    await tap("Family profiles");
    await tap("View & edit");
    await input("Full name").fill("Test Owner");
    await tap("Save profile");
    await expect(text("Test Owner")).toBeVisible();
    await tap("Add family member");
    await page.screenshot({ path: "test-results/add.png" });
    await input("Full name").fill("Demo Mother");
    await tap("Parent");
    await input("Date of birth").fill("31022000");
    await tap("Female");
    await tap("O+");
    await tap("Save profile");
    await expect(page.getByText(/Enter a valid birth/)).toBeVisible();
    await input("Date of birth").fill("12051960");
    await input("Emergency contact number").fill("6999999999");
    await input("Address").fill("Example House, Pune");
    await input("Medical history").fill("Sample notes");
    const chooser = page.waitForEvent("filechooser", { timeout: 6000 });
    await tap("Add photo");
    await (
      await chooser
    ).setFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await expect(text("Remove photo")).toBeVisible();
    await tap("Save profile");
    await tap("Select");
    await expect(page.getByText(/Parent · Age/)).toBeVisible();
    await page.screenshot({ path: "test-results/family.png" });
    await tap("Back");
    await expect(text("Patient · Demo Mother")).toBeVisible();
    await page.reload();
    await tap("Patient · Demo Mother");
    await page.getByText("View & edit", { exact: true }).last().click();
    await expect(input("Date of birth")).toHaveValue("12/05/1960");
    await expect(input("Medical history")).toHaveValue("Sample notes");
    await expect(text("Remove photo")).toBeVisible();
    await tap("Remove member");
    await tap("Keep profile");
    await tap("Remove member");
    await tap("Remove permanently");
    await expect(text("Demo Mother")).toHaveCount(0);
    await tap("Back");
    await expect(text("Patient · Test Owner")).toBeVisible();
    await page.getByLabel("Settings").click();
    await tap("Language");
    await tap("मराठी");
    await tap("पुढे जा");
    await tap("माझे कुटुंब");
    await tap("सदस्य जोडा");
    await input("पूर्ण नाव").fill("नमुना मुलगी");
    await tap("मुलगा / मुलगी");
    await input("जन्मतारीख").fill("०१०१२०१५");
    await tap("प्रोफाइल जतन करा");
    await tap("निवडा");
    await expect(page.getByText(/मुलगा \/ मुलगी · वय/)).toBeVisible();
    await tap("मागे");
    await expect(text("रुग्ण • नमुना मुलगी")).toBeVisible();
  } finally {
    const cleanup = await page.request.delete(
      "http://localhost:4100/api/auth/account",
      {
        headers: { "X-Patient-Client": "web" },
      },
    );
    expect(cleanup.ok()).toBeTruthy();
  }
});
