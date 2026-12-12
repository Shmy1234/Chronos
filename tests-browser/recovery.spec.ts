import { test, expect } from "@playwright/test";

test("a failed import keeps the current replay and hides raw file contents", async ({
  page,
}) => {
  await page.goto("/?event=80");
  await expect(page.getByRole("slider", { name: "Replay frame" })).toHaveValue(
    "1",
  );
  await page.getByLabel("Import comparison report").setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from("private-file-contents"),
  });
  await expect(page.getByRole("alert")).toContainText("Invalid JSON report");
  await expect(page.getByRole("alert")).not.toContainText(
    "private-file-contents",
  );
  await expect(page.getByRole("button", { name: "Export JSON" })).toBeEnabled();
  const dismiss = page.getByRole("button", { name: "Dismiss" });
  await expect(dismiss).toBeFocused();
  await dismiss.click();
  await expect(
    page.getByRole("button", { name: "Import report" }),
  ).toBeFocused();
  await expect(page.getByRole("slider", { name: "Replay frame" })).toHaveValue(
    "1",
  );
});

test("methodology can be opened before the sample loads", async ({ page }) => {
  await page.route("**/demo.json", (route) => route.fulfill({ status: 503 }));
  await page.goto("/");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Methodology" }).click();
  await expect(
    page.getByRole("heading", { name: "What the evidence means" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/view=methodology/);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "What the evidence means" }),
  ).toBeVisible();
});
