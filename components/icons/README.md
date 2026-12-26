# Tillsamanas 3D icons

A custom, dependency-free icon set of 58 glyphs shared by the Tillsamanas web app
and admin panel. Every glyph is a glossy 3D vector illustration drawn on a 32×32
canvas with top-left light, a gradient body, a darker extruded edge and a soft
drop shadow.

The master copy lives in `frontend/components/icons/`. `admin/components/icons/`
is an exact mirror of this folder (including this README, `catalog.json` and the
integrity test) — change both together. `npm run icons:check` from the workspace
root hashes both folders and both `tests/unit/icons.test.tsx` files and fails on
any missing, extra or changed file; workspace CI runs it on every pull request.

## Usage

```tsx
import { Calendar, MapPin, type IconProps } from '@/components/icons';

<Calendar className="h-4 w-4" aria-hidden="true" />
<MapPin className="h-5 w-5" title="Your city" />
```

Icons take every `<svg>` prop plus:

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `size` | `number \| string` | `24` | Sets `width`/`height`; `h-* w-*` classes override it. |
| `title` | `string` | — | Accessible name. Renders `<title>`, `role="img"` and `aria-label`. |
| `className` | `string` | — | Passed to the `<svg>` (colour classes do not repaint the 3D fills). |
| `style` | `CSSProperties` | — | Merged over the default `drop-shadow`. |

Without `title` (or `aria-label`) an icon is decorative: it renders
`aria-hidden="true"` and `focusable="false"`. Use `aria-label` only when a
visible `<title>` tooltip would be wrong; pass `role` or `aria-hidden` yourself
to override the defaults. Icons that spin (`RefreshCw`, `Loader2`) work with
`animate-spin` from the caller, and the global reduced-motion rule stops them.

### Shared gradient sheet

Every colour ramp and the gloss highlight live once in `<IconDefs />`, a
zero-size, aria-hidden `<svg>` with stable ids (`t3d-teal`, `t3d-goldDeep`,
`t3d-gloss`, ...). Each icon is shape-only and paints through
`url(#t3d-<token>)`, so a page with hundreds of icons still ships one copy of
the gradients.

`<IconDefs />` must be rendered once per HTML document:

- web app: `frontend/components/AppShell.tsx` (shared by both root layouts),
- admin panel: `admin/app/layout.tsx`.

A new HTML document that renders icons outside those layouts must render
`<IconDefs />` once as well. Keep it in the DOM (do not use `display: none`), or
the gradient references will not resolve.

## Design rules

- **Canvas:** 32×32, artwork padded 2–3 units inside the canvas; deep edges and strokes may reach 30.
- **Light:** top-left. Every ramp runs from a lit stop to a shaded stop; the
  gloss radial gradient sits at 32% / 26%.
- **Depth:** a deeper palette ramp (`*Deep`) is offset about 0.5 × 1.4 units
  behind the front face. Place it before the front shapes. Glyph files express
  these offsets with the shared `extrude(x, y)` helper in `glyphs/parts.tsx`.
- **Badges:** the round status glyphs share `Badge` from `glyphs/parts.tsx`
  (extruded deep disc, lit front disc, gloss ellipse) instead of hand-copying
  the three shapes.
- **Palette:** Tillsamanas tokens — turquoise (`teal`), saffron (`gold`), berry,
  Swedish red (`red`), lapis, forest, pine ink and porcelain. Use raw `#fff`
  with opacity for highlights and `paint('gloss')` for soft radial sheen (one
  shared gloss gradient serves every icon). Each glyph's ramps are recorded in
  `catalog.json`; the integrity test fails if a glyph paints a token outside its
  palette record.
- **Legibility:** one idea per icon, chunky silhouettes and few inner details so
  the glyph stays readable at its `minSize`.
- **Focus:** 3D fills are fixed-colour by design, so `text-*` classes no longer
  recolour icons. Pick the glyph whose palette already matches the meaning
  (e.g. `CheckCircle` is green, `AlertTriangle` is amber, `Info` is blue).
