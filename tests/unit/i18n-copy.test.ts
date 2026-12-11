import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ts from 'typescript';
import { describe, expect, it } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

type Finding = { file: string; line: number; chain: string };

/**
 * This component is mounted only from `app/(fa)/page.tsx`, so its `lang` is
 * always `fa`. The prefixed `/sv` and `/en` landings use `LandingClient`.
 */
const FA_ONLY_FILES = new Set(['components/app/HomeClient.tsx']);

/**
 * These five chains do not render interface copy. Two choose an icon or a CSS
 * class for right-to-left layout, one builds a URL prefix, and two show a
 * Persian-only flourish while `t.heroTitle` and `t.hostEvent` already cover
 * Swedish and English. Every other `fa`-first chain must name its `sv` branch.
 */
const ALLOWED: { file: string; prefix: string }[] = [
  { file: 'components/app/ChatTab.tsx', prefix: "lang === 'fa' ? <ArrowRight" },
  { file: 'components/app/ChatTab.tsx', prefix: "lang === 'fa' ? 'rotate-180'" },
  { file: 'components/Hero.tsx', prefix: "lang === 'fa' ? ( <> دعوت" },
  { file: 'components/Navbar.tsx', prefix: "lang === 'fa' ? 'ایجاد ایونت'" },
  { file: 'lib/routes.ts', prefix: "lang === 'fa' ? '' :" },
];

/** Climb through parentheses so a chain is judged once, as one expression. */
function outermost(node: ts.Node): ts.Node {
  let current = node;
  while (
    current.parent &&
    (ts.isParenthesizedExpression(current.parent) ||
      ts.isAsExpression(current.parent) ||
      ts.isNonNullExpression(current.parent))
  ) {
    current = current.parent;
  }
  return current.parent && ts.isConditionalExpression(current.parent)
    ? outermost(current.parent)
    : current;
}

function scan(directory: string, findings: Finding[]): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'coverage', '.next'].includes(entry.name)) continue;
      scan(full, findings);
      continue;
    }
    if (!/\.(ts|tsx)$/.test(entry.name) || /\.test\./.test(entry.name)) continue;

    const file = relative(root, full).replace(/\\/g, '/');
    if (FA_ONLY_FILES.has(file)) continue;

    const text = readFileSync(full, 'utf8');
    if (!/lang\s*===\s*['"]fa['"]/.test(text)) continue;
    const source = ts.createSourceFile(
      full,
      text,
      ts.ScriptTarget.Latest,
      true,
      full.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );
    const seen = new Set<number>();

    const visit = (node: ts.Node): void => {
      if (
        ts.isConditionalExpression(node) &&
        /lang\s*===\s*['"]fa['"]/.test(node.condition.getText(source))
      ) {
        const chainNode = outermost(node);
        const start = chainNode.getStart(source);
        // A Swedish-first chain contains the `fa` test in its false branch.
        // Judge the whole chain once instead of flagging the inner node.
        if (!seen.has(start)) {
          seen.add(start);
          const chain = chainNode.getText(source);
          if (!/lang\s*===\s*['"]sv['"]/.test(chain)) {
            const { line } = source.getLineAndCharacterOfPosition(start);
            findings.push({
              file,
              line: line + 1,
              chain: chain.replace(/\s+/g, ' '),
            });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
}

describe('locale copy completeness', () => {
  it('never leaves Swedish to an English fallback', () => {
    const findings: Finding[] = [];
    for (const directory of ['components', 'context', 'lib']) {
      scan(join(root, directory), findings);
    }

    const unexpected = findings.filter(
      (finding) =>
        !ALLOWED.some(
          (allowed) =>
            allowed.file === finding.file && finding.chain.startsWith(allowed.prefix)
        )
    );

    expect(
      unexpected.map((finding) => `${finding.file}:${finding.line} ${finding.chain}`)
    ).toEqual([]);
  });
});
