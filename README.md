# Hr-System

Multi-tenant HR & attendance SaaS built with **React + Vite + Bootstrap (RTL) + Firebase**.
First client: **CourseTopia**. Arabic first, English ready.

> Spec & data model: see the project spec doc ("CourseTopia HR — Spec & Data Model (Phase 1)").

## Status — Phase 1 (in progress)

| Part | State |
| --- | --- |
| Domain logic: shifts (fixed / flexible / partial / free, overnight), lateness, early leave, short hours, missing punch, absence, deduction tiers, manager decisions, geofence, Maps-link parsing, weekends & holidays | ✅ done + 13 tests |
| Firestore security rules (tenant isolation, server-time punches, immutable punches, plan limits, demo read-only) | ✅ written (emulator tests next) |
| App shell: Firebase init, session/roles, routing per role, login (email / Google / demo), RTL layout | ✅ done |
| Punch screen: GPS + geofence, "location mismatch" help (GPS / permission / internet tips), retry, remote work (auto for hybrid/remote, pending approval for office staff), server time, today's punches | ✅ done |
| Owner settings: company (weekend, employee code format), departments + manager, sites (paste coords / full Maps link / my location, radius, Google Maps preview), shifts (4 types, overnight), deduction tiers (first / repeat) | ✅ done |
| First-time setup (`/setup`): platform admin (locked to the owner's email in rules), create first company + owner, seed read-only demo company | ✅ done |
| Screens: my record, team, pending remote approvals, cases & decisions, employees & invites, platform admin, demo seed | ⏳ next commits |

## First-time setup (production)

1. Open the live app, sign in with Google using the platform owner's email.
2. You land on `/setup`: activate platform admin → create CourseTopia (you become owner) → create the demo.

## Local folder note

The project lives under an iCloud-synced folder, so `node_modules` is renamed to `node_modules.nosync` (iCloud skips `.nosync`) with a `node_modules` symlink pointing to it. After a fresh `npm install`, repeat:

```bash
mv node_modules node_modules.nosync && ln -s node_modules.nosync node_modules
```

## Run locally (free, nothing touches production)

```bash
npm install
npm install -g firebase-tools   # once
npm run emulators               # terminal 1: Auth + Firestore emulators (UI on :4000)
npm run dev                     # terminal 2: app on http://localhost:5173
npm test                        # domain tests (Node built-in runner)
```

Set `VITE_USE_EMULATORS=false` in `.env.local` to point the dev server at the real project.

## Deploy

```bash
firebase login
npm run deploy:rules   # Firestore rules + indexes
npm run deploy         # build + Firebase Hosting
```

Or double-click `deploy.command` in Finder: it runs the tests, builds, and deploys hosting + rules + indexes, writing the output to `deploy.log`.

Firebase project: `hr-system-60879` (Spark plan, Firestore Standard in `eur3` multi-region).
Live app: https://hr-system-60879.web.app

> ⚠️ Do **not** create the Firestore database in a single region like `europe-west1`: our first project (`hr-system-82572`) was created that way and the Rules API rejected every ruleset with `400 INVALID_ARGUMENT` (even Firebase's default rules). Same account with `eur3` works.
Sign-in providers enabled: Email/Password + Email link, Google, Anonymous (demo).

## Project layout

```
src/
  app/          router, role guards, session (user, company, role)
  lib/          firebase init, i18n
  domain/       pure business logic (no Firebase) — portable to Cloud Functions later
  features/     screens by feature (auth, punch, my-attendance, team, admin, platform, demo)
  components/   shared UI
  locales/      ar.json, en.json
firestore.rules, firestore.indexes.json, firebase.json
tests/domain/   node:test unit tests
```

## Key rules (from the spec)

- Lateness is measured **from the shift start**; grace minutes only decide whether it counts.
- Partial shifts are judged on **required hours**, never on the window end.
- Every deduction is a **suggestion** until a manager decides: *ignore*, *apply suggested*, or *custom* (with a mandatory reason).
- Remote check-in: allowed directly for `hybrid`/`remote` employees, **pending approval** for `office` employees.
- Company weekend with per-employee override (e.g. half of Sales off Friday, half Saturday).
