import { expect, test } from "@playwright/test";

test("dashboard hydrates with a saved light theme on a dark device", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => localStorage.setItem("chronos-theme", "light"));
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" && /hydrat|#418/i.test(message.text())) errors.push(message.text());
  });
  expect((await page.request.post("/api/auth/guest")).ok()).toBeTruthy();
  await page.goto("/app");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(errors).toEqual([]);
});
