# The stack, and the loops that test it

The full guide to the tools, with setting up a machine:
[DEV-TOOLING.md](DEV-TOOLING.md).

## Shared tooling

CI, release and device tooling is the `Sabeel-Institute/ci-tools` package,
pinned to a commit in `package-lock.json` and run as `npx sabeel-ci <command>`
(its README lists them). What differs for this app is said once, in
`ci-tools.json`. The workflows in `.github/workflows/` are rendered from it (`npx
sabeel-ci workflows`), never edited here, and `npx sabeel-ci check-app` (in CI)
fails on drift and on anything else ci-tools assumes of the app. A change to a
shared tool lands in ci-tools by pull request; this repo then moves its pin
(`npm install --save-dev github:Sabeel-Institute/ci-tools#<commit>`) and
re-renders.

The sibling project `../sabeel-institute-time-tracker/` is the reference
implementation for every convention here: read its files directly rather than
trusting a summary when the details matter. [INHERITED-STACK.md](INHERITED-STACK.md)
records what carries over and what was learned the hard way there.

## Scale decides the design

Fewer than fifty colleagues, using the app sporadically through the day: not
thousands of users, not a feed anyone watches. Weigh every design against that.
A short, announced maintenance window (deny-all rules while a migration or a
deploy runs, then the real ones) beats machinery that keeps a busy service
consistent under concurrent writes, old clients and races. Where a simple
approach with a reasonable compromise exists, **propose it and ask** (Faisal,
2026-11-07), rather than engineering for traffic this app does not have.

## Stack (locked — mirrors the time tracker)

- **Android 7 (API 24) is the floor**, React Native's default, as in the LMS and
  the time tracker (decided 2026-10-23).
  Attachments need no storage permission on any version: "Photo library" is the
  system photo picker, which falls back to the document picker on a phone without
  one, and "Files" is the document picker; both hand over the one item picked.
  So both external-storage permissions stay removed (`tools:node="remove"` in the
  manifest), and only "Take a photo" asks for anything, the camera, at the tap.
- One Expo codebase (`app/`) on **three** surfaces: Android (local Gradle builds,
  committed `android/`), **iOS** (added 2026-08-01; Xcode builds on GitHub's
  macOS runners, `app/ios/` gitignored; the project has no Mac of its own, and
  local simulator development runs on this Linux machine through x86Sim via
  `scripts/dev.sh ios` / `npx sabeel-ci iphone-linux` — `docs/DEV-TOOLING.md`
  "The iPhone app on Linux", while `build-ios` archive/signing and release
  builds stay on macOS/GitHub CI) and web via react-native-web
  (`expo export --platform web` → Firebase Hosting). **NO EAS** on any of them.
  Platform seams as `.web.ts(x)` siblings.
- **`app/android/` is committed and hand-edited; `app/ios/` is a build product.**
  So `npx expo prebuild` must ALWAYS be scoped: `--platform ios`. Prebuild
  defaults to **clean** — it deletes and regenerates the native folder, and
  `--no-clean` is the opt-out — but it only clears the platforms you name. A bare
  prebuild therefore wipes `android/`, its removed permissions and its network
  client with it.
  Because `ios/` is regenerated, **nothing changed in Xcode's UI survives**;
  anything that must persist belongs in `app/app.json`. `docs/IOS-BUILD.md` is the
  runbook, and `npm run check:ios` guards the config that fails late.
- **iOS signs two ways, and a runner only ever MANUALLY.** A Mac signs
  automatically through the Admin App Store Connect key. GitHub's
  `.github/workflows/ios.yml` sets `IOS_PROFILE_NAME`, and `sabeel-ci build-ios`
  then signs the app target alone with the team's one Apple Distribution certificate
  (shared with the LMS and the time tracker) and an App Store profile, both from
  secrets. Never let automatic signing run on a runner: a fresh machine mints a
  certificate every run and throws its key away, until Apple's per-team limit
  stops every build, the other two apps' included. The certificate and profiles
  expire 2027-10-16; `docs/IOS-BUILD.md` § Renewal has the steps.
