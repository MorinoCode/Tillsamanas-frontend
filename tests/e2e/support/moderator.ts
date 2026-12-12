import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

/**
 * The moderator console is served by the API, not by the Next.js app: the
 * moderation IP allowlist must see the operator's address. This module keeps
 * the browser-facing URL, the TOTP calculation and the run-scoped enrollment in
 * one place so the console spec and the existing API-level specs agree.
 */
export const API = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';
export const API_ORIGIN = process.env.E2E_API_ORIGIN || new URL(API).origin;
export const CONSOLE_URL = `${API_ORIGIN}/api/v1/moderation/console`;
export const MODERATOR_COOKIE_NAME = 'tills_moderator';

/** Put an API-issued moderator session into the browser as the console cookie. */
export async function useConsoleSession(page: Page, token: string): Promise<void> {
  const origin = new URL(API_ORIGIN);
  await page.context().addCookies([
    {
      name: MODERATOR_COOKIE_NAME,
      value: token,
      domain: origin.hostname,
      path: '/api/v1/moderation',
      httpOnly: true,
      sameSite: 'Strict',
      secure: origin.protocol === 'https:',
      expires: -1,
    },
  ]);
}

export interface ModeratorFixture {
  email: string;
  password: string;
  secret: string;
}

const MODERATOR_PASSWORD = 'Playwright-mod-1!';
const MODERATOR_NAME = 'Playwright moderator';

/**
 * One enrollment per moderator-using test.
 *
 * A sign-in always advances the account's persisted TOTP step (replay
 * protection), so one shared moderator makes every other login — in a parallel
 * worker, or the next test of the same worker — wait for the next 30-second
 * window. Giving each case its own fixed enrollment keeps the first login
 * deterministic without weakening the server rule: the enrollment is rotated to
 * a fresh secret with `lastTotpStep = null` at the start of every test (and
 * every retry), so the current code is always accepted on the first attempt.
 */
export const MODERATOR_SLOTS = [
  'event-time',
  'console-signin',
  'console-host-review',
  'console-appeal',
  'appeal-journey',
  'console-responsive',
  'console-connection',
  'console-locale',
  'console-signout',
  'console-empty',
  'hidden-rsvp',
] as const;

export type ModeratorSlot = (typeof MODERATOR_SLOTS)[number];

/**
 * Create (or rotate) the enrollment a test owns and return its second factor.
 * `create-moderator` prints the authenticator URI exactly once; nothing is
 * written to disk. The database is shared per run: do not start two Playwright
 * runs against the same database at the same time, because both would rotate
 * the same slot account. Teardown removes every fixture moderator afterwards.
 */
