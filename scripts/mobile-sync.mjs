#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const OFFLINE_TEMPLATE = 'capacitor/www/offline.html';
export const PLATFORMS = {
  android: {
    config: 'android/app/src/main/assets/capacitor.config.json',
    offline: 'android/app/src/main/assets/public/offline.html',
  },
  ios: {
    config: 'ios/App/App/capacitor.config.json',
    offline: 'ios/App/App/public/offline.html',
  },
};
const RETRY_LINK = /<a id="retry" href="[^"]*">/;

/**
 * server.url written by Capacitor from capacitor.config.ts.
 * @param {string} configText
 * @returns {string}
 */
export function serverUrlFromConfig(configText) {
  let config;
  try {
    config = JSON.parse(configText);
  } catch {
    throw new Error('Synced capacitor.config.json is not valid JSON');
  }
  const url = config?.server?.url;
  if (typeof url !== 'string' || !/^https?:\/\/\S+$/.test(url)) {
    throw new Error('Synced capacitor.config.json has no http(s) server.url');
  }
  return url;
}

function escapeAttribute(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function assertRetryLink(template) {
  if (!RETRY_LINK.test(template)) {
    throw new Error('Offline page is missing the retry link (id="retry")');
  }
}

/** Point the offline retry link at serverUrl; the rest of the page is unchanged. */
export function renderOfflineHtml(template, serverUrl) {
  assertRetryLink(template);
  return template.replace(RETRY_LINK, `<a id="retry" href="${escapeAttribute(serverUrl)}">`);
}

/** Platforms passed to `cap sync`; no platform means both. */
export function selectPlatforms(args) {
  const requested = args.filter((arg) => Object.hasOwn(PLATFORMS, arg));
  return requested.length > 0 ? [...new Set(requested)] : Object.keys(PLATFORMS);
}

/**
 * Rewrite each synced platform's offline page with the server.url that
 * Capacitor wrote into that platform's capacitor.config.json.
 */
export async function writeOfflinePages(rootDir, platforms, template) {
  const written = [];
  for (const platform of platforms) {
    const { config: configPath, offline: offlinePath } = PLATFORMS[platform];
    let configText;
    try {
      configText = await readFile(path.join(rootDir, configPath), 'utf8');
    } catch {
      throw new Error(`Synced Capacitor config not found: ${configPath}`);
    }
    const serverUrl = serverUrlFromConfig(configText);
    const html = renderOfflineHtml(template, serverUrl);
    const target = path.join(rootDir, offlinePath);
    let current;
    try {
      current = await readFile(target, 'utf8');
    } catch {
      throw new Error(`Synced offline page not found: ${offlinePath}`);
    }
    if (current !== html) await writeFile(target, html, 'utf8');
    written.push({ platform, serverUrl });
  }
  return written;
}

async function main() {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const args = process.argv.slice(2);
  const template = await readFile(path.join(rootDir, OFFLINE_TEMPLATE), 'utf8');
  assertRetryLink(template);
  const cli = path.join(rootDir, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
  const sync = spawnSync(process.execPath, [cli, 'sync', ...args], { cwd: rootDir, stdio: 'inherit' });
  if (sync.error) throw sync.error;
  if (sync.status !== 0) {
    process.exitCode = sync.status ?? 1;
    return;
  }
  const platforms = selectPlatforms(args);
  const written = await writeOfflinePages(rootDir, platforms, template);
  const targets = [...new Set(written.map((entry) => entry.serverUrl))];
  console.log(`Offline retry link set to ${targets.join(', ')} (${platforms.join(', ')})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
