import { defineConfig, devices } from "@playwright/test";
const ci = Boolean(process.env.CI);
const baseURL = process.env.BASE_URL || "http://127.0.0.1:5173";
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.js",
  timeout: ci ? 90000 : 45000,
  webServer:
    ci && !process.env.BASE_URL
      ? {
          command: "npm run preview -- --port 5173 --strictPort",
          url: baseURL,
          timeout: 60_000,
        }
      : undefined,
  expect: { timeout: 10000 },
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    channel: ci ? undefined : "msedge",
    headless: true,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    {
      name: "mobile",
      use: {
        ...devices["iPhone 13"],
        defaultBrowserType: "chromium",
        channel: ci ? undefined : "msedge",
      },
    },
  ],
});