- **Muting:** `Icon3D` writes its drop shadow through the inline `style.filter`,
  so Tailwind filter utilities (`grayscale`, `brightness-*`) do nothing on an
  icon. Dim icons with `opacity-*`. For quiet row actions in the web app, use
  the shared `.icon-quiet` class in `frontend/app/globals.css`: it starts at
  60% opacity and returns to full colour when the parent `.group` button is
  hovered or keyboard-focused.

## Metadata record

Every glyph has one record in `catalog.json` (typed by `catalog.ts`):

```json
"ArrowRight": {
  "group": "navigation",
  "directional": true,
  "palette": ["teal", "tealDeep"],
  "minSize": 12,
  "use": "Forward, next or continue link. Mirrors automatically in RTL."
}
```

- `group` — the glyph file under `glyphs/`.
- `directional` — mirrors automatically under `dir="rtl"` (see below).
- `palette` — every colour ramp the glyph paints with, without the shared gloss.
- `minSize` — smallest legible size in px (12 or 14; see Size rules).
- `use` — one-line "which glyph when" rule shown here and in `/dev/icons`.

The same records feed the README catalogue, the gallery, the RTL marker on
`Icon3D` and the integrity test, so they cannot drift from the drawings.

## Directional icons (RTL)

Seven glyphs carry direction: `ArrowLeft`, `ArrowRight`, `ArrowUpRight`,
`Download`, `LogIn`, `LogOut` and `Send`. They are flagged `"directional": true` in `catalog.json`
and pass their name to `Icon3D` (`glyph="ArrowRight"`), which renders
`data-directional="true"` on the `<svg>`. One rule in both
`frontend/app/globals.css` and `admin/app/globals.css` mirrors them under
right-to-left text:

```css
[dir='rtl'] [data-directional='true'] { transform: scaleX(-1); }
[data-directional='true']:dir(ltr) { transform: none; }
```

Call sites always pass the logical glyph: `ArrowRight` is forward/next,
`ArrowLeft` back/previous, `ArrowUpRight` external/open, `Download` download,
`Send` send, `LogIn` sign in and `LogOut` sign out. Do not swap
`ArrowLeft`/`ArrowRight` for `fa`, and do not add `rotate-180`, `rtl:rotate-180`
or `rtl:-scale-x-100`; the shared rule mirrors the glyph once, in both apps.

`Download` is flagged directional too, so every arrow in the set mirrors with
the same rule; its vertical arrow reads the same in both directions. The
workspace `icons:check` script fails if either `globals.css` loses the rule or if
a call site flips a directional icon by hand again.

To flag another directional glyph, set `"directional": true` in `catalog.json`
and pass `glyph="Name"` to `Icon3D` in the glyph. The integrity test fails if
the rendered `data-directional` marker and the metadata disagree.

## Size rules

Every glyph has a `minSize` in `catalog.json`, and no call site should render a
glyph below it:

| Min size | Meaning | Glyphs |
| --- | --- | --- |
| 12 px | Bold silhouettes; meaningful strokes are about 2.5 units or wider on the 32-unit canvas, so they stay near one pixel at 12 px. | `Activity`, `AlertCircle`, `AlertTriangle`, `ArrowLeft`, `ArrowRight`, `ArrowUpRight`, `Ban`, `Check`, `CheckCircle`, `Download`, `HelpCircle`, `Home`, `Info`, `Loader2`, `LogIn`, `LogOut`, `Menu`, `Plus`, `RefreshCw`, `RotateCcw`, `Search`, `Send`, `Wifi`, `WifiOff`, `X` |
| 14 px | Detailed glyphs with inner lines, dots or small faces around 1.1–2.2 units, which drop below one pixel at 12 px. | `Bell`, `Calendar`, `CalendarX`, `ClipboardList`, `Clock3`, `Coffee`, `Compass`, `Dinner`, `Drink`, `Eye`, `Flag`, `FlaskConical`, `Gavel`, `Globe2`, `KeyRound`, `LayoutDashboard`, `Lock`, `Mail`, `MapPin`, `MessageCircle`, `MonitorSmartphone`, `Pencil`, `Settings`, `Shield`, `ShieldAlert`, `ShieldCheck`, `Sparkles`, `Ticket`, `Trash2`, `User`, `UserPlus`, `Users`, `Walk` |

