/**
 * Shared document shapes. These mirror docs/PRODUCT_BRIEF.md § Data model —
 * change them together.
 */
import type { BoardColor } from './boardColors';

// ---- Users -----------------------------------------------------------------

/**
 * Org-wide role — and, since 2026-08-16, ONLY the org-wide part.
 *
 * `organizer` grants exactly one thing: creating boards. Everything else it used
 * to carry has moved:
 *
 *  - Authority over a board is now PER BOARD (`Board.boardOwnerUids`), so a plain
 *    member can run one board without gaining anything anywhere else.
 *  - Seeing every board, curating the institute labels, and reading Stats are
 *    all `admin` alone.
 *
 * The old `manager` value meant all three at once, which is why one predicate
 * (`canManageBoards`) ended up aliased into three unrelated decisions — see the
 * note on `canCurateLabels` in access.ts for what that cost.
 */
export type Role = 'member' | 'organizer' | 'admin';

/** Every account lands `pending`; only an admin moves it on. */
export type UserStatus = 'pending' | 'active' | 'rejected' | 'disabled';

export type NotifyEvent =
  | 'mention'
  | 'assigned'
  /** A new comment on a card you follow: subscribed to, or assigned. */
  | 'comment'
  /** A burst of changes to a card you follow, sent once the card is quiet. */
  | 'cardChanged'
  /** A card arrived in a column, or on a board with lanes a lane, you watch. */
  | 'columnArrival'
  | 'dueSoon'
  | 'newUserPending'
  /** Not a notice but an email, on the same switches (functions/src/digest.ts). */
  | 'weeklyDigest';

export interface UserDoc {
  displayName: string;
  email: string;
  photoUrl?: string;
  /** Mirrors the custom claim for UI display. Rules trust the TOKEN, not this. */
  status: UserStatus;
  /** Mirrors the custom claim for UI display. Rules trust the TOKEN, not this. */
  role: Role;
  notifyPrefs: Partial<Record<NotifyEvent, boolean>>;
  mutedBoardIds: string[];
  /** Columns whose arrivals notify me, as `watchKey(boardId, columnId)`.
   *  Absent until the first watch. */
  watchedColumns?: string[];
  /** Lanes whose arrivals notify me, as `watchKey(boardId, laneId)`.
   *  Absent until the first watch. */
  watchedLanes?: string[];
  favoriteBoardIds: string[];
  recentBoardIds: string[];
  /** Boards screen display preference for admins. Defaults to false. */
  showAllBoards?: boolean;
  unreadNotifCount: number;
  createdAt: number;
}

// ---- Boards ----------------------------------------------------------------

export interface BoardColumn {
  id: string;
  name: string;
}

/**
 * A lane: a second way to divide a board, running down it where columns run
 * across. A card sits in one column and one lane (`CardDoc.laneId`).
 *
 * Unlike a column, a lane is NOT checked by the rules: there is no `laneIds`
 * mirror, and a card naming a lane that is gone is simply drawn under "No
 * lane" (`laneOf` in lanes.ts). A card in a column that does not exist would
 * vanish from the board, which is why columns are checked; a stale lane loses
 * nothing. It is the same choice as `parentId`.
 */
export interface BoardLane {
  id: string;
  name: string;
}

/**
 * A detail's type. `start` and `end` are dates that always carry the names
 * Start date and End date, at most one of each on a board, and are the only
 * fields anything else in the app reads (the overview). The type is chosen
 * once: to change it, the field is removed and another added.
 */
export type BoardFieldType = 'text' | 'number' | 'date' | 'link' | 'start' | 'end';

/** One of a board's details: a named, typed field. Its value is in `BoardDoc.details`. */
export interface BoardField {
  id: string;
  name: string;
  type: BoardFieldType;
}

// ---- Labels ----------------------------------------------------------------

