/**
 * THE GUIDE WORLD the help films are recorded in: three boards of ordinary
 * institute work and two programs divided into lanes, four people, labels,
 * comments and a year of Stats —
 * written straight to the emulators with the Admin SDK, so it is the same to
 * the byte every time and takes seconds, not the minutes the UI seed takes.
 *
 *   node scripts/tutorials/world.mjs      # once, by hand, to look at it
 *
 * `record.mjs` builds it afresh before every film, so what one film changes —
 * a card archived, a person approved — is not in the next.
 *
 * The ACCOUNTS come from `scripts/dev.sh web`, whose seed signs faisal, sara
 * and omar in through the dev row: Auth keeps them, with their uids, while
 * Firestore is emptied under them. This sets their claims and rewrites their
 * profiles each time, so a film that changed a role changes nothing after it.
 * Amina is made here, with no way to sign in: she is who the People film
 * approves.
 *
 * Counters the triggers keep — a board's `activeCardCount`, a card's
 * `commentCount`, the unread counts, today's Stats — are written as zero and
 * left to the triggers, exactly as the app's own writes leave them.
 * The names are the fixtures every Sabeel suite uses; none is a real person.
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { RULES_VERSION, addDays, initialRanks, notesLineCounts, todayInOrgTz } from '@sabeel/shared';
import { PORTS, PROJECT } from '../lib/emulators.mjs';

process.env.FIRESTORE_EMULATOR_HOST = `127.0.0.1:${PORTS.firestore}`;
process.env.FIREBASE_AUTH_EMULATOR_HOST = `127.0.0.1:${PORTS.auth}`;
process.env.GCLOUD_PROJECT = PROJECT;
initializeApp({ projectId: PROJECT });
const db = getFirestore();
const auth = getAuth();

/** Who is in the world, and as what. Amina is waiting to be let in. */
const PEOPLE = {
  faisal: { name: 'Faisal', role: 'admin', status: 'active' },
  sara: { name: 'Sara', role: 'organizer', status: 'active' },
  omar: { name: 'Omar', role: 'member', status: 'active' },
  amina: { name: 'Amina', role: 'member', status: 'pending' },
};

const email = (who) => `${who}@oursabeel.com`;

/**
 * The boards, by fixed id so a film can open one by link (`/b/<id>`). Each
 * column is [id, name, cards]; each card is [id, title, extra fields]. A
 * program board also has `lanes` ([id, name]), `done` (its finished column)
 * and `details` ([id, name, type, value, with a date's value in days from
 * today]); a card on it names its `lane`.
 */
