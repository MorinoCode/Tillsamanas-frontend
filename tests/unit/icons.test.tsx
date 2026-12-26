import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import * as IconSet from '@/components/icons';
import type { IconComponent, PaintColor, IconProps } from '@/components/icons';
import { GLYPH_META, GLYPH_NAMES } from '@/components/icons/catalog';
import type { GlyphName } from '@/components/icons/catalog';

const EXPECTED_ICONS = [
  'Activity',
  'AlertCircle',
  'AlertTriangle',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUpRight',
  'Ban',
  'Bell',
  'Calendar',
  'CalendarX',
  'Check',
  'CheckCircle',
  'ClipboardList',
  'Clock3',
  'Coffee',
  'Compass',
  'Dinner',
  'Download',
  'Drink',
  'Eye',
  'Flag',
  'FlaskConical',
  'Gavel',
  'Globe2',
  'HelpCircle',
  'Home',
  'Info',
  'KeyRound',
  'LayoutDashboard',
  'Loader2',
  'Lock',
  'LogIn',
  'LogOut',
  'Mail',
  'MapPin',
  'Menu',
  'MessageCircle',
  'MonitorSmartphone',
  'Pencil',
  'Plus',
  'RefreshCw',
  'RotateCcw',
  'Search',
  'Send',
  'Settings',
  'Shield',
  'ShieldAlert',
  'ShieldCheck',
  'Sparkles',
  'Ticket',
  'Trash2',
  'User',
  'UserPlus',
  'Users',
  'Walk',
  'Wifi',
  'WifiOff',
  'X',
] as const;

const EXPECTED_DIRECTIONAL = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUpRight',
  'Download',
  'LogIn',
  'LogOut',
  'Send',
];

const GROUPS = [
  'navigation',
  'actions',
  'status',
  'communication',
  'time',
  'objects',
  'security',
  'people',
];

const PAINT_TOKENS: PaintColor[] = [
  'teal',
  'tealDeep',
  'mint',
  'gold',
  'goldDeep',
  'berry',
  'berryDeep',
  'red',
  'redDeep',
  'lapis',
  'lapisDeep',
  'forest',
  'forestDeep',
  'ink',
  'inkDeep',
  'porcelain',
  'porcelainDeep',
  'peach',
  'peachDeep',
  'coffee',
  'coffeeDeep',
];

const ICONS: Array<[string, IconComponent]> = EXPECTED_ICONS.map((name) => [
  name,
  IconSet[name] as IconComponent,
]);

