import fs from 'node:fs/promises';
import path from 'node:path';
import { expect } from '@playwright/test';
import { MAIL_DIR } from './maildir';

/**
 * The API's file mail transport is the only test-safe way to obtain the
 * capability link in a suspension email. MAIL_DIR resolves to the same
 * directory the API uses by default; when no mail arrives the helper returns
 * null instead of guessing a token.
 */
function mailDirectory(): string {
  return path.isAbsolute(MAIL_DIR)
    ? MAIL_DIR
    : path.resolve(process.cwd(), '..', 'backend', MAIL_DIR);
}

export async function waitForAppealToken(email: string): Promise<string | null> {
  const directory = mailDirectory();
  let found: string | null = null;

  try {
    await expect
      .poll(
        async () => {
          let names: string[];
          try {
            names = (await fs.readdir(directory)).filter((name) => name.endsWith('.eml'));
          } catch {
            return null;
          }
          for (const name of names) {
            const raw = await fs.readFile(path.join(directory, name), 'utf8').catch(() => '');
            if (!raw.toLowerCase().includes(email.toLowerCase())) continue;
            // The transport may use quoted-printable soft line breaks; the
            // token is URL-safe base64url, so rejoining a broken line is safe.
            const body = raw.replace(/=\r?\n/g, '');
            const match = /\/appeals\?token=([A-Za-z0-9._~-]+)/.exec(body);
            if (match) {
              found = decodeURIComponent(match[1]);
              return found;
            }
          }
          return null;
        },
        {
          timeout: 45_000,
          intervals: [250, 500, 1000],
          message: `No suspension mail for ${email} arrived`,
        }
      )
      .not.toBeNull();
  } catch {
    return null;
  }
  return found;
}
