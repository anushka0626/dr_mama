const { test, expect } = require("@playwright/test");
test.use({
  channel: "chrome",
  viewport: { width: 390, height: 844 },
  geolocation: { latitude: 18.4467, longitude: 73.8595 },
  permissions: ["geolocation"],
});
const url = "http://localhost:8094";
async function start(page) {
  const tap = async (label) =>
    page.getByText(label, { exact: true }).first().click({ timeout: 9000 });
  await page.goto(url);
  await tap("English");
  await tap("Continue");
  return tap;
}
test("both pilot areas, distance, saving, sharing and map handoff", async ({
  page,
}) => {
  const tap = await start(page);
  await page.evaluate(() => {
    window.open = (url) => {
      window.lastOpened = url;
      return null;
    };
  });
  await tap("Katraj, Pune");
  await tap("Use my location");
  await expect(page.getByText("Near me · Both areas")).toBeVisible();
  await tap("All doctors");
  await expect(page.getByText("17 results")).toBeVisible();
  await expect(page.getByText(/km · Sai Sneh/).first()).toBeVisible();
  await page.screenshot({ path: "test-results/discovery.png" });
  await tap("Filters");
  await tap("1 km");
  await tap("View results");
  await expect(page.getByText("3 results")).toBeVisible();
  await page.getByLabel("Save favourite Dr Neeraj Adkar").click();
  await tap("Dr Neeraj Adkar");
  await page.screenshot({ path: "test-results/profile.png", fullPage: true });
  await tap("Map");
  await expect
    .poll(() => page.evaluate(() => window.lastOpened))
    .toContain("maps/search/?api=1&query=Sai%20Sneh");
  await tap("Get directions");
  await expect
    .poll(() => page.evaluate(() => window.lastOpened))
    .toContain("maps/dir/?api=1&destination=");
  await tap("Share");
  await tap("WhatsApp");
  const link = await page.evaluate(() => window.lastOpened);
  expect(link.startsWith("https://wa.me/?text=")).toBeTruthy();
  expect(decodeURIComponent(link)).toContain("Dr Neeraj Adkar");
  expect(decodeURIComponent(link)).not.toContain("18.4467");
  await page.reload();
  await page.getByLabel("Favourites", { exact: true }).click();
  await expect(page.getByText("Dr Neeraj Adkar")).toBeVisible();
  await page.getByLabel("Remove favourite Dr Neeraj Adkar").click();
  await expect(page.getByText(/Tap the heart/)).toBeVisible();
});
test("GPS failure allows manual fallback and filters", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_, fail) =>
      fail(new Error("denied"));
  });
  const tap = await start(page);
  await tap("Katraj, Pune");
  await tap("Use my location");
  await expect(page.getByText(/Location unavailable/)).toBeVisible();
  await tap("Bibwewadi");
  await tap("All doctors");
  await tap("Filters");
  await tap("Morning");
  await tap("View results");
  await expect(page.getByText("13 results")).toBeVisible();
  await tap("Filters (1)");
  await tap("English");
  await tap("View results");
  await expect(page.getByText("No matches found")).toBeVisible();
  await tap("Show all");
  await expect(page.getByText("15 results")).toBeVisible();
});
