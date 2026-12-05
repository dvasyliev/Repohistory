<!-- Written by the codebase-harness plugin from .claude/harness.json. Change it with /codebase-harness:setup; it is rewritten on update. -->

# Harness

Harness modules: core, tsc, prettier, feature-workflow, context-size, eslint, knip, dupes, tailwind, vitest, playwright, commitlint, pre-commit, sync-deps, ci, react-practices, context7, libraries, page-speed. Specs and plans are written in English.

## Commands

```bash
npm run dev             # http://localhost:3474
npm run check           # all checks at once, as the Stop hook runs them
npm run typecheck       # TypeScript, after regenerating Next.js route types (a dev server's old route checks removed first); never `tsc --noEmit`
npm run format          # Prettier, whole repo
npm run format:check    # Prettier check only
npm run format:file     # Prettier on one file (used by the edit hook)
npm run lint            # ESLint, no warnings allowed
npm run lint:file       # ESLint on one file (used by the edit hook)
npm run knip            # unused files, exports and dependencies
npm run dupes           # duplicated code (jscpd)
npm run test            # all unit tests (Vitest); `npx vitest run <file>` for one
npm run test:changed    # only the unit tests the uncommitted changes affect; the Stop hook runs it
npm run verify          # all end-to-end tests; `npx playwright test <file>` for one
npm run prepare         # turns on the git hooks in .githooks/ (the install runs it)
```
