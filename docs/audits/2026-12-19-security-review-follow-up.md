---
title: Security review follow-up
audit_date: 2026-12-19
audited_branch: DC
audited_revision: a69b6bd
status: current-snapshot
tracking_issues:
  - 39
---

> This follow-up reviews the current security-relevant behavior at `a69b6bd`. The earlier report remains a historical snapshot of its original revision.

# Security Review Follow-up

Scope: authentication, rate limiting, cookies, Cupid's Arrows, blocks, and demo seeds. This is a source review, not a penetration test.

## Open findings

| # | Severity | File | Finding | Confidence |
|---|---|---|---|---|
| 1 | MEDIUM | [server/src/services/cupid.ts](../../server/src/services/cupid.ts#L158) | Blocking a user does not cancel pending Cupid's Arrows. `respondToArrow` does not check for a block before accepting an arrow, so acceptance can create a match after a block. Sending another arrow after a previous one was declined is also allowed. | 9/10 |
| 2 | MEDIUM | [server/src/middleware/authRateLimit.ts](../../server/src/middleware/authRateLimit.ts#L12) | IP-based limits use `req.ip`, but Express does not configure trusted proxies. Behind a reverse proxy, requests may share the proxy IP and exhaust each other's login or registration limits. Configure trust only for known proxies; do not trust arbitrary forwarded headers. | 8/10 |
| 3 | MEDIUM | [server/seeds/001_demo.ts](../../server/seeds/001_demo.ts#L51) | Demo credentials are public in source, and demo users are not marked with an `is_demo` flag. Running these seeds in a public production database gives anyone access to shared accounts. Keep demo seeds out of production or isolate and protect those accounts. | 9/10 |
| 4 | LOW | [server/src/auth/cookies.ts](../../server/src/auth/cookies.ts#L11) | The cookie uses `SameSite=Lax`. A browser may omit it from cross-site API fetches when the frontend and API are on different sites, preventing authentication in that deployment. Prefer same-site hosting or explicitly configure and test cross-site cookies and CSRF protections. | 9/10 |
| 5 | LOW | [server/src/services/authRateLimit.ts](../../server/src/services/authRateLimit.ts#L105) | Five failed logins temporarily lock an email for 15 minutes. This slows password guessing but can be abused to repeatedly deny access to a targeted account. Consider this availability trade-off when implementing account recovery and abuse monitoring. | 8/10 |

## Improvements verified in the current source

- Login performs a dummy Argon2 verification for unknown emails, reducing the major password-verification timing difference. It does not guarantee perfectly constant response times across all database and runtime paths: [server/src/services/auth.ts](../../server/src/services/auth.ts#L19).
- Login and registration have persistent IP-based limits, and failed password attempts are temporarily locked by email: [server/src/middleware/authRateLimit.ts](../../server/src/middleware/authRateLimit.ts#L6), [server/src/services/authRateLimit.ts](../../server/src/services/authRateLimit.ts#L105).
- Discovery applies filters before keyset pagination and returns age rather than the exact date of birth: [server/src/services/discover.ts](../../server/src/services/discover.ts#L66).
- Mutual likes and arrow acceptance serialize match creation with a pair-level advisory lock: [server/src/services/cupid.ts](../../server/src/services/cupid.ts#L181).

## Validation notes

The findings were checked against the source at the recorded revision. This follow-up did not run integration tests or exercise the deployed cookie, CORS, or reverse-proxy configuration.
