import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { CITY_HUBS } from '../../lib/cities';
import { GUIDE_COPY, GUIDES_INDEX_UPDATED_AT, guideDates } from '../../lib/guideCopy';
import { GUIDE_SLUGS, guidePath, type GuideSlug } from '../../lib/guides';
import { API, bearer, deleteAccounts, register, type Account } from './support/accounts';
import { createEventFixture, searchEventCard } from './support/events';
import { E2E_INDEXNOW_KEY } from './support/indexnow';
import { verifyHost } from './verify-host';

const ORIGIN = (process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3344').replace(/\/$/, '');

type SharedCall = { title?: string; url?: string };

const EXPECTED_HEAD_ICONS = [
  '/assets/images/favicon.svg',
  '/assets/images/icons/icon-48.png',
  '/assets/images/icons/icon-96.png',
  '/assets/images/icons/icon-192.png',
  '/assets/images/icons/apple-touch-icon.png',
];

const LANG_INFO = {
  fa: { prefix: '', locale: 'fa_IR', dir: 'rtl', feedPath: '/feed.xml' },
  sv: { prefix: '/sv', locale: 'sv_SE', dir: 'ltr', feedPath: '/sv/feed.xml' },
  en: { prefix: '/en', locale: 'en_US', dir: 'ltr', feedPath: '/en/feed.xml' },
} as const;
type SeoLang = keyof typeof LANG_INFO;
type AttrMap = Record<string, string>;
type JsonObject = Record<string, unknown>;
type JsonLdImage = { url: string; width?: number; height?: number };

interface SitemapEntry {
  loc: string;
  path: string;
  lastmod: string | null;
  alternates: Record<string, string>;
  block: string;
}

interface ImageAudit {
  request: APIRequestContext;
  origin: string;
  images: Map<string, Promise<void>>;
}

function decodeEntities(value: string): string {
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    '#39': "'",
  };
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, name: string) => named[name] ?? '');
}

function parseAttributes(tag: string): AttrMap {
  const attrs: AttrMap = {};
  for (const match of tag.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*"([^"]*)"/g)) {
    attrs[match[1].toLowerCase()] = decodeEntities(match[2]);
  }
  return attrs;
}

