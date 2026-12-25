# Sabeel Institute Kanban — Working Rules for Claude

## What this project is

A kanban board application for Sabeel Institute (small nonprofit, <50 internal
users), replacing ClickUp. Faisal is the developer; the nonprofit's staff are the
admins and board owners in the app. **The phases are finished and the app is in
production.**

Source of truth: `docs/PRODUCT_BRIEF.md` (decisions & data model),
`docs/PERMISSIONS.md` (who can do what), `docs/PHASE_STATUS.md` (live build
status and the deploy log).

**CI, release and device tooling is shared**: the `Sabeel-Institute/ci-tools`
package, pinned to a commit in `package-lock.json` and run as `npx sabeel-ci
<command>` (its README lists them). What differs for this app is said once, in
`ci-tools.json`. The workflows in `.github/workflows/` are rendered from it
(`npx sabeel-ci workflows`), never edited here, and `npx sabeel-ci check-app`
(in CI) fails on drift and on anything else ci-tools assumes of the app. A
change to a shared tool lands in ci-tools by pull request; this repo then moves
its pin (`npm install --save-dev github:Sabeel-Institute/ci-tools#<commit>`)
and re-renders.

## Stack knowledge lives in a shared skill, not here

Recurring traps of this stack live in the **`expo-firebase-stack` skill** —
`../agent-skills/skills/expo-firebase-stack/`, a clone of the **PUBLIC** repo
`faisal-shah/agent-skills`.
`docs/STACK-GOTCHAS.md` is a stub for that reason: a stub cannot drift.

**The boundary is one question: would this be true for a different company on
the same stack?** Yes → the skill. No → this file. Nothing naming this project
goes into the skill.