For tiny 12 px rows (badges, dense metadata, compact chips) prefer the simpler
glyphs: `Check`, `CheckCircle`, `ArrowRight`, `ArrowLeft`, `Plus`, `X`, `Ban`,
`Search` and the spinners. Detailed glyphs such as `MapPin`, `Calendar`,
`Users`, `Ticket` and `Pencil` start at `h-3.5 w-3.5` (14 px); use `h-4 w-4`
(16 px) where space allows. At 12 px these glyphs lose their keyhole, grid or
faces and read as blobs.

## Which glyph when

Pick by meaning first, then by colour. These are the look-alike groups in the
set:

| Need | Use | Not | Rule |
| --- | --- | --- | --- |
| Inline tick (approved, selected, joined) | `Check` | `CheckCircle` | Bare forest tick; no badge. |
| Success state or confirmation badge | `CheckCircle` | `Check` | Forest disc with a white tick; completed states and success toasts. |
| Error in a toast or inline message | `AlertCircle` | `AlertTriangle` | Berry circle with `!`: something failed. |
| Warning, caution or risk note | `AlertTriangle` | `AlertCircle` | Amber triangle with `!`: check before continuing. |
| Neutral information or hint | `Info` | `AlertTriangle`, `HelpCircle` | Lapis circle with `i`. |
| Help, FAQ or guidance link | `HelpCircle` | `Info` | Gold circle with `?`. |
| Blocked or banned member | `Ban` | `X` | Red circle with slash: restriction. |
| Close, dismiss or remove | `X` | `Ban` | Ink cross: UI close or remove. |
| Edit an event or profile | `Pencil` | — | The only edit glyph (teal pencil, 45°). |
| Private or locked content | `Lock` | — | The only lock glyph (gold shackle, teal body). |
| Normal date or event | `Calendar` | `CalendarX` | Teal calendar with gold rings. |
| Cancelled event or empty archive | `CalendarX` | `Calendar` | Calendar with a berry cross badge. |
| Privacy or protection guarantee | `Shield` | `ShieldCheck` | Lapis shield, no mark: "protected". |
| Verified, 2FA or security confirmed | `ShieldCheck` | `Shield` | Teal shield with a white tick. |
| Enforcement or risk queue (admin) | `ShieldAlert` | `AlertTriangle` | Gold shield with `!`; admin moderation only. |
| Forward, next or continue | `ArrowRight` | — | Mirrors automatically in RTL. |
| Back or previous | `ArrowLeft` | `ArrowRight` | Mirrors automatically in RTL. |
| External link or open a separate page | `ArrowUpRight` | `ArrowRight` | Mirrors automatically in RTL. |
| Download a file | `Download` | — | Mirrors with the directional set in RTL. |

Removed look-alikes (not exported any more):

- `CheckCircle2` → `CheckCircle`: it only appeared in the toast; one success badge is enough.
- `Edit3` → `Pencil`: same drawing, different colour and angle.
- `LockKeyhole` → `Lock`: same lock meaning, inverted colours.
- `CalendarDays` → `Calendar`: no distinct meaning.

Colour carries meaning: forest/green = success, berry/red = error or blocked,
gold = warning or action, lapis = information or privacy, teal = navigation or
verification.

## Glyph catalogue

<!-- glyph-catalogue:start -->
_Generated by `frontend/scripts/icons-readme.mjs` from `catalog.json`, the glyph files and usage scans of both apps. Do not edit this block by hand; run `npm run icons:readme` in `frontend/`._

