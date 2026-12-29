import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  FieldPath,
  getDoc,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import {
  collapsedPrefs,
  cleanFields,
  orphanDetailIds,
  boardExtras,
  MAX_RECENT_BOARDS,
  canSeeEveryBoard,
  newBoard,
  pushRecent,
  type BoardColor,
  type BoardColumn,
  type BoardField,
  type BoardLane,
  type BoardDoc,
  type BoardSection,
  type CollapsedPrefs,
  type OverviewSort,
} from '@sabeel/shared';
import { auth, db, functions } from './firebase';
import { useLiveDoc, useLiveQuery } from './liveQuery';
import type { SessionUser } from './session';
import { createViewStore } from './viewState';

export interface BoardMemberProfile {
  uid: string;
  displayName: string;
  email: string;
}

export interface BoardListItem {
  id: string;
  name: string;
  description: string;
  archived: boolean;
  memberUids: string[];
  /**
   * Who is on this board, with names. Read from the board doc rather than
   * `users/*` because only admins may list the directory — every member needs
   * this to assign a card or @mention someone.
   */
  members: BoardMemberProfile[];
  /**
   * Who may administer this board. Read together with `memberUids` — see
   * `canManageBoard` in @sabeel/shared, which every gate on this screen uses.
   */
  boardOwnerUids: string[];
  /**
   * Who made it. Carried because the members list badges that row and disables
   * its Owner toggle for everyone but an admin: the creator cannot be unseated by
   * someone they delegated to.
   */
  createdBy: string;
  columns: BoardColumn[];
  /** Non-archived cards on the board (server-maintained; shown in the Boards list). */
  activeCardCount: number;
  /** Lanes, as stored: read through `lanesLive` and friends in @sabeel/shared. */
  lanesOn: boolean;
  lanes: BoardLane[];
  doneColumnId?: string;
  /** The board's details: its fields in order, and each one's value by id. */
  fields: BoardField[];
  details: Record<string, string>;
  /** Marked as a template: listed under Templates, with a badge. */
  template: boolean;
  /** The stripe on its row in the Boards list; absent is none (`boardExtras`). */
  color?: BoardColor;
  /** When it was made, for the overview's "date created" order. */
  createdAt: number;
}

function toBoard(id: string, data: Record<string, unknown>): BoardListItem {
  const uids = (data.memberUids as string[]) ?? [];
  const profiles =
    (data.memberProfiles as Record<string, { displayName: string; email: string }>) ?? {};

  return {
    id,
    name: (data.name as string) ?? '(untitled)',
    description: (data.description as string) ?? '',
    archived: Boolean(data.archived),
    memberUids: uids,
    // Derived from memberUids so a missing profile never hides a member — it
    // just shows a placeholder name until the next membership write fills it in.
    members: uids
      .map((uid) => ({
        uid,
        displayName: profiles[uid]?.displayName ?? 'Someone',
        email: profiles[uid]?.email ?? '',
      }))
      .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    // `?? []` on purpose: a board written before ownership existed has no field,
    // and the right reading of that is "nobody owns it" — an admin repairs it.
    // Every consumer goes through `canManageBoard`, which treats it that way.
    boardOwnerUids: (data.boardOwnerUids as string[]) ?? [],
    createdBy: (data.createdBy as string) ?? '',
    columns: (data.columns as BoardColumn[]) ?? [],
    activeCardCount: (data.activeCardCount as number) ?? 0,
    // Cleaned: rules cannot look inside these, and a malformed entry would
    // otherwise throw in every reader (`boardExtras`).
    ...boardExtras(data),
    template: data.template === true,
    createdAt: (data.createdAt as number) ?? 0,
  };
}

/**
 * The boards you can see.
 *
 * ADMINS query unconstrained (rules allow it because `isAdmin()` does not depend
 * on document data). Everyone else MUST carry the array-contains constraint —
 * without it Firestore rejects the whole query rather than filtering, since it
 * cannot prove the result set is readable.
 *
 * It used to be managers who queried unconstrained, and an app build that still
 * does is the one thing the ownership migration visibly breaks: the new rules
 * refuse that query, so their Boards screen errors until they update.
 */