Its closing section, **"How this stack fools you"**, is the one to read *before*
debugging anything subtle. The recurring shape is that **failures imitate
success**: APIs that run and do nothing (`Keyboard` events under edge-to-edge,
RNW's unthemeable `Switch`, a stale `EXPO_PUBLIC_*` in the Metro cache),
verification steps that counterfeit the result, a green web suite that says
nothing about a native layout bug, and resources that report "deployed" while
not working. **Prove the mechanism ran before concluding a fix was insufficient,
re-test without touching anything, and reproduce on the surface that is actually
broken.**

When something here costs real time, **write the entry into the skill** —
symptom-first — in the same batch as the fix, not only into a commit message.

The skill also carries `tools/bootstrap-linux.sh`, which installs this whole
toolchain on a fresh machine under `$HOME` with no root, and `tools/check-host.sh`.
See `docs/DEV-TOOLING.md`.

Sibling project `../sabeel-institute-time-tracker/` is the reference
implementation for every convention here — read its files directly rather than
trusting a summary when the details matter. `docs/INHERITED-STACK.md` records
what carries over and, more importantly, what was learned the hard way there.

---

# Product invariants

Do not silently change any of these.

## Scope and shape

- **Restraint is the feature.** They left ClickUp because of interface bloat. No
  dashboards, integrations, automations, alternate board views, or time tracking.
  Lanes (below) are part of the one board view, not another, and a board that
  does not switch them on looks and behaves exactly as it would without them.
  The overview (below) is the one cross-board summary, and it is a list of
  boards, not a dashboard: no charts or figures, no settings, and nobody who
  is on no board with lanes ever sees it. A board's notes (below) are one
  page per board, not a wiki: no second page, no folders.
  Every addition must justify itself against "does the team actually use this?" —
  when in doubt, leave it out and ask.
- **No board limit**, anywhere in the model, UI, or rules — the 5-board cap was a
  reason they're leaving.
- **Phone-first, not phone-compatible.** The mobile board is its own layout (one
  column at a time, swipe between columns), not a squeezed desktop board. Every
  feature ships with a phone design.
- **No WIP limits, no card start dates.** Both considered, both declined.
- **Boards archive, never hard-delete. Cards can be deleted, but only by that
  board's owners and admins** — members archive.
- **The team is in Houston — `ORG_TIMEZONE` is `America/Chicago`.** It shipped as
  `America/New_York` and nothing surfaced it: due dates are all-day strings, so
  the only symptoms were cards turning overdue an hour early and the due-soon
  reminder firing at 07:00 local. Do not "align" it with the sibling
  time-tracker — that project has no org timezone at all, by design, because it
  buckets each entry in the timezone where the work happened.

## Authority is TWO independent things

Changed 2026-08-16, replacing three org roles alone. An **org role** — admin /
organizer / member — and **ownership of one board**, a `boardOwnerUids` array on
the board document. They are orthogonal: a plain member can own a board, an
organizer can own none.

`organizer` grants EXACTLY ONE thing, creating a board (cloning one, `cloneBoard`,
is creating one); label curation and Stats are admin-only; **only an admin sees a board they were not added to**. Everything
about one board — settings, columns, membership, ownership, archiving,
permanently deleting a card, deleting anyone's comment — is its owners plus
admins. `docs/PERMISSIONS.md` is the full statement; **do not restate the table
anywhere else.**

Three things that are load-bearing rather than tidy:

- **The creator is protected.** Only an admin may take `createdBy` out of
  `boardOwnerUids`, including on their own behalf — and the rule is phrased on
  the CHANGE, so a board whose creator an admin already demoted stays editable,
  which a value-shaped rule would have bricked. It checks BOTH lists, because
  authority is `member AND owner` and nothing makes the two move together.
- **Ownership is always checked WITH membership**, never alone, which is what
  lets the rules skip a `boardOwnerUids ⊆ memberUids` subset check. The subset
  does hold — `removeBoardMember` clears both — but it holds because that code is
  right, and rules cannot check an Admin SDK batch; a subset RULE would turn any
  lapse there, or any restore predating the shape, into a board that bounces the
  next client write. The pairing makes the same lapse inert instead.
- **`memberUids` and `memberProfiles` NEVER change from a client**, admins
  included: both directions are callables. Removal belongs to one because it
  clears assignments and subscriptions in the same batch — without that a board
  write could strand both, leaving a removed person read access through the card
  rule's assignee arm. Adding became one on 2026-08-20 because it did not work:
  rules let only admins `list` users, so a non-admin owner had nothing to pick
  from though the write was permitted. The server now supplies the profile too,
  which is the only way to stop an owner writing an arbitrary name against a uid.

And **board create REQUIRES `boardOwnerUids == [creator]`**, which turns "an app
too old to know about ownership made a board only an admin can manage" from
silent and permanent into a loud failure.

**Sign-in is restricted to `@oursabeel.com` AND still needs admin approval.** The
domain check is server-side — the client `hd` hint is UX, not a boundary. Since
2026-10-15 it is held at the door too: the project is on Identity Platform, and
the blocking `beforeSignUp` refuses every client sign-up but a colleague's first
Google sign-in on the domain; `onUserCreate` stays as the second lock.

**The password door is ONE address, and that one is a member** (Faisal,
2026-10-15: "should only accept that one email"; "Just a member."). It exists
for the store reviewers' account and nothing in the app says so: a plain **Sign
in with email**. `beforeSignIn` refuses a password sign-in for any other
address; `isSignedIn()` in firestore.rules and `isActive()` in storage.rules
give such a session nothing; a password session for the one address acts as a
member whatever its claims (`sessionAccess`, `role()`, `actorOf` — no callable
reads `auth.token` itself, `actor.test.ts` scans for it); and `setUserAccess`
refuses another role for a password-only account. The address is one constant,
`PASSWORD_SIGN_IN_EMAIL`, restated in both rule files and held to it by
`passwordDoor.test.ts`. It is public on purpose (`docs/STORE-RELEASE.md`
§ 3, The review account): do not hide it behind a claim.

**The institute's rules stand in front of every board, and reports belong to
the server** (Faisal, 2026-10-16; `docs/STORE-RELEASE.md` § 4). An active
account whose user document lacks the current `RULES_VERSION` gets
`RulesScreen` INSTEAD of the signed-in app, so nothing that can post is
mounted; only the `acceptRules` callable writes `rulesVersion` and
`rulesAcceptedAt`, which `firestore.rules` keeps out of the self-writable list.
Change what the rules mean and raise `RULES_VERSION` in the same commit; a
rewording that keeps the meaning keeps the version.
**Report a problem** stores `reports/{id}` and emails it from
`apps-noreply@oursabeel.com` by keyless domain-wide delegation (`gmail.ts`); no
client reads or writes `reports`, nothing in the app lists them, and a failed
send is recorded, never retried. No blocking between members: an admin
disabling the account is the block, by decision.

## Assignees, subscriptions and labels

- **Assignees must be board members**, rules-enforced. This is what makes the
  cross-board "My Work" collection-group query legal without a parent lookup —
  breaking it breaks My Work's security model.
- **Subscribing to a card means hearing about EVERYTHING on it** (Faisal,
  2026-11-02, widening the comments-only subscriptions of 2026-07-28): every
  comment and every change its history records. The creator starts subscribed;
  assignees hear the same without being written into `subscriberUids`. What
  keeps that from being noise is the BURST: change notices collect in
  `pendingNotices/{cardId}` and go out once the card has been quiet for two
  minutes, so a run of saves chimes once. Never send a change notice from the
  write itself. `docs/PRODUCT_BRIEF.md` § Notifications is the full statement,
  column watching included.
  **`subscriberUids` is a grant of READ** — the card read rule has a subscriber
  arm so the cross-board query needs no per-row board lookup — so it carries
  every constraint `assigneeUids` does: members only, cleared by
  `removeBoardMember` and filtered on a cross-board move. A copy carries only
  the person who made it, like any new card. A clone's cards carry the cloner
  only if the Clone sheet's bell is on, and it starts OFF (Faisal, 2026-11-14):
  a template can hold hundreds of cards.
- **Labels come in two scopes, and `boardId` is the whole difference** (Faisal,
  2026-11-07, after the org-wide set of 2026-07-27). One `labels/{id}`
  collection. A label with no `boardId` is an **institute label**: on every
  board, added, renamed, recoloured and deleted by **admins only, and only in
  More → Labels**; on a board it is listed and locked, admins included. A label
  with a `boardId` is that **board's own**: shown only there, and anyone on that
  board adds, renames, recolours or deletes it (the card's `+` always makes one,
  for admins too). `boardId` never changes once written. A cross-board move or
  copy **carries institute labels and leaves the source board's own behind**,
  and the panel names them first; it waits for the label list, because "not
  loaded" would carry the board's own along, and it keeps an id it does not
  know, because that list can be a cached snapshot missing a label made since
  (`labelIdsAfterBoardChange`). Every active
  account reads every label, because My Work and Search are cross-board; pickers
  offer only institute labels and your boards' own. Deleting is a callable that
  strips the id from every card first and only then removes the document, and
  it asks the label's scope who may. A COLLECTION rather than an array on a
  config doc: concurrent creates are the normal case, and an array field would
  lose writes. Uniqueness is case-insensitive, within what one board shows, and
  client-checked only: a simultaneous double-create, and an institute label
  added under a name a board already uses, are accepted residuals. So is "a
  board's own label is only on its own cards": rules cannot look inside
  `labelIds`, so it holds because the app keeps it, and a build from before
  board labels does not: 0.17.0 raised the version floor to itself, which a
  phone before 0.13.1 and a web tab opened before 0.17.0 never read. The
  existing labels became board labels in a maintenance window
  (`scripts/scope-labels.mjs`), whose card writes are stamped `SYSTEM_ACTOR`:
  the card triggers stay out of those, because a card moved onto its board's
  copy of a label shows exactly what it showed before.

## Lanes and the finished column

Added 2026-11-15 (Faisal, over a concept round; `docs/PRODUCT_BRIEF.md`
§ Lanes is the full statement), so a program board can replace a tracking
spreadsheet. A board may switch on lanes as well as columns; a card records
its `laneId`. What is load-bearing:

- **Every lane question goes through `packages/shared/src/lanes.ts`**:
  `lanesLive`, `finishedColumnId`, `isFinished`, `laneOf`, `groupByLane`,
  `laneInfo`. The app and the functions hold no copy of a rule.
- **A lane id is unchecked, and a stale one is No lane.** No `laneIds` mirror,
  rules check `laneId`'s shape only and NEVER require it: a card naming a lane
  that is gone loses nothing, unlike one naming a gone column. That is what
  makes every old app inert rather than refused. Do not add a lane lookup to
  the rules or a `required` to the card.
- **The finished column exists only with live lanes**, and is read only through
  `finishedColumnId`, which falls back to the last column when the stored one
  is gone. **Every column write keeps it pinned**: `columnsPatch` takes the
  board, so the compiler names every column write, and gives a deleted finished
  column's place to the new last column, written, with the delete's
  confirmation saying which (`finishedColumnDeleteNote`). Unpinned, deleting
  Done made every card in Review finished, never late, and a later column add
  moved it again, silently. **A finished card is never late, anywhere**: the board, the card,
  the archive, My Work (under Finished), Search's Overdue and the 08:00
  reminder. A board without lanes is unchanged; never apply the rule there.
- **One invariant: a finished parent never has an open child** (Faisal's
  words, 2026-11-18), and nothing makes new open work under an archived one.
  Its faces follow; archiving a parent with open subtasks is NOT refused (a
  tree is often put away whole). **A parent card stays out of the finished
  column while it has an open subtask** (#111; Faisal, 2026-11-18: always, on every lane board, no
  setting). Open is same board, neither finished nor archived. **Nor is a
  subtask reopened while its parent is finished or archived** — taken out of
  the finished column, or restored from the archive anywhere else — until it
  is unlinked from the parent (Faisal, 2026-11-18). Both rules are
  `packages/shared/src/subtaskFinish.ts`; every move and restore path asks
  them through `allowMove` (`app/src/moveGuard.ts`), which refuses in a
  notice dialog and writes nothing: the card's column picker, a drag on
  either wide board, the selection bar's Move, Restore on the card and in the
  archive. A parent off the board (archived) is read from its document.
  Rules cannot see subtasks, so this is the app's, and a build without it
  could still do it until the version floor passes it. **Nor does a finished
  or archived parent take new open work**: adding a subtask to it, or linking
  an open card under it, is refused on the card (`subtaskAddRefusal`);
  linking a card already finished is not.
- **A lane change is history and a notice**, like a column move, except on a
  move to another board, which clears the lane and records none.
- **12 lanes at most** (`LANES_MAX`), restated in `firestore.rules`, where
  `functions/test/unit/ruleLimits.test.ts` holds the two to one number.
- **A board without lanes draws nothing new.** Every surface asks `lanesLive`
  before drawing a heading, asking for a lane, or calling a card finished.

## A board's details

Added 2026-11-15 with lanes (`docs/PRODUCT_BRIEF.md` § Details): typed fields
on Board settings → Details, read by everyone on the board, changed by its
owners and admins. `packages/shared/src/boardFields.ts` holds every rule.

- **Contents are app-kept, not rule-kept.** Rules bound `fields` and `details`
  at twenty (held to `BOARD_FIELDS_MAX` by `ruleLimits.test.ts`) and cannot look
  inside either. Every value goes through `validateDetailValue`. **Every reader
  takes the board through `boardExtras`** (`toBoard`, and `withCleanExtras` in
  each function), which drops a lane, field or value in a shape the app never
  writes: one would otherwise throw in every admin's overview and in the
  history trigger on each write to its board.
- **Every `fields` write deletes the values of fields not in it**
  (`orphanDetailIds`, against the board as just read): two owners editing at
  once could otherwise leave a value no field shows, counting against the
  rules' twenty until saving a real one is refused.
- **A link opens only through `safeLink`** (http or https), at save and again
  at tap: a `javascript:` value from another client would otherwise run.
- **A value is written by its path (`details.<id>`), and a field is removed
  with its value in one write** (`removeBoardField`), so the two cannot drift.
- **Start date and End date are the only details anything else reads**,
  through `namedFieldValue`. Nothing reads a field by its name.

## The overview

Added 2026-11-15 with lanes (`docs/PRODUCT_BRIEF.md` § Overview): one row per
board with lanes, one mark per lane, opened from an icon in the Boards header
shown only to someone it has a board for. Read-only.

- **Its rules are `packages/shared/src/overview.ts`** (which boards, the three
  orders, the grouping by lane names, the hidden list) **and its geometry is
  `app/src/overviewLayout.ts`** (`laneColumns`). The screen only draws; a
  group's heading and its rows take one `laneColumns` answer, so a name sits
  over its own mark.
- **Lane names are written in full, every lane is on screen, nothing scrolls
  sideways** (Faisal's decisions). Names are MEASURED, laid out once in the
  real font on each platform (`useMeasuredWidths`); an estimate from the
  letters was short for capitals and cut names. `laneColumns` writes them
  straight when each fits on one line, otherwise narrows the columns until the
  furthest-reaching slanted name ends inside the row and steepens the slant
  until neighbours are a line apart. The sweep holds it at every width with a
  twelve-lane board whose longest name is last (`overviewFaults` in
  `screens-e2e.mjs`, cut either way); the seed's eight-lane program puts slanted
  names in front of the phones. Do not cut names to make room.
- **Each control writes its own field** (`setOverviewSort`,
  `setOverviewReverse`): a write of both carried the other from the last
  render, and a choice made before that render put the old value back.
- **Each row listens to its own board's cards** and is not virtualised: a
  member's card read is checked against its board, which a cross-board query
  could do ten times, and a row that stops listening loses its place in "most
  overdue".
- **Per person, it stores the order and the hidden boards, nothing else**, on
  the user document, self-written; the hidden list is bounded at 500 in the
  rules (`OVERVIEW_HIDDEN_MAX`, held by `ruleLimits.test.ts`).

## A board's colour

Added 2026-11-25 (Faisal), in place of board categories, which were declined
as too much to manage: a stripe down the left edge of a board's card in the
Boards list (`docs/PRODUCT_BRIEF.md` § Board list and navigation).

- **Drawn in the Boards list only**, Archived included. Never inside the
  board, the overview, My Work or Search.
- **Stored as a key from `BOARD_COLORS`, never a hex value.** The shades are
  `palette.ts`'s, each at least 3:1 on a card (`boardColours.test.ts`), and
  `firestore.rules` restates the keys (`ruleLimits.test.ts`). Readers take it
  through `boardExtras`, so a key this build does not know draws as none.
- **The stripe is the control**, for the board's owners and admins only (the
  board update rule); press and hold on the card, the stripe included, stays
  Clone. A clone keeps the colour, and changing it is not board history.

## A board's notes

Added 2026-11-25 (Faisal, over a concept round; `docs/PRODUCT_BRIEF.md`
§ Board notes): one page of rich text per board for links, forms and
how-tos, with its own history. `packages/shared/src/boardNotes.ts` holds
what both sides decide.

- **`boards/{id}/notes/current`, never the board document.** The Boards list
  reads every board's document and every board write runs the history diff.
- **The version is the concurrency story.** Rules accept a save only at the
  stored version plus one; a refused save keeps the editor's text and offers
  Save mine / Discard mine (`NotesConflict`). Never write the page without
  the version it was read at, the agent's tool included.
- **The history is the server's** (`onBoardNotesWritten`), one version per
  sitting (`foldsIntoSitting`: same person, same way, ten minutes); a restore
  is a new version. The trigger checks the latest version in a transaction, so
  a repeated delivery adds nothing; a writer that records its own version
  (`cloneBoard`) writes it with the page.
- **Anyone on the board, and admins**, read and write them. Whether the wide
  panel is open is the person's (`notesOpenBoardIds`, bounded in the rules).
- **On a phone the notes are page 0 of the pager while the board has any**:
  every pager index there is a column index plus `offset`, and the page can
  appear or go under the person (`NarrowBoard`). The first column's left
  control is the notes icon on every board: to the page, or, with no notes
  yet, to the editor.
- **No files yet**: attachments move to Cloudflare first (Faisal). No
  notifications, not in Search, not in the board's History page.

## Attachments

Added 2026-07-26, reversing the original "no attachments" decision. Multiple
files per card, **10 MB each**, any type. **Any active member of the board may
remove one** — deliberately NOT the owner-only gate permanent card deletion uses,
because attaching the wrong file is an ordinary mistake that should not need
someone else to undo. Plain rows, no inline previews. Attach and remove are both
recorded in the card's activity log.

**Storage rules cannot read Firestore, and everything about attachments follows
from that.** Board membership is a Firestore document, so `storage.rules` can
only ask "is this an active account". Therefore: the attachment DOCUMENT is the
upload's authorization (creating it is membership-checked, and the object goes to
a path derived from ids only that create could produce); objects are
**write-once and unreadable**; every download is a short-lived **V4 signed URL**
minted by a callable that repeats the membership check. Never
`getDownloadURL()` — its token never expires, so anyone who saw a link would keep
access after leaving a board. Clients cannot update or delete an attachment: a
client delete would strand the bytes, and a delete trigger cannot name who did it.

