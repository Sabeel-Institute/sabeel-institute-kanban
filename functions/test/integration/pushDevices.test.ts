import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { adminDb, shutdown } from './emulatorClient';
import { keepNewestRegistration } from '../../src/pushDevices';

/**
 * One account per device. In the RULES pass, which runs no triggers, so each
 * order the trigger can be called in is played by hand; the trigger itself is
 * `pushTokenTrigger.test.ts`.
 */
const row = (uid: string, token: string) => adminDb().doc(`users/${uid}/pushTokens/${token}`);
const register = (uid: string, token: string, updatedAt: number) =>
  row(uid, token).set({ platform: 'android', updatedAt });

async function registered() {
  const rows = await adminDb().collectionGroup('pushTokens').get();
  return rows.docs.map((d) => `${d.ref.parent.parent!.id}/${d.id}`).sort();
}
const ownerOf = async (token: string) => (await adminDb().doc(`pushDevices/${token}`).get()).data()?.uid;

beforeEach(async () => {
  const [rows, devices] = await Promise.all([
    adminDb().collectionGroup('pushTokens').get(),
    adminDb().collection('pushDevices').get(),
  ]);
  await Promise.all([...rows.docs, ...devices.docs].map((d) => d.ref.delete()));
});
afterAll(shutdown);

describe('keepNewestRegistration', () => {
  it("removes the last account's registration when the next one takes the phone, and no other", async () => {
    await register('alice', 'phone', 1);
    await keepNewestRegistration('alice', 'phone');
    await register('alice', 'laptop', 1);
    await keepNewestRegistration('alice', 'laptop');
    await register('bob', 'phone', 2);
    await keepNewestRegistration('bob', 'phone');
    expect(await registered()).toEqual(['alice/laptop', 'bob/phone']);
    expect(await ownerOf('phone')).toBe('bob');
  });

  it('keeps the same one when the two calls arrive in the other order', async () => {
    await register('alice', 'phone', 1);
    await register('bob', 'phone', 2);
    await keepNewestRegistration('bob', 'phone');
    await keepNewestRegistration('alice', 'phone');
    expect(await registered()).toEqual(['bob/phone']);
    expect(await ownerOf('phone')).toBe('bob');
  });

  it("goes by the server's time, so a wrong clock cannot keep a phone", async () => {
    await register('alice', 'phone', Number.MAX_SAFE_INTEGER);
    await keepNewestRegistration('alice', 'phone');
    await register('bob', 'phone', 1);
    await keepNewestRegistration('bob', 'phone');
    expect(await registered()).toEqual(['bob/phone']);
  });

  it('gives the phone back to the first account when it signs in again', async () => {
    for (const uid of ['alice', 'bob', 'alice']) {
      await register(uid, 'phone', 1);
      await keepNewestRegistration(uid, 'phone');
    }
    expect(await registered()).toEqual(['alice/phone']);
    expect(await ownerOf('phone')).toBe('alice');
  });

  it('forgets a device whose registration was removed, and only its own', async () => {
    await register('alice', 'phone', 1);
    await keepNewestRegistration('alice', 'phone');
    await row('alice', 'phone').delete();
    await keepNewestRegistration('bob', 'phone');
    expect(await ownerOf('phone')).toBe('alice');
    await keepNewestRegistration('alice', 'phone');
    expect(await ownerOf('phone')).toBeUndefined();
  });
});
