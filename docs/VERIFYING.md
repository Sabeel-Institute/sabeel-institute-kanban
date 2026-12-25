# What counts as evidence

Before writing a test, choosing where to check a change, or saying that
something works.

**Never claim a screen works because the code looks right.** Look at a rendered,
authenticated screenshot. A colour change once shipped blind and had to be
redone: content text had drifted to `text.muted` (~2.7:1), every token value was
correct, and only the *rendered* authenticated screen showed it.

**A check that cannot fail is a screenshot generator.** The tour that
`screens-e2e.mjs` replaced sat entirely inside a try/catch that logged and
continued, so it reported success either way — and it had rotted to clicking
"People" as a top-level button long after that moved into the More sheet.

## The method: what "done" means for a change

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

## The width sweep is the DEFAULT check for layout, on both surfaces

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

## The Android emulator is reserved for the seams a browser cannot reach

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
`node_modules/@sabeel-institute/ci-tools/tools/check-host.sh` gives the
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
