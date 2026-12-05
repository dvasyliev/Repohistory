# Plan: fake GitHub for the end-to-end tests

**Spec:** `docs/superpowers/specs/2026-12-05-fake-github-design.md`.

1. `lib/octokit/app.ts`: the base URL from `APP_GITHUB_API_URL`. Check: the tests pass on the fake.
2. `tests/fake-github/`: `recordings.mts` (key, read, clean, save), `traffic.mts` (made-up traffic), `server.mts` (the fake server, record mode). Check: `npm run typecheck`, `npm run lint`.
3. `playwright.config.ts`: a second `webServer`, made-up App credentials, `globalTeardown`. `package.json`: `e2e:record`, `e2e:record:all`. `tsconfig.json`: `allowImportingTsExtensions`.
4. Record the answers: `npm run e2e:record`. Check: the recordings hold no tokens, keys or private repositories.
5. The rule `.claude/rules/tests-e2e-github.md`.
6. Move to CI: `apply.mjs` with `e2eOn: "ci"` and the `ci` module; `ci.yml` uses a local D1 and no secrets. Check: `npm run verify` and `npm run check` are green.