/**
 * A label. Lives at `labels/{labelId}`, one collection for both scopes, and
 * `boardId` is the whole difference between them:
 *
 *  - no `boardId`: an INSTITUTE label, on every board, and changed by admins
 *    alone, in More → Labels;
 *  - a `boardId`: that board's own, shown nowhere else, and changed by anyone
 *    on that board.
 *
 * Every label is readable by every active account, because My Work and Search
 * are cross-board and resolve chips from this one set.
 *
 * A COLLECTION rather than an array on a config document, because any active
 * member may create one: two people adding to a single array field is a lost
 * write, not a merge. One document per label is also what makes the name length
 * and colour rules-enforceable at all — rules cannot iterate a list, which is
 * why `LABEL_NAME_MAX` was client-only while labels lived on the board.
 */
export interface LabelDoc {
  /** The board that owns it; absent on an institute label. Never changes. */
  boardId?: string;
  name: string;
  /** From `LABEL_COLORS`. Must stay legible on the ivory background. */
  color: string;
  createdAt: number;
  createdBy: string;
  /** Who last renamed or recoloured it, and when; absent until somebody does. */
  updatedBy?: string;
  updatedAt?: number;
  /** The time of the latest write an agent made, as on a board. */
  agentAt?: number;
}

/** A label document with its id, which is what every consumer actually holds. */
export interface Label extends LabelDoc {
  id: string;
}

export interface BoardDoc {
  name: string;
  description: string;
  archived: boolean;
  columns: BoardColumn[];
  /**
   * The ids from `columns`, duplicated as a flat array.
   *
   * Firestore rules cannot search a list of maps, so this is what lets a card
   * write be checked against "is this a real column on this board?" in one
   * cheap expression. Always written together with `columns`.
   */
  columnIds: string[];
  /** Drives `array-contains` queries for "my boards". */
  memberUids: string[];
  /**
   * Names and addresses of the board's members, denormalised.
   *
   * Only admins may list `users/*`, but every board member needs to see who is
   * on the board to assign a card or @mention someone. Without this a member
   * would hit permission-denied on the directory and simply be unable to assign
   * anyone. Written together with `memberUids`; the removeBoardMember callable
   * clears both.
   */
  memberProfiles: Record<string, { displayName: string; email: string }>;
  /**
   * Who may ADMINISTER this board — settings, columns, membership, archiving,
   * permanently deleting a card, moderating a comment.
   *
   * Orthogonal to `Role`: a plain member can own a board, and owning it grants
   * nothing anywhere else. Always read together with `memberUids` — authority is
   * `admin || (member AND owner)`, so an entry here for someone who is no longer
   * a member is inert rather than dangerous. `removeBoardMember` clears both, or
   * re-adding that person would silently restore their ownership.
   *
   * OPTIONAL because boards written before 2026-08-16 do not carry it. Rules read
   * it with `.get('boardOwnerUids', [])` throughout: plain access on a document
   * that lacks the field ERRORS, which denies the write and makes the board
   * permanently uneditable — the trap `createdAt` and `activeCardCount` already
   * document above.
   */
  boardOwnerUids?: string[];
  /**
   * Number of non-archived cards on this board, denormalised so the Boards list
   * can show it without counting cards per board per render. Server-maintained
   * by the `onCardBoardCount` trigger — never written by a client (same trust
   * model as a card's `commentCount`).
   */
  activeCardCount: number;
  createdAt: number;
  createdBy: string;
  /**
   * Who last changed the board, and when, so its history can name them.
   *
   * Rules accept a client change only if it stamps both: `updatedBy` the
   * writer, `updatedAt` a new value. App builds older than the history do not
   * know the stamp, so their changes are refused. The callables stamp too,
   * with the caller. Absent on a board nobody has changed since.
   */
  updatedAt?: number;
  updatedBy?: string;
  /** Timestamp of the most recent MCP write, for board history attribution. */
  agentAt?: number;
  /**
   * Whether the board is divided into lanes. Absent means off, and a board
   * that never turns them on is exactly the board it was before lanes
   * existed. Turning them off keeps `lanes` and every card's lane, so turning
   * them on again restores the board. Read through `lanesLive`.
   */
  lanesOn?: boolean;
  /** The lanes, in the order the board shows them. Kept while `lanesOn` is off. */
  lanes?: BoardLane[];
  /**
   * The column whose cards count as finished: a lane's badge counts them, and
   * they stop showing as late. Meaningful only while lanes are live, and read
   * only through `finishedColumnId`, which falls back to the last column when
   * this names one that is gone.
   */
  doneColumnId?: string;
  /**
   * The board's details: facts about what the board is for, such as a start
   * date or a meeting link. In the order the Details page shows them; at most
   * `BOARD_FIELDS_MAX`. Absent is none.
   */
  fields?: BoardField[];
  /**
   * Each field's value, by field id, always a string (a date as `YYYY-MM-DD`,
   * a number as typed). A field with no value has no key. Removing a field
   * removes its key in the same write. Shapes are the app's to keep
   * (`validateDetailValue`): rules can bound the map, not look inside it.
   */
  details?: Record<string, string>;
  /**
   * Marked as a template: listed under Templates in the Boards list, with a
   * badge, and left out of the overview. Nothing else; any board can be
   * cloned, marked or not, and a clone is never marked. Absent is not.
   */
  template?: boolean;
  /**
   * The stripe on the board's card in the Boards list, and nothing more:
   * never drawn inside the board or anywhere else. Set by its owners and
   * admins; a clone keeps it. Absent is no colour. One of `BOARD_COLORS`,
   * rules-checked, and read through `boardExtras`.
   */
  color?: BoardColor;
}