export function enrollModerator(slot: ModeratorSlot): ModeratorFixture {
  // Keyed by the worker process as well as the case: a repeat or retry of the
  // same spec can run in another worker at the same time, and rotating one
  // account's secret under a parallel attempt would invalidate its code. Two
  // tests in one worker never overlap, so sequential rotation is safe.
  const worker = process.env.TEST_PARALLEL_INDEX ?? process.env.TEST_WORKER_INDEX ?? '0';
  const email = `playwright.moderator.${slot}.w${worker}@example.test`;
  const backendDir = path.resolve(process.cwd(), '..', 'backend');
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

  let output: string;
  try {
    output = execFileSync(npx, ['tsx', 'scripts/create-moderator.ts'], {
      cwd: backendDir,
      env: {
        ...process.env,
        MODERATOR_EMAIL: email,
        MODERATOR_PASSWORD,
        MODERATOR_NAME,
        // A fresh secret each test keeps the fixture parseable and guarantees
        // lastTotpStep is null, so no earlier login can shadow this one.
        MODERATOR_ROTATE_MFA: '1',
      },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 60_000,
      shell: process.platform === 'win32',
    });
  } catch (error) {
    const failure = error as Error & { stdout?: string; stderr?: string };
    const detail = [failure.message, failure.stdout, failure.stderr]
      .filter(Boolean)
      .join('\n');
    throw new Error(`Moderator enrollment failed for ${email}:\n${detail}`);
  }

  const uri = /Authenticator URI:\s*(\S+)/.exec(output)?.[1];
  const secret = uri ? new URL(uri).searchParams.get('secret') : null;
  if (!secret) {
    throw new Error(
      `create-moderator did not print an authenticator URI for ${email}; the console MFA fixture cannot be built.\n${output}`
    );
  }
  return { email, password: MODERATOR_PASSWORD, secret };
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_PERIOD_MS = 30_000;

function base32Decode(value: string): Buffer {
  const normalized = value.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let current = 0;
  const bytes: number[] = [];
  for (const char of normalized) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) continue;
    current = (current << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((current >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** The 30-second counter the backend accepts (with one step of clock drift). */
function totpStep(at = Date.now()): number {
  return Math.floor(at / TOTP_PERIOD_MS);
}

/** RFC 6238 SHA-1, six digits, 30-second period (matches the backend). */
export function totpCode(secret: string, at = Date.now()): string {
  const key = base32Decode(secret);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(totpStep(at)));
  const digest = crypto.createHmac('sha1', key).update(counter).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

function codeAndStep(secret: string): { code: string; step: number } {
  const step = totpStep();
  return { code: totpCode(secret), step };
}

/** Match the console's own API mount path, including any deployment prefix. */
function moderationPath(path: string): string {
  return new URL(`${API}${path}`).pathname;
}

/** Wait for the response that owns an auth form submission, not stale DOM text. */
function waitForAuthResponse(page: Page, path: string) {
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === moderationPath(path),
    { timeout: 20_000 }
  );
}

/**
 * Sign in through the API and return a moderator session token.
 *
 * The account belongs to this test and was just rotated, so the first attempt
 * must succeed. The only retry is the genuine boundary race where the code was
 * generated at the end of a step and verified in the next one; a rejected code
 * inside the same step is a real failure and is reported, never slept away.
 */
export async function moderatorSession(
  request: APIRequestContext,
  fixture: ModeratorFixture
): Promise<string> {
  let lastFailure = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { code, step } = codeAndStep(fixture.secret);
    const login = await request.post(`${API}/moderation/auth/login`, {
      data: { email: fixture.email, password: fixture.password },
    });
    if (login.status() !== 200) {
      throw new Error(`Moderator login failed: ${login.status()} ${await login.text()}`);
    }
    const challenge = (await login.json()).data as {
      mfaRequired: boolean;
      challengeToken: string;
    };
    expect(challenge.mfaRequired).toBe(true);
    const mfa = await request.post(`${API}/moderation/auth/mfa`, {
      data: { challengeToken: challenge.challengeToken, code },
    });
    if (mfa.status() === 200) {
      return (await mfa.json()).data.token as string;
    }
    lastFailure = `${mfa.status()} ${await mfa.text()}`;
    if (totpStep() === step) break;
  }
  throw new Error(`Moderator MFA failed: ${lastFailure}`);
}

/**
 * Fresh password + second factor for a destructive moderation action. The
 * backend deliberately accepts the current TOTP step for re-authentication, so
 * a re-auth right after the login uses the same code and never waits.
 */
export async function reauthenticate(
  request: APIRequestContext,
  token: string,
  fixture: ModeratorFixture
): Promise<void> {
  let lastFailure = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { code, step } = codeAndStep(fixture.secret);
    const response = await request.post(`${API}/moderation/auth/reauth`, {
      headers: { authorization: `Bearer ${token}` },
      data: { password: fixture.password, code },
    });
    if (response.status() === 200) return;
    lastFailure = `${response.status()} ${await response.text()}`;
    if (totpStep() === step) break;
  }
  throw new Error(`Moderator re-authentication failed: ${lastFailure}`);
}

/**
 * Sign in through the real console UI. The password step must expose the MFA
 * fields without a cookie, and only the second step may create a session.
 */
export async function signInToConsole(
  page: Page,
  fixture: ModeratorFixture
): Promise<string> {
  await page.goto(CONSOLE_URL);
  await expect(page.locator('#login')).toBeVisible();
  await page.getByLabel('Email').fill(fixture.email);
  await page.getByLabel('Password', { exact: true }).fill(fixture.password);
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.locator('#mfa-step')).toBeVisible();
  await expect(page.locator('#password')).toHaveValue('');
  await expect(page.locator('#login-status')).toContainText('authenticator app');
  // The password response must not mint a console session; only the second
  // factor may set the HttpOnly cookie.
  expect(
    (await page.context().cookies()).find((cookie) => cookie.name === MODERATOR_COOKIE_NAME)
  ).toBeUndefined();

  let lastFailure = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    // Wait for the actual MFA response, not a race between the app panel and a
    // status line. The previous attempt's "invalid" text stays in the DOM until
    // the console clears it, so racing on that text could treat a slow success
    // as a failure.
    await expect(page.locator('#mfa-step')).toBeVisible();
    const { code, step } = codeAndStep(fixture.secret);
    const responsePromise = waitForAuthResponse(page, '/moderation/auth/mfa');
    await page.locator('#mfa-code').fill(code);
    await page.locator('#mfa-submit').click();
    const response = await responsePromise;

    if (response.ok()) {
      await expect(page.locator('#app')).toBeVisible();
      const cookie = (await page.context().cookies()).find(
        (entry) => entry.name === MODERATOR_COOKIE_NAME
      );
      expect(cookie, 'the console sets the session cookie only after MFA').toBeTruthy();
      expect(cookie!.httpOnly).toBe(true);
      expect(cookie!.sameSite).toBe('Strict');
      expect(cookie!.path).toBe('/api/v1/moderation');
      return cookie!.value;
    }

    const body = (await response.json().catch(() => null)) as {
      message?: string;
      code?: string;
    } | null;
    if (response.status() !== 401) {
      throw new Error(`The console MFA request failed: ${response.status()} ${body?.message || ''}`);
    }
    if (body?.code === 'MFA_CHALLENGE_INVALID') {
      throw new Error('The console MFA challenge expired; sign-in cannot reuse it.');
    }
    lastFailure = `${response.status()} ${body?.message || ''}`;
    await expect(page.locator('#login-status')).toContainText(/invalid|expired/i);
    if (totpStep() === step) break;
  }
  throw new Error(`The console rejected the authenticator code: ${lastFailure}`);
}

/** Fill the console's re-authentication strip and wait for its result. */
export async function reauthenticateInConsole(
  page: Page,
  fixture: ModeratorFixture
): Promise<void> {
  let lastFailure = '';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { code, step } = codeAndStep(fixture.secret);
    const responsePromise = waitForAuthResponse(page, '/moderation/auth/reauth');
    await page.locator('#reauth-password').fill(fixture.password);
    await page.locator('#reauth-code').fill(code);
    await page.locator('#reauth-button').click();
    const response = await responsePromise;
    if (response.ok()) {
      await expect(page.locator('#reauth-status')).toContainText('Re-authenticated');
      return;
    }
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    if (response.status() !== 401) {
      throw new Error(
        `The console re-authentication request failed: ${response.status()} ${body?.message || ''}`
      );
    }
    lastFailure = `${response.status()} ${body?.message || ''}`;
    await expect(page.locator('#reauth-status')).toContainText('Could not re-authenticate');
    if (totpStep() === step) break;
  }
  throw new Error(`The console rejected the re-authentication code: ${lastFailure}`);
}