export function useMyBoards(user: SessionUser) {
  const seesAll = canSeeEveryBoard(user);
  return useLiveQuery<BoardListItem[]>(
    () =>
      seesAll
        ? collection(db, 'boards')
        : query(collection(db, 'boards'), where('memberUids', 'array-contains', user.uid)),
    [user.uid, seesAll],
    'boards',
    (docs) => docs.map((d) => toBoard(d.id, d.data)).filter((b) => !b.archived),
  );
}

/** Archived boards — everyone's own, and every one of them for an admin. */
export function useArchivedBoards(user: SessionUser) {
  const seesAll = canSeeEveryBoard(user);
  return useLiveQuery<BoardListItem[]>(
    () =>
      seesAll
        ? collection(db, 'boards')
        : query(collection(db, 'boards'), where('memberUids', 'array-contains', user.uid)),
    [user.uid, seesAll],
    'archived-boards',
    (docs) => docs.map((d) => toBoard(d.id, d.data)).filter((b) => b.archived),
  );
}

export function useBoard(boardId: string) {
  return useLiveDoc<BoardListItem | null>(
    () => doc(db, 'boards', boardId),
    [boardId],
    'board',
    (d) => (d ? toBoard(d.id, d.data) : null),
    { confirmMissing: true },
  );
}

export async function createBoard(name: string, user: SessionUser): Promise<string> {
  const board: BoardDoc = newBoard({
    name,
    createdBy: user.uid,
    createdByProfile: { displayName: user.displayName, email: user.email },
    now: Date.now(),
  });
  const ref = await addDoc(collection(db, 'boards'), board);
  return ref.id;
}

/**
 * A board patch. `columns` may ONLY be written together with `columnIds` — the
 * type enforces what a comment cannot: rules validate card writes against the
 * flat mirror, so a desynced pair makes cards uncreatable in the new column with
 * a bare PERMISSION_DENIED as the only clue. Build it with `columnsPatch()`.
 */
export type BoardPatch = Partial<
  Pick<
    BoardListItem,
    'name' | 'description' | 'archived' | 'lanesOn' | 'lanes' | 'doneColumnId' | 'template'
  >
> &
  ({ columns: BoardColumn[]; columnIds: string[] } | { columns?: never; columnIds?: never });

export async function updateBoard(
  boardId: string,
  patch: BoardPatch,
): Promise<void> {
  await writeBoard(boardId, patch);
}

/**
 * A board's colour in the Boards list, or none. Stamped like every board
 * write, which rules require; the history records nothing for it, because
 * `diffBoard` does not look at the colour.
 */
export async function setBoardColor(boardId: string, color: BoardColor | null): Promise<void> {
  await writeBoard(boardId, { color: color ?? deleteField() });
}

/**
 * Every client board write, stamped. `createdBy` must be echoed back: the
 * update rule pins it to its existing value so authorship cannot be rewritten,
 * and Firestore rules compare against the full incoming document.
 */
async function writeBoard(
  boardId: string,
  patch: Record<string, unknown> | ((current: Record<string, unknown>) => Record<string, unknown>),
): Promise<void> {
  const snap = await getDoc(doc(db, 'boards', boardId));
  const current = snap.data() ?? {};
  const createdBy = current.createdBy;
  const changes = typeof patch === 'function' ? patch(current) : patch;
  await updateDoc(doc(db, 'boards', boardId), { ...changes, createdBy, ...changeStamp() });
}

/** The value deletes that go with writing `fields`, from the board as stored. */
function withoutOrphans(fields: readonly BoardField[]) {
  return (current: Record<string, unknown>) => ({
    fields,
    ...Object.fromEntries(
      orphanDetailIds(current.details as Record<string, unknown> | undefined, fields).map((id) => [
        `details.${id}`,
        deleteField(),
      ]),
    ),
  });
}

