import { execFileSync } from 'node:child_process';
import path from 'node:path';

/**
 * Registration always accepts the current guidelines. This changes the real
 * member row through the same Prisma client the API uses, so the journey can
 * start from a genuinely older acceptance; no response is mocked.
 */
export function setGuidelinesVersion(email: string, version: string): void {
  const backendDir = path.resolve(process.cwd(), '..', 'backend');
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  execFileSync(npx, ['tsx', 'scripts/set-guidelines-version.ts', email, version], {
    cwd: backendDir,
    stdio: 'pipe',
    timeout: 30_000,
    shell: process.platform === 'win32',
  });
}