**Two accepted residuals, both measured, neither a bug to re-fix.** A signed URL
already handed out keeps working for up to an hour after someone is removed from
a board — individual signed URLs cannot be revoked, only the signing key rotated,
which would kill every URL at once. And there is **no cap on how many files a
card may hold**: the 10 MB limit is per file, so cost is bounded only by the
budget alert. Both are fine for fewer than fifty colleagues; neither survives
contact with untrusted users.

## A board's history

Added 2026-10-29: `onBoardWritten` diffs every board write (`diffBoard`) into
`boards/{id}/activity`, which everyone on the board reads on the History page
of Board settings. **Who did it is the `updatedBy`/`updatedAt` stamp**, named
only when the write moved it. Rules refuse a board update without a new stamp naming the
writer, so builds before 0.15.0, which do not know the stamp, cannot save a
board (Faisal, 2026-11-03: "I want everyone to update"); changes they made
before then name nobody. **Anything that writes a board stamps it** — client
writes through `updateBoard`/`setBoardOwner`, the member callables with the
caller — or its change is recorded as nobody's. Names are stored on entries,
not resolved: the people a board's history is about are often no longer on
it. **The same holds for every record of what someone did** (2026-11-19): a
comment's `authorName` and a card history line's `actorName` are stored by
the server when it happens (`functions/src/names.ts`), because a reader's
lookup among the board's members calls an admin off the board, or anyone
who has left it, "Someone". Readers show the stored name first.

