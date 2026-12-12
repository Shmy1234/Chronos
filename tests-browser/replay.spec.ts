import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";

test("replay controls update real frames, models and reproducible URL", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Market replay" }),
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
    page.getByRole("heading", { name: "Replay methodology" }),
  ).toBeVisible();
});

test("the fixed terminal palette has no WCAG AA axe violations", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations).toEqual([]);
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
  let releaseMissing!: () => void;
  const gate = new Promise<void>((resolve) => {
    releaseMissing = resolve;
  });
  await page.route("**/demo.json", async (route) => {
    await gate;
    await route.fulfill({ status: 404 });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Loading the replay" }),
  ).toBeVisible();
  releaseMissing();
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
    page.getByRole("heading", { name: "No replay frames" }),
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

test("keyboard shortcuts control playback, stepping, and execution model selection", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  await page.keyboard.press("Home");
  await expect(page).toHaveURL(/event=40/);
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/event=80/);
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/event=40/);
  await page.keyboard.press("End");
  await expect(page).toHaveURL(/event=8000/);
  await page.keyboard.press("1");
  await expect(page).toHaveURL(/model=optimistic/);
  await expect(page.locator(".assumptions-panel")).toContainText(
    "Ignore queue",
  );
  await page.keyboard.press("3");
  await expect(page).toHaveURL(/model=pessimistic/);
  await expect(page.locator(".assumptions-panel")).toContainText(
    "Initial queue volume",
  );
  await page.keyboard.press("2");
  await expect(page).toHaveURL(/model=realistic/);
  await expect(page.locator(".assumptions-panel")).toContainText(
    "Arrival sequence",
  );
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("button", { name: "Play replay", exact: true }),
  ).toBeVisible();
});

test("switching across all three models updates cards, legend, and execution lens", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  const cases = [
    {
      card: /Optimistic.*0 us modeled/,
      legend: "Optimistic",
      rule: "Ignore queue",
      fills: "943",
    },
    {
      card: /Realistic.*100 us modeled/,
      legend: "Realistic",
      rule: "Arrival sequence",
      fills: "187",
    },
    {
      card: /Pessimistic.*500 us modeled/,
      legend: "Pessimistic",
      rule: "Initial queue volume",
      fills: "348",
    },
  ];
  for (const item of cases) {
    const card = page.getByRole("button", { name: item.card });
    await card.click();
    await expect(card).toHaveAttribute("aria-pressed", "true");
    const legendBtn = page
      .getByRole("group", { name: "Series legend" })
      .getByRole("button", { name: item.legend, exact: true });
    await expect(legendBtn).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".assumptions-panel")).toContainText(item.rule);
    await expect(page.locator(".assumptions-panel")).toContainText(item.fills);
  }
});

test("order book depth and trade tape update across replay frames", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  const depth = page.locator(".depth-panel");
  const tape = page.locator(".tape-panel");
  const endDepthText = await depth.locator("tbody").innerText();
  const endTapeText = await tape.innerText();
  await expect(depth).toContainText("Spread");
  await expect(depth).toContainText("Mid");
  await expect(tape.locator("tbody tr")).toHaveCount(8);
  await page.keyboard.press("Home");
  await expect(page).toHaveURL(/event=40/);
  const startDepthText = await depth.locator("tbody").innerText();
  const startTapeText = await tape.innerText();
  expect(startDepthText).not.toEqual(endDepthText);
  expect(startTapeText).not.toEqual(endTapeText);
  await page.getByRole("button", { name: "Jump to end" }).click();
  await expect(page).toHaveURL(/event=8000/);
  await expect
    .poll(() => depth.locator("tbody").innerText())
    .toBe(endDepthText);
});

