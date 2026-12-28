# What must stay true

The product's rules, each decided, with its reason. Do not change one
silently: read its section before changing anything it touches, and change it
in the same batch as the code. `AGENTS.md` lists them in a line each; this is the
full statement. Rich text and agents: [RICH-TEXT-AND-AGENTS.md](RICH-TEXT-AND-AGENTS.md).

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
- **Every write counts as its author's work in Stats**, edits and deletes
  included: one save, one change, and cards changed together are one each. A
  label deleted or a member removed is one, however many cards it was on
  (`CardDoc.sweptAt`). What agents did is counted apart, one for
  each call that worked. Both are for admins only.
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
  comment and every change its history records (a comment's files count as the
  comment, § Attachments). The creator starts subscribed;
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

**A comment's file is a card's file that names its comment** (Faisal,
2026-12-28): `commentId` on the attachment document, set when it is created and
never moved. The comment stores nothing about files, so the two cannot
disagree, and everything above holds for it unchanged: the card's list and
count include it, anyone on the board may remove it, it moves with the card.
- **The files land first, then the comment is posted**, under an id minted
  before either. So nobody is told of a file that is not there, and a failed
  upload leaves the words and the files in the box. A file may therefore name a
  comment that does not exist: it is an ordinary file on the card.
- The rules refuse a file that names someone else's comment.
- **A comment may have no words.** Rules cannot count files, so refusing one
  with neither is the app's and the `comment` tool's.
- **Deleting a comment deletes its files**, in one callable
  (`deleteComment`), so the history and Stats name who did it; the
  confirmation names the files. The files go first, so a failure leaves the
  comment to delete again. An older app deletes the comment directly, which
  the rules still allow; its files stay on the card.
- **An agent's comment is posted before its files arrive**, as it sends them
  after. One with no words is posted only once its uploads are prepared, and
  the nightly sweep removes it if none of them came.
- **They join no change notice.** The comment already told its followers, so
  their history lines carry `commentId` and `onActivityNotice` passes them
  over. A file added by editing a comment tells nobody, as an edit's words do
  not.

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
