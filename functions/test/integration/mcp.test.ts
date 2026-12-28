/**
 * The hosted MCP server (#135), end to end on the emulators: MCP's sign-in
 * (metadata, registration, approval with a real ID token, the PKCE exchange,
 * refresh) and the tools, acting as the person under the rules.
 */
import { createHash, randomBytes } from 'node:crypto';
import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { Client as CurrentClient, StreamableHTTPClientTransport as CurrentTransport } from '@modelcontextprotocol/client';
// The library agents connected with before the current version: a genuine old client.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { todayInOrgTz } from '@sabeel/shared';
import { adminDb, callFunction, functionsOrigin, idTokenFor, makeUser, shutdown, stays, waitFor } from './emulatorClient';

const ME = 'mcp_me';
const OTHER = 'mcp_other';
const base = () => `${functionsOrigin()}/mcp`;
const REDIRECT = 'http://127.0.0.1:33418/callback';

async function form(path: string, body: Record<string, string>) {
  const r = await fetch(`${base()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body).toString(),
  });
  return { status: r.status, body: (await r.json()) as Record<string, string> };
}

async function json(path: string, body: unknown) {
  const r = await fetch(`${base()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: r.status, body: (await r.json()) as Record<string, string> };
}

/** Register, sign in as `uid`, exchange the code: the access and refresh tokens. */
async function signIn(uid: string) {
  const reg = await json('/oauth/register', { redirect_uris: [REDIRECT], client_name: 'Test agent' });
  expect(reg.status).toBe(201);
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const page = await fetch(
    `${base()}/oauth/authorize?${new URLSearchParams({
      client_id: reg.body.client_id,
      redirect_uri: REDIRECT,
      response_type: 'code',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state: 's1',
    })}`,
  );
  expect(page.status).toBe(200);
  const html = await page.text();
  expect(html).toContain('Sign in with Google');
  expect(html).toContain('Copy for my agent');
  // The page's own script must at least parse: a syntax slip there breaks
  // every sign-in, and nothing else here runs it.
  // Our own page, so plain string search, not an HTML parser by regex: the
  // one inline script sits between the last '<script>' and its '</script>'.
  const open = html.lastIndexOf('<script>');
  const close = html.indexOf('</script>', open);
  expect(open).toBeGreaterThan(-1);
  expect(close).toBeGreaterThan(open);
  expect(() => new Function(html.slice(open + '<script>'.length, close))).not.toThrow();
  const approved = await json('/oauth/approve', {
    client_id: reg.body.client_id,
    redirect_uri: REDIRECT,
    code_challenge: challenge,
    state: 's1',
    idToken: await idTokenFor(uid),
  });
  expect(approved.status).toBe(200);
  // A callback on the agent's own machine: the page offers the line to copy.
  expect(approved.body.goes).toBe('computer');
  const back = new URL(approved.body.redirect);
  expect(back.searchParams.get('state')).toBe('s1');
  const code = back.searchParams.get('code')!;
  const wrong = await form('/oauth/token', {
    grant_type: 'authorization_code', code, code_verifier: 'not-it', client_id: reg.body.client_id, redirect_uri: REDIRECT,
  });
  expect(wrong.status).toBe(400);
  // That attempt spent the code: a code is good once.
  const again = await json('/oauth/approve', {
    client_id: reg.body.client_id, redirect_uri: REDIRECT, code_challenge: challenge, state: 's1', idToken: await idTokenFor(uid),
  });
  const code2 = new URL(again.body.redirect).searchParams.get('code')!;
  const tok = await form('/oauth/token', {
    grant_type: 'authorization_code', code: code2, code_verifier: verifier, client_id: reg.body.client_id, redirect_uri: REDIRECT,
  });
  expect(tok.status).toBe(200);
  expect(reg.body.client_id.startsWith('c1.')).toBe(true);
  return { access_token: tok.body.access_token, refresh_token: tok.body.refresh_token, clientId: reg.body.client_id };
}

async function connect(accessToken: string) {
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(base()), { requestInit: { headers: { Authorization: `Bearer ${accessToken}` } } }),
  );
  return client;
}

/** A tool's JSON answer; a refusal or error text fails with that text, not a JSON parse error. */
const parsed = (r: unknown) => {
  const t = (r as { content: { text: string }[] }).content[0].text;
  try {
    return JSON.parse(t);
  } catch {
    throw new Error(`Not JSON: ${t}`);
  }
};

beforeAll(async () => {
  await makeUser({ uid: ME, email: 'mcpme@oursabeel.com', role: 'member', status: 'active', displayName: 'Mona' });
  await makeUser({ uid: OTHER, email: 'mcpother@oursabeel.com', role: 'member', status: 'active', displayName: 'Otto' });
  const board = (id: string, name: string, members: string[]) =>
    adminDb().doc(`boards/${id}`).set({
      name, description: '', archived: false,
      columns: [{ id: 'todo', name: 'To Do' }, { id: 'done', name: 'Done' }], columnIds: ['todo', 'done'],
      memberUids: members, boardOwnerUids: [members[0]],
      memberProfiles: Object.fromEntries(members.map((u) => [u, { displayName: u === ME ? 'Mona' : 'Otto', email: u === ME ? 'mcpme@oursabeel.com' : 'mcpother@oursabeel.com' }])),
      createdAt: 1, createdBy: members[0], updatedAt: 1, updatedBy: members[0],
    });
  await board('mcp_b1', 'Agent Board', [ME, OTHER]);
  await board('mcp_b2', 'Not Mine', [OTHER]);
});

afterAll(async () => {
  await shutdown();
});

describe('stores nothing it does not need', () => {
  it('a registration writes nothing; codes and tokens carry the date their TTL deletes them', async () => {
    const before = (await adminDb().collection('mcpClients').get()).size;
    await signIn(ME);
    expect((await adminDb().collection('mcpClients').get()).size).toBe(before);
    expect(before).toBe(0);
    const tokens = (await adminDb().collection('mcpTokens').get()).docs.map((d) => d.data());
    expect(tokens.length).toBeGreaterThan(0);
    expect(tokens.every((t) => t.expireAt instanceof Timestamp && t.expireAt.toMillis() === t.expiresAt)).toBe(true);
  });
});

const seedCard = (id: string, over: Record<string, unknown>) =>
  adminDb().doc(`cards/${id}`).set({
    boardId: 'mcp_b1', title: id, description: '', columnId: 'todo', rank: 'V', assigneeUids: [], subscriberUids: [],
    priority: 'none', labelIds: [], archived: false, commentCount: 0, attachmentCount: 0,
    createdAt: Date.parse('2026-11-02T18:00:00Z'), createdBy: OTHER, updatedAt: Date.parse('2026-11-02T18:00:00Z'), updatedBy: OTHER,
    ...over,
  });

