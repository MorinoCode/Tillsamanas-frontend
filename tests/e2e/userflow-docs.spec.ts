import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const repositoryRoot = path.resolve(process.cwd(), '..');
const docs = readFileSync(path.resolve(repositoryRoot, 'docs', 'USERFLOW.md'), 'utf8');

function markdownSection(start: string, end: string): string {
  return docs.split(start)[1]?.split(end)[0] ?? '';
}

/**
 * L3: the markdown map and the interactive HTML map used to duplicate the same
 * facts. `scripts/userflow/source.json` is now the only source; the HTML and
 * the generated markdown blocks must stay byte-identical to its output.
 */
test('the generated flow documents are current', () => {
  expect(() =>
    execFileSync(
      process.execPath,
      [path.join(repositoryRoot, 'scripts', 'userflow', 'generate.mjs'), '--check'],
      { cwd: repositoryRoot, stdio: 'pipe' }
    )
  ).not.toThrow();
});

/**
 * The production build serves the root HTML only when USERFLOW_DOC=1. This
 * journey reads every generated step, the API matrix and the audited branches
 * from that rendered page and compares them with docs/USERFLOW.md.
 */
test('the interactive flow map matches the generated markdown contract', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto('/userflow');
  await expect(page).toHaveTitle(/نقشهٔ تعاملی User Flow/);

  const header = /نسخهٔ مستند: `([^`]+)` — تاریخ: ([۰-۹0-9-]+)/.exec(docs);
  if (!header) throw new Error('docs/USERFLOW.md has no version and date');
  await expect(page.locator('html')).toHaveAttribute('data-doc-version', header[1]);
  await expect(page.locator('html')).toHaveAttribute('data-doc-date', header[2]);

  const pageSteps = await page.evaluate(() => {
    const win = window as unknown as {
      USERFLOW_STEPS?: Array<{
        id: string;
        title: string;
        route: string;
        branches: number;
        branchHash: string;
        detailHash: string;
      }>;
    };
    return win.USERFLOW_STEPS ?? [];
  });
  expect(pageSteps.length, 'the map has generated steps').toBeGreaterThan(0);

  const index = markdownSection(
    '<!-- userflow-index:start -->',
    '<!-- userflow-index:end -->'
  );
  const markdownSteps = [
    ...index.matchAll(
      /^\|\s*([A-Z]{1,2}\d+)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(\d+)\s*\|\s*([0-9a-f]{8})\s*\|\s*([0-9a-f]{8})\s*\|$/gm
    ),
  ].map((match) => ({
    id: match[1],
    // The markdown table escapes pipes as `\|`; the page carries the raw value.
    // Decode them here, as the API table below already does.
    title: match[2].replaceAll('\\|', '|'),
    route: match[3].replaceAll('\\|', '|'),
    branches: Number(match[4]),
    branchHash: match[5],
    detailHash: match[6],
  }));
  const key = (step: {
    id: string;
    title: string;
    route: string;
    branches: number;
    branchHash: string;
    detailHash: string;
  }) =>
    `${step.id}|${step.title}|${step.route}|${step.branches}|${step.branchHash}|${step.detailHash}`;
  expect(
    pageSteps.map(key).sort(),
    'every rendered step matches the generated markdown index'
  ).toEqual(markdownSteps.map(key).sort());

  await page.getByRole('tab', { name: /API و فایل‌ها/ }).click();
  const table = page.locator('table').first();
  await expect(table).toBeVisible();
  const renderedRows = await table.locator('tbody tr').evaluateAll((rows) =>
    rows.map((row) => {
      const cells = row.querySelectorAll('td');
      return `${cells[0]?.textContent?.trim() ?? ''} ${cells[1]?.textContent?.trim() ?? ''}`;
    })
  );
  const apiSection = markdownSection('### 12.2', '### 12.3');
  const markdownRows = [
    ...apiSection.matchAll(
      /^\|\s*(GET|POST|PUT|PATCH|DELETE|POST\/DELETE|\*)\s*\|\s*`([^`]+)`/gm
    ),
  ].flatMap((match) => {
    const method = match[1];
    const endpoint = match[2];
    const decoded = endpoint.replaceAll('\\|', '|');
    return method === 'POST/DELETE'
      ? [`POST ${decoded}`, `DELETE ${decoded}`]
      : [`${method} ${decoded}`];
  });
  expect(
    renderedRows.sort(),
    'the rendered API table matches §12.2 of docs/USERFLOW.md'
  ).toEqual(markdownRows.sort());

  // The route catalog is also a generated fact, not a second hand-written
  // copy. These rows were missing from the page before the catalog was emitted.
  const routeTable = page.locator('table').nth(1);
  await expect(routeTable).toBeVisible();
  const routeText = await routeTable.textContent();
  for (const route of ['/privacy', '/guidelines', '404', 'error']) {
    expect(routeText, `the page route catalog contains ${route}`).toContain(route);
  }

  // The drawer is rendered from the page's own data, not from a second copy
  // read by the test. The markdown checks are scoped to the sections that own
  // each fact, so losing one occurrence does not pass.
  const eventsFlow = markdownSection(
    '<!-- userflow-flow:events:start -->',
    '<!-- userflow-flow:events:end -->'
  );
  const profileFlow = markdownSection(
    '<!-- userflow-flow:profile:start -->',
    '<!-- userflow-flow:profile:end -->'
  );
  const facts = [
    {
      text: 'EVENT_RSVP_REQUESTED',
      section: eventsFlow,
    },
    {
      text: 'فقط با دعوت',
      section: eventsFlow,
    },
    {
      text: 'درخواست رد شد',
      section: eventsFlow,
    },
    {
      text: 'settings.spec.ts',
      section: profileFlow,
    },
  ];

  for (const fact of facts) {
    expect(fact.section, `docs/USERFLOW.md has the owning section for ${fact.text}`).toContain(
      fact.text
    );
    await page.locator('#q').fill(fact.text);
    const result = page.locator('#results .res').first();
    await expect(result, `the map finds ${fact.text}`).toBeVisible();
    await result.click();
    const drawer = page.locator('#drawer');
    await expect(drawer).toHaveAttribute('aria-hidden', 'false');
    await expect(page.locator('#drawer-body')).toContainText(fact.text);
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveAttribute('aria-hidden', 'true');
  }
});
