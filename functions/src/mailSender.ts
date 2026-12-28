import { defineString } from 'firebase-functions/params';
import { logger } from 'firebase-functions/v2';
import { REPORT_FROM } from '@sabeel/shared';
import { sendAsWorkspaceUser } from './gmail';

/** What every message carries: `raw` is what Gmail sends, the rest is for the log. */
interface Outgoing {
  to: string;
  subject: string;
  text: string;
  raw: string;
}

/** What happened to the email: Gmail's id, or `skipped` where nothing may be sent. A throw is a failed send. */
export type MailSender<M extends Outgoing = Outgoing> = (
  message: M,
) => Promise<{ status: 'sent'; messageId: string } | { status: 'skipped' }>;

/**
 * The service account that signs as the sender. Per project, in
 * `functions/.env.<project>`; its function's runtime account needs
 * `roles/iam.serviceAccountTokenCreator` on it (docs/DEPLOY.md).
 */
const REPORT_MAILER = defineString('REPORT_MAILER_SERVICE_ACCOUNT', {
  description: 'The service account the app\'s email is signed as: report-mailer@<project>.iam.gserviceaccount.com',
});

const gmailSender: MailSender = async (message) => {
  const { messageId } = await sendAsWorkspaceUser(message.raw, {
    serviceAccount: REPORT_MAILER.value(),
    user: REPORT_FROM.address,
  });
  return { status: 'sent', messageId };
};

/**
 * Under the emulator nothing is sent: there is no Gmail to reach, and a test
 * run must never mail the institute. The composed message is logged instead,
 * so a local run still shows what would have gone.
 */
const emulatorSender: MailSender = async ({ to, subject, text }) => {
  logger.info('[emulator] email not sent', { to, subject, text });
  return { status: 'skipped' };
};

/** Chosen once at load. `FUNCTIONS_EMULATOR` is set by the emulator alone, and only to "true". */
export const sendMail: MailSender = process.env.FUNCTIONS_EMULATOR === 'true' ? emulatorSender : gmailSender;
