# Rich text, and the server for agents

What must stay true of descriptions, comments and notes, and of the MCP server
people's agents connect to.

## Agents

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
- **Every tool call that works is counted for Stats** as a read or a write
  (`countCalls` in `functions/src/mcp.ts`). A tool that only reads goes in
  `READ_TOOLS`; every other one is a write, except a call with `preview:true`.
- **`query_stats` is offered to admins alone**, and held by `mcpStatsTool.json`.
- **A tool's name, inputs and description are held by
  `functions/test/integration/mcpTools.json`.** A ChatGPT workspace shows the
  tools as its administrator last accepted them, so a change waits there for a
  refresh. Change one on purpose, rerun the test with `-u`, and say so in the
  pull request.

## Descriptions and comments are rich text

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
