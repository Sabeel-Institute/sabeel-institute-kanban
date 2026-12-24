/**
 * Signing an agent in to the MCP server. The sign-in itself is app-kit's
 * (`docs/DESIGN-ASSISTANT-SIGN-IN.md` there), shared with the LMS; this is
 * what is the kanban's own: its words, who may connect, its database.
 */
import { assistantSignIn } from '@sabeel-institute/app-kit/assistant-sign-in';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { ALLOWED_EMAIL_DOMAIN, FIREBASE_WEB_CONFIG, MCP_ACCESS_MESSAGE } from '@sabeel/shared';
import { mcpAccount } from './mcpAccess';

export const signIn = assistantSignIn({
  name: 'Sabeel Kanban',
  scope: 'kanban',
  words: {
    heading: 'Connect your agent to the kanban',
    noun: 'agent',
    asks: 'is asking to use Sabeel Kanban as you: to see your boards and cards, find what is waiting on you, and make changes to boards, cards, comments and files you can manage.',
    notes: [
      'Continue only if you started this from your own agent.',
      `${MCP_ACCESS_MESSAGE} Once connected, the agent uses your existing Kanban permissions. Sign in with your Sabeel Institute Google account.`,
    ],
    power: 'see and change your boards as you',
  },
  firebase: FIREBASE_WEB_CONFIG,
  emailDomain: ALLOWED_EMAIL_DOMAIN,
  authEmulatorPort: process.env.FUNCTIONS_EMULATOR === 'true' ? process.env.FIREBASE_AUTH_EMULATOR_HOST?.split(':')[1] : undefined,
  db: () => getFirestore(),
  verify: async (idToken) => (await getAuth().verifyIdToken(idToken, true)).uid,
  refusal: async (uid) => {
    const account = await mcpAccount(uid);
    return account.ok ? null : account.message;
  },
});
