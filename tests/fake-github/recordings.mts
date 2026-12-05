import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

// GitHub answers recorded from the real API, one JSON file per request. The
// files are committed, so nothing private may reach them: scrub() cleans every
// answer before it is written, and save() refuses one it cannot make clean.

export type Recorded = {
  status: number;
  headers: Record<string, string>;
  body: unknown;
};

export const REAL = "https://api.github.com";

// "GET /repos/o/r/forks?page=1&per_page=100": the params are sorted.
export function recordingKey(method: string, url: URL) {
  const params = [...url.searchParams]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  return `${method} ${url.pathname}${params ? `?${params}` : ""}`;
}

const fileOf = (dir: string, key: string) =>
  path.join(
    dir,
    `${key
      .replace(/[^A-Za-z0-9]+/g, "_")
      .slice(0, 80)
      .replace(
        /^_|_$/g,
        "",
      )}-${createHash("sha1").update(key).digest("hex").slice(0, 8)}.json`,
  );

export function loadRecording(dir: string, key: string): Recorded | null {
  try {
    return JSON.parse(readFileSync(fileOf(dir, key), "utf8")) as Recorded;
  } catch {
    return null;
  }
}

// Keys that hold a secret or a person's address, whatever their value.
const DROPPED_KEYS = new Set([
  "temp_clone_token",
  "token",
  "client_secret",
  "webhook_secret",
  "pem",
  "email",
]);
// What a token, a key or an address looks like.
const SECRET_PATTERNS = [
  /gh[pousr]_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\./,
  /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/,
];

function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (!DROPPED_KEYS.has(k)) out[k] = clean(v);
  }
  return out;
}

type RepoList = {
  repositories?: { private?: boolean }[];
  total_count?: number;
};

// A private repository's name and numbers are private data: lists keep only
// public ones, and an answer about a single private repository is refused.
export function scrub(body: unknown): unknown {
  const list = body as RepoList | null;
  if (Array.isArray(list?.repositories)) {
    const repositories = list.repositories.filter((r) => r.private !== true);
    return clean({ ...list, repositories, total_count: repositories.length });
  }
  const repo = body as { private?: boolean; full_name?: string } | null;
  if (repo?.private === true && repo.full_name)
    throw new Error(
      `${repo.full_name} is private; tests need a public repository`,
    );
  return clean(body);
}

export function saveRecording(dir: string, key: string, rec: Recorded) {
  const text = JSON.stringify({ ...rec, body: scrub(rec.body) }, null, 2);
  // A repository's ssh clone address is public and looks like an address.
  const checked = text.split("git@github.com").join("");
  const leak = SECRET_PATTERNS.find((p) => p.test(checked));
  if (leak) throw new Error(`${key}: the answer holds ${leak}; not recorded`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(fileOf(dir, key), `${text}\n`);
}
