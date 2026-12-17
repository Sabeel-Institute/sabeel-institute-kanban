import { afterAll, expect, it } from 'vitest';
import { adminDb, shutdown, waitFor, waitUntilGone } from './emulatorClient';

/** The trigger's wiring; what it decides is `pushDevices.test.ts`. */
afterAll(shutdown);

it("a phone the next account registers stops being the last one's", async () => {
  const row = (uid: string) => adminDb().doc(`users/${uid}/pushTokens/shared-phone`);
  const owner = async () => (await adminDb().doc('pushDevices/shared-phone').get()).data()?.uid as string | undefined;
  await row('pt_alice').set({ platform: 'android', updatedAt: 1 });
  await waitFor('the phone to be recorded as alice’s', async () => (await owner()) === 'pt_alice');
  await row('pt_bob').set({ platform: 'android', updatedAt: 2 });
  await waitUntilGone('alice’s registration', async () => (await row('pt_alice').get()).exists);
  expect((await row('pt_bob').get()).exists).toBe(true);
  expect(await owner()).toBe('pt_bob');
});
