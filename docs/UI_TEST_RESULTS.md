# DeceptionGuard — UI Test Results

**Last Updated:** 2026-12-19  
**Note:** Only checks actually executed in this environment are marked `Pass`. Interactive Playwright/browser journeys requiring live user credentials are marked `Not Executed`.

---

## Executed UI & Build Checks

| Test ID | Page / Route | Scenario | Steps | Expected Result | Actual Result | Status | Notes |
|---|---|---|---|---|---|---|---|
| UI-001 | All 35 App Routes | Production compilation & static/dynamic route generation | Ran `npm.cmd run build` | All UI pages and API routes compile without TypeScript or prerender errors | Compiled and generated 35/35 routes | Pass | Includes `/`, `/portal`, `/login`, `/signup`, `/dashboard`, `/cases`, `/cases/[caseId]`, `/evaluate`, `/evidence`, `/policies`, `/exceptions`, `/simulations`, `/scenarios`, `/audit`, `/settings` |
| UI-002 | `/` & `/login` | Production server SSR & security headers | Started `npx.cmd next start --port 3099` and probed `/` and `/login` | HTTP 200 and `X-Frame-Options: DENY` | `HOME=200 LOGIN=200 XFO=DENY` | Pass | Verified in production server smoke check |
| UI-003 | `/cases` (Vercel) | Initial Vercel deployment check before DB grants | Opened `https://deceptionguard.vercel.app/cases` | Cases table loads | Returned `500` (`Failed to load cases.`) due to missing Postgres `GRANT` | Fail (Fixed) | Fixed via `supabase/migrations/0004_table_grants.sql` |
| UI-004 | `/scenarios` (Vercel) | Test Lab access with default `viewer` role | Opened `https://deceptionguard.vercel.app/scenarios` | Blocked for `viewer` role (`403`) | Returned `403 Forbidden` (`You do not have permission to perform this action.`) | Pass (RBAC) | Confirmed server-side RBAC blocks `viewer` from `/api/scenarios`; admin promotion SQL provided |

---

## Pending Interactive Browser / Playwright Journeys

| Test ID | Journey / Area | Status | Notes |
|---|---|---|---|
| UI-E2E-01 | Journey 1: Normal Reviewer Flow (Login → Evaluate → Evidence → Audit) | Not Executed | Requires Playwright + live authenticated session |
| UI-E2E-02 | Journey 2: Missing Evidence Flow (`REQUEST_INFO` → Add Evidence → Re-evaluate) | Not Executed | Requires Playwright + live authenticated session |
| UI-E2E-03 | Journey 3: Escalation Flow (`ESCALATE` → Supervisor Review) | Not Executed | Requires Playwright + live authenticated session |
| UI-E2E-04 | Journey 4: Simulation Flow (Hypothetical toggle & original case immutability) | Not Executed | Requires Playwright + live authenticated session |
| UI-E2E-05 | Journey 5: Unauthorized Access Flow (`viewer`/`reviewer` attempting admin actions) | Not Executed | API-level RBAC verified in `tests/unit/rbac.test.ts` (5/5 passed); full browser E2E pending |
| UI-A11Y-01 | Responsive Viewports (320px–1920px) & `axe-core` Keyboard Accessibility | Not Executed | Pending Playwright + `axe-core` run |
