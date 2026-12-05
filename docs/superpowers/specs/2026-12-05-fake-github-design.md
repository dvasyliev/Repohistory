# Fake GitHub for the end-to-end tests

## Goal

All end-to-end tests run on GitHub CI with no secret at all (`e2eOn: "ci"`). Today four specs (`home-sort`, `owner-stats`, `repo-stats`, `repo-stars`) call the real GitHub through the App with local keys. The tests should call a fake GitHub with recorded answers instead, like the fake TMDB in MovieGuide.

## Design

- A small HTTP server, `tests/fake-github/server.mts`, on port 3499. Playwright starts it as a `webServer` before the site and stops it after the run.
- In tests the site takes GitHub's base URL from `APP_GITHUB_API_URL` (`lib/octokit/app.ts`; without it the real GitHub is used). The test site gets a made-up `APP_ID` and a throwaway private key that `playwright.config.ts` generates on every run. The fake does not check the signature.
- The fake does the installation token exchange itself: `POST /app/installations/:id/access_tokens` returns `fake-installation-token-<id>`.
- The fake serves reads (`GET`) from the recordings in `tests/fake-github/recordings/`: one JSON file per request, keyed by method, path and sorted query parameters. The `Link` header and the URLs in the body are rewritten to the fake's address. A request with no recording returns 501 and is listed at `/__missing`; `tests/global-teardown.ts` fails the run on it.
- Traffic (views, clones, popular paths, referrers) has no recordings: it is private to the repository owner, so the fake makes it up (`traffic.mts`).
- Recording: `npm run e2e:record` runs the tests with `GITHUB_E2E_RECORD=1`. For a missing recording the fake proxies the real GitHub as the developer's App (keys from the local env file through `@next/env`, as the project's code loads them), saves the answer and returns it. Only `GET` is recorded; 202, 429 and 5xx answers are not saved.

## What stays out of the recordings

Each answer is cleaned before it is saved (`recordings.mts`):

- the keys `token`, `temp_clone_token`, `client_secret`, `webhook_secret`, `pem` and `email` are removed;
- repository lists keep only public repositories; an answer about a single private repository is refused;
- only the `link` header is saved; authentication and tokens are never saved;
- the final text is checked for GitHub token, JWT, private key and email patterns; a match stops the recording.

## CI

The `ci` module adds `.github/workflows/ci.yml`. The tests on CI need no secrets: D1 is local (migrations with `wrangler d1 migrations apply --local`) and GitHub is the fake. Repository secrets are not passed to the tests. No production keys are needed in GitHub for the tests.

## Out of scope

Recording never writes to the real GitHub. The cron script `lib/cron.ts` is not covered by the tests.