describe('composable queries: every question in at most two calls', () => {
  it('answers each recipe the server teaches, as the person, under the rules', async () => {
    await adminDb().doc('labels/mcp_venue').set({ name: 'Venue', color: 'sage', createdAt: 1 });
    await seedCard('mcp_late', { title: 'Pay the hall deposit', assigneeUids: [ME], priority: 'high', dueDate: '2020-01-01' });
    await seedCard('mcp_theirs', { title: 'Book the speakers', assigneeUids: [OTHER], labelIds: ['mcp_venue'], priority: 'low', dueDate: '2099-06-01' });
    await seedCard('mcp_sub', { title: 'Confirm the speakers', parentId: 'mcp_theirs', assigneeUids: [OTHER] });
    await seedCard('mcp_free', { title: 'Find a caterer', columnId: 'done' });
    await seedCard('mcp_gone', { title: 'Old speakers quote', archived: true });
    await adminDb().collection(`users/${ME}/notifications`).add({
      type: 'mention', boardId: 'mcp_b1', cardId: 'mcp_theirs', actorUid: OTHER, text: 'Otto mentioned you on “Book the speakers”', read: false, at: Date.now(),
    });
    await adminDb().collection(`users/${ME}/notifications`).add({
      type: 'comment', boardId: 'mcp_b1', cardId: 'mcp_theirs', actorUid: OTHER, text: 'Old news', read: true, at: Date.now() - 1000,
    });

    const client = await connect((await signIn(ME)).access_token);
    const listedTools = (await client.listTools()).tools;
    const names = listedTools.map((t) => t.name).sort();
    expect(names).toEqual([
      'add_card', 'clone_board', 'comment', 'copy_cards', 'create_board', 'get_attachment_url',
      'list_addable_people', 'move_cards', 'prepare_attachments', 'query_activity', 'query_alerts',
      'query_boards', 'query_cards', 'set_board_archived', 'set_cards_archived', 'update_board', 'update_card',
      'write_board_notes',
    ]);
    expect(client.getInstructions()).toContain('Mona (@mcpme)');
    const cloneDescription = listedTools.find((t) => t.name === 'clone_board')?.description;
    expect(cloneDescription).toContain('only initial board member and owner');
    expect(cloneDescription).toContain('Institute admins can see every board');
    expect(cloneDescription).toContain('detail fields with blank values');
    expect(cloneDescription).toContain('the board colour');
    const call = async (name: string, args: Record<string, unknown>) => parsed(await client.callTool({ name, arguments: args }));
    const titles = async (args: Record<string, unknown>) => (await call('query_cards', args)).cards.map((c: { title: string }) => c.title);

    // Waiting on me: my cards, then my unread alerts.
    const mine = await call('query_cards', { person: 'me', finished: 'exclude', sort: 'due' });
    expect(mine.cards.map((c: { title: string }) => c.title)).toEqual(['Pay the hall deposit']);
    expect(mine.cards[0]).toMatchObject({ due_state: 'overdue', board: 'Agent Board', column: 'To Do', url: 'https://sabeel-institute-kanban.web.app/c/mcp_late' });
    const alerts = await call('query_alerts', {});
    const texts = alerts.alerts.map((a: { text: string }) => a.text);
    expect(texts).toContain('Otto mentioned you on “Book the speakers”');
    expect(texts).not.toContain('Old news');

    // Filters, by name, in one call each.
    expect(await titles({ board: 'agent', labels: 'venue' })).toEqual(['Book the speakers']);
    expect(await titles({ priorities: ['urgent', 'high'] })).toEqual(['Pay the hall deposit']);
    expect(await titles({ person: 'mcpother', sort: 'created' })).toEqual(expect.arrayContaining(['Book the speakers', 'Confirm the speakers']));
    expect(await titles({ person: 'none' })).toEqual(['Find a caterer']);
    expect(await titles({ text: 'speakers', archived: true })).toEqual(['Old speakers quote']);
    expect(await titles({ parent: 'mcp_theirs' })).toEqual(['Confirm the speakers']);
    expect(await titles({ due_to: '2020-12-31' })).toEqual(['Pay the hall deposit']);
    expect(await titles({ column: 'Done' })).toEqual(['Find a caterer']);
    expect((await client.callTool({ name: 'query_cards', arguments: { person: 'nobody.here' } })).isError).toBe(true);
    expect((await client.callTool({ name: 'query_cards', arguments: { due_from: 'next week' } })).isError).toBe(true);

    // Counts instead of rows: workload by person.
    const load = await call('query_cards', { group_by: ['person'] });
    expect(load.groups).toEqual(
      expect.arrayContaining([
        { person: 'Otto', count: 2, overdue: 0 },
        { person: 'Mona', count: 1, overdue: 1 },
        { person: 'unassigned', count: 1, overdue: 0 },
      ]),
    );

    // Depth on particular cards: subtasks and description, live and archived alike.
    const deep = await call('query_cards', { ids: ['mcp_theirs', 'mcp_gone'], include: { subtasks: true, description: true } });
    const theirs = deep.cards.find((c: { id: string }) => c.id === 'mcp_theirs');
    expect(theirs.subtasks.map((c: { title: string }) => c.title)).toEqual(['Confirm the speakers']);
    expect(deep.cards.find((c: { id: string }) => c.id === 'mcp_gone')).toMatchObject({ archived: true, description: '' });

    // Paging: a cursor walks the rest.
    const first = await call('query_cards', { limit: 2, sort: 'created' });
    expect(first.cards).toHaveLength(2);
    expect(first.next_cursor).toBeTruthy();
    const rest = await call('query_cards', { limit: 2, sort: 'created', cursor: first.next_cursor });
    expect(rest.cards.map((c: { id: string }) => c.id)).not.toContain(first.cards[0].id);

    // Status of everything: boards with counts and details.
    const boards = await call('query_boards', { include: { counts: true, members: true, columns: true } });
    expect(boards.map((b: { name: string }) => b.name)).toEqual(['Agent Board']);
    expect(boards[0]).toMatchObject({ member: true, owner: true, url: 'https://sabeel-institute-kanban.web.app/b/mcp_b1' });
    expect(boards[0].counts).toMatchObject({ open: 4, overdue: 1, unassigned: 1, by_column: { 'To Do': 3, Done: 1 } });
    expect(boards[0].members).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Otto', handle: 'mcpother' })]));

    // A board they are not on: not listed, and refused by name.
    expect((await client.callTool({ name: 'query_cards', arguments: { board: 'Not Mine' } })).isError).toBe(true);
    await client.close();
  });

  it('what happened: history, comments and the board, newest first, by type and person', async () => {
    const client = await connect((await signIn(ME)).access_token);
    const call = async (name: string, args: Record<string, unknown>) => parsed(await client.callTool({ name, arguments: args }));
    // A column is always named: the agent asks, it does not guess.
    expect((await client.callTool({ name: 'add_card', arguments: { board: 'Agent Board', title: 'No column' } })).isError).toBe(true);
    const added = await call('add_card', { board: 'Agent Board', title: 'Order the chairs', column: 'To Do' });
    expect((await adminDb().doc(`cards/${added.added}`).get()).data()).toMatchObject({ boardId: 'mcp_b1', columnId: 'todo', createdBy: ME, subscriberUids: [ME] });
    await call('comment', { card_id: added.added, text: 'Done by Friday, @mcpother' });
    const stored = (await adminDb().collection(`cards/${added.added}/comments`).get()).docs[0].data();
    expect(stored.mentionUids).toEqual([OTHER]);
    expect(stored.via).toBe('agent');

    const lines = await waitFor('the card created and the comment, in the activity', async () => {
      const a = await call('query_activity', { board: 'Agent Board', person: 'me' });
      const mine = a.lines.filter((l: { card?: { id: string } }) => l.card?.id === added.added);
      return mine.some((l: { what: string }) => l.what === 'created') && mine.some((l: { what: string }) => l.what === 'comment') ? mine : undefined;
    });
    const comment = lines.find((l: { what: string }) => l.what === 'comment');
    expect(comment).toMatchObject({ by: 'Mona', text: 'Done by Friday, @mcpother', card: { title: 'Order the chairs' } });
    const onlyComments = await call('query_activity', { card: added.added, types: ['comment'] });
    expect(onlyComments.lines.map((l: { what: string }) => l.what)).toEqual(['comment']);
    // The same card read in depth carries its latest comment.
    const deep = await call('query_cards', { ids: [added.added], include: { comments: 1, history: 5 } });
    expect(deep.cards[0].comments).toEqual([expect.objectContaining({ by: 'Mona', text: 'Done by Friday, @mcpother' })]);
    expect(deep.cards[0].history.map((h: { what: string }) => h.what)).toContain('created');
    const cardRef = adminDb().doc(`cards/${added.added}`);
    const card = (await cardRef.get()).data();
    expect(card?.agentAt).toBe(card?.updatedAt);
    const history = cardRef.collection('activity');
    expect((await history.where('type', '==', 'created').get()).docs[0].data()).toMatchObject({
      via: 'agent', actorUid: ME,
    });

    // An ordinary app edit can share a timestamp with the last agent write.
    await cardRef.update({ title: 'Title changed in the app' });
    const humanEdit = await waitFor('the ordinary title edit', async () =>
      (await history.where('to', '==', 'Title changed in the app').get()).docs[0]?.data(),
    );
    expect(humanEdit.via).toBeUndefined();
    await client.close();
  });
});

