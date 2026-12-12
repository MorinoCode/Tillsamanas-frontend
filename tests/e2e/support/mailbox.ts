import { expect } from '@playwright/test';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { MAIL_DIR } from './maildir';

/**
 * The API writes real messages to `MAIL_DIR` under the file transport. Both the
 * verification and the reset journey need the link out of the newest message
 * for one address, so the polling lives here instead of twice in the specs.
 * Playwright's polling waits are used; this helper does not sleep.
 */
async function findLink(
  email: string,
  since: number,
  pattern: RegExp
): Promise<string | null> {
  const mailDir = MAIL_DIR;
  let names: string[];
  try {
    names = (await readdir(mailDir)).filter((name) => name.endsWith('.eml'));
  } catch {
    return null;
  }
  for (const name of names) {
    const file = path.join(mailDir, name);
    const info = await stat(file).catch(() => null);
    if (!info || info.mtimeMs < since - 1000) continue;
    const body = await readFile(file, 'utf8');
    if (!body.toLowerCase().includes(email.toLowerCase())) continue;
    const match = pattern.exec(body);
    if (match) return decodeURIComponent(match[0]);
  }
  return null;
}

async function linkInMailbox(
  email: string,
  since: number,
  pattern: RegExp,
  attempts = 120
): Promise<string | null> {
  let found: string | null = null;
  try {
    await expect
      .poll(
        async () => {
          found = await findLink(email, since, pattern);
          return found;
        },
        {
          // The file transport writes on a 30-second drain; a loaded full run
          // can reach the end of that window before the message appears.
          timeout: attempts * 250,
          intervals: [100, 250, 500],
          message: `No mail for ${email} arrived in ${MAIL_DIR}`,
        }
      )
      .not.toBeNull();
  } catch {
    return null;
  }
  return found;
}

/** `/auth/verify?token=…` from the confirmation email. */
export function verificationLink(email: string, since: number): Promise<string | null> {
  return linkInMailbox(
    email,
    since,
    /(?:https?:\/\/[^\s"'<>]+)?\/auth\/verify\?token=[^\s"'<>]+/
  );
}

/**
 * Both inboxes are polled together. The queue serializes immediate drains, so
 * the two change mails must arrive without waiting for the 30-second worker
 * tick; a 10-second window proves that and fails fast if the race returns.
 */
export function emailChangeLinks(
  oldEmail: string,
  newEmail: string,
  since: number
): Promise<[string | null, string | null]> {
  const pattern = /(?:https?:\/\/[^\s"'<>]+)?\/auth\/email-change\?token=[^\s"'<>]+/;
  return Promise.all([
    linkInMailbox(oldEmail, since, pattern, 40),
    linkInMailbox(newEmail, since, pattern, 40),
  ]);
}

/**
 * `/auth/reset?token=…` from the password-reset email. The file transport is
 * serialized, so a loaded 4-worker run can queue this message for several
 * seconds. Poll for 30s instead of 10s: a missing or rejected reset still
 * fails, while a queue delay no longer looks like a broken journey.
 */
export function resetLink(email: string, since: number): Promise<string | null> {
  return linkInMailbox(
    email,
    since,
    /(?:https?:\/\/[^\s"'<>]+)?\/auth\/reset\?token=[^\s"'<>]+/,
    120
  );
}