| Glyph | Group | Main palette | Min | Web / Admin | Use when |
| --- | --- | --- | --- | --- | --- |
| `Activity` | status | teal | 12 px | — / 1 | Live activity pulse: admin overview and recent-activity cards. |
| `AlertCircle` | status | berry | 12 px | 1 / — | Error or failed action in a toast or inline message. Use AlertTriangle for warnings. |
| `AlertTriangle` | status | gold | 12 px | 8 / 1 | Warning, caution or risk note that is not an error. Use AlertCircle for errors. |
| `ArrowLeft` | navigation | teal | 12 px | 3 / 2 | Back or previous action. Mirrors automatically in RTL. |
| `ArrowRight` | navigation | teal | 12 px | 14 / 2 | Forward, next or continue link. Mirrors automatically in RTL. |
| `ArrowUpRight` | navigation | teal | 12 px | — / 1 | External link or open a separate page. Mirrors automatically in RTL. |
| `Ban` | actions | red | 12 px | 7 / — | Blocked, banned or restricted member. Use X to close or dismiss. |
| `Bell` | communication | gold, porcelain | 14 px | 1 / — | Notifications inbox and unread alerts. |
| `Calendar` | time | gold, teal, porcelain | 14 px | 12 / — | A date, event or schedule. Use CalendarX for cancelled or empty states. |
| `CalendarX` | time | gold, teal, porcelain, berry | 14 px | 2 / — | Cancelled event or empty archive state. Use Calendar for normal dates. |
| `Check` | actions | forest | 12 px | 5 / 2 | Inline tick: approved, selected or joined. Use CheckCircle for a success state. |
| `CheckCircle` | status | forest | 12 px | 15 / — | Success confirmation badge or completed state. Use Check for a bare tick. |
| `ClipboardList` | objects | gold, porcelain, teal, ink | 14 px | — / 1 | Checklist, audit log, moderation queue or request list. |
| `Clock3` | time | teal, porcelain, ink, gold | 14 px | 1 / 1 | Time of day, duration or schedule detail. |
| `Coffee` | time | teal, porcelain, gold, coffee | 14 px | 10 / — | Casual meetup category (coffee or fika). |
| `Compass` | navigation | gold, porcelain, red, teal | 14 px | 6 / — | Discovery, explore nearby or suggestions. |
| `Dinner` | time | porcelain, gold, berry | 14 px | 3 / — | Meal or dinner meetup category. |
| `Download` | navigation | teal | 12 px | 3 / — | Download a file or calendar entry. Mirrors automatically in RTL. |
| `Drink` | time | gold, porcelain, berry, teal | 14 px | 4 / — | Drinks or nightlife meetup category. |
| `Eye` | objects | teal, porcelain, ink | 14 px | — / 2 | Preview or view details. |
| `Flag` | objects | red, ink, gold | 14 px | 4 / — | Report content or flag something for review. |
| `FlaskConical` | security | porcelain, teal, mint | 14 px | 1 / — | Experiments, labs or test-only features. |
| `Gavel` | security | gold, teal | 14 px | — / 2 | Rule enforcement, appeals or moderation decisions. |
| `Globe2` | navigation | lapis, forest | 14 px | 1 / — | Language, country, time zone or public web. |
| `HelpCircle` | status | gold | 12 px | 2 / — | Help, FAQ or guidance link. |
| `Home` | navigation | porcelain, teal, gold, red | 12 px | 1 / — | Home destination in navigation. |
| `Info` | status | lapis | 12 px | 2 / — | Neutral information or hint. Use AlertTriangle for a warning. |
| `KeyRound` | security | gold | 14 px | 4 / 1 | Access key, invite code or two-factor authenticator. |
| `LayoutDashboard` | navigation | teal, gold, berry | 14 px | — / 1 | Dashboard or overview page (admin navigation). |
| `Loader2` | actions | porcelain, teal, gold | 12 px | 2 / 2 | Spinner while a request is in flight; add animate-spin. |
| `Lock` | security | gold, teal, porcelain | 14 px | 9 / — | Private, locked or members-only content; the only lock glyph. |
| `LogIn` | navigation | teal, gold | 12 px | 1 / — | Sign in entry. Mirrors automatically in RTL. |
| `LogOut` | navigation | teal, red | 12 px | 5 / 1 | Sign out action. Mirrors automatically in RTL. |
| `Mail` | communication | gold, porcelain, berry | 14 px | 13 / — | Email address, invitation or email confirmation. |
| `MapPin` | navigation | red, porcelain | 14 px | 10 / — | City, address or location chip. |
| `Menu` | navigation | teal, gold, red | 12 px | 1 / — | Mobile navigation menu trigger. |
| `MessageCircle` | communication | teal | 14 px | 6 / — | Chat, conversation or comments. |
| `MonitorSmartphone` | communication | gold, teal, porcelain | 14 px | 2 / 1 | Devices, sessions or multi-device access. |
| `Pencil` | objects | teal, berry, porcelain, ink | 14 px | 2 / — | Edit an event or profile; the only edit glyph. |
| `Plus` | actions | teal | 12 px | 3 / — | Create or add. |
| `RefreshCw` | actions | teal | 12 px | 21 / — | Refresh or retry a list; add animate-spin while busy. |
| `RotateCcw` | actions | teal, gold | 12 px | 1 / — | Reset or restore a value or filter. |
| `Search` | navigation | gold, teal, lapis | 12 px | 3 / — | Search field or search action. |
| `Send` | navigation | lapis, mint | 12 px | 4 / — | Send a message, invite or suggestion. Mirrors automatically in RTL. |
| `Settings` | objects | teal, gold | 14 px | 2 / — | Preferences or settings. |
| `Shield` | security | lapis | 14 px | 1 / — | Privacy or protection guarantee (lapis). Use ShieldCheck for verified security. |
| `ShieldAlert` | security | gold | 14 px | — / 1 | Enforcement or risk queue (gold); admin moderation only. |
| `ShieldCheck` | security | teal | 14 px | 5 / 3 | Verified, two-factor or security confirmed (teal). |
| `Sparkles` | objects | gold, teal, berry | 14 px | 6 / — | Suggestions, highlights or new features. |
| `Ticket` | objects | gold, teal | 14 px | 6 / — | Ticket, RSVP or event entry. |
| `Trash2` | objects | gold, berry | 14 px | 2 / — | Delete permanently or remove an item. |
| `User` | people | teal, peach | 14 px | 6 / — | Single member or profile. |
| `UserPlus` | people | teal, peach, gold | 14 px | 4 / — | Invite or add a member. |
| `Users` | people | gold, peach, teal | 14 px | 8 / — | Group, attendees or member count. |
| `Walk` | people | teal, peach | 14 px | 3 / — | People nearby or walking distance. |
| `Wifi` | status | teal, gold | 12 px | 1 / — | Online or connection OK. |
| `WifiOff` | status | ink, porcelain, red | 12 px | 5 / — | Offline or connection lost. |
| `X` | actions | ink | 12 px | 10 / 1 | Close, dismiss or remove. Use Ban for a blocked member. |

