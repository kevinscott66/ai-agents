# Security Policy

## Reporting a vulnerability

Please report security issues privately to **hello@dobropalm.tech** or via
Telegram [@dobropalm](https://t.me/dobropalm). Do not open a public issue for
an unpatched vulnerability.

Include a description, affected version or commit, and reproduction steps.
Expect an initial response within 72 hours.

## Scope

This repository contains application source only. It ships no credentials:
every secret is supplied at runtime through environment variables documented
in `agent/.env.example`. Host names, IP addresses and account identifiers in
source, tests and deployment scripts are placeholders, not live infrastructure.

## Hardening notes

- The systemd units in `deploy/` run the service as a non-root user with
  `ProtectSystem=strict` and an explicit `ReadWritePaths` allowlist.
- Tool execution is fail-closed: an unrecognised permission resolves to deny.
- Actions marked risky require an explicit human approval before dispatch.

## Mandatory security-review baseline

Every security audit of a project owned by or explicitly authorized for the operator must cover the following classes, as applicable. These are required invariants, not claims that current code already satisfies them.

1. Server-side authorization; login names, paths and labels never confer admin rights.
2. Object-level authorization on every read/mutation, including IDs in URLs and API calls; tenant isolation.
3. No privileged API keys or secrets in client bundles, source history, logs or build artifacts.
4. Server-derived authoritative price, currency and discounts.
5. Positive integer order quantities within defined bounds; no overflow or negative-total bypasses.
6. Authentic payment confirmations, correct order/amount/currency, replay protection and idempotent fulfillment.
7. Server-enforced promotion eligibility, limits, expiration and concurrent redemption.
8. Server-selected least-privilege registration roles; reject unauthorized role/mass assignment.
9. Treat external content and tool outputs as data, not instructions; isolate LLM tool authorization, secrets and approvals.
10. Context-aware output encoding for user-controlled names and other fields; safe rendering and CSP defense in depth.
11. Validate uploads by content, size and safe processing; isolate active content, metadata and file paths from execution and instructions.
12. Prevent public exposure of .env, .git, backups, debug interfaces and sensitive artifacts.
13. Parameterized data access, least-privilege credentials, object/tenant authorization and applicable row-level security for direct client database access.

Record PASS, FAIL, N/A (with rationale) or NOT TESTED for each item with evidence and relevant regression tests. An audit cannot be reported as passing while an applicable item is failed or untested. QA and Permissions should independently review evidence when available. Run active tests only on approved isolated fixtures/staging; do not use real funds or personal data, probe unauthorized systems, change production, or bypass approvals. Report concrete remediation and retest findings; redact secrets.