function parseHead(html: string) {
  const end = html.indexOf('</head>');
  const head = end >= 0 ? html.slice(0, end) : html;
  const metas: AttrMap[] = [];
  const links: AttrMap[] = [];
  for (const match of head.matchAll(/<(meta|link)\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (match[1].toLowerCase() === 'meta') metas.push(attrs);
    else links.push(attrs);
  }
  const getMeta = (key: string, attr: 'property' | 'name' = 'property'): string | undefined =>
    metas.find((meta) => meta[attr] === key)?.content;
  return { metas, links, getMeta };
}

function linksByRel(links: AttrMap[], rel: string): AttrMap[] {
  return links.filter((link) =>
    (link.rel ?? '')
      .toLowerCase()
      .split(/\s+/)
      .includes(rel)
  );
}

function hreflangMap(links: AttrMap[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const link of linksByRel(links, 'alternate')) {
    if (link.hreflang && link.href) map[link.hreflang.toLowerCase()] = link.href;
  }
  return map;
}

function stripTags(value: string): string {
  return decodeEntities(value.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function langOfPath(pathname: string): SeoLang {
  if (pathname === '/sv' || pathname.startsWith('/sv/')) return 'sv';
  if (pathname === '/en' || pathname.startsWith('/en/')) return 'en';
  return 'fa';
}

function unprefixedPath(pathname: string): string {
  const prefix = LANG_INFO[langOfPath(pathname)].prefix;
  if (!prefix) return pathname;
  return pathname === prefix ? '/' : pathname.slice(prefix.length);
}

function expectedAlternates(origin: string, pathname: string): Record<string, string> {
  const unprefixed = unprefixedPath(pathname);
  const at = (lang: SeoLang): string => {
    const prefix = LANG_INFO[lang].prefix;
    return unprefixed === '/' ? `${origin}${prefix}` : `${origin}${prefix}${unprefixed}`;
  };
  return { fa: at('fa'), sv: at('sv'), en: at('en'), 'x-default': at('fa') };
}

function absolutePageUrl(origin: string, pathname: string): string {
  return pathname === '/' ? origin : `${origin}${pathname}`;
}

function staticPaths(): string[] {
  const routes = [
    '/events',
    '/about',
    '/contact',
    '/privacy',
    '/account-deletion',
    '/guidelines',
    '/guides',
  ];
  return (Object.keys(LANG_INFO) as SeoLang[]).flatMap((lang) => {
    const prefix = LANG_INFO[lang].prefix;
    return [
      prefix || '/',
      ...routes.map((route) => `${prefix}${route}`),
      ...GUIDE_SLUGS.map((slug) => `${prefix}${guidePath(slug)}`),
      ...CITY_HUBS.map((hub) => `${prefix}/cities/${hub.slug}`),
    ];
  });
}

function internalAnchors(html: string, origin: string): string[] {
  const withoutScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const hrefs: string[] = [];
  for (const match of withoutScripts.matchAll(/<a\b[^>]*>/gi)) {
    const href = parseAttributes(match[0]).href;
    if (!href || href.startsWith('#') || /^(?:mailto:|tel:|javascript:)/i.test(href)) continue;
    let resolved: URL;
    try {
      resolved = new URL(href, origin);
    } catch {
      continue;
    }
    if (resolved.origin !== origin) continue;
    resolved.hash = '';
    hrefs.push(`${resolved.pathname}${resolved.search}`);
  }
  return hrefs;
}

function parseSitemap(xml: string): SitemapEntry[] {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => {
    const block = match[1];
    const locMatch = /<loc>([\s\S]*?)<\/loc>/.exec(block);
    if (!locMatch) throw new Error('sitemap entry without <loc>');
    const loc = decodeEntities(locMatch[1].trim());
    const lastmodMatch = /<lastmod>([\s\S]*?)<\/lastmod>/.exec(block);
    const alternates: Record<string, string> = {};
    for (const linkMatch of block.matchAll(/<xhtml:link\b[^>]*>/gi)) {
      const attrs = parseAttributes(linkMatch[0]);
      if (attrs.rel === 'alternate' && attrs.hreflang && attrs.href) {
        alternates[attrs.hreflang.toLowerCase()] = attrs.href;
      }
    }
    return {
      loc,
      path: new URL(loc).pathname,
      lastmod: lastmodMatch ? decodeEntities(lastmodMatch[1].trim()) : null,
      alternates,
      block,
    };
  });
}

function parseJsonLd(html: string): { docs: JsonObject[]; nodes: JsonObject[]; images: JsonLdImage[] } {
  const docs: JsonObject[] = [];
  for (const match of html.matchAll(
    /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi
  )) {
    const parsed = JSON.parse(match[1]) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('JSON-LD root is not an object');
    }
    docs.push(parsed as JsonObject);
  }

  const nodes: JsonObject[] = [];
  for (const doc of docs) {
    const graph = doc['@graph'];
    if (Array.isArray(graph)) {
      for (const node of graph) {
        if (node && typeof node === 'object' && !Array.isArray(node)) {
          nodes.push(node as JsonObject);
        }
      }
    } else {
      nodes.push(doc);
    }
  }

  const images: JsonLdImage[] = [];
  const walk = (value: unknown, parentKey?: string): void => {
    if (Array.isArray(value)) {
      for (const item of value) walk(item, parentKey);
      return;
    }
    if (typeof value === 'string') {
      if (parentKey === 'image') images.push({ url: value });
      return;
    }
    if (!value || typeof value !== 'object') return;
    const obj = value as JsonObject;
    if (obj['@type'] === 'ImageObject' && typeof obj.url === 'string') {
      images.push({
        url: obj.url,
        ...(typeof obj.width === 'number' ? { width: obj.width } : {}),
        ...(typeof obj.height === 'number' ? { height: obj.height } : {}),
      });
      return;
    }
    for (const [key, child] of Object.entries(obj)) walk(child, key);
  };
  for (const doc of docs) walk(doc);
  return { docs, nodes, images };
}

async function expectImageOk(
  audit: ImageAudit,
  url: string,
  options: { allowExternal?: boolean } = {}
): Promise<void> {
  const parsed = new URL(url);
  if (parsed.origin !== audit.origin) {
    if (options.allowExternal) return;
    expect(parsed.origin, `image ${url} uses the site origin`).toBe(audit.origin);
  }
  let pending = audit.images.get(url);
  if (!pending) {
    pending = (async () => {
      const response = await audit.request.get(url);
      expect(response.status(), `GET image ${url}`).toBe(200);
      const type = response.headers()['content-type'] ?? '';
      expect(type, `content-type for ${url}`).toMatch(/^image\//);
      if (parsed.pathname.startsWith('/og/')) {
        expect(type, `generated card type for ${url}`).toContain('image/png');
      }
    })();
    audit.images.set(url, pending);
  }
  await pending;
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

interface RestartableServer {
  url: string;
  stop: () => Promise<void>;
  getStderr: () => string;
}

async function startFeedFailureServer(): Promise<RestartableServer> {
  const port = await getFreePort();
  const frontendRoot = process.cwd();
  const nextBin = path.join(frontendRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
  const child = spawn(process.execPath, [nextBin, 'start', '-H', '127.0.0.1', '-p', String(port)], {
    cwd: frontendRoot,
    env: {
      ...process.env,
      API_INTERNAL_URL: 'http://127.0.0.1:9/api/v1',
      NEXT_PUBLIC_API_URL: 'http://127.0.0.1:9/api/v1',
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  child.stderr?.on('data', (chunk: Buffer | string) => {
    stderr = `${stderr}${chunk.toString()}`.slice(-4000);
  });
  const stop = async (): Promise<void> => {
    if (child.exitCode !== null) return;
    child.kill();
    await Promise.race([
      new Promise<void>((resolve) => child.once('exit', () => resolve())),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
    if (child.exitCode === null && child.pid && process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    }
  };
  return {
    url: `http://127.0.0.1:${port}`,
    stop,
    getStderr: () => stderr,
  };
}

function jsonLdNode(nodes: JsonObject[], type: string, pathname: string): JsonObject {
  const node = nodes.find((item) => item['@type'] === type);
  expect(node, `${pathname} JSON-LD ${type}`).toBeTruthy();
  return node as JsonObject;
}

interface PageAuditOptions {
  staticPage: boolean;
  expectedRobots?: string;
}

interface PageAuditResult {
  lang: SeoLang;
  canonical: string;
  getMeta: ReturnType<typeof parseHead>['getMeta'];
  withoutScripts: string;
  jsonLd: ReturnType<typeof parseJsonLd>;
}

async function auditPageCore(
  audit: ImageAudit,
  pathname: string,
  html: string,
  alternates: Record<string, string>,
  options: PageAuditOptions
): Promise<PageAuditResult> {
  const lang = langOfPath(pathname);
  const info = LANG_INFO[lang];
  const htmlTag = /<html\b[^>]*>/i.exec(html)?.[0] ?? '';
  const htmlAttrs = parseAttributes(htmlTag);
  expect(htmlAttrs.lang, `${pathname} html lang`).toBe(lang);
  expect(htmlAttrs.dir, `${pathname} html dir`).toBe(info.dir);

  const withoutScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  const h1s = [...withoutScripts.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  expect(h1s, `${pathname} has one H1`).toHaveLength(1);
  expect(stripTags(h1s[0][1]).length, `${pathname} H1 text`).toBeGreaterThan(0);

  const { links, getMeta } = parseHead(html);
  const canonical = linksByRel(links, 'canonical')[0]?.href;
  const expectedUrl = absolutePageUrl(audit.origin, pathname);
  expect(canonical, `${pathname} canonical`).toBe(expectedUrl);
  expect(hreflangMap(links), `${pathname} hreflang`).toEqual(alternates);
  expect(alternates, `${pathname} expected alternates`).toEqual(
    expectedAlternates(audit.origin, pathname)
  );
  expect(alternates['x-default'], `${pathname} x-default`).toBe(alternates.fa);

  // Atom discovery in the head (national feed on every page, plus the city
  // feed on a city hub) and visible localized feed links on events pages,
  // guides and city hubs.
  const atomLinks = linksByRel(links, 'alternate').filter(
    (link) => link.type === 'application/atom+xml'
  );
  const atomHrefs = atomLinks.map((link) => link.href);
  expect(atomHrefs, `${pathname} feed in head`).toContain(info.feedPath);
  expect(
    atomLinks.every((link) => (link.title?.length ?? 0) > 0),
    `${pathname} feed titles`
  ).toBe(true);
  const unprefixedForFeed = unprefixedPath(pathname);
  const cityMatch = /^\/cities\/([^/]+)$/.exec(unprefixedForFeed);
  const cityFeedPath = cityMatch
    ? `${info.prefix}/cities/${cityMatch[1]}/feed.xml`
    : null;
  if (cityFeedPath) {
    expect(
      atomHrefs.some(
        (href) => href === cityFeedPath || href === `${audit.origin}${cityFeedPath}`
      ),
      `${pathname} city feed in head`
    ).toBe(true);
  }
  const anchors = [...withoutScripts.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(
    (match) => ({ attrs: parseAttributes(match[0]), text: stripTags(match[1]) })
  );
  const needsVisibleFeed =
    unprefixedForFeed === '/events' ||
    unprefixedForFeed === '/' ||
    unprefixedForFeed === '/guides' ||
    unprefixedForFeed.startsWith('/guides/');
  if (needsVisibleFeed) {
    const visibleFeed = anchors.find((anchor) => anchor.attrs.href === info.feedPath);
    expect(visibleFeed, `${pathname} visible feed link`).toBeTruthy();
    expect(visibleFeed?.attrs.type, `${pathname} visible feed type`).toBe('application/atom+xml');
    expect(visibleFeed?.text.length ?? 0, `${pathname} visible feed text`).toBeGreaterThan(0);
  }
  if (cityFeedPath) {
    const visibleCityFeed = anchors.find((anchor) => anchor.attrs.href === cityFeedPath);
    expect(visibleCityFeed, `${pathname} visible city feed link`).toBeTruthy();
    expect(visibleCityFeed?.attrs.type, `${pathname} visible city feed type`).toBe(
      'application/atom+xml'
    );
    expect(visibleCityFeed?.text.length ?? 0, `${pathname} visible city feed text`).toBeGreaterThan(0);
  }

  expect(linksByRel(links, 'manifest')[0]?.href, `${pathname} manifest`).toBe(
    '/manifest.webmanifest'
  );
  const headIcons = links
    .filter((link) => ['icon', 'apple-touch-icon'].includes((link.rel ?? '').toLowerCase()))
    .map((link) => link.href);
  for (const icon of EXPECTED_HEAD_ICONS) {
    expect(headIcons, `${pathname} icon ${icon}`).toContain(icon);
  }

  const robots = getMeta('robots', 'name') ?? '';
  if (options.expectedRobots) {
    expect(robots, `${pathname} robots meta`).toBe(options.expectedRobots);
  } else {
    expect(robots, `${pathname} robots meta`).not.toContain('noindex');
  }

  const ogTitle = getMeta('og:title');
  const ogDescription = getMeta('og:description');
  const ogImage = getMeta('og:image');
  expect(ogTitle?.length ?? 0, `${pathname} og:title`).toBeGreaterThan(0);
  expect(ogDescription?.length ?? 0, `${pathname} og:description`).toBeGreaterThan(0);
  expect(getMeta('og:url'), `${pathname} og:url`).toBe(expectedUrl);
  expect(getMeta('og:site_name'), `${pathname} og:site_name`).toBe('Tillsamanas');
  expect(getMeta('og:locale'), `${pathname} og:locale`).toBe(info.locale);
  const isArticle = /^\/guides\/[^/]+$/.test(unprefixedPath(pathname));
  expect(getMeta('og:type'), `${pathname} og:type`).toBe(isArticle ? 'article' : 'website');
  expect(ogImage, `${pathname} og:image`).toMatch(/^https?:\/\//);
  const generatedEventImage =
    !options.staticPage && (ogImage ?? '').includes('/og/events/');
  if (options.staticPage || generatedEventImage) {
    expect(getMeta('og:image:width'), `${pathname} og:image:width`).toBe('1200');
    expect(getMeta('og:image:height'), `${pathname} og:image:height`).toBe('630');
  }
  expect(getMeta('og:image:alt')?.length ?? 0, `${pathname} og:image:alt`).toBeGreaterThan(0);
  expect(getMeta('twitter:card', 'name'), `${pathname} twitter:card`).toBe(
    'summary_large_image'
  );
  expect(getMeta('twitter:title', 'name'), `${pathname} twitter:title`).toBe(ogTitle);
  expect(getMeta('twitter:description', 'name'), `${pathname} twitter:description`).toBe(
    ogDescription
  );
  expect(getMeta('twitter:image', 'name'), `${pathname} twitter:image`).toBe(ogImage);
  if (ogImage) {
    await expectImageOk(audit, ogImage, { allowExternal: !options.staticPage });
  }

  const jsonLd = parseJsonLd(html);
  for (const doc of jsonLd.docs) {
    expect(doc['@context'], `${pathname} JSON-LD context`).toBe('https://schema.org');
    expect(JSON.stringify(doc), `${pathname} retired JSON-LD types`).not.toMatch(
      /FAQPage|LocalBusiness|SearchAction/
    );
  }
  for (const image of jsonLd.images) {
    await expectImageOk(audit, image.url, { allowExternal: !options.staticPage });
  }

  return {
    lang,
    canonical: canonical ?? '',
    getMeta,
    withoutScripts,
    jsonLd,
  };
}

async function auditStaticHtml(
  audit: ImageAudit,
  pathname: string,
  html: string,
  entry: SitemapEntry,
  upcomingId: string,
  cancelledId: string
): Promise<void> {
  const { lang, getMeta, withoutScripts, jsonLd } = await auditPageCore(
    audit,
    pathname,
    html,
    entry.alternates,
    { staticPage: true }
  );
  expect(entry.loc, `${pathname} sitemap loc`).toBe(absolutePageUrl(audit.origin, pathname));
  const unprefixed = unprefixedPath(pathname);

  if (unprefixed === '/') {
    const organization = jsonLdNode(jsonLd.nodes, 'Organization', pathname);
    expect(organization['@id'], `${pathname} Organization @id`).toBe(
      `${audit.origin}/#organization`
    );
    expect(organization['logo'], `${pathname} Organization logo`).toEqual(
      expect.objectContaining({ '@type': 'ImageObject', width: 512, height: 512 })
    );
    jsonLdNode(jsonLd.nodes, 'WebSite', pathname);
  } else if (unprefixed === '/events') {
    const list = jsonLdNode(jsonLd.nodes, 'ItemList', pathname);
    const listItems = Array.isArray(list['itemListElement'])
      ? (list['itemListElement'] as JsonObject[])
      : [];
    expect(listItems.length, `${pathname} listed events`).toBeGreaterThan(0);
    const eventObjects = listItems.map((item) => item['item'] as JsonObject);
    for (const event of eventObjects) {
      expect(event['@type'], `${pathname} ItemList item type`).toBe('Event');
      expect(event['image'], `${pathname} Event image`).toBeTruthy();
    }
    const fixtureEvent = eventObjects.find(
      (event) =>
        event['url'] === `${audit.origin}${LANG_INFO[lang].prefix}/events/${upcomingId}`
    );
    expect(fixtureEvent, `${pathname} ItemList includes the upcoming fixture`).toBeTruthy();
    expect(fixtureEvent?.['image'], `${pathname} generated event image is ImageObject`).toEqual({
      '@type': 'ImageObject',
      url: expect.stringMatching(
        new RegExp(`^${escapeRegExp(audit.origin)}/og/events/${upcomingId}/${lang}(\\?.*)?$`)
      ),
      width: 1200,
      height: 630,
    });
    expect(JSON.stringify(jsonLd), `${pathname} excludes cancelled fixture`).not.toContain(
      cancelledId
    );
  } else if (unprefixed === '/about') {
    jsonLdNode(jsonLd.nodes, 'Organization', pathname);
    jsonLdNode(jsonLd.nodes, 'AboutPage', pathname);
    jsonLdNode(jsonLd.nodes, 'BreadcrumbList', pathname);
  } else if (unprefixed === '/contact') {
    jsonLdNode(jsonLd.nodes, 'Organization', pathname);
    jsonLdNode(jsonLd.nodes, 'ContactPage', pathname);
    jsonLdNode(jsonLd.nodes, 'BreadcrumbList', pathname);
  } else if (
    unprefixed === '/privacy' ||
    unprefixed === '/guidelines' ||
    unprefixed === '/account-deletion'
  ) {
    // Legal pages carry no structured-data graph; any script still parses above.
  } else if (unprefixed === '/guides') {
    const page = jsonLdNode(jsonLd.nodes, 'CollectionPage', pathname);
    expect(page['publisher'], `${pathname} page publisher`).toEqual({
      '@id': `${audit.origin}/#organization`,
    });
    expect(page['primaryImageOfPage'], `${pathname} guides index image`).toEqual({
      '@type': 'ImageObject',
      url: `${audit.origin}/og/guides/${lang}`,
      width: 1200,
      height: 630,
    });
    const list = jsonLdNode(jsonLd.nodes, 'ItemList', pathname);
    expect(list['numberOfItems'], `${pathname} guide count`).toBe(GUIDE_SLUGS.length);
    expect(entry.lastmod, `${pathname} guides index lastmod`).toBe(
      new Date(GUIDES_INDEX_UPDATED_AT).toISOString()
    );
  } else if (unprefixed.startsWith('/guides/')) {
    const slug = unprefixed.slice('/guides/'.length) as GuideSlug;
    const dates = guideDates(slug);
    const article = jsonLdNode(jsonLd.nodes, 'Article', pathname);
    expect(article['datePublished'], `${pathname} datePublished`).toBe(dates.publishedAt);
    expect(article['dateModified'], `${pathname} dateModified`).toBe(dates.updatedAt);
    expect(article['image'], `${pathname} Article image`).toEqual({
      '@type': 'ImageObject',
      url: `${audit.origin}/og/guides/${slug}/${lang}`,
      width: 1200,
      height: 630,
    });
    expect(getMeta('article:published_time'), `${pathname} OG published`).toBe(dates.publishedAt);
    expect(getMeta('article:modified_time'), `${pathname} OG modified`).toBe(dates.updatedAt);
    const timeValues = [
      ...withoutScripts.matchAll(/<time\b[^>]*\bdatetime="([^"]+)"/gi),
    ].map((match) => match[1]);
    expect(timeValues, `${pathname} byline dates`).toEqual(
      expect.arrayContaining([dates.publishedAt, dates.updatedAt])
    );
    expect(entry.lastmod, `${pathname} guide lastmod`).toBe(
      new Date(dates.updatedAt).toISOString()
    );
  } else if (unprefixed.startsWith('/cities/')) {
    const slug = unprefixed.slice('/cities/'.length);
    const page = jsonLdNode(jsonLd.nodes, 'CollectionPage', pathname);
    expect(page['publisher'], `${pathname} city publisher`).toEqual({
      '@id': `${audit.origin}/#organization`,
    });
    expect(page['primaryImageOfPage'], `${pathname} city image`).toEqual({
      '@type': 'ImageObject',
      url: `${audit.origin}/og/cities/${slug}/${lang}`,
      width: 1200,
      height: 630,
    });
    jsonLdNode(jsonLd.nodes, 'BreadcrumbList', pathname);
  }
}

async function auditEventHtml(
  audit: ImageAudit,
  pathname: string,
  html: string,
  alternates: Record<string, string>,
  options: { expectedRobots?: string; expectEvent: boolean; fixtureId?: string }
): Promise<PageAuditResult> {
  const core = await auditPageCore(audit, pathname, html, alternates, {
    staticPage: false,
    expectedRobots: options.expectedRobots,
  });
  expect(unprefixedPath(pathname), `${pathname} event path`).toMatch(/^\/events\/[^/]+$/);
  const organization = jsonLdNode(core.jsonLd.nodes, 'Organization', pathname);
  expect(organization['@id'], `${pathname} Organization @id`).toBe(
    `${audit.origin}/#organization`
  );

  if (options.expectEvent) {
    const event = jsonLdNode(core.jsonLd.nodes, 'Event', pathname);
    jsonLdNode(core.jsonLd.nodes, 'BreadcrumbList', pathname);
    expect(event['url'], `${pathname} Event url`).toBe(`${audit.origin}${pathname}`);
    const image = event['image'];
    if (typeof image === 'string') {
      expect(image, `${pathname} Event image string`).toMatch(/^https?:\/\//);
    } else {
      expect(image, `${pathname} generated Event image`).toEqual(
        expect.objectContaining({ '@type': 'ImageObject', width: 1200, height: 630 })
      );
    }
    if (options.fixtureId) {
      const id = options.fixtureId;
      expect(image, `${pathname} fixture Event ImageObject`).toEqual({
        '@type': 'ImageObject',
        url: expect.stringMatching(
          new RegExp(`^${escapeRegExp(audit.origin)}/og/events/${id}/${core.lang}(\\?.*)?$`)
        ),
        width: 1200,
        height: 630,
      });
    }
  } else {
    expect(
      core.jsonLd.nodes.some((node) => node['@type'] === 'Event'),
      `${pathname} has no Event node`
    ).toBe(false);
    jsonLdNode(core.jsonLd.nodes, 'BreadcrumbList', pathname);
  }
  return core;
}

/** Windows clipboard reads return CRLF even when the copied text used LF. */
function plainText(value: string): string {
  return value.replace(/\r\n/g, '\n');
}

async function stubNativeShare(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const calls: SharedCall[] = [];
    (window as unknown as { __pwShareCalls: SharedCall[] }).__pwShareCalls = calls;
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: SharedCall) => {
        calls.push(data);
      },
    });
  });
}

async function sharedCalls(page: Page): Promise<SharedCall[]> {
  return page.evaluate(
    () => (window as unknown as { __pwShareCalls?: SharedCall[] }).__pwShareCalls ?? []
  );
}

async function jsonLdGraph(page: Page): Promise<Array<Record<string, unknown>>> {
  const raw = await page.locator('script[type="application/ld+json"]').first().textContent();
  const data = JSON.parse(raw ?? '{}') as { '@graph'?: Array<Record<string, unknown>> };
  return data['@graph'] ?? [];
}

// The full audit reads the live sitemap; running it beside another test that
// creates and cancels an event makes the sitemap and event pages race.
test.describe.configure({ mode: 'serial' });

test('guide and city pages expose cards, structured data, captions and native share', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await stubNativeShare(page);

  await page.goto('/en/guides/fika-planning');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(
    page.locator('link[rel="alternate"][type="application/atom+xml"][href="/en/feed.xml"]')
  ).toHaveCount(1);
  await expect(
    page.locator('a[type="application/atom+xml"][href="/en/feed.xml"]').first()
  ).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    /\/og\/guides\/fika-planning\/en$/
  );

  const article = (await jsonLdGraph(page)).find((node) => node['@type'] === 'Article');
  expect(article?.image).toEqual({
    '@type': 'ImageObject',
    url: `${ORIGIN}/og/guides/fika-planning/en`,
    width: 1200,
    height: 630,
  });
  const guideCard = await request.get(`${ORIGIN}/og/guides/fika-planning/en`);
  expect(guideCard.status()).toBe(200);
  expect(guideCard.headers()['content-type']).toContain('image/png');

  const guideShare = page.getByRole('region', { name: 'Share this guide' });
  await expect(guideShare.locator('p[lang]')).toHaveCount(3);
  const englishGroup = guideShare.getByRole('group', { name: 'English' });
  const captionText = (await englishGroup.locator('p').textContent()) ?? '';
  expect(captionText).toContain(`${ORIGIN}/en/guides/fika-planning`);
  await englishGroup.getByRole('button', { name: 'Copy caption: English' }).click();
  await expect(englishGroup.getByRole('status')).toHaveText('Copied');
  expect(plainText(await page.evaluate(() => navigator.clipboard.readText()))).toBe(
    plainText(captionText)
  );

  await guideShare.getByRole('button', { name: 'Share…' }).click();
  await expect.poll(async () => (await sharedCalls(page)).length).toBe(1);
  const [guideShareCall] = await sharedCalls(page);
  expect(guideShareCall?.url).toBe(
    `${ORIGIN}/en/guides/fika-planning?utm_source=native&utm_medium=share`
  );
  expect(guideShareCall?.title).toBe(GUIDE_COPY['fika-planning'].en.metaTitle);

  await page.goto('/sv/cities/stockholm');
  await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
  await expect(
    page.locator('link[rel="alternate"][type="application/atom+xml"][href="/sv/feed.xml"]')
  ).toHaveCount(1);
  await expect(
    page.locator(
      'link[rel="alternate"][type="application/atom+xml"][href$="/sv/cities/stockholm/feed.xml"]'
    )
  ).toHaveCount(1);
  await expect(
    page.locator('a[type="application/atom+xml"][href="/sv/cities/stockholm/feed.xml"]')
  ).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    /\/og\/cities\/stockholm\/sv$/
  );

  const collectionPage = (await jsonLdGraph(page)).find(
    (node) => node['@type'] === 'CollectionPage'
  );
  expect(collectionPage?.primaryImageOfPage).toEqual({
    '@type': 'ImageObject',
    url: `${ORIGIN}/og/cities/stockholm/sv`,
    width: 1200,
    height: 630,
  });
  const cityCard = await request.get(`${ORIGIN}/og/cities/stockholm/sv`);
  expect(cityCard.status()).toBe(200);
  expect(cityCard.headers()['content-type']).toContain('image/png');

  const cityShare = page.getByRole('region', { name: 'Dela stadsguiden' });
  await expect(cityShare.locator('p[lang]')).toHaveCount(3);
  const swedishGroup = cityShare.getByRole('group', { name: 'Svenska' });
  const swedishCaption = (await swedishGroup.locator('p').textContent()) ?? '';
  expect(swedishCaption).toContain(`${ORIGIN}/sv/cities/stockholm`);
  await swedishGroup.getByRole('button', { name: 'Kopiera text: Svenska' }).click();
  await expect(swedishGroup.getByRole('status')).toHaveText('Kopierad');
  expect(plainText(await page.evaluate(() => navigator.clipboard.readText()))).toBe(
    plainText(swedishCaption)
  );
});

test('a public event page shares its generated card and caption, and downloads a localized calendar link', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await register(request, 'Public SEO host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);

    const title = `Public SEO fika ${Date.now()}`;
    const startsAt = new Date(Date.now() + 30 * 60 * 1000);
    const event = await createEventFixture(request, host, title, {
      startsAt: startsAt.toISOString(),
      endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000).toISOString(),
    });

    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await stubNativeShare(page);
    await page.goto(`/en/events/${event.id}`);
    await expect(page.locator('h1')).toContainText(title);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      new RegExp(`/og/events/${event.id}/en(\\?v=[^"]*)?$`)
    );

    const eventNode = (await jsonLdGraph(page)).find((node) => node['@type'] === 'Event');
    expect(eventNode?.image).toEqual({
      '@type': 'ImageObject',
      url: expect.stringMatching(
        new RegExp(
          `^${escapeRegExp(ORIGIN)}/og/events/${event.id}/en(\\?v=.*)?$`
        )
      ),
      width: 1200,
      height: 630,
    });

    const share = page.getByRole('region', { name: 'Share this event' });
    await expect(share.locator('p[lang]')).toHaveCount(3);
    const englishGroup = share.getByRole('group', { name: 'English' });
    const caption = (await englishGroup.locator('p').textContent()) ?? '';
    expect(caption).toContain(title);
    expect(caption).toContain(`${ORIGIN}/en/events/${event.id}`);
    await englishGroup.getByRole('button', { name: 'Copy caption: English' }).click();
    await expect(englishGroup.getByRole('status')).toHaveText('Copied');
    expect(plainText(await page.evaluate(() => navigator.clipboard.readText()))).toBe(
      plainText(caption)
    );

    await share.getByRole('button', { name: 'Share…' }).click();
    await expect.poll(async () => (await sharedCalls(page)).length).toBe(1);
    const [eventShareCall] = await sharedCalls(page);
    expect(eventShareCall?.url).toBe(
      `${ORIGIN}/en/events/${event.id}?utm_source=native&utm_medium=share`
    );
    expect(eventShareCall?.title).toBe(title);

    const calendarResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === `/api/v1/events/${event.id}/calendar.ics` &&
        url.searchParams.get('lang') === 'en'
      );
    });
    await page.getByRole('button', { name: 'Add to calendar (ICS)' }).click();
    const answer = await calendarResponse;
    expect(answer.status()).toBe(200);
    expect(answer.headers()['content-type']).toContain('text/calendar');
    expect(await answer.text()).toContain(`URL:${ORIGIN}/en/events/${event.id}`);

    const feed = await request.get(`${ORIGIN}/en/feed.xml`);
    expect(feed.status()).toBe(200);
    expect(await feed.text()).toContain(`<id>${ORIGIN}/en/events/${event.id}</id>`);

    // The compact in-app share row now offers the same current-language caption
    // to guests, so this check does not depend on the session transport.
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    await card.getByRole('link', { name: title, exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const row = dialog.getByRole('region', { name: 'Share this event' });
    await row.getByRole('button', { name: 'Copy caption' }).click();
    await expect(row.getByRole('status')).toHaveText('Copied');
    const rowCaption = plainText(await page.evaluate(() => navigator.clipboard.readText()));
    expect(rowCaption).toContain(title);
    expect(rowCaption).toContain(`${ORIGIN}/en/events/${event.id}`);
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('full local SEO check covers every static URL, event pages, feeds, manifest, robots and 404s', async ({
  request,
}) => {
  test.setTimeout(240_000);
  const origin = ORIGIN;
  const accounts: Account[] = [];
  const eventIds: string[] = [];
  let host: Account | null = null;

  try {
    host = await register(request, 'Full SEO audit host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the audit host is verified').toBe(true);

    const stamp = Date.now();
    const upcoming = await createEventFixture(request, host, `SEO audit upcoming ${stamp}`, {
      startsAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      endsAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
    });
    eventIds.push(upcoming.id);
    const cancelled = await createEventFixture(request, host, `SEO audit cancelled ${stamp}`, {
      startsAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
      endsAt: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
    });
    eventIds.push(cancelled.id);
    const cancelResponse = await request.delete(`${API}/events/${cancelled.id}`, {
      headers: bearer(host),
    });
    expect(cancelResponse.status(), 'the host cancels the audit fixture').toBe(200);

    // robots.txt keeps the site crawlable and points at the sitemap.
    const robotsResponse = await request.get(`${origin}/robots.txt`);
    expect(robotsResponse.status(), 'GET /robots.txt').toBe(200);
    expect(robotsResponse.headers()['content-type'] ?? '').toContain('text/plain');
    const robotsTxt = await robotsResponse.text();
    expect(robotsTxt).toContain('User-Agent: *');
    expect(robotsTxt).toContain('Allow: /');
    expect(robotsTxt).toContain(`Host: ${origin}`);
    expect(robotsTxt).toContain(`Sitemap: ${origin}/sitemap.xml`);
    expect(robotsTxt).not.toMatch(/^Disallow:\s*\/\s*$/m);

    // Manifest, manifest icons and the icons advertised in the HTML head.
    const manifestResponse = await request.get(`${origin}/manifest.webmanifest`);
    expect(manifestResponse.status(), 'GET /manifest.webmanifest').toBe(200);
    expect(manifestResponse.headers()['content-type'] ?? '').toMatch(/manifest\+json|json/);
    const manifest = (await manifestResponse.json()) as {
      name?: string;
      short_name?: string;
      start_url?: string;
      display?: string;
      theme_color?: string;
      background_color?: string;
      icons?: Array<{ src?: string; sizes?: string; type?: string }>;
    };
    expect(manifest.name).toContain('Tillsamanas');
    expect(manifest.short_name).toBe('Tillsamanas');
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBeTruthy();
    expect(manifest.background_color).toBeTruthy();
    expect(manifest.icons?.map((icon) => icon.sizes)).toEqual(
      expect.arrayContaining(['192x192', '512x512'])
    );
    for (const icon of manifest.icons ?? []) {
      expect(icon.src, 'manifest icon src').toBeTruthy();
      expect(icon.type, 'manifest icon type').toBe('image/png');
      const iconResponse = await request.get(`${origin}${icon.src}`);
      expect(iconResponse.status(), `GET manifest icon ${icon.src}`).toBe(200);
      expect(iconResponse.headers()['content-type'] ?? '').toContain('image/png');
    }
    for (const icon of EXPECTED_HEAD_ICONS) {
      const iconResponse = await request.get(`${origin}${icon}`);
      expect(iconResponse.status(), `GET head icon ${icon}`).toBe(200);
      expect(iconResponse.headers()['content-type'] ?? '', `content-type ${icon}`).toMatch(
        /^image\//
      );
    }

    // Sitemap: all static URLs, alternates, real dates and event rows.
    const sitemapResponse = await request.get(`${origin}/sitemap.xml`);
    expect(sitemapResponse.status(), 'GET /sitemap.xml').toBe(200);
    expect(sitemapResponse.headers()['content-type'] ?? '').toContain('xml');
    const sitemapXml = await sitemapResponse.text();
    expect(sitemapXml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    const entries = parseSitemap(sitemapXml);
    expect(new Set(entries.map((entry) => entry.loc)).size, 'unique sitemap URLs').toBe(
      entries.length
    );

    const expectedStaticPaths = staticPaths();
    const eventPathPattern = /^\/events\/[^/]+$/;
    const staticEntries = entries.filter((entry) => expectedStaticPaths.includes(entry.path));
    const unexpectedEntries = entries.filter(
      (entry) =>
        !expectedStaticPaths.includes(entry.path) &&
        !eventPathPattern.test(unprefixedPath(entry.path))
    );
    expect(unexpectedEntries.map((entry) => entry.path), 'sitemap has no unexpected URLs').toEqual(
      []
    );
    expect(staticEntries, 'sitemap static URL count').toHaveLength(expectedStaticPaths.length);
    expect(staticEntries.map((entry) => entry.path).sort()).toEqual(
      [...expectedStaticPaths].sort()
    );
    const guidesIndexDate = new Date(GUIDES_INDEX_UPDATED_AT).toISOString();
    for (const entry of staticEntries) {
      const unprefixed = unprefixedPath(entry.path);
      expect(entry.loc, `${entry.path} sitemap loc`).toBe(
        absolutePageUrl(origin, entry.path)
      );
      expect(entry.alternates, `${entry.path} sitemap alternates`).toEqual(
        expectedAlternates(origin, entry.path)
      );
      expect(entry.alternates['x-default'], `${entry.path} x-default`).toBe(
        entry.alternates.fa
      );
      if (unprefixed === '/guides') {
        expect(entry.lastmod, `${entry.path} guides index lastmod`).toBe(guidesIndexDate);
      } else if (unprefixed.startsWith('/guides/')) {
        const slug = unprefixed.slice('/guides/'.length) as GuideSlug;
        expect(entry.lastmod, `${entry.path} guide lastmod`).toBe(
          new Date(guideDates(slug).updatedAt).toISOString()
        );
      } else {
        expect(entry.lastmod, `${entry.path} has no fake lastmod`).toBeNull();
      }
    }

    const eventEntries = entries.filter((entry) =>
      eventPathPattern.test(unprefixedPath(entry.path))
    );
    expect(eventEntries.length, 'sitemap event rows').toBeGreaterThanOrEqual(3);
    expect(eventEntries.length % 3, 'three localized URLs per event').toBe(0);
    expect(
      entries.some((entry) => entry.path.includes(cancelled.id)),
      'cancelled event is not in the sitemap'
    ).toBe(false);
    for (const lang of Object.keys(LANG_INFO) as SeoLang[]) {
      const path = `${LANG_INFO[lang].prefix}/events/${upcoming.id}`;
      expect(entries.some((entry) => entry.path === path), `sitemap has ${path}`).toBe(true);
    }
    for (const entry of eventEntries) {
      expect(entry.loc, `${entry.path} event loc`).toBe(`${origin}${entry.path}`);
      expect(entry.alternates, `${entry.path} event alternates`).toEqual(
        expectedAlternates(origin, entry.path)
      );
      expect(entry.alternates['x-default'], `${entry.path} event x-default`).toBe(
        entry.alternates.fa
      );
      if (entry.lastmod !== null) {
        expect(Number.isNaN(Date.parse(entry.lastmod)), `${entry.path} valid lastmod`).toBe(false);
      }
    }

    // Every static URL: one H1, canonical/hreflang, cards, JSON-LD and images.
    const audit: ImageAudit = { request, origin, images: new Map() };
    const linked = new Set<string>();
    for (const entry of staticEntries) {
      const response = await request.get(`${origin}${entry.path}`);
      expect(response.status(), `GET ${entry.path}`).toBe(200);
      expect(response.headers()['content-type'] ?? '', `content-type ${entry.path}`).toContain(
        'text/html'
      );
      const html = await response.text();
      for (const href of internalAnchors(html, origin)) linked.add(href);
      await auditStaticHtml(audit, entry.path, html, entry, upcoming.id, cancelled.id);
    }

    // Every sitemap event page: local card, Event JSON-LD and breadcrumb.
    for (const entry of eventEntries) {
      const response = await request.get(`${origin}${entry.path}`);
      expect(response.status(), `GET ${entry.path}`).toBe(200);
      expect(response.headers()['content-type'] ?? '', `content-type ${entry.path}`).toContain(
        'text/html'
      );
      const html = await response.text();
      for (const href of internalAnchors(html, origin)) linked.add(href);
      try {
        await auditEventHtml(audit, entry.path, html, entry.alternates, {
          expectEvent: true,
          ...(entry.path.includes(upcoming.id) ? { fixtureId: upcoming.id } : {}),
        });
      } catch (error) {
        // Another spec running in parallel can cancel one of its own events
        // between our sitemap snapshot and this fetch. Only tolerate that when
        // a fresh sitemap no longer lists the event; our fixture always fails.
        if (!entry.path.includes(upcoming.id)) {
          const freshResponse = await request.get(`${origin}/sitemap.xml`);
          const freshPaths = new Set(
            parseSitemap(await freshResponse.text()).map((item) => item.path)
          );
          if (!freshPaths.has(entry.path)) continue;
        }
        throw error;
      }
    }

    // Cancelled event pages stay 200 with content and breadcrumbs, but noindex
    // and no Event node.
    const cancelledCopy: Record<SeoLang, string> = {
      fa: 'میزبان این رویداد را لغو کرده است',
      sv: 'Värden har ställt in det här evenemanget',
      en: 'The host cancelled this event',
    };
    const relatedCopy: Record<SeoLang, string> = {
      fa: 'رویدادهای پیش‌روی مرتبط',
      sv: 'Relaterade kommande evenemang',
      en: 'Related upcoming events',
    };
    for (const lang of Object.keys(LANG_INFO) as SeoLang[]) {
      const pathname = `${LANG_INFO[lang].prefix}/events/${cancelled.id}`;
      const response = await request.get(`${origin}${pathname}`);
      expect(response.status(), `GET ${pathname}`).toBe(200);
      const html = await response.text();
      for (const href of internalAnchors(html, origin)) linked.add(href);
      const core = await auditEventHtml(
        audit,
        pathname,
        html,
        expectedAlternates(origin, pathname),
        { expectedRobots: 'noindex, follow', expectEvent: false }
      );
      const text = stripTags(core.withoutScripts);
      expect(text, `${pathname} keeps the cancelled notice`).toContain(cancelledCopy[lang]);
      expect(text, `${pathname} keeps the event title`).toContain(cancelled.title);
      expect(text, `${pathname} keeps related upcoming events`).toContain(relatedCopy[lang]);
      expect(
        core.withoutScripts,
        `${pathname} links a related upcoming event`
      ).toContain(`/events/${upcoming.id}`);
    }

    // Crawl every internal <a> target from the static pages and event pages:
    // each must answer 200 without a redirect chain, and every guide and city
    // hub must be reachable from the crawled pages in all three languages.
    const reachable = new Set([...linked].map((href) => href.split('?')[0]));
    for (const lang of Object.keys(LANG_INFO) as SeoLang[]) {
      const prefix = LANG_INFO[lang].prefix;
      for (const slug of GUIDE_SLUGS) {
        expect(
          reachable.has(`${prefix}${guidePath(slug)}`),
          `linked guide ${prefix}${guidePath(slug)}`
        ).toBe(true);
      }
      for (const hub of CITY_HUBS) {
        expect(
          reachable.has(`${prefix}/cities/${hub.slug}`),
          `linked city hub ${prefix}/cities/${hub.slug}`
        ).toBe(true);
      }
    }
    for (const href of linked) {
      const response = await request.get(`${origin}${href}`, { maxRedirects: 0 });
      expect(response.status(), `crawled link ${href}`).toBe(200);
    }

    // All three feeds list the upcoming fixture with category + city tags and
    // exclude the cancelled fixture.
    const feedCases = [
      ['fa', '/feed.xml', '/events', 'فیکا و کافه'],
      ['sv', '/sv/feed.xml', '/sv/events', 'Fika &amp; Kaffe'],
      ['en', '/en/feed.xml', '/en/events', 'Fika &amp; Coffee'],
    ] as const;
    for (const [lang, feedPath, eventsPath, fikaLabel] of feedCases) {
      const response = await request.get(`${origin}${feedPath}`);
      expect(response.status(), `GET ${feedPath}`).toBe(200);
      expect(response.headers()['content-type'] ?? '').toContain('application/atom+xml');
      expect(response.headers()['cache-control'] ?? '').toContain('max-age=300');
      const xml = await response.text();
      expect(xml).toContain(`<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${lang}">`);
      expect(xml).toContain(
        `<link rel="self" type="application/atom+xml" href="${origin}${feedPath}"/>`
      );
      expect(xml).toContain(
        `<link rel="alternate" type="text/html" href="${origin}${eventsPath}"/>`
      );
      expect(xml).toContain('<author>');
      const feedEntries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(
        (match) => match[1]
      );
      const fixtureEntry = feedEntries.find((entry) =>
        entry.includes(`/events/${upcoming.id}<`)
      );
      expect(fixtureEntry, `${feedPath} lists the upcoming fixture`).toBeTruthy();
      expect(fixtureEntry, `${feedPath} category tag`).toContain(
        `<category term="FIKA" label="${fikaLabel}"/>`
      );
      expect(fixtureEntry, `${feedPath} city tag`).toContain('<category term="Stockholm"/>');
      expect(xml, `${feedPath} excludes cancelled fixture`).not.toContain(
        `/events/${cancelled.id}<`
      );
      for (const entry of feedEntries) {
        expect(entry, `${feedPath} entry has a category and label`).toMatch(
          /<category term="[A-Z_]+" label="[^"]+"\/>/
        );
      }
    }

    // City-filtered Atom feeds list the Stockholm fixture, link back to the
    // hub and stay localized; unknown cities and locales stay 404.
    const cityFeedCases = [
      ['fa', '/cities/stockholm/feed.xml', '/cities/stockholm'],
      ['sv', '/sv/cities/stockholm/feed.xml', '/sv/cities/stockholm'],
      ['en', '/en/cities/stockholm/feed.xml', '/en/cities/stockholm'],
    ] as const;
    for (const [lang, feedPath, hubPath] of cityFeedCases) {
      const response = await request.get(`${origin}${feedPath}`);
      expect(response.status(), `GET ${feedPath}`).toBe(200);
      expect(response.headers()['content-type'] ?? '').toContain('application/atom+xml');
      const xml = await response.text();
      expect(xml).toContain(`<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${lang}">`);
      expect(xml).toContain(
        `<link rel="self" type="application/atom+xml" href="${origin}${feedPath}"/>`
      );
      expect(xml).toContain(
        `<link rel="alternate" type="text/html" href="${origin}${hubPath}"/>`
      );
      expect(xml).toContain(`/events/${upcoming.id}<`);
      expect(xml).not.toContain(`/events/${cancelled.id}<`);
    }
    for (const badPath of ['/cities/paris/feed.xml', '/de/cities/stockholm/feed.xml']) {
      const response = await request.get(`${origin}${badPath}`);
      expect(response.status(), `GET ${badPath}`).toBe(404);
    }

    // Localized 404s keep the address language, one H1 and noindex.
    const notFoundCases = [
      ['/en/seo-not-found', 'en', 'This page is not on our calendar', '/en', '/en/events'],
      [
        '/sv/seo-not-found',
        'sv',
        'Den här sidan finns inte i vår kalender',
        '/sv',
        '/sv/events',
      ],
      ['/seo-not-found', 'fa', 'این صفحه در تقویم ما نیست', '/', '/events'],
      [
        '/en/events/seo-not-found',
        'en',
        'This page is not on our calendar',
        '/en',
        '/en/events',
      ],
    ] as const;
    for (const [pathname, lang, heading, home, eventsPath] of notFoundCases) {
      const response = await request.get(`${origin}${pathname}`);
      expect(response.status(), `404 ${pathname}`).toBe(404);
      expect(response.headers()['content-type'] ?? '', `content-type ${pathname}`).toContain(
        'text/html'
      );
      const html = await response.text();
      const htmlAttrs = parseAttributes(/<html\b[^>]*>/i.exec(html)?.[0] ?? '');
      expect(htmlAttrs.lang, `${pathname} 404 lang`).toBe(lang);
      expect(htmlAttrs.dir, `${pathname} 404 dir`).toBe(LANG_INFO[lang].dir);
      const withoutScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
      const h1s = [...withoutScripts.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
      expect(h1s, `${pathname} 404 H1`).toHaveLength(1);
      expect(stripTags(h1s[0][1]), `${pathname} 404 heading`).toBe(heading);
      const { links, getMeta } = parseHead(html);
      expect(getMeta('robots', 'name'), `${pathname} 404 robots`).toBe('noindex, nofollow');
      const anchors = [...withoutScripts.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(
        (match) => parseAttributes(match[0])
      );
      expect(anchors.some((anchor) => anchor.href === home), `${pathname} home link`).toBe(true);
      expect(
        anchors.some((anchor) => anchor.href === eventsPath),
        `${pathname} events link`
      ).toBe(true);
      expect(linksByRel(links, 'canonical'), `${pathname} 404 has no canonical`).toHaveLength(0);
    }

    // Auth screens stay noindex and out of the sitemap.
    const sitemapPaths = new Set(entries.map((entry) => entry.path));
    for (const [pathname, lang] of [
      ['/auth/login', 'fa'],
      ['/sv/auth/login', 'sv'],
      ['/en/auth/login', 'en'],
    ] as const) {
      const response = await request.get(`${origin}${pathname}`);
      expect(response.status(), `GET ${pathname}`).toBe(200);
      const html = await response.text();
      const { links, getMeta } = parseHead(html);
      expect(getMeta('robots', 'name'), `${pathname} robots`).toBe('noindex, nofollow');
      expect(linksByRel(links, 'canonical')[0]?.href, `${pathname} canonical`).toBe(
        `${origin}${pathname}`
      );
      expect(linksByRel(links, 'alternate').some((link) => link.hreflang === lang)).toBe(true);
      expect(sitemapPaths.has(pathname), `${pathname} is not in the sitemap`).toBe(false);
    }
  } finally {
    if (host) {
      for (const id of eventIds) {
        try {
          await request.delete(`${API}/events/${id}`, { headers: bearer(host) });
        } catch {
          // Best-effort cleanup so cancelled fixtures do not keep listing.
        }
      }
    }
    await deleteAccounts(request, accounts);
  }
});

test('serves three Atom feeds, guide sitemap dates and the IndexNow key file', async ({
  request,
}) => {
  test.setTimeout(60_000);

  for (const [path, lang, eventsPath] of [
    ['/feed.xml', 'fa', '/events'],
    ['/sv/feed.xml', 'sv', '/sv/events'],
    ['/en/feed.xml', 'en', '/en/events'],
  ] as const) {
    const response = await request.get(`${ORIGIN}${path}`);
    expect(response.status(), `GET ${path}`).toBe(200);
    expect(response.headers()['content-type']).toContain('application/atom+xml');
    expect(response.headers()['cache-control']).toContain('max-age=300');
    const xml = await response.text();
    expect(xml).toContain(`<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${lang}">`);
    expect(xml).toContain(
      `<link rel="self" type="application/atom+xml" href="${ORIGIN}${path}"/>`
    );
    expect(xml).toContain(
      `<link rel="alternate" type="text/html" href="${ORIGIN}${eventsPath}"/>`
    );
    expect(xml).toContain('<author>');
    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(
      (match) => match[1]
    );
    for (const entry of entries) {
      expect(entry, `${path} entry has category and label`).toMatch(
        /<category term="[A-Z_]+" label="[^"]+"\/>/
      );
    }
  }

  const sitemapResponse = await request.get(`${ORIGIN}/sitemap.xml`);
  expect(sitemapResponse.status()).toBe(200);
  const blocks = (await sitemapResponse.text()).split('<url>').slice(1);
  const blockFor = (path: string) =>
    blocks.find((block) =>
      block.includes(`<loc>${path === '/' ? ORIGIN : `${ORIGIN}${path}`}</loc>`)
    ) ?? '';
  const guideDate = new Date(guideDates('fika-planning').updatedAt).toISOString();
  const updatedGuideDate = new Date(guideDates('student-life-sweden').updatedAt).toISOString();
  const guidesIndexDate = new Date(GUIDES_INDEX_UPDATED_AT).toISOString();
  expect(guideDate).toBe('2026-12-24T00:00:00.000Z');
  expect(updatedGuideDate).toBe('2026-12-24T00:00:00.000Z');
  expect(guidesIndexDate).toBe('2026-12-25T00:00:00.000Z');
  expect(blockFor('/guides/fika-planning')).toContain(`<lastmod>${guideDate}</lastmod>`);
  expect(blockFor('/guides/student-life-sweden')).toContain(
    `<lastmod>${updatedGuideDate}</lastmod>`
  );
  expect(blockFor('/guides')).toContain(`<lastmod>${guidesIndexDate}</lastmod>`);
  expect(blockFor('/sv/guides')).toContain(`<lastmod>${guidesIndexDate}</lastmod>`);
  expect(blockFor('/')).not.toBe('');
  expect(blockFor('/')).not.toContain('<lastmod>');
  expect(blockFor('/cities/stockholm')).not.toContain('<lastmod>');

  const keyResponse = await request.get(`${ORIGIN}/${E2E_INDEXNOW_KEY}.txt`);
  expect(keyResponse.status()).toBe(200);
  expect(keyResponse.headers()['content-type']).toContain('text/plain');
  expect(keyResponse.headers()['cache-control']).toContain('public, max-age=3600');
  expect(await keyResponse.text()).toBe(E2E_INDEXNOW_KEY);

  const wrongKey = await request.get(`${ORIGIN}/wrong-indexnow-key.txt`);
  expect(wrongKey.status()).toBe(404);
  const direct = await request.get(`${ORIGIN}/indexnow-key?key=${E2E_INDEXNOW_KEY}`);
  expect(direct.status()).toBe(404);
});

test('the event feeds answer a no-store 503 when the API is unreachable', async ({
  request,
}) => {
  test.setTimeout(120_000);
  const server = await startFeedFailureServer();
  try {
    let ready = false;
    const deadline = Date.now() + 45_000;
    while (Date.now() < deadline) {
      try {
        const probe = await request.get(`${server.url}/robots.txt`, { timeout: 1000 });
        if (probe.status() === 200) {
          ready = true;
          break;
        }
      } catch {
        // The child server is still starting or not listening yet.
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    expect(ready, `failure server started: ${server.getStderr()}`).toBe(true);

    for (const feedPath of [
      '/feed.xml',
      '/sv/feed.xml',
      '/en/feed.xml',
      '/cities/stockholm/feed.xml',
      '/sv/cities/stockholm/feed.xml',
      '/en/cities/stockholm/feed.xml',
    ]) {
      const response = await request.get(`${server.url}${feedPath}`);
      expect(response.status(), `GET ${feedPath} with a dead API`).toBe(503);
      expect(response.headers()['content-type'] ?? '').toContain('text/plain');
      expect(response.headers()['cache-control']).toBe('no-store');
      expect(await response.text()).toBe('Event feed temporarily unavailable');
    }
  } finally {
    await server.stop();
  }
});

test('throttled mobile smoke measures FCP, LCP and CLS on landings, events list and an event page', async ({
  browser,
  request,
}) => {
  test.setTimeout(240_000);
  const accounts: Account[] = [];
  let host: Account | null = null;
  let eventId: string | null = null;
  let context: Awaited<ReturnType<typeof browser.newContext>> | null = null;
  try {
    host = await register(request, 'Perf smoke host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the perf host is verified').toBe(true);
    const event = await createEventFixture(
      request,
      host,
      `Perf smoke event ${Date.now()}`,
      {
        startsAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
        endsAt: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
      }
    );
    eventId = event.id;

    context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const client = await context.newCDPSession(page);
    await client.send('Network.enable');
    await client.send('Network.setCacheDisabled', { cacheDisabled: true });
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript(() => {
      const metrics = { fcp: 0, lcp: 0, cls: 0 };
      (window as unknown as { __perfMetrics: typeof metrics }).__perfMetrics = metrics;
      try {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.entryType === 'paint' && entry.name === 'first-contentful-paint') {
              metrics.fcp = entry.startTime;
            }
          }
        }).observe({ type: 'paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) metrics.lcp = entry.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & {
              hadRecentInput?: boolean;
              value?: number;
            };
            if (!shift.hadRecentInput) metrics.cls += shift.value ?? 0;
          }
        }).observe({ type: 'layout-shift', buffered: true });
      } catch {
        // Older engines without a metric entry simply keep the zero default.
      }
    });

    const cases = [
      ['fa landing', '/'],
      ['sv landing', '/sv'],
      ['en landing', '/en'],
      ['events list', '/en/events'],
      ['event page', `/en/events/${eventId}`],
    ] as const;
    for (const [label, pathname] of cases) {
      await page.goto(`${ORIGIN}${pathname}`, { waitUntil: 'load', timeout: 45_000 });
      await page.waitForTimeout(1200);
      const read = () =>
        page.evaluate(
          () =>
            (window as unknown as {
              __perfMetrics: { fcp: number; lcp: number; cls: number };
            }).__perfMetrics
        );
      await expect.poll(async () => (await read()).fcp, { timeout: 5000 }).toBeGreaterThan(0);
      await expect.poll(async () => (await read()).lcp, { timeout: 5000 }).toBeGreaterThan(0);
      const metrics = await read();
      expect(metrics.fcp, `${label} FCP budget`).toBeLessThan(8000);
      expect(metrics.lcp, `${label} LCP budget`).toBeLessThan(15_000);
      expect(metrics.cls, `${label} CLS`).toBeGreaterThanOrEqual(0);
      expect(metrics.cls, `${label} CLS budget`).toBeLessThan(0.25);
      console.log(
        `[perf smoke] ${label}: FCP=${Math.round(metrics.fcp)}ms LCP=${Math.round(
          metrics.lcp
        )}ms CLS=${metrics.cls.toFixed(3)}`
      );
    }
  } finally {
    await context?.close();
    if (host && eventId) {
      try {
        await request.delete(`${API}/events/${eventId}`, { headers: bearer(host) });
      } catch {
        // Best-effort cleanup for the perf fixture.
      }
    }
    await deleteAccounts(request, accounts);
  }
});

test('linkable event filters seed from the URL and reset on same-route navigation', async ({
  page,
}) => {
  await page.goto(`${ORIGIN}/en/events?city=Stockholm&category=FIKA`, {
    waitUntil: 'load',
  });
  const city = page.locator('#event-city');
  const category = page.locator('#event-category-filter');
  await expect(city).toHaveValue('Stockholm');
  await expect(category).toHaveValue('FIKA');

  await city.selectOption('Malmö');
  await expect(page).toHaveURL(`${ORIGIN}/en/events?city=Malm%C3%B6&category=FIKA`);

  await page.locator('a[href="/en/events"]:visible').first().click();
  await expect(page).toHaveURL(`${ORIGIN}/en/events`);
  await expect(city).toHaveValue('all');
  await expect(category).toHaveValue('ALL');
});
