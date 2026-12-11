import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { expect, type APIRequestContext } from '@playwright/test';
import { MAIL_DIR } from './support/maildir';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';

/**
 * Hosting requires a confirmed email (or manual approval). The Playwright hosts
 * are throwaway accounts, so they must go through the same real verification
 * flow a member does. When the API runs with `MAIL_TRANSPORT=file`, the link is
 * in MAIL_DIR; without that directory the test cannot verify and should skip
 * rather than weaken the server rule.
 */
function emailFromToken(token: string): string | null {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString('utf8')
    ) as { email?: string };
    return payload.email?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

export async function verifyHost(
  request: APIRequestContext,
  token: string
): Promise<boolean> {
  const mailDir = MAIL_DIR;
  // Parallel specs can produce several fresh verification mails. Consume only
  // the message addressed to this token's member; otherwise a sibling test's
  // link verifies the wrong account and this host stays ineligible.
  const email = emailFromToken(token);

  const before = Date.now();
  const resend = await request.post(`${API}/auth/resend-verification`, {
    headers: { authorization: `Bearer ${token}` },
    data: { lang: 'en' },
  });
  if (resend.status() !== 200) return false;

  try {
    await expect
      .poll(
        async () => {
          let names: string[];
          try {
            names = (await readdir(mailDir)).filter((name) => name.endsWith('.eml'));
          } catch {
            return false;
          }
          for (const name of names) {
            const filePath = path.join(mailDir, name);
            const info = await stat(filePath).catch(() => null);
            if (!info || info.mtimeMs < before - 1000) continue;
            const body = await readFile(filePath, 'utf8');
            if (email && !body.toLowerCase().includes(email)) continue;
            const match = /\/auth\/verify\?token=([^\s"'<>]+)/.exec(body);
            if (!match) continue;
            const verified = await request.post(`${API}/auth/verify-email`, {
              data: { token: decodeURIComponent(match[1]) },
            });
            if (verified.status() === 200) return true;
          }
          return false;
        },
        {
          timeout: 40_000,
          intervals: [250, 500, 1000],
          message: `No verification mail for ${email ?? 'the member'} arrived`,
        }
      )
      .toBe(true);
    return true;
  } catch {
    return false;
  }
}
