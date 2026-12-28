/**
 * THE HELP FILMS, as a script: for each film in `HELP_VIDEOS`, who it signs
 * in as, where it starts, and what is said over what is done.
 *
 * Each step's `say` is one line of narration, rendered by `sabeel-ci films tts`; its `do`
 * is what happens on screen while it is said, through the helpers
 * `record.mjs` hands it (`tap`, `type`, `highlight`, …), which draw the touch
 * or the pointer so a viewer can follow. Every film is recorded in a freshly
 * built guide world (`world.mjs`), so what one film changes is not in the
 * next. A step with `cut` is in that cut alone: what a phone and a computer
 * do differently — one column at a time, a press and hold, a drag.
 *
 * THE NARRATION IS A COLLEAGUE TALKING YOU THROUGH THE SCREEN: whole
 * sentences, "you", contractions, and the reason when it helps. Never a list
 * of labels read out ("Add card. Type a title. Tap Add."), which is what the
 * first films of the sister app sounded like, and why they read as stiff.
 * Read a new line aloud before rendering it.
 */
import { addDays, todayInOrgTz } from '@sabeel/shared';

/** A small PDF to attach: a supplier's quote. */
const QUOTE = {
  name: 'IMG_20261026_114502.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from(
    '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
      '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
  ),
};