**Directional glyphs (mirrored in RTL):** `ArrowLeft`, `ArrowRight`, `ArrowUpRight`, `Download`, `LogIn`, `LogOut`, `Send`.
<!-- glyph-catalogue:end -->

## Dev-only gallery

Run `npm run dev` in `frontend/` and open `/dev/icons` (for example
`http://127.0.0.1:3344/dev/icons`). The page is a development tool: it returns
404 in production, and the middleware treats `/dev/icons` as an unknown URL
there.

The gallery renders every glyph at 12, 16, 20, 24 and 32 px on paper and on
raised, gold, berry and real event-photo backgrounds, plus quiet, disabled and
LTR/RTL samples of the directional glyphs. It is built from `catalog.json`, so a
new glyph appears there without extra edits. Use it to review contrast and
legibility before opening signed-in screens.

## Structure

```
components/icons/
  Icon3D.tsx        shared frame, palette ramps, shared gradient sheet (IconDefs)
  catalog.json      one metadata record per glyph: group, directional, palette, minSize, use
  catalog.ts        typed access to catalog.json (GLYPH_META, GLYPH_NAMES)
  glyphs/*.tsx      glyph groups (navigation, actions, status, communication,
                    time, objects, security, people)
  glyphs/parts.tsx  shared Badge and extrude helpers
  index.ts          public barrel — import from '@/components/icons'
  README.md         this file; catalogue block generated by scripts/icons-readme.mjs
```