// ---- Cards -----------------------------------------------------------------

export type Priority = 'none' | 'low' | 'medium' | 'high' | 'urgent';

export interface CardDoc {
  /**
   * The board this card is on. Cards are a TOP-LEVEL collection (`cards/{id}`),
   * not a subcollection, so the board is a field, not the path. Client-supplied
   * and rule-validated: create/update require membership of this board, and a
   * cross-board MOVE is precisely a mutation of this field (to another board the
   * user is a member of). See firestore.rules `match /cards/{cardId}`.
   */
  boardId: string;
  title: string;
  /**
   * MARKDOWN, restricted to `RICH_VOCABULARY` (bold, italic, bullet list,
   * ordered list, link). Never HTML. Legacy rows are plain text, which is
   * valid markdown — see app-kit's `src/rich-text/core/richtext.ts`.
   */
  description: string;
  columnId: string;
  /** Fractional base-62 rank. Only `rankBetween` in this package produces these. */
  rank: string;
  /**
   * MUST be a subset of `boardId`'s `memberUids` — rules enforce it. This is what
   * lets an assignee read a card (the "My Work" query) via the read rule's
   * assignee arm without a parent-board lookup. Breaking it breaks My Work's
   * security. A move drops any assignee who isn't a member of the destination.
   */
  assigneeUids: string[];
  /**
   * Who has subscribed to this card: they hear about every comment and every
   * change its history records (docs/PRODUCT_BRIEF.md § Notifications). The
   * creator starts here unless they turned the new card's bell off.
   *
   * Subject to the same board-membership rule as `assigneeUids`, and for a
   * sharper reason: the card read rule has a subscriber arm, so subscribing is
   * a grant of read access. Membership is what keeps that from being a way into
   * a board you are not on, and `removeBoardMember` clears this for the same
   * reason it clears assignees.
   *
   * Optional because cards written before it existed do not carry it — read as
   * `?? []`, and rules compare it with `.get('subscriberUids', [])`.
   */
  subscriberUids?: string[];
  /** All-day date as `YYYY-MM-DD`. Never a timestamp — timestamps drift. */
  dueDate?: string;
  priority: Priority;
  /**
   * Ids into `labels`. A cross-board move or copy keeps the INSTITUTE labels
   * and drops the source board's own (`labelIdsAfterBoardChange`), as it drops
   * a `parentId` whose parent stays behind.
   *
   * An id whose label has been deleted resolves to nothing and renders as
   * nothing, but that is not a state the app produces: `deleteLabel` strips the
   * id from every card that carries it.
   */
  labelIds: string[];
  archived: boolean;
  archivedAt?: number;
  commentCount: number;
  /**
   * Ready attachments on this card, so the board can badge a card without
   * querying a subcollection per tile. Optional because cards written before
   * attachments existed do not carry it — read it as `?? 0`.
   *
   * Counts READY files only. A half-finished upload is not a file anyone can
   * open, and a badge that appears and then vanishes when the sweep runs would
   * be worse than no badge.
   */
  attachmentCount?: number;
  /**
   * The card this one is a subtask OF. The link lives on the CHILD so there is a
   * single source of truth: a `subtaskIds` array on the parent could disagree
   * with reality, and every reparent would be a two-document write.
   *
   * BOARD-SCOPED by convention, not by rule. Enforcing "the parent is on the same
   * board" would need the first card → card `get()` in firestore.rules — a read
   * per write plus a delete/write race — and it is not a security boundary, since
   * this is an opaque string and a child's read access comes from its own
   * `boardId`. So the picker only ever offers same-board cards, and a link that
   * goes stale (parent moved or deleted) simply renders as nothing. A cross-board
   * move clears it unless the parent is travelling too.
   */
  parentId?: string;
  /**
   * The card's lane on its board, an id from `BoardDoc.lanes`. Absent means
   * "No lane". Shape-checked by the rules and nothing more: a lane id that
   * matches nothing, which an old app moving a card between boards can leave,
   * is drawn under No lane. A cross-board move or copy clears it.
   */
  laneId?: string;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
  updatedBy: string;
  /** Changes only on an MCP write. Matches updatedAt for that write. */
  agentAt?: number;
  /**
   * When the server last changed the card as part of something larger: its label
   * was deleted, or its assignee was taken off the board. The history has a line
   * for it; Stats counts the larger change alone. The server's to write.
   */
  sweptAt?: number;
  /**
   * When a comment or a file last moved on this card. TRIGGER-OWNED — rules pin
   * it across a client update, exactly as `attachmentCount` is pinned.
   *
   * It exists because `updatedAt` cannot answer "what has been happening":
   * that field is client-written on a card EDIT, and neither posting a comment
   * nor attaching a file edits a card field. Neither timestamp is the whole
   * answer alone, so read them through `lastActivityOf` in `search.ts` — which
   * takes the MAX of the two plus `createdAt`, never either on its own.
   *
   * Optional because cards written before it existed do not carry it, which is
   * also why there was no backfill: the fallback IS the old value.
   */
  lastActivityAt?: number;
  /** Stable id from a ClickUp import, making re-runs idempotent. */
  sourceId?: string;
}