const BOARDS = [
  {
    id: 'fundraising',
    name: 'Fundraising 2026',
    color: 'orange',
    // Its notes, a version by Faisal and one by Sara, oldest first: [who,
    // days ago, text]. The board film passes the notes; the notes film reads
    // them, edits them and opens their history.
    notes: [
      ['faisal', 6,
        '**Forms**\n\n- [Gift Aid declaration](https://example.org/gift-aid)\n' +
        '- [Expense claim](https://example.org/expenses), within a month of spending\n\n' +
        '**Shared folders**\n\n- [Donor letters](https://example.org/donor-letters), drafts go here first\n' +
        '- [Pledge tracker](https://example.org/pledges), update weekly'],
      ['sara', 2,
        '**Forms**\n\n- [Gift Aid declaration](https://example.org/gift-aid)\n' +
        '- [Expense claim](https://example.org/expenses), within a month of spending\n\n' +
        '**Shared folders**\n\n- [Donor letters](https://example.org/donor-letters), drafts go here first\n' +
        '- [Pledge tracker](https://example.org/pledges), update after every call\n\n' +
        '**New to fundraising?**\n\n1. Ask an owner of this board to add you.\n' +
        '2. Read the [donor care guide](https://example.org/donor-care) before your first call.'],
    ],
    createdBy: 'faisal',
    owners: ['faisal', 'sara'],
    members: ['faisal', 'sara', 'omar'],
    columns: [
      ['todo', 'To Do', [
        ['venue', 'Book the venue', { assignees: ['omar'], due: -2, priority: 'urgent', labels: ['events'] }],
        ['caterer', 'Confirm the caterer', { assignees: ['omar'], due: 0, priority: 'high', labels: ['events'] }],
        ['letter', 'Draft the donor letter', {
          assignees: ['omar', 'sara'], due: 3, priority: 'medium', labels: ['donors'],
          description:
            "A one-page letter for this year's donors.\n\n" +
            '- Thank them for **last year**\n- Share the target and what it pays for\n- Invite them to the dinner\n\n' +
            "Last year's letter is in the [shared drive](https://example.org/donor-letter).",
          comments: [
            ['sara', "I've started an outline. @omar, could you add the figures from last year?", ['omar']],
            ['faisal', "Looks good. Let's keep it to one page.", []],
          ],
        }],
        ['programmes', 'Order the printed programmes', { due: 10, priority: 'low', labels: ['events'] }],
        ['thanks', 'Write the thank-you cards', {}],
        ['raffle', 'Raffle prizes from last year', { archived: true }],
      ]],
      ['doing', 'In Progress', [
        ['programme', 'Design the programme', { assignees: ['sara'], due: 12, priority: 'low', labels: ['events'], parent: 'letter' }],
        ['pledges', 'Chase outstanding pledges', { assignees: ['faisal'], due: 5, priority: 'high', labels: ['donors'] }],
      ]],
      ['waiting', 'Waiting', [
        ['sound', 'Quote for the sound system', { assignees: ['omar'], due: 6, priority: 'medium' }],
      ]],
      ['done', 'Done', [
        ['target', 'Set the fundraising target', { assignees: ['faisal'] }],
        ['date', 'Pick the date', {}],
      ]],
    ],
  },
  {
    id: 'weekend-school',
    name: 'Weekend School',
    color: 'blue',
    createdBy: 'sara',
    createdViaAgent: true,
    owners: ['sara'],
    // Faisal is not on it: he is who the members film adds.
    members: ['sara', 'omar'],
    columns: [
      ['todo', 'To Do', [
        ['timetable', 'Plan the spring term timetable', { assignees: ['sara'], due: 7, priority: 'high' }],
        ['textbooks', 'Order new textbooks', { assignees: ['omar'], due: 4, priority: 'medium', labels: ['supplies'] }],
        ['volunteers', 'Recruit two more volunteers', { labels: ['volunteers'] }],
      ]],
      ['doing', 'In Progress', [
        ['handbook', 'Update the parent handbook', { assignees: ['omar'], due: 2, priority: 'medium' }],
      ]],
      ['done', 'Done', [
        ['welcome', 'Send the welcome email', { assignees: ['sara'] }],
      ]],
    ],
  },
  {
    id: 'website',
    name: 'Website Refresh',
    createdBy: 'faisal',
    owners: ['faisal'],
    members: ['faisal', 'omar'],
    columns: [
      ['todo', 'To Do', [
        ['about', 'Write the new About page', { assignees: ['omar'], due: 6, priority: 'medium' }],
        ['photos', 'Collect photos from the open day', { labels: ['events'] }],
      ]],
      ['doing', 'In Progress', [
        ['theme', 'Choose a new theme', { assignees: ['faisal'], priority: 'low' }],
      ]],
      ['done', 'Done', []],
    ],
  },
  // Two programs with the same lanes (named for when, relative to the day a
  // film is recorded, they run), so the overview shows them under one
  // heading, and between them every state a lane's mark can be in: Winter's
  // Planning due soon, Programme late, Venue finished; Spring's Planning with
  // no dates, Programme with no cards, Venue under way.
  {
    id: 'summer-camp',
    name: 'Winter Camp',
    color: 'green',
    createdBy: 'sara',
    owners: ['sara'],
    members: ['sara', 'omar'],
    lanes: [['planning', 'Planning'], ['programme', 'Programme'], ['venue', 'Venue']],
    done: 'done',
    details: [
      ['start', 'Start date', 'start', 30],
      ['end', 'End date', 'end', 44],
      ['teachers', 'Teachers', 'text', 'Sara and Omar'],
      ['zoom', 'Zoom link', 'link', 'https://meet.example.org/summer-camp'],
    ],
    columns: [
      ['todo', 'To Do', [
        ['volunteers', 'Recruit volunteers', { lane: 'planning', assignees: ['omar'], due: 2 }],
        ['week-one', 'Plan week one', { lane: 'programme', assignees: ['sara'], due: -3 }],
      ]],
      ['doing', 'In Progress', [
        ['week-two', 'Plan week two', { lane: 'programme', assignees: ['sara'], due: 9 }],
      ]],
      ['done', 'Done', [
        ['dates', 'Set the dates', { lane: 'planning' }],
        ['campsite', 'Book the campsite', { lane: 'venue' }],
      ]],
    ],
  },
  {
    id: 'autumn-camp',
    name: 'Spring Camp',
    color: 'green',
    createdBy: 'sara',
    owners: ['sara'],
    members: ['sara', 'omar'],
    lanes: [['planning', 'Planning'], ['programme', 'Programme'], ['venue', 'Venue']],
    done: 'done',
    details: [['start', 'Start date', 'start', 90]],
    columns: [
      ['todo', 'To Do', [
        ['dates', 'Set the dates', { lane: 'planning' }],
      ]],
      ['doing', 'In Progress', [
        ['hall', 'Book the hall', { lane: 'venue', due: 20 }],
      ]],
      ['done', 'Done', []],
    ],
  },
];