/**
 * Add, rename or reorder a board's details' fields: the list as it should be.
 * Any value whose field is not in it goes in the same write (`orphanDetailIds`).
 */
export async function setBoardFields(boardId: string, fields: BoardField[]): Promise<void> {
  await writeBoard(boardId, withoutOrphans(fields));
}

/**
 * Remove a field AND its value, in one write, so `fields` and `details` cannot
 * drift: a value for no field would sit in the map, counting against its
 * bound, with nothing to show or clear it.
 */
export async function removeBoardField(
  boardId: string,
  fields: readonly BoardField[],
  fieldId: string,
): Promise<void> {
  await writeBoard(boardId, withoutOrphans(fields.filter((f) => f.id !== fieldId)));
}

/**
 * One field's value, by its own path, so two owners saving different values
 * at once both land. Null clears it. Build `value` with `validateDetailValue`.
 */
export async function setBoardDetail(
  boardId: string,
  fieldId: string,
  value: string | null,
): Promise<void> {
  await writeBoard(boardId, (current) => {
    // A value for a field removed meanwhile would be left with nothing to
    // show or clear it, so it is refused, and the editor stays open saying so.
    if (value !== null && !cleanFields(current.fields).some((f) => f.id === fieldId)) {
      throw new Error('That field has just been removed from the board.');
    }
    return { [`details.${fieldId}`]: value ?? deleteField() };
  });
}

/**
 * Who is making this change, for the board's history. Rules accept the stamp
 * only from the person it names, so the history can name them.
 */
function changeStamp(): { updatedBy: string; updatedAt: number } {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in first.');
  return { updatedBy: uid, updatedAt: Date.now() };
}

/**
 * Adding somebody is a callable too, for two reasons.
 *
 * `firestore.rules` allows `list` on `users/` to admins alone, so a non-admin
 * board owner had nothing to pick from even though the write was permitted —
 * which is the bug this replaced. And with the server doing the write it also
 * supplies the profile, so an owner cannot put an arbitrary name or address
 * against a uid.
 */
const addMemberFn = httpsCallable<
  { boardId: string; uid: string },
  { ok: boolean; added: boolean }
>(functions, 'addBoardMember');

export async function addBoardMember(boardId: string, uid: string): Promise<void> {
  await addMemberFn({ boardId, uid });
}

/**
 * Clone a board: its columns and open cards, as a new board whose only member
 * and owner is the caller. A callable, because the board and its cards must
 * land in one write (`cloneBoard` in functions/src/boards.ts). Resolves to the
 * new board's id and the name it has, which is an earlier try's when that try
 * made it and the name was changed before this one.
 */
const cloneBoardFn = httpsCallable<
  { boardId: string; name: string; cloneId: string; subscribe: boolean },
  { boardId: string; name?: string }
>(functions, 'cloneBoard');

/**
 * `cloneId` is the new board's id, chosen once per offer of a clone
 * (`newBoardId`) and sent again on every try: a retry after a clone that landed
 * but whose answer was lost returns that board instead of making a second.
 */
export async function cloneBoard(
  boardId: string,
  name: string,
  cloneId: string,
  /** Follow every cloned card: the sheet's bell. */
  subscribe: boolean,
): Promise<{ id: string; name?: string }> {
  const { data } = await cloneBoardFn({ boardId, name: name.trim(), cloneId, subscribe });
  return { id: data.boardId, name: data.name };
}

/** A fresh board document id, made on the device: nothing is written. */
export function newBoardId(): string {
  return doc(collection(db, 'boards')).id;
}

/**
 * Who could still be added. NAMES ONLY — a picker needs something to tap, not
 * everybody's address.
 */
const addableFn = httpsCallable<
  { boardId: string },
  { people: { uid: string; displayName: string }[] }
>(functions, 'listAddableUsers');