## Descriptions and comments are rich text

- **How an agent signs in is app-kit's** (2026-12-24, `src/assistant-sign-in`,
  its `docs/DESIGN-ASSISTANT-SIGN-IN.md`), one for the kanban and the LMS:
  registration, the page, codes, tokens. `functions/src/mcpSignIn.ts` gives it
  the kanban's words and who may connect; the tools stay here. People's agents
  hold its client ids and tokens for months, so a change must read what earlier
  versions wrote. `functions/package.json` never names app-kit: esbuild inlines
  it, and Cloud Build would have to fetch it.
- **An agent is answered in the version of the protocol it speaks**
  (`functions/src/mcpVersions.ts`, the same file in the LMS): 2026-07-28, and
  the ones before it that begin with `initialize`, which an agent may keep for
  months. `@modelcontextprotocol/server` serves them all;
  `@modelcontextprotocol/sdk` is here for the tests alone, as the client those
  agents run. Roll forward from a release that added a version, not back: an
  agent settled on it has its calls refused by code that does not know it,
  until its person starts a new conversation.
- **A tool's name, inputs and description are held by
  `functions/test/integration/mcpTools.json`.** A ChatGPT workspace shows the
  tools as its administrator last accepted them, so a change waits there for a
  refresh. Change one on purpose, rerun the test with `-u`, and say so in the
  pull request.
- **Rich text is app-kit's** (2026-12-03): the stored format, converters,
  link rules, mentions, both editors, the display and the link panel live in
  `Sabeel-Institute/app-kit` (`src/rich-text`), shared with the LMS and
  pinned by commit in `app` and `packages/shared`, which re-exports the core.
  The app hands it colours, `Sheet`, `Icon` and how to open a link through
  `RichTextProvider` (`app/src/richTextKit.tsx`). A change lands in app-kit
  by pull request, then this repo moves both pins together. Its
  `docs/DESIGN-RICH-TEXT.md` is the full statement, link rules included
  (they follow Google Docs). What follows is what this app relies on.
- **MARKDOWN, restricted to FIVE elements** (changed 2026-07-30, reversing the
  2026-07-20 plain-text decision on the explicit request that decision named).
  Bold, italic, bullet list, ordered list, link. **Nothing else** — no headings,
  code, quotes, underline, strikethrough, tables or checklists, and no images
  because attachments cover those. The vocabulary is small because the team's
  real content needed nothing more (measured, not assumed) and because a small
  vocabulary is what makes the round trip provable.
  app-kit's `richtext.ts` is the one definition; `RICH_VOCABULARY` is the
  list.
- **Markdown is storage the user never sees.** Both editors are WYSIWYG with a
  toolbar. Nobody types syntax — that was the whole objection to markdown in
  2026-07-20 and it still stands.
- **ESCAPING IS THE CORRECTNESS CORE, not a detail.** The escape set is exactly
  the parse set: `\`, `*`, `[`, a `]` inside a link's words (the one place the
  parser reads one) and a line-leading `-`/`+`/`N.`. Deliberately NOT
  `_`, backtick or `~` — outside the vocabulary, so escaping them would store
  `snake\_case\_name`, noise in a field a backfill script will one day read. The
  hand-written list is **not** the correctness criterion; the criterion is
  `parseRich(serializeRich(doc))` keeping every word and link of `doc`, enforced
  by seeded fuzz. Add a character to one list and you must add it to the other.
  The parser's known gap is a mark that ends in, or an italic that starts with,
  the other mark: `**x *y***` reads back with literal asterisks. It predates
  the phone editors and is left until emphasis is parsed by delimiter runs.
- **Whether a phone shows and saves what the web does is measured, not
  assumed.** app-kit's `npm run conformance` runs seeded documents through
  Node ports of the library's two HTML parsers; run it whenever
  `react-native-enriched-html` or the converters change (`docs/DEV-TOOLING.md`,
  "Rich text on the phones").
- **A line break inside a list item displays, and no editor makes one.**
  Shift+Enter in a browser list item starts a new item, and a phone editor
  opens an existing one as an item per line, so both phones save what they
  show.
- **An agent's rich text goes through `fromAgentMarkdown`** (app-kit's `richtextAgent.ts`)
  on every MCP tool that writes a description, a comment or notes, and the
  tools describe the five elements with one string (`RICH_TEXT_HELP`). Stored
  raw, an agent's `## Heading` read as those characters on the card.