/**
 * The labels, from the fixed swatch set every Sabeel app offers: the institute's,
 * on every board, and one of the fundraising board's own (its fourth field).
 */
const LABELS = [
  ['events', 'Events', '#C2611F'],
  ['donors', 'Donors', '#83114F'],
  ['supplies', 'Supplies', '#3E6B8A'],
  ['volunteers', 'Volunteers', '#4E7A43'],
  ['hall', 'Hall booking', '#6B7A4F', 'fundraising'],
];

/**
 * IDS FRESH FOR EVERY WORLD. Emptying Firestore deletes the last world's
 * cards, and each deletion starts `onCardDeleted`, which checks the card is
 * gone and then deletes it with everything under it. Run late — after this
 * world has written a card of the same id — it deleted the new card: a film
 * found a column one card short, or a card with no comments. So every world
 * names its boards and cards afresh, and a late cleanup can only reach a
 * document that is already gone.
 */
let generation = '';
/** A board's id in this world: the one a film opens by link, `/b/<id>`. */
const boardId = (base) => `${base}-${generation}`;
/** A card's id in this world: `/c/<id>`. */
const cardId = (base, key) => `${boardId(base)}-${key}`;

/** Every account the world needs, by name → uid. Made once; Auth keeps them across worlds. */
async function accounts() {
  const uids = {};
  for (const [who, p] of Object.entries(PEOPLE)) {
    let user = await auth.getUserByEmail(email(who)).catch(() => null);
    if (!user) {
      if (who !== 'amina') {
        throw new Error(`${email(who)} has no account: start the stack with scripts/dev.sh web, whose seed signs it in`);
      }
      user = await auth.createUser({ email: email(who), displayName: p.name, emailVerified: true });
    }
    uids[who] = user.uid;
  }
  return uids;
}

/** Firestore emptied: every document, every collection. Auth is left alone. */
async function emptyFirestore() {
  const url = `http://127.0.0.1:${PORTS.firestore}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`;
  const r = await fetch(url, { method: 'DELETE' });
  if (!r.ok) throw new Error(`could not empty Firestore: ${r.status}`);
}

