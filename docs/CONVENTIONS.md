# Releases and conventions

How a change lands, what ships with it, and how a release reaches people.

- Work ships as **numbered releases**; commit at the end of a coherent change and
  work autonomously within one. Every release gets an entry in the **deploy log**
  in `docs/PHASE_STATUS.md` (`## Deploy log`, newest first, each headed
  `### <YYYY-MM-DD> — <summary> — vX.Y.Z`), written with the version bump —
  `sabeel-ci build-aab` refuses to build without one and `sabeel-ci check-app`
  fails CI without one for app.json's version, so a missing entry fails the
  release rather than being noticed afterwards. It is the release notes (the
  release pull request and the GitHub release take their title and text from
  it) and the only record of why.
- **The user manual is part of the app.** A change to what a screen does
  or how it is used means `docs/USER-MANUAL.md` in the same change, and a
  generator for any new picture in `scripts/manual-shots.mjs`; an image with
  no generator goes stale unnoticed. A picture is retaken only when what it
  teaches changes (a new or moved control, a new step), never for a bug fix,
  cosmetic ones included, unless it showed the bug (Faisal, 2026-12-03).
  Pictures (`node scripts/manual-shots.mjs`) are taken ONCE per release, at
  the end, right before it goes to the stores (Faisal, 2026-11-16); the PDF
  (`npx sabeel-ci render-manual`, needs `uv` and `google-chrome`) is rendered
  by `npx sabeel-ci release`. `docs/PHASE_STATUS.md` § Before the next store
  release lists what is owed. The manual ends with **What's new**, the
  user-facing changes of each release in plain words, newest first: every
  release adds its entry with its deploy-log entry. Never let the manual lag
  a release.
- **So are the help films** (More → Help): one short narrated film per thing
  people do, in a phone cut and a computer cut, listed once in `HELP_VIDEOS`
  (`@sabeel/shared`) and scripted in `scripts/tutorials/tutorials.mjs`. A
  change to what a film teaches means re-recording that film and publishing
  the set, never a bug fix unless the film showed the bug (Faisal,
  2026-12-03) (`docs/DEV-TOOLING.md`, "The help films"). The films live on their
  own public Hosting site, never in git, and show the guide world only — no
  real board, card or person. Their narration is a colleague talking you
  through the screen, never labels read out. Films are recorded ONCE per
  release, at the end, right before it goes to the stores, never per change
  (Faisal, 2026-11-16). Until then a change lists each film whose screen it
  moves, and each film it needs, in `docs/PHASE_STATUS.md` § Before the next
  store release; re-record from that list, and take each film off once the set
  is published with it.
- Before ANY significant install (global/system/major framework), ask first;
  routine project-local npm deps of the locked stack are fine.
- All repo artifacts (docs, plans, protocols) live in this repo.
- **Shipping to users needs Faisal's go-ahead; merging does not** (2026-12-03).
  Once what a change does has been decided, the agent merges its pull request
  when CI is green, here, in app-kit and in ci-tools, and may open and merge the
  release pull request too. It stops before `npx sabeel-ci release --ship`, the
  web deploy, TestFlight and any backend deploy, and **shows him what is
  ready**. Once he says go, ship **every** surface in one batch; never ask
  platform by platform. The gate exists because a release is only reversible
  *forwards*, through another release. The surfaces are **the backend when it
  changed, web hosting, the APK on the GitHub release, Play internal testing and
  TestFlight** — `docs/DEPLOY.md` § Shipping a release has the order, and the
  order matters: **merge into `main` first**, by pull request (a GitHub Release
  cannot attach to an unmerged commit), and **build the artifacts after the last
  commit** or they stamp a superseded hash onto the sign-in screen. Releases go
  in two steps, because main takes changes only by pull request: `npx sabeel-ci
  release X.Y.Z --notes <entry>` writes the version and the iOS build number,
  moves the manual's version line and renders its PDF, adds the deploy-log entry
  (`<entry>`, heading first) and opens the release pull request; once it is
  merged and Faisal says go, `npx sabeel-ci release --ship` on main publishes
  the bundle CI built from that commit to Play internal testing (the Publish
  Android workflow), cold-starts the universal APK Play signs from it on the AVD
  (`sabeel-ci play-apk`, `sabeel-ci check-release`), and last creates the GitHub
  release `vX.Y.Z` with that APK and the manual, which creates the tag; it
  builds and signs nothing locally, and it first refuses a commit whose iPhone
  flows did not pass on main (the Native workflow). It prints the two runs that put the same
  commit on the web (`gh workflow run web-deploy.yml -f build_run_id=<the Web
  run> -f deploy=true`) and on iPhones (`gh workflow run ios.yml --ref vX.Y.Z -f
  testflight=true`). **Never hand-bump versions.** Store decisions — tracks,
  testers, App Review — are `docs/STORE-RELEASE.md`.
