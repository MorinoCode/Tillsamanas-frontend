import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const repositoryRoot = path.resolve(process.cwd(), '..');
const generator = path.join(repositoryRoot, 'scripts', 'userflow', 'generate.mjs');
const sourcePath = path.join(repositoryRoot, 'scripts', 'userflow', 'source.json');

// The user-flow generator is monorepo tooling: it lives at the workspace root
// and reads both the web app and the backend API. This package ships on its
// own, so the check only runs when that workspace layout is present.
const monorepoLayout =
  existsSync(generator) &&
  existsSync(path.join(repositoryRoot, 'website', 'context', 'AppContext.tsx'));

function runCheck(env: Record<string, string | undefined>) {
  return spawnSync(process.execPath, [generator, '--check'], {
    cwd: repositoryRoot,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

function withTempFile(name: string): { dir: string; file: string } {
  const dir = mkdtempSync(path.join(tmpdir(), 'userflow-generator-'));
  return { dir, file: path.join(dir, name) };
}

describe.skipIf(!monorepoLayout)('user-flow generator check mode', () => {
  it('fails when the generated page differs from the source output', () => {
    const { dir, file } = withTempFile('userflow.html');
    try {
      writeFileSync(file, `${readFileSync(path.join(repositoryRoot, 'userflow.html'), 'utf8')}\nstale`);
      const result = runCheck({ USERFLOW_HTML: file });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('stale generated output');
      expect(result.stderr).toContain('userflow.html');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when the generated markdown differs from the source output', () => {
    const { dir, file } = withTempFile('USERFLOW.md');
    try {
      writeFileSync(file, `${readFileSync(path.join(repositoryRoot, 'USERFLOW.md'), 'utf8')}\nstale`);
      const result = runCheck({ USERFLOW_MARKDOWN: file });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('stale generated output');
      expect(result.stderr).toContain('USERFLOW.md');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when source.json omits a file from the real context tree', () => {
    const { dir, file } = withTempFile('source.json');
    try {
      const source = JSON.parse(readFileSync(sourcePath, 'utf8')) as {
        context: Array<[string, string]>;
      };
      source.context = source.context.filter(
        ([contextPath]) => contextPath !== 'website/context/app/useAppOpeners.ts'
      );
      writeFileSync(file, JSON.stringify(source, null, 2));
      const result = runCheck({ USERFLOW_SOURCE: file });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('context manifest is out of date');
      expect(result.stderr).toContain('useAppOpeners.ts');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when source.json omits a real page route', () => {
    const { dir, file } = withTempFile('source.json');
    try {
      const source = JSON.parse(readFileSync(sourcePath, 'utf8')) as {
        routes: Array<{ files: string[] }>;
      };
      source.routes = source.routes.filter(
        (route) => !route.files.includes('app/(fa)/privacy/page.tsx')
      );
      writeFileSync(file, JSON.stringify(source, null, 2));
      const result = runCheck({ USERFLOW_SOURCE: file });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('route catalog is out of date');
      expect(result.stderr).toContain('privacy/page.tsx');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when a flow key file is not in the real tree', () => {
    const { dir, file } = withTempFile('source.json');
    try {
      const source = JSON.parse(readFileSync(sourcePath, 'utf8')) as {
        flows: Array<{ keyFiles: string[] }>;
      };
      source.flows[0].keyFiles = ['MissingFlowFile.tsx'];
      writeFileSync(file, JSON.stringify(source, null, 2));
      const result = runCheck({ USERFLOW_SOURCE: file });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('keyFiles');
      expect(result.stderr).toContain('MissingFlowFile.tsx');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when an API controller file is not in the real tree', () => {
    const { dir, file } = withTempFile('source.json');
    try {
      const source = JSON.parse(readFileSync(sourcePath, 'utf8')) as {
        api: Array<{ f: string }>;
      };
      source.api[0].f = 'modules/missing/missing.controller.ts';
      writeFileSync(file, JSON.stringify(source, null, 2));
      const result = runCheck({ USERFLOW_SOURCE: file });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('API file does not exist');
      expect(result.stderr).toContain('missing.controller.ts');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when the app tree adds an undeclared page route', () => {
    const pageDir = path.join(repositoryRoot, 'website', 'app', '__userflow-extra');
    const pageFile = path.join(pageDir, 'page.tsx');
    try {
      mkdirSync(pageDir, { recursive: true });
      writeFileSync(pageFile, 'export default function Page() { return null; }\n');
      const result = runCheck({});
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('route catalog is out of date');
      expect(result.stderr).toContain('__userflow-extra');
    } finally {
      rmSync(pageDir, { recursive: true, force: true });
    }
  });

  it('fails when source.json declares an endpoint the router does not have', () => {
    const { dir, file } = withTempFile('source.json');
    try {
      const source = JSON.parse(readFileSync(sourcePath, 'utf8')) as {
        api: Array<{ m: string; e: string; f: string; u: string }>;
      };
      source.api.push({
        m: 'GET',
        e: '/events/__userflow-missing',
        f: 'modules/events/events.controller.ts',
        u: 'test probe',
      });
      writeFileSync(file, JSON.stringify(source, null, 2));
      const result = runCheck({ USERFLOW_SOURCE: file });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('API endpoint not found in the route file for events');
      expect(result.stderr).toContain('/events/__userflow-missing');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when an allowlisted router adds an endpoint source.json and the allowlist do not have', () => {
    const routeFile = path.join(
      repositoryRoot,
      'backend',
      'src',
      'modules',
      'moderation',
      'moderation.routes.ts'
    );
    const original = readFileSync(routeFile, 'utf8');
    try {
      writeFileSync(
        routeFile,
        `${original}\nrouter.route('/__userflow-probe').get((_req, res) => res.json({ ok: true }));\n`
      );
      const result = runCheck({});
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('endpoint declared in code but absent from source.api');
      expect(result.stderr).toContain('/moderation/__userflow-probe');
    } finally {
      writeFileSync(routeFile, original);
    }
  });

  it('fails when source.json names a route file that is not in the real tree', () => {
    const { dir, file } = withTempFile('source.json');
    try {
      const source = JSON.parse(readFileSync(sourcePath, 'utf8')) as {
        routes: Array<{ files: string[] }>;
      };
      source.routes[0].files = ['app/missing-route/page.tsx'];
      writeFileSync(file, JSON.stringify(source, null, 2));
      const result = runCheck({ USERFLOW_SOURCE: file });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('route file does not exist');
      expect(result.stderr).toContain('missing-route');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