/** The year of Stats an admin's film reads: quiet weekends, busier weekdays, the same every time. */
async function writeStats(uids) {
  const today = todayInOrgTz();
  const actorsFor = (n) => [uids.faisal, uids.sara, uids.omar].slice(0, n);
  const months = new Map();
  const agentMonths = new Map();
  const boardMonths = new Map(BOARDS.map((b) => [boardId(b.id), new Map()]));
  for (let i = 365; i >= 1; i--) {
    const day = addDays(today, -i);
    const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
    const busy = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
    if ((dow === 0 || dow === 6) && busy < 0.8) continue;
    const created = Math.round(busy * 6);
    const archived = Math.round(busy * 3);
    const comments = Math.round(busy * 9);
    const actors = actorsFor(1 + Math.floor(busy * 3));
    const month = day.slice(0, 7);
    const dd = day.slice(8, 10);
    if (!months.has(month)) months.set(month, {});
    months.get(month)[dd] = { cardsCreated: created, cardsArchived: archived, comments, filesAdded: busy > 0.75 ? 1 : 0, filesRemoved: 0, actors, changesBy: Object.fromEntries(actors.map((uid, n) => [uid, Math.ceil((created + archived + comments) / (n + 1)) + 1])) };
    // Two of the three have an assistant.
    if (!agentMonths.has(month)) agentMonths.set(month, {});
    const helped = actors.slice(0, 2);
    agentMonths.get(month)[dd] = {
      agentReadsBy: Object.fromEntries(helped.map((uid, n) => [uid, Math.ceil(busy * 12) + 3 - n * 2])),
      agentWritesBy: Object.fromEntries(helped.map((uid, n) => [uid, Math.ceil(busy * 5) + 1 - n])),
    };
    // Split exactly, the remainder to the first board, as the triggers' two scopes are.
    const shares = [0.5, 0.3, 0.2];
    let left = { created, archived, comments };
    BOARDS.forEach((b, idx) => {
      const last = idx === BOARDS.length - 1;
      const take = (total, rest) => (last ? rest : Math.min(rest, Math.floor(total * shares[idx])));
      const part = { created: take(created, left.created), archived: take(archived, left.archived), comments: take(comments, left.comments) };
      left = { created: left.created - part.created, archived: left.archived - part.archived, comments: left.comments - part.comments };
      const bm = boardMonths.get(boardId(b.id));
      if (!bm.has(month)) bm.set(month, {});
      bm.get(month)[dd] = { cardsCreated: part.created, cardsArchived: part.archived, comments: part.comments, actors: idx === 0 ? actors : [] };
    });
  }
  const batch = db.batch();
  for (const [month, days] of months) batch.set(db.doc(`stats/_all/months/${month}`), { scope: '_all', month, days });
  for (const [month, days] of agentMonths) batch.set(db.doc(`stats/_agents/months/${month}`), { scope: '_agents', month, days });
  for (const [boardId, bm] of boardMonths) {
    for (const [month, days] of bm) batch.set(db.doc(`stats/${boardId}/months/${month}`), { scope: boardId, month, days });
  }
  batch.set(db.doc('stats/_all'), { bytesStored: 18_400_000, filesStored: 23, countedSince: addDays(today, -365) });
  await batch.commit();
}

