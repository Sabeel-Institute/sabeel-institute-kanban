# State, queries and data

Read before writing a query, a form, a trigger or a server write.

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
  `bytesRemoved`, each person's changes and the agent counts cannot be
  reconstructed, and it leaves them alone.
- **An agent's change says so** (`agentAt`, or `via` on what cannot be edited),
  and `recordStat` takes it: the weekly email tells work by hand from an
  agent's. A new write an agent can make needs the mark.
- **One save, one `recordStat` call, naming who did it.** That call is the
  person's change and makes them active. A new kind of write needs its own, from
  a place that knows the actor: a delete is a callable, because a delete event
  names nobody.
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
