# Enterprise Test Report

Date: 2026-08-21

## Executive Result

Status: Conditional pass. The source-level and critical hardware-path gates passed, but production release is not approved until the full dependency-based toolchain and database integration tests run in a Node.js 22+ CI environment.

## Executed Gates

| Gate | Result | Evidence |
| --- | --- | --- |
| Structural audit | Pass with warnings | 142 source files, 5 migrations, 24 unit-test files, 4 E2E files audited |
| JavaScript syntax | Pass | 106 files |
| Vue script syntax | Pass | 30 SFC files |
| PowerShell serial reader syntax | Pass | `backend/scripts/serial-reader.ps1` |
| Critical lifecycle and serial tests | Pass | 9/9 |
| Dashboard and sensor domain smoke | Pass | Soil chart, advice, and alarm rules |
| Dependency lock audit | Pass | 0 known production vulnerabilities in root and backend lock files (offline audit) |
| ESLint | Blocked | Dependencies could not be downloaded in the restricted test environment |
| Vue/TypeScript type check | Blocked | Dependencies could not be downloaded in the restricted test environment |
| Vitest suite | Blocked | Dependencies could not be downloaded in the restricted test environment |
| Production build | Blocked | Vite was unavailable because dependency installation was denied |
| Backend full suite | Blocked | Express/MySQL/Redis packages were unavailable |
| Playwright E2E | Blocked | Build and browser dependencies were unavailable |
| MySQL/Redis integration | Not run | No test database or Redis instance was supplied |
| Hardware-in-loop serial test | Not run | No physical COM device was attached |

The repository contains 41 backend cases, 37 frontend unit cases, and 5 E2E cases for execution in the complete CI environment.

## Corrected Defects

1. Removed duplicate backend application initialization. Schema setup and migrations now run once per startup through a testable initializer.
2. Extracted serial crown/root accumulation into a pure state machine with dedicated tests.
3. Prevented stale required canopy metrics from being reused across frames.
4. Added a freshness limit for optional root metrics to avoid displaying disconnected sensor values indefinitely.
5. Centralized Home and DataScreen polling and made it respond consistently to demo-mode changes.
6. Deduplicated overlapping dashboard summary requests by sharing the active promise.
7. Removed unused browser-side password cryptography and its fixed legacy AES key.
8. Added Node.js engine enforcement, a repeatable structural gate, and a release smoke-test command.

## Residual Risks

- `src/views/Home.vue` and `src/views/Device.vue` remain large page components above 1200 lines. This is medium maintainability risk and should be reduced incrementally by business area.
- Authentication tokens are stored in browser local storage. A future security iteration should evaluate HttpOnly secure cookies and CSRF protection.
- There is no committed CI pipeline definition. The quality commands exist, but enforcement currently depends on operators running them.
- Serial behavior still requires a real-device soak test covering disconnects, malformed frames, packet bursts, and long-running operation.
- Database migration rollback and backup restoration require rehearsal against a production-like MySQL copy.

## Release Gate

Run the following on Node.js 22+ with MySQL, Redis, and the required browser installed:

```bash
npm ci
npm --prefix backend ci
npm run test:smoke
npm run check:all
```

Production release requires all four commands to pass, followed by a minimum 24-hour serial hardware soak test with no duplicate, stale, or lost monitoring records.