describe('the MCP server', () => {
  it('an unsigned call is told where to sign in, and the metadata says how', async () => {
    const r = await fetch(base(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    expect(r.status).toBe(401);
    expect(r.headers.get('www-authenticate')).toMatch(/resource_metadata=".*\/\.well-known\/oauth-protected-resource"/);
    const meta = (await (await fetch(`${base()}/.well-known/oauth-authorization-server`)).json()) as Record<string, unknown>;
    expect(meta.code_challenge_methods_supported).toEqual(['S256']);
    expect(String(meta.registration_endpoint)).toMatch(/\/oauth\/register$/);
  });

  it('refuses a redirect that is neither https nor this machine', async () => {
    expect((await json('/oauth/register', { redirect_uris: ['http://evil.example/cb'] })).status).toBe(400);
  });

  it('two calls refreshing at once, or a lost answer, do not mean signing in again; an old token does', async () => {
    const tokens = await signIn(ME);
    const refresh = () => form('/oauth/token', { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: tokens.clientId });
    const [a, b] = await Promise.all([refresh(), refresh()]);
    expect([a.status, b.status]).toEqual([200, 200]);
    for (const { body } of [a, b]) {
      const client = await connect(body.access_token);
      expect(parsed(await client.callTool({ name: 'query_boards', arguments: {} }))).toHaveLength(1);
      await client.close();
    }
    const used = adminDb().doc(`mcpTokens/${createHash('sha256').update(tokens.refresh_token).digest('hex')}`);
    expect((await used.get()).data()!.expiresAt - Date.now()).toBeLessThanOrEqual(120_000);
    await used.update({ expiresAt: Date.now() - 1 });
    expect((await refresh()).status).toBe(400);
  });

  it('an agent connected before the sign-in was shared with the LMS stays connected', async () => {
    // As mcp.ts wrote it up to v0.31.1: the documents and the client id that
    // people's agents hold. Never edit these to match new code.
    const clientId = `c1.${Buffer.from(JSON.stringify({ r: [REDIRECT], n: 'Claude Code (sabeel-kanban)' })).toString('base64url')}`;
    const issued = async (kind: 'access' | 'refresh', ms: number) => {
      const token = randomBytes(32).toString('base64url');
      await adminDb().doc(`mcpTokens/${createHash('sha256').update(token).digest('hex')}`).set({
        uid: ME, clientId, kind, expiresAt: Date.now() + ms, expireAt: Timestamp.fromMillis(Date.now() + ms),
      });
      return token;
    };
    const boards = async (accessToken: string) => {
      const client = await connect(accessToken);
      const names = parsed(await client.callTool({ name: 'query_boards', arguments: {} })).map((x: { name: string }) => x.name);
      await client.close();
      return names;
    };
    expect(await boards(await issued('access', 3600_000))).toEqual(['Agent Board']);
    const renewed = await form('/oauth/token', { grant_type: 'refresh_token', refresh_token: await issued('refresh', 60 * 24 * 3600_000), client_id: clientId });
    expect(renewed.status).toBe(200);
    expect(await boards(renewed.body.access_token)).toEqual(['Agent Board']);
  });

  it('holds no connection open for messages it never sends', async () => {
    const { access_token } = await signIn(ME);
    const r = await fetch(base(), { headers: { Authorization: `Bearer ${access_token}`, Accept: 'text/event-stream' }, signal: AbortSignal.timeout(10_000) });
    expect(r.status).toBe(405);
  });

  it('the page names a website by its address, not by what it calls itself', async () => {
    const reg = await json('/oauth/register', { redirect_uris: ['https://agent.example/cb'], client_name: 'Claude' });
    const page = await (await fetch(`${base()}/oauth/authorize?${new URLSearchParams({
      client_id: reg.body.client_id, redirect_uri: 'https://agent.example/cb', response_type: 'code', code_challenge: 'x', code_challenge_method: 'S256',
    })}`)).text();
    expect(page).toContain('The website agent.example');
    expect(page).not.toContain('Claude');
  });

  it("an admin's agent sees every board, as the app shows an admin", async () => {
    await makeUser({ uid: 'mcp_admin', email: 'mcpadmin@oursabeel.com', role: 'admin', status: 'active', displayName: 'Ada' });
    const client = await connect((await signIn('mcp_admin')).access_token);
    const names = parsed(await client.callTool({ name: 'query_boards', arguments: {} })).map((b: { name: string }) => b.name);
    expect(names).toEqual(expect.arrayContaining(['Agent Board', 'Not Mine']));
    await client.close();
  });

  it('an account that is not active is not let in', async () => {
    await makeUser({ uid: 'mcp_pending', email: 'mcppending@oursabeel.com', role: 'member', status: 'pending' });
    const reg = await json('/oauth/register', { redirect_uris: [REDIRECT] });
    const r = await json('/oauth/approve', {
      client_id: reg.body.client_id, redirect_uri: REDIRECT, code_challenge: 'x', state: '', idToken: await idTokenFor('mcp_pending'),
    });
    expect(r.status).toBe(403);
  });

  it('requires ordinary members to own a board and rechecks existing access when they lose ownership', async () => {
    const uid = 'mcp_eligibility';
    await makeUser({ uid, email: 'mcpeligibility@oursabeel.com', role: 'member', status: 'active' });
    const first = adminDb().doc('boards/mcp_b1');
    const second = adminDb().doc('boards/mcp_b2');
    const reg = await json('/oauth/register', { redirect_uris: [REDIRECT] });
    const approve = async () => json('/oauth/approve', {
      client_id: reg.body.client_id, redirect_uri: REDIRECT, code_challenge: 'x', state: '', idToken: await idTokenFor(uid),
    });

    // Plain membership and a stale ownership entry on another board grant nothing.
    await first.update({ memberUids: FieldValue.arrayUnion(uid) });
    await second.update({ boardOwnerUids: FieldValue.arrayUnion(uid) });
    expect(await approve()).toMatchObject({ status: 403, body: { error: 'access_denied' } });

    await second.update({ memberUids: FieldValue.arrayUnion(uid) });
    const tokens = await signIn(uid);
    const client = await connect(tokens.access_token);
    const boards = parsed(await client.callTool({ name: 'query_boards', arguments: {} }));
    // Owning a board admits the account to MCP. Its app access applies on both boards.
    expect(boards.map((board: { name: string; owner: boolean }) => [board.name, board.owner]).sort()).toEqual([
      ['Agent Board', false], ['Not Mine', true],
    ]);
    const file = parsed(await client.callTool({ name: 'add_card', arguments: {
      board: 'Agent Board', column: 'To Do', title: 'Eligibility test', subscribe: false,
      attachments: [{ name: 'test.txt', content_type: 'text/plain', size_bytes: 4 }],
    } })).attachments[0];

    await second.update({ boardOwnerUids: FieldValue.arrayRemove(uid) });
    const denied = await fetch(base(), {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'query_boards', arguments: {} } }),
    });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({ error: 'access_denied' });
    expect(await form('/oauth/token', {
      grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: tokens.clientId,
    })).toMatchObject({ status: 400, body: { error: 'invalid_grant' } });
    const upload = await fetch(file.upload_url, { method: file.method, headers: file.headers, body: 'test' });
    expect(upload.status).toBe(403);
    await client.close();
    await Promise.all([
      first.update({ memberUids: FieldValue.arrayRemove(uid) }),
      second.update({ memberUids: FieldValue.arrayRemove(uid) }),
    ]);
  });
});