/** A fresh guide world. Returns who is who, and where its boards and cards are, for the films. */
export async function buildWorld() {
  const uids = await accounts();
  await emptyFirestore();
  generation = Date.now().toString(36);
  // Claims first: a profile written before them would show the old role to a
  // session that refreshes in between.
  for (const [who, p] of Object.entries(PEOPLE)) {
    await auth.setCustomUserClaims(uids[who], { role: p.role, status: p.status });
    await auth.updateUser(uids[who], { displayName: p.name, disabled: false });
  }
  const t0 = Date.now() - 14 * 86400000;
  for (const [who, p] of Object.entries(PEOPLE)) {
    await db.doc(`users/${uids[who]}`).set({
      displayName: p.name,
      email: email(who),
      status: p.status,
      role: p.role,
      notifyPrefs: {},
      mutedBoardIds: [],
      favoriteBoardIds: [],
      recentBoardIds: [],
      unreadNotifCount: 0,
      createdAt: FieldValue.serverTimestamp(),
      ...(p.status === 'active' ? { rulesVersion: RULES_VERSION, rulesAcceptedAt: FieldValue.serverTimestamp() } : {}),
    });
  }
  await writeStats(uids);
  for (const [id, name, color, board] of LABELS) {
    await db.doc(`labels/${id}`).set({
      ...(board ? { boardId: boardId(board) } : {}),
      name,
      color,
      createdAt: t0,
      createdBy: uids.faisal,
    });
  }
  const today = todayInOrgTz();
  for (const b of BOARDS) {
    const profiles = Object.fromEntries(b.members.map((m) => [uids[m], { displayName: PEOPLE[m].name, email: email(m) }]));
    await db.doc(`boards/${boardId(b.id)}`).set({
      name: b.name,
      description: '',
      archived: false,
      columns: b.columns.map(([id, name]) => ({ id, name })),
      columnIds: b.columns.map(([id]) => id),
      memberUids: b.members.map((m) => uids[m]),
      memberProfiles: profiles,
      boardOwnerUids: b.owners.map((m) => uids[m]),
      activeCardCount: 0,
      createdAt: t0,
      createdBy: uids[b.createdBy],
      ...(b.createdViaAgent ? { agentAt: t0 } : {}),
      // The stripe in the Boards list: the two camps green, so a film shows
      // what a colour groups; Website Refresh none, so it shows a board without.
      ...(b.color ? { color: b.color } : {}),
      ...(b.lanes
        ? {
            lanesOn: true,
            lanes: b.lanes.map(([id, name]) => ({ id, name })),
            doneColumnId: b.done,
          }
        : {}),
      ...(b.details
        ? {
            fields: b.details.map(([id, name, type]) => ({ id, name, type })),
            details: Object.fromEntries(
              b.details.map(([id, , type, value]) => [
                id,
                type === 'start' || type === 'end' || type === 'date' ? addDays(today, value) : value,
              ]),
            ),
          }
        : {}),
    });
    // The notes and their history, as the trigger would have left them.
    let before = '';
    for (const [n, [who, daysAgo, text]] of (b.notes ?? []).entries()) {
      const at = Date.now() - daysAgo * 86400000;
      await db.doc(`boards/${boardId(b.id)}/notes/current/versions/${n + 1}`).set({
        text, version: n + 1, by: uids[who], byName: PEOPLE[who].name, at, startedAt: at,
        ...notesLineCounts(before, text),
      });
      await db.doc(`boards/${boardId(b.id)}/notes/current`).set({
        text, version: n + 1, updatedBy: uids[who], updatedAt: at,
      });
      before = text;
    }
    for (const [columnId, , cards] of b.columns) {
      const ranks = initialRanks(cards.length);
      for (const [i, [key, title, x]] of cards.entries()) {
        const by = uids[b.createdBy];
        const at = t0 + i * 60000;
        await db.doc(`cards/${cardId(b.id, key)}`).set({
          boardId: boardId(b.id),
          title,
          description: x.description ?? '',
          columnId,
          rank: ranks[i],
          assigneeUids: (x.assignees ?? []).map((m) => uids[m]),
          ...(x.due === undefined ? {} : { dueDate: addDays(today, x.due) }),
          priority: x.priority ?? 'none',
          labelIds: x.labels ?? [],
          archived: x.archived ?? false,
          ...(x.archived ? { archivedAt: at } : {}),
          commentCount: 0,
          ...(x.parent ? { parentId: cardId(b.id, x.parent) } : {}),
          ...(x.lane ? { laneId: x.lane } : {}),
          createdAt: at,
          createdBy: by,
          updatedAt: at,
          updatedBy: by,
          lastActivityAt: at,
        });
        for (const [j, [author, body, mentions]] of (x.comments ?? []).entries()) {
          await db.collection(`cards/${cardId(b.id, key)}/comments`).doc(`c${j + 1}`).set({
            authorUid: uids[author],
            body,
            mentionUids: mentions.map((m) => uids[m]),
            createdAt: Date.now() - (3 - j) * 3600000,
          });
        }
      }
    }
  }
  // The triggers' share — counts, activity, alerts — lands within seconds.
  await new Promise((r) => setTimeout(r, 6000));
  return { uids, board: (base) => `b/${boardId(base)}`, card: (base, key) => `c/${cardId(base, key)}` };
}

/** A person's access set from outside the app, as an admin's tap would: claims, profile, and the stamp that refreshes a live session. */
export async function setAccess(uid, { role, status, rulesAccepted }) {
  await auth.setCustomUserClaims(uid, { role, status });
  await db.doc(`users/${uid}`).update({
    role,
    status,
    claimsUpdatedAt: FieldValue.serverTimestamp(),
    ...(rulesAccepted === false ? { rulesVersion: FieldValue.delete(), rulesAcceptedAt: FieldValue.delete() } : {}),
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { uids, board } = await buildWorld();
  console.log(`guide world built: ${Object.keys(uids).join(', ')}; Fundraising is /${board('fundraising')}`);
  process.exit(0);
}
