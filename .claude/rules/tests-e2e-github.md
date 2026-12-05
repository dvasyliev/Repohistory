---
paths:
  - "tests/**"
  - "playwright.config.ts"
  - "lib/octokit/**"
  - ".github/workflows/ci.yml"
---

# End-to-end tests and GitHub

End-to-end tests never touch the real GitHub and need no secret, so they run on GitHub CI. Playwright starts a fake GitHub (`tests/fake-github/`, port 3499) and the dev server, which reaches it through `APP_GITHUB_API_URL` (read in `lib/octokit/app.ts`; the real API without it). The site gets a made-up `APP_ID` and a throwaway private key generated on every run (`playwright.config.ts`); the fake mints installation tokens itself and does not check signatures. It answers reads from the JSON files in `tests/fake-github/recordings/` and makes up the traffic endpoints (views, clones, popular paths, referrers), which are private data and never recorded. It only reads: a write or a request with no recording gets a 501 and fails the run in `tests/global-teardown.ts`.

After adding an end-to-end test or changing a GitHub request, run `npm run e2e:record` yourself (reads from the real GitHub only what has no recording, as the owner's GitHub App with the keys of the local env file; the fake loads them the way the app does, never read or print them) and commit the new recordings with the change. `npm run e2e:record:all` replaces every recording. If a test fails there because the real data moved, fix the test so it finds what it needs by what it is, record again until green, and commit.

Recordings are committed, so nothing private may be in them. `tests/fake-github/recordings.mts` cleans every answer before it is written: it drops token, secret and email keys, keeps only public repositories in lists, refuses an answer about a private repository, stores no auth header, and stops on anything that looks like a token, a key or an address. Never edit a recording by hand with such data, and never widen what is kept without keeping those checks.

CI runs the whole suite with a local D1 (`wrangler d1 migrations apply --local` before the tests) and the fake GitHub; no repository secret is passed to the tests. Never put the production App key or any production key in GitHub for the tests.