describe('Kanban write tools', () => {
  it('sets a board colour, which a clone keeps, and takes it off, recording no history', async () => {
    const organizer = 'mcp_colourer';
    await makeUser({ uid: organizer, email: 'mcpcolourer@oursabeel.com', role: 'organizer', status: 'active', displayName: 'Colourer' });
    const client = await connect((await signIn(organizer)).access_token);
    const call = async (name: string, args: Record<string, unknown>) => parsed(await client.callTool({ name, arguments: args }));
    const made = await call('create_board', { name: 'MCP Colours' });
    const ref = adminDb().doc(`boards/${made.id}`);
    expect((await call('query_boards', { board: made.id }))[0].color).toBeNull();
    expect((await call('update_board', { board: made.id, color: 'green' })).changed).toEqual(['color']);
    expect((await ref.get()).get('color')).toBe('green');
    expect((await call('query_boards', { board: made.id }))[0].color).toBe('green');
    expect((await client.callTool({ name: 'update_board', arguments: { board: made.id, color: 'teal' } })).isError).toBe(true);
    expect((await call('update_board', { board: made.id, color: 'green' })).changed).toEqual([]);
    const copy = await call('clone_board', { board: made.id, name: 'MCP Colours copy' });
    expect((await adminDb().doc(`boards/${copy.id}`).get()).get('color')).toBe('green');
    expect((await call('update_board', { board: made.id, color: null })).changed).toEqual(['color']);
    expect((await ref.get()).get('color')).toBeUndefined();
    expect((await call('update_board', { board: made.id, color: null })).changed).toEqual([]);
    // The board's history: its creation and a later rename only. A colour is
    // not a change it records. The rename's line proves the trigger runs; the
    // emulator runs triggers in parallel, so the colour writes' are held a
    // while rather than assumed done.
    await call('update_board', { board: made.id, name: 'MCP Colours renamed' });
    const history = adminDb().doc(`boards/${made.id}`).collection('activity');
    await waitFor('the rename after the colour changes', async () =>
      (await history.where('type', '==', 'renamed').get()).docs[0]?.data(),
    );
    const types = async () => (await history.get()).docs.map((d) => d.get('type')).sort().join();
    await stays('the history holds the creation and the rename only', async () => (await types()) === 'created,renamed', 3000);
  });

  it('combines board and card edits, uses the app defaults, and transfers file bytes separately', async () => {
    const organizer = 'mcp_writer';
    await makeUser({ uid: organizer, email: 'mcpwriter@oursabeel.com', role: 'organizer', status: 'active', displayName: 'Writer' });
    const client = await connect((await signIn(organizer)).access_token);
    const call = async (name: string, args: Record<string, unknown>) => parsed(await client.callTool({ name, arguments: args }));
    const source = await call('create_board', { name: 'MCP Course' });
    const boardRef = adminDb().doc(`boards/${source.id}`);
    const boardHistory = boardRef.collection('activity');
    const created = await waitFor('the agent board creation', async () =>
      (await boardHistory.where('type', '==', 'created').get()).docs[0]?.data(),
    );
    expect(created).toMatchObject({ actorUid: organizer, via: 'agent' });
    const changed = await call('update_board', {
      board: source.id, template: true, columns: { add: ['Review'], order: ['To Do', 'In Progress', 'Review', 'Done'] },
      lanes: { enabled: true, add: ['Teaching', 'Logistics'], order: ['Logistics', 'Teaching'], finished_column: 'Done' },
      detail_fields: { add: [{ type: 'start' }, { name: 'Classroom', type: 'text' }, { name: 'Instructor', type: 'text' }] },
      details: { 'Start date': '2026-12-01', Classroom: 'A', Instructor: 'Writer' },
      members: { add: ['Otto', 'Mona'], make_owner: ['Otto'] },
      labels: { add: [{ name: 'Course work' }] },
    });
    expect(changed.id).toBe(source.id);
    expect((await boardRef.get()).data()).toMatchObject({ memberUids: [organizer, OTHER, ME], boardOwnerUids: [organizer, OTHER], template: true, lanesOn: true });
    for (const type of ['columnAdded', 'laneAdded', 'detailChanged', 'memberAdded', 'ownerAdded']) {
      const saved = await waitFor(`the agent board change: ${type}`, async () =>
        (await boardHistory.where('type', '==', type).get()).docs[0]?.data(),
      );
      expect(saved).toMatchObject({ actorUid: organizer, via: 'agent' });
    }
    // A later app save retains the marker on the board.
    await boardRef.update({ name: 'Renamed by a person', updatedAt: Date.now(), updatedBy: organizer });
    const humanChange = await waitFor('the ordinary board rename', async () =>
      (await boardHistory.where('type', '==', 'renamed').get()).docs[0]?.data(),
    );
    expect(humanChange.via).toBeUndefined();
    await call('update_board', { board: source.id, name: 'MCP Course' });
    await call('update_board', { board: source.id, details: { Classroom: null, 'Start date': '2026-12-03' } });
    const [board] = await call('query_boards', { board: source.id, include: { details: true, lanes: true, columns: true, labels: true } });
    expect(board).toMatchObject({
      columns: ['To Do', 'In Progress', 'Review', 'Done'], lanes: ['Logistics', 'Teaching'], finished_column: 'Done',
      details: { 'Start date': '2026-12-03', Classroom: null, Instructor: 'Writer' },
      labels: expect.arrayContaining([expect.objectContaining({ name: 'Course work', scope: 'board' })]),
    });
    const invalid = await client.callTool({ name: 'update_board', arguments: { board: source.id, name: 'Should not land', details: { Missing: 'A' } } });
    expect(invalid.isError).toBe(true);
    expect((await boardRef.get()).data()?.name).toBe('MCP Course');
    expect((await client.callTool({ name: 'update_board', arguments: { board: source.id, members: { remove: ['Otto'] } } })).isError).toBe(true);
    const beforeNoop = (await boardRef.get()).get('updatedAt');
    expect((await call('update_board', { board: source.id, template: true, members: { add: ['Otto'] },
      details: { Classroom: null, 'Start date': '2026-12-03' } })).changed).toEqual([]);
    expect((await boardRef.get()).get('updatedAt')).toBe(beforeNoop);
    expect((await client.callTool({ name: 'clone_board', arguments: { board: source.id, name: 'Collision', clone_id: source.id } })).isError).toBe(true);

    const bytes = 'Course handout contents';
    const card = await call('add_card', {
      board: source.id, column: 'To Do', lane: 'Teaching', title: 'Course handout',
      description: 'Draft **handout**', labels: ['Course work'], assignees: ['Otto'],
      due_date: '2026-12-02', priority: 'high', subscribe: false,
      attachments: [{ name: 'handout.txt', content_type: 'text/plain', size_bytes: Buffer.byteLength(bytes) }],
    });
    expect(card).toMatchObject({ column: 'To Do', lane: 'Teaching' });
    const cardRef = adminDb().doc(`cards/${card.id}`);
    expect((await cardRef.get()).data()).toMatchObject({ description: 'Draft **handout**', dueDate: '2026-12-02',
      assigneeUids: [OTHER], priority: 'high', subscriberUids: [], labelIds: [board.labels.find((label: { name: string }) => label.name === 'Course work').id] });
    const [upload] = card.attachments;
    const unauthorized = await fetch(upload.upload_url, { method: 'PUT', body: bytes });
    expect(unauthorized.status, await unauthorized.text()).toBe(401);
    const early = await callFunction('finalizeAttachment', { cardId: card.id, attachmentId: upload.id }, await idTokenFor(organizer));
    expect(early.body.error?.message).toMatch(/Complete this upload with its Kanban MCP upload URL/);
    const wrongSize = await fetch(upload.upload_url, { method: upload.method, headers: upload.headers, body: 'short' });
    expect(wrongSize.status).toBe(400);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const uploaded = await fetch(upload.upload_url, { method: upload.method, headers: upload.headers, body: bytes });
      expect(await uploaded.json()).toMatchObject({ id: upload.id, status: 'ready' });
      expect(uploaded.status).toBe(200);
    }
    const different = await fetch(upload.upload_url, { method: upload.method, headers: upload.headers, body: bytes.replace('Course', 'Lesson') });
    expect(different.status).toBe(409);
    const attachment = await call('get_attachment_url', { card_id: card.id, attachment_id: upload.id });
    expect(await (await fetch(attachment.url)).text()).toBe(bytes);
    const fileHistory = await cardRef.collection('activity').where('type', '==', 'attached').get();
    expect(fileHistory.docs.map((entry) => entry.data())).toEqual([
      expect.objectContaining({ via: 'agent', actorUid: organizer }),
    ]);
    const updated = await call('update_card', { card_id: card.id, due_date: null, labels: { remove: ['Course work'] }, assignees: ['me'] });
    expect(updated.changed).toEqual(expect.arrayContaining(['due_date', 'labels', 'assignees']));
    expect((await cardRef.get()).data()).toMatchObject({ labelIds: [], assigneeUids: [organizer], attachmentCount: 1 });
    const beforeCardNoop = (await cardRef.get()).data();
    expect(beforeCardNoop?.dueDate).toBeUndefined();
    expect((await call('update_card', { card_id: card.id, due_date: null, labels: { remove: ['Course work'] }, assignees: ['me'] })).changed).toEqual([]);
    expect((await cardRef.get()).get('updatedAt')).toBe(beforeCardNoop?.updatedAt);

    const comment = await call('comment', { card_id: card.id, text: 'First draft' });
    await call('comment', { card_id: card.id, comment_id: comment.commented, text: 'Updated draft' });
    const queried = await call('query_cards', { ids: [card.id], include: { attachments: true, comments: 1 } });
    expect(queried.cards[0]).toMatchObject({ comments: [{ id: comment.commented, text: 'Updated draft' }], attachments: [{ id: upload.id }] });

    // A comment that is only a file, then a second file added by an edit that
    // leaves its (absent) words alone.
    const flyer = await call('add_card', { board: source.id, column: 'To Do', lane: null, title: 'Flyer' });
    const send = async (file: { upload_url: string; method: string; headers: Record<string, string> }) =>
      (await fetch(file.upload_url, { method: file.method, headers: file.headers, body: bytes })).status;
    const size_bytes = Buffer.byteLength(bytes);
    const shown = await call('comment', { card_id: flyer.id, attachments: [{ name: 'front.txt', size_bytes }] });
    expect(await send(shown.attachments[0])).toBe(200);
    const more = await call('comment', { card_id: flyer.id, comment_id: shown.commented, attachments: [{ name: 'back.txt', size_bytes }] });
    expect(await send(more.attachments[0])).toBe(200);
    const [flyerCard] = (await call('query_cards', { ids: [flyer.id], include: { attachments: true, comments: 5 } })).cards;
    expect(flyerCard.comments).toEqual([expect.objectContaining({ id: shown.commented, text: '' })]);
    expect(flyerCard.attachments.map((a: { name: string; comment_id?: string }) => [a.name, a.comment_id]).sort()).toEqual([
      ['back.txt', shown.commented], ['front.txt', shown.commented],
    ]);
    // Words given on an edit change them; a file on the card names no comment.
    await call('comment', { card_id: flyer.id, comment_id: shown.commented, text: 'Both sides' });
    expect((await adminDb().doc(`cards/${flyer.id}/comments/${shown.commented}`).get()).get('body')).toBe('Both sides');
    expect(queried.cards[0].attachments[0].comment_id).toBeUndefined();
    expect((await client.callTool({ name: 'comment', arguments: { card_id: flyer.id } })).isError).toBe(true);

    const quiet = await call('clone_board', { board: source.id, name: 'Quiet clone' });
    const [clonedBoard] = await call('query_boards', { board: quiet.id, include: { members: true, details: true } });
    expect(clonedBoard.members).toEqual([{ id: organizer, name: 'Writer', handle: 'mcpwriter', owner: true }]);
    expect(clonedBoard.details).toEqual({ 'Start date': null, Classroom: null, Instructor: null });
    const followed = await call('clone_board', { board: source.id, name: 'Followed clone', subscribe: true });
    expect((await call('clone_board', { board: source.id, name: 'Repeated clone', clone_id: quiet.id })).id).toBe(quiet.id);
    expect((await client.callTool({ name: 'clone_board', arguments: { board: followed.id, name: 'Wrong source', clone_id: quiet.id } })).isError).toBe(true);
    for (const [id, subscribers] of [[quiet.id, []], [followed.id, [organizer]]] as const) {
      const cloneHistory = await adminDb().doc(`boards/${id}/activity/cloned`).get();
      expect(cloneHistory.data()).toMatchObject({ actorUid: organizer, via: 'agent' });
      const clone = await adminDb().collection('cards').where('boardId', '==', id).get();
      expect(clone.docs[0].data()).toMatchObject({ subscriberUids: subscribers, attachmentCount: 0 });
      const cardHistory = await clone.docs[0].ref.collection('activity').get();
      expect(cardHistory.docs.map((entry) => entry.data())).toEqual([
        expect.objectContaining({ type: 'created', actorUid: organizer, via: 'agent' }),
      ]);
    }

    const copied = await call('copy_cards', { card_ids: [card.id], board: quiet.id, column: 'To Do' });
    expect((await adminDb().doc(`cards/${copied.cards[0].id}`).get()).data()).toMatchObject({ subscriberUids: [organizer], attachmentCount: 0 });
    await call('update_card', { card_id: card.id, assignees: ['Otto'], labels: { add: ['Course work'] } });
    const move = { card_ids: [card.id], board: quiet.id, column: 'Review' };
    expect(await call('move_cards', { ...move, preview: true })).toMatchObject({
      preview: true, cards: [{ dropped_labels: ['Course work'], unassigned: [OTHER] }],
    });
    expect((await cardRef.get()).data()?.boardId).toBe(source.id);
    const other = await connect((await signIn(ME)).access_token);
    const pending = parsed(await other.callTool({ name: 'prepare_attachments', arguments: {
      card_id: card.id, attachments: [{ name: 'pending.txt', size_bytes: Buffer.byteLength(bytes) }],
    } })).attachments[0];
    await call('move_cards', move);
    const lostAccess = await fetch(pending.upload_url, { method: pending.method, headers: pending.headers, body: bytes });
    expect(lostAccess.status).toBe(403);
    expect((await cardRef.collection('attachments').doc(pending.id).get()).get('status')).toBe('uploading');
    expect((await cardRef.get()).data()).toMatchObject({ boardId: quiet.id, attachmentCount: 1 });
    await call('update_card', { card_ids: [card.id, copied.cards[0].id], assignees: ['me'] });
    expect((await cardRef.get()).data()?.assigneeUids).toEqual([organizer]);
    expect((await adminDb().doc(`cards/${copied.cards[0].id}`).get()).data()?.assigneeUids).toEqual([organizer]);
    await call('set_cards_archived', { card_ids: [card.id], archived: true });
    expect((await cardRef.get()).data()?.archived).toBe(true);
    await call('set_cards_archived', { card_ids: [card.id], archived: false });
    expect((await cardRef.get()).data()?.archived).toBe(false);

    const subtask = await call('add_card', { board: quiet.id, column: 'To Do', lane: null, title: 'Proofread it', parent_id: card.id });
    const family = [card.id, subtask.id];
    // Two same-rank neighbors are valid after concurrent app writes.
    const tied = [copied.cards[0].id, subtask.id].sort();
    await Promise.all(tied.map((id) => adminDb().doc(`cards/${id}`).update({ rank: 'V' })));
    await call('move_cards', { card_ids: [card.id], column: 'To Do', before_card_id: tied[1] });
    expect((await cardRef.get()).get('rank') < 'V').toBe(true);
    for (const id of tied) expect((await adminDb().doc(`cards/${id}`).get()).get('rank')).toBe('V');
    await call('set_cards_archived', { card_ids: family, archived: true });
    expect((await client.callTool({ name: 'set_cards_archived', arguments: { card_ids: [subtask.id], archived: false } })).isError).toBe(true);
    await call('set_cards_archived', { card_ids: family, archived: false });
    expect((await adminDb().doc(`cards/${subtask.id}`).get()).data()).toMatchObject({ parentId: card.id, archived: false });

    await call('set_board_archived', { board: followed.id, archived: true });
    expect((await adminDb().doc(`boards/${followed.id}`).get()).data()?.archived).toBe(true);
    await call('set_board_archived', { board: followed.id, archived: false });
    expect((await adminDb().doc(`boards/${followed.id}`).get()).data()?.archived).toBe(false);

    expect((await other.callTool({ name: 'update_board', arguments: { board: source.id, name: 'Unauthorised rename' } })).isError).toBe(true);
    expect((await other.callTool({ name: 'get_attachment_url', arguments: { card_id: card.id, attachment_id: upload.id } })).isError).toBe(true);

    const race = await call('add_card', { board: source.id, column: 'To Do', lane: null, title: 'Race with membership removal' });
    const organizerToken = await idTokenFor(organizer);
    const [removed] = await Promise.all([
      callFunction('removeBoardMember', { boardId: source.id, uid: OTHER }, organizerToken),
      client.callTool({ name: 'update_card', arguments: { card_id: race.id, assignees: ['Otto'] } }),
    ]);
    expect(removed.body.result).toMatchObject({ ok: true });
    expect((await boardRef.get()).get('memberUids')).not.toContain(OTHER);
    expect((await adminDb().doc(`cards/${race.id}`).get()).get('assigneeUids')).not.toContain(OTHER);
    const [empty] = (await call('prepare_attachments', { card_id: race.id, attachments: [{ name: 'blank.txt', size_bytes: 0 }] })).attachments;
    const emptyUpload = await fetch(empty.upload_url, { method: empty.method, headers: empty.headers, body: '' });
    expect(await emptyUpload.json()).toMatchObject({ id: empty.id, status: 'ready', sizeBytes: 0 });

    await other.close();
    await client.close();
  });

  it('keeps the subtask hierarchy acyclic when links are edited concurrently', async () => {
    const client = await connect((await signIn(ME)).access_token);
    const create = async (title: string, parent_id?: string) => parsed(await client.callTool({
      name: 'add_card', arguments: { board: 'Agent Board', column: 'To Do', title, ...(parent_id ? { parent_id } : {}) },
    }));
    const left = await create('Left root');
    const right = await create('Right root');
    const leftChild = await create('Left child', left.id);
    const rightChild = await create('Right child', right.id);
    const outcomes = await Promise.all([
      client.callTool({ name: 'update_card', arguments: { card_id: left.id, parent_id: rightChild.id } }),
      client.callTool({ name: 'update_card', arguments: { card_id: right.id, parent_id: leftChild.id } }),
    ]);
    expect(outcomes.filter((result) => !result.isError)).toHaveLength(1);
    const records = await Promise.all([left, right].map((card) => adminDb().doc(`cards/${card.id}`).get()));
    expect(records.filter((record) => record.get('parentId'))).toHaveLength(1);
    await client.close();
  });
});

