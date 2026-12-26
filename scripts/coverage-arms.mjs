#!/usr/bin/env node
/**
 * Verify or regenerate docs/coverage-arms.md from the last coverage run.
 *
 *   cd website && npm run test:coverage && npm run coverage:arms
 *   cd website && npm run test:coverage && npm run coverage:arms:check
 *
 * The gate is 100% on every metric. The only permitted exclusions are the
 * documented unreachable arms below; any other ignore directive, or any
 * uncovered arm, fails this script. `--check` compares the rendered document
 * with the committed file, so CI fails on stale documentation without relying
 * on `git diff` or the host's line endings.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const FINAL = path.join(ROOT, 'coverage/coverage-final.json');
const SUMMARY = path.join(ROOT, 'coverage/coverage-summary.json');
const BASELINE = path.join(ROOT, 'coverage-baseline.json');
const OUT = path.join(ROOT, 'docs/coverage-arms.md');
const CHECK = process.argv.includes('--check');

/** Every ignore directive allowed in measured source, with its proof. */
const EXCLUDED = [
  {
    file: 'components/auth/LoginView.tsx',
    line: 93,
    hint: 'next',
    reason:
      'The redirect target resolves in a `useState` initializer: server rendering has no `window`, and every browser render after hydration has `location`; the fallback return runs only on the server.',
  },
  {
    file: 'lib/sentry.ts',
    line: 26,
    hint: 'else',
    reason:
      'A successful import is cached in `loadPromise`; a retry only happens after a failed load, when `initialized` is still false.',
  },
];

const HINT = /(?:istanbul|[cv]8|node:coverage)\s+ignore\s+(if|else|next|file|start|stop)\b/;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function relative(file) {
  return path.relative(ROOT, file).split(path.sep).join('/');
}

/** Compare content, not the host's newline or trailing-space choices. */
function canonical(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n+$/, '\n');
}

function readGates() {
  const text = fs.readFileSync(path.join(ROOT, 'vitest.config.mts'), 'utf8');
  const value = (key) => (text.match(new RegExp(`${key}:\\s*([\\d.]+)`)) || [])[1] || 'missing';
  return {
    statements: value('statements'),
    branches: value('branches'),
    functions: value('functions'),
    lines: value('lines'),
  };
}

if (!fs.existsSync(FINAL) || !fs.existsSync(SUMMARY)) {
  fail('coverage artifacts missing. Run `npm run test:coverage` first.');
}
if (fs.statSync(FINAL).mtimeMs < fs.statSync(SUMMARY).mtimeMs - 5000) {
  fail('coverage-final.json is older than coverage-summary.json. Run `npm run test:coverage`.');
}

const coverage = JSON.parse(fs.readFileSync(FINAL, 'utf8'));
const summary = JSON.parse(fs.readFileSync(SUMMARY, 'utf8')).total;
const gates = readGates();
if (!fs.existsSync(BASELINE)) {
  fail('coverage-baseline.json is missing. Record the pass before committing the inventory.');
}
const baseline = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
const lastPass = baseline.history?.at(-1);
if (!lastPass) fail('coverage-baseline.json has no pass record.');

for (const metric of ['statements', 'branches', 'functions', 'lines']) {
  if (gates[metric] !== '100') {
    fail(`The ${metric} gate is ${gates[metric]}, not 100.`);
  }
}

for (const metric of ['statements', 'branches', 'functions', 'lines']) {
  if (summary[metric].covered !== summary[metric].total) {
    fail(`${metric} is ${summary[metric].covered}/${summary[metric].total}, not 100%.`);
  }
  if (
    lastPass[metric]?.covered !== summary[metric].covered ||
    lastPass[metric]?.total !== summary[metric].total
  ) {
    fail(
      `coverage-baseline.json is stale for ${metric}: ` +
        `${lastPass[metric]?.covered}/${lastPass[metric]?.total} recorded, ` +
        `${summary[metric].covered}/${summary[metric].total} measured.`
    );
  }
}
if (lastPass.files !== Object.keys(coverage).length) {
  fail(
    `coverage-baseline.json is stale for files: ` +
      `${lastPass.files} recorded, ${Object.keys(coverage).length} measured.`
  );
}

let uncovered = 0;
for (const data of Object.values(coverage)) {
  for (const counts of Object.values(data.b || {})) {
    for (const count of counts) {
      if (count === 0) uncovered += 1;
    }
  }
  for (const count of Object.values(data.s || {})) {
    if (count === 0) uncovered += 1;
  }
}
if (uncovered > 0) {
  fail(`${uncovered} uncovered arm(s) remain despite the 100% summary.`);
}

const found = new Map();
for (const file of Object.keys(coverage)) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((text, index) => {
    const match = text.match(HINT);
    if (!match) return;
    found.set(`${relative(file)}:${index + 1}`, { line: index + 1, hint: match[1] });
  });
}