// ---- Comments & activity ---------------------------------------------------

export interface CommentDoc {
  authorUid: string;
  /**
   * The author's name, stamped by the server once the comment exists
   * (onCommentNotify, functions/src/names.ts). Never written by a client.
   */
  authorName?: string;
  /** The original comment was posted through the MCP server. */
  via?: 'agent';
  /**
   * Empty only on a comment that is just files. Which files are a comment's is
   * said on the file (`AttachmentDoc.commentId`), never here.
   */
  body: string;
  mentionUids: string[];
  createdAt: number;
  editedAt?: number;
  /** The `editedAt` of the latest edit an agent made, as on a card. */
  agentAt?: number;
}

/**
 * A file on a card. Lives at `cards/{cardId}/attachments/{attachmentId}`, so it
 * travels with the card when it moves between boards.
 *
 * The document exists BEFORE its bytes do. Creating it is what authorizes the
 * upload — Cloud Storage rules cannot read Firestore, so this rules-checked
 * write is the only place board membership can be proven — and the object then
 * goes to a path derived from the ids. A document in `status: 'uploading'` is
 * therefore an ordinary, expected state, not a broken one.
 */
export interface AttachmentDoc {
  /** Original filename, sanitized server-side at finalize. Display only. */
  name: string;
  contentType: string;
  uploadedBy: string;
  uploadedAt: number;
  status: 'uploading' | 'ready';
  /**
   * The comment this file was added to. It is still a file on the card, in the
   * card's list and its count; the comment draws it as well. Set when the
   * record is made and never moved. The file is uploaded BEFORE its comment is
   * posted, so the comment may not exist yet, or ever.
   */
  commentId?: string;
  /**
   * Read from the object by `finalizeAttachment`, never claimed by the client —
   * which is why it is absent while the upload is still in flight, and why the
   * rules do not admit it on create.
   */
  sizeBytes?: number;
}