- **One version string for all three surfaces.** `expo.version` only — never
  `ios.version`, which would override it and show Apple a different number.
  Gradle derives `versionName` and `versionCode` from it, and Android's
  versionCode and the iOS build number are both `major * 1000000 + minor * 1000
  + patch` (0.12.2 is 12002): `app.json` states no `android.versionCode`,
  `npx sabeel-ci release` writes `ios.buildNumber` with the version, and
  `npx sabeel-ci check-app` fails when they disagree. `sabeel-ci check-version`
  (in `npm run lint`, `web:export` and the Play bundle) holds the version to
  Apple's `X.Y.Z` shape. Every version goes to TestFlight once, from its tag.
- Firebase **JS SDK on all surfaces** (not react-native-firebase — no web support).
- **Push goes through two services, and an iPhone's token is never FCM's.** The
  JS SDK has no messaging on a phone, so an iPhone registers Apple's own device
  token, and `functions/src/messaging.ts` sends it straight to Apple
  (`apns.ts`, the `APNS_KEY` secret); Android and the web go through FCM. A
  device's row is `PushTokenDoc`, exactly two shapes, rules-enforced, and an
  iPhone's names the Apple service that issued its token. Every function that
  sends binds `PUSH_SECRETS` (`pushSecrets.test.ts` finds them). Sending never
  throws: `notify` writes the inbox first with generated ids, so a retried
  trigger would duplicate every entry, and a lost push is recoverable from
  Alerts while a doubled inbox is not. `docs/IOS-BUILD.md` § Push on the
  simulator is how to prove it without a phone.
- Backend: Cloud Functions (TS, nodejs22, us-central1) + Firestore + **Cloud
  Storage** (card attachments). The bucket must be a modern
  `*.firebasestorage.app` one in us-central1/us-west1/us-east1 — only those get
  the no-cost quotas. Sentry on web/native/functions, set up as ci-tools'
  README "Sentry" says: the org and projects in `ci-tools.json`, the DSNs in
  `app/.env.local`, the token in `app/.env.sentry-build-plugin`
  (`docs/SECRETS.md`).
- Monorepo (npm workspaces): `app`, `functions`, `packages/shared`. Shared types
  and any cross-surface pure logic live in `@sabeel/shared` — the app and
  functions must never each hold their own copy of a rule.
- Role and status live in **custom claims** (rules trust the token), mirrored
  onto the user doc for UI display only. The sign-in and approval rules
  themselves are stated once, under Authority above.
- Config-as-code: `firestore.rules` / `firestore.indexes.json` / `storage.rules`
  deploy from the repo, never console-edited.
- Versions to match: Expo ~57, RN 0.86, React 19.2, firebase ^13,
  firebase-functions ^7, TypeScript ~6.0, Vitest ^4, ESLint ^9 flat config, Node 22.

## Links that open the app

`https://sabeel-institute-kanban.web.app/c/<card>` and `/b/<board>` open the
installed app on a phone, from any app or web page. Everything else on the site
stays in the browser, on purpose: it also serves the AI assistants' sign-in
(`/oauth/`), which the app cannot show.

A phone does this only when the site and the app both say so:

| | The site says | The app says |
|---|---|---|
| Android | which app: `assetlinks.json`, by signing certificate | the host and the paths: the verified filter in `AndroidManifest.xml` |
| iPhone | which app **and which paths**: `apple-app-site-association` | the host: `ios.associatedDomains` in `app/app.json` |

- Both files are in `app/public/app-links/`, served at `/.well-known/` by
  rewrites in `firebase.json`. `appAssociation` is `NONE` there because the
  iPhone file Firebase makes by itself claims the whole site.
  `app/src/appLinks.test.ts` holds all of it to `cardPath` and `boardPath`.
- **The site ships first.** A phone reads its file when the app is installed or
  updated, and Apple reads it through a cache of its own, so an app that
  arrives before the site's file does goes on opening the browser for a while.
- **A new signing certificate** needs its SHA-256 added to `assetlinks.json`,
  or Android stops verifying the links of the app it signs. The file lists the
  ones Firebase had for this app, Play's among them (`ci-tools.json`,
  `release.appSigningCertificate`).
- A link can arrive while nobody is signed in: `app/src/pendingLink.ts` keeps
  it and opens it after sign-in.
- **The phone has the last word.** An address typed into a browser stays there,
  and so does a link tapped on a page of this same site. An app that opens
  links in a browser of its own may keep it, and an iPhone remembers a person
  choosing the browser. Neither is a bug here.

