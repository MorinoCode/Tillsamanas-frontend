import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import * as IconSet from '@/components/icons';
import type { IconComponent } from '@/components/icons';
import { GLYPH_META, GLYPH_NAMES } from '@/components/icons/catalog';
import type { GlyphName } from '@/components/icons/catalog';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Icon gallery | Tillsamanas',
  robots: { index: false, follow: false },
};

const SIZES = [12, 16, 20, 24, 32] as const;

interface Background {
  id: string;
  label: string;
  className: string;
  dark?: boolean;
  style?: CSSProperties;
}

const BACKGROUNDS: Background[] = [
  { id: 'paper', label: 'Paper', className: 'bg-paper' },
  { id: 'raised', label: 'Raised', className: 'bg-raised' },
  { id: 'gold', label: 'Gold', className: 'bg-saffron' },
  { id: 'berry', label: 'Berry', className: 'bg-berry', dark: true },
  {
    id: 'photo',
    label: 'Photo',
    className: 'bg-cover bg-center',
    dark: true,
    style: { backgroundImage: "url('/assets/images/launch/launch-02.jpg')" },
  },
];

const QUIET_GLYPHS: GlyphName[] = ['Ban', 'Flag', 'Trash2', 'Pencil', 'Send', 'LogOut'];
const DISABLED_GLYPHS: GlyphName[] = ['Ticket', 'Calendar', 'MapPin', 'Users'];

function iconFor(name: GlyphName): IconComponent {
  return IconSet[name] as IconComponent;
}

/**
 * Development-only review page: every glyph at 12–32 px, on the five app
 * backgrounds, plus quiet, disabled and LTR/RTL samples. Production returns
 * 404 and the middleware treats `/dev/icons` as an unknown URL there.
 */
export default function DevIconsPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  const glyphs = [...GLYPH_NAMES]
    .sort()
    .map((name) => ({ name, meta: GLYPH_META[name], Icon: iconFor(name) }));
  const directional = glyphs.filter((glyph) => glyph.meta.directional === true);

  return (
    <main dir="ltr" lang="en" className="mx-auto max-w-7xl px-4 py-10 text-left text-ink">
      <header className="mb-10">
        <p className="eyebrow">Dev tool · hidden in production</p>
        <h1 className="display mt-3 text-3xl sm:text-4xl">Icon gallery</h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-ink/70">
          {glyphs.length} glyphs from <code>components/icons</code>. Check each glyph on every
          background, at small sizes and in RTL before you ship it. Names, groups, palettes and
          minimum sizes come from <code>catalog.json</code>; the README catalogue is generated from
          the same records.
        </p>
      </header>

      <section aria-labelledby="sizes-heading" className="mb-12">
        <h2 id="sizes-heading" className="display text-xl">
          Every glyph at 12–32 px on paper
        </h2>
        <div data-icon-gallery="sizes" className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {glyphs.map(({ name, meta, Icon }) => (
            <article key={name} className="rounded-2xl border border-line bg-paper p-3">
              <div className="flex items-end gap-4">
                {SIZES.map((size) => (
                  <span key={size} className="flex flex-col items-center gap-1">
                    <Icon size={size} />
                    <span className="text-[10px] text-ink/55">{size}</span>
                  </span>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <strong className="font-mono text-ink">{name}</strong>
                <span className="rounded-full bg-raised px-2 py-0.5 text-[10px] text-ink/70">
                  {meta.group}
                </span>
                <span className="text-[10px] text-ink/55">min {meta.minSize} px</span>
                {meta.directional ? (
                  <span className="rounded-full bg-brand-wash px-2 py-0.5 text-[10px] text-brand">
                    directional
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 text-[11px] leading-5 text-ink/65">{meta.use}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="backgrounds-heading" className="mb-12">
        <h2 id="backgrounds-heading" className="display text-xl">
          Every glyph at 12–32 px on paper, raised, gold, berry and photo
        </h2>
        <div data-icon-gallery="backgrounds" className="mt-4 space-y-4">
          {BACKGROUNDS.map((background) => (
            <div
              key={background.id}
              data-bg={background.id}
              style={background.style}
              className={`rounded-2xl border border-line p-4 ${background.className}`}
            >
              <p
                className={`mb-3 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                  background.dark ? 'bg-ink/70 text-white' : 'bg-surface/85 text-ink/75'
                }`}
              >
                {background.label}
              </p>
              <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
                {glyphs.map(({ name, Icon }) => (
                  <span key={name} title={name} className="inline-flex items-end gap-1">
                    {SIZES.map((size) => (
                      <Icon key={size} size={size} />
                    ))}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="states-heading">
        <h2 id="states-heading" className="display text-xl">
          Quiet, disabled and RTL samples
        </h2>
        <div data-icon-gallery="states" className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-xs font-semibold text-ink">Quiet (hover or focus a tile)</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {QUIET_GLYPHS.map((name) => {
                const Icon = iconFor(name);
                return (
                  <button
                    key={name}
                    type="button"
                    aria-label={`Quiet ${name}`}
                    className="group flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface transition hover:border-ink/25 focus-visible:border-ink/25"
                  >
                    <Icon className="icon-quiet h-4 w-4" />
                  </button>
                );
              })}
            </div>
            <p className="mt-5 text-xs font-semibold text-ink">Disabled (40% opacity)</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {DISABLED_GLYPHS.map((name) => {
                const Icon = iconFor(name);
                return (
                  <span
                    key={name}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface opacity-40"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {(['ltr', 'rtl'] as const).map((direction) => (
              <div
                key={direction}
                dir={direction}
                data-direction={direction}
                className="rounded-2xl border border-line bg-paper p-4"
              >
                <p className="text-xs font-semibold text-ink">
                  {direction === 'ltr' ? 'LTR (logical)' : 'RTL (mirrored by the shared rule)'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {directional.map(({ name, Icon }) => (
                    <span key={name} title={name} className="inline-flex">
                      <Icon size={24} />
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
