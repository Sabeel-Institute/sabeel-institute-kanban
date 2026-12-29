# Sabeel Institute Kanban — User Manual

*For app version 0.33.0 · December 2026*

Welcome! This guide covers everything you can do in Sabeel Kanban — from finding
your first board to running boards and approving accounts. It is organized by
what you do: **everyone** starts with Part 1; if you **run a board**, add Part 2;
**admins** add Part 3. Part 4 is a quick "How do I…?" index you can skim any
time.

The app works the same on the website
(https://sabeel-institute-kanban.web.app) and the Android app — same account,
same data, live everywhere. It is **phone-first**: the mobile layout is its own
thing, not a squeezed desktop board. Throughout this guide, where the phone and
browser layouts differ, you'll see both: the phone first, then the browser.

---

## The big picture (2 minutes)

1. **Work lives on boards.** A board is a set of **columns** (like *To Do → In
   Progress → Done*) holding **cards**. Each card is one piece of work.
2. **You see the boards you've been added to** — nobody else's, unless you are
   an admin. Each board has one or more **owners** who run it: they add people,
   shape the columns, and decide who else owns it.
3. **A card carries everything about a task** — a description, a priority, a due
   date, the people assigned, labels, and a comment thread. Open it to see or
   change any of that in one place.
4. **Everything is live and shared.** Move a card and everyone watching sees it
   move. **My Work** gathers every card assigned to you, across every board, so
   you never have to go board-hunting to find what's yours.

That's the whole system. Everything below is detail.

---

# Part 1 — For everyone

## 1.1 Signing in

![Sign-in screen](manual/img/signin.png)

Open the app or website and tap **Sign in with Google**. Sign-in is restricted to
your **@oursabeel.com** account — no other account works, and there is no password
to remember. **Sign in with email**, under it, is not for your account: always use
Google.

### On a phone, sign in on the website first

**The very first time only.** The phone app signs you in; it does not set your
account up. So sign in once at
[the website](https://sabeel-institute-kanban.web.app), and after that the app
works normally on the same account.

Install the app before doing that and it will say **"This account isn't set up
for the app yet."** Nothing is wrong — sign in on the website, then open the app
again.

### First time? You'll wait for approval

![Waiting for approval](manual/img/pending.png)

The very first sign-in sets your account up, which shows **"Setting up your
account…"** for a moment. If it takes longer than usual you'll see **"Still
setting up your account"** with **Try again**: nothing is wrong with your
account, the server is just slow. Try again in a minute.

New accounts land on a **"Waiting for approval"** screen. An administrator has to
approve your account before you can see any boards — this is deliberate, and it
takes them one tap. Leave the page open: it lets you in by itself the moment they
approve you, with no need to sign out or refresh. If you seem stuck here, contact
your admin.

### Then, once: the institute's rules

![Before you continue: the institute's rules](manual/img/rules.png)

Before your first board you see **"Before you continue"**: Kanban is for the
institute's staff, what you post is seen only by members of your board, and by
continuing you agree to the institute's rules — post only what belongs to your
work, post nothing abusive, harassing, hateful, sexual or otherwise
objectionable, and never abuse another member. Administrators may remove content
and suspend accounts that break them.

Tap **I agree** to go on, or **Sign out** if you would rather not. You agree once
for your account: the screen does not come back on another phone, another
browser, or the next time you sign in.

## 1.2 Finding your way around

A slim navigation bar is always in reach — **along the bottom on a phone**, and
**down the left side in a browser**. It carries the places you move between:

<div class="pair">
  <figure class="ph"><img src="manual/img/boards-phone.png" alt="Boards on a phone, with the bottom navigation bar"><figcaption>On a phone — a bar along the bottom</figcaption></figure>
  <figure class="wd"><img src="manual/img/boards-wide.png" alt="Boards in a browser, with the left navigation rail"><figcaption>In a browser — a rail down the left</figcaption></figure>
</div>

- **Boards** — your board list, the home screen.
- **My Work** — every card assigned to you, across every board.
- **Search** — find a card by its words.
- **Alerts** — what you've been told about; a badge shows how many are unread,
  and a screen reader says the number too.
- **More** — everything that isn't a place you go often: **Stats** (admins),
  **People** (admins), **Help**, **Report a problem**, **Privacy policy** and **Sign out**. It also shows the version of
  the app you're running, which is the first thing to quote if something looks
  wrong.

Open a board or a card and the phone's bottom bar steps aside, giving the board
the whole screen; it returns when you go back to a list. In a browser the left
rail stays put — it's narrow enough to keep out of the way.

## 1.3 Your boards

**Boards** starts with the boards you're a member of. Admins can turn on
**All boards** to include boards they haven't joined. The switch starts off
and remembers your choice across devices.

Tap the **star** beside a board to keep
it at the top; boards you've opened recently follow, then the rest alphabetically.
Boards marked as **templates**, the ones people clone to start a program, come
last under their own heading, each with a small *Template* badge.

Tap a heading (*Starred*, *Recent*, *My boards* or *All boards*, *Templates*) to fold that
section away; the heading stays, with the number of boards it holds, and tapping
it again opens it. While you type in **Filter boards**, every section opens
so nothing you're looking for is hidden. What you fold stays folded, on this
device and your others, until you open it again.

A coloured **stripe** down the left edge of a board's card is its colour,
chosen by the board's owners to group boards of a kind, such as every program
or every course. It shows only here, in the Boards list. To choose one, see
*Giving a board a colour* in Part 2.

Every board shows as a card in a grid on wide screens, and as a single-column list
on a phone. If your account can create boards, **New board** is at the top (see
 Part 2).

## 1.4 Inside a board

<div class="pair">
  <figure class="ph"><img src="manual/img/board-phone.png" alt="A board on a phone"><figcaption>On a phone — one column, swipe between</figcaption></figure>
  <figure class="wd"><img src="manual/img/board-wide.png" alt="A board in a browser"><figcaption>In a browser — every column at once</figcaption></figure>
</div>

A board is columns of cards. **In a browser** you see every column at once. **On a
phone** one column fills the screen — swipe left and right to move between them,
or tap the **arrows** either side of the column name. Under the name it tells you
where you are ("2 of 4").

Each card shows, at a glance: its **title**, a **priority badge**, its **labels**,
its **due date** (red if overdue), and the **people assigned** (as name chips) —
so you can read a card without opening it. A card with no priority set shows no
badge. Tap **+ Add card** at the bottom of a column, type a title, press Enter —
that's a new card (on a board with lanes, choose its lane first; in a browser,
a lane board adds from the **+** on a column's heading or beside a lane's name
instead; see *Lanes*). The **bell** beside the title is on, so you're subscribed to the
card you make and hear about everything on it (see **Subscribe**, below); tap it
before adding if you'd rather not.

Each column has a **bell** too: **watch** a column to be told whenever a card
arrives in it — moved in, added to it or restored from the archive. Watching a
column doesn't subscribe you to its cards; open one from the notification and use
its own bell if you want to follow it. A card that passes through on its way to
another column doesn't count.

**On a phone the row along the bottom holds everything else**: beside **+ Add
card** are icons to watch the column, open the
board's **archived cards**, and open the board's **settings** — or, if you do not
own it, **About this board**, the pages of settings you can use. They sit
there rather than in the header so the board's name has the top row to itself.
On a board with no notes yet, the row also has the **notes** icon, to write the
first ones (see *Board notes*, next).

### Board notes

<div class="pair">
  <figure class="ph"><img src="manual/img/notes-phone.png" alt="A board's notes on a phone: the page in front of the first column, with its links and steps"><figcaption>On a phone — the page before the first column</figcaption></figure>
  <figure class="wd"><img src="manual/img/notes-wide.png" alt="A board's notes in a browser: a panel beside the columns"><figcaption>In a browser — a panel beside the columns</figcaption></figure>
</div>

Every board has one page of **notes** for the things nobody *does*: the links
and forms the team keeps reaching for, where the shared folders are, and how
someone new gets started. Anyone on the board can read and change them, and
admins too. Anything with a person or a date belongs on a card instead: the
notes have no assignee, no due date and no reminder.

- **In a browser** the **notes** icon is in the board's header, beside archived
  cards and settings.
  It opens the notes in a panel beside the columns, and closes it again. The
  panel stays open or closed for you on that board, wherever you sign in.
- **On a phone** the notes are a page in front of the first column. On the first
  column, the left arrow is replaced by the **notes** icon: tap it, or swipe
  right. On a board with no notes yet, the same icon opens the editor to start
  them.

Links in the notes open with one tap. A link to a card or a board in this app
opens it here, without leaving for the browser; paste a card's **Share** link to
point the notes at a card that holds a file.

To change them, tap the **pencil** (**Edit notes**). It is the same editor, and
the same buttons, as a card's description (see *The formatting buttons*): bold,
italic, lists and links. A bold line does the work of a heading. On a phone the
editor fills the screen, with **Save** and **Cancel** at the top, clear of the
keyboard; in a browser it opens in the panel. **Save** when you
are done. Saving with nothing left in the editor empties the notes, and on a
phone their page goes away until someone writes some again. The notes hold up to
50,000 characters.

<div class="pair">
  <figure class="ph"><img src="manual/img/notesEdit-phone.png" alt="Editing a board's notes on a phone"><figcaption>On a phone — the editor has the screen</figcaption></figure>
  <figure class="wd"><img src="manual/img/notesEdit-wide.png" alt="Editing a board's notes in the panel in a browser"><figcaption>In a browser — edited in the panel</figcaption></figure>
</div>

**If someone saves while you are editing**, your save is not taken over theirs
without asking: you are told who saved first, and your text is still there.
**Save mine** puts yours on top (theirs stays in the history); **Discard mine**
lets theirs stand.

**History.** Under the notes it says who last edited them and when. The
**clock** (**Notes history**) lists every version, newest first, each with who
saved it and how many lines it added and removed: "+3 −1" (a line you
edited counts once each way). Several saves by one person within ten minutes
count as one version. Open a version to see the notes as that version left
them. **Restore this version** puts it back as the newest version; the
versions after it stay in the list, so a restore is undone the same way, and
nothing is ever lost.

<div class="pair">
  <figure class="ph"><img src="manual/img/notesHistory-phone.png" alt="One version of a board's notes on a phone, with Restore"><figcaption>On a phone — one version, before restoring it</figcaption></figure>
  <figure class="wd"><img src="manual/img/notesHistory-wide.png" alt="The notes history in a browser: the versions beside the one open"><figcaption>In a browser — the versions beside the one open</figcaption></figure>
</div>

### Lanes

<div class="pair">
  <figure class="ph"><img src="manual/img/lanes-phone.png" alt="A board with lanes on a phone: the column lists each lane under a heading, with its count of finished cards"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/lanes-wide.png" alt="A board with lanes in a browser: every column lists the same lanes"><figcaption>In a browser</figcaption></figure>
</div>

Some boards are divided into **lanes** as well as columns: a program's board
might have *Planning*, *Marketing* and *Supplies*. A card then sits in one
column and one lane.

In a browser the board is a **grid**, like a spreadsheet: the columns run
across the top and the lanes down the left, so each lane is a row and each
card sits where its lane meets its column. A row is as tall as its fullest
column. The column headings stay at the top as you scroll down, and the lane
names stay at the left as you scroll across.

On a phone you see one column at a time, and it lists the board's lanes in the
same order, each under its own heading with that lane's cards beneath it. A
lane keeps its heading even in a column that has none of its cards, so the
lanes stay in the same place as you move between columns.

Beside each lane's name is how many of its cards are **finished**, out of all
its cards in every column: *2 of 4*. On a board with lanes, one column holds
finished cards, usually the last (**Done**), and a card in it is finished. The
count turns **green** once every card in the lane is finished, and **red**
when a card that isn't finished is past its due date. A lane with no cards
says *No cards*.

**A finished card is never late.** Past its date it shows the date itself, not
how late it is, and it isn't *Overdue* anywhere: not on the card, in My Work
or in Search, and nobody is reminded about it.

**A card waits for its subtasks.** A card with a subtask that isn't finished
can't go into the finished column, however you move it: dragging, choosing
the column on the card, or **Move** on a selection. The app says which
subtasks are still open; finish them (or archive any that are no longer
needed), and the card can go. Moving a card together with all its open
subtasks is fine, since they finish with it.

The other way round, a **finished subtask stays finished while the card it
belongs to is finished or archived**: moving it out of the finished column,
or restoring it from the archive into another column, is refused. To reopen
it, open it and tap **Unlink from parent card** first.

For the same reason, a finished or archived card takes no new subtasks:
adding one to it, or linking a card that isn't finished under it, is
refused. Move the card out of the finished column (or restore it) first.

Cards without a lane, such as those added before the board had lanes, sit
under **No lane**: the last row of the grid, or the foot of each column on a
phone.

**Adding a card** on a board with lanes asks where it goes. In a browser, the
**+** on a column's heading asks which lane, and the **+** beside a lane's name
asks which column: choose one before **Add card**. On a phone, **+ Add card**
at the foot of the column asks which lane. A subtask starts in the lane of the
card it belongs to.

**Folding a lane.** Tap a lane's heading to fold its cards away, in every
column at once; the heading stays, with its count and its colour, so a folded
lane still shows when something in it is late. Tap it again to open it. When a
lane grows too tall to work with, fold it: a lane never scrolls on its own.
Two icons fold every lane at once and open them all again: in a browser
they're at the top of the board, beside **Archived cards**; on a phone they're
just above the first lane. In a browser a folded lane is a thin row that says
how many of its cards are in each column, and how many are late; on a phone,
its heading says how many are in the column you're looking at. A card dropped
on a folded lane goes to the top of that lane, and the lane opens; adding a
card to a folded lane opens it too, so you see the card arrive. Cards you had
selected in a lane are unselected when it folds.

**Watching a lane.** Each lane's heading has a **bell** beside its count:
tap it to be told whenever a card arrives in that lane, in any column, by
being added to it, moved into it, or restored into it. It works like a
column's bell. In a browser the bell is beside the lane's name, once; on a
phone it's on the lane's heading in every column, and they all do the same. If you
watch both the column and the lane a card lands in, you hear once. One
setting covers both bells: **A card arrives in a column or lane you watch**. What you fold stays folded, on this device and your others,
until you open it.

A board without lanes looks exactly as described above. Lanes are switched on
in the board's settings (Part 2).

### The overview

<div class="pair">
  <figure class="ph"><img src="manual/img/overview-phone.png" alt="The overview on a phone: each program's name and dates, a row of marks under the lane names written on a slant"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/overview-wide.png" alt="The overview in a browser: each program on one line, its marks under the lane names"><figcaption>In a browser</figcaption></figure>
</div>

If you're on a board with lanes, the **Boards** screen has an **Overview**
button at the top, beside the title. It shows every board with lanes that
you can open, one row each: the board's name, its start and end dates if it
has them, and a mark for each lane, under the lane's name.

- a **tick on green**: every card in the lane is finished
- an **exclamation mark on red**: a card in the lane is late
- **filled in**: a card is due in the next few days
- a **ring**: under way, nothing late
- a **dashed ring**: it has cards, but none has a due date
- a **dash**: the lane has no cards

The **overview** film in **More → Help** goes through the marks one by one.

Boards with the same lanes sit together under one row of lane names. Tap a
row to open its board.

A board with **details** beyond its dates (teachers, a meeting link, a fee:
whatever its owners added in Board settings → Details) has a small **arrow**
at the top right of its row. Tap it to show those details under the row, and
again to hide them; links open from there. Only details with a value are
shown, and not the dates, which the row already gives. Tapping the arrow
doesn't open the board; tapping the rest of the row still does. Rows you open
stay open while you use the app.

**Order** sorts the boards by **Start date** (where it starts), **Date
created** or **Most overdue**, and the arrows beside it turn that order the
other way. A board without a start date always comes last when sorting by
start date. The app remembers your choice.

**Hiding a board from your overview:** press and hold its row (right-click in
a browser) and choose **Hide from my overview**. It's hidden for you only. To
bring it back, open **Hidden** at the foot of the list and press the **show**
icon beside it. A board you've hidden stays hidden, even if it's archived and
later restored.

Boards marked as templates and archived boards aren't in the overview, so
archiving a program when it's over takes it out for everyone.

## 1.5 Working with a card

Tap any card to open the full view.

<div class="pair">
  <figure class="ph"><img src="manual/img/card-phone.png" alt="A card on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/card-wide.png" alt="A card in a browser"><figcaption>In a browser</figcaption></figure>
</div>

- **Title** — shown in full as the card's heading, however long it is. Tap the
  **pencil** to edit it, then **Save**.
- **Column** — a dropdown showing where the card sits. Change it to move the card
  without leaving it.
- **Lane** — on a board with lanes, a second dropdown beside the column. Change
  it to move the card to another lane.
- **Description** — formatted text. A small row of buttons above the box gives
  you **bold**, *italic*, a **bulleted list**, a **numbered list** and a
  **link**. Select some words and tap a button, or tap it first and start
  typing. **Save** to keep it, **Cancel** to discard.

  Those five are the whole set, on purpose — no headings, colours, tables or
  fonts. A card is a note about a piece of work, not a document, and the app is
  deliberately not ClickUp.

  Two shortcuts, if you like typing: start a line with `- ` for a bullet or
  `1. ` for a number, and it becomes a list as you go.

  **Web addresses become links by themselves.** Paste or type one and it turns
  into something people can tap — you don't need the link button for that. Use
  the link button when you want a word to carry the address instead, like
  [the handbook](https://example.org).

  The link button asks for two things: the **address** first, then the **text to
  show**. If you selected some words before tapping it, they are already filled
  in as the text, and you only need the address. Leave the text empty and the
  address stands in for it. **Add link** stays greyed out until the address is
  one the card can actually open — it must start with `http://`, `https://` or
  `mailto:`.

  To change a link, put the cursor anywhere in it, or select any part of it,
  and tap the link button again: it opens as **Edit link**, with the link's
  whole text and its address filled in. Change either and tap **Save link**,
  or tap **Remove link** to keep the words without the link. Text you type
  right before or after a link is not part of it.

  On a computer, Shift+Enter starts a new line inside a paragraph. In a list
  it starts a new item.

  **Pasting from elsewhere is safe and simplified.** Copy from a document or a
  web page and anything the card cannot show — headings, colours, tables,
  images — arrives as ordinary text with the bold, italics, lists and links
  kept. Nothing is silently mangled; it is just reduced to what a card holds.

- **Attachments** — files on the card. See below. A card with files shows a
  small **paperclip and count** on the board, so you can see which cards carry
  something without opening them.
- **Subtasks** — see below.
- **Priority** — none / low / medium / high / urgent, shown as a coloured
  **badge** on the card face (e.g. *Urgent*); *none* shows no badge.
- **Due date** — a whole day, not a time. Pick it from a calendar; **Clear**
  removes it. An overdue card shows in red and says *Overdue*.
- **Assignees** — anyone on the board. Tap the **add-person** icon beside the
  *Assignees* heading, then pick a name. Typing in **Filter people** above the
  list narrows it by any part of a name, or by the part of an address before
  the @; every list of people in the app narrows the same way, the @mention
  list included. The **remove-person** icon on a row
  unassigns them. They show as **name chips** on the card face, the card lands in
  each person's **My Work**, and they're notified.
- **Labels** — coloured **badges** on the card face. The institute's labels are
  on every board; the rest belong to this board alone. Press **+** to make a new
  one for this board and put it on this card at once.
- **Comments** — discuss the work, with the same five formatting buttons the
  description has. Type **@** to pull someone in and they're notified; that
  works anywhere in a sentence, not only at the end. A list of everyone on the
  board appears above the box — **anyone assigned to the card comes first**, and
  it scrolls if the board is large. Keep typing to narrow it, or tap a name. On a computer you can stay on the keyboard:
  **↑/↓** to move, **Enter** or **Tab** to pick, **Esc** to dismiss.

  To tell the whole board, write **@all**: the list offers **Everyone on this
  board** first. Everyone on the board but you is mentioned, and the comment
  says *mentioned everyone on the board*. Each person still gets it only if
  their mention notifications are on and the board isn't muted.

  The list closes when you click away, and picking a name never loses your place
  in the box.

  **To add a file to a comment**, tap the **paperclip** beside *Comment* and
  choose it as you would for the card (see *Attachments* below). It waits under
  the box until you press **Comment**, and the **×** beside it leaves it out
  again. The comment appears once its files have uploaded, and a comment can be
  just a file with no words. If an upload fails, your words and files stay in
  the box to try again. To add or remove files afterwards, edit the comment.
  Deleting a comment deletes its files too, and asks first.

  A robot next to a person's name on a comment or in a card's activity means
  an AI assistant took that action on their behalf.

  To copy from a comment or a description, **long-press** it on a phone, then
  drag the handles or tap **Select all** to take the whole thing. A list's
  bullets and numbers are drawn beside its words, so they are not always
  copied with them.

- **Subscribe** — the **bell** in the card's header. Tap it to hear about
  everything on a card even when it isn't assigned to you: new comments, and any
  change its activity records — moved, renamed, a new due date, a file attached
  and so on. Tap again to stop. It turns solid while you're subscribed, and it's
  already on for cards you made yourself. A card assigned to you already tells you
  all of this, but subscribing as well means you keep hearing about it if you're
  later unassigned.

  Changes come **together, not one by one**: once someone has finished with a card
  for two minutes, you get one notification listing what they changed, so a run of
  edits buzzes your phone once. Comments and mentions arrive straight away.
  Archiving a card sends one last notification; after that it's quiet until
  someone restores it.

  You can edit your own comment with the **pencil**, and the **@** works there
  too — mention someone in an edit and they're told, once. Correcting the wording
  afterwards doesn't notify anyone again.

- **Activity** — who changed what, and when, including subtasks being linked and
  unlinked. Written by the system, so no one can edit it.

Ordinary actions — move, archive, assign, delete — are **icons**, not big
buttons, so a card stays compact. Each icon has a label for screen readers.

**The back arrow is the same everywhere.** Any screen you opened from another one
has a **←** in its top right; it never appears as the word "Back".

### The formatting buttons

<div class="pair">
  <figure class="ph"><img src="manual/img/format-phone.png" alt="Editing a card description on a phone, with the formatting row above the box"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/format-wide.png" alt="Editing a card description in a browser, with the formatting row above the box"><figcaption>In a browser</figcaption></figure>
</div>

The same five buttons sit above the description and above the comment box, on a
phone and on a computer alike. A button takes on a **soft coloured background**
while the cursor sits in text it already applies to, so you can tell bold from
not-bold without selecting anything first. They are icons, like the rest of the
app; each one is labelled for screen readers.

You are editing the finished text, not writing codes: what you see in the box is
what everyone else sees on the card.

### Attachments — putting files on a card

Tap the **paperclip** beside the *Attachments* heading.

**On a computer** that opens your file browser. **On a phone** you're asked where
from: **Choose a file**, **Photo library**, or **Take a photo** — so a receipt or
a whiteboard can go straight onto the card without saving it anywhere first.

<div class="pair">
  <figure class="ph"><img src="manual/img/attach-phone.png" alt="Naming a file before it uploads, on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/attach-wide.png" alt="Naming a file before it uploads"><figcaption>Naming a file before it uploads</figcaption></figure>
</div>

**Then you get to name it.** Before the upload starts, a box shows the file's
name, size and kind. Change the name if you want to — `IMG_20260815_113244`
means nothing to anyone next week, `Signed lease` does — and press **Upload**.
Leave it alone and press Upload to keep the name it came with.

The **extension** (`.pdf`, `.png`) sits beside the box and isn't editable, and
that's deliberate: it's how your phone or computer knows what to open the file
with. A file with no extension — and a name that merely happens to contain a dot,
like `Notes on v1.2 planning` — is yours to edit all the way through. If the file
is over 10 MB the box says so and won't let you upload it, rather than letting
you wait and then failing.

You can only name a file at this point — **not afterwards**. If you get it
wrong, remove the file and attach it again.

- **Up to 10 MB per file**, any type, as many as you like on one card.
- Each file shows its **name, kind and size**. Tap it to **open it** — a PDF in
  your PDF reader, a photo in your gallery, everything else in whatever app you
  normally use for it.
- The **bin icon** removes a file. **Anyone on the board can remove any file**,
  not just whoever added it — attaching the wrong thing is an easy mistake and
  shouldn't need chasing someone else. It asks first, and it cannot be undone.
- Attaching and removing both appear in **Activity**, with who did it.
- Files added to a **comment** are listed here too, so this list is everything
  the card holds.

While a file is uploading you'll see a progress bar. If it doesn't finish — you
lost signal, or closed the app — the file simply isn't added; nothing half-made
is left on the card.

Files live with the card. Move the card to another board and they go too;
archiving a card keeps them. Deleting a card permanently deletes its files.

### Finding an archived card

Archiving takes a card off the board but **keeps it**. Tap the **archive icon**
— in the row along the bottom on a phone, in the header in a browser — to see
everything archived on that board, **most recently archived first**. Each card
carries two icons: **restore** puts it back on the board, and the red **bin**
deletes it permanently. Anyone who can archive can restore; permanent deletion
stays with the board's owners and admins, and it **asks first** because nothing
brings a deleted card back.

If the column a card came from has since been deleted, it comes back in the
**first column** and says so — rather than refusing to come back at all.

### Subtasks — breaking a card down

A card can be broken into **subtasks**, which are simply other cards on the same
board, linked to it.

- Type a title under **Subtasks** and tap **+** to create one. It's made in the
  same column as the card you're on.
- The **link icon** beside it attaches a card that's already on the board. There's
  a filter box, because a board can hold a lot of cards.
- Tap any subtask to **jump straight to it**; it opens like any other card, with
  its own column, assignees, due date and comments. The subtask shows
  **Subtask of** at the top — tap that to come back up.
- The unlink icon separates the two cards again. **It does not delete anything** —
  the subtask stays on the board as an ordinary card.
- On the board, two grey chips show how cards belong together. A card with
  subtasks says **4 subtasks** (or however many), and each subtask names the
  card it belongs to, as **↳ Plan the open house**. Where that card isn't
  shown alongside it (My Work, Search, the archive, or once it's archived),
  the chip says just **↳ Subtask**.
  There's no need for labels such as "main task" or "subtask" to show this.

A subtask is a real card, not a checklist item: it moves through columns, gets
assigned, and can be discussed like anything else. A card can be a subtask of only
one other card, and both must be on the same board.

### Sharing a card or a board

The top of every card shows **which board it's on** — tap it to jump straight to
that board. Beside the back arrow is a **Share** button. It hands the card's link
to your phone's share sheet — WhatsApp, Google Chat, a text, whatever you use — or,
on a computer, copies the link to paste anywhere.

A board has the same **Share** button, beside its back arrow. Renaming a board
doesn't break links to it.

Whoever opens the link lands directly on that card or board, as long as they're
signed in and a member of the board. If they aren't a member, or the card has been
deleted, the link says so instead of opening a blank screen.

**On a phone with the app installed, a card's or a board's link opens in the
app**, wherever you tap it: in a card, in a board's notes or details, or outside
Kanban in a text, an email or WhatsApp. Without the app, and on a computer, it
opens in the browser.

### Moving cards

**In a browser**, drag a card between columns. **On a phone**, long-press the card
and pick the destination column — dragging isn't used on a screen that already
swipes between columns, where a drag would be ambiguous.

On a board with lanes, a card dragged onto a lane in a browser lands in that
lane; on a phone, change its lane on the card, or move several at once (below).

## 1.6 Doing several cards at once

<div class="pair">
  <figure class="ph"><img src="manual/img/bulk-phone.png" alt="Selecting several cards on a phone"><figcaption>On a phone — long-press, then tap</figcaption></figure>
  <figure class="wd"><img src="manual/img/bulk-wide.png" alt="Selecting several cards in a browser"><figcaption>In a browser — tick the boxes</figcaption></figure>
</div>

Select several cards — **tick the boxes** in a browser (hold **Shift** for a
range), or **long-press** one on a phone and then tap the rest. A bar appears with
what you can do to the whole selection: **move**, **assign**, **archive**, or
(owners of the board) **delete**. It shows how many are selected, and the **✕**
beside that count leaves selection mode without doing anything.

On a board with lanes, **move** asks for a column, a lane, or both: choose a
lane alone and each card keeps its column. That is how a board that has just
switched lanes on is sorted in a few taps.

You can also **copy or move the selection to another board** — pick one of your
boards, then a column in it. A card that goes to another board leaves its lane
behind.

- A **move** takes each card over exactly as it is: comments, history and
  attached files all travel with it, because it stays the same card.
- A **copy** leaves the originals alone and starts **fresh** cards — same title,
  description, priority, due date and labels, but **no comments, no history and
  no files**. A copy is new work, not a second pointer at the same work.

**The institute's labels come with both**, since they mean the same thing on every
board. **This board's own labels stay behind**, because the other board does not
have them; the sheet names them before you confirm. Anyone **not a member of the destination board is
unassigned**, though; the sheet tells you before you confirm.

## 1.7 My Work

<div class="pair">
  <figure class="ph"><img src="manual/img/mywork-phone.png" alt="My Work on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/mywork-wide.png" alt="My Work in a browser"><figcaption>In a browser</figcaption></figure>
</div>

Everything assigned to you, across every board, grouped by urgency: **overdue**
first, then **today**, then the **next seven days**, then everything else. This is
the fastest way to see what needs you — especially on a phone. Tap any card to
open it. A card that is **finished** on a board with lanes is listed last, under
**Finished**, whatever its date.

## 1.8 Search

<div class="pair">
  <figure class="ph"><img src="manual/img/search-phone.png" alt="Search on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/search-wide.png" alt="Search in a browser"><figcaption>In a browser</figcaption></figure>
</div>

Search lists **every card on every board you're on**, newest first — you don't
have to type anything, and **the keyboard stays shut** until you tap the box, so
you can browse and filter without it covering half the results. Typing narrows by
title and description; it matches whole words and parts of words, but not
misspellings.

Above the results are **filter chips**. The first row is one tap each, plus the
sort control:

- **Archived** — shows **only** archived cards, and hides the live ones. This is
  the other way to find something you archived, alongside a board's own archive.
- **Overdue** — only cards past their due date, leaving out finished ones on a
  board with lanes. Turning it on takes **No due date** off (see Filters below).
- **Sort** — see below.

<div class="pair">
  <figure class="ph"><img src="manual/img/searchFilters-phone.png" alt="The Filters panel on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/searchFilters-wide.png" alt="The Filters panel in a browser"><figcaption>The Filters panel</figcaption></figure>
</div>

The second row starts with **Filters**, which opens a panel with more ways to
narrow the results. The sections start closed; tap
one to open it, and it closes whatever was open before — so the panel stays
readable on a phone. Each heading tells you what it is doing without being
opened (`Board: Fundraising 2026`, `Labels (2)`):

- **Priority** — pick any number of them: **Urgent**, **High**, **Medium**,
  **Low** and **None**. Picking two gives you cards at either. **None** means
  cards with no priority set — it is a choice, not "no filter".
- **Board** — narrow to a single board.
- **Labels** — pick one or several; you get cards carrying **any** of them.
- **Assigned to** — narrow to one person's cards, or back to **Anyone**.
- **Due between** — find cards with a due date in the range you choose. The
  **No due date** chip at the top of the section does the opposite: it finds
  the cards nobody has given a date. Choosing it clears the range, and choosing
  a date clears it, because no card can be both. It also takes the place of
  **Overdue**, for the same reason.
- **Active between** — find cards whose last activity was in the range you choose.
  Activity dates use the institute’s time zone.

For either date range, you can set **From**, **To**, or both. The dates you
choose are included in the results.

Board, Labels and Assigned to each have a **box to type in** at the top, which
narrows the list as you type — quicker than scrolling once there are a lot of
boards or people.

Picks take effect straight away and the panel **stays open**, so you can set
several without reopening it. **Done** closes it.

Whatever you pick comes back as **its own chip** in that second row, so the
answer to "what am I filtering by?" is always one row you can read at a glance —
and tapping a chip removes that filter, the same gesture as everything else. When
anything is active, a **clear-filters** icon appears at the end of the row and
switches every filter off at once. It is only there when there is something to
clear, and the panel carries a **Clear all** button that does the same, because
the panel covers the icon while it is open. Your **Sort** is not a filter and
neither control touches it — the order you chose stays where you put it.

### Sorting

The **Sort** control has three settings:

- **Best match** (the default) — with something typed, the closest matches come
  first; with the box empty, the most recently active cards do.
- **Newest first** — most recently active at the top, whatever you've typed.
- **Oldest first** — the reverse, which is how you find the things nobody has
  touched in months.

"Active" means someone **edited the card, commented on it, or attached or removed
a file**. Just opening a card doesn't count, and neither does subscribing to it.

**Your search survives leaving it.** Open a result, then come back, and the text,
the chips and the board and label picks are all as you left them — you don't have
to rebuild a search to look at a second card. Filters reset when the app is
reloaded, because a filter you set last week isn't one you meant to still be
looking through today.

Search looks at the WORDS you see, not at the formatting, so searching for
`bold text` finds a card that shows **bold** text. One honest limit: it searches
the words of a link, not the address behind it.

If there are more results than fit on screen the app says so, rather than quietly
cutting the list short. Tap a result to open the card.

## 1.9 Notifications

<div class="pair">
  <figure class="ph"><img src="manual/img/alerts-phone.png" alt="Alerts on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/alerts-wide.png" alt="Alerts in a browser"><figcaption>In a browser</figcaption></figure>
</div>

**Alerts** shows everything you've been told about, so nothing is lost if a phone
notification is missed or swiped away. You're alerted when a card is **assigned**
to you, when someone **@mentions** you in a comment, when there's a new comment or
a change on a card you **follow** (one you're assigned to or subscribed to), when a
card arrives in a column you **watch**, and — for admins — when a **new account**
is waiting. If several arrive at once, your phone shows one notification and
Alerts has each of them. Unread items are outlined; tap one to go straight to
what it is about — the card for a card alert, **People** for an account waiting
for approval. A notification shows whether the app is open, in the background
or closed — on a phone and in a browser alike. Tapping it on your phone's lock
screen or in its notification tray, or on your computer's notification, does the
same thing as tapping the item in Alerts, including when the app was not running:
in a browser it opens in the tab you already have open, or in a new one.

Each item has two icons: an **envelope** and a **✕**. The envelope flips between
read and unread — on an unread item it marks it read, and on one you have
already read it puts it **back to unread**, so you can leave something flagged to
come back to. Nothing is sent to anybody when you do that: marking an alert
unread does **not** produce another phone notification, and never notifies the
person whose action it was about. The **✕** dismisses the item for good.

Tapping the item itself opens what it is about and marks it read — so if you
flagged something unread and then look at it, it goes back to read.

At the top of the list, the **envelope** shows **only what is unread** (tap it
again to see everything), **✓✓** marks everything read, and the **sweep** icon
empties the inbox — that last one asks first, because dismissed alerts cannot be
brought back.

Alerts keeps the last **90 days** and clears out anything older on its own, so
the list stays worth reading. Nothing is lost by it — a card keeps its own
comments and activity permanently.

The **gear** opens notification settings, where each kind of notification has an
on/off switch and you can **mute** individual boards with the bell. **You are never
notified about your own actions.**

Push notifications need the device's own permission. The app offers to set it up
once, on the Boards screen after you sign in — or you can open the **gear** here
any time and use **Enable notifications**. It is once per device, and this screen
always says where this device stands — including after you change the setting
outside the app and come back to it. If notifications have been blocked, the
button becomes **Open settings** on a phone; in a browser, allow them from the
site settings behind the icon in the address bar. Notifications follow the
account signed in on the device.

## 1.10 Reporting a problem

<div class="pair">
  <figure class="ph"><img src="manual/img/report-phone.png" alt="Report a problem on a phone, with a report written"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/report-wide.png" alt="Report a problem in a browser, with a report written"><figcaption>In a browser</figcaption></figure>
</div>

If something on a board breaks the institute's rules — a card, a comment, a file,
or the way someone is behaving — tell the administrators: **More → Report a
problem**.

There is one box: **What or who are you reporting, and what is wrong?** Say which
board and card, or which person, and what the problem is, in your own words.
Then **Send**.

- **"Sent. An administrator will reply by email within a day."** The report has
  gone to the institute's administrators by email, with your name and email
  address so they can answer you. They act on it within 24 hours: they can take
  a post down, or remove someone from the app entirely.
- **"Your report was saved but the email did not go out; it will be looked
  at."** The report is kept, and the administrators will still see it; there is
  no need to send it again.

Leave the screen before sending and your words are still there when you come
back. You can send up to five reports an hour. Nobody but the administrators
sees a report.

There is no way to block one colleague: blocking is all or nothing. If someone
should be stopped, report them, and an administrator can remove them from the
app. If @mentions are what bothers you, you can turn mention notifications off
altogether in **Alerts → Settings**.

## 1.11 Help — short films

<div class="pair">
  <figure class="ph"><img src="manual/img/help-phone.png" alt="The list of help films on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/help-wide.png" alt="The list of help films in a browser"><figcaption>In a browser</figcaption></figure>
</div>

**More → Help** lists short narrated films of the app at work, one for each
thing people do in it: signing in, a board, lanes, a card, comments,
attachments, the overview, search, alerts and the rest, then running a board
and its details, then the admins' screens.
Everyone sees every film, so a member can see what an owner or an admin does
and knows whom to ask.

Each film comes in two versions, **on a phone** and **on a computer**, because
the two layouts differ. A film opens on the version for the screen you're
watching on; the two icons above it switch to the other. In a browser a film
has captions; in the phone app, tap the film for its controls and full
screen.

The films show a made-up institute, not your boards, and they play over the
internet, so on a slow connection give one a moment to start.

### Connecting an AI assistant

**More → Help → Connecting an AI assistant**, at the foot of the list, sets
up Claude, ChatGPT or another AI assistant to work in Kanban for you: find
cards, add and change them, and comment. The assistant acts as you and can do
only what you can, and a robot beside your name marks each change it makes.
Administrators, organizers and board owners can connect one.

The page shows the address an assistant connects to. In a browser the
**copy** icon beside it copies it; on a phone the **share** icon sends it,
since you set the assistant up on a computer, at claude.ai or chatgpt.com.
Below the address, Claude and ChatGPT each have a short silent recording of
the connecting, with the steps written under it, so you can read them while
it plays. Any other assistant that can add an MCP server connects to the same
address.

## 1.12 Signing out

**More → Sign out** (in the navigation bar). Signing out clears your session on
this phone or browser and stops it receiving that account's notifications. The
next sign-in shows Google's account chooser, which is how you switch accounts.

---

# Part 2 — For board owners

Two separate things decide what you can do, and it is worth being clear about
which is which.

**Your role** — set by an admin under **People** — says what you can do across
the whole organisation. There are three:

- **Member** — the boards you've been added to, and nothing else.
- **Organizer** — the same, plus **creating new boards**, or cloning one. That
  is the whole of the difference.
- **Admin** — everything, including every board. See Part 3.

**Owning a board** is separate, and belongs to the board rather than to you.
Whoever creates a board owns it, and an owner can make any other member an owner
too. Owning a board says nothing about any other board: a plain member can own
one, an organizer can own none.

**An owner runs the board**: its name, its columns, its colour, who is on it, who else owns
it, archiving it, permanently deleting its cards, and removing anybody's comment.

Everyone else on the board opens the same screen and sees **the member list,
read-only, with owners marked** — so you can always see who to ask.

## 2.1 Creating a board

*Organizers and admins.* On **Boards**, tap **New board** and give it a name.
Every new board starts with three columns — **To Do**, **In Progress**, **Done**
— which you can rename or replace in Settings. **You own the board you create**,
and only an admin can change that.

### Cloning a board

*Organizers and admins.* A program that runs again can
start from a board made for it: its columns, a card for each step, the
description that says how, and the subtasks under each. On **Boards**, press
and hold that board — on a computer, right-click it. Give the clone its own name
and tap **Clone**. The new board opens, with you as its only member and owner.
To be subscribed to every card in the clone, as you are to a card you add,
turn on the **bell** beside Clone first; it starts off, because a big template
would otherwise tell you about every change to every card.

<div class="pair">
  <figure class="ph"><img src="manual/img/clone-phone.png" alt="Cloning a board on a phone: the name field, Clone and its bell, and what the clone holds"><figcaption>On a phone — press and hold the board</figcaption></figure>
  <figure class="wd"><img src="manual/img/clone-wide.png" alt="Cloning a board in a browser"><figcaption>In a browser — right-click the board</figcaption></figure>
</div>

The clone has the same columns, lanes and colour, and each open card in the same place
and lane, with its title, its description and its subtasks, and the institute's
labels; a card that was finished on the old board is finished on the new one.
It has the same details' fields, all empty, and the same **notes**, without their
history. It starts fresh on everything that
belongs to one run of the work: no due dates, nobody assigned, no priorities,
comments, history or files, and no details filled in. Archived cards and the
board's own labels are not cloned. The board you cloned from does not change.

A board made to be cloned can be **marked as a template** in its settings, under
**General**: it then sits under *Templates* in the Boards list, and it is left
out of the overview. Any board can be
cloned, marked or not, and a clone is never marked. The clone's history opens
with one line saying which board it was cloned from; nothing else ties the two.

For a member, pressing and holding a board does nothing more than a tap: a
member who wants a clone asks an organizer. An archived board has to be
restored before it can be cloned.

### Giving a board a colour

*The board's owners and admins.* On **Boards**, tap the **stripe** on the left
edge of the board's card (click it on a computer) and pick a colour; it applies
at once, for everyone who sees the board. **No colour** takes it off. A board
with no colour shows you an empty, dashed stripe to tap. The colour is only for the
Boards list: the board itself looks the same. A clone starts in the colour of
the board it was cloned from.

<div class="pair">
  <figure class="ph"><img src="manual/img/colour-phone.png" alt="Choosing a board's colour on a phone: the colours in a dialog"><figcaption>On a phone — tap the stripe</figcaption></figure>
  <figure class="wd"><img src="manual/img/colour-wide.png" alt="Choosing a board's colour in a browser: the colours beside the stripe"><figcaption>In a browser — click the stripe</figcaption></figure>
</div>

## 2.2 Board settings

<div class="pair">
  <figure class="ph"><img src="manual/img/settings-phone.png" alt="Board settings on a phone: a list of pages, each with a line saying what it holds"><figcaption>On a phone — a list of pages</figcaption></figure>
  <figure class="wd"><img src="manual/img/settings-wide.png" alt="Board settings in a browser: the pages down the side, General open beside them"><figcaption>In a browser — the pages down the side</figcaption></figure>
</div>

Open a board and tap its **settings** (the gear — along the bottom on a phone,
in the header in a browser). Settings is a **list of pages**, each with a line
saying what it holds. On a phone, tap a page to open it, and **Back** returns
to the list. In a browser the list runs down the side with **General** open
beside it; click another page to open it there, and **Back** returns to the
board.

If you don't own the board the icon is a **group of people** instead and says
**About this board**: the same list with **People**, **Labels** and
**History**, and **Details** first when the board has any, and nothing else.

<div class="pair">
  <figure class="ph"><img src="manual/img/roster-phone.png" alt="People as somebody who does not own the board, on a phone"><figcaption>The same on a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/roster-wide.png" alt="People as somebody who does not own the board, in a browser"><figcaption>Not an owner, in a browser — owners marked, no controls</figcaption></figure>
</div>

The pages:

- **General** — rename the board, mark it as a **template** (see *Cloning a
  board*), and archive it (or restore it, once it is archived). This page is the only place that renames a board, which is why a
  member who cannot open it cannot rename a board either.
- **Columns** — add, rename, reorder and delete. This page is the only place
  that renames or deletes a column; on the board a column shows its name, its
  count and its bell. Tap the **pencil** beside a column's name to rename it;
  drag the handle to reorder. Delete one with its **bin**: only once it's
  **empty**, so no cards vanish with it, and it **asks first** because it
  cannot be undone. To clear a column quickly, select its cards on the board
  and move or archive them in one go.

  <div class="pair">
    <figure class="ph"><img src="manual/img/columns-phone.png" alt="The Columns page on a phone: each column with a handle, a pencil and a bin, and a field to add one"><figcaption>On a phone</figcaption></figure>
    <figure class="wd"><img src="manual/img/columns-wide.png" alt="The Columns page in a browser"><figcaption>In a browser</figcaption></figure>
  </div>
- **Lanes** — divide the board into lanes as well as columns (see *Lanes* in
  Part 1). Turn on **Lanes on this board**, then add lanes with the field at
  the bottom, up to twelve. Rename one with its **pencil**, drag its handle to
  reorder, and remove it with its **bin**: only once it's empty, like a
  column. **Finished cards are in** chooses the column whose cards count as
  finished; it starts as the last one. If you delete that column, the last
  column left takes its place, and the app says which before you confirm.
  Turning lanes **off** draws the board as before, and keeps the lanes and
  every card's lane for when you turn them back on.

  <div class="pair">
    <figure class="ph"><img src="manual/img/lanesettings-phone.png" alt="The Lanes page on a phone: the switch, the lanes with their handles, and where finished cards are"><figcaption>On a phone</figcaption></figure>
    <figure class="wd"><img src="manual/img/lanesettings-wide.png" alt="The Lanes page in a browser"><figcaption>In a browser</figcaption></figure>
  </div>
- **Details** — facts about what the board is for, such as its start date,
  the teachers or a meeting link. **Everyone on the board reads them**; its
  owners change them.

  <div class="pair">
    <figure class="ph"><img src="manual/img/details-phone.png" alt="The Details page on a phone: each field's name and value, with a pencil to change it"><figcaption>On a phone</figcaption></figure>
    <figure class="wd"><img src="manual/img/details-wide.png" alt="The Details page in a browser"><figcaption>In a browser</figcaption></figure>
  </div>

  To change a value, tap the **pencil** beside it, type, and tap the **tick**
  (an empty value clears it). A date is picked from a calendar, and a link
  opens when tapped. To add, rename, reorder or remove the fields themselves,
  tap the **pencil** at the top, **Edit fields**: rename one with its pencil,
  drag its handle, or remove it with its **bin**, which asks first and takes
  its value with it. **Add a field** asks for its type (Text, Number, Date or
  Link) and a name. A field's type is chosen once: to change it, remove the
  field and add another. A board can have up to twenty.

  To use the details somewhere else, tap **Copy all details** at the top (on a
  phone, **Share all details**, which offers Copy, WhatsApp and the rest). You
  get every value that is filled in, as text. The text won't change when the
  details do, so on a card, a link to the board is usually better: tap
  **Share** on the board to get it.

  **Start date** and **End date** are dates with fixed names, one of each at
  most, and the only details other screens read, so no other field can be
  called either. A link must start with `http://` or `https://`, and a number
  can have commas between thousands, as in 1,200.

- **People** — who can see the board, and who owns it. Tap the **add-person**
  icon beside the *Members* heading to see who else can be added, type in
  **Filter people** to narrow the list, and tap a name to add them. Removing someone (the **remove-person** icon on their row) also
  **unassigns them from that board's cards** — you're told how many before it
  happens — and takes away their ownership of it if they had any. **Adding them
  back later does not give the ownership back**; turn the switch on again if you
  mean to. Your **own** row shows a **leave** icon instead — use it to step off a
  board you no longer work. Members who don't own the board ask an owner to take
  them off it.

  Each member's row carries a switch that makes that person an **owner**. A line
  at the top of the page says so, and both directions ask before anything
  happens. See below.

  Somebody removed while they have the board open is told they no longer have
  access to it, rather than being left looking at a screen that will not load.

- **Labels** — everything this board's cards can carry, and the one page of
  settings **everyone on the board** gets to change, owner or not.

  <div class="pair">
    <figure class="ph"><img src="manual/img/boardlabels-phone.png" alt="A board's labels on a phone: institute labels with a lock, then the board's own with controls"><figcaption>On a phone</figcaption></figure>
    <figure class="wd"><img src="manual/img/boardlabels-wide.png" alt="A board's labels in a browser"><figcaption>In a browser</figcaption></figure>
  </div>

  The institute's labels come first, with a **lock**: they are on every board,
  and only an admin changes them, in **More → Labels** (Part 3). Below them are
  this board's own, and nobody else sees those. Each has a **pencil** to rename
  it, a **palette** to cycle its colour and a **bin** to delete it; deleting asks
  first and tells you how many cards carry it, because it comes off all of them.
  Add one with the field at the bottom, or from any card with **+**.

  Colours come from a fixed palette so they stay readable on the app's warm
  surfaces. Names are short by design, and two labels on one board can't share
  a name even in different capitals — a card face shows the name and nothing
  else, so "Urgent" and "urgent" would be impossible to tell apart.

- **History** — what has happened to the board itself, newest first. See below.

### Letting somebody else run the board

<div class="pair">
  <figure class="ph"><img src="manual/img/owners-phone.png" alt="The People page on a phone, with an Owner switch on each row"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/owners-wide.png" alt="The People page of Board settings, with an Owner switch on each row"><figcaption>In a browser — the Owner switch sits on each member's row</figcaption></figure>
</div>

Turn a member's switch on and they can run the board exactly as you can; turn it
off and they go back to being an ordinary member, keeping the board and
everything on it. **Both directions ask first** and spell out what changes, so a
stray tap grants nothing. The line above the list says what the switch is for;
the confirmation says what it will do.

Unless you created the board, you can step down the same way — your own switch
works like anyone else's. The confirmation is worth reading: **you cannot undo
it.** You stay on the board and keep using it, but another owner or an admin has
to give ownership back. Step down as the last owner and only an admin can change
the board at all.

The person who **created** the board is marked *created this board*, and their
switch is locked: **only an admin** can take ownership away from them — even when
it is you and you want to hand the board on. Ask an admin.

A board can end up with **nobody** owning it — its creator left it, or an admin
took the last owner off. Nothing is lost, but only an admin can change that board
until somebody is made an owner again.

**Joining or leaving a board yourself.** Neither is self-service for an ordinary
member: an owner of the board adds you, and an owner takes you off. **Leave** is
on your own row in *People* if you own the board. (Admins are the exception,
since they can open any board's settings; a board they haven't joined shows a
**Join this board** button at the top of *People*.)

### The board's history

<div class="pair">
  <figure class="ph"><img src="manual/img/history-phone.png" alt="The History page of Board settings on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/history-wide.png" alt="The History page of Board settings in a browser"><figcaption>In a browser</figcaption></figure>
</div>

The **History** page lists what has happened to the board itself, newest
first, and who did it: who created it, renamed it, archived or restored it;
who added or removed whom; who made someone an owner or stopped being one;
which columns, lanes or details were added, removed, renamed or reordered; who
turned lanes on or off, or chose the finished column; and each detail set or
cleared, with its value. Everyone on the board
sees it, owners or not. What happens to a card is in that card's own
history, on the card.

A robot beside a name marks a change made by an AI assistant on that
person's behalf.

Nobody can edit or delete a line of it. The newest twenty show first; **Show
older** brings in the next twenty.

Some lines name nobody — *The board was archived* rather than *Sara archived
the board*. Those changes were made before the app recorded who made them, and
pieced together afterwards from the institute's daily backups; a time such as
*between 2026-08-12 and 2026-08-13* means the change happened somewhere in that
span. Changes made from an out-of-date copy of the app before 3 November 2026
name nobody too; an out-of-date copy can no longer change a board.

## 2.3 Archiving a board

Boards **archive**, they don't get hard-deleted, so nothing is lost by accident.
An **Archived** section sits at the bottom of your board list, holding the
archived boards you belong to — open one from there and use **Restore board** in
its settings, under **General**, to bring it back. It stays collapsed unless
something is actually archived, and only an owner of that board (or an admin)
can restore it.

Archiving a board **puts its work away too**: its cards drop out of everyone's
**My Work** and **Search**, and it stops sending notifications and due-date
reminders. Nothing is deleted — restore the board and all of it comes straight
back, exactly as it was.

## 2.4 Deleting cards

**Anyone on the board archives** cards; **its owners and admins can delete** them
permanently. Archiving keeps a card out of the way but recoverable; deletion is
final and takes its comments and history with it. When in doubt, archive.

---

# Part 3 — For admins

Admins manage **people**, look after the **institute labels**, and read **Stats**. They
can also open, run and join **every** board, whether or not they were added to
it — the one exception to boards being private.

## 3.1 The People screen — approving new users

<div class="pair">
  <figure class="ph"><img src="manual/img/people-phone.png" alt="The People screen on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/people-wide.png" alt="The People screen in a browser"><figcaption>In a browser</figcaption></figure>
</div>

Open **More → People**. At the top, **Waiting for approval** lists new
accounts, each with **Approve** and **Reject**: a new account sees nothing
until you approve it, and once you do their screen unlocks live, wherever they
are. Admins also get a push notification when someone is waiting.

Below, **Everyone** lists the rest, one compact row each: the name, the
address, and the person's **role as a coloured tag** — *Admin* filled in, 
*Organizer* tinted, *Member* outlined — so you can pick out the admins and
organizers at a glance. A disabled or rejected account also carries a red tag
saying so.

## 3.2 Managing a user

To change someone, tap the **three dots** at the end of their row. The sheet
that opens shows their **role** with the current one marked, and **Disable
access** (or **Restore access**):

- **Member** — sees only the boards they've been added to.
- **Organizer** — the same, plus **creating boards**. That is the only
  difference. They own the boards they create, and nothing on anyone else's.
- **Admin** — everything: every board, the institute labels, Stats, and approving
  accounts and changing roles.
- **Disable access** — whatever they have open switches to an "Account
  disabled" screen straight away, wherever they are, and they cannot sign back
  in. **Their card assignments are kept** so nothing is left ownerless — an
  owner of that board can reassign at leisure. **Restore access** brings them
  back. Nothing is ever deleted.

  If they are the **only owner of a board**, the confirmation names it. Disabling
  still goes ahead — losing access is usually the urgent half — but that board
  then needs a new owner, which you can give it from its settings, under **People**.

Every change asks you to **confirm**, spelling out what it will actually let that
person do, so a stray tap can't promote or lock out anyone. Your own row has no
dots: you **cannot change your own access**, which is what stops an admin
locking themselves out.

**Who runs a board is NOT set here.** It is set on the board, under
*Board settings → People*, and is independent of the role above. An admin can
open any board and give anybody ownership of it.

## 3.3 Institute labels

<div class="pair">
  <figure class="ph"><img src="manual/img/labels-phone.png" alt="The institute labels in More, then Labels, on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/labels-wide.png" alt="The institute labels in a browser"><figcaption>In a browser</figcaption></figure>
</div>

Open **More → Labels**. These are the institute's labels, on every board, and
this is the only place they change: on a board they show with a lock, for you
too. Add one with the field at the bottom; a **pencil** renames, a **palette**
cycles the colour, and a **bin** deletes. A change here reaches every card that
carries the label, on boards you may not be on, so deleting asks first and
tells you how many cards carry it, live and archived separately.

A board's own labels are not here: anyone on that board looks after them, in
its settings under **Labels**.

## 3.4 Stats — how the boards are being used

<div class="pair">
  <figure class="ph"><img src="manual/img/stats-phone.png" alt="Stats on a phone"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/stats-wide.png" alt="Stats in a browser"><figcaption>In a browser</figcaption></figure>
</div>

**More → Stats.** Admins only. It answers "is this being used, and by whom?" The
counts say how much somebody used the boards, not how well they worked: a
hundred small edits and one long evening's thinking look nothing alike here.

Three controls sit above the chart:

- **The board** — one board, or **All boards**. Archived boards stay in the list
  and are marked, because archiving a board doesn't retract the work that
  happened on it.
- **Daily / Weekly / Monthly** — the three calendar icons. Weeks run
  **Sunday to Saturday** and months are real calendar months, not rolling
  windows, so a week here is the week everyone means.
- **What to measure** — cards created, cards archived, comments, **active
  people**, **changes**, files added, files removed, and what people's AI
  assistants did: **agent reads**, **agent writes** and **agent actions**.

**Active people** counts how many *different* people changed something that day —
not who signed in. Opening the app or reading a card changes nothing; creating,
editing, moving, commenting, attaching or deleting does, and so does changing a
board, its notes or a label.

**Changes** counts how many times they did. One save is one change, however much
of the card it touched, and several cards moved, archived or deleted together
count one each.

**Agent actions** stacks two counts in one bar: **reads**, when an AI assistant
looked something up, and **writes**, when it changed something. One request to
the board is one action, however many cards it covered. These figures are always
for all boards, because an assistant can read several at once.

Changes and the agent measures were not counted before they were added, so their
charts begin on that day and say which it was.

The chart scrolls sideways when there are more bars than fit; **tap a bar** for
its exact figure and date. The vertical scale fits the bars in view, so it
changes as a much taller bar scrolls into or out of the window — the numbers on
the left always show the current scale. The **last bar is outlined rather than
filled** because today isn't finished yet — a half-day next to whole ones would
read as a decline that hasn't happened. Below it, **Files stored** gives the
total size held across all attachments.

### Tap a bar to see what is behind it

<div class="pair">
  <figure class="ph"><img src="manual/img/statsDetail-phone.png" alt="Agent actions on a phone, with a bar selected and each person's reads and writes under it"><figcaption>On a phone</figcaption></figure>
  <figure class="wd"><img src="manual/img/statsDetail-wide.png" alt="Agent actions in a browser, with a bar selected and each person's reads and writes under it"><figcaption>In a browser</figcaption></figure>
</div>

Selecting a bar adds a panel underneath it, and what the panel shows depends on
what you are measuring:

- **Active people** lists **who** — the actual people who did something in that
  day, week or month.
- **Agent reads, writes and actions** list each person whose assistant did
  something, the most first, with their count.
- **Changes** lists the people with their counts, and then the boards.
- **Everything else** lists **which boards**, largest first. **Tap a board to go
  straight to it.**

Tap the same bar again to put the panel away. There is no panel until you select
something, on purpose: without a bar chosen it would have to cover the whole
year, which is a different question.

Come back from a board and Stats is exactly as you left it — same board filter,
same period, same measure, same bar selected.

History goes back **twelve months** and is kept indefinitely. Figures for past
days are counted once and stored, so the screen opens instantly however much
history there is; only the current day is worked out live.

## 3.5 The weekly activity email

Every Monday morning each admin gets an email about the week before, Sunday to
Saturday: how many people were active and how many used an AI assistant, who did
what by hand and through their assistant, the changes on each day, the busiest
boards, and the boards with the most overdue cards that morning. A board's name
opens the board, and **Open Stats** opens Stats.

It is on unless you turn it off: **Alerts → the gear → Weekly activity email**.
Only admins see that switch, and turning yours off changes nobody else's.

---

# Part 4 — "How do I…?" quick answers

**…see how something is done?**
**More → Help**, and pick the film. Each one comes as it looks on a phone and on
a computer.

**…let Claude or ChatGPT work on my boards?**
**More → Help → Connecting an AI assistant**: copy the address, then follow
the steps for your assistant on a computer.

**…get in for the first time?**
Sign in with your @oursabeel.com Google account, then wait on the approval screen
until an admin lets you in (it updates by itself).

**…add a card?**
Open the board → **+ Add card** at the foot of a column → type a title → Enter. On a board with lanes in a browser, use the **+** on a column's heading or beside a lane's name instead.

**…change a card's priority, due date, or assignees?**
Open the card → tap a priority / due date / **Assign someone** → choose.

**…move a card to another column?**
In a browser, drag it. On a phone, long-press it and pick the column — or open the
card and change the **column** dropdown.

**…move or copy cards to a *different board*?**
Select them (tick boxes, or long-press on a phone) → **move**/**copy to another
board** → pick the board and column.

**…keep links and how-tos where everyone on a board can find them?**
In the board's **notes**: the notes icon in the board's header in a browser, or
the page in front of the first column on a phone → **pencil** → write → **Save**.

**…find a card I can't see?**
**Search** (its words), or **My Work** if it's assigned to you.

**…share a card with a colleague?**
Open the card → **Share** → send the link. They open it and land on the card (if
they're a member of its board).

**…see everything assigned to me?**
**My Work** — grouped overdue → today → next seven days.

**…report a post or a person?**
**More → Report a problem** → say what or who, and what is wrong → **Send**. An
administrator replies by email within a day.

**…stop a noisy notification?**
**Alerts → Settings** → switch off that kind, or **mute** the board.

**…keep an alert to deal with later?**
**Alerts** → the **envelope** on its row puts it back to unread. Tap the envelope
at the top of the list to show only those. Nobody is notified again.

**…create a board?** *(organizers and admins)*
**Boards → New board** → name it. You own the board you create.

**…start a program from a template board?** *(organizers and admins)*
On **Boards**, press and hold the template (right-click on a computer) → a new
name → **Clone**. Its columns and open cards come along, without dates or
assignees. Turn on the bell beside Clone to be subscribed to every card.

**…colour a board in the Boards list?** *(the board's owners)*
On **Boards**, tap the stripe on the board's left edge → pick a colour.

**…rename a board?** *(the board's owners)*
Open the board → **settings** → **General**. That page is the only place that does it.

**…rename, add or delete columns?** *(the board's owners)*
Open the board → **settings** → **Columns**.

**…record a board's start date, its teachers or a meeting link?** *(the board's owners)*
Open the board → **settings** → **Details** → **Add details**, add the fields,
then fill them in.

**…divide a board into lanes?** *(the board's owners)*
Open the board → **settings** → **Lanes** → turn on **Lanes on this board**,
then add the lanes.

**…see how every program is going?**
**Boards** → **Overview** at the top. It's there once you're on a board with
lanes.

**…add a label?** *(anyone on the board)*
Open any card → **+** beside its labels. It belongs to that board. A label for
every board is an institute label: an admin adds it in **More → Labels**.

**…rename or delete a label?** *(anyone on the board, for its own labels)*
Open the board → **settings** (**About this board** if you don't own it) →
**Labels**. Labels with a lock are the institute's: an admin changes those in
**More → Labels**. Deleting removes the label from every card that carries it,
and tells you how many first — counting live cards and archived ones separately,
because a card in the archive is one no board will show you.

**…follow a card that isn't mine?**
Open it → the **bell** in the header. It appears under **My work → Subscribed**,
and you'll hear about its comments and changes.

**…know when a card lands in a column?**
The **bell** on the column (on a phone, in the row along the bottom) → you're
told whenever a card arrives in it.

**…know when a card lands in a lane?**
On a board with lanes, the **bell** beside the lane's name → you're told
whenever a card arrives in that lane, in any column.

**…find every card with a particular label?**
**Search → Filters → Labels**, and pick one. Pick more than one and you get cards
carrying **any** of them. Each pick becomes a chip; tap it to drop it.

**…search within one board only?**
**Search → Filters → Board**. It becomes a chip like everything else — tap the
chip to go back to searching everywhere.

**…find everything urgent *or* high?**
**Search → Filters → Priority**, and tap both. Priority takes as many as you
want, unlike the other sections.

**…find cards nobody has given a priority?**
**Search → Filters → Priority → None.**

**…see what someone else is working on?**
**Search → Filters → Assigned to**, and pick them. Type in the box at the top of
the list to find them quickly.

**…see what's changed lately — or what has gone stale?**
**Search → Sort → Newest first** for the first, **Oldest first** for the second.
"Active" counts edits, comments and files.

**…give a file a sensible name?**
Rename it in the box that appears when you pick it, **before** it uploads. You
cannot rename it afterwards — remove it and attach it again.

**…clear every filter at once?**
The **clear-filters** icon at the end of the chip row, or **Clear all** inside
the Filters panel. It only appears when something is actually filtering, and it
leaves your **Sort** alone.

**…see how much the boards are being used?** *(admins)*
**More → Stats** — cards created and archived, comments, how many different
people were active, changes, files, and what AI assistants did, by day, week or
month. Your AI assistant can answer the same questions if you ask it.

**…stop the weekly activity email?** *(admins)*
**Alerts → the gear**, and turn off **Weekly activity email**.

**…see which boards those numbers came from?** *(admins)*
**Tap a bar.** The panel underneath lists the boards behind it, largest first,
and tapping one opens that board. On **Active people** it lists the people
instead.

**…add someone to a board?** *(the board's owners)*
Board **settings → People** → add them. (They must be an approved account first.)

**…let someone else run a board with me?** *(the board's owners)*
Board **settings → People** → turn on the switch on their row → confirm.

**…find out who runs a board I'm on?** *(anyone)*
Open the board → **About this board** — or **Board settings**, if you are one of
them → **People**. Owners are marked on it either way.

**…find out who archived a board, or who added or removed someone?** *(anyone on the board)*
Open the board's settings (**About this board** if you don't own it) → **History**.

**…hand a board on when I created it?** *(needs an admin)*
Ask an admin. Only they can take ownership off whoever created a board — the
creator cannot even do it themselves.

**…delete a card?** *(the board's owners, and admins)*
Open the card → delete. Everyone else **archives** instead.

**…let a new team member in?** *(admins)*
They sign in once with Google → **More → People** → **Approve** their pending
card.

**…make someone an organizer or admin?** *(admins)*
**People** → the **⋮** at the end of their row → the role → confirm the dialog. This does NOT
decide who runs a board — that lives on the board itself.

**…disable someone who left?** *(admins)*
**People** → the **⋮** at the end of their row → **Disable access** → confirm. Their assignments and history
stay.

---

## Troubleshooting

| What you see | What it means | What to do |
|---|---|---|
| "Waiting for approval" after signing in | Your account awaits admin approval | Ask your admin; the screen unlocks by itself once approved |
| "Can't reach the server" after signing in | The app couldn't check your account: a slow or dropped connection | Nothing to do: it tries again by itself. **Try again** asks at once; your account is fine |
| "Before you continue" after approval | The institute's rules, which every account accepts once | Read them and tap **I agree**; it does not come back |
| "Your report was saved but the email did not go out" | Your report is kept, but its email failed | Nothing to do: the administrators will still see it |
| "You have sent 5 reports in the last hour" | Five reports an hour is the most one account can send | Wait a while; or tell an administrator directly |
| You can't sign in at all, or see "Wrong account" | Only @oursabeel.com Google accounts are allowed | Use your work account, not a personal one |
| "Update needed" when the app opens | This version of the phone app is too old to keep working | Tap **Open Google Play** (or **Open TestFlight** on an iPhone) and install the update; nothing on your boards is lost |
| "Still setting up your account" on a first sign-in | The server is taking longer than usual to set up a new account | Tap **Try again** in a minute; your account is fine |
| A card's due date is red | The card is overdue | Open it and update the date, or get the work done |
| "This card is unavailable" from a shared link | You're not a member of its board, or the card was deleted | Ask one of that board's owners to add you |
| A column won't delete | It still has cards in it | Move or archive its cards first, then delete the column |
| Removing a board member warns about cards | They're assigned to cards on that board | Those cards are unassigned automatically; the warning just says how many |
| No push notifications arriving | Permission not granted on this device, or that kind is muted | Allow notifications when the app asks, and check **Alerts → Settings** |
| A red "Live data error" bar | The app couldn't reach the server | It clears when the connection recovers, and when you leave the screen; if it persists, tell Faisal what the bar says |
| "You no longer have access to this board" | Somebody removed you from it, or archived it, while you had it open | Go back to your board list. Ask one of that board's owners if you should still be on it |
| Text you underlined loses its underline | Cards hold bold, italic, lists and links — underline is not one of them, and a keyboard shortcut can set it even though no button offers it | Use **bold** or *italic* instead |
| Pasted text lost its headings or colours | Only the five formatting options survive a paste — but every word does | Nothing to do; reformat the parts you want bold or bulleted |

# Appendix — What's new

The changes you would notice, newest release first. Fixes for things that
looked or behaved wrong are listed too, so you know a problem you met is gone.

## 0.33.1 — December 2026

- **A card's link opens at once.** On a slow connection, tapping one seemed to
  do nothing, and after several taps **Back** seemed stuck on the card.

## 0.33.0 — December 2026

- **Links to a card or a board open in the app** on an Android phone or an
  iPhone, wherever you tap them: WhatsApp, an email, a note, another card. On a
  computer they open in the browser, as before.
- **Share a board.** The Share icon at the top of a board gives out its link, as
  a card's does. It gives nobody access: only people who can already see the
  board can open it.
- **Copy all details.** One tap on a board's Details copies the board's name and
  every detail that is filled in, ready to paste into a message or an AI
  assistant. On a phone it opens the share menu.
- **The Agent actions bar in Stats no longer disappears** on Android after you
  look at Agent reads or Agent writes.

## 0.32.0 — December 2026

- **Files on comments.** The paperclip under the comment box adds files to a
  comment, with or without words. They are in the card's Attachments too, and
  deleting the comment deletes them. An AI assistant can add and read them.
- **Stats counts everything people do**, edits and deletes included, and has new
  measures: **Changes**, and what people's AI assistants read and changed. Tap a
  bar to see whose they were. An admin's AI assistant can read Stats.
- **A weekly activity email for admins**, on Monday mornings. Turn it off in
  **Alerts → the gear**.
- **A long file name wraps in a card's Activity** instead of running off the
  page.
- **An unsent comment stays when you resize the browser window.** Making the
  window much narrower or wider used to clear it.
- **A card ticked while others are being archived or moved stays ticked.** On a
  slow connection it could lose its tick.

## 0.31.2 — December 2026

- **Signing out works without a connection.** On a phone that was offline it
  never finished.
- **An AI assistant adds each card, board and comment once.** When a reply
  was lost on the way back, it could add the same one twice.

## 0.31.1 — December 2026

- **Stats charts line up properly.** The numbers on the left and the
  horizontal gridlines sit level with the bars, including in browsers that
  show a horizontal scrollbar.
- **Opening a board from a Stats bar and coming Back keeps that bar in view**,
  so the chart, the figure above it and the breakdown still describe the same
  bar.

## 0.31.0 — December 2026

- **Stats charts scale to the bars you're looking at.** When one bar is much
  taller than the rest, the other bars stay readable: the vertical scale now
  fits the visible bars and updates as you scroll sideways, with the numbers on
  the left always matching the current scale. A quiet stretch shows a single
  zero at the bottom.
- Routine dependency and security updates across the app and backend.

## 0.30.1 — December 2026

- **On an iPhone, Choose a file and Photo library open again.** Picking
  either in "Where from?" closed the sheet and showed nothing, and the
  paperclip stayed grey. Only Take a photo worked.
- **A file you open or share keeps its name**, Arabic and other non-Latin
  names included, instead of arriving with a string of letters in front.
- **At the largest text sizes** the Overview button sits under "Boards"
  instead of being cut off at the edge of the screen.

## 0.30.0 — December 2026

- **Connecting an AI assistant.** More → Help has a page for letting Claude
  or ChatGPT work on your boards. It gives the address to copy (to share, on
  a phone), and for each assistant a short recording of connecting it, with
  the steps written under it so you can follow along while it plays.
- **Mark all read** no longer fails when one of your alerts was already
  dismissed, in another tab or on another device. It marks everything else
  read.

## 0.29.0 — December 2026

- **Editing a link works like Google Docs.** Put the cursor in a link, right
  beside it, or select part of it, and tap the link button: it opens as
  **Edit link** with the whole link. Selecting across several links joins
  them into one. **Remove link** keeps the words.
- **On the website**, paragraphs in a description, comment or the board's
  notes are separated by a blank line, as they are on phones. In a list,
  **Shift+Enter** starts a new item.
- **On an iPhone**: tapping near the edge of a text box starts typing in it;
  typing on the empty line under a list no longer turns it into a bullet; and
  the link button opens **Edit link** on a link that comes after a list.

---

*Manual source: `docs/USER-MANUAL.md`. Its images live in `docs/manual/img/` and
are regenerated from the seeded dev stack by `node scripts/manual-shots.mjs`
(every one except `pending.png`, which needs an unapproved account; `rules.png`
is taken by withdrawing a seeded account's acceptance first). The PDF is
built from the markdown by `npx sabeel-ci render-manual`. When what a screen
does changes, update the text with it, and the pictures and PDF at the
release.*