describe('board notes, and rich text in the app’s own form', () => {
  const errorText = (r: unknown) => (r as { content: { text: string }[] }).content[0].text;

  it('reads and writes a board’s notes by the version read, refusing a save over a newer one', async () => {
    const client = await connect((await signIn(ME)).access_token);
    const call = async (name: string, args: Record<string, unknown>) => parsed(await client.callTool({ name, arguments: args }));
    expect(client.getInstructions()).toContain('write_board_notes with the version read');

    const none = await call('query_boards', { board: 'Agent Board', include: { notes: true } });
    expect(none[0].notes).toEqual({ text: '', version: 0 });

    const wrote = await call('write_board_notes', {
      board: 'Agent Board',
      text: '## Forms\n* [Expenses](https://example.org/x)',
      version: 0,
    });
    expect(wrote.version).toBe(1);
    const stored = (await adminDb().doc('boards/mcp_b1/notes/current').get()).data()!;
    // Written as the person, under the rules, and in the form the app's editors write.
    expect(stored).toMatchObject({ text: '**Forms**\n\n- [Expenses](https://example.org/x)', version: 1, updatedBy: ME });
    expect(stored.agentAt).toBe(stored.updatedAt);
    const version = await waitFor('the agent’s version', async () =>
      (await adminDb().collection('boards/mcp_b1/notes/current/versions').get()).docs[0]?.data());
    expect(version).toMatchObject({ via: 'agent', byName: 'Mona', version: 1 });

    const stale = await client.callTool({ name: 'write_board_notes', arguments: { board: 'Agent Board', text: 'Stale', version: 0 } });
    expect(stale.isError).toBe(true);
    expect(errorText(stale)).toContain('These notes are at version 1, not 0');
    expect((await adminDb().doc('boards/mcp_b1/notes/current').get()).get('text')).toContain('Expenses');

    const read = await call('query_boards', { board: 'Agent Board', include: { notes: true } });
    expect(read[0].notes).toMatchObject({ version: 1, edited_by: 'Mona', text: stored.text });
    expect((await client.callTool({ name: 'write_board_notes', arguments: { board: 'Not Mine', text: 'x', version: 0 } })).isError).toBe(true);

    // A colleague's line the app leaves unescaped survives the agent's save
    // around it; the agent's own heading is converted; the same text again
    // writes nothing.
    await adminDb().doc('boards/mcp_b1/notes/current').set({
      text: '# of guests: 40', version: 2, updatedBy: OTHER, updatedAt: Date.now(),
    });
    await call('write_board_notes', { board: 'Agent Board', text: '# of guests: 40\n\n## Parking', version: 2 });
    expect((await adminDb().doc('boards/mcp_b1/notes/current').get()).get('text')).toBe('# of guests: 40\n\n**Parking**');
    const same = await call('write_board_notes', { board: 'Agent Board', text: '# of guests: 40\n\n**Parking**', version: 3 });
    expect(same).toMatchObject({ unchanged: true, version: 3 });
    expect((await adminDb().doc('boards/mcp_b1/notes/current').get()).get('version')).toBe(3);
    await client.close();
  });

  it('stores an agent’s description and comment as the app’s editors would', async () => {
    const client = await connect((await signIn(ME)).access_token);
    const call = async (name: string, args: Record<string, unknown>) => parsed(await client.callTool({ name, arguments: args }));
    const description = (await client.listTools()).tools.find((t) => t.name === 'add_card')?.inputSchema;
    expect(JSON.stringify(description)).toContain('no headings (a bold line serves)');

    const added = await call('add_card', {
      board: 'Agent Board', column: 'To Do', title: 'Plan the open day',
      description: '# Plan\n__Bold__ and _it_\n- [ ] book the hall',
    });
    expect((await adminDb().doc(`cards/${added.added}`).get()).get('description'))
      .toBe('**Plan**\n**Bold** and *it*\n\n- book the hall');
    await call('comment', { card_id: added.added, text: '## Note\nDone by __Friday__, @mcpother' });
    const comment = (await adminDb().collection(`cards/${added.added}/comments`).get()).docs[0].data();
    expect(comment.body).toBe('**Note**\nDone by **Friday**, @mcpother');
    expect(comment.mentionUids).toEqual([OTHER]);
    await client.close();
  });
});