`Icon3D`, the glyphs and the shared gradient sheet are pure presentational
components with no hooks and no per-instance ids. They render on the server
when a server component imports them, and in the client bundle where a client
component does. The integrity test fails if an icon references a paint that is
not in the shared sheet or paints outside its catalogue palette.

## Checks

```bash
# frontend/
npm run icons:readme:check        # catalogue block matches catalog.json and both apps
npx vitest run tests/unit/icons.test.tsx tests/unit/dev-icons-gallery.test.tsx
npm run typecheck && npm run lint

# admin/
npx vitest run tests/unit/icons.test.tsx
npm run typecheck && npm run lint

# workspace root (both checkouts present)
npm run icons:check               # mirror hashes + RTL rule + README catalogue + no manual flips
npm test                          # includes the mirror check self-test
```

`npm run icons:readme:check` needs the admin checkout: a sibling `../admin` in
the local workspace, or `./admin` inside `frontend/` as checked out by the
frontend CI icon job. The frontend and admin CI workflows also compare the two
icon folders and the integrity test with `diff`/`cmp` on every pull request.

## Adding an icon

1. Add the glyph to the matching file in `glyphs/` using `<Icon3D {...props}>`
   (and `glyph="Name"` when it is directional). Use `Badge` and `extrude` from
   `glyphs/parts.tsx` where they fit.
2. Add its record to `catalog.json` (group, palette ramps without gloss,
   `minSize`, `use`, and `"directional": true` when it mirrors) and export it
   from `index.ts`.
3. Add its name to `EXPECTED_ICONS` in `tests/unit/icons.test.tsx`. A new glyph
   needs no gradient changes as long as it paints with an existing token; extend
   `RAMPS` in `Icon3D.tsx` only when adding a new colour.
4. Run `npm run icons:readme` in `frontend/` to regenerate the catalogue block.
5. Mirror `components/icons/` (including this README) to `admin/components/icons/`
   and `tests/unit/icons.test.tsx` to `admin/tests/unit/icons.test.tsx`.
6. Run the checks above, including `npm run icons:check` from the workspace root.

The integrity test checks the catalogue, the metadata records (one per glyph, no
orphans, valid group, palette, min size and use text), that directional flags
match the rendered `data-directional` marker, the 32×32 frame, accessibility
defaults, custom props, that the shared sheet holds every ramp once with unique
ids, and that each icon is shape-only with every `url(#…)` paint resolving to a
gradient in the sheet and to its catalogue palette.

## History

This set replaces the former `lucide-react` dependency on the website and in
the admin panel; the package was removed from both apps so they share one
consistent icon language and no unused icon runtime. The brand emblem
(`components/ui/BrandMark.tsx`) and favicon are brand assets and stay outside
the icon set.

Icons used to embed their own gradient `<defs>` with per-instance `useId()`
ids, which repeated dozens of gradient nodes per icon on list pages. The shared
`<IconDefs />` sheet and static `t3d-<token>` ids replaced that.

The set later gained one metadata record per glyph, a shared RTL mirror rule,
a generated README catalogue, a dev-only `/dev/icons` gallery and per-glyph
minimum sizes. Four look-alikes were removed in that pass: `CheckCircle2`,
`Edit3`, `LockKeyhole` and `CalendarDays`.
