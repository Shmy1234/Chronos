import { test, expect } from "@playwright/test";

test("the first sampled difference exposes fills even when P&L agrees", async ({
  page,
}) => {
  await page.goto("/");
  const jump = page.getByRole("button", { name: "First sampled difference" });
  await jump.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/event=40/);
  await expect(jump).toBeFocused();
  await expect(page.getByText("Event 40 · 1.504 ms simulated")).toBeVisible();
  const results = page.getByRole("region", {
    name: "Simulated execution model results",
  });
  await expect(
    results.getByRole("button", { name: /Optimistic.*1 fill.*-2 lots/ }),
  ).toBeVisible();
  await expect(
    results.getByRole("button", { name: /Realistic.*0 fills.*0 lots/ }),
  ).toBeVisible();
  await expect(
    results.getByRole("button", { name: /Pessimistic.*0 fills.*0 lots/ }),
  ).toBeVisible();
  await expect(page.getByText("3 / 3 market hashes agree")).toBeVisible();
});

test("reduced motion keeps the replay static with manual controls", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?event=40");
  const play = page.getByRole("button", { name: "Play replay" });
  await expect(play).toBeDisabled();
  await page.keyboard.press("Space");
  await expect(page).toHaveURL(/event=40/);
  await page.getByRole("button", { name: "Next frame" }).click();
  await expect(page).toHaveURL(/event=80/);
  await page.getByRole("button", { name: "First sampled difference" }).click();
  await expect(page).toHaveURL(/event=40/);
});
