/**
 * What an assistant makes, it makes once.
 *
 * A commit can land and its answer be lost on the way back. The Firestore
 * library cannot tell that from one that failed, so it runs the transaction
 * again (`TransactionRunner` in the SDK); an id chosen inside it is a new one
 * each time, and the second run makes a second card. The emulator never loses an
 * answer, so `runTransaction` here does it: the first run commits, the
 * triggers get their turn at what it made, and the function is run again.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Firestore, Transaction } from 'firebase/firestore';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { newBoard } from '@sabeel/shared';
import { registerBoardWrites } from '../../src/mcpBoardTools';
import { registerCardWrites } from '../../src/mcpCardTools';
import type { McpActor, ToolResult, WriteTools } from '../../src/mcpWrite';
import { adminDb, makeUser, shutdown, stays, waitFor } from './emulatorClient';
import { firestoreHostPort } from './emulatorHosts';

/** What happens between the commit that landed and the second run. */
const between = vi.hoisted(() => ({ runs: async (): Promise<unknown> => undefined }));
vi.mock('firebase/firestore', async (original) => {
  const sdk = await original<typeof import('firebase/firestore')>();
  return {
    ...sdk,
    runTransaction: async <T>(fs: Firestore, make: (tx: Transaction) => Promise<T>) => {
      await sdk.runTransaction(fs, make);
      await between.runs();
      return sdk.runTransaction(fs, make);
    },
  };
});

const uid = 'make_once';
const me: McpActor = { uid, name: 'Once', email: 'makeonce@oursabeel.com', role: 'organizer', status: 'active' };
let env: RulesTestEnvironment;
let boardId: string;
const tools: Record<string, (args: Record<string, unknown>) => Promise<ToolResult>> = {};
const call = async (name: string, args: Record<string, unknown>) => JSON.parse((await tools[name](args)).content[0].text);
const cards = async (title: string) => (await adminDb().collection('cards').where('boardId', '==', boardId).where('title', '==', title).get()).docs;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: process.env.GCLOUD_PROJECT,
    firestore: { rules: readFileSync('../firestore.rules', 'utf8'), ...firestoreHostPort() },
  });
  await makeUser({ uid, email: me.email, role: 'organizer', status: 'active', displayName: me.name });
  const fs = env.authenticatedContext(uid, {
    email: me.email, email_verified: true, role: me.role, status: me.status, kanbanMcp: true,
  }).firestore() as unknown as Firestore;
  const board = await adminDb().collection('boards').add(
    newBoard({ name: 'Make once', createdBy: uid, createdByProfile: { displayName: me.name, email: me.email }, now: Date.now() }),
  );
  boardId = board.id;
  const writes: WriteTools = {
    server: { registerTool: (name: string, _: unknown, handler: (typeof tools)[string]) => void (tools[name] = handler) } as unknown as WriteTools['server'],
    me,
    board: async () => ({ id: boardId, ...(await board.get()).data() }) as Awaited<ReturnType<WriteTools['board']>>,
    run: (fn) => fn(fs),
  };
  registerCardWrites(writes, 'http://unused');
  registerBoardWrites(writes);
});
afterAll(async () => {
  await env.cleanup();
  await shutdown();
});
beforeEach(() => {
  between.runs = async () => undefined;
});

/** The trigger's line in a card's history: the server has been over the card since it was made. */
const seenByTriggers = (title: string) => async () => {
  await waitFor(`the trigger on ${title}`, async () => {
    const [card] = await cards(title);
    return card && !(await card.ref.collection('activity').get()).empty;
  });
};

describe('a commit whose answer was lost', () => {
  it('leaves one card, and answers with it', async () => {
    between.runs = seenByTriggers('Only one');
    const said = await call('add_card', { board: 'Make once', column: 'To Do', title: 'Only one' });
    await stays('one card', async () => (await cards('Only one')).length === 1, 1000);
    expect((await cards('Only one'))[0].id).toBe(said.added);
  });

  it('leaves one copy of each card', async () => {
    const [first] = await cards('Only one');
    const said = await call('copy_cards', { card_ids: [first.id], column: 'In Progress' });
    const all = await cards('Only one');
    expect(all).toHaveLength(2);
    expect(said.cards.map((c: { id: string }) => c.id)).toEqual(all.map((c) => c.id).filter((id) => id !== first.id));
  });

  it('leaves one board, and answers with it', async () => {
    const said = await call('create_board', { name: 'Only one board' });
    const boards = (await adminDb().collection('boards').where('name', '==', 'Only one board').get()).docs;
    expect(boards.map((b) => b.id)).toEqual([said.id]);
  });

  it('leaves one comment, and answers with it', async () => {
    const [card] = await cards('Only one');
    // The server stamps the author's name on a comment, after which the
    // person may no longer write it as new.
    between.runs = async () => {
      await waitFor('the name on the comment', async () =>
        (await card.ref.collection('comments').get()).docs[0]?.get('authorName'));
    };
    const said = await call('comment', { card_id: card.id, text: 'Said once' });
    const comments = (await card.ref.collection('comments').get()).docs;
    expect(comments.map((c) => c.id)).toEqual([said.commented]);
  });
});
