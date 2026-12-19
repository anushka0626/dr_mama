const { test, expect } = require("@playwright/test");
test.use({ channel: "chrome", viewport: { width: 390, height: 844 } });
test("mock registration, saved session, logout, returning login and deletion", async ({
  page,
}) => {
  test.setTimeout(55000);
  const mobile =
    "699" + String(Math.floor(Math.random() * 10000000)).padStart(7, "0");
  const tap = (label) =>
    page.getByText(label, { exact: true }).first().click({ timeout: 8000 });
  const settings = () => page.getByLabel("Settings", { exact: true }).click();
  const input = page.getByRole("textbox");
  const otp = async () => {
    await input.fill(mobile);
    await tap("Get mock OTP");
    return (await page.getByText(/Mock OTP ·/).innerText()).match(/\d{6}/)[0];
  };
  await page.goto("http://localhost:8094");
  await tap("English");
  await tap("Continue");
  await tap("All doctors");
  await page.getByLabel("Save favourite Dr Neeraj Adkar").click();
  await tap("Back");
  await settings();
  await tap("Sign in or register");
  await input.fill("2345");
  await tap("Get mock OTP");
  await expect(page.getByText(/10-digit Indian/)).toBeVisible();
  const code = await otp();
  await input.fill("000000");
  await tap("Verify code");
  await expect(page.getByText(/Incorrect OTP/)).toBeVisible();
  await input.fill(code);
  await tap("Verify code");
  await input.fill("Demo Patient");
  await tap("Create account");
  await expect(page.getByText("Demo Patient", { exact: true })).toBeVisible();
  await page.reload();
  await settings();
  await expect(page.getByText("Demo Patient", { exact: true })).toBeVisible();
  await tap("Favourites");
  await expect(page.getByText(/Tap the heart/)).toBeVisible();
  await tap("Back");
  await tap("My account");
  await tap("Log out");
  await expect(page.getByText("Guest user")).toBeVisible();
  await tap("Favourites");
  await expect(page.getByText("Dr Neeraj Adkar")).toBeVisible();
  await tap("Back");
  await tap("Sign in or register");
  const next = await otp();
  await input.fill(next);
  await tap("Verify code");
  await expect(page.getByText("Demo Patient", { exact: true })).toBeVisible();
  await tap("My account");
  await tap("Delete account");
  await tap("Delete permanently");
  await expect(page.getByText("Guest user")).toBeVisible();
});
test("Marathi guest can open sign-in and leave", async ({ page }) => {
  await page.goto("http://localhost:8094");
  await page.getByText("पुढे जा").click();
  await page.getByLabel("सेटिंग्ज").click();
  await page.getByText("लॉग इन किंवा नोंदणी").click();
  await page.screenshot({ path: "test-results/auth.png" });
  await page.getByText("अतिथी म्हणून पुढे जा").click();
  await expect(page.getByText("अतिथी वापरकर्ता")).toBeVisible();
});
