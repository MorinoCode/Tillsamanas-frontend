import { execFileSync } from 'node:child_process';
import path from 'node:path';

/**
 * Remove every reserved-domain fixture event and account, including the
 * tombstone hosts left by the account-deletion journeys. Moderator secrets are
 * never written to disk: each test enrolls its own and keeps it in memory.
 */
export default async function globalTeardown(): Promise<void> {
  const backendDir = path.resolve(process.cwd(), '..', 'backend');
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  try {
    execFileSync(npx, ['tsx', 'scripts/cleanup-playwright.ts'], {
      cwd: backendDir,
      stdio: 'ignore',
      timeout: 30_000,
      shell: process.platform === 'win32',
    });
  } catch (error) {
    // With database access configured, a green suite must not leave fixture
    // events in the public feed. Without it, the cleanup can only be skipped.
    if (process.env.DATABASE_URL) throw error;
    console.warn(
      '[playwright] fixture cleanup skipped (set DATABASE_URL):',
      (error as Error).message
    );
  }
}