export async function listAddableUsers(
  boardId: string,
): Promise<{ uid: string; displayName: string }[]> {
  const res = await addableFn({ boardId });
  return res.data.people;
}

/**
 * Promote or demote a board owner.
 *
 * A plain board write, not a callable: `boardOwnerUids` is a field on a document
 * the rules already guard, and `ownsBoard()` decides this exactly as it decides a
 * rename. A callable would be a second place for the same check to live, and the
 * two would eventually disagree.
 *
 * `arrayUnion`/`arrayRemove` rather than writing the whole list, so two people
 * promoting at the same moment cannot lose each other's change. `createdBy` is
 * echoed back for the reason `updateBoard` explains.
 *
 * The rules refuse to let anyone but an admin take the CREATOR out of this list —
 * including the creator themselves — so a failure here on that row is the
 * protection working, not a bug.
 */
export async function setBoardOwner(
  boardId: string,
  uid: string,
  isOwner: boolean,
): Promise<void> {
  const snap = await getDoc(doc(db, 'boards', boardId));
  await updateDoc(doc(db, 'boards', boardId), {
    boardOwnerUids: isOwner ? arrayUnion(uid) : arrayRemove(uid),
    createdBy: snap.data()?.createdBy,
    ...changeStamp(),
  });
}

const solelyOwnedFn = httpsCallable<
  { uid: string },
  { boards: { id: string; name: string }[] }
>(functions, 'boardsSolelyOwnedBy');

/**
 * Boards this person is the only owner of — asked BEFORE disabling them, so the
 * consequence appears in the confirmation rather than as a surprise afterwards.
 * Same shape as `countMemberAssignments`.
 */
export async function boardsSolelyOwnedBy(
  uid: string,
): Promise<{ id: string; name: string }[]> {
  const res = await solelyOwnedFn({ uid });
  return res.data.boards;
}

/**
 * Removal goes through a callable, because membership and card assignment must
 * move together — see functions/src/boards.ts for why.
 */
const removeMemberFn = httpsCallable<
  { boardId: string; uid: string },
  { ok: boolean; unassignedCards: number }
>(functions, 'removeBoardMember');

export async function removeBoardMember(
  boardId: string,
  uid: string,
): Promise<number> {
  const res = await removeMemberFn({ boardId, uid });
  return res.data.unassignedCards;
}

const countAssignmentsFn = httpsCallable<
  { boardId: string; uid: string },
  { count: number }
>(functions, 'countMemberAssignments');

/** "Remove Sara?" and "Remove Sara, unassigning 12 cards?" are different questions. */
export async function countMemberAssignments(
  boardId: string,
  uid: string,
): Promise<number> {
  const res = await countAssignmentsFn({ boardId, uid });
  return res.data.count;
}

// ---- Per-user board list state (favourites and recents) --------------------

export async function toggleFavourite(
  user: SessionUser,
  boardId: string,
  favourites: readonly string[],
): Promise<void> {
  const next = favourites.includes(boardId)
    ? favourites.filter((id) => id !== boardId)
    : [...favourites, boardId];
  await updateDoc(doc(db, 'users', user.uid), { favoriteBoardIds: next });
}

export async function noteBoardOpened(
  user: SessionUser,
  boardId: string,
  recents: readonly string[],
): Promise<void> {
  const next = pushRecent(recents, boardId, MAX_RECENT_BOARDS);
  if (next[0] === recents[0] && next.length === recents.length) return;
  await updateDoc(doc(db, 'users', user.uid), { recentBoardIds: next });
}

/**
 * The overview's two remembered preferences, the only things it stores per
 * person: the order chosen, either way, and the boards hidden. On the
 * person's own user document, as their favourites are.
 */
