const { test, expect } = require("@playwright/test");
test.use({
  channel: "chrome",
  viewport: { width: 390, height: 844 },
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});
test.beforeEach(async ({ page, request }) => {
  const status = await (
    await request.get("http://127.0.0.1:4100/api/voice/status")
  ).json();
  test.skip(status.external, "Only use local mock providers for tests");
  await page.goto("http://localhost:8094");
  for (const label of ["English", "Continue", "Speak now"])
    await page.getByText(label, { exact: true }).click();
});
test("record a synthetic mic, review sample, change locality and search", async ({
  page,
}) => {
  const tap = (label) =>
    page.getByText(label, { exact: true }).click({ timeout: 6000 });
  await tap("Record");
  await expect(page.getByText("Listening…")).toBeVisible();
  await page.waitForTimeout(550);
  const upload = page.waitForResponse("**/api/voice/stt", { timeout: 8000 });
  const tts = page.waitForResponse("**/api/voice/tts", { timeout: 10000 });
  await tap("Stop and review");
  expect((await upload).status()).toBe(200);
  await expect(page.getByText("Orthopaedic · Katraj")).toBeVisible();
  const spoken = (await tts).request().postDataJSON();
  expect(spoken.pace).toBe(0.9);
  expect(spoken.text).toContain("नीरज आडकर");
  expect(spoken.text).not.toContain("?");
  await expect(page.getByText(/which movements make it worse/)).toBeVisible();
  await page.getByRole("textbox").fill("dentist in Bibwewadi");
  await tap("Check my words");
  await expect(page.getByText("Dentist · Bibwewadi")).toBeVisible();
  await expect(page.getByText(/No matching listings/)).toBeVisible();
  await expect(page.getByText("View doctor profile")).toHaveCount(0);
  const search = page.waitForRequest(
    "**/api/providers?area=1&kind=doctor&specialty=0&q=",
  );
  await tap("Browse local doctors");
  await search;
  await expect(page.getByText("Bibwewadi, Pune")).toBeVisible();
});
test("shows a nearby alternative explicitly and opens the matching profile", async ({
  page,
}) => {
  await page.getByRole("textbox").fill("knee pain in Bibwewadi");
  await page.getByText("Check my words").click();
  await expect(
    page.getByText(
      /No listings in Bibwewadi. Dr Neeraj Adkar is listed in Katraj/,
    ),
  ).toBeVisible();
  await page.getByText("View doctor profile").click();
  await expect(
    page.getByText("Dr Neeraj Adkar", { exact: true }),
  ).toBeVisible();
});
test("emergency words bypass directory and offer a call without dialing", async ({
  page,
}) => {
  const queries = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/providers")) queries.push(r.url());
  });
  await page.getByRole("textbox").fill("छातीत खूप दुखत आहे");
  const response = page.waitForResponse("**/api/voice/tts");
  await page.getByText("Check my words").click();
  await expect(page.getByText("Call 108", { exact: true })).toBeVisible();
  expect((await response).request().postDataJSON().text).toContain("108");
  expect(queries).toEqual([]);
});
test("leaving while recording releases the microphone without uploading", async ({
  page,
}) => {
  const uploads = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/voice/stt")) uploads.push(r.url());
  });
  await page.evaluate(() => {
    const devices = navigator.mediaDevices;
    const getStream = devices.getUserMedia.bind(devices);
    devices.getUserMedia = async (options) => {
      const stream = await getStream(options);
      window.micTrack = stream.getAudioTracks()[0];
      return stream;
    };
  });
  await page.getByText("Record", { exact: true }).click();
  await expect(page.getByText("Listening…")).toBeVisible();
  await page.getByText("Back", { exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.micTrack.readyState))
    .toBe("ended");
  expect(uploads).toEqual([]);
});
