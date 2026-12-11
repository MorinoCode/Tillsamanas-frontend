#!/usr/bin/env node
/**
 * Guard the user-flow audit against silent drift.
 *
 * The audit is a release map only while its coverage table is complete and its
 * cited tests exist. This script is dependency-free so CI can run it before any
 * npm install, and it also rejects fixed sleeps in the browser suite.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..', '..');
const auditPath = path.join(repoRoot, 'docs', 'userflow-audit.md');
const e2eDir = path.join(repoRoot, 'website', 'tests', 'e2e');
const coverageHeading = '## Complete browser coverage of the audit inventory';
const expectedAuditCount = 68;
const errors = [];

function fail(message) {
  errors.push(message);
}

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function walkFiles(dir, extensions) {
  const files = [];
  const skip = new Set([
    '.git',
    '.next',
    'node_modules',
    'coverage',
    'test-results',
    'playwright-report',
    '.artifacts',
    'archive',
  ]);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skip.has(entry.name)) files.push(...walkFiles(full, extensions));
      continue;
    }
    if (extensions.some((extension) => entry.name.endsWith(extension))) files.push(full);
  }
  return files;
}

function firstCell(line) {
  return (line.split('|')[1] ?? '').trim();
}

if (!fs.existsSync(auditPath)) {
  fail(`missing ${path.relative(repoRoot, auditPath)}`);
} else {
  const audit = fs.readFileSync(auditPath, 'utf8');
  const markerIndex = audit.indexOf(coverageHeading);
  if (markerIndex < 0) fail(`missing heading: ${coverageHeading}`);

  if (markerIndex >= 0) {
    const inventory = audit.slice(0, markerIndex);
    const auditIds = new Set();
    for (const line of inventory.split(/\r?\n/)) {
      if (!line.trimStart().startsWith('|')) continue;
      const match = /^([CHMLO]\d+)$/.exec(firstCell(line));
      if (match) auditIds.add(match[1]);
    }
    if (auditIds.size !== expectedAuditCount) {
      fail(`inventory has ${auditIds.size} audit IDs; expected ${expectedAuditCount}`);
    }

    const coverageSection = audit.slice(markerIndex).split(/\r?\n## /)[0];
    const counted = new Map();
    for (const line of coverageSection.split(/\r?\n/)) {
      if (!line.trimStart().startsWith('|')) continue;
      const cell = firstCell(line);
      if (cell === 'Entry' || /^:?-+:?$/.test(cell)) continue;
      for (const match of cell.matchAll(/\b([CHMLO]\d+)\b/g)) {
        counted.set(match[1], (counted.get(match[1]) ?? 0) + 1);
      }
    }
    for (const id of auditIds) {
      const count = counted.get(id) ?? 0;
      if (count !== 1) fail(`coverage entry ${id} appears ${count} times; expected once`);
    }
    for (const id of counted.keys()) {
      if (!auditIds.has(id)) fail(`coverage table has unknown audit ID ${id}`);
    }
    const covered = [...counted.keys()].filter((id) => auditIds.has(id)).length;
    if (covered !== expectedAuditCount) {
      fail(`coverage table covers ${covered} audit IDs; expected ${expectedAuditCount}`);
    }

    // H16 is the one row whose count changed after the follow-up matrix. Keep
    // the claim and its new owners in the same gate as the cited test names.
    const h16Row = coverageSection
      .split(/\r?\n/)
      .find((line) => line.startsWith('| H16 |'));
    if (!h16Row) {
      fail('coverage table has no H16 row');
    } else {
      if (!h16Row.includes('14 of 17')) {
        fail('H16 row must state the current 14 of 17 browser-proven count');
      }
      for (const owner of ['refusal-matrix.spec.ts', 'refusal-locales.spec.ts']) {
        if (!h16Row.includes(owner)) fail(`H16 row must cite ${owner}`);
      }
    }

    // Every backticked test reference must resolve to a real test title.
    const allFiles = walkFiles(repoRoot, ['.ts', '.tsx', '.js', '.mjs', '.cjs']);
    const byBasename = new Map();
    for (const file of allFiles) {
      const basename = path.basename(file);
      if (!byBasename.has(basename)) byBasename.set(basename, []);
      byBasename.get(basename).push(file);
    }

    const references = [];
    for (const [lineIndex, line] of coverageSection.split(/\r?\n/).entries()) {
      if (!line.trimStart().startsWith('|')) continue;
      let previousFile = '';
      for (const span of line.matchAll(/`([^`]+)`/g)) {
        const raw = span[1];
        if (!raw.includes('::')) continue;
        const separator = raw.indexOf('::');
        const filePart = raw.slice(0, separator).trim();
        const name = raw.slice(separator + 2);
        const file = filePart || previousFile;
        if (filePart) previousFile = filePart;
        if (!file) {
          fail(`coverage row ${lineIndex + 1}: test reference has no file: ${raw}`);
          continue;
        }
        if (!name) {
          fail(`coverage row ${lineIndex + 1}: test reference has no name: ${raw}`);
          continue;
        }
        references.push({ file, name, line: `coverage row ${lineIndex + 1}` });
      }
    }

    let verified = 0;
    for (const reference of references) {
      const basename = path.basename(reference.file.replaceAll('\\', '/'));
      const direct = path.resolve(repoRoot, reference.file.replaceAll('\\', '/'));
      const candidates = fs.existsSync(direct)
        ? [direct]
        : (byBasename.get(basename) ?? []);
      const matching = candidates.filter((candidate) =>
        fs.readFileSync(candidate, 'utf8').includes(reference.name)
      );
      if (matching.length === 1) {
        verified += 1;
        continue;
      }
      if (matching.length === 0) {
        fail(
          `${reference.line}: no test titled "${reference.name}" in ${reference.file}` +
            (candidates.length > 1 ? ` (${candidates.length} candidates)` : '')
        );
      } else {
        fail(
          `${reference.line}: test title is ambiguous in ${reference.file}: ` +
            matching.map((candidate) => path.relative(repoRoot, candidate)).join(', ')
        );
      }
    }

    console.log(
      `audit: ${auditIds.size} IDs, ${covered} coverage entries, ${verified}/${references.length} named test references`
    );
  }
}

const fixedSleepPatterns = [
  { label: 'waitForTimeout', pattern: /\bwaitForTimeout\s*\(/ },
  { label: 'sleep()', pattern: /\bsleep\s*\(/ },
  { label: 'bare setTimeout()', pattern: /(?<!\.)\bsetTimeout\s*\(/ },
];
let sleepCount = 0;
if (!fs.existsSync(e2eDir)) {
  fail(`missing E2E directory: ${path.relative(repoRoot, e2eDir)}`);
} else {
  for (const file of walkFiles(e2eDir, ['.ts'])) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    for (const [index, line] of lines.entries()) {
      for (const check of fixedSleepPatterns) {
        if (check.pattern.test(line)) {
          sleepCount += 1;
          fail(
            `${path.relative(repoRoot, file)}:${index + 1}: fixed ${check.label}: ${line.trim()}`
          );
        }
      }
    }
  }
}
console.log(`fixed sleeps: ${sleepCount}`);

if (errors.length > 0) {
  console.error('\nAudit integrity failed:');
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log('AUDIT_INTEGRITY=PASS');
}