for (const entry of EXCLUDED) {
  const key = `${entry.file}:${entry.line}`;
  const actual = found.get(key);
  if (!actual || actual.hint !== entry.hint) {
    fail(`Missing or mismatched exclusion proof at ${key} (expected v8 ignore ${entry.hint}).`);
  }
}
for (const key of found.keys()) {
  if (!EXCLUDED.some((entry) => `${entry.file}:${entry.line}` === key)) {
    fail(`Undocumented ignore directive at ${key}.`);
  }
}

const pct = (row) => `${row.covered}/${row.total} (${row.pct}%)`;
const rows = EXCLUDED.map(
  (entry) =>
    `| \`${entry.file}\` | ${entry.line} | \`v8 ignore ${entry.hint}\` | ${entry.reason.replace(/\|/g, '\\|')} |`
).join('\n');

const document = `# Frontend coverage arm inventory

Generated by \`scripts/coverage-arms.mjs\`. Regenerate with
\`npm run test:coverage && npm run coverage:arms\`; CI runs
\`npm run coverage:arms:check\` and fails if this file is stale. Do not hand-edit.
The shared policy is [\`docs/coverage-policy.md\`](../../docs/coverage-policy.md).

## Current artifact

| Metric | Covered |
| --- | --- |
| Statements | ${pct(summary.statements)} |
| Branches | ${pct(summary.branches)} |
| Functions | ${pct(summary.functions)} |
| Lines | ${pct(summary.lines)} |

The gate in \`vitest.config.mts\` is ${gates.statements} / ${gates.branches} /
${gates.functions} / ${gates.lines}, and it is passing. The artifact covers
**${Object.keys(coverage).length}** source files with **0** uncovered arms.
The last pass record in \`coverage-baseline.json\` matches these figures.

## Explicit exclusions

Each row is an ignore directive in measured source. The generator fails if an
undocumented directive appears, if a proof no longer matches, or if any metric
drops below 100%.

| File | Line | Hint | Why the excluded path cannot run |
| --- | --- | --- | --- |
${rows}

## Defensive guards exercised by contract tests

These states cannot occur from the shipped UI, so their tests drive the guard
directly and assert its observable no-op or fallback. They are not claimed as
user-reachable flows.

| Guard | Test | Why the state is not user-reachable |
| --- | --- | --- |
| Navbar null event target | \`tests/unit/navbar.test.tsx\` | A dispatched DOM event always has a target. |
| EventsTab in-flight load-more | \`tests/unit/events-tab.test.tsx\` | The button is disabled while a page loads; the queued handler is called directly. |
| EventDetailModal pending decision | \`tests/unit/event-detail-modal.test.tsx\` | Both decision buttons are disabled while one is pending. |
| Onboarding disabled Next | \`tests/unit/onboarding.test.tsx\` | Next is disabled until an interest is selected. |
| AppContext empty toast strings | \`tests/unit/context/app-context-onboarding.test.tsx\` | All three dictionaries define the toast keys. |
| api refresh without a token | \`tests/unit/api.test.ts\` | In legacy mode \`refreshAccess\` is only called under a refresh-token guard; cookie mode intentionally probes at boot with no readable token. |
| siteConfig hostless URL | \`tests/unit/siteConfig.test.ts\` | WHATWG http(s) URLs always have a hostname. |

The only other unreachable branches were removed rather than excluded:
the placeholder fallback in \`components/MobileNav.tsx\` (inside
\`item.avatar && isActive\`, so the avatar is always truthy), the submit-button
spinner in \`components/app/onboarding/OnboardingSteps.tsx\` (the step-3 form is
rendered only while \`!isLoading\`), the redundant step checks in
\`goNext\`/\`goBack\` (their callers exist only on steps 1–3), and the Modal
focus guard (optional chaining now no-ops in the same impossible case). Those
edits preserve behaviour on every reachable step.

No other \`v8 ignore\` / \`c8 ignore\` / \`istanbul ignore\` directive exists in
measured source, and no unit test is skipped. The Playwright end-to-end suite
conditionally skips specs when its backend is unavailable; it is not part of
this coverage artifact.
`;

if (CHECK) {
  if (!fs.existsSync(OUT)) {
    fail('docs/coverage-arms.md is missing. Run `npm run coverage:arms` and commit it.');
  }
  if (canonical(fs.readFileSync(OUT, 'utf8')) !== canonical(document)) {
    fail(
      'docs/coverage-arms.md is stale. Run `npm run test:coverage && npm run coverage:arms` ' +
        'and commit the regenerated inventory.'
    );
  }
  console.log(
    `coverage inventory is current (100% all metrics, ${EXCLUDED.length} documented exclusions)`
  );
} else {
  fs.writeFileSync(OUT, document);
  console.log(
    `wrote ${path.relative(ROOT, OUT)} (100% all metrics, ${EXCLUDED.length} documented exclusions)`
  );
}
