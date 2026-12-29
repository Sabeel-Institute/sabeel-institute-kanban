# Dev tooling

Local development runs against the Firebase emulators, which need no accounts,
no keys and no network; production is `sabeel-institute-kanban`
(`docs/DEPLOY.md`).

## Prerequisites

Node 22+, **two** JDKs — 21 for the emulators (they are Java), 17 as the default
`java` because the Android Gradle Plugin targets it — and the Android SDK with
the `tb_emu` AVD.

Do not install these by hand. ci-tools carries a bootstrap that does the lot
under `$HOME` with no root, and is idempotent (a new machine has no
`node_modules` yet, so it runs from a clone):

```sh
git clone https://github.com/Sabeel-Institute/ci-tools /tmp/ci-tools
/tmp/ci-tools/tools/check-host.sh   # what is missing
/tmp/ci-tools/tools/bootstrap-linux.sh \
    --jdk21-aliases SABEEL --repo "$PWD"
```

`--jdk21-aliases SABEEL` sets `SABEEL_JDK21_HOME`, the first place `npx
sabeel-ci jdk21` looks for JDK 21 for the emulators; the Gradle default stays
17. After it, `~/opt/jdk-21`, `JAVA_HOME`, the `java` on `PATH`, and where a Mac
keeps one (`java_home -v 21`, Homebrew's `openjdk@21`, Android Studio's
runtime), each run rather than trusted for existing — so a machine set up
differently still works, but the variable is the reliable route.

The CI, release, emulator and device tooling is the shared
`Sabeel-Institute/ci-tools` package, a dev dependency pinned to a commit in
`package-lock.json` and run as `npx sabeel-ci <command>` (its README lists
them); `ci-tools.json` says what differs for this app. `scripts/` holds this
app's own tools: the browser suites and their runner, the seed, the dev loop,
the first-admin bootstrap and the data migrations.

```sh
npm install     # once
```

## The quickest look: web

Two terminals.

**Terminal 1 — emulators** (Firestore, Auth, Functions, Storage):

```sh
npm run emulators
```

`sabeel-ci emulators`: it frees this checkout's ports, builds the functions
(the Functions emulator loads the built bundle, so without the build it serves
stale triggers, or none), and starts every emulator `firebase.json` runs under
the demo project `demo-sabeel-kanban`. `npm run emulators:free` (`sabeel-ci
free-emulator-ports`) stops a leftover run by itself: it stops only processes
working inside this checkout, names any other holder of the block's ports with
its pid and directory and stops nothing, and reaps functions runtimes an
interrupted run orphaned.

> **This checkout owns the port block 61200-61299**, ci-tools' block for this
> app (`emulators.base` in `ci-tools.json`): firestore 61200, its websocket
> 61201, auth 61202, functions 61203, ui 61204, hub 61205, logging 61206,
> storage 61207, tasks 61208, eventarc 61209, and **61210** for the Expo web
> dev server. Every Sabeel app sits at the same offsets in its own block (the
> time tracker 61000+, LMS 61300+), so a port in a `ss` or `ps` line names its
> app and service at a glance.
>
> The apps share this machine. On Firebase's default ports, whichever suite
> started second would kill the other's Firestore — and the victim's symptoms
> would look like bugs in its own code. 61000+ because this box's ephemeral
> range is 32768-60999 and Firebase's own defaults stop at 9499, so the block
> collides with nothing chosen at random or by the CLI.
>
> Scripts read the ports from ci-tools and state none: `scripts/lib/emulators.mjs`
> in Node, `npx sabeel-ci ports <name>` in shell (`npx sabeel-ci ports` lists
> them all). `firebase.json` and `app/src/env.ts` cannot, so they state them,
> and `npx sabeel-ci check-app` (in CI) holds both in step with `ci-tools.json`
> and fails a script or `package.json` that states one.
>
> **Metro's 8081 and idb's 10882 stay shared** — the Android emulator reaches the
> host directly at `10.0.2.2:8081`, so that port cannot move. One Metro serves
> one checkout's JavaScript to every phone, so concurrent *web* work across
> repos is fine and *native* work is one app at a time; ci-tools' README,
> "This machine", has the one-phone rule beside it.

Leave it running. The Emulator UI is at http://127.0.0.1:61204 — useful for
inspecting Firestore documents and Auth users directly.

> You will see `dueSoonReminders: function ignored because the pubsub emulator
> does not exist or is not running`. That is expected: the daily due-soon sweep
> is a **scheduled** function, and scheduled functions do not run locally. Every
> other trigger — provisioning, comments, activity, notifications — does. To
> exercise the sweep, invoke it manually from the Functions emulator shell, or
> wait until it runs in production.

## Just use `scripts/dev.sh`

```sh
scripts/dev.sh status     # what holds this checkout's ports and Metro's (sabeel-ci listeners)
scripts/dev.sh stop       # stop what dev.sh started, and VERIFY the ports
scripts/dev.sh web        # stop, start emulators + web, seed
scripts/dev.sh android    # stop, start emulators + Metro for the device build
scripts/dev.sh ios        # stop, start emulators + web + seed + Metro (+ the simulator on a Mac)
scripts/dev.sh e2e        # stop, then run the full suite
```

The same commands as the LMS's and the Time Tracker's.

