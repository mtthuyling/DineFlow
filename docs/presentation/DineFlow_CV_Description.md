# DineFlow — CV and portfolio copy

## Project description

DineFlow is a team-developed restaurant management project covering QR menu access, ordering, kitchen preparation, table service, payment interfaces and administration. The current codebase combines a React/TypeScript Web client, Firebase Authentication and Firestore, a Laravel REST API with a MySQL data model, a Flutter client and an Android Capacitor shell. Production integration and native release acceptance remain in progress.

## CV bullets — contributions attributed to Hoàng Lâm

- Implemented branch-scoped support workspace grants in Laravel, allowing existing staff identities to access additional operational roles within assigned branches.
- Developed Flutter controls for administrators to grant and revoke support workspaces and refresh available workspaces during an active session.
- Designed a session-aware TypeScript API client carrying Firebase identity, selected workspace and idempotency metadata while rejecting stale session responses.
- Integrated React personnel support controls with Laravel endpoints and contributed regression coverage for role and branch authorization.
- Documented account validation, deployment dependencies and limitations to distinguish local test evidence from production readiness.

## Compact project entry

**DineFlow — Restaurant Management Platform, Team Project**
React, TypeScript, Laravel, MySQL, Firebase, Flutter

Contributed branch-scoped role grants, Flutter workspace controls and a session-aware REST client. Integrated personnel authorization with Laravel and validated role/branch isolation through regression tests. Worked within a shared codebase spanning customer ordering, kitchen operations and administration.

## Evidence and attribution

| Contribution | Commit evidence |
|---|---|
| Support workspace grants | 18b75aa, 203cebf |
| Flutter checkbox controls and refresh | 12d9334 |
| Session-scoped Laravel client | 4d1dfb3 |
| React personnel controls using Laravel | 6ae31d1 |
| CI Laravel key setup | 9af6d61 |

All cited commits are reachable from main 3fa863f and attributed to Hoàng Lâm / Lâm Trần Nguyễn Hoàng in Git history. Commit attribution identifies repository contributions; it does not claim sole authorship of team features. The current UI redesign, homepage, CRM and later personnel enhancements are team work. Experimental changes remaining only on Hoang-Lam are not represented as shipped main features.

## Interview talking points

Explain the distinction between authentication and authorization, role versus selected workspace, branch isolation, stale request rejection, concurrent grants, safe rollout and the limits of mocked tests. Be explicit that Web and API currently coexist across different data paths and need consistent policy validation.

## Links and disclosure

Public Web demo checked on 02 December 2026: https://dine-flow-kappa-sepia.vercel.app/
Source and full commit details can be shared subject to team/repository-owner permission. No verified user growth, revenue impact, commercial customer counts or production performance gains are claimed.
