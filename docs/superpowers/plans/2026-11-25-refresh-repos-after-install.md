# Refresh Repos After Install Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A repo added through the GitHub App ("Add Repos") shows on the home page right away, not after the daily cache reset at 01:00 UTC.

**Architecture:** GitHub sends the user to the App's Setup URL after an install or a repo change. A route at `/github/setup` deletes today's cached repo list and installation list, then redirects to `/`. `dailyCache` gets a `forget(...args)` method that deletes today's entry.

**Tech Stack:** Next.js route handler, Cloudflare Cache API (`caches.default`), Vitest, Playwright.

**Spec:** none (small change agreed in chat on 2026-11-25).

---

### Task 1: `forget` on `dailyCache`

**Files:** `lib/daily-cache.ts`, `lib/daily-cache.spec.ts`

- [ ] Test: after `cached.forget("a")`, the next `cached("a")` calls `fn` again; `forget` does nothing without an edge cache.
- [ ] Implement: build the key in one helper, `forget` calls `cache.delete(key)`.

### Task 2: Setup URL route

**Files:** `app/github/setup/route.ts`, `lib/octokit/get-repos.ts`, `lib/octokit/installation.ts`

- [ ] `GET` forgets `github-repos` and `github-installations`, redirects to `/`. The route stays behind sign-in.

### Task 3: End-to-end test

**Files:** `tests/dashboard/github-setup.spec.ts`

Scenario: signed-in user comes back from GitHub.
- expect: `/github/setup?installation_id=1&setup_action=update` lands on `/` with the repo grid.

### Setup outside the code

GitHub App settings → General → "Setup URL (optional)": `https://<site>/github/setup`, and tick "Redirect on update".