- **Android ships through Google Play** (decided 2026-08-02), release-signed:
  internal testing, to the account-wide "Sabeel staff" email list
  (`docs/DEPLOY.md` § Testers), and that is the destination: only the LMS goes
  to production (decided 2026-10-29, `docs/STORE-RELEASE.md`).
  `npx sabeel-ci release --ship` publishes the Android workflow's bundle
  through the Publish Android workflow; on this machine, `npm run build:aab`
  (`sabeel-ci build-aab`) builds a bundle and `npx sabeel-ci publish-play
  --internal` uploads it — through the Play Developer API, so it
  needs no browser, with the key `~/keys/sabeel-play-publisher.json` (or
  `PLAY_KEY`). `publish-play --check` proves every gate and the Play permission
  without uploading anything. Play Console is still required for the things the
  API cannot do: granting permissions, testers, and reading the app-signing
  fingerprints. Play wants an **AAB**, not APKs: one artifact carrying every
  ABI, from which Play generates per-device splits. The `splits` block in
  `app/android/app/build.gradle` therefore switches itself **off** for bundle
  tasks — both on at once fails with *"Multiple shrunk-resources files found"*.
  `sabeel-ci build-aab` holds every gate: store-legal version, a deploy-log
  entry that exists *before* the build, the native Sentry DSN
  (`EXPO_PUBLIC_SENTRY_DSN_NATIVE` in `app/.env.local`) and token
  (`app/.env.sentry-build-plugin`), and a signature that is not the debug
  key; `publish-play` completes a release only once Play signs the installed
  APKs with `ci-tools.json`'s `release.appSigningCertificate`.
- **Signing: the upload key lives outside the repo**, with a copy in the vault;
  a missing one is restored from there, never generated (`docs/SECRETS.md`).
  `signingConfigs.release` reads `~/.config/sabeel-kanban/keystore.properties`,
  or the file `SABEEL_KEYSTORE_PROPERTIES` names (as `sabeel-ci ci-platform`
  sets it in CI). Absent it, Gradle refuses to package a release build: it
  fails closed and never falls back to the debug keystore committed to this
  **public** repo. **Play App Signing re-signs with Google's own key**, so
  the SHA-1 that matters for Google Sign-In on a Play install is under Play
  Console → App integrity → *App signing key certificate*, NOT the upload key's.
  Both belong in Firebase; miss the former and sign-in fails with
  `DEVELOPER_ERROR` for Play users only, while local builds work.
- **Android distribution:** testers install through Play internal testing.
  `npx sabeel-ci release --ship` attaches the universal APK Play generated from
  the release's bundle (`sabeel-institute-kanban-universal.apk`) and the
  manual to the versioned Institute repository release, never to a personal
  website. That APK carries Google's app signing key, as Play installs do, so
  either updates the other. v0.12.2's APKs carry the upload key: a phone with
  one uninstalls it once.
- **Never `git add` a binary.** APKs belong in GitHub Release assets.
- **Publisher checks must not upload.** Use `npx sabeel-ci publish-play
  --check` and `npx sabeel-ci release X.Y.Z --dry-run` when verifying the
  publishing gates.