test("deep-link URL preserves model, event, speed, and view across reload", async ({
  page,
}) => {
  await page.goto("/?model=optimistic&event=160&view=replay&speed=2");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  await expect(page).toHaveURL(/model=optimistic/);
  await expect(page).toHaveURL(/event=160/);
  await expect(page).toHaveURL(/speed=2/);
  await expect(page.locator("select")).toHaveValue("2");
  await expect(
    page.getByRole("button", { name: /Optimistic.*0 us modeled/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  await expect(page).toHaveURL(/event=160/);
  await expect(page.locator("select")).toHaveValue("2");
  await page.getByRole("button", { name: "Methodology" }).click();
  await expect(page).toHaveURL(/view=methodology/);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Replay methodology" }),
  ).toBeVisible();
});

test("import validation rejects syntax, accounting, and summary errors with recovery", async ({
  page,
}) => {
  const sample = JSON.parse(
    await readFile("dashboard/public/demo.json", "utf8"),
  );
  const badAccounting = structuredClone(sample);
  badAccounting.models[0].pnl += 5;
  const badSummary = structuredClone(sample);
  badSummary.models[1].fills += 1;
  const payloads = [
    { name: "syntax.json", body: "{not valid json", match: /JSON|Unexpected/i },
    {
      name: "accounting.json",
      body: JSON.stringify(badAccounting),
      match: /Invalid model results/,
    },
    {
      name: "summary.json",
      body: JSON.stringify(badSummary),
      match: /Invalid replay summary/,
    },
  ];
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  for (const item of payloads) {
    await page.getByLabel("Import comparison report").setInputFiles({
      name: item.name,
      mimeType: "application/json",
      buffer: Buffer.from(item.body),
    });
    await expect(page.getByRole("alert")).toContainText(item.match);
    await page.getByRole("button", { name: "Reload sample" }).click();
    await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  }
});

test("375px mobile viewport passes axe WCAG AA for every market pane without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  for (const pane of ["P&L chart", "Order book", "Trade tape"]) {
    await page.getByRole("button", { name: pane, exact: true }).click();
    await expect(
      page.getByRole("button", { name: pane, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  }
});

test("desktop 1280px and 1440px layouts fit cleanly and methodology passes axe AA", async ({
  page,
}) => {
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByRole("button", { name: "Methodology" }).click();
  await expect(
    page.getByRole("heading", { name: "Replay methodology" }),
  ).toBeVisible();
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});

test("terminal layout shows chart, depth ladder, and transport together and honors reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  const desktop = await page.evaluate(() => {
    const transport = document
      .querySelector(".transport")
      ?.getBoundingClientRect();
    const chart = document
      .querySelector(".performance-panel")
      ?.getBoundingClientRect();
    const depth = document
      .querySelector(".depth-panel")
      ?.getBoundingClientRect();
    return { transport, chart, depth };
  });
  expect(desktop.transport!.bottom).toBeLessThan(900);
  expect(desktop.chart!.top).toBeLessThan(650);
  expect(desktop.depth!.top).toBeLessThan(650);
  expect(Math.abs(desktop.chart!.top - desktop.depth!.top)).toBeLessThan(4);
  expect(Math.abs(desktop.chart!.bottom - desktop.depth!.bottom)).toBeLessThan(
    4,
  );
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to replay" }),
  ).toBeFocused();
  await page.setViewportSize({ width: 375, height: 812 });
  const mobileTransport = await page.evaluate(() =>
    document.querySelector(".transport")?.getBoundingClientRect(),
  );
  expect(mobileTransport!.bottom).toBeLessThan(812);
});

test("one fixed palette ignores system color scheme and theme parameters", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/?theme=light");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.dataset.theme),
  ).toBeUndefined();
  await expect(page).not.toHaveURL(/theme=/);
  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe("rgb(21, 25, 29)");
  await expect(page.getByRole("button", { name: /theme/i })).toHaveCount(0);
});

test("narrow screens switch between chart, book and tape while keeping the frame", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?event=160");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  await expect(page.locator(".performance-panel")).toBeVisible();
  await expect(page.locator(".depth-panel")).toBeHidden();
  await page.getByRole("button", { name: "Order book", exact: true }).click();
  await expect(page.locator(".depth-panel")).toBeVisible();
  await expect(page.locator(".performance-panel")).toBeHidden();
  await page.getByRole("button", { name: "Trade tape", exact: true }).click();
  await expect(page.locator(".tape-panel")).toBeVisible();
  await expect(page).toHaveURL(/event=160/);
});

test("labelled controls include their visible words in the accessible name", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
  const mismatches = await page.evaluate(() =>
    [...document.querySelectorAll("button[aria-label], a[aria-label]")]
      .map((element) => ({
        name: (element.getAttribute("aria-label") ?? "").toLowerCase(),
        text: (element as HTMLElement).innerText
          .replace(/[^A-Za-z ]/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase(),
      }))
      .filter(({ name, text }) => text && !name.includes(text)),
  );
  expect(mismatches).toEqual([]);
});
