const { test, expect } = require("@playwright/test");
test.use({ channel: "chrome", viewport: { width: 390, height: 844 } });
test("catalog failure is recoverable without restarting", async ({ page }) => {
  await page.route("**/api/catalog", (route) => route.abort(), { times: 1 });
  await page.goto("http://localhost:8094");
  await page.getByText("English", { exact: true }).click();
  await page.getByText("Continue", { exact: true }).click();
  await page.getByText("Retry", { exact: true }).click();
  await expect(page.getByText("Katraj, Pune")).toBeVisible();
});
test("bilingual patient discovery and saved preferences", async ({ page }) => {
  test.setTimeout(60000);
  page.on("pageerror", (err) => console.log(err.message));
  const tap = (label) =>
    page.getByText(label, { exact: true }).first().click({ timeout: 7000 });
  await page.goto("http://localhost:8094");
  await page.getByText("पुढे जा").waitFor({ timeout: 25000 });
  await page.screenshot({ path: "test-results/welcome.png" });
  await tap("पुढे जा");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/home.png" });
  await tap("बोलून सांगा");
  await tap("नमुना पहा");
  await tap("सर्व जुळणारे डॉक्टर पहा");
  await tap("डॉ. नीरज आडकर");

  await expect(page.getByText(/पडताळणी बाकी. जाण्यापूर्वी/)).toBeVisible();
  await page.reload();
  await tap("मागील");
  await tap("डॉ. नीरज आडकर");
  await tap("मागे");
  await tap("मुख्य");
  await page.getByLabel("सेटिंग्ज").click();
  await tap("भाषा");
  await tap("English");
  await tap("Continue");
  await tap("Text size");
  await tap("Extra large");
  await tap("Back");
  await tap("Back");
  await tap("Katraj, Pune");
  await tap("Bibwewadi");
  await tap("Hospitals");
  await tap("Arogya Hospital");
  await tap("Back");
  await tap("Back");
  await page.getByRole("textbox").fill("Yogesh");
  await tap("Find doctors");
  await tap("Dr Yogesh S Deshmukh");
  await page.reload();
  await expect(page.getByText("Bibwewadi, Pune")).toBeVisible();
});
test("small screen, empty results and specialty filter", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("http://localhost:8094");
  const tap = (label) =>
    page.getByText(label, { exact: true }).first().click({ timeout: 9000 });
  await tap("English");
  await tap("Continue");
  await page.getByRole("textbox").fill("Nonsense");
  await tap("Find doctors");
  await tap("Show all");
  await tap("Choose specialty");
  await tap("Orthopaedic");
  await expect(page.getByText("Dr Neeraj Adkar")).toBeVisible();
  await expect(page.getByText("Dr Sandip E Jadhav")).toHaveCount(0);
  await page.screenshot({ path: "test-results/results.png" });
  await tap("Dr Neeraj Adkar");
  await expect(page.getByText(/Demo consultation fee/)).toBeVisible();
  await expect(page.getByText(/2020 directory/)).toHaveCount(0);
  const { phones } = await (
    await page.request.get("http://127.0.0.1:4100/api/providers/10")
  ).json();
  for (const phone of phones)
    await expect(
      page.getByRole("button", { name: new RegExp(phone) }),
    ).toBeEnabled();
  await page.screenshot({ path: "test-results/detail.png" });
  await tap("Back");
  await tap("Back");
  await tap("Nearby");
  await tap("Hospitals");
  await tap("Sahyadri Care Centre");
});
test("clearing search and returning to the same listing", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 680 });
  await page.goto("http://localhost:8094");
  const text = (value) => page.getByText(value, { exact: true }).first();
  await text("English").click();
  await text("Continue").click();
  await text("Katraj, Pune").click();
  await text("Bibwewadi").click();
  await text("Nearby").click();
  await page.getByRole("textbox").fill("Swati");
  await page.getByLabel("Clear search").click();
  const last = text("Dr Rajeev Joshi");
  await last.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  const y = (await last.boundingBox()).y;
  await last.click();
  await text("Back").click();
  await expect
    .poll(async () => Math.abs((await last.boundingBox()).y - y))
    .toBeLessThan(3);
});
