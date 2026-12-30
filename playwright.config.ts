import { defineConfig, devices } from "@playwright/test";

const ci = process.env.CI === "true";

export default defineConfig({
  testDir: "./tests/smoke",
  fullyParallel: true,
  forbidOnly: ci,
  workers: ci ? 2 : undefined,
  reporter: ci ? "github" : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:4178",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command:
        "PORT=18089 NODE_ENV=production pnpm --filter @workspace/api-server run start",
      url: "http://127.0.0.1:18089/api/healthz",
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command:
        "PORT=4178 BASE_PATH=/ pnpm --filter @workspace/portfolio run serve -- --host 127.0.0.1 --port 4178 --strictPort",
      url: "http://127.0.0.1:4178/",
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