- **Autolinking of bare URLs is RENDER-TIME ONLY.** Storage keeps exactly what
  was typed. If either editor rewrote a bare URL, the same keystrokes would store
  different bytes on a phone than in a browser — which is why `linkRegex={null}`
  on native and no AutoLink plugin on web.
- **The editor and the last step of drawing are split by platform, and the
  document never is.** Lexical on web, `react-native-enriched-html` on the
  phones, both behind one markdown-in/markdown-out contract and one
  `richtextHtml` seam. `RichText` parses once with `parseRichForDisplay` and
  hands that document to `RichDocView`: `Text` blocks in a browser, the
  library's `EnrichedText` on a phone (Faisal, 2026-11-07). Android selection
  cannot cross text views, so a comment drawn as a `Text` per block selected one
  paragraph at a time; one native view with real list spans is the only way to
  get Select all and keep wrapped list lines indented. The parse must stay in
  `RichText`, or the two surfaces could disagree about what a card says. The
  library's web build must never load: it renders through `innerHTML` and
  brings TipTap. Toolbar, mention policy and converter are shared.
  `docs/RESEARCH-RICH-TEXT.md` records why the editor is split.
- **The library runs as published, at the version app-kit pins (1.3.0).**
  Its Android parser keeps list state per parse, because a text view is
  parsed on the layout thread and the UI thread together: with that state
  static (before 1.3.0), five cold starts in fourteen drew a numbered list
  out of order with phantom rows. `app/src/richTextSeam.test.ts` fails if
  that state turns static again. Two more of the library's habits are
  answered in `richDocToDisplayHtml`: it paints list markers off the canvas in
  a right-to-left paragraph, so a list holding an RTL item gets typed markers,
  and it collapses runs of spaces, so those go in as no-break spaces. Its iOS
  parser makes `<br>` a newline only beside another tag, so nothing a phone
  reads has a `<br>` inside a paragraph: `richDocToDisplayHtml` and
  `markdownToPhoneEditorHtml` write each line as a `<p>`. The phone editor
  opens with a blank line (`<br>`) between blocks, as the card draws them, and
  `phoneHtmlToMarkdown` reads its HTML back the same way: a line is a line, a
  blank line ends a paragraph, so the editor shows the card's spacing and a
  soft break survives an edit on a phone (Faisal, 2026-11-14: "it should just
  be true to how it's going to be displayed"). The browser editor's HTML goes
  through `htmlToMarkdown`, where every `<p>` is a paragraph.
  The same parser keeps open tags by name, so neither writes a mark inside the
  same mark.

## Brand, theme and UI conventions

**BRAND COLORS ARE FIXED.** `docs/BRAND.md` is the authority — it restates the
designer's **Option 1** palette (2026-07-21), which **supersedes** the older
`docs/brand/sabeel-color-usage-guide.jpg` (kept for history only). The same
palette is shared exactly with the sibling time-tracker. **Consult BRAND.md
before ANY design or color decision** — new screens, components, illustrations,
charts, anything. Warm Ivory `#F6EBDD` (foundation) / Soft Sage `#A8B89A` (calm)
/ Dark Raspberry `#83114F` (brand identity, used with purpose) / Antique Gold
`#C6A15B` (sparingly) / Mushroom Taupe `#A58D7A` (support).

**All color goes through semantic theme tokens**, and the app is a **single light
theme — no dark mode** (decided 2026-07-21; the derived dark palette was removed,
not disabled). Never hardcode a color; the ESLint rule will reject it.
`app/src/theme/palette.ts` is the only exception and is where the brand palette
lives. The `Caption`-vs-`Hint` question BRAND.md raised is **settled and
applied**: `Caption` is only for text you could delete without losing
information, 35 sites moved to `Hint`, seven genuinely disposable ones stayed,
and `Body`'s `muted` variant was **removed** rather than left unused. `text.muted`
itself is deliberately NOT darkened — that would collapse it into
`text.secondary`.

- **Ordinary actions are icons, not labelled buttons.** Edit, delete, move,
  archive, assign, close — these have settled conventions, and a full-width
  labelled button for each costs a row of vertical space every time. This was got
  wrong three separate times (comment actions, the description editor, the
  bulk-selection bar) before it was written down, and a fourth on the board
  itself. Give every icon an `accessibilityLabel` carrying the word it replaces.
  Use `IconAction` in `components/ui.tsx`, which lays out a real **44x44 box** —
  deliberately NOT `hitSlop`, because neighbouring slops overlap and the touch
  goes to whichever one the platform feels like. **Reserve labelled buttons for
  the primary action of a screen** — `+ Add card` is the board's, so it keeps its
  label while everything beside it is an icon.
- **A destructive action needs a CONFIRMATION, not a label** (narrowed
  2026-07-30). An icon plus "are you sure" is safer than a labelled button with
  nothing behind it: permanent delete in the archive shipped as a bare labelled
  button that fired on first tap, one row away from Restore. Confirm, then the
  icon is free to match every other row action.
- **Back is ALWAYS the `arrow-back` icon, labelled `Back`, in the header row.**
  Never the word. `Screen` is layout-only and every screen hand-rolls its header,
  so nothing enforces this — it was split 7 icons to 7 words before it was
  written down. A control that RESETS to a root instead of popping one screen is
  a different action and gets a different name (`All boards`, `Inbox`), which also
  keeps `getByRole('button', { name: 'Back' })` unambiguous.
- **ONE icon ink size — 24 — for every `IconAction`, and the 44x44 box is what
  spaces them.** Four sizes were in use (13/18/22/24) with no rule, three of them
  on the card screen alone. Ink and crowding are independent here: the box is
  fixed, so a bigger glyph fills a target already reserved and cannot push a
  neighbour closer. Crowding is the GAP, held at `space.sm` or more. Raw
  `<Icon>` used as inline metadata (a paperclip on a card face) keeps its
  own small size; it is ornament beside text, not a target.
- **Every icon is `Icon` from `app/src/icons`, whose font holds only the glyphs
  in `names.json`** (Material Icons' names; ci-tools' README, "Icons"). The
  full font is 156 KB over the wire, which a slow connection could not fetch
  within the 12 s `@expo/vector-icons` allows, leaving every icon on screen
  blank. To add one: put its name in `names.json`, then `npx sabeel-ci
  icons`. A name missing from the list fails typecheck, a font that lags the
  list fails `icons.test.ts`, and importing a stock set from
  `@expo/vector-icons` fails lint.
- **A control that floats over content must fit on one row WHERE IT CAN, and wrap
  rather than bleed where it cannot.** The bulk bar sits on top of the board:
  every row it takes is a row of board the user cannot see. But six 44px actions
  need 304px and a 320px screen gives 264, so "one row" was not achievable — it
  pushed the page sideways and took its own close button off-screen. Dismiss moved
  up beside the count, which left five actions that do fit. **Note Yoga defaults
  `flexShrink` to 0, unlike CSS**: a row that should wrap will instead overflow
  until something is allowed to give.

## State, queries and data

- **A live query has THREE states, not two.** `LiveState` reports
  `data: undefined` for loading AND error, so `?? []` claims "there is none of
  this" when the truth may be "we could not find out". Every failure also
  publishes to a global banner `Screen` renders — keep that banner OUTSIDE the
  scroll container, or it is invisible to anyone scrolled down. Where the value is
  a figure someone might act on, branch on `status` explicitly.
- Live Firestore reads in `app/src` go through a single `useLiveQuery`/`useLiveDoc`
  module — never hand-roll `onSnapshot` state in a hook (lint-enforced). See
  `docs/INHERITED-STACK.md` for why this is non-negotiable. Both take the
  query builder FIRST and its `deps` SECOND, the only shape
  `react-hooks/exhaustive-deps` (an error here) can check; keep that order.
- **Live reads are timed to the SERVER's answer, not the first snapshot**
  (`slowReads.ts`, wired in `liveQuery.ts`), and reported at warning past 5 s,
  like slow writes; a read abandoned unanswered past 5 s too. A cached partial
  answer is what made a list look loaded while it was not. The timing is a
  second listener with `includeMetadataChanges`, which shares the target and
  costs no reads; do not fold it into the hook's own listener, which would then
  re-render every screen on every metadata flip.
- **Every active filter must be visible and removable, even a broken one.** An id
  can outlive what it points at (a deleted label, an archived board), and building
  chips by filtering a live list down to chosen ids makes a dead id vanish from
  the UI while it keeps narrowing the results — empty screen, no cause, nothing
  to tap.
- **Deliberate view state belongs in `app/src/viewState.ts`, not `useState`.**
  `App.tsx` renders one screen per route, so opening a card unmounts the screen
  behind it. A search, a filter or a chosen tab must outlive the unmount or Back
  returns you to a blank screen. Derived updates use the FUNCTIONAL form — two
  taps in one batch otherwise both read the same snapshot and one is lost.
- **A TEXT DRAFT BELONGS TO THE COMPONENT THAT OWNS THE FIELD — never to the
  screen.** A draft changes on every keystroke, so a screen holding one re-renders
  every live-query list, markdown render and `.map` it draws, per character.
  Measured: 45ms/char on a card with 25 comments (a ~22 char/second ceiling,
  reported from a phone as "unusable on Android, like a slide show on web"), and
  21.1 vs 4.8 ms/char for the comment box on a busy card against an empty one.
  Own the draft locally and take `run`/`busy`/`onError` from the parent. Three
  shapes, chosen by lifecycle: `ColumnNameEditor` (one `string | null` owns
  editing AND the text, so they cannot disagree), `BoardNameEditor`/`AddCardForm`
  (unmount-scoped — the component renders only while editing, so the lifecycle IS
  the reset and a dirty flag would be wrong), and `CardDescription` (draft + dirty
  + reseeding effect, ONLY where the parent keeps it mounted and re-feeds the
  server's copy).

  **This does not contradict the `viewState.ts` rule; they are complements, and
  the distinction is survival.** A search or a chosen tab must OUTLIVE the
  unmount, so it goes in the store. A draft is discarded on cancel and must NOT
  outlive it, so it stays local. `scripts/typing-perf-e2e.mjs` guards this by
  asserting a RATIO between a busy screen and an empty one — never absolute
  ms/char, which moves over 3x per run on a shared runner. Do not "protect" a
  screen by memoising its lists instead: that was tried, it works, and it leaves
  inert machinery plus a standing requirement that every prop stay referentially
  stable forever. The three such wrappers were removed once the drafts moved, and
  the ratios held.
- **An editor closes only once its write LANDS.** Closing first and handing the
  write up afterwards means a failed save takes your text with it and leaves an
  error pointing at something you can no longer see. So `close()`/`setDraft(null)`
  goes INSIDE the `run` callback, after the `await`, or is gated on what `run`
  returns: true once the work landed. `run` resolves even on failure, so a
  statement after a bare `await run(...)` runs regardless; `runSeam.test.ts`
  fails on one. **Adding a card is the one exception**, because the card is on
  the board before the server confirms it and an add made offline waits in the
  queue: its form closes at once, and a refused add reopens it with what was
  typed. A form held open until the server answered sat over its own card and
  closed whatever form was open by then.
- **A trigger writes under another document only while that document exists.**
  A write under a missing parent succeeds and leaves an orphan no query
  reaches: unlinking a deleted parent's subtasks mirrored a history line onto
  the parent after `onCardDeleted` had emptied it, once per subtask, for
  months. `node scripts/audit-orphans.mjs` finds every kind of leftover
  (`docs/DEPLOY.md` § Finding leftover data); run it after anything done to
  production by hand, and fix the path that left each one.
- **Card ordering is fractional string ranks** in `@sabeel/shared`; a move is one
  document write. Never reintroduce an array-of-ids ordering.
- **Stats are server-written, ADMIN-gated, and must never be able to break what
  they count.** `recordStat` runs AFTER the primary work commits and never
  rejects: `guardedEvent` rethrows, so a throw inside a trigger retries it, and
  `onCardWritten` writes activity with generated ids — a retry would duplicate a
  card's history rather than repair it. On the attachment paths the counter sits
  inside the existing winner-only transaction branches, never above them. Day keys
  use `ORG_TIMEZONE`. Drift is acceptable only because
  `scripts/backfill-stats.mjs` rebuilds any range from the source documents;
  `bytesRemoved` is the one series that cannot be reconstructed.
- **A server write that makes many cards at once keeps its own books.** The
  per-card triggers turn every card into its own increment of the board's
  `activeCardCount` and of one day's Stats documents, and Firestore sustains
  about one write a second on a document: a burst of hundreds fails in ways the
  triggers can only log. So the writer, which knows every figure, writes them —
  the count and each "created" line with the cards, Stats once — and stamps the
  cards `SYSTEM_ACTOR`, which keeps the two counting triggers out
  (`onCardWritten`, `onCardBoardCount`; `cloneBoard`, 2026-11-13). Only those
  two read the stamp: `onCardNotify` still runs, so such a writer must not
  assign anyone, and each "created" line still joins a pending notice. The
  emulator runs triggers in parallel (up to fifty, one at a time only when
  debugging functions), but without production's write rate per document, so
  it cannot show the burst; reason about it, do not wait for a test to. Nor can
  a test lean on trigger ORDER: one trigger's line appearing does not prove an
  earlier event's trigger has finished. Hold the condition a while after the
  signal instead (`stays`).

---

# Working in this repo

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

## Verification — what counts as evidence

**Never claim a screen works because the code looks right.** Look at a rendered,
authenticated screenshot. A colour change once shipped blind and had to be
redone: content text had drifted to `text.muted` (~2.7:1), every token value was
correct, and only the *rendered* authenticated screen showed it.

**A check that cannot fail is a screenshot generator.** The tour that
`screens-e2e.mjs` replaced sat entirely inside a try/catch that logged and
continued, so it reported success either way — and it had rotted to clicking
"People" as a top-level button long after that moved into the More sheet.

### The method: what "done" means for a change

Three review rounds of one change (comment rendering on phones and board-scoped
labels, 2026-11-07) found about forty bugs, and nearly every one traced to the
lack of one of these six practices. They are the definition of done for any
change of that size. A review round checks them; it does not replace them.

1. **Name every surface the code runs on, and give evidence from each, or write
   "unverified" beside it.** An Android emulator says nothing about an iPhone,
   and a browser says nothing about either. "CI will check it later" stays
   unverified until it has.
2. **Test a third-party parser or renderer against its real implementation,
   not against your idea of it.** Read its source in `node_modules`, and for
   anything it draws, compare its output with ours differentially. The
   library's own parsers, ported and fuzzed against the browser renderer, found
   seven bugs no browser test could see.
3. **Break every new check once and watch it fail before relying on it.** A
   test written after the code, from the same reasoning, shares its blind
   spots: a migration rehearsal passed with its ranking, its write order and its
   transactions deleted, and a Maestro wait passed whatever had happened.
4. **When a concept changes, grep an inventory of every consumer and tick each
   one** before calling it done. Memory finds the main paths; the misses were a
   Search chip, a screen-reader label, the dev seed, a help film, a dialog, docs
   and stale test expectations.
5. **For a rules, data or schema change, walk the rollout as a timeline:** every
   app version still in use (an open web tab; a phone below the version floor,
   or below 0.13.1, which never reads it) against every server state, and any
   migration against colleagues editing. Then take the simplest safe way
   through it; see "Scale decides the design".
6. **Small steps, each verified before the next, and claims only from what was
   observed.** A commit message, comment or doc says "covered" or "verified"
   only for a check seen to fail without the code, on the surface it names.
   Large fix batches brought bugs of their own.

A review of lanes, details, templates and the overview (2026-11-16) found
about thirty more, and their causes added four:

7. **Decide one thing in one place.** A rule made in several handlers or
   layouts drifts: a drop refused by the lane but accepted by the card under
   the pointer, a lane-state memo copied into three layouts with the same
   stale day, six exits from a mode of which two reset it. Put it in one
   function or hook and test that (`boardDrop.ts`, `useLaneInfo`, `toIdle`).
8. **An absence check needs a positive signal first.** "Not there" passes just
   as well before the thing could appear: wait for proof the producer ran (the
   list answered, a later history line), then count zero. The same holds the
   other way: the screen moves on the local write, before the server has it,
   so a stored read made on a screen change waits until the store holds what
   is expected (`storedOnce`), or it flakes on a busy runner.
9. **Drive an input as a person does.** `fill()` sets a whole value at once,
   which hid a date field writing every keystroke; type key by key where the
   input reacts per key.
10. **Look at each failure on screen.** Make each new read and write fail once
    and look: a failed read drawn as "none", a refused add that lost its
    title, a failed preferences read that let one hide wipe the list. The
    three-state rule says this; only looking finds where it was missed.

A second round, aimed at the first round's causes, added two more:

11. **A check's expected state must differ from what the code shows without
    the feature.** An order that happened to draw as the default, a clone
    whose finished column was the last one anyway, an "empty" label another
    field also showed, a scan that followed helpers one level deep: each
    passed with the feature removed. Break every new check once (practice 3),
    a fix's own included, and say in the commit what was broken.
12. **Review a fix batch as a change of its own, and run each test before
    committing it.** The first round's fixes held about ten new faults (a
    picked date lost on leaving the screen, a Back fixed for one of its three
    ways in); a reviewer given only the fixes' diff found them. A test
    committed without running its suite failed on its first run.

Board notes (v0.27.0) shipped a phone design Faisal had never seen: every
mock and screenshot showed a board with notes, and what a board without
them did was one caption. He found it on his phone. Hence two more:

13. **Picture every state a person will meet, not the finished one.** A
    concept, a build's screenshots and a release report show each new
    control in each state a real board is in: before first use (empty,
    switched off, none yet), in use, at the edges (first and last column,
    one item, the maximum), on a phone and wide. A state only described in
    words was not decided. Describe a control's look only from the code or
    a screenshot: the concept called the first column's arrow "dimmed",
    and it never was.
14. **Nothing on screen looks live and does nothing.** A control at an
    edge, or with nothing to act on, is `disabled` (drawn dimmed) or
    replaced by one that acts; a handler that silently clamps or returns
    is the bug. The phone pager's left arrow on the first column clamped
    to where it was for months, and an arrow that does nothing also let a
    sweep check pass on a board with no columns. Every new control gets a
    check that it does something in each state of practice 13, or is
    dimmed there (notes-e2e: the notes icon on a board with and without
    notes, the last column's Next).

### The width sweep is the DEFAULT check for layout, on both surfaces

```sh
npm run test:screens                       # the CI set
SWEEP_WIDTHS=320 npm run test:screens      # while iterating
```

Every authenticated screen at five widths straddling the breakpoint — including a
card with the description editor open and one with the comment composer in use,
because an editor is its own layout — each screenshotted to `shots/screens/` AND
asserted: no sideways scroll, no same-layer control overlap, every text's
contrast against what it is drawn on (4.5:1, 3:1 large; captions, dimmed
controls and text on images exempt), a way out of every screen, the right board
layout. The widths straddle the breakpoint rather than
looking thorough: a layout bug on one side of it is invisible from the other.

**Prove a change on the web app unless it touches a seam a browser cannot
reach.** That is the default for layout, flows, rules, data and copy — not only
for shared components and the theme. The browser suites are faster and more
thorough than a human on an emulator, and they are what makes the emulator
unnecessary for routine work.

### The Android emulator is reserved for the seams a browser cannot reach

Not for routine layout work. Use it for:

| Seam | Why the browser cannot cover it |
|---|---|
| **Rich text** | The editor and the renderer's last step are split by platform — Lexical and `Text` vs `react-native-enriched-html` |
| **Flex shrink / wrap / overflow** | Yoga ≠ CSS. See the bulk-bar rule above |
| **Keyboard / IME** | Emulators misreport IME insets; `edgeToEdgeEnabled=true` makes `Keyboard` events no-ops |
| **Gestures** | Long-press-to-select and the column swipe have no web path. The pager *layout* does render on web at 320px — it is the gestures that do not |
| **Native modules** | Image/document pickers, sharing, FCM, intent launcher |
| **Safe area / insets** | No browser equivalent |

Plus **before a release**, and whenever Faisal asks. That pre-release pass is
mandatory, not optional — see `docs/PHASE_STATUS.md` 2026-07-30 for the shape of
one that was actually executed.

**One phone at a time on this machine.** Every app's sessions share it, and
`tb_emu` is the one AVD all three repos default to. `npx sabeel-ci emulator
headless` (and `window`) refuses while any Android emulator, an iPhone
simulator or the films' narration runs, and names what runs and the
directory it was started in; `npx sabeel-ci emulator list` shows the same
without booting anything. What runs may be another session's: use it, or ask
before stopping it. Pass `--user-override` only when the user has asked, in
this conversation, to run more than one at once. Start an emulator through
`sabeel-ci emulator`, never with the `emulator` program directly, which skips
the check. A live adb server does **not** mean an emulator runs: `adb
devices` starts one as a side effect. The machine's memory, earlyoom and the
rest of the rules: ci-tools' README, "This machine".

**Why this is safe, and exactly where it is not.** react-native-web resolves
flexbox through the browser's engine, so a narrow viewport tests *your layout
intent* but not *Yoga's behaviour*. The one documented native-only layout bug in
this family was precisely that — a button shrinking below its basis, which "never
reproduced under react-native-web at any width" (sibling recording app,
`docs/PHASE_STATUS.md` 2026-07-24). That is the gap, and it is narrow enough to
name rather than to fear.

**Two traps when you do run native:** a debug build loads its JS **from Metro at
launch**, so `EXPO_PUBLIC_USE_EMULATORS` must be set when Metro starts and Metro
must be restarted with `--clear` after config changes; and `expo run:android`
printing BUILD SUCCESSFUL is **not** proof the APK installed (if the shared AVD
drops mid-run, a stale build stays on the device). Confirm with
`adb shell dumpsys package com.sabeelinstitute.kanban.debug | grep versionName`
before trusting a native screenshot.

**The AVD wants hardware virtualization, and `sabeel-ci emulator` works out the
flags for itself.** It runs `emulator -accel-check` per launch: on a host with
KVM it changes nothing and the emulator runs at full speed, which is the normal
case and the expected way to verify Android. Only a host without it gets
`-accel off`, and the script says so on stderr.

**Always start it through that command, never by hand.** `-accel auto` — the
default — does NOT fall back for an x86_64 image; it refuses outright with
*"x86_64 emulation currently requires hardware acceleration!"* and exits at
once, which reads as a broken emulator rather than a missing CPU feature. Only
an explicit `-accel off` selects QEMU's software CPU. `-gpu
swiftshader_indirect` covers the GPU alone and never substituted for it.

On an unaccelerated host expect several minutes to boot and ~14 s per
screenshot: input is fine, a screenshot sweep is not, so prefer the browser
suites there and keep the emulator for the seams in the table above. Builds are
unaffected either way — Gradle needs no KVM.
`../agent-skills/skills/expo-firebase-stack/tools/check-host.sh` gives the
verdict for a machine.

**`adb input` cannot drive the rich-text editor, so it cannot verify a mention.**
Attempted 2026-08-29 on an unaccelerated AVD: the app installs, signs in and
renders every screen, and `adb shell input text` reaches the composer on the
FIRST focus — but once focus leaves the editor, no `input tap` restores it, and
subsequent text lands nowhere or in another field. The @mention popover only
opens while the editor reports focus, so it never appeared, and that is a
property of the harness rather than evidence about the feature. Verifying
anything behind the editor's focus or IME needs a real keyboard: a device, or an
accelerated emulator you can type into. Screenshot the RESULT, do not infer it
from an `input text` that appeared to succeed. On an accelerated emulator,
`maestro/board.yaml` does type into the editor on its first focus, bold a word
and save it, and checks the saved text. It also types `@Sa` into a comment,
picks Sara from the mention popover, and checks the posted comment reads
`@sara` and names her as mentioned: the check `app/src/mentionSeam.test.ts`
asks for when `react-native-enriched-html` moves, run by the Native workflow on
the Android emulator for every pull request and on the iPhone simulator for
every main push (and on a pull request with the `ios` label, which a move of
that library always deserves).

Two checks worth running before reaching for a device at all, since they catch
the native failures that otherwise only show up there:
`npx expo export --platform android` proves the whole native module graph
resolves and every worklet compiles, and transforming a file through
`babel-preset-expo` proves a `'worklet'` directive really became a worklet
factory rather than being silently dropped.

## Secrets (zero tolerance)

- **THIS REPO IS PUBLIC** (confirmed 2026-07-29). Everything committed here —
  including every doc, comment and commit message — is world-readable, and so is
  the entire history: removing something later does not unpublish it. Audited on
  that date and clean, and it stays that way only if the bar below is held.
- **Nothing about the nonprofit's real data or people goes in.** No real names or
  email addresses (the fixtures are `faisal`/`sara`/`omar`, none of which is a
  real account), no board or card contents, and **no production figures** — how
  many admins there are, how many cards were created in a week. Recording that a
  count was *verified* is fine; recording the count is not. Screenshots must come
  from the emulator seed, never a real session.
- NEVER ask for, accept, or echo real API keys/DSNs/tokens in chat; never hardcode
  them. Server secrets: output the exact `firebase functions:secrets:set NAME`
  command for Faisal to run.
- Client-side non-secrets (Firebase web config, `WEB_CLIENT_ID`, the web push
  public key, `google-services.json`, `firestore.rules`) are committed **by
  design** — rules are enforced server-side, so this is security by design,
  not obscurity.
- Client DSNs go in gitignored `.env.local` (key names only in docs).

## Division of labor

- Agent: all code, rules, indexes, tests, emulator runs, CI, exact click-by-click
  console checklists, diagnosing pasted logs.
- Faisal only: third-party consoles (Firebase/GCP, Sentry, Play Console, App
  Store Connect, the Apple Developer portal), OAuth/SHA-1 registration,
  anything with production secrets. He is already comfortable with these
  consoles — give him precise steps, not tutorials. Everything Faisal must do
  himself is tracked in `TODO.md` — keep it current. What a releaser needs
  access to is `docs/DEPLOY.md` § Access.

## Conventions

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