export function useMyOverviewPrefs(user: SessionUser) {
  return useLiveDoc<{ sort: OverviewSort; reverse: boolean; hidden: string[] }>(
    () => doc(db, 'users', user.uid),
    [user.uid],
    'overview-prefs',
    (d) => {
      const sort = d?.data.overviewSort;
      return {
        sort: sort === 'created' || sort === 'late' ? sort : 'start',
        reverse: d?.data.overviewReverse === true,
        hidden: (d?.data.overviewHiddenBoardIds as string[]) ?? [],
      };
    },
  );
}

/**
 * The order and its direction are written apart, each by its own control: a
 * write of both would carry the other's value from the last render, and a
 * choice made before that render caught up would put the old value back.
 */
export async function setOverviewSort(user: SessionUser, sort: OverviewSort): Promise<void> {
  await updateDoc(doc(db, 'users', user.uid), { overviewSort: sort });
}

export async function setOverviewReverse(user: SessionUser, reverse: boolean): Promise<void> {
  await updateDoc(doc(db, 'users', user.uid), { overviewReverse: reverse });
}

/** Build `hidden` with `nextHidden`, which keeps boards not listed at the moment. */
export async function setOverviewHidden(user: SessionUser, hidden: string[]): Promise<void> {
  await updateDoc(doc(db, 'users', user.uid), { overviewHiddenBoardIds: hidden });
}

/**
 * What this person has collapsed (sections of the Boards list, lanes on a
 * board), live from their own user document, so a change on one device shows
 * on the others. Read through `collapsedPrefs`, which drops shapes the app
 * never writes.
 */
export function useMyCollapsed(user: SessionUser) {
  return useLiveDoc<CollapsedPrefs>(
    () => doc(db, 'users', user.uid),
    [user.uid],
    'collapsed-prefs',
    (d) => collapsedPrefs(d?.data),
  );
}

/** One section, one way. Server-applied, so quick taps on two sections both land. */
export async function setSectionCollapsed(
  user: SessionUser,
  section: BoardSection,
  collapsed: boolean,
): Promise<void> {
  await updateDoc(doc(db, 'users', user.uid), {
    collapsedBoardSections: collapsed ? arrayUnion(section) : arrayRemove(section),
  });
}

/**
 * One lane of a board, one way (`laneKey` names the No lane group). The path
 * is built from parts, so a board id is never read as a dotted path.
 */
export async function setLaneCollapsed(
  user: SessionUser,
  boardId: string,
  key: string,
  collapsed: boolean,
): Promise<void> {
  await updateDoc(
    doc(db, 'users', user.uid),
    new FieldPath('collapsedLanes', boardId),
    collapsed ? arrayUnion(key) : arrayRemove(key),
  );
}

/**
 * Every lane of a board at once: `keys` collapses those, `null` expands them
 * all, deleting the board's entry so a board's lanes leave nothing behind.
 */
export async function setAllLanesCollapsed(
  user: SessionUser,
  boardId: string,
  keys: readonly string[] | null,
): Promise<void> {
  await updateDoc(
    doc(db, 'users', user.uid),
    new FieldPath('collapsedLanes', boardId),
    keys ? [...keys] : deleteField(),
  );
}

/** The signed-in user's own list preferences, live. */
export function useMyBoardPrefs(user: SessionUser) {
  return useLiveDoc<{ favourites: string[]; recents: string[]; showAllBoards: boolean }>(
    () => doc(db, 'users', user.uid),
    [user.uid],
    'board-prefs',
    (d) => ({
      favourites: (d?.data.favoriteBoardIds as string[]) ?? [],
      recents: (d?.data.recentBoardIds as string[]) ?? [],
      showAllBoards: d?.data.showAllBoards === true,
    }),
  );
}

export async function setShowAllBoards(user: SessionUser, showAllBoards: boolean): Promise<void> {
  await updateDoc(doc(db, 'users', user.uid), { showAllBoards });
}


/**
 * The boards-list filter text. Same reason as the two above: typing to find a
 * board, opening it, and coming back used to hand you the unfiltered list again.
 */
export const boardsView = createViewStore<{ filter: string }>({ filter: '' });
