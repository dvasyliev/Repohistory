import { generateKeyPairSync } from "node:crypto";
import { readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// The dev server port: PORT if set, else the `port` in .claude/harness.json.
const { port } = JSON.parse(readFileSync(".claude/harness.json", "utf8")) as {
  port: number;
};
const devPort = process.env.PORT ?? String(port);
const baseURL = `http://localhost:${devPort}`;

// The `dev` script fixes the harness port; on another PORT, run it with that port instead.
const { scripts } = JSON.parse(readFileSync("package.json", "utf8")) as {
  scripts: { dev: string };
};
const command =
  devPort === String(port)
    ? "npm run dev"
    : `npx ${scripts.dev.replace(/(--port|-p)[ =]\d+/, `$1 ${devPort}`)}`;

// The tests run against a fake GitHub (tests/fake-github), never the real one.
// The site gets made-up App credentials: it signs a token request with a
// throwaway key, and the fake does not check the signature.
const FAKE_GITHUB = "http://localhost:3499";
const appKey = generateKeyPairSync("rsa", { modulusLength: 2048 })
  .privateKey.export({ type: "pkcs8", format: "pem" })
  .toString()
  .replace(/\n/g, "\\n");

export default defineConfig({
  // next dev compiles each page on its first visit, which can take over 5 s.
  expect: { timeout: 15_000 },
  testDir: "tests",
  fullyParallel: true,
  // Two specs opening the repo page at once hang the dev server on its first compile of that route.
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  // The tests never retry, so a trace is kept for every failure instead.
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Fails the run when the fake GitHub had no recording for a request.
  globalTeardown: "./tests/global-teardown.ts",
  webServer: [
    {
      command: "node tests/fake-github/server.mts",
      url: `${FAKE_GITHUB}/__calls`,
      reuseExistingServer: false,
      env: { GITHUB_E2E_FAKE_PORT: "3499" },
    },
    // Always starts its own server: a running one would hold the real
    // SITE_TOKEN, APP_ID and APP_PRIVATE_KEY of the local env file.
    {
      command,
      url: baseURL,
      reuseExistingServer: false,
      env: {
        ...(process.env as Record<string, string>),
        SITE_TOKEN: "e2e-token",
        APP_ID: "1",
        APP_PRIVATE_KEY: appKey,
        APP_GITHUB_API_URL: FAKE_GITHUB,
      },
    },
  ],
});
