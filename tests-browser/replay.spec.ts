import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";

test("replay controls update real frames, models and reproducible URL", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Every fill has an assumption." }),
  ).toBeVisible();
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  await page.getByRole("button", { name: "Restart replay" }).click();
  await expect(page).toHaveURL(/event=40/);
  await page.getByRole("button", { name: "Next frame" }).click();
  await expect(page).toHaveURL(/event=80/);
  await page
    .getByRole("button", { name: /Pessimistic.*500 us modeled/ })
    .click();
  await expect(page).toHaveURL(/model=pessimistic/);
  await page.getByRole("button", { name: "Play replay" }).click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Methodology" }).click();
  await expect(
    page.getByRole("heading", { name: "Behind every fill." }),
  ).toBeVisible();
});

test("dark and light themes have no WCAG AA axe violations", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  for (const theme of ["dark", "light"]) {
    if (theme === "light")
      await page.getByRole("button", { name: "Switch to light theme" }).click();
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  }
});

test("mobile view fits the viewport and supports replay", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Restart replay" }).click();
  await page.getByRole("slider", { name: "Replay frame" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/event=80/);
});

test("loading, missing report and empty report states are usable", async ({
  page,
}) => {
  await page.route("**/demo.json", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.fulfill({ status: 404 });
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Loading the replay" }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("could not load");
  await page.unroute("**/demo.json");
  await page.getByRole("button", { name: "Reload sample" }).click();
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  await page.route("**/demo.json", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ json: { ...data, event_count: 0, frames: [] } });
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "A quiet market, for now." }),
  ).toBeVisible();
});

test("malformed imported report gives an error and sample recovery", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  await page.getByLabel("Import comparison report").setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"schema_version":99}'),
  });
  await expect(page.getByRole("alert")).toContainText("Unsupported report");
  await page.getByRole("button", { name: "Reload sample" }).click();
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
});

test("phone chart keeps axis labels readable without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  const axis = page.locator(".chart-wrap svg text").first();
  await expect(async () => {
    const bounds = await axis.boundingBox();
    expect(bounds?.height).toBeGreaterThanOrEqual(9);
  }).toPass();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("exported reports can be imported during a pending sample load", async ({
  page,
}) => {
  const sample = JSON.parse(
    await readFile("dashboard/public/demo.json", "utf8"),
  );
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("chronos-comparison.json");
  const exported = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(exported).toEqual(sample);
  let releaseSample!: () => void;
  const pendingSample = new Promise<void>((resolve) => {
    releaseSample = resolve;
  });
  await page.route("**/demo.json", async (route) => {
    await pendingSample;
    await route.fulfill({ json: sample });
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Loading the replay" }),
  ).toBeVisible();
  await page.getByLabel("Import comparison report").setInputFiles({
    name: "imported.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...exported, seed: null })),
  });
  await expect(page.getByText("imported log", { exact: true })).toBeVisible();
  const sampleFinished = page.waitForResponse("**/demo.json");
  releaseSample();
  await (await sampleFinished).finished();
  await expect(page.getByText("imported log", { exact: true })).toBeVisible();
});