export type ActivityType =
  | 'created'
  | 'moved'
  | 'assigned'
  | 'unassigned'
  | 'due'
  | 'priority'
  | 'labels'
  | 'edited'
  | 'archived'
  /** On the CHILD: this card was made, or stopped being, a subtask. `to`/`from`
   *  carry the parent card id. */
  | 'subtaskOf'
  /** On the PARENT: a subtask was added or removed. `to`/`from` carry the child
   *  card id. Written by the trigger onto the OTHER card, so the action shows up
   *  where it was taken — you link a subtask while looking at the parent. */
  | 'subtask'
  /** A file was attached. `to` carries its name. */
  | 'attached'
  /** A file was removed. `from` carries its name. */
  | 'detached'
  /** The card changed lane on its board. `from`/`to` carry lane ids; `to`
   *  absent is No lane. */
  | 'lane';

/**
 * One change to a board itself — its name, archiving, who is on it, who owns
 * it, its columns. A card's history is separate (`ActivityType`).
 */
export type BoardActivityType =
  | 'created'
  /** `from`/`to` carry the old and new name. */
  | 'renamed'
  | 'archived'
  | 'restored'
  /** The subject joined: added by someone else, or joined themselves. */
  | 'memberAdded'
  /** The subject came off: removed by someone else, or left. */
  | 'memberRemoved'
  | 'ownerAdded'
  | 'ownerRemoved'
  /** `to` carries the column's name. */
  | 'columnAdded'
  /** `from` carries the column's name. */
  | 'columnRemoved'
  /** `from`/`to` carry the old and new name. */
  | 'columnRenamed'
  | 'columnsReordered'
  | 'lanesOn'
  | 'lanesOff'
  /** `to` carries the lane's name. */
  | 'laneAdded'
  /** `from` carries the lane's name. */
  | 'laneRemoved'
  /** `from`/`to` carry the old and new name. */
  | 'laneRenamed'
  | 'lanesReordered'
  /** `to` carries the name of the column finished cards are in. */
  | 'finishedColumn'
  /** `to` carries the field's name. */
  | 'fieldAdded'
  /** `from` carries the field's name. */
  | 'fieldRemoved'
  /** `from`/`to` carry the old and new name. */
  | 'fieldRenamed'
  | 'fieldsReordered'
  /** `field` carries the field's name, `to` its new value, absent when cleared. */
  | 'detailChanged'
  | 'templateOn'
  | 'templateOff'
  /** The board's first line when it was made by cloning: `from` carries the
   *  source board's name. Written by `cloneBoard`, not by `diffBoard`. */
  | 'cloned';

/**
 * An entry in a board's history, at `boards/{boardId}/activity/{id}`.
 * Server-written only, like a card's activity.
 *
 * NAMES ARE STORED, not resolved when shown. A board's members can read only
 * its own `memberProfiles`, and the people a history is most often about — the
 * person removed, the admin who is not on the board, the column since deleted —
 * are exactly the ones that resolve to nothing later.
 */
export interface BoardActivityDoc {
  type: BoardActivityType;
  /** When it happened — or, with `since`, the latest it can have happened. */
  at: number;
  /**
   * Who did it. Absent when nothing recorded who: a server write that left
   * the stamp alone, a change an app build older than the history made before
   * the rules required the stamp, or one recovered from backups.
   */
  actorUid?: string;
  actorName?: string;
  via?: 'agent';
  /** Whom a member or owner entry is about. */
  subjectUid?: string;
  subjectName?: string;
  from?: string;
  to?: string;
  /** The field a `detailChanged` entry is about, by name. */
  field?: string;
  /**
   * Set only on a change recovered from backups: it happened after `since` and
   * by `at`, and nothing narrows it further.
   */
  since?: number;
}