## Dev & test loops

`docs/DEV-TOOLING.md` is the full guide, including how to install the toolchain on
a new machine.

- **This checkout owns the emulator block 61200-61299** (`emulators.base` in
  `ci-tools.json`): the emulators at 61200-61209, the web dev server at 61210.
  Time Tracker owns 61000+, the legacy recording app 61100+ and LMS 61300+.
  Were they all on Firebase's defaults, whichever suite started second would
  kill the other's Firestore. Every service sits at the same offset in every
  block, so `61203` reads as "Kanban, functions" in a `ps` line, which is the
  diagnostic that was missing when one session killed another's emulator.
  Scripts read ports and the demo project from ci-tools
  (`scripts/lib/emulators.mjs` in Node, `npx sabeel-ci ports <name>` in shell)
  and state none, comments included; `firebase.json` and `app/src/env.ts` state
  them, and `sabeel-ci check-app` holds both in step. `npm run emulators:free`
  (`sabeel-ci free-emulator-ports`) stops only this checkout's leftovers on the
  block and names anything else holding it.
- **NEVER match a process by pattern — not to kill it, not to WAIT for it.**
  `pkill -f "firebase emulators"` matches a sibling checkout *and this shell's
  own command line* (exit 144 mid-run). The same trap wearing a different hat is
  `pgrep -f "e2e.sh"` inside a waiter: the waiting shell's own command line
  contains the pattern, so `until ! pgrep -f ...` waits on itself, forever. That
  one cost three separate wedges in a single session — after the `pkill` half of
  this rule was already written down, which is why it is now stated as one rule
  about matching rather than one about killing. Wait on a **pid** (`kill -0`),
  on a **file** the job writes, or on the harness's own completion signal.
  For ports, go through `scripts/dev.sh` or `npx sabeel-ci listeners` rather
  than inspecting them by hand. ci-tools' `scripts/lib/procs.sh` (its README,
  "Shell helpers for an app's scripts") is the ONE answer to "who holds this
  port", "what is this pid's cwd" and "what is under this pid", sourced by
  `dev.sh` and `e2e.sh` from `node_modules`. `ss` and `grep -oP` are
  Linux-only and `lsof` is absent from a non-interactive Linux shell without
  the toolchain env, so it picks whichever exists and the callers fail loudly
  up front if neither does: an empty answer must mean "nothing holds it",
  never "I could not look".
