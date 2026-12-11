import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const WEBSITE_ROOT = process.cwd();
let fixtureRoot: string | undefined;

function writeJson(file: string, value: unknown): void {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

function createFixture(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kiBaki-coverage-arms-'));
  fixtureRoot = root;
  fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
  fs.copyFileSync(
    path.join(WEBSITE_ROOT, 'scripts/coverage-arms.mjs'),
    path.join(root, 'scripts/coverage-arms.mjs')
  );
  fs.mkdirSync(path.join(root, 'coverage'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'vitest.config.mts'),
    'thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 }\n'
  );

  const summary = {
    total: {
      statements: { covered: 1, total: 1, pct: 100 },
      branches: { covered: 2, total: 2, pct: 100 },
      functions: { covered: 1, total: 1, pct: 100 },
      lines: { covered: 1, total: 1, pct: 100 },
    },
  };
  writeJson(path.join(root, 'coverage/coverage-summary.json'), summary);
  writeJson(path.join(root, 'coverage-baseline.json'), {
    label: 'checker fixture',
    history: [
      {
        label: 'checker fixture',
        statements: { covered: 1, total: 1 },
        branches: { covered: 2, total: 2 },
        functions: { covered: 1, total: 1 },
        lines: { covered: 1, total: 1 },
        files: 1,
      },
    ],
  });

  // The summary is 100%, but one branch arm in the artifact is still zero.
  writeJson(path.join(root, 'coverage/coverage-final.json'), {
    [path.join(root, 'src.ts')]: {
      b: { '0': [0, 1] },
      s: { '0': 1 },
    },
  });
  return root;
}

afterEach(() => {
  if (fixtureRoot) fs.rmSync(fixtureRoot, { recursive: true, force: true });
  fixtureRoot = undefined;
});

describe('coverage arm inventory checker', () => {
  it('fails when a synthetic artifact has an uncovered branch arm', () => {
    const root = createFixture();
    const result = spawnSync(
      process.execPath,
      [path.join('scripts', 'coverage-arms.mjs'), '--check'],
      { cwd: root, encoding: 'utf8' }
    );

    expect(result.error).toBeUndefined();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(
      '1 uncovered arm(s) remain despite the 100% summary.'
    );
  });
});
