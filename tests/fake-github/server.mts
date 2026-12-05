import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import {
  loadRecording,
  REAL,
  recordingKey,
  saveRecording,
  type Recorded,
} from "./recordings.mts";
import { traffic } from "./traffic.mts";

// The fake GitHub the end-to-end tests run against (see playwright.config.ts).
// It answers reads from recordings, mints fake installation tokens itself and
// makes up traffic. With GITHUB_E2E_RECORD=1 a read with no recording goes to
// the real GitHub, as the developer's own GitHub App, and is saved (scrubbed).
// Nothing is ever written to the real GitHub.

const DIR = fileURLToPath(new URL("./recordings", import.meta.url));
const record = process.env.GITHUB_E2E_RECORD === "1";
const FAKE_TOKEN = "fake-installation-token-";
const TOKEN_PATH = /^\/app\/installations\/(\d+)\/access_tokens$/;

const calls: string[] = [];
const missing: string[] = [];

type RealApp = {
  octokit: {
    request: (
      route: string,
      params?: object,
    ) => Promise<{ data: { token: string } }>;
    auth: (options: { type: "app" }) => Promise<{ token: string }>;
  };
};
let realApp: Promise<RealApp> | undefined;
const installationTokens = new Map<string, Promise<string>>();

// The developer's App credentials, loaded the way the app loads them.
async function app() {
  realApp ??= (async () => {
    const { default: nextEnv } = await import("@next/env");
    nextEnv.loadEnvConfig(process.cwd());
    const { App } = await import("octokit");
    const { APP_ID, APP_PRIVATE_KEY } = process.env;
    if (!APP_ID || !APP_PRIVATE_KEY)
      throw new Error("APP_ID and APP_PRIVATE_KEY are missing");
    return new App({
      appId: APP_ID,
      privateKey: APP_PRIVATE_KEY.replace(/\\n/g, "\n"),
    }) as unknown as RealApp;
  })();
  return realApp;
}

// The fake token stands for an installation; the real one is minted on demand.
async function realAuth(auth: string) {
  const fake = new RegExp(`${FAKE_TOKEN}(\\d+)`).exec(auth)?.[1];
  const github = await app();
  if (!fake)
    return `Bearer ${(await github.octokit.auth({ type: "app" })).token}`;
  let token = installationTokens.get(fake);
  if (!token) {
    token = github.octokit
      .request("POST /app/installations/{installation_id}/access_tokens", {
        installation_id: Number(fake),
      })
      .then((res) => res.data.token);
    installationTokens.set(fake, token);
  }
  return `token ${await token}`;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchReal(url: URL, auth: string): Promise<Recorded | null> {
  // GitHub answers 202 while it works out a statistic; ask again.
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const res = await fetch(REAL + url.pathname + url.search, {
      headers: {
        Authorization: await realAuth(auth),
        Accept: "application/vnd.github+json",
        "User-Agent": "repohistory-e2e-recorder",
      },
    });
    if (res.status === 202) {
      await sleep(2_000);
      continue;
    }
    // A rate limit or a GitHub failure is not the answer to keep.
    if (res.status === 429 || res.status >= 500) return null;
    const headers: Record<string, string> = {};
    const link = res.headers.get("link");
    if (link) headers.link = link;
    return { status: res.status, headers, body: (await res.json()) as unknown };
  }
  return null;
}

async function answer(method: string, url: URL, auth: string) {
  const key = recordingKey(method, url);
  calls.push(key);
  const token = TOKEN_PATH.exec(url.pathname);
  if (method === "POST" && token)
    return {
      status: 201,
      headers: {},
      body: {
        token: `${FAKE_TOKEN}${token[1]}`,
        expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        permissions: {},
        repository_selection: "all",
      },
    };
  if (method !== "GET") {
    missing.push(key);
    return {
      status: 501,
      headers: {},
      body: { message: "The fake GitHub only reads" },
    };
  }
  const made = traffic(url.pathname);
  if (made !== undefined) return { status: 200, headers: {}, body: made };
  let rec = loadRecording(DIR, key);
  if (!rec && record) {
    rec = await fetchReal(url, auth);
    if (rec) saveRecording(DIR, key, rec);
  }
  if (!rec) {
    missing.push(key);
    return {
      status: 501,
      headers: {},
      body: { message: `No recording for ${key}` },
    };
  }
  return rec;
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://fake");
  const origin = `http://${req.headers.host}`;
  const send = (
    status: number,
    headers: Record<string, string>,
    body: unknown,
  ) => {
    // Links in an answer lead back to this fake, not to the real GitHub.
    const text = JSON.stringify(body).split(REAL).join(origin);
    if (headers.link)
      headers = { ...headers, link: headers.link.split(REAL).join(origin) };
    res.writeHead(status, { "Content-Type": "application/json", ...headers });
    res.end(text);
  };
  if (url.pathname === "/__calls") return send(200, {}, calls);
  if (url.pathname === "/__missing") return send(200, {}, missing);
  req.resume();
  req.on("end", () => {
    answer(req.method ?? "GET", url, req.headers.authorization ?? "")
      .then(({ status, headers, body }) => send(status, headers, body))
      .catch((error: unknown) => {
        console.error(error);
        send(500, {}, { message: String(error) });
      });
  });
});
// Longer than the dev server keeps a connection: closing one it is about to
// reuse fails its request.
server.keepAliveTimeout = 120_000;
server.listen(Number(process.env.GITHUB_E2E_FAKE_PORT ?? 3499));