const CURRENT = '2026-07-28';

/** What an agent puts on the wire, one message or a batch, and the answer as it came. */
async function send(accessToken: string, message: unknown, headers: Record<string, string> = {}) {
  const r = await fetch(base(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${accessToken}`, ...headers },
    body: JSON.stringify(message),
    signal: AbortSignal.timeout(20_000),
  });
  const said = await r.text();
  return { status: r.status, type: r.headers.get('content-type'), body: said.startsWith('{') ? (JSON.parse(said) as Record<string, unknown>) : said };
}
/** One request as `version` has it: none, for the agents that name none. */
const request = (accessToken: string, version: string | undefined, method: string, params: Record<string, unknown> = {}) => {
  const envelope = { 'io.modelcontextprotocol/protocolVersion': CURRENT, 'io.modelcontextprotocol/clientCapabilities': {} };
  return send(
    accessToken,
    { jsonrpc: '2.0', id: 1, method, params: version === CURRENT ? { ...params, _meta: envelope } : params },
    {
      ...(version && { 'MCP-Protocol-Version': version }),
      ...(version === CURRENT && { 'Mcp-Method': method, ...(params.name ? { 'Mcp-Name': params.name as string } : {}) }),
    },
  );
};

describe('agents on every version of the protocol', () => {
  /*
   * An agent settles on a version when it connects and may keep it for months,
   * so each one people have connected with is asked for here as it asks: plain
   * JSON back, and a call in the middle of a conversation answered by a server
   * that never saw it begin.
   */
  it.each(['2025-11-25', '2025-06-18', '2025-03-26', undefined])('one that connected on %s goes on as before, in the middle of a conversation too', async (version) => {
    const { access_token } = await signIn(ME);
    const json = { status: 200, type: 'application/json' };

    const midway = await request(access_token, version, 'tools/call', { name: 'query_boards', arguments: { board: 'Agent Board' } });
    expect(midway).toMatchObject({ ...json, body: { result: { content: [{ type: 'text', text: expect.stringContaining('Agent Board') }] } } });

    const protocolVersion = version ?? '2025-03-26';
    const begun = await request(access_token, undefined, 'initialize', { protocolVersion, capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    expect(begun).toMatchObject({ ...json, body: { result: { protocolVersion, serverInfo: { name: 'sabeel-kanban' }, instructions: expect.stringContaining('Mona (@mcpme)') } } });

    const listed = await request(access_token, version, 'tools/list');
    expect(listed).toMatchObject({ ...json, body: { result: { tools: expect.arrayContaining([expect.objectContaining({ name: 'add_card' })]) } } });
  });

  it('one that names a newer version while connecting the old way is let in', async () => {
    const { access_token } = await signIn(ME);
    const connect = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } } };
    const begun = await send(access_token, connect, { 'MCP-Protocol-Version': CURRENT });
    expect(begun).toMatchObject({ status: 200, type: 'application/json', body: { result: { protocolVersion: '2025-11-25' } } });
  });

  it('one on the current version reads and writes in it from the first request, and may not hold a connection open', async () => {
    const { access_token } = await signIn(ME);
    const refused: number[] = [];
    const client = new CurrentClient({ name: 'test', version: '1' }, { versionNegotiation: { mode: 'auto' } });
    await client.connect(
      new CurrentTransport(new URL(base()), {
        requestInit: { headers: { Authorization: `Bearer ${access_token}` } },
        fetch: async (url, init) => {
          const r = await fetch(url, init);
          if (!r.ok) refused.push(r.status);
          return r;
        },
      }),
    );
    expect(client.getNegotiatedProtocolVersion()).toBe(CURRENT);
    expect(client.getInstructions()).toContain('Mona (@mcpme)');
    expect((await client.listTools()).tools.map((t) => t.name)).toContain('add_card');
    const { added } = parsed(await client.callTool({ name: 'add_card', arguments: { board: 'Agent Board', column: 'To Do', title: 'By an agent on the current version' } }));
    expect((await adminDb().doc(`cards/${added}`).get()).data()).toMatchObject({ title: 'By an agent on the current version', createdBy: ME });
    expect(refused).toEqual([]);

    // A subscription is a request that never ends: an instance kept running, and paid for, for messages never sent.
    expect(client.getServerCapabilities()?.tools?.listChanged).toBe(false);
    await expect(client.listen({ toolsListChanged: true })).rejects.toThrow('limit reached');
    await client.close();
  });

  it('several at once, old and new, each act as their own person only, and each write is made once', async () => {
    const people = await Promise.all(
      [{ uid: ME, says: 'Mona (@mcpme)' }, { uid: OTHER, says: 'Otto (@mcpother)' }].map(async (p) => ({ ...p, access_token: (await signIn(p.uid)).access_token })),
    );
    const asked = ['2025-11-25', CURRENT].flatMap((version) => people.map((person) => ({ version, person, card: `mcp_once_${person.uid}_${version}` })));
    await Promise.all(asked.map(({ card }) => seedCard(card, { title: card })));
    await Promise.all(
      asked.map(async ({ version, person, card }) => {
        const [greeting, made] = await Promise.all([
          version === CURRENT
            ? request(person.access_token, version, 'server/discover')
            : request(person.access_token, undefined, 'initialize', { protocolVersion: version, capabilities: {}, clientInfo: { name: 'test', version: '1' } }),
          request(person.access_token, version, 'tools/call', { name: 'comment', arguments: { card_id: card, text: `On ${card}` } }),
        ]);
        expect(greeting.body).toMatchObject({ result: { instructions: expect.stringContaining(person.says) } });
        expect(made.body).toMatchObject({ result: { content: [{ text: expect.stringContaining('commented') }] } });
        const comments = (await adminDb().collection(`cards/${card}/comments`).get()).docs.map((d) => d.data());
        expect(comments).toEqual([expect.objectContaining({ body: `On ${card}`, authorUid: person.uid })]);
      }),
    );
  });

  it('a request that contradicts itself is answered at once, not waited on', async () => {
    const { access_token } = await signIn(ME);
    const call = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'query_boards', arguments: {} } };
    const cancelsItself = await send(access_token, [call, { jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: 1 } }]);
    expect(cancelsItself).toMatchObject({ status: 200, body: { id: 1, result: { content: [{ type: 'text' }] } } });
    const twoVersions = await send(access_token, call, { 'MCP-Protocol-Version': CURRENT });
    expect(twoVersions).toMatchObject({ status: 400, body: { error: { code: -32602 } } });
  });

  /*
   * ChatGPT shows a workspace the tools as its administrator last accepted
   * them, so a changed name, input or description waits for them to refresh
   * it. Changing one is a decision: rerun this test with `-u` and say so in the
   * pull request.
   */
  it('the tools are the ones people’s agents already hold', async () => {
    const { access_token } = await signIn(ME);
    const { body } = await request(access_token, '2025-11-25', 'tools/list');
    const { tools } = (body as { result: { tools: Record<string, unknown>[] } }).result;
    // Without the dialect the library names in each, which says nothing about a tool.
    const held = tools.map(({ inputSchema, ...tool }) => ({ ...tool, inputSchema: { ...(inputSchema as object), $schema: undefined } }));
    await expect(`${JSON.stringify(held, null, 2)}\n`).toMatchFileSnapshot('mcpTools.json');
  });
});

describe('Stats, for agents', () => {
  const ADMIN = 'mcp_stats_admin';
  const agentDay = async (uid: string) => {
    const today = todayInOrgTz();
    const day = (await adminDb().doc(`stats/_agents/months/${today.slice(0, 7)}`).get()).data()?.days?.[today.slice(8, 10)] ?? {};
    return { reads: (day.agentReadsBy?.[uid] as number) ?? 0, writes: (day.agentWritesBy?.[uid] as number) ?? 0 };
  };

  beforeAll(async () => {
    await makeUser({ uid: ADMIN, email: 'mcpstats@oursabeel.com', role: 'admin', status: 'active', displayName: 'Ada' });
  });

  it('is offered to admins and to nobody else', async () => {
    const names = async (uid: string) =>
      (await (await connect((await signIn(uid)).access_token)).listTools()).tools.map((t) => t.name);
    const admin = await names(ADMIN);
    const member = await names(ME);
    expect(admin).toContain('query_stats');
    expect(member).toContain('query_boards');
    expect(admin.filter((n) => !member.includes(n))).toEqual(['query_stats']);
    const client = await connect((await signIn(ME)).access_token);
    const said = await client.callTool({ name: 'query_stats', arguments: {} }).catch((e: Error) => ({ isError: true, message: e.message }));
    expect(said.isError).toBe(true);
  });

  it('counts a call that worked, as a read or a write, once', async () => {
    const client = await connect((await signIn(ME)).access_token);
    const made = parsed(await client.callTool({ name: 'add_card', arguments: { board: 'Agent Board', column: 'To Do', title: 'Counted' } }));
    const id = JSON.stringify(made).match(/"id":"([^"]+)"/)![1];
    const start = await agentDay(ME);

    await client.callTool({ name: 'query_boards', arguments: {} });
    expect(await agentDay(ME)).toEqual({ reads: start.reads + 1, writes: start.writes });
    // A preview changes nothing, so it reads; the same call without it writes.
    await client.callTool({ name: 'move_cards', arguments: { card_ids: [id], column: 'Done', preview: true } });
    expect(await agentDay(ME)).toEqual({ reads: start.reads + 2, writes: start.writes });
    await client.callTool({ name: 'move_cards', arguments: { card_ids: [id], column: 'Done' } });
    expect(await agentDay(ME)).toEqual({ reads: start.reads + 2, writes: start.writes + 1 });
    // A refusal did nothing and counts as nothing.
    const refused = await client.callTool({ name: 'move_cards', arguments: { card_ids: [id], column: 'No such column' } });
    expect(refused.isError).toBe(true);
    expect(await agentDay(ME)).toEqual({ reads: start.reads + 2, writes: start.writes + 1 });
  });

  it('knows each kind of change an agent made from one made by hand', async () => {
    const maker = 'mcp_stats_maker';
    await makeUser({ uid: maker, email: 'mcpstatsmaker@oursabeel.com', role: 'organizer', status: 'active', displayName: 'Maker' });
    const client = await connect((await signIn(maker)).access_token);
    const call = async (name: string, args: Record<string, unknown>) => parsed(await client.callTool({ name, arguments: args }));
    const today = todayInOrgTz();
    const counted = (what: string, all: number, agent: number, board: string) =>
      waitFor(what, async () => {
        const day = (await adminDb().doc(`stats/${board}/months/${today.slice(0, 7)}`).get()).data()?.days?.[today.slice(8, 10)] ?? {};
        return day.changesBy?.[maker] === all && (day.agentChangesBy?.[maker] ?? 0) === agent ? true : undefined;
      });

    const { id: board } = await call('create_board', { name: 'By agent or hand' });
    await counted('the board', 1, 1, board);
    await call('update_board', { board, labels: { add: [{ name: 'Theirs' }] } });
    await counted('a label made', 2, 2, board);
    await call('update_board', { board, labels: { edit: [{ label: 'Theirs', name: 'Ours' }] } });
    await counted('a label renamed', 3, 3, board);
    await call('write_board_notes', { board, text: 'Hello', version: 0 });
    await counted('the notes', 4, 4, board);
    const card = JSON.stringify(await call('add_card', { board, column: 'To Do', title: 'One' })).match(/"id":"([^"]+)"/)![1];
    await counted('a card', 5, 5, board);
    const { commented } = await call('comment', { card_id: card, text: 'Hi' });
    await counted('a comment', 6, 6, board);
    await call('comment', { card_id: card, comment_id: commented, text: 'Hello' });
    await counted('a comment edited', 7, 7, board);
    await call('update_card', { card_id: card, title: 'Two' });
    await counted('a card edit', 8, 8, board);
    // The same card and label by hand: the agent's mark is still on both.
    await adminDb().doc(`cards/${card}`).update({ title: 'Three', updatedBy: maker, updatedAt: Date.now() + 5 });
    await counted('a card edit by hand', 9, 8, board);
    await adminDb().doc(`cards/${card}/comments/${commented}`).update({ body: 'By hand', editedAt: Date.now() + 5 });
    await counted('a comment edited by hand', 10, 8, board);
    const label = (await adminDb().collection('labels').where('boardId', '==', board).get()).docs[0].ref;
    await label.update({ name: 'By hand', updatedBy: maker, updatedAt: Date.now() + 5 });
    await counted('a label renamed by hand', 11, 8, board);
  });

  it('answers what the counters hold, with names, boards and the split', async () => {
    const month = { scope: 'mcp_b1', month: '2026-05' };
    await adminDb().doc('stats/mcp_b1/months/2026-05').set({ ...month, days: { '04': { comments: 3, actors: [ME], changesBy: { [ME]: 4 } }, '05': { comments: 2, actors: [ME, OTHER], changesBy: { [OTHER]: 1 } } } });
    await adminDb().doc('stats/_all/months/2026-05').set({ ...month, scope: '_all', days: { '04': { comments: 3, actors: [ME], changesBy: { [ME]: 4 } }, '05': { comments: 2, actors: [ME, OTHER], changesBy: { [OTHER]: 1 } } } });
    await adminDb().doc('stats/_agents/months/2026-05').set({ ...month, scope: '_agents', days: { '05': { agentReadsBy: { [ME]: 6, [OTHER]: 1 }, agentWritesBy: { [ME]: 2 } } } });
    const root = adminDb().doc('stats/_all');
    const since = (await root.get()).get('countedSince');
    await root.set({ countedSince: '2026-05-05' }, { merge: true });
    try {
      const client = await connect((await signIn(ADMIN)).access_token);
      const said = parsed(await client.callTool({
        name: 'query_stats',
        arguments: { measures: ['comments', 'activePeople', 'changes', 'agentActions'], from: '2026-05-04', to: '2026-05-05', by: 'day' },
      }));
      const [comments, active, changes, agents] = said.measures;
      expect(comments).toMatchObject({ total: 5, periods: [{ from: '2026-05-04', count: 3 }, { from: '2026-05-05', count: 2 }], boards: [{ board: 'Agent Board', count: 5 }] });
      expect(active).toMatchObject({ total: 2, people: ['Mona', 'Otto'] });
      // The day before counting began is unknown, so it is not given as a figure.
      expect(changes.periods).toEqual([{ from: '2026-05-05', to: '2026-05-05', count: 1 }]);
      expect(agents).toMatchObject({
        total: 9,
        periods: [{ from: '2026-05-05', count: 9, reads: 7, writes: 2 }],
        people: [{ name: 'Mona', count: 8, reads: 6, writes: 2 }, { name: 'Otto', count: 1, reads: 1, writes: 0 }],
      });
      expect(agents.boards).toBeUndefined();
      expect(said).toMatchObject({ board: 'All boards', counted_since: '2026-05-05' });
      const early = await client.callTool({ name: 'query_stats', arguments: { from: '2024-01-01', to: '2026-05-05' } });
      expect(early.isError).toBe(true);
    } finally {
      await root.set({ countedSince: since ?? FieldValue.delete() }, { merge: true });
    }
  });

  it('query_stats says the same thing to every admin’s agent', async () => {
    const { tools } = await (await connect((await signIn(ADMIN)).access_token)).listTools();
    const { inputSchema, ...tool } = tools.find((t) => t.name === 'query_stats')!;
    await expect(`${JSON.stringify({ ...tool, inputSchema: { ...inputSchema, $schema: undefined } }, null, 2)}\n`).toMatchFileSnapshot('mcpStatsTool.json');
  });
});