Always `stop` before starting anything. A stale emulator or Metro holding a port
fails in ways that look like application bugs — `Could not start Authentication
Emulator, port taken`, or worse, a dev server that answers on the web port while
serving code from a different checkout. `stop` re-checks the ports afterwards rather than
trusting that a kill worked, because a silently-failed kill is exactly how a
"cleared" port keeps serving yesterday's bundle.

`stop` stops only what `dev.sh` started: each job runs in a process group of its
own, recorded in `.dev-pids` (gitignored; ci-tools' README, "Shell helpers for
an app's scripts"). Anything else holding one of this checkout's ports is
reported with its pid and working directory and left running: stop it by that
pid if it is yours. Metro's 8081 is shared with every other checkout on the
machine, so `stop` never touches it, and `android`/`ios` refuse another
checkout's Metro (`sabeel-ci preflight-metro`). Logs are
`shots/dev-<job>.log`.

### Debugging habits that keep paying off

- **`status` first, always.** Half a dozen sessions were lost to a process
  nobody knew was still running.
- **Never pipe a long-running command through `grep` to a log you intend to
  read while it runs.** grep buffers when its output is not a terminal, so the
  file stays empty and the run looks hung. Write the full output, then grep the
  file. (`grep --line-buffered` if you must filter live.)
- **Write logs to `/tmp/sk-*.log`, not the agent scratchpad** — the scratchpad
  gets cleaned mid-session and the evidence disappears with it.
- **Background jobs must outlive their launcher** (`nohup … & disown`), or they
  die with the shell and you debug a process that is not running.
- **Verify by using the app, not by reading coordinates.** A control can be
  on-screen and still unreachable. Type the comment and post it.
- **Re-test without touching anything.** If confirming a fix needs a scroll or a
  retry, your interaction may be producing the result rather than the fix.

**Terminal 2 — the app:**

```sh
npm run dev:web
```

Opens on http://localhost:61210.

**Terminal 3 — something to look at (optional):**

```sh
npm run seed
```

Creates three people, a board with eight columns and six cards by driving the
UI, so a seed that succeeds is also evidence the flow works. It is re-runnable:
each step is skipped if it has already happened.

The emulators start empty every time. To wipe them mid-session without a
restart:

```sh
curl -X DELETE "http://127.0.0.1:61200/emulator/v1/projects/demo-sabeel-kanban/databases/(default)/documents"
curl -X DELETE "http://127.0.0.1:61202/emulator/v1/projects/demo-sabeel-kanban/accounts"
```

## Android

> **The AVD needs hardware virtualization, and a VM may not have it.** Check
> before assuming a screenshot loop is available:
>
> ```sh
> emulator -accel-check    # "accel: 0" good; "accel: 3" means no KVM
> ```
>
> If `/proc/cpuinfo` shows `hypervisor` but neither `vmx` nor `svm`, nested
> virtualization is off at the host and nothing inside the machine — root
> included — can enable it. **`npx sabeel-ci emulator` handles this on its
> own**: it checks per launch and adds `-accel off` only when there is no KVM,
> so an accelerated machine is untouched and runs at full speed.
>
> Start it through that command rather than by hand. `-accel auto` — the default
> — does NOT fall back for an x86_64 image: it exits at once with *"x86_64
> emulation currently requires hardware acceleration!"*, which looks like a
> broken emulator instead of a missing CPU feature. Only an explicit
> `-accel off` selects QEMU's software CPU (TCG), and `-gpu
> swiftshader_indirect` is a GPU knob that never stood in for it.
>
> Unaccelerated, expect **several minutes to boot** (805 s measured for a cold
> first boot including provisioning; ~200 s for a later one) and ~14 s per
> `screencap`, with input around 1.4 s. Input is usable; the screenshot sweeps
> this file relies on are not, so prefer the browser suites on such a host — or
> a real device over ADB TCP.
>
> Before reaching for a device, exhaust what needs none:
> `npx expo export --platform android` proves the native module graph resolves
> and the worklets compile, and transforming a file with `babel-preset-expo`
> proves a `'worklet'` directive really became a worklet factory instead of
> being dropped.
> **Builds are unaffected** — Gradle needs no KVM, so `build:aab` and the APK
> path work normally. `node_modules/@sabeel-institute/ci-tools/tools/check-host.sh`
> gives the verdict and the numbers.
>
> A freshly created AVD also comes up on `com.android.settings.FallbackHome`
> rather than the launcher, so the first `screencap` is a blank image that looks
> like a rendering bug. It is unprovisioned:
> `adb shell settings put global device_provisioned 1` and
> `adb shell settings put secure user_setup_complete 1`.

Terminal 1 is the same (`npm run emulators`). Then:

```sh
npx sabeel-ci emulator headless  # boot the tb_emu AVD (or `window` to watch it)
npm run dev:android              # build, install, launch (~2 min the first time)
```

The AVD is `tb_emu`, or the one `SABEEL_AVD` names. Every Sabeel checkout on
the machine shares it, so `headless` and `window` refuse to boot it twice and
name the process already running it, with the directory it was started from
(`npx sabeel-ci emulator list` shows the same). Headless shows nothing on your
desktop: use `npx sabeel-ci emulator window` to watch it live, or take
screenshots: `npx sabeel-ci emulator shot my-screen` → `shots/my-screen.png`.

Already built once? Just restart Metro and relaunch, which is much faster:

```sh
cd app && EXPO_PUBLIC_USE_EMULATORS=1 npx expo start
adb shell monkey -p com.sabeelinstitute.kanban.debug -c android.intent.category.LAUNCHER 1
```

Note the **`.debug` suffix**: dev builds install as a separate app
(`Sabeel Kanban (dev)`) so they can sit beside the Play build. The release
package has no suffix.

**Web and Android share the emulator data.** Sign in as `faisal` on both and it
is the same account — approve once and both are in.

The app reaches the emulators at `10.0.2.2` automatically — that's the Android
emulator's alias for your machine, handled in `app/src/env.ts`.

Screenshot what you see: `npx sabeel-ci emulator shot my-screen` → `shots/`.

> **Metro port note.** Port 8081 is shared with your other React Native projects.
> The Android emulator reaches Metro at `10.0.2.2:8081` — your machine, directly —
> so `adb reverse` cannot redirect it. If another project's Metro holds 8081, this
> app silently loads *that project's bundle* and shows a confusing red screen.
> `npm run dev:android` (and `npm run android` / `npm run start` in `app/`)
> runs `sabeel-ci preflight-metro` first, which refuses to start in that case
> and names the offending process.

## Signing in

There is no real Google sign-in yet — the OAuth clients don't exist until
`TODO.md` § D. Instead, dev builds pointed at the emulators show a **dev sign-in
row** with one-tap accounts:

| Button | What it demonstrates |
|---|---|
| `faisal`, `sara`, `omar` | Normal `@oursabeel.com` sign-ups. Each lands **pending**. |
| `intruder@gmail.com` | Outside the org domain — the server deletes it on sight. |

These go through the **real** Google provider path (the Auth emulator accepts a
fake Google token), so they exercise the same trigger, the same domain check and
the same approval flow as production will.

The dev row is gated on `__DEV__` **and** the emulator flag, so it cannot appear
in a release build — `web-e2e` loads the exported production bundle in a browser
and asserts the row does not render, on every run.

That is a check on the RENDER, not on the bytes, and the difference is worth
knowing before it alarms you: the strings and the branch are still in the
bundle, because the minifier does not drop them. What is not there is any way to
reach them — `IS_DEV` and `USE_EMULATORS` both compile to `false`, so
`devSignInAvailable` is false and `devSignIn` throws if called. Grepping the
bundle for "Dev sign-in" therefore finds it and proves nothing either way.

### Becoming an admin

Everyone starts pending, and only an admin can approve. To bootstrap yourself
the first time, with the emulators running:

```sh
npm run grant-admin -- faisal@oursabeel.com
```

Sign in as `faisal` first (so the account exists), then run that. **The app you
already have open will un-gate within a second** — no reload, no sign-out. That
live claim refresh is deliberate and worth watching.

From then on, approve everyone else in-app under **Manage people**.

> Emulator data is wiped when you stop the emulators, so you'll re-do this each
> session. That's intentional — a clean slate every time.

## Tests

```sh
npx sabeel-ci check-app   # what the shared tooling assumes of this repo
npm run lint              # ESLint, the version check, no control bytes in sources
npm run typecheck
npm run knip              # dead code: unused files, exports, dependencies
npm test                  # unit: shared, functions and the app's pure logic
npm run test:emulator     # rules + real triggers/callables against the emulators
npm run test:e2e          # full browser flow: sign-in, approval, live un-gating
```

CI runs all of them, and every browser suite (below).

`npm run test:emulator` is `sabeel-ci test-emulator`: it builds, frees this
checkout's ports, then runs the functions workspace's two passes against
different emulator sets. `test:emulator:rules` runs without the Functions
emulator, so a write fires no trigger: it first rehearses the board-ownership
migration scripts end to end (`scripts/migration-e2e.mjs`, on an empty
project), then the rules suites. `test:emulator:functions` runs the triggers
and callables. A resident Gradle daemon is reported, not stopped:
`SABEEL_STOP_GRADLE=1 npm run test:emulator` stops it, and every other
checkout's with it, since they share one registry.

The browser suites are npm scripts, each `bash scripts/e2e.sh` with one suite
or several, which starts an Expo web dev server on the `web` port, runs each
suite against emulators started for it alone, and stops them all (the
server's log is `shots/e2e-web-server.log`):

| Script | Suite |
|---|---|
| `npm run test:screens` | every screen at every width (below) |
| `npm run test:e2e` | the full flow |
| `npm run test:e2e:attachments` | attachments |
| `npm run test:e2e:stats` | Stats |
| `npm run test:e2e:richtext` | the rich-text editor |
| `npm run test:e2e:typing-perf` | typing cost on a busy screen against an empty one |
| `npm run test:e2e:push` | every kind of notification, delivered to the real service worker and tapped, opens its subject |
| `npm run test:e2e:lanes` | lanes, the finished column and their history |
| `npm run test:e2e:details` | board details, values and their history |
| `npm run test:e2e:template` | template marks and cloning |
| `npm run test:e2e:overview` | the overview, its orders, hiding and membership |
| `npm run test:e2e:board-colours` | board colours on the Boards list |
| `npm run test:e2e:notes` | board notes, history and conflicts |
| `npm run test:e2e:focused` | the eleven above, one after another on one dev server |

CI runs `test:screens`, `test:e2e` and `test:e2e:focused`, one runner each
(`ci.browserSuites` in `ci-tools.json`): the focused suites take about a
minute each, less than a runner's setup. `scripts/e2e-all.sh` runs CI's list
here, one at a time (`scripts/e2e-all.sh richtext web` for some, by short
name). Only `test:e2e` builds the web export, which it checks at the end. They write
screenshots to `shots/`. When a suite dies on an uncaught error or timeout,
`scripts/lib/failure.mjs` saves each open page's full-page screenshot and
visible text to `shots/<suite>-FAIL[-<label>].{png,txt}` before exiting, so
CI's `browser-*` artifact keeps what the page was showing — much faster than
guessing.

### Dead code: knip

`npm run knip` reports unused files, exports and dependencies, and CI runs it
(`ci.knip` in `ci-tools.json`). A clean run is **empty**. Nothing outside this
repo consumes it, so anything unused is deleted, not deprecated; a finding is
either dead code or a gap in `knip.json` to close at its cause, never a reason
to widen an ignore list. **A workspace that uses a package declares it**:
hoisting is a resolution accident, not a dependency.

`knip.json` has the same shape as the LMS's and the time tracker's:

- **Entries per workspace.** The root's are `scripts/*.mjs`; the app's are
  `App.tsx`, `metro.config.js`, `public/**/*.js` and the `.web` seams, which
  the bundler resolves and no import names; the functions' are `src/index.ts`
  (esbuild builds the bundle, so nothing maps `main` back to the source) and
  the tests.
- **`ignoreExportsUsedInFile` for types and interfaces**, so a type exported
  beside the function that takes it is not a finding.
- **The app ignores `expo-updates`, `@expo/metro-runtime` and
  `expo-system-ui`**: knip's Expo plugin infers them from Expo's defaults and
  attributes them to `app/app.json`, where none appears. Do not install them
  to quiet the report.
- **`ignoreBinaries`: `firebase` and `expo`**: the global CLI, and the app
  workspace's own, which the root's `dev:web` and `dev:android` run from
  `app/`.

Before deleting an export knip calls unused, **grep `.ts` AND `.tsx`, then
typecheck**: its only consumer may be a `.web.tsx` seam (`rerankColumnIfNeeded`
was deleted on exactly that basis). And **never list `@sabeel/shared` in
`functions/package.json`**: esbuild bundles it into `functions/lib/index.js`,
and listed there Cloud Build tries to install a private package from the
public registry and the deploy fails (`docs/INHERITED-STACK.md` lesson 3b).
The root declares it, which knip accepts for the functions too.

### Every screen, every width

One harness covers this — it seeds, signs in, walks every authenticated screen
at five widths, **asserts**, and writes a screenshot of each:

```sh
npm run test:screens                   # the CI set
SWEEP_FULL=1 npm run test:screens      # + device profiles
SWEEP_WIDTHS=320 npm run test:screens  # one width, while iterating
```

→ `shots/screens/<width>-<screen>.png`, one per screen per viewport.

**Review a sweep in its report.** The sweep also writes every check
(`results.json`) to `shots/screens/`, which is emptied at the start of each run;
`npx sabeel-ci screens-report` turns them into one page: every screen at every
width side by side, the failed checks beside the screenshot they are about,
and what changed against a baseline sweep as before / after / difference. A
filter narrows it to a screen or a width, or to what failed or changed.
`manifest.json` beside the page holds the same data for an agent.

```sh
npx sabeel-ci screens-report shots/screens --baseline-from-main   # → shots/screens-report/index.html
npx sabeel-ci screens-report shots/screens --baseline <dir of screenshots>
```

`--baseline-from-main` compares with the report of the latest successful CI
run on main (it needs `gh`). CI builds the report on every sweep, pass or
fail, and keeps it for 30 days as the run's `screens-report` artifact; the run
page's summary lists the failed checks and the changed screens and gives the
command that downloads the page: `gh run download <run id> -n screens-report`.

What it asserts, and the bug each one is there for:

| Check | Caught in the wild |
|---|---|
| the page never scrolls sideways | the classic responsive failure a top-of-page screenshot never reveals |
| no two same-layer controls overlap | search chips crowding the board dropdown — at one width and not another |
| every screen has a Back or a tab bar | Stats shipped with neither and was a **dead end on a phone browser** |
| the right board layout rendered | columns vs swipe, against the breakpoint read from `theme/layout.ts` |
| targets under 44px | reported, not failed — informational |

The widths straddle the breakpoint rather than looking thorough: one below, one
at, one above, one wide. A layout bug on one side of it is invisible from the
other, which is how `Screen`'s phone-only spacing gap survived.

Two rules this encodes, both learned expensively:

- **A tour that cannot fail is a screenshot generator.** The tour it replaced sat
  entirely inside a try/catch that logged and continued, so it reported success
  either way — and it had rotted to clicking "People" as a top-level button long
  after that moved into the More sheet.
- **An unauthenticated screenshot proves nothing about the app.** A colour change
  once shipped blind and had to be redone: content text had drifted to
  `text.muted` (~2.7:1), every token value was correct, and only the *rendered*
  authenticated screen showed it.

`app/src/ciCoverage.test.ts` fails if CI ever stops running this.

### The migration scripts

`scripts/backfill-board-owners.mjs`, its inverse, `rename-manager-role.mjs` and
`verify-board-owners.mjs` are run by hand against **production** a handful of
times each, so nothing else exercises them. This does, against seeded awkward
data, driving each as a real subprocess because three of their gates ARE exit
codes: `scripts/migration-e2e.mjs`, which `npm run test:emulator` runs first in
its rules pass, on an empty project with no Functions emulator, so no trigger
adds writes it would have to reason about. CI runs it on every push. Alone:

```sh
JAVA_HOME=$(npx sabeel-ci jdk21) firebase emulators:exec \
  --project demo-sabeel-kanban --only firestore,auth "node scripts/migration-e2e.mjs"
```
 `docs/DEPLOY.md` § Restoring across the board-ownership
migration says when to reach for the scripts themselves.

**And against the shape of the real database.** The fixtures above contain every
awkward case deliberately, which makes them the harder test and also an invented
one: production may hold a case nobody thought of, or none of them. So the same
harness can replay the structure that actually exists —

```sh
GCLOUD_PROJECT=sabeel-institute-kanban node scripts/dump-migration-shape.mjs
JAVA_HOME=$(npx sabeel-ci jdk21) firebase emulators:exec \
  --project demo-sabeel-kanban --only firestore,auth \
  "node scripts/migration-e2e.mjs --shape migration/shape-sabeel-institute-kanban.json"
```

The dump is READ-ONLY and writes two files into gitignored `migration/`: the
recovery manifest (real uids, emails and claims — step R1's safety net, since
custom claims are in no backup) and a REDACTED shape carrying only what the
migration branches on. No names, no addresses, no board titles, no cards; uids
become `u1..uN`. The replay seeds an emulator from the shape, runs the real
scripts in the real order, and asserts invariants rather than ids — every board
ends with the owners the shape predicts, the ownerless ones are exactly those
whose creator had left, nobody is handed claims they did not have, and the round
trip through both undo scripts leaves membership untouched.

Run both. Neither substitutes for the other.

`scripts/scope-labels.mjs`, which gives chosen institute labels to boards
(`docs/DEPLOY.md` § Giving institute labels to boards), has a rehearsal of its
own in the same pass: `scripts/scope-labels-e2e.mjs` drives it on a label used
on one board, one on three, one on none and one already scoped, checks each way
a plan can be wrong is refused with nothing written, and runs it twice.

### Native flows on the Android emulator

`npx sabeel-ci native-e2e` runs the Maestro flows in `maestro/` against the
debug build: it builds and installs the APK, starts the emulators (`sabeel-ci
emulators`), seeds them through the web app (`scripts/seed-emulators.mjs`,
with a web dev server on the `web` port for it, since `ci-tools.json`'s
`native.seedWeb` is set), serves the JavaScript from Metro on 8081
with `EXPO_PUBLIC_USE_EMULATORS=1`, and runs every flow, or the one you name
(`npx sabeel-ci native-e2e maestro/board.yaml`). It needs one booted emulator
(`npx sabeel-ci emulator headless`) and installs the pinned Maestro itself
(`npx sabeel-ci install-maestro`). Screenshots, Maestro's JUnit report and the
emulator, web, Metro and seed logs land in `shots/native/`, with the device's
log when a flow failed. It refuses a held 8081 or web port and stops only what
it started. Given `--build <dir>`, it installs the debug app `npx sabeel-ci
native-build` made there instead of building one, which is how CI runs it.

`maestro/board.yaml` signs in, pages and swipes the columns, opens a card, types
into the native rich-text editor, bolds a word and saves, mentions Sara in a
comment through the editor's popover (the comment must read `@sara` and name
her as mentioned, the check `app/src/mentionSeam.test.ts` asks for when the
editor library moves), long-presses to select, and opens every tab, each
checked by text only that screen shows. `maestro/attach.yaml` opens the
file picker and the photo picker from a card's "Where from?" sheet, cancels
each and checks the paperclip is usable again: on an iPhone a picker started
while that sheet faded out was never shown (#191). A debug build
puts "Open debugger to view warnings" over the tab bar whenever the app logs a
warning, and the toast takes the taps meant for the tabs, so the runner starts
Metro with `EXPO_PUBLIC_E2E=1` and `app/index.ts` then tells LogBox to ignore
warnings; they still reach `logs/metro.log`.

A busy CI simulator drops taps that land before a screen takes them (the
iPhone simulator holds a CI Mac's load average past 300), so each step that
opens another screen goes through ci-tools' `ci-tools/tap-until.yaml`: tap
until the next screen shows, again only while the tapped thing still shows, so
a real failure still fails. `native-e2e` copies ci-tools' shared steps into
`maestro/ci-tools/` for each run; Git ignores the copy.

**On the iOS simulator**: `npx sabeel-ci native-e2e --ios` (macOS) builds the
debug app for the simulator with `sabeel-ci native-build ios` (a prebuild
scoped to iOS, the committed `Podfile.lock`, `xcodebuild` for
`iphonesimulator`), boots the iPhone simulator it built for, installs the app
and runs the same flows. Each flow
names its app `appId: ${APP_ID}`, which `native-e2e` sets to the build it
installed, since the Android and iOS builds differ (`npx sabeel-ci check-app`
fails a flow that names its own). The flows find the dev sign-in row by its
heading, "Dev sign-in (emulator only)" (testID `dev-sign-in`), the same in every
Sabeel app. On iOS a pressable card's texts are one accessibility label and
Maestro matches a label whole, so texts inside a card or a row are matched as
part of one (`"Fundraising 2026[\s\S]*"`).

**A failed flow runs once more, on its own,** before the run fails, along
with any flow a run that ended early never reached. A tap that lost a race
with an animation, a debug build that died in React Native's
`MountingCoordinator::pullTransaction` as it loaded from Metro, or Maestro's
iOS driver losing an element passes then: the run passes and names the flow
flaky (`shots/native/flaky.txt`, and a warning on the GitHub job). A broken
screen fails both times. The second try's report and screens are
`report-retry.xml` and `retry/`; the first try's logcat is
`logs/logcat-first-try.txt`, and Maestro's view of the screen is kept from
each failure (`logs/hierarchy-at-first-failure.json`,
`logs/hierarchy-at-failure.json`), the labels to match against. A flaky
flow is a flow to fix, not one to leave: wait for what the tap needs
(`ci-tools/tap-until.yaml`) rather than adding retries inside it.

The **Native** workflow runs the same command on GitHub's emulator
(`sabeel-ci ci-avd`) on every main push, every pull request to main, and by
hand, and keeps `shots/native/` as the `native-<sha>` artifact. Its `ios` job
runs `--ios` on a macOS runner on every main push, which is the release gate
(`release --ship` refuses a commit whose iPhone flows did not pass), and on a
pull request only when a native dependency moved or it has the `ios` label;
it keeps the same folder as `native-ios-<sha>`. A release's own pull request
and a documentation-only one run neither. To try one flow on one phone:

```sh
gh workflow run native.yml --ref <branch> -f platform=ios -f flows=maestro/board.yaml
```

### The iPhone app on Linux

The Native workflow's iPhone debug build runs on an iPhone simulator on this
machine, through x86Sim (Apple's iOS runtime translated to x86-64, drawn on
the CPU), as the phone `sabeel` that every app shares. It is for seeing
and driving a change on an iPhone while it is written: rich text, pickers, the
share sheet, a notification banner, the lock screen, text size. The iPhone
flows on main stay the release gate, and a real phone still decides what only a
real phone can (APNs delivery, the camera, a release's signing).
`sabeel-ci`'s README, "An iPhone on Linux", has the install, the commands, the
measured timings, the resources it holds up and where it differs from a phone;
this section is what is specific to Kanban.

```mermaid
flowchart LR
  CI["Native workflow<br/>native-ios-app-&lt;sha&gt;"] -- "iphone-linux app" --> P
  subgraph host["This machine"]
    P["x86Sim phone sabeel<br/>com.sabeelinstitute.kanban"]
    M["Metro :8081<br/>EXPO_PUBLIC_USE_EMULATORS=1"]
    E["Firebase emulators<br/>127.0.0.1, this checkout's block"]
    W["web dev server<br/>seeds through a browser"]
  end
  P -- JavaScript --> M
  P -- "Firestore, Auth, Functions, Storage" --> E
  W -- seed --> E
```

```sh
npx sabeel-ci iphone-linux doctor        # x86sim, the phone, nothing heavy beside it
npx sabeel-ci iphone-linux start         # boots the phone unless it runs (30 to 45 s)
npx sabeel-ci iphone-linux app           # HEAD's debug app, from Native's artifact, installed, or:
npx sabeel-ci iphone-linux build         # built here and installed (only a native change needs it)
scripts/dev.sh ios                       # on Linux: doctor, then emulators + web + seed + Metro
x86sim --phone sabeel launch com.sabeelinstitute.kanban
npx sabeel-ci iphone-linux tap faisal --then Overview    # the dev sign-in row
```

`iphone-linux app` takes the artifact of a commit whose iOS job ran: a main
push, or a pull request with the `ios` label or a moved native dependency
(`--sha` names another). The app is a debug build, so it loads its JavaScript
from Metro: any build of the same native layer will do, and a JavaScript change
needs no new build (fast refresh took 1.5 s on the phone). A change to native
code or a native package needs the next Native run's artifact.

What is Kanban's here:

- **The app reaches the emulators at `127.0.0.1`** (`EMULATOR_HOST` in
  `app/src/env.ts`: only Android uses `10.0.2.2`), so nothing needs forwarding.
- **Re-seeding signs the phone out.** `scripts/dev.sh ios` wipes the
  emulators, so the saved session names an account the Auth emulator no longer
  holds, and a relaunched app shows the sign-in screen: tap `faisal` again.
  Nothing needs reinstalling (observed on the phone). Only an install clears
  the app's own data: `x86sim --phone sabeel uninstall com.sabeelinstitute.kanban`, then
  `iphone-linux app`'s `.app` again (33 s).
- **Deep links** are `sabeelkanban:///c/<card id>` and `sabeelkanban:///b/<board
  id>` (`app/src/links.ts`), through `iphone-linux open <url> --ready Overview`:
  a link sent while the JavaScript loads is dropped. An unknown card shows
  "Card unavailable".
- **The https links on Android's debug build**: its package is not in
  `assetlinks.json`, so Android never verifies it. Say yes by hand, then open
  one: `adb shell pm set-app-links --package com.sabeelinstitute.kanban.debug 1
  sabeel-institute-kanban.web.app`, `adb shell am start -a
  android.intent.action.VIEW -d https://sabeel-institute-kanban.web.app/c/<card id>`.
- **A push banner**: `x86sim --phone sabeel push com.sabeelinstitute.kanban payload.json`
  with the shape `functions/src/apns.ts` sends, `{"aps":{"alert":{"title":
  "...","body":"..."},"sound":"default"},"body":{"type":"mention","boardId":
  "<board id>","cardId":"<card id>"}}`. A card is a top-level `cards/<id>`
  document with a `boardId` field, not under its board. Send it with the app
  in the background (`x86sim --phone sabeel press home`), wait two seconds, and tap the
  banner (at (201, 92) in points; `x86sim tap X Y` takes pixels, three to a
  point): the card opens in half a second, or in 14 s from a
  stopped app. The debug build is unsigned, so it has no `aps-environment`
  and registers no push token: "Notifications are not enabled" and a LogBox
  toast about it are the build, not the app (`iphone-linux dismiss-toasts`).
- **Attachments**: `x86sim --phone sabeel documents add` and `x86sim --phone sabeel addmedia` put a
  document and a photo where the pickers find them. The pickers and the share
  sheet are other processes and take about ten and thirty seconds to draw the
  first time: wait for their text. The camera aborts the app on a simulator
  (it has none). #191 (pickers started from the "Where from?" sheet) and #193
  (the shared file's name) were found this way.
- **Rich text**: the editor's content and the mention popover are not in
  `x86sim --phone sabeel snapshot`; assert the stored result in the emulator, and look at a
  screenshot.
- **Text size and appearance**: `x86sim --phone sabeel env --content-size
  accessibility-extra-extra-extra-large` (#192 was found with it);
  `--appearance dark` changes nothing, the app is one light theme.
- **A lost connection**: pause the emulator the app talks to by pid, never by
  pattern: `npx sabeel-ci listeners firestore` names it, then `kill -STOP <pid>` and `kill -CONT <pid>`. A write shows at once, as it does
  offline, and the server has it three seconds after the resume.

### Screenshots for the user manual

Different job, different script. `screens-e2e.mjs` asserts; this one only
produces the images `docs/USER-MANUAL.md` embeds, at the two sizes
`npx sabeel-ci render-manual` lays out for:

```sh
scripts/dev.sh web              # emulators + web + seed, and WAIT for the seed
node scripts/manual-shots.mjs   # every image → docs/manual/img/
node scripts/manual-shots.mjs stats search   # or just the ones that changed
npx sabeel-ci render-manual     # rebuild docs/USER-MANUAL.pdf (needs uv and google-chrome)
```

It covers **every** image the manual uses except `pending.png`, which needs an
account that has signed in and not been approved — and the dev seed approves
everyone it creates. Cover new screens here when you add them: an image with no
generator is an image that quietly goes stale, which is exactly what happened to
`search-*` when only six of the twenty were covered.

**Native is a separate check** — web is not evidence about native rendering. To
look at the real Android app against seeded data:

```sh
npm run dev:android           # debug build, emulator-backed (dev sign-in row)
npx sabeel-ci emulator shot NAME
```

Two traps that cost time here: a debug build loads its JS **from Metro at
launch**, so `EXPO_PUBLIC_USE_EMULATORS` must be set when Metro starts and Metro
must be restarted with `--clear` after config changes; and `expo run:android`
printing BUILD SUCCESSFUL is **not** proof the APK installed (if the shared AVD
drops mid-run, a stale build stays on the device). Confirm with
`adb shell dumpsys package com.sabeelinstitute.kanban.debug | grep versionName` before
trusting a native screenshot.

### The help films

More → Help plays short narrated films of the app at work, one per thing
people do in it, each made twice: at a phone's 390 px (touches drawn as
ripples) and at a computer's 1440 px (the pointer drawn as a dot that travels
to what it clicks). The list is `HELP_VIDEOS` in `@sabeel/shared`;
`scripts/tutorials/tutorials.mjs` scripts each one: who it signs in as, where
it starts, and for every step the line said and what is done while it is
said. ci-tools narrates, records, encodes and publishes them (its README,
"Help films", has how, and which steps run alone on this machine);
`scripts/tutorials/films.mjs` holds what is Kanban's own, and ci-tools
refuses to film while it and the list disagree.

```sh
S=/tmp/help-films                                   # anywhere outside the repo
npx sabeel-ci films tts --wav $S/wav                # the narration, alone on the machine
npx sabeel-ci films asr --wav $S/wav                # checked, alone too
scripts/dev.sh web                                  # emulators + dev server + the accounts
npx sabeel-ci films record --wav $S/wav --out $S/films [--only id,id] [--variant phone]
npx sabeel-ci films publish --from $S/films         # every film and the AI-assistant films, or none
```

- **Write the lines the way a colleague talks you through a screen**: whole
  sentences, "you", contractions, and the reason where it helps. Never
  labels read out in a row. Read a new line aloud before rendering it.
- **The dev server, never an export.** An export draws no dev sign-in row,
  which every film signs in through off camera; `films record` stops when
  the `web` port is not the dev server against the emulators. Edit nothing
  under `app/` while it films: the dev server reloads the page on every
  change.
- **A fresh world per film** (`world.mjs`): Firestore emptied and written
  afresh with the Admin SDK (five boards, two of them programs with the
  same lanes, for the lanes, details and overview films; labels, comments, a
  year of Stats; Amina waiting for approval) and the accounts' claims reset,
  so what one film changes is not in the next. Each world gives its boards
  and cards fresh ids, and a film opens them through the world (`start: (w)
  => w.card(...)`): emptying Firestore starts `onCardDeleted` for every old
  card, and one that ran after the new world was written deleted the new
  card of the same id. The accounts are the ones `scripts/dev.sh web`'s seed
  makes; Auth keeps them across worlds.
- **Kanban's own moves** for a script (`films.mjs` `helpers`): `card`,
  `editor`, `person`, `devSignIn`, `inDays`, and `key`/`unkey`, a key to the
  overview's marks drawn over the screen in the app's colours.
- **Publishing.** The films are not in git and do not ship with the app.
  `films publish` deploys them to their own Hosting site, `HELP_FILMS_ORIGIN`
  (`sabeel-kanban-help`, ci-tools.json `films.publish.firebase`; a shared
  test holds the two together), in one deploy that replaces the site. The
  site sends `Access-Control-Allow-Origin: *`, which the website's caption
  track needs, and answers range requests, which an iPhone's player needs.
  Deploy Web never touches it.

Re-record a film, and publish, whenever a screen it shows changes.

**The AI-assistant films** (`AGENT_FILMS`, played in More → Help →
Connecting an AI assistant above each assistant's steps) are not recorded
here: they are screen recordings of connecting Claude at
claude.ai and ChatGPT at chatgpt.com, edited by hand with ffmpeg. Each is cut
to the connecting, cropped to the page (no tabs, bookmarks or taskbar), with
every name, account, recent chat and other connector blurred and the steps
written on screen, silent, one computer cut, no captions: H.264 High at level
4.1, `-tune animation -preset slower -crf 24`, 24 frames a second. They sit
beside the others on the films' site, as `<id>.mp4`, and `films publish`
takes them with the set (the films module's `extras`), so a publish needs
both files in its folder. Remake one
when either site changes the steps it shows; the steps written on the Help
page (`HelpAgentScreen.tsx`) follow the film.

## Rich text on the phones

The phones draw a comment or description with the library's native text view
and edit it in its native editor, and both read our HTML with the library's own
parsers, which are not a browser's (iOS makes `<br>` a newline only beside a
tag, Android collapses spaces). Unit tests compare our converters with our idea
of HTML; this compares them with the library's:

The check lives with the converters, in `Sabeel-Institute/app-kit`
(`scripts/richtext-conformance.mjs`), and runs from a clone of it:

```sh
npm run conformance                                                 # 20000 mixed documents
npm run build && node scripts/richtext-conformance.mjs --set plain  # shaped as people write them
```

It feeds seeded markdown through Node ports of Android's `EnrichedParser.java`
and iOS's `HtmlParser.mm` and compares, per surface, what the phone would draw
and what an unedited save in the phone editor would store with the document
the web draws. Run it whenever `react-native-enriched-html` or app-kit's
converters change; app-kit's `AGENTS.md` says how to read it. app-kit's CI
runs it on every pull request, with its own browser suite and phone flows
against a one-screen harness app on the Android emulator and the iPhone
simulator: what the editor does is proved there, once. This app's checks are
its wiring: `scripts/richtext-e2e.mjs` through Firestore, and
`maestro/board.yaml` on both phones through the card screen.

## A five-minute tour

With the emulators running and the app open:

1. Sign in as **faisal** → you land on "Waiting for approval".
2. In a terminal: `npm run grant-admin -- faisal@oursabeel.com`. **Watch the app
   un-gate by itself** — no reload, no sign-out.
3. **New board** → it starts with To Do / In Progress / Done.
4. Add a few cards. On web, drag them between columns. On Android, long-press a
   card for the "Move to…" sheet.
5. Tap a card for the detail screen: rich-text description with a toolbar (bold,
   italic, both lists, link), assignees, due date, priority, labels.
6. **Settings** on the board → add a column, add a label, add a member. Try
   deleting a column that still has cards; it refuses and says why.
7. Sign in as **sara** in a second browser (or private window), approve her under
   **People**, add her to the board, and assign her a card. Her view updates live.
8. **My work** → everything assigned to you across every board, overdue first.
9. Confirm the brand palette renders correctly (the app is light-only).

## Where things live

- `docs/PRODUCT_BRIEF.md` — decisions and data model. Start here.
- `docs/PHASE_STATUS.md` — what's built, and the **deploy log**: what shipped,
  when, and what it broke.
- `docs/USER-MANUAL.md` — the guide the team reads; `USER-MANUAL.pdf` beside it.
- `docs/DEPLOY.md` — deploying, the release APK, Google Play, rollback.
- `docs/BRAND.md` — the colour authority. Read before any design decision.
- `docs/INHERITED-STACK.md` — what the sibling time-tracker already paid for.
- `node_modules/@sabeel-institute/ci-tools/docs/` — the traps of this stack and the store
  decisions, shared by every Sabeel app, one file per topic.
- `TODO.md` — the console work only you can do.