// ---- Stats -----------------------------------------------------------------

/**
 * The plain running totals a day can accumulate. Every one is a COUNT of things
 * that happened that day, so bucketing by week or month is a sum.
 *
 * Deliberately not including "people active": that is a DISTINCT count, and
 * distinct counts cannot be derived from sums — see `actors` below.
 */
export type StatsCounter =
  | 'cardsCreated'
  | 'cardsArchived'
  | 'comments'
  | 'filesAdded'
  | 'filesRemoved'
  | 'bytesAdded'
  | 'bytesRemoved';

/**
 * Counts kept per person, as uid -> count. The total is their sum, never stored
 * beside them, so the two cannot disagree.
 */
export type StatsPersonCounter =
  | 'changesBy'
  /** The part of `changesBy` that was made by the person's agent; the rest was by hand. */
  | 'agentChangesBy'
  /** Tool calls, not changes: one call can change many cards, or none. */
  | 'agentReadsBy'
  | 'agentWritesBy';

/**
 * One day's activity for one scope.
 *
 * Every field is optional and only written when non-zero, so a quiet day costs
 * nothing and a quiet month is a nearly empty document.
 */
export type StatsDay = Partial<Record<StatsCounter, number>> & Partial<Record<StatsPersonCounter, Record<string, number>>> & {
  /**
   * Who did anything at all that day — not a count.
   *
   * Stored as uids so that a week's "active people" is the SIZE OF THE UNION
   * across its days, not the sum of its daily counts, which would count the
   * same person once per day they worked. `arrayUnion` dedupes on write, and
   * the org-wide `_all` scope's array is the true union across boards for the
   * same reason. Bounded by headcount, so an array is the right shape.
   */
  actors?: string[];
};

/**
 * A month of daily buckets for one scope, at `stats/{scope}/months/{YYYY-MM}`.
 *
 * A month per document rather than a day per document: a year of history is 12
 * reads instead of 365, and it STAYS 12 as history accumulates. Worst case is
 * around 11 KB — 31 days of counters plus a headcount of uids each — which is
 * far inside the 1 MB document limit even after years of use.
 *
 * `days` and `actors` are exempted from indexing in firestore.indexes.json.
 * Firestore auto-indexes every nested map field, which would put ~250 index
 * entries on the most frequently written document in the system, for data that
 * is only ever read by document id.
 */
export interface StatsMonthDoc {
  /** A `boardId`, or `STATS_ALL_SCOPE` for the org-wide roll-up. */
  scope: string;
  /** `YYYY-MM`, matching the document id. Denormalised so a doc is readable alone. */
  month: string;
  /** Keyed by day-of-month, `'01'`…`'31'`. Sparse — absent means nothing happened. */
  days: Record<string, StatsDay>;
}

/**
 * The org-wide document at `stats/_all`, holding STOCKS rather than flows.
 *
 * Storage is the amount held right now, not an amount that happened on a day,
 * so it is maintained as a running total beside the daily deltas. Deriving it
 * by summing `bytesAdded - bytesRemoved` over all time would need every day
 * ever to be present and correct; a running total needs only the current value.
 */
export interface StatsRootDoc {
  bytesStored: number;
  filesStored: number;
  /** The first day the per-person counters ran (`YYYY-MM-DD`). Nothing before it is zero: it is unknown. */
  countedSince?: string;
}

/** Trigger-written only. Clients have no write access at all. */
export interface ActivityDoc {
  type: ActivityType;
  actorUid: string;
  /** Who did it, by name, stored by the server when it happened (functions/src/names.ts). */
  actorName?: string;
  via?: 'agent';
  at: number;
  from?: string;
  to?: string;
  /**
   * On `attached` and `detached`: the file was a comment's. Its followers hear
   * about the comment, so the entry joins no change notice (notices.ts).
   */
  commentId?: string;
}

/** Trigger-written. The client may only flip `read`. */
export interface NotificationDoc {
  type: NotifyEvent;
  boardId: string;
  cardId?: string;
  actorUid: string;
  text: string;
  read: boolean;
  at: number;
}