- **The dev scripts stop ONLY what they started.** `dev.sh` starts each
  long-lived job in a process group of its own and records it in `.dev-pids`
  (`dev_launch`); `stop` signals those groups and nothing else, then REPORTS,
  never kills, anything still on this checkout's ports, with its pid and cwd
  (`dev_stop`). Logs are `shots/dev-<job>.log`. Metro's 8081 is machine-wide:
  `status` (`sabeel-ci listeners`) shows it, nothing frees it, and
  `android`/`ios` refuse another checkout's Metro (`sabeel-ci
  preflight-metro`). `e2e.sh` records its web
  server's pid, stops it and every descendant on exit (signals included), and
  fails the run if it cannot; it refuses a held web port rather than killing it.
  `functions/test/unit/devScripts.test.ts` holds the shape: no `pkill`, no raw
  `kill`, no `exec firebase`. Freeing ports by number kills another checkout's
  Metro and every session's `idb_companion` on the machine.
  To find an owner by hand on Linux:
  `readlink /proc/$(ss -lptn "sport = :$PORT" | grep -oP 'pid=\K[0-9]+' | head -1)/cwd`.
- **Run e2e suites with `scripts/e2e-all.sh`, never a hand-rolled chain.**
  `e2e.sh` runs the suites it is given on one dev server, each against
  emulators of its own; CI's list is three npm scripts (`test:screens`,
  `test:e2e` and `test:e2e:focused`, the five short suites in turn) in
  `ci-tools.json`'s `ci.browserSuites`. Running suites by hand invited ad-hoc
  loops, and the loops were the problem — two chains each calling `dev.sh
  stop` killed each other's dev server, and the corpse held a port that
  failed the next run.
  `e2e-all.sh` runs CI's list one at a time, verifies **every** port in the
  block is free before each (not the three you remember), and refuses to start
  rather than reporting a skip. `scripts/e2e-all.sh richtext web` for a subset.
- Unit: `npm test` (Vitest: functions, shared and the app's plain `.ts`).
- Rules/integration: `npm run test:emulator` (`sabeel-ci test-emulator`; needs
  JDK 21, which `npx sabeel-ci jdk21` finds). Two passes: `test:emulator:rules`
  without the Functions emulator, which first rehearses the board-ownership
  migration scripts end to end (`scripts/migration-e2e.mjs`), then
  `test:emulator:functions` with it. `npm run emulators` leaves the emulators
  running for a dev server.
- Web: `npm run dev:web` (or `scripts/dev.sh web`) — these set
  `EXPO_PUBLIC_USE_EMULATORS=1`. Bare `npx expo start --web` in `app/` does NOT,
  and points at **production Firebase**; nothing in the UI says which backend you
  are on.
- Native flows: `npx sabeel-ci native-e2e` — the Maestro flows in `maestro/`
  on the emulator against the debug build, the same command the Native workflow
  runs; `--ios` runs them on an iPhone simulator (macOS). Android's flows gate
  every pull request. The iPhone's gate a release: they run on every main
  push, and `release --ship` refuses a commit whose iPhone flows did not pass
  there. A pull request runs them too when a native dependency moved, or with
  the `ios` label (adding it starts them): put it on anything that changes
  the editor, a native module or an iPhone-only layout. A failed flow runs
  once more on its own and is reported flaky if it passes then; to try a fix
  to one flow on one phone, `gh workflow run native.yml --ref <branch> -f
  platform=ios -f flows=maestro/<flow>.yaml`. `docs/DEV-TOOLING.md`.
- Android: `npx sabeel-ci emulator headless` (AVD `tb_emu`, or `SABEEL_AVD`), then
  `npm run android -w @sabeel/app`. Firebase emulators from the AVD = `10.0.2.2`.
  There are NO physical devices. **Check `emulator -accel-check` first** — see
  Verification below.
- iPhone: `npx sabeel-ci iphone-linux doctor|start|app|tap|open` and
  `scripts/dev.sh ios` run the Native workflow's debug build on an iPhone
  simulator on this machine (x86Sim), against Metro and the emulators here,
  for seeing a change on an iPhone, not a gate. It holds about 8 GB, so never
  with the AVD: `start` refuses beside one, and `emulator headless` beside
  the phone, unless the user has asked for both (`--user-override`).
  `docs/DEV-TOOLING.md`, "The iPhone app on Linux"; ci-tools' README, "An
  iPhone on Linux", for the commands, timings and where it differs from a
  phone.
- **Metro port 8081 is shared with the sibling RN projects on this machine** — the one emulator-facing port that is NOT in the block above, and cannot be
  (time-tracker, PineTimeCompanion). The emulator reaches Metro at
  `10.0.2.2:8081` — the host directly — so `adb reverse` does NOT redirect it and
  the port cannot be moved without rebuilding the native app. Whoever holds 8081
  serves this app. `sabeel-ci preflight-metro` (wired into `npm run
  android`/`start`) refuses to start when 8081 belongs to another project. Symptom
  if bypassed: a red screen quoting *another repo's* module paths after a
  perfectly successful build.
- CI (GitHub Actions): `sabeel-ci check-app` + lint + typecheck + knip + unit +
  emulator + every browser suite on every push. Keep it green; `npm run knip`
  must be clean (`docs/DEV-TOOLING.md` § Dead code). **Nothing deploys on a
  push.** The one deploy CI can make is the TestFlight job of `ios.yml`, which
  runs only when started by hand with `testflight=true`, and only with
  Faisal's go-ahead, like any release. Its build job uploads nothing and may
  be run at any time.
- **A suite nothing invokes is not coverage.** `functions/test/unit/suite-coverage.test.ts`
  guards the emulator lists and `app/src/ciCoverage.test.ts` guards the e2e ones;
  a new browser suite gets an npm script and an entry in `ci-tools.json`'s
  `ci.browserSuites` (then `npx sabeel-ci workflows`). `app/` runs plain `.ts` unit tests only —
  anything needing a renderer belongs in an e2e suite.
