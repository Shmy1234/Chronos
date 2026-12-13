import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.join(process.cwd(), "docs", "screenshots");

async function expectNoSeriousAxeViolations(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical"
  );
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
}

test.describe("Chronos site end-to-end", () => {
  test("home page renders, passes axe, and captures desktop and phone theme screenshots", async ({
    page,
  }) => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.getByText(/from \+660 to -3,775/)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try the demo" })).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.evaluate(() => {
      localStorage.setItem("chronos-theme", "dark");
      document.documentElement.classList.add("dark");
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "home-desktop-dark.png"), fullPage: true });

    await page.evaluate(() => {
      localStorage.setItem("chronos-theme", "light");
      document.documentElement.classList.remove("dark");
    });
    await page.waitForTimeout(250);
    await expectNoSeriousAxeViolations(page);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "home-desktop-light.png"), fullPage: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "home-phone-light.png"), fullPage: true });

    await page.evaluate(() => {
      localStorage.setItem("chronos-theme", "dark");
      document.documentElement.classList.add("dark");
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "home-phone-dark.png"), fullPage: true });
  });

  test("public pages download, ai, privacy, terms pass axe", async ({ page }) => {
    for (const route of ["/download", "/ai", "/privacy", "/terms", "/sign-in", "/sign-up"]) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoSeriousAxeViolations(page);
    }
  });

  test("guest demo flow covers dashboard, library, feature pages, and ask copilot", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.getByRole("button", { name: "Try the demo" }).click();
    await page.waitForURL("**/app");
    await expect(page.getByRole("heading", { name: "Workspace overview" })).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.goto("/app/library");
    await expect(page.getByRole("heading", { name: "Replay library" })).toBeVisible();
    await expect(page.getByText("Getting started")).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.goto("/app/replays");
    await expect(page.getByRole("heading", { name: "Replays" })).toBeVisible();
    await page.getByRole("link", { name: "Seed 7 wide divergence" }).first().click();
    await page.waitForURL("**/app/replays/seed-7-2000");
    await expect(page.getByText("Order book ladder")).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.goto("/app/series");
    await expect(page.getByRole("heading", { name: "Series explorer" })).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.goto("/app/forecasts");
    await expect(page.getByRole("heading", { name: "Forecast results" })).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.goto("/app/download");
    await expect(page.getByRole("heading", { name: "Desktop app and device sync" })).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.goto("/app/ask");
    await expect(page.getByRole("heading", { name: "Ask Chronos" })).toBeVisible();
    await page.getByPlaceholder("Ask what happened at time T or event N...").fill("What happened at the first divergence?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(page.getByText("simulated")).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.goto("/app/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expectNoSeriousAxeViolations(page);
  });

  test("sign-up creates a personal workspace with Getting started folder and supports library mutations", async ({
    page,
  }) => {
    const email = `trader-${Date.now()}@example.com`;
    await page.goto("/sign-up");
    await page.getByLabel("Name").fill("Ada Lovelace");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("ChronosPass123!");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL("**/app");

    await page.goto("/app/library");
    await expect(page.getByText("Getting started")).toBeVisible();
    await page.getByRole("button", { name: "New folder" }).click();
    await page.getByLabel("New folder name").fill("Latency tests");
    await page.getByRole("button", { name: "Create folder" }).click();
    await expect(page.getByText("Latency tests")).toBeVisible();
  });
});
