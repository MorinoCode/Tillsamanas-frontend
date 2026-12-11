import { execFileSync } from 'node:child_process';
import path from 'node:path';

export interface StoredReport {
  id: string;
  reporterId: string;
  targetType: string;
  targetId: string;
  reason: string;
  status: string;
  details: string | null;
  createdAt: string;
}

/**
 * Reads the report row the API wrote, through the backend's own Prisma client.
 *
 * A report has no member-visible read endpoint, and borrowing the moderation
 * API would cost a second moderator MFA login in parallel with the console
 * tests (two workers racing one TOTP step is what made the hosting journey
 * flaky). This stays read-only and uses the same disposable database the E2E
 * API runs against, the same way the global teardown calls backend scripts.
 */
export function readStoredReport(id: string): StoredReport | null {
  const backendDir = path.resolve(process.cwd(), '..', 'backend');
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const output = execFileSync(npx, ['tsx', 'scripts/e2e/read-report.ts', id], {
    cwd: backendDir,
    env: process.env,
    encoding: 'utf8',
    timeout: 60_000,
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const line = output.trim().split('\n').pop();
  return line ? (JSON.parse(line) as StoredReport | null) : null;
}
