# Sabeel Institute Kanban: rules for agents

A kanban board app for Sabeel Institute, a small nonprofit: fewer than fifty
colleagues, in production, in place of ClickUp. One Expo codebase (`app/`) for
Android, iPhone and web; Firebase (`functions/`, Firestore, Storage) behind it;
shared types and rules in `packages/shared`. Faisal is the developer; the staff
are its admins and board owners.

These rules always hold. The rest is in `docs/`, one file per kind of job:
**read the file for your job before you start it.**

## Read first

| Before you | Read |
|---|---|
| Change what the product does, or who may do it | `docs/INVARIANTS.md` (its section), `docs/PERMISSIONS.md`, `docs/PRODUCT_BRIEF.md` |
| Touch descriptions, comments, notes, or the server for agents | `docs/RICH-TEXT-AND-AGENTS.md` |
| Draw or change a screen | `docs/INTERFACE.md`, `docs/BRAND.md` |
| Write a query, a form, a trigger or a server write | `docs/STATE-AND-DATA.md` |
| Run, build or test anything | `docs/DEVELOPING.md` |
| Write a test, or say that something works | `docs/VERIFYING.md` |
| Debug anything on this stack (Expo, react-native-web, Firebase, push, builds, emulators) | `node_modules/@sabeel-institute/ci-tools/docs/README.md`, then the one guide it names |
| Change sign-in, accounts, what people post, privacy or signing | `node_modules/@sabeel-institute/ci-tools/docs/stores/decisions.md`, `docs/STORE-RELEASE.md` |
| Land a change, write the manual, cut a release | `docs/CONVENTIONS.md`; then `docs/DEPLOY.md`; iPhone: `docs/IOS-BUILD.md` |
| Use a script, or set up a machine | `docs/DEV-TOOLING.md` |
| Handle a key or a password | `docs/SECRETS.md` |
| Ask what is done, decided or left | `docs/PHASE_STATUS.md`, `TODO.md` |

## This repository is public

- **Nothing about the nonprofit's real data or people goes in**, in code, docs,
  comments or commit messages: no real names or addresses (the fixtures are
  `faisal`, `sara`, `omar`), no board or card contents, **no production
  figures**. Pictures come from the emulator seed, never a real session.
- **Never ask for, accept or echo a real key, DSN or token in chat, and never
  hardcode one.** Give Faisal the exact `firebase functions:secrets:set NAME`
  command.
- Production holds the staff's real boards. Test on the emulators. `npx expo
  start --web` alone points at **production**: use `npm run dev:web`.

## What must stay true

One line each; `docs/INVARIANTS.md` has the whole of each, with why. Do not
change one silently.

- **Restraint is the feature.** No dashboards, integrations, automations,
  alternate board views or time tracking. In doubt, leave it out and ask.
- Phone-first: every feature ships with a phone design. No limit on boards.
- Boards archive, never hard-delete. Cards are deleted only by the board's owners
  and admins.
- The team is in Houston: `ORG_TIMEZONE` is `America/Chicago`.
- **Authority is two independent things:** an org role, and ownership of one
  board. `docs/PERMISSIONS.md` is the only full table. Ownership is always
  checked with membership; members change only through callables.
- Sign-in is `@oursabeel.com` and an admin's approval, checked on the server. The
  password door is one address, and a member.
- The institute's rules are agreed to before any board; reports go by email.
- Assignees and subscribers must be board members: both lists grant read.
- A label is the institute's (admins) or one board's own (`boardId`).
- Every lane question goes through `packages/shared/src/lanes.ts`. A finished
  parent never has an open child. A board without lanes looks as it always did.
- Board details go through `boardFields.ts` and `boardExtras`; a link opens only
  through `safeLink`.
- Board notes are saved at the version they were read at, never over a newer one.
- Attachments: the document is the authorization, files are write-once, and
  every download is a short-lived signed link. Never `getDownloadURL()`.
- Anything that writes a board stamps who did it.
- Rich text is five elements of markdown the user never sees. An agent's text
  goes through `fromAgentMarkdown`.
- **People's agents stay connected across every change** to the MCP server; a
  tool's name, inputs or description changes only on purpose.

## Writing code

- **Scale decides the design:** a few dozen people, now and then. Where a simple
  approach with a reasonable compromise exists, propose it and ask.
- One rule, one place: what the app and the functions both decide lives in
  `@sabeel/shared`.
- Live reads go through `useLiveQuery`/`useLiveDoc`, and have three states:
  never draw "none" for "could not find out".
- A text draft belongs to the component that owns the field, never the screen. An
  editor closes only once its write has landed.
- Card order is a fractional rank; a move is one write.
- An ordinary action is an icon with a label for screen readers, in a 44 × 44
  box; a destructive one asks first; Back is always the arrow.
- Brand colours are fixed, through theme tokens, one light theme.
- `app/android/` is hand-edited, `app/ios/` is generated: `expo prebuild` always
  with `--platform ios`. The version is `expo.version`, never bumped by hand.
- Rich text and the agents' sign-in are app-kit's; CI, release and device
  tooling is ci-tools'. Change them there by pull request, then move the pin.
  `.github/workflows/` is rendered: never edit it here.
- What is learned about the stack goes into ci-tools' guides, in the same batch
  as the fix; what is true only here, into `docs/`.
- The user manual changes with the screen it describes. Never `git add` a
  binary.

## Proving it

- **Never say a screen works because the code looks right.** Look at a rendered,
  signed-in screenshot, in every state a person will meet.
- **Break every new check once and watch it fail.** An absence check needs a
  positive signal first.
- **The browser is the default place to check** (`npm run test:screens`,
  `scripts/e2e-all.sh`). The emulator and the simulator are for what a browser
  cannot show: rich text on phones, native layout, keyboard, gestures, push.
- **Never match a process by pattern**, to kill it or to wait for it: use a pid,
  a file, or `npx sabeel-ci listeners`.
- **One phone at a time on this machine**, started with `npx sabeel-ci
  emulator` or `iphone-linux`. What runs may be another session's: ask first.

Before pushing a branch:

```sh
npx sabeel-ci check-app && npm run lint && npm run typecheck && npm run knip \
  && npm test && npm run test:emulator && npm run test:screens
```

## Landing and shipping

- **`main` takes pull requests only.** Once what a change does is decided, merge
  it when CI is green, the release pull request included.
- **Shipping to people waits for Faisal's go-ahead**: `npx sabeel-ci release
  --ship`, the web and backend deploys, TestFlight. Show him what is ready; then
  ship every surface in one batch. Nothing deploys on its own.
- Ask before a significant install (global, system, a major framework).
- **Yours:** code, rules, indexes, tests, emulator runs, CI, click-by-click
  checklists for a console, reading pasted logs.
- **Faisal's:** third-party consoles, OAuth and signing registrations, anything
  with a production secret. It is tracked in `TODO.md`; keep it current.