export const TUTORIALS = [
  // ---------------------------------------------------------------- everyone
  {
    id: 'signing-in',
    as: null,
    start: '',
    // Omar as a brand-new account: waiting for approval, and not yet agreed to the rules.
    before: (w) => w.setAccess(w.uids.omar, { role: 'member', status: 'pending', rulesAccepted: false }),
    steps: [
      { say: "Welcome to Sabeel Kanban! Let's get you signed in.", do: (t) => t.wait(600) },
      {
        say: "You sign in with Google, using your oursabeel.com account. That's the only kind of account that works here, so there's no extra password to remember.",
        do: (t) => t.highlight(t.btn('Sign in with Google')),
      },
      {
        say: "You'll see Sign in with email just underneath. You can ignore that one. Your staff account always uses Google.",
        do: (t) => t.highlight(t.btn('Sign in with email')),
      },
      {
        say: "If you're using the phone app, sign in on the website once first. That sets your account up, and from then on the app works just fine.",
        do: (t) => t.wait(400),
      },
      {
        say: "So let's tap Sign in with Google.",
        do: async (t) => {
          await t.fakeTap(t.btn('Sign in with Google'));
          await t.devSignIn('omar');
          await t.waitFor(t.text('Waiting for approval'), 40000);
        },
      },
      {
        say: "The very first time, you'll land here. Your account is waiting for an admin to approve it. There's nothing you need to do, so just leave this open.",
        do: (t) => t.highlight(t.text('Waiting for approval')),
      },
      {
        say: "As soon as they let you in, the page moves on by itself. No need to refresh.",
        do: async (t) => {
          await t.wait(2500);
          await t.world.setAccess(t.world.uids.omar, { role: 'member', status: 'active' });
          await t.waitFor(t.text('Before you continue'), 30000);
        },
      },
      {
        say: "Next come the institute's rules. They're worth a quick read, and you'll only see them this once.",
        do: async (t) => {
          await t.scroll(260);
          await t.scroll(-260);
        },
      },
      {
        say: "When you're ready, tap I agree.",
        do: (t) => t.tap(t.btn('I agree')),
      },
      {
        say: "And you're in! These are your boards, and you're all set to get to work.",
        do: (t) => t.waitFor(t.text('Fundraising 2026'), 30000),
      },
    ],
  },
  {
    id: 'getting-around',
    as: 'omar',
    start: '',
    steps: [
      { say: "Let's take a quick look around, so you know where everything is.", do: (t) => t.wait(600) },
      {
        say: "On a phone, the menu runs along the bottom of the screen. It's there on every list, and steps aside when you open a board or a card.",
        cut: 'phone',
        do: (t) => t.highlight(t.btn('Boards')),
      },
      {
        say: "On a computer, the menu runs down the left side, and it stays put wherever you are.",
        cut: 'computer',
        do: (t) => t.highlight(t.btn('Boards')),
      },
      {
        say: "Boards is home. It lists every board you've been added to.",
        do: (t) => t.highlight(t.text('Fundraising 2026')),
      },
      {
        say: "Tap the star next to a board you use a lot, and it stays at the top of the list.",
        do: (t) => t.tap(t.btn('Star Weekend School')),
      },
      {
        say: "My Work gathers every card that's assigned to you, from all your boards, so you never have to go hunting.",
        do: async (t) => {
          await t.tap(t.btn('My Work'));
          await t.waitFor(t.text('My work'));
        },
      },
      {
        say: 'Search finds any card on your boards by the words in it.',
        do: async (t) => {
          await t.tap(t.btn('Search'));
          await t.waitFor(t.placeholder('Search cards across your boards'));
        },
      },
      {
        say: "Alerts is where you'll find anything you've been told about, like a card being assigned to you, or someone mentioning you in a comment.",
        do: async (t) => {
          await t.tap(t.btn(/^Alerts/));
          await t.waitFor(t.text('Notifications'));
        },
      },
      {
        say: 'And More has everything else: reporting a problem, signing out, and Help, which is where these films live.',
        do: async (t) => {
          await t.tap(t.btn('More'));
          await t.highlight(t.btn('Help'));
        },
      },
      {
        say: "If you're an admin, you'll find People and Stats in here too. Tap Cancel, and you're back where you were.",
        do: async (t) => {
          await t.wait(2200);
          await t.tap(t.btn('Cancel'));
        },
      },
    ],
  },
  {
    id: 'board',
    as: 'omar',
    start: '',
    steps: [
      {
        say: "Let's open a board. Just tap on its name.",
        do: async (t) => {
          await t.tap(t.text('Fundraising 2026'));
          await t.waitFor(t.card('Book the venue'));
        },
      },
      {
        say: "On a phone, you see one column at a time. The top tells you which column you're looking at, and how many there are.",
        cut: 'phone',
        do: (t) => t.highlight(t.text('1 of 4')),
      },
      {
        say: 'Tap the arrows on either side to move between columns, or just swipe across.',
        cut: 'phone',
        do: async (t) => {
          await t.tap(t.btn('Next column'));
          await t.wait(700);
          await t.tap(t.btn('Next column'));
          await t.wait(700);
          await t.tap(t.btn('Previous column'));
          await t.tap(t.btn('Previous column'));
        },
      },
      {
        say: 'On a computer, you see every column side by side, from the first all the way across to Done.',
        cut: 'computer',
        do: (t) => t.highlight(t.id('board-columns')),
      },
      {
        say: "This icon opens the board's notes: the links and how-tos everyone on the board shares. There's a short film about them too.",
        do: (t) => t.highlight(t.btn('Board notes')),
      },
      {
        say: "Each card shows the important bits at a glance: who it's assigned to, when it's due, how urgent it is, and its labels.",
        do: (t) => t.highlight(t.card('Confirm the caterer')),
      },
      {
        say: "Anything past its due date turns red, so it's easy to spot.",
        do: (t) => t.highlight(t.card('Book the venue')),
      },
      {
        say: "A card that's broken into subtasks says how many it has.",
        do: (t) => t.highlight(t.card('Draft the donor letter')),
      },
      {
        // The subtask is in In Progress: on a phone, one column along.
        say: 'And each subtask names the card it belongs to, so you can see what goes together.',
        do: async (t) => {
          if (t.phone) {
            await t.tap(t.btn('Next column'));
            await t.wait(700);
          }
          await t.highlight(t.card('Design the programme'));
          if (t.phone) await t.tap(t.btn('Previous column'));
        },
      },
      {
        say: 'To add a card, tap Add card at the bottom of the column.',
        do: (t) => t.tap(t.btn('+ Add card')),
      },
      {
        say: 'Give it a short title.',
        do: (t) => t.type(t.placeholder('Card title'), 'Invite local businesses'),
      },
      {
        say: "The bell beside it is already on, so you'll hear about anything that happens on your new card. Tap it if you'd rather not.",
        do: (t) => t.highlight(t.btn('Subscribe to this card')),
      },
      {
        say: "Then press Enter. That's all there is to it.",
        do: (t) => t.press('Enter'),
      },
      {
        say: 'And there it is. Tap any card to open it and see everything about it.',
        do: (t) => t.highlight(t.card('Invite local businesses')),
      },
      {
        say: "And if you'd like to know whenever a card lands in a column, tap the bell on that column. You won't follow every card in it. You'll just hear when a new one arrives.",
        do: async (t) => {
          await t.tap(t.btn('Watch To Do'));
          await t.waitFor(t.btn('Stop watching To Do'));
        },
      },
    ],
  },
  {
    id: 'notes',
    as: 'omar',
    start: '',
    steps: [
      {
        say: "Every board has a page of notes for the things nobody's assigned: the links, forms and how-tos the team keeps reaching for. Let's open a board.",
        do: async (t) => {
          await t.tap(t.text('Fundraising 2026'));
          await t.waitFor(t.card('Book the venue'));
        },
      },
      {
        say: 'On a phone, the notes are the page in front of the first column. Tap the notes icon where the left arrow would be, or just swipe across.',
        cut: 'phone',
        do: async (t) => {
          await t.tap(t.btn('Board notes'));
          await t.wait(900);
        },
      },
      {
        say: "On a computer, the notes icon at the top opens them beside the columns. They'll stay open for you on this board until you close them.",
        cut: 'computer',
        do: (t) => t.tap(t.btn('Board notes')),
      },
      {
        say: 'A link opens with one tap. And if you paste in a link to a card, it opens the card, right here in the app.',
        do: (t) => t.highlight(t.text('Gift Aid declaration')),
      },
      {
        say: "It says who changed them last, and when, so you can tell if they're out of date.",
        do: (t) => t.highlight(t.text(/^Edited by /, false)),
      },
      {
        say: "Anyone on the board can change them. Tap the pencil.",
        do: async (t) => {
          await t.tap(t.btn('Edit notes'));
          await t.waitFor(t.editor());
        },
      },
      {
        say: "It's the same editor as a card's description: bold, lists and links. A bold line makes a good heading.",
        do: (t) => t.highlight(t.btn('Bold')),
      },
      {
        say: "Add what the team needs, and tap Save. Anything with a person or a date belongs on a card, though, not in the notes.",
        do: async (t) => {
          await t.tap(t.editor());
          await t.press('Control+End');
          await t.press('Enter');
          await t.typeFocused('Turn on the bell for To Do, so new requests reach you.');
          await t.tap(t.btn('Save'));
          await t.waitFor(t.text('Turn on the bell for To Do, so new requests reach you.'));
        },
      },
      {
        say: 'Every change is kept. The clock shows the history: who saved each version, when, and how many lines it added and removed.',
        do: async (t) => {
          await t.tap(t.btn('Notes history'));
          await t.waitFor(t.btn(/^Faisal, /));
        },
      },
      {
        say: 'Open a version to see the notes as they were then.',
        do: async (t) => {
          await t.tap(t.btn(/^Faisal, /));
          await t.waitFor(t.id('notes-version'));
        },
      },
      {
        say: "And Restore puts them back as the newest version. The ones after it stay in the list, so nothing's ever lost.",
        do: (t) => t.highlight(t.btn('Restore this version')),
      },
    ],
  },
  {
    id: 'lanes',
    as: 'omar',
    start: (w) => w.board('summer-camp'),
    steps: [
      {
        say: "Some boards are divided into lanes as well as columns. A program's board might have a lane for the planning, one for the programme, and one for the venue.",
        do: (t) => t.highlight(t.label(/^Planning,/)),
      },
      {
        say: "Every lane runs through every column, in the same order, so a lane stays in one place wherever you look. Beside each lane is how many of its cards are finished, out of all of them.",
        do: (t) => t.highlight(t.label(/^Programme,/)),
      },
      {
        say: "The count turns green once every card in the lane is finished, and red when a card that isn't finished is past its date. Here, something in the programme is running late.",
        do: (t) => t.highlight(t.card('Plan week one')),
      },
      {
        say: "One column holds the finished cards, usually the last. A finished card is never late, even after its date has passed.",
        do: async (t) => {
          if (!t.phone) await t.highlight(t.card('Book the campsite'));
          else await t.wait(600);
        },
      },
      {
        say: "To add a card, tap a plus, type its title, and choose where it goes.",
        do: async (t) => {
          // The phone adds from its column and asks for the lane; the
          // computer's grid adds from the lane's + and asks for the column.
          if (t.phone) {
            await t.tap(t.btn('+ Add card'));
            await t.type(t.placeholder('Card title'), 'Order the tents');
            await t.select(t.label('Lane'), 'Venue');
          } else {
            await t.tap(t.btn('Add a card to the Venue lane'));
            await t.type(t.placeholder('Card title'), 'Order the tents');
            await t.select(t.label('Column'), 'To Do');
          }
        },
      },
      {
        say: 'Add it, and there it is, in its lane.',
        do: async (t) => {
          await t.tap(t.btn(t.phone ? 'Add' : 'Add card'));
          await t.waitFor(t.card('Order the tents'));
          await t.highlight(t.card('Order the tents'));
        },
      },
      {
        say: "To move a card to another lane, open it. Its lane is right beside its column.",
        do: async (t) => {
          await t.tap(t.card('Recruit volunteers'));
          await t.highlight(t.label('Lane'));
        },
      },
      {
        say: "Choose another lane, and the card moves. Everyone following the card hears about it, just as when it changes column.",
        do: (t) => t.select(t.label('Lane'), 'Programme'),
      },
      {
        say: "Tap the bell beside a lane, and you'll be told whenever a card arrives in it, in any column.",
        do: async (t) => {
          await t.tap(t.btn('Back'));
          await t.highlight(t.btn('Watch the Venue lane'));
        },
      },
      {
        say: "The board's owners switch lanes on and name them in its settings, under Lanes.",
        do: (t) => t.highlight(t.btn('About this board')),
      },
    ],
  },
  {
    id: 'card',
    as: 'omar',
    start: (w) => w.board('fundraising'),
    steps: [
      {
        say: 'Tap a card to open it. Everything about the card is in one place.',
        do: async (t) => {
          await t.tap(t.card('Confirm the caterer'));
          await t.waitFor(t.btn('Share card'));
        },
      },
      {
        say: "The title's at the top. If you need to change it, tap the pencil.",
        do: (t) => t.highlight(t.btn('Edit title')),
      },
      {
        say: "Just below, you can see which column the card is in. Pick another one here, and the card moves without you going back to the board.",
        do: (t) => t.highlight(t.label('Column')),
      },
      {
        say: 'The description holds the details. Tap the pencil next to it to start writing.',
        do: (t) => t.tap(t.btn('Edit description')),
      },
      {
        say: 'Type away as normal. The buttons along the top let you add bold, italics, lists and links.',
        do: async (t) => {
          await t.type(t.editor(), 'Ask about a vegetarian option, and give them the final head count by Friday.');
          await t.highlight(t.btn('Bold'));
        },
      },
      { say: "When you're happy with it, tap Save.", do: (t) => t.tap(t.btn('Save')) },
      {
        say: 'You can set how urgent the card is, from low all the way up to urgent.',
        do: (t) => t.tap(t.btn('Priority urgent')),
      },
      {
        say: "Give it a due date, and if it runs late, it'll show up in red.",
        do: async (t) => {
          await t.highlight(t.label('Due date'));
          await t.fill(t.label('Due date'), t.inDays(2));
        },
      },
      {
        say: 'To hand the card to someone, tap the person icon next to Assignees, and pick their name.',
        do: async (t) => {
          await t.tap(t.btn(/^Assign someone/));
          await t.tap(t.btn('Assign Sara'));
          await t.tap(t.btn('Done'));
        },
      },
      {
        say: 'Labels work the same way. Tap one to add it, or the plus to make a new one.',
        do: async (t) => {
          await t.tap(t.btn('Label Donors'));
          await t.highlight(t.btn('New label'));
        },
      },
      {
        say: "Everything you change is saved right away, and everyone on the board sees it straight away too.",
        do: (t) => t.scroll(-400),
      },
    ],
  },
  {
    id: 'comments',
    as: 'omar',
    start: (w) => w.card('fundraising', 'letter'),
    steps: [
      {
        say: 'Every card has its own conversation. Scroll down to Comments to see what everyone has said.',
        do: (t) => t.scrollTo(t.text(/^Comments \(\d+\)$/)),
      },
      {
        say: "Sara's asked you a question here, so let's reply.",
        do: (t) => t.highlight(t.text(/could you add the figures/, false)),
      },
      {
        say: 'Tap the comment box and start typing.',
        do: (t) => t.type(t.id('comment-editor'), "Sure, I'll add them this afternoon. "),
      },
      {
        say: 'To bring someone else in, type the at sign. A list of everyone on the board pops up, and the first row, Everyone, tells the whole board at once.',
        do: async (t) => {
          await t.typeFocused('@');
          await t.waitFor(t.id('mention-popover'));
        },
      },
      {
        say: "Pick a name, and they'll get a notification.",
        do: async (t) => {
          await t.tap(t.btn('Mention Faisal'));
          await t.typeFocused('could you check the totals?');
        },
      },
      {
        say: 'You can add a file too. Tap the paperclip, and choose one.',
        do: async (t) => {
          await t.chooseFile(t.btn('Add a file to this comment'), QUOTE);
          await t.replace(t.placeholder('File name'), 'Figures for 2025');
          await t.tap(t.btn('Add'));
          await t.waitFor(t.id('comment-draft-files'));
        },
      },
      { say: 'Then tap Comment to post it.', do: (t) => t.tap(t.btn('Comment')) },
      {
        say: 'You can always go back and edit your own comments with the pencil.',
        do: (t) => t.highlight(t.btn('Edit comment')),
      },
      {
        say: "If you'd like to keep up with a card that isn't yours, tap the bell at the top. You'll hear about new comments, and about anything that changes on it. Tap it again whenever you want to stop.",
        do: async (t) => {
          await t.scroll(-2000);
          await t.tap(t.btn('Subscribe to this card'));
          await t.waitFor(t.btn('Unsubscribe from this card'));
        },
      },
    ],
  },
  {
    id: 'attachments',
    as: 'omar',
    start: (w) => w.card('fundraising', 'caterer'),
    steps: [
      {
        say: 'You can put files on a card, like a quote, a photo of a receipt, or a signed form.',
        do: (t) => t.scrollTo(t.btn('Attach a file')),
      },
      {
        say: 'Tap the paperclip next to Attachments, and choose your file. On a phone, you can also pick a photo, or take one right there.',
        do: (t) => t.chooseFile(t.btn('Attach a file'), QUOTE),
      },
      {
        say: "Before it uploads, you can give it a better name, so everyone knows what it is at a glance.",
        do: (t) => t.replace(t.placeholder('File name'), 'Caterer quote'),
      },
      {
        say: 'Then tap Upload.',
        do: async (t) => {
          await t.tap(t.btn('Upload'));
          await t.waitFor(t.btn(/^Open Caterer quote/), 30000);
        },
      },
      {
        say: 'Tap the file any time to open it.',
        do: (t) => t.highlight(t.btn(/^Open Caterer quote/)),
      },
      {
        say: "And the bin removes it. Anyone on the board can do that, so if the wrong file goes up, it's easy to fix.",
        do: (t) => t.highlight(t.btn(/^Remove Caterer quote/)),
      },
      {
        say: 'Files people add to their comments are in this list too. Each one can be up to ten megabytes, and a card can hold as many as you need.',
        do: (t) => t.wait(500),
      },
    ],
  },
  {
    id: 'subtasks',
    as: 'omar',
    start: (w) => w.card('fundraising', 'letter'),
    steps: [
      {
        say: "Some jobs are easier in smaller pieces. That's what subtasks are for.",
        do: (t) => t.scrollTo(t.label('New subtask title')),
      },
      {
        say: 'This card already has one. A subtask is a proper card of its own, with its own people, dates and comments.',
        do: (t) => t.highlight(t.btn('Open subtask Design the programme')),
      },
      {
        say: 'To add another, type a title here, and tap the plus.',
        do: async (t) => {
          await t.type(t.label('New subtask title'), 'Choose the paper for the letter');
          await t.tap(t.btn('Add subtask'));
          await t.waitFor(t.btn('Open subtask Choose the paper for the letter'));
        },
      },
      {
        say: "It's made in the same column as the card you're on.",
        do: (t) => t.highlight(t.btn('Open subtask Choose the paper for the letter')),
      },
      {
        say: 'If the card you want is already on the board, use the link button to attach it instead.',
        do: (t) => t.highlight(t.btn('Link an existing card')),
      },
      {
        say: 'Tap a subtask to jump straight to it. At the top, it shows which card it belongs to, so you can always find your way back.',
        do: async (t) => {
          await t.tap(t.btn('Open subtask Design the programme'));
          await t.highlight(t.btn(/^Open parent card/));
        },
      },
      {
        say: "And if you unlink a subtask, nothing's deleted. It just goes back to being an ordinary card.",
        do: (t) => t.highlight(t.btn('Unlink from parent card')),
      },
    ],
  },
  {
    id: 'moving',
    as: 'omar',
    start: (w) => w.board('fundraising'),
    steps: [
      { say: "Let's move a card along. There are a couple of ways to do it.", do: (t) => t.wait(600) },
      {
        say: 'On a computer, you can simply drag a card from one column to another.',
        cut: 'computer',
        do: async (t) => {
          await t.drag(t.card('Confirm the caterer'), t.id('column-cards-In Progress'));
          await t.wait(600);
        },
      },
      {
        say: 'You can also do it from inside the card. Open it up.',
        do: async (t) => {
          await t.tap(t.card(t.phone ? 'Confirm the caterer' : 'Book the venue'));
          await t.waitFor(t.btn('Share card'));
        },
      },
      {
        say: 'Then pick a new column from this list, and the card moves straight away.',
        do: async (t) => {
          await t.highlight(t.label('Column'));
          await t.select(t.label('Column'), 'In Progress');
        },
      },
      {
        say: 'Want to point someone to a card? Tap the share button at the top.',
        do: (t) => t.tap(t.btn('Share card')),
      },
      {
        say: 'On a phone, that brings up your usual share options, like WhatsApp or a text message. On a computer, it copies the link, ready to paste anywhere.',
        do: (t) => t.wait(400),
      },
      {
        say: "Whoever opens the link lands right on this card, as long as they're on the board.",
        do: (t) => t.wait(400),
      },
      {
        say: 'And to get back to the board, tap its name at the top of the card.',
        do: async (t) => {
          await t.tap(t.link(/^Open board Fundraising 2026/));
          await t.waitFor(t.card('Book the venue'));
        },
      },
    ],
  },
  {
    id: 'archiving',
    as: 'omar',
    start: (w) => w.board('fundraising'),
    steps: [
      {
        say: "When a card's done with but you'd like to keep it, archive it. It comes off the board, but nothing is lost.",
        do: (t) => t.wait(600),
      },
      {
        say: 'Open the card, scroll right to the bottom, and tap Archive card.',
        do: async (t) => {
          if (t.phone) await t.tap(t.btn('Next column'), { times: 3 });
          await t.tap(t.card('Pick the date'));
          await t.scrollTo(t.btn('Archive card'));
          await t.tap(t.btn('Archive card'));
          await t.waitFor(t.btn('Archived cards'));
        },
      },
      {
        say: 'On a computer, each card on the board also has its own Archive button.',
        cut: 'computer',
        do: (t) => t.highlight(t.btn('Archive Set the fundraising target')),
      },
      {
        say: "It's gone from the board. To find it again, tap the archive icon.",
        do: async (t) => {
          await t.tap(t.btn('Archived cards'));
          await t.waitFor(t.text('Archived cards'));
        },
      },
      {
        say: "Here's everything that's been archived on this board, with the most recent first.",
        do: (t) => t.highlight(t.text('Pick the date')),
      },
      {
        say: 'Tap restore, and it goes straight back onto the board.',
        do: (t) => t.tap(t.btn('Restore Pick the date to the board')),
      },
      {
        say: 'You can also find archived cards from Search, by turning on the Archived filter.',
        do: (t) => t.wait(400),
      },
      {
        say: "Only a board's owners can delete a card for good, and they're asked to make sure first, because that can't be undone.",
        do: (t) => t.wait(400),
      },
    ],
  },
  {
    id: 'bulk',
    as: 'omar',
    start: (w) => w.board('fundraising'),
    steps: [
      {
        say: 'To deal with several cards at once, press and hold one of them.',
        cut: 'phone',
        do: (t) => t.longPress(t.card('Order the printed programmes')),
      },
      {
        say: 'Then tap the others you want.',
        cut: 'phone',
        do: (t) => t.tap(t.card('Write the thank-you cards')),
      },
      {
        say: 'To deal with several cards at once, tick the box on each one you want.',
        cut: 'computer',
        do: async (t) => {
          await t.tap(t.checkbox('Select Order the printed programmes'));
          await t.tap(t.checkbox('Select Write the thank-you cards'));
        },
      },
      {
        say: 'Holding Shift picks a whole run of cards in one go.',
        cut: 'computer',
        do: (t) => t.wait(400),
      },
      {
        say: "A bar pops up showing how many you've picked, and what you can do with them.",
        do: (t) => t.highlight(t.text('2 selected')),
      },
      {
        say: 'You can move them to another column, assign them to someone, or archive them all together.',
        do: async (t) => {
          await t.highlight(t.btn('Move selected cards'));
          await t.highlight(t.btn('Assign selected cards'));
          await t.highlight(t.btn('Archive selected cards'));
        },
      },
      {
        say: "Let's send these to another board. Tap this button, then pick the board and the column you want.",
        do: async (t) => {
          await t.tap(t.btn('Copy or move to another board'));
          await t.select(t.label('Destination board'), 'Weekend School');
          await t.select(t.label('Destination column'), 'To Do');
        },
      },
      {
        say: "Move takes the cards over, comments and all. The institute's labels go with them, and a board's own labels stay here. Copy leaves these where they are, and makes fresh ones.",
        do: async (t) => {
          await t.highlight(t.btn('Move'));
          await t.highlight(t.btn('Copy'));
        },
      },
      {
        say: "We'll go with Move. And just like that, they're on the other board.",
        do: async (t) => {
          await t.tap(t.btn('Move'));
          await t.waitGone(t.card('Order the printed programmes'));
        },
      },
    ],
  },
  {
    id: 'my-work',
    as: 'omar',
    start: '',
    steps: [
      {
        say: "My Work is the quickest way to see what's on your plate.",
        do: async (t) => {
          await t.tap(t.btn('My Work'));
          await t.waitFor(t.card('Book the venue'));
        },
      },
      {
        say: 'It gathers every card assigned to you, from every board, so nothing slips through the cracks.',
        do: async (t) => {
          await t.scroll(500);
          await t.scroll(-500);
        },
      },
      {
        say: "They're grouped by when they're due: anything overdue first, then today, then the next seven days, and then everything later.",
        do: async (t) => {
          await t.highlight(t.text(/^Overdue/));
          await t.highlight(t.text(/^Today/));
          await t.highlight(t.text(/^Next 7 days/));
        },
      },
      {
        say: "Each card tells you which board it's on.",
        do: (t) => t.highlight(t.card('Book the venue')),
      },
      {
        say: "The filters at the top switch between cards assigned to you, and cards you're following.",
        do: (t) => t.highlight(t.btn(/^Subscribed/)),
      },
      {
        say: 'Tap any card to open it.',
        do: async (t) => {
          await t.tap(t.card('Book the venue'));
          await t.waitFor(t.btn('Share card'));
        },
      },
    ],
  },
  {
    id: 'overview',
    as: 'sara',
    start: '',
    steps: [
      {
        say: "If you're on a board that's divided into lanes, the Boards screen has an overview: every program at a glance. Tap the list with ticks, at the top.",
        do: async (t) => {
          await t.tap(t.btn('Overview'));
          await t.waitFor(t.id('overview-row:Winter Camp'));
        },
      },
      {
        say: "Each board is a row: its name, its dates, and a mark for each lane, under the lane's name. Boards with the same lanes sit together under one row of names.",
        do: (t) => t.highlight(t.id('overview-row:Winter Camp')),
      },
      {
        say: "Here's what the marks mean. A tick on green: every card in the lane is finished. An exclamation mark on red: a card in it is late.",
        do: (t) =>
          t.key([
            ['complete', 'All finished'],
            ['late', 'A card is late'],
            ['soon', 'Due in the next few days'],
            ['open', 'Under way, nothing late'],
            ['undated', 'Cards, but no due dates'],
            ['none', 'No cards'],
          ]),
      },
      {
        say: "A solid gold circle: a card is due in the next few days. An empty ring: the lane is under way, and nothing's late.",
        do: (t) => t.wait(400),
      },
      {
        say: "A dashed ring: the lane has cards, but none of them has a due date. And a dash means the lane has no cards at all.",
        do: async (t) => {
          await t.wait(2500);
          await t.unkey();
        },
      },
      {
        say: "You can order the boards by start date, by when they were made, or by which is most overdue, and the arrows turn the order around. The overview remembers your choice.",
        do: async (t) => {
          await t.select(t.label('Order'), 'Most overdue');
          await t.tap(t.btn('Reverse the order'));
        },
      },
      {
        say: "To keep a board out of your overview, press and hold its row, and choose Hide. It's hidden for you, and nobody else.",
        do: async (t) => {
          const row = t.id('overview-row:Spring Camp');
          if (t.phone) await t.longPress(row);
          else await t.rightClick(row);
          await t.tap(t.text('Hide from my overview'));
        },
      },
      {
        say: "Hidden boards wait at the foot of the list. Open Hidden, and tap show beside one to bring it back.",
        do: async (t) => {
          await t.tap(t.btn(/^Hidden \(/));
          await t.tap(t.btn('Show Spring Camp'));
        },
      },
      {
        say: 'To open a board, just tap its row.',
        do: async (t) => {
          await t.tap(t.id('overview-row:Winter Camp'));
          await t.waitFor(t.btn('Board settings'));
        },
      },
    ],
  },
  {
    id: 'search',
    as: 'omar',
    start: '',
    steps: [
      {
        say: 'Search looks through every card on every board you belong to.',
        do: async (t) => {
          await t.tap(t.btn('Search'));
          await t.waitFor(t.placeholder('Search cards across your boards'));
        },
      },
      {
        say: "Before you've typed a thing, it shows all your cards, newest first.",
        do: async (t) => {
          await t.scroll(400);
          await t.scroll(-400);
        },
      },
      {
        say: 'Start typing, and the list narrows down as you go.',
        do: (t) => t.type(t.placeholder('Search cards across your boards'), 'letter'),
      },
      {
        say: 'Up here are a couple of quick filters. Overdue shows only cards that are running late, and Archived finds cards that have been put away.',
        do: async (t) => {
          await t.replace(t.placeholder('Search cards across your boards'), '');
          await t.highlight(t.btn(/^Archived filter/));
          await t.tap(t.btn(/^Overdue filter/));
        },
      },
      {
        say: "For more, tap Filters. You can narrow things down by priority, board, label, or who a card's assigned to.",
        do: async (t) => {
          await t.tap(t.btn(/^Overdue filter/));
          await t.tap(t.btn('Filters'));
          await t.tap(t.btn(/^Board(:|$)/));
          await t.tap(t.btn('Filter to Fundraising 2026'));
        },
      },
      {
        say: "Under Due between, No due date finds the cards nobody's given a date yet.",
        do: async (t) => {
          await t.tap(t.btn('Due between'));
          await t.tap(t.btn(/^Only cards with no due date filter/));
        },
      },
      {
        // Picking a date takes No due date off (`keepDueApart`), on camera.
        say: 'To see what’s due over the next week, pick a start and end date instead, and No due date switches off. For work that changed recently, use Active between.',
        do: async (t) => {
          const today = todayInOrgTz();
          await t.fill(t.label('Due between from'), today);
          await t.fill(t.label('Due between to'), addDays(today, 7));
        },
      },
      {
        say: 'Tap Done, and each filter shows up as a chip. Tap a chip to take that filter off.',
        do: async (t) => {
          await t.tap(t.btn('Done'));
          await t.highlight(t.btn(/^Remove the Due between filter/));
        },
      },
      {
        say: "And you can change the order with Sort. Oldest first is handy for finding things nobody's touched in a while.",
        do: (t) => t.select(t.label('Sort'), 'Oldest first'),
      },
    ],
  },
  {
    id: 'notifications',
    as: 'omar',
    start: '',
    permission: 'default',
    steps: [
      {
        say: "Alerts is where you'll find everything you've been told about.",
        do: async (t) => {
          await t.tap(t.btn(/^Alerts/));
          await t.waitFor(t.btn(/Sara mentioned you on .Draft the donor letter/));
        },
      },
      {
        say: "You'll hear about it when someone gives you a card or mentions you, and when something changes on a card you follow. Unread ones stand out, so you can see what's new.",
        do: (t) => t.highlight(t.btn(/Sara mentioned you on .Draft the donor letter/)),
      },
      {
        say: 'Tap one, and it takes you straight to the card.',
        do: async (t) => {
          await t.tap(t.btn(/Sara mentioned you on .Draft the donor letter/));
          await t.waitFor(t.btn('Share card'));
          await t.wait(900);
          await t.tap(t.btn('Back'));
        },
      },
      {
        say: 'The envelope marks an alert read or unread, so you can flag something to come back to. And the cross clears it away.',
        do: async (t) => {
          await t.highlight(t.btn(/^Mark (read|unread): /));
          await t.highlight(t.btn(/^Dismiss: /));
        },
      },
      {
        say: 'Up at the top, you can show just the unread ones, or mark the whole lot as read.',
        do: async (t) => {
          await t.highlight(t.btn('Show unread only'));
          await t.highlight(t.btn('Mark all read'));
        },
      },
      {
        say: 'The gear opens your notification settings.',
        do: (t) => t.tap(t.btn('Notification settings')),
      },
      {
        say: "To get notifications on this phone or computer, tap Enable notifications. You'll only need to do that once on each device.",
        do: (t) => t.highlight(t.btn('Enable notifications')),
      },
      {
        say: 'Below that, you choose what you hear about. Each kind has its own switch.',
        do: async (t) => {
          await t.scrollTo(t.text('What you are told about'));
          await t.highlight(t.switch('You are @mentioned'));
        },
      },
      {
        say: 'And if a board gets a bit noisy, you can mute it with its bell.',
        do: async (t) => {
          await t.scrollTo(t.btn('Mute Fundraising 2026'));
          await t.highlight(t.btn('Mute Fundraising 2026'));
        },
      },
    ],
  },
  {
    id: 'report',
    as: 'omar',
    start: '',
    steps: [
      {
        say: "If something on a board breaks the institute's rules, like a comment, a file, or the way someone's behaving, you can let the admins know.",
        do: (t) => t.wait(600),
      },
      {
        say: 'Open More, and tap Report a problem.',
        do: async (t) => {
          await t.tap(t.btn('More'));
          await t.tap(t.btn(/^Report a problem/));
        },
      },
      {
        say: "Tell them what's wrong in your own words, and which board, card or person it's about.",
        do: (t) =>
          t.type(
            t.label('What or who are you reporting, and what is wrong?'),
            "There's a comment on Order new textbooks, on the Weekend School board, that isn't appropriate.",
          ),
      },
      {
        say: 'Then tap Send. Your report goes to the admins by email, with your name, so they can get back to you.',
        do: async (t) => {
          await t.tap(t.btn('Send'));
          await t.waitFor(t.text(/^Sent\./, false));
        },
      },
      {
        say: "They'll usually reply within a day, and nobody but the admins ever sees a report.",
        do: (t) => t.highlight(t.text(/^Sent\./, false)),
      },
    ],
  },
  // ------------------------------------------------------------ board owners
  {
    id: 'new-board',
    as: 'sara',
    start: '',
    steps: [
      {
        say: "Organizers and admins can create boards. If that's you, you'll see New board at the top of your boards.",
        do: (t) => t.highlight(t.btn('New board')),
      },
      {
        say: 'Tap it, and give your board a name.',
        do: async (t) => {
          await t.tap(t.btn('New board'));
          await t.type(t.placeholder('Board name'), 'Summer Camp');
        },
      },
      {
        say: 'Then tap Create.',
        do: async (t) => {
          await t.tap(t.btn('Create'));
          await t.waitFor(t.btn('+ Add card'));
        },
      },
      {
        say: 'Every new board starts with three columns: To Do, In Progress, and Done. You can rename them, or add more, in the board settings.',
        do: (t) => t.wait(600),
      },
      {
        say: "And because you made it, you own it. You decide who's on the board, and who else gets to help run it.",
        do: (t) => t.highlight(t.btn('Board settings')),
      },
      {
        say: "Back on your boards, you can give it a colour, so boards of the same kind stand out together. Tap the stripe down its left edge.",
        do: async (t) => {
          await t.tap(t.btn('Back'));
          await t.tap(t.btn('Colour of Summer Camp: none'));
        },
      },
      {
        say: "Pick one, and it's done. Everyone who sees the board sees its colour, but only its owners and the admins can change it.",
        do: async (t) => {
          await t.tap(t.btn('Green'));
          await t.waitFor(t.btn('Colour of Summer Camp: Green'));
        },
      },
    ],
  },
  {
    id: 'clone-board',
    as: 'sara',
    start: '',
    steps: [
      {
        say: "When a program runs again, you don't have to build its board from scratch. Organizers and admins can clone one, right here in your boards.",
        do: (t) => t.highlight(t.text('Fundraising 2026')),
      },
      {
        say: 'Press and hold the board you want to clone.',
        cut: 'phone',
        do: (t) => t.longPress(t.text('Fundraising 2026')),
      },
      {
        say: 'Right-click the board you want to clone.',
        cut: 'computer',
        do: (t) => t.rightClick(t.text('Fundraising 2026')),
      },
      {
        say: 'Give the new board its own name.',
        do: (t) => t.replace(t.label('Name of the clone'), 'Fundraising 2027'),
      },
      {
        say: "The clone gets the columns, the board's notes, and every open card with its description and its subtasks. Due dates, who's on each card, comments and files stay behind, so the new run starts clean.",
        do: (t) => t.highlight(t.text(/^The clone gets/, false)),
      },
      {
        say: "If you'd like to hear about everything that happens on those cards, turn on the bell first. It starts off, because a big template would tell you about every change.",
        do: (t) => t.highlight(t.btn('Subscribe to every card')),
      },
      {
        say: "Tap Clone, and your new board opens. You're its only member for now, so add the people who'll work on it in its settings.",
        do: async (t) => {
          await t.tap(t.btn('Clone'));
          await t.waitFor(t.text('Draft the donor letter'), 30000);
        },
      },
      {
        say: "And the board you cloned from stays exactly as it was. If you're not an organizer, just ask one to make the clone for you.",
        do: (t) => t.wait(600),
      },
    ],
  },
  {
    id: 'board-settings',
    as: 'sara',
    start: (w) => w.board('weekend-school'),
    steps: [
      {
        say: 'If you own a board, you can change how it works. Tap the gear to open its settings. Each part of it has a page of its own.',
        do: async (t) => {
          await t.tap(t.btn('Board settings'));
          await t.waitFor(t.btn('History'));
        },
      },
      {
        say: "General is where you rename the board. Type the new name, and tap Save name.",
        do: async (t) => {
          // A computer opens on General, beside the list; a phone opens on the list.
          if (t.phone) await t.tap(t.btn('General'));
          await t.replace(t.placeholder('Board name'), 'Weekend School 2026');
          await t.tap(t.btn('Save name'));
        },
      },
      {
        say: 'Then Columns. Tap the pencil next to a column to rename it.',
        do: async (t) => {
          if (t.phone) await t.tap(t.btn('Back'));
          await t.tap(t.btn('Columns'));
          await t.tap(t.btn('Rename column To Do'));
          await t.replace(t.label('Rename To Do'), 'Up next');
          await t.tap(t.btn('Save column name'));
        },
      },
      {
        say: 'To add a column, type its name at the bottom, and tap the plus.',
        do: async (t) => {
          await t.type(t.placeholder('New column name'), 'Waiting on parents');
          await t.tap(t.btn('Add column'));
        },
      },
      {
        say: 'And to change the order, drag a column up or down by its handle.',
        do: (t) => t.highlight(t.label('Drag to reorder')),
      },
      {
        say: "Changed your mind about one? Tap the bin beside it. A column can only be deleted once it's empty, so no cards go missing, and you'll be asked before it goes.",
        do: async (t) => {
          await t.tap(t.btn('Delete column Waiting on parents'));
          await t.waitGone(t.btn('Delete column Waiting on parents'));
        },
      },
      {
        say: "History shows who changed the board. Everything you just did is there with your name on it. A robot by a name means an assistant made that change on their behalf.",
        do: async (t) => {
          if (t.phone) await t.tap(t.btn('Back'));
          await t.tap(t.btn('History'));
          await t.highlight(t.text(/added the column “Waiting on parents”/, false));
          await t.highlight(t.label('Via AI agent'));
        },
      },
      {
        say: "People who don't own the board see some of these pages too. They can look after the board's own labels, and see the members and the history, so they know who to ask, and who changed what.",
        do: (t) => t.wait(400),
      },
    ],
  },
  {
    id: 'details',
    as: 'sara',
    start: (w) => w.board('summer-camp'),
    steps: [
      {
        say: "A board can carry details about the work it's for: when a program starts and ends, who's teaching, the link for its meetings. Open the board's settings, and then Details.",
        do: async (t) => {
          await t.tap(t.btn('Board settings'));
          await t.tap(t.btn('Details'));
          await t.waitFor(t.btn('Edit Teachers'));
        },
      },
      {
        say: "Everyone on the board can read them here, and tap a link to open it.",
        do: (t) => t.highlight(t.link(/^Zoom link:/)),
      },
      {
        say: "If you own the board, you can change them. Tap a pencil, make the change, and tap the tick.",
        do: async (t) => {
          await t.tap(t.btn('Edit Teachers'));
          await t.replace(t.label('Teachers'), 'Sara, Omar and Bilal');
          await t.tap(t.btn('Save Teachers'));
        },
      },
      {
        say: 'Dates are picked from a calendar.',
        do: (t) => t.highlight(t.label('Start date')),
      },
      {
        say: "To add another detail, tap the pencil at the top. Choose what kind it is, some text, a number, a date or a link, give it a name, and add it.",
        do: async (t) => {
          await t.tap(t.btn('Edit fields'));
          await t.select(t.label('Type'), 'Number');
          await t.type(t.placeholder('Field name, such as Teachers'), 'Fee');
          await t.tap(t.btn('Add field'));
          await t.tap(t.btn('Done'));
        },
      },
      {
        say: "Start date and End date are special: the overview shows them beside the board's name. And when the board's cloned for its next run, its details come too, empty, ready to fill in.",
        do: (t) => t.highlight(t.label('End date')),
      },
    ],
  },
  {
    id: 'board-people',
    as: 'sara',
    start: (w) => w.board('weekend-school'),
    steps: [
      {
        say: "Only the people on a board can see it. To add someone, open the board's settings, and then People.",
        do: async (t) => {
          await t.tap(t.btn('Board settings'));
          await t.tap(t.btn('People'));
          await t.scrollTo(t.btn(/^Add someone/));
        },
      },
      {
        say: "Tap the add person icon next to Members, and pick who you'd like.",
        do: async (t) => {
          await t.tap(t.btn(/^Add someone/));
          await t.tap(t.btn('Add Faisal to this board'));
          // The picker closes by itself once nobody is left to add.
          await t.tapIfShown(t.btn('Done'));
        },
      },
      {
        say: 'Each person has an Owner switch. Turn it on, and they can run the board just like you can.',
        do: (t) => t.tap(t.switch('Owner of this board: Omar')),
      },
      {
        say: "You'll always be asked to confirm, so an accidental tap never changes anything.",
        do: (t) => t.wait(1200),
      },
      {
        say: "To take someone off the board, tap the remove icon on their row. Any of the board's cards assigned to them are unassigned, and you're told how many first.",
        do: async (t) => {
          await t.tap(t.btn('Remove Faisal from this board'));
          await t.wait(1800);
          await t.tap(t.btn('Cancel'));
        },
      },
      {
        say: 'The person who created the board is marked, and only an admin can take their ownership away.',
        do: (t) => t.highlight(t.text('created this board', false)),
      },
    ],
  },
  {
    id: 'board-archive',
    as: 'sara',
    start: (w) => w.board('fundraising'),
    steps: [
      {
        say: "Anyone on a board can archive a card, which keeps it safe. But only the board's owners can delete one for good.",
        do: (t) => t.wait(600),
      },
      {
        say: "To delete a card, open the board's archived cards.",
        do: async (t) => {
          await t.tap(t.btn('Archived cards'));
          await t.waitFor(t.text('Raffle prizes from last year'));
        },
      },
      {
        say: "Then tap the red bin. You'll be asked to make sure, because a deleted card, with its comments and files, can't be brought back.",
        do: async (t) => {
          await t.tap(t.btn('Delete Raffle prizes from last year permanently'));
          await t.waitGone(t.text('Raffle prizes from last year'));
        },
      },
      {
        say: "If you're not sure, just archive it instead. That's always the safer choice.",
        do: (t) => t.tap(t.btn('Back')),
      },
      {
        say: "Boards themselves are never deleted. When one's finished, open its settings, then General, and tap Archive board.",
        do: async (t) => {
          await t.tap(t.btn('Board settings'));
          if (t.phone) await t.tap(t.btn('General'));
          await t.tap(t.btn('Archive board'));
          await t.waitFor(t.text('Boards'));
        },
      },
      {
        say: "It disappears from everyone's list, and its cards drop out of My Work and Search. Nothing is lost, though.",
        do: (t) => t.wait(600),
      },
      {
        say: 'It waits under Archived, at the bottom of your boards. Open it from there, and use Restore board in its settings, under General, to bring it all back.',
        do: async (t) => {
          await t.scrollTo(t.btn(/^Archived \(\d+\)$/));
          await t.tap(t.btn(/^Archived \(\d+\)$/));
          await t.highlight(t.text('Fundraising 2026'));
        },
      },
    ],
  },
  // ------------------------------------------------------------------ admins
  {
    id: 'people',
    as: 'faisal',
    start: '',
    steps: [
      {
        say: "When someone signs in for the first time, they wait for an admin to let them in, and you'll get an alert about it.",
        do: async (t) => {
          await t.tap(t.btn(/^Alerts/));
          await t.highlight(t.btn(/Amina is waiting for approval/));
        },
      },
      {
        say: 'Tap the alert to go straight to People. You can also get there from More.',
        do: async (t) => {
          await t.tap(t.btn(/Amina is waiting for approval/));
          await t.waitFor(t.btn('Approve'));
        },
      },
      {
        say: "This is everyone who's signed in. Amina's waiting to be let in.",
        do: (t) => t.scrollTo(t.btn('Approve')),
      },
      {
        say: "If it's someone who shouldn't have access, Reject keeps them out.",
        do: (t) => t.highlight(t.btn('Reject')),
      },
      {
        say: 'Otherwise, tap Approve, and confirm.',
        do: (t) => t.tap(t.btn('Approve')),
      },
      {
        say: "And that's it. Her screen opens up straight away, wherever she is, and she can start using her boards.",
        do: (t) => t.wait(600),
      },
    ],
  },
  {
    id: 'roles',
    as: 'faisal',
    start: '',
    steps: [
      {
        say: "To manage everyone's access, open More, and then People.",
        do: async (t) => {
          await t.tap(t.btn('More'));
          await t.tap(t.btn('People'));
          await t.scrollTo(t.btn('Change Omar'));
        },
      },
      {
        say: "Each person's role is the coloured tag beside their name. Members see the boards they've been added to, and that's it.",
        do: (t) => t.highlight(t.person('Omar').getByText('Member', { exact: true })),
      },
      {
        say: 'To change it, tap the three dots at the end of their row.',
        do: (t) => t.tap(t.btn('Change Omar')),
      },
      {
        say: 'Organizers can do what members do, and they can also create new boards.',
        do: (t) => t.highlight(t.btn('Organizer')),
      },
      {
        say: 'And admins can do everything, including managing people, labels, and Stats.',
        do: (t) => t.highlight(t.btn('Admin')),
      },
      {
        say: "Tap the role you want, and confirm. Let's make Omar an organizer.",
        do: (t) => t.tap(t.btn('Organizer')),
      },
      {
        say: "The same dots turn an account off, with Disable access. They're signed out straight away and can't get back in, but their cards are kept just as they were.",
        do: async (t) => {
          await t.tap(t.btn('Change Omar'));
          await t.highlight(t.btn('Disable access'));
        },
      },
      {
        say: "Restore it any time, because nothing's ever deleted. And your own row has no dots, which stops an admin from locking themselves out.",
        do: (t) => t.tap(t.btn('Cancel')),
      },
    ],
  },
  {
    id: 'labels',
    as: 'faisal',
    start: (w) => w.card('fundraising', 'date'),
    steps: [
      {
        say: "Labels come in two kinds. The institute's own are on every board, and each board can have a few of its own as well.",
        do: (t) => t.scrollTo(t.btn('New label')),
      },
      {
        say: 'Anyone on a board can add one from a card with the plus, and it belongs to that board.',
        do: (t) => t.highlight(t.btn('New label')),
      },
      {
        say: "In the board's settings, under Labels, anyone on the board can rename, recolour or delete its own. The institute's have a lock, because they're changed in one place only.",
        do: async (t) => {
          await t.tap(t.link(/^Open board Fundraising 2026/));
          await t.tap(t.btn('Board settings'));
          await t.tap(t.btn('Labels'));
          await t.scrollTo(t.btn('Rename label Hall booking'));
        },
      },
      {
        say: "That place is for admins: More, then Labels. Whatever you change here changes on every board.",
        do: async (t) => {
          // A phone shows its tab bar on the tab roots alone: back from the
          // Labels page, the settings, the board and the card this film
          // opened on.
          if (t.phone) await t.tap(t.btn('Back'), { times: 4 });
          await t.tap(t.btn('More'));
          // In the sheet: on a computer, Board settings behind it has a
          // Labels page of its own.
          await t.tap(t.page.getByRole('dialog').getByRole('button', { name: /^Labels/ }));
          await t.waitFor(t.btn('Rename label Events'));
        },
      },
      {
        say: 'Tap the pencil to rename one.',
        do: async (t) => {
          await t.tap(t.btn('Rename label Events'));
          await t.replace(t.label('New name for label Events'), 'Event day');
          await t.tap(t.btn('Save name for label Events'));
        },
      },
      {
        say: 'The palette button changes its colour.',
        do: (t) => t.tap(t.btn('Change colour of Volunteers')),
      },
      {
        say: "And the bin deletes it. You're told how many cards have the label first, because it comes off all of them.",
        do: async (t) => {
          await t.tap(t.btn('Delete label Supplies'));
          await t.wait(1800);
          await t.tap(t.btn('Cancel'));
        },
      },
    ],
  },
  {
    id: 'stats',
    as: 'faisal',
    start: '',
    steps: [
      {
        say: "Stats shows how the boards are being used. It's for admins, and you'll find it under More.",
        do: async (t) => {
          await t.tap(t.btn('More'));
          await t.tap(t.btn('Stats'));
          await t.waitFor(t.id('stats-plot'));
        },
      },
      {
        say: 'Each bar is one day. Tap a bar to see its exact number.',
        do: (t) => t.tap(t.page.getByLabel(/^[1-9]\d* cards created, /).filter({ visible: true }).last()),
      },
      {
        say: 'Underneath, it shows which boards that work happened on. Tap a board to go straight to it.',
        do: (t) => t.scrollTo(t.text(/^By board/, false)),
      },
      {
        say: 'You can switch between days, weeks and months with these buttons.',
        do: async (t) => {
          await t.scroll(-1000);
          await t.tap(t.radio('Weekly'));
          await t.wait(800);
          await t.tap(t.radio('Monthly'));
        },
      },
      {
        say: 'And choose what to count: cards created, comments, files, every change, or how many people were active.',
        do: (t) => t.tap(t.btn(/^Active people filter/)),
      },
      {
        say: "Agent actions counts what people's AI assistants did, what they read and what they changed. Tap a bar, and you'll see whose they were.",
        do: async (t) => {
          await t.tap(t.btn(/^Agent actions filter/));
          await t.tap(t.page.getByLabel(/^[1-9]\d* agent actions/).filter({ visible: true }).last());
          await t.wait(1500);
        },
      },
      {
        say: 'Look at all your boards together, or pick just one.',
        do: async (t) => {
          // Agent actions are always for every board, so picking one would show nothing change.
          await t.tap(t.btn(/^Cards created filter/));
          await t.tap(t.btn(/^Board filter/));
          await t.tap(t.btn('Fundraising 2026'));
        },
      },
      {
        say: "It's there to show how the boards are being used, not to judge anyone's work.",
        do: (t) => t.wait(600),
      },
    ],
  },
];