/** Every `url(#id)` paint referenced through fill/stroke under `root`. */
function paintRefs(root: Element): string[] {
  const refs = new Set<string>();
  for (const node of Array.from(root.querySelectorAll('*'))) {
    for (const attr of ['fill', 'stroke']) {
      const value = node.getAttribute(attr) ?? '';
      for (const match of value.matchAll(/url\(#([^)]+)\)/g)) refs.add(match[1]);
    }
  }
  return Array.from(refs);
}

/** Every paint reference under `root` must resolve to an id defined in `root`. */
function danglingPaintRefs(root: Element): string[] {
  const ids = new Set(
    Array.from(root.querySelectorAll('[id]')).map((node) => node.getAttribute('id'))
  );
  return paintRefs(root).filter((ref) => !ids.has(ref));
}

/** The 32x32 icon frames in a rendered tree (the shared sheet has no viewBox). */
function iconSvgs(container: Element): Element[] {
  return Array.from(container.querySelectorAll('svg[viewBox="0 0 32 32"]'));
}

describe('3D icon set', () => {
  it('exports the full, duplicate-free catalogue', () => {
    expect(ICONS).toHaveLength(58);
    expect(new Set(EXPECTED_ICONS).size).toBe(EXPECTED_ICONS.length);
    for (const [name, Icon] of ICONS) {
      expect(typeof Icon, name).toBe('function');
    }
    expect(typeof IconSet.Icon3D).toBe('function');
    expect(typeof IconSet.IconDefs).toBe('function');
    expect(IconSet.GLYPH_META).toBe(GLYPH_META);
    expect(IconSet.GLYPH_NAMES).toBe(GLYPH_NAMES);
  });

  it('has one metadata record per glyph and no orphans', () => {
    expect([...GLYPH_NAMES].sort()).toEqual([...EXPECTED_ICONS].sort());
    for (const name of EXPECTED_ICONS) {
      const meta = GLYPH_META[name];
      expect(GROUPS, name).toContain(meta.group);
      expect(meta.use.length, name).toBeGreaterThan(10);
      expect([12, 14], name).toContain(meta.minSize);
      expect(meta.palette.length, name).toBeGreaterThan(0);
      expect(new Set(meta.palette).size, name).toBe(meta.palette.length);
      for (const token of meta.palette) {
        expect(PAINT_TOKENS, `${name}: ${token}`).toContain(token);
      }
    }
  });

  it('flags only direction-bearing glyphs as directional', () => {
    const directional = EXPECTED_ICONS.filter((name) => GLYPH_META[name].directional === true);
    expect([...directional].sort()).toEqual([...EXPECTED_DIRECTIONAL].sort());
    // Static symbols stay unmirrored in RTL.
    expect(GLYPH_META.CalendarX.directional).toBeUndefined();
    expect(GLYPH_META.Lock.directional).toBeUndefined();
  });

  it('tags each directional glyph with its own catalogue name', () => {
    const dir = join(process.cwd(), 'components/icons/glyphs');
    const tagged: Record<string, string> = {};
    for (const file of readdirSync(dir)) {
      if (!file.endsWith('.tsx') || file === 'parts.tsx') continue;
      const source = readFileSync(join(dir, file), 'utf8');
      for (const fn of source.matchAll(
        /export function ([A-Z][A-Za-z0-9]*)\(props: IconProps\) \{([\s\S]*?)\n\}/g
      )) {
        const glyph = fn[2].match(/glyph="([A-Za-z0-9]+)"/)?.[1];
        if (glyph) tagged[fn[1]] = glyph;
      }
    }
    expect(Object.keys(tagged).sort()).toEqual([...EXPECTED_DIRECTIONAL].sort());
    for (const name of EXPECTED_DIRECTIONAL) {
      expect(tagged[name], name).toBe(name);
    }
  });

  it('marks exactly the directional glyphs for the shared RTL rule', () => {
    const marked: string[] = [];
    for (const [name, Icon] of ICONS) {
      const { container, unmount } = render(<Icon />);
      const svg = iconSvgs(container)[0];
      if (svg.getAttribute('data-directional') === 'true') marked.push(name);
      else expect(svg.hasAttribute('data-directional'), name).toBe(false);
      unmount();
    }
    expect(marked.sort()).toEqual([...EXPECTED_DIRECTIONAL].sort());
  });

  it('defines every ramp and the gloss once in one shared sheet', () => {
    const { container } = render(<IconSet.IconDefs />);
    const sheet = container.querySelector('svg');
    expect(sheet).not.toBeNull();
    expect(sheet?.getAttribute('width')).toBe('0');
    expect(sheet?.getAttribute('height')).toBe('0');
    expect(sheet?.getAttribute('aria-hidden')).toBe('true');
    expect(sheet?.getAttribute('focusable')).toBe('false');

    const gradients = Array.from(container.querySelectorAll('linearGradient, radialGradient'));
    const ids = gradients.map((node) => node.getAttribute('id'));
    expect(ids).toHaveLength(new Set(ids).size);
    expect(ids.every((id) => id?.startsWith('t3d-'))).toBe(true);
    expect(container.querySelectorAll('linearGradient')).toHaveLength(21);
    expect(container.querySelectorAll('radialGradient')).toHaveLength(1);
    for (const token of ['teal', 'tealDeep', 'coffeeDeep', 'porcelain', 'gloss']) {
      expect(ids).toContain(`t3d-${token}`);
    }
    // Every gradient sits inside <defs>; none leaks out as a painted node.
    expect(container.querySelectorAll('defs linearGradient, defs radialGradient')).toHaveLength(22);
  });

  it.each(ICONS)('%s paints from the shared sheet without its own gradients', (name, Icon) => {
    const { container, unmount } = render(
      <>
        <IconSet.IconDefs />
        <Icon />
      </>
    );
    const svgs = iconSvgs(container);
    expect(svgs).toHaveLength(1);
    const svg = svgs[0];
    const meta = GLYPH_META[name as GlyphName];

    expect(svg.getAttribute('viewBox')).toBe('0 0 32 32');
    expect(svg.getAttribute('width')).toBe('24');
    expect(svg.getAttribute('height')).toBe('24');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('role')).toBeNull();
    expect(svg.getAttribute('aria-label')).toBeNull();
    expect((svg as unknown as SVGSVGElement).style.filter).toContain('drop-shadow');
    expect(svg.getAttribute('data-directional') === 'true').toBe(meta.directional === true);

    // Shape-only icon: every gradient stays in the one shared sheet.
    expect(svg.querySelectorAll('defs, linearGradient, radialGradient')).toHaveLength(0);
    const refs = paintRefs(svg);
    expect(refs.length).toBeGreaterThan(0);
    expect(refs.every((ref) => ref.startsWith('t3d-'))).toBe(true);
    expect(danglingPaintRefs(container)).toEqual([]);

    // The glyph paints exactly the ramps recorded in its catalogue record
    // (plus the shared gloss), so the README palette cannot drift.
    const tokens = refs.map((ref) => ref.slice('t3d-'.length));
    expect(tokens.every((token) => token === 'gloss' || (meta.palette as readonly string[]).includes(token))).toBe(true);
    expect(tokens.filter((token) => token !== 'gloss').sort()).toEqual([...meta.palette].sort());

    unmount();
  });

  it('reuses the shared gradient ids across icon instances', () => {
    const { container } = render(
      <>
        <IconSet.IconDefs />
        <IconSet.Calendar />
        <IconSet.Calendar />
      </>
    );
    const svgs = iconSvgs(container);
    expect(svgs).toHaveLength(2);
    expect(paintRefs(svgs[0]).length).toBeGreaterThan(0);
    expect(paintRefs(svgs[1])).toEqual(paintRefs(svgs[0]));
    // Two icons, one sheet: the page still carries 21 ramps and one gloss.
    expect(container.querySelectorAll('linearGradient')).toHaveLength(21);
    expect(container.querySelectorAll('radialGradient')).toHaveLength(1);
    expect(container.querySelectorAll('defs')).toHaveLength(1);
    expect(danglingPaintRefs(container)).toEqual([]);
  });

  it('supports title, aria-label, role, size, class and style props', () => {
    const { container: titled, unmount: unmountTitled } = render(
      <IconSet.MapPin title="Your city" size={32} className="h-8 w-8 text-brand" style={{ opacity: 0.5 }} />
    );
    const titledSvg = titled.querySelector('svg');
    expect(titledSvg?.getAttribute('role')).toBe('img');
    expect(titledSvg?.getAttribute('aria-label')).toBe('Your city');
    expect(titledSvg?.getAttribute('aria-hidden')).toBeNull();
    expect(titledSvg?.getAttribute('width')).toBe('32');
    expect(titledSvg?.getAttribute('height')).toBe('32');
    expect(titledSvg?.getAttribute('class')).toBe('h-8 w-8 text-brand');
    expect(titledSvg?.style.opacity).toBe('0.5');
    expect(titledSvg?.querySelector('title')?.textContent).toBe('Your city');
    unmountTitled();

    const { container: labelled, unmount: unmountLabelled } = render(
      <IconSet.MapPin aria-label="Location" size="1.5rem" />
    );
    const labelledSvg = labelled.querySelector('svg');
    expect(labelledSvg?.getAttribute('role')).toBe('img');
    expect(labelledSvg?.getAttribute('aria-label')).toBe('Location');
    expect(labelledSvg?.getAttribute('aria-hidden')).toBeNull();
    expect(labelledSvg?.getAttribute('width')).toBe('1.5rem');
    expect(labelledSvg?.querySelector('title')).toBeNull();
    unmountLabelled();

    const { container: overridden, unmount: unmountOverridden } = render(
      <IconSet.MapPin title="Pinned" role="presentation" aria-hidden="true" />
    );
    const overriddenSvg = overridden.querySelector('svg');
    expect(overriddenSvg?.getAttribute('role')).toBe('presentation');
    expect(overriddenSvg?.getAttribute('aria-hidden')).toBe('true');
    expect(overriddenSvg?.querySelector('title')?.textContent).toBe('Pinned');
    unmountOverridden();
  });

  it('lets a custom icon reuse the shared 3D frame', () => {
    const custom: IconProps = { size: 16 };
    const { container } = render(
      <>
        <IconSet.IconDefs />
        <IconSet.Icon3D {...custom} title="Custom">
          {(paint) => <circle cx="16" cy="16" r="10" fill={paint('teal')} />}
        </IconSet.Icon3D>
      </>
    );
    const svg = iconSvgs(container)[0];
    expect(danglingPaintRefs(container)).toEqual([]);
    expect(svg.querySelector('defs')).toBeNull();
    expect(svg.getAttribute('data-directional')).toBeNull();
    expect(svg.querySelector('circle')?.getAttribute('fill')).toBe('url(#t3d-teal)');
    expect(svg.querySelector('title')?.textContent).toBe('Custom');
  });
});
