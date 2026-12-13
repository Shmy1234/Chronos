import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";

const url = process.env.LIGHTHOUSE_URL || "http://127.0.0.1:3000/";

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--remote-debugging-port=9222", "--no-sandbox"],
  });
  try {
    const result = await lighthouse(url, {
      port: 9222,
      output: "json",
      onlyCategories: ["performance", "accessibility"],
      formFactor: "desktop",
      screenEmulation: {
        mobile: false,
        width: 1280,
        height: 800,
        deviceScaleFactor: 1,
        disabled: false,
      },
      throttlingMethod: "provided",
    });
    const perf = Math.round((result?.lhr?.categories?.performance?.score ?? 0) * 100);
    const a11y = Math.round((result?.lhr?.categories?.accessibility?.score ?? 0) * 100);
    console.log(`LIGHTHOUSE performance=${perf} accessibility=${a11y}`);
    if (perf < 90 || a11y < 90) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
