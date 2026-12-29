# Brand, theme and interface conventions

Read before drawing or changing anything on a screen.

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
- **Share sits beside Back, on a card and on a board** (`ShareAction`), and
  hands over a link built from the id, never from the address bar.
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
