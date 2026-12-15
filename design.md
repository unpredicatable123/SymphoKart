# SymphoZen Design Language

> Derived from **SymphoTrack**, the most complete SymphoZen product to date.
> Use this as the visual baseline for every new SymphoZen build: tokens, type,
> colour, layout, components, motion and tone. It covers **how things look and
> feel**, not business logic.
>
> Source of truth in this repo: [src/routes/layout.css](src/routes/layout.css)
> (tokens and global primitives). Copy its `@theme` block into a new product to
> start; everything below explains how to use it.

---

## 1. Principles

**Quiet by default.** The page is calm: a neutral, faintly green canvas, white
surfaces, hairline borders and soft, low shadows. Nothing glows, floats or
tilts under the pointer. Decoration has been retired on purpose; legacy classes
such as `.glass-*`, `.sheen` and `.animate-float` exist only as harmless no-ops.

**One colour means something.** Lotus green is the brand *and* the "good / present /
done" state. Everything else is neutral ink. When colour appears, it carries
information.

**Lime is "live, right now".** The signal colour is reserved for things that are
happening at this moment (an open session, a running quiz). Never use it as
decoration.

**Semantic tokens only.** Components use `ink`, `surface`, `line`, `brand`, …,
never raw hex values and rarely the `dark:` variant. Dark mode redefines the same
names, so one class works in both themes.

**One typeface.** Geist for everything, Geist Mono for codes, IDs and numbers
in tables. Hierarchy comes from size and weight, not from mixing families.

**Two audiences, two densities.**
- *Staff console*: dense, desktop-first, small type (11–14px), lots of data.
- *Student / public screens* (opened from a QR code): mobile-only, large type,
  one big action per screen, always light theme, no login.
- *Projector stage*: a fixed dark, full-screen look for showing codes in a room.

---

## 2. Colour

All colours are Tailwind 4 `@theme` variables, so each becomes a utility
(`bg-surface`, `text-ink-mute`, `border-line`, `bg-brand-soft` …).

### 2.1 Surfaces

| Token | Light | Dark | Use |
|---|---|---|---|
| `canvas` | `#f6f7f5` | `#0c0e0d` | Page background |
| `surface` | `#ffffff` | `#131615` | Cards, panels, sidebar, inputs |
| `surface-2` | `#f3f4f2` | `#191d1b` | Hover fill, table heads, modal head/foot, muted chips |
| `surface-3` | `#e9ebe8` | `#212623` | Active nav item, progress-bar track |
| `elevated` | `#ffffff` | `#1a1e1c` | Popovers above surfaces |

**Always dark** (never flip): `slate #3a423d`, `slate-mid #232926`,
`slate-2 #2d3430`, `slate-deep #111513`. Text on them: `on-dark #eef2ee`,
`on-dark-mute #a9b2ac`, `on-dark-faint #7b857e`, `on-dark-brand #bfe8c7`.

**Always white** (never flip): `paper #ffffff`, `paper-ink #1f2621`. Use for QR
code plates (scanners need contrast) and anything printed.

### 2.2 Ink (text)

| Token | Light | Dark | Use |
|---|---|---|---|
| `ink` | `#121614` | `#ecf0ed` | Headings, primary text, values |
| `ink-soft` | `#3b433e` | `#bcc4bf` | Body copy, nav labels, secondary buttons |
| `ink-mute` | `#69716c` | `#8a938d` | Descriptions, labels, meta, table heads |
| `ink-faint` | `#9aa19c` | `#5f6863` | Placeholders, separators, decorative icons **only** |

### 2.3 Lines

| Token | Light | Dark | Use |
|---|---|---|---|
| `line` | `#e6e8e5` | `#232826` | Default 1px border on every card/input |
| `line-2` | `#d6dad6` | `#2f3532` | Hover border, input border, dashed empty states |
| `line-strong` | `#3b433e` | `#4a544e` | Rare emphasis rule |

### 2.4 Brand: lotus green

| Token | Light | Dark | Use |
|---|---|---|---|
| `brand` | `#2f7b45` | `#3a8d52` | Primary button fill, focus ring, success dot |
| `brand-mid` | `#286b3c` | `#43a05d` | Primary button **hover** |
| `brand-strong` | `#2a6f3f` | `#8fd39c` | Brand-coloured **text and icons** (active nav icon, highlighted name) |
| `brand-soft` | `#e7f2e9` | `#14271b` | Success/present pill background, selected row |
| `brand-ink` | `#163d22` | `#c9eecf` | Text on `brand-soft` |
| `brand-deep` | `#245e34` | `#7fc88c` | Secondary green in charts ("teal" tone) |

Rule: **fill with `brand`, write with `brand-strong`.** `brand-strong` flips to a
light green in dark mode so text stays readable; `brand` does not.

### 2.5 Signal: live

| Token | Light | Dark |
|---|---|---|
| `signal` | `#b9e35a` | `#c2ea64` |
| `signal-soft` | `#f2f9df` | `#1b250b` |
| `signal-ink` | `#3a4d06` | `#d7f39c` |
| `on-signal` | `#182102` | n/a |

Use for "live now" only: the header's live-session pill, a running activity.
Pair with a pulsing beacon dot (§7.4).

### 2.6 Status

| Role | Solid | Soft bg | Text on soft | Light → Dark solid |
|---|---|---|---|---|
| Danger | `danger` | `danger-faint` / `danger-soft` | `danger-strong` / `danger-ink` | `#d14a33` → `#ec6a53` |
| Warning | `warning` | `warn-soft` | `warn-ink` | `#c2830f` → `#e0a940` |
| Info | `info` | `info-soft` | `info` | `#2f62c0` → `#7aa6ee` |
| Success | `brand` | `brand-soft` | `brand-ink` | (same as brand) |

### 2.7 Data-visualisation tones

Charts and KPI cards set one `--tone` variable per item and derive tints with
`color-mix`. The palette, in order of use:

| Tone | Maps to | Typical meaning |
|---|---|---|
| green | `brand` | attendance, quizzes, primary series |
| teal | `brand-deep` | assignments, second series |
| indigo | `info` | exams, third series |
| amber | `warning` | needs review, at risk |
| rose | `danger` | failed, rejected |
| slate | `ink-mute` | neutral / zero state |

```css
.chip { background: color-mix(in oklab, var(--tone) 11%, transparent); color: var(--tone); }
```

Progress and meter bars: 4px tall, `rounded-full`, track `surface-3`, fill `var(--tone)`.

### 2.8 Projector stage palette (dark only)

Fixed values for the full-screen presentation view
([src/lib/styles/stage.css](src/lib/styles/stage.css)):
background `#070b10`, text `#e8eef5`, eyebrow `#a3b0c0`, beacon `#9fcf8a`,
slow-drifting aurora blobs `#81a172` / `#2f7268` / `#4c6391` (blur 90px, opacity
≤0.5), a faint 28px dot grid. This is the **only** place ambient motion and
gradients are allowed.

### 2.9 Contrast (WCAG checked)

| Pair | Ratio | Verdict |
|---|---|---|
| `ink` on white | 18.3 | ✅ |
| `ink-soft` on white | 10.2 | ✅ |
| `ink-mute` on white / canvas | 5.0 / 4.7 | ✅ AA |
| `ink-faint` on white | 2.6 | ❌ never for readable text |
| white on `brand` (light) | 5.2 | ✅ |
| **white on `brand` (dark, `#3a8d52`)** | **4.1** | ⚠️ fails AA for small text: see §11 |
| `brand-ink` on `brand-soft` | 10.6 | ✅ |
| `warning` on white | 3.2 | ❌ use `warn-ink` for text |
| `danger` on white | 4.4 | ⚠️ use `danger-strong` for small text |
| `on-signal` on `signal` | 11.3 | ✅ |
| `ink-mute` on dark surface | 5.8 | ✅ |
| `ink-faint` on dark surface | 3.2 | ❌ decorative only |

---

## 3. Typography

```css
--font-sans / body / headline / display: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
--font-mono: 'Geist Mono', ui-monospace, 'SF Mono', 'Cascadia Code', Menlo, Consolas, monospace;
```

Load from Google Fonts: `Geist:wght@300..800` and `Geist+Mono:wght@400..600`.
Enable `font-feature-settings: 'ss01', 'cv11'`, antialiased smoothing.

**Weights run one notch light** because Geist renders heavy:
`semibold = 550`, `bold = 600`, `extrabold = 650`, `black = 700`.
In practice use three steps: **400** body, **500** labels/nav, **600** headings and values.

**Tracking:** headings `-0.018em`, `h1` `-0.028em`, big numbers `-0.035em`,
uppercase labels `+0.05–0.06em`.

### Type scale (staff console)

| Role | Size / weight | Example class |
|---|---|---|
| Hero greeting | `clamp(1.75rem, 3vw, 2.25rem)` / 600 / -0.03em | dashboard "Good morning, …" |
| Page title (`h1`) | 24px (`text-2xl`) / 600 / tight | `text-2xl font-semibold tracking-tight text-ink` |
| Page description | 14px / `ink-mute` / max-w-2xl | `mt-1 text-sm text-ink-mute` |
| KPI value | `clamp(1.75rem, 2.6vw, 2.125rem)` / 600 / tabular | |
| Section title (`h2`) | 15px / 600 / -0.01em | `.section-title` |
| Section sub | 12.5px / `ink-mute` | `.section-sub` |
| Body / nav | 13–13.5px / 500 | sidebar links |
| Control text | 12px (`text-xs`) / 600 | buttons, inputs, chips |
| Meta / pills | 11px / 500 | badges, timestamps |
| Eyebrow | 11px / 600 / uppercase / 0.06em | `.eyebrow-mono` |
| Table head | 10.5px / 600 / uppercase / 0.05em / `ink-mute` | |
| Mono data | 11.5px Geist Mono / tabular | IDs, register numbers, times |

### Type scale (student / mobile)

| Role | Size |
|---|---|
| Title | `clamp(1.75rem, 8vw, 2.3rem)` / 600 / -0.03em |
| Subtitle | 14px / 1.5 / `ink-mute` |
| Eyebrow | 13px / 500 / `brand-strong` |
| Code input | 20px Geist Mono / 0.18em tracking / uppercase |
| Primary CTA | 16px / 550 |

**Numbers:** always `tabular-nums` for counts, percentages, times and table
columns. Right-align numeric columns.

---

## 4. Shape, elevation and spacing

### Radius: one tight scale

| Token | Value | Use |
|---|---|---|
| `rounded-md` | 6px | kbd keys, tiny controls |
| `rounded-lg` | 8px | nav items, icon buttons, icon chips, pagination |
| `rounded-xl` | 10px | **default**: buttons, inputs, search, menus, toasts |
| `rounded-2xl` / `--radius-card` | 14px | cards, KPI tiles, big student inputs/CTA |
| `rounded-3xl` / `--radius-panel` | 16px | modals, large panels, dark "ink deck" |
| `rounded-full` | 9999px | pills, badges, avatars, dots, progress bars |

Don't go above 16px. No pill-shaped primary buttons in the console (pill is for status).

### Elevation: soft, low, tinted

```css
--shadow-sm:  0 1px 2px 0 rgb(16 24 20 / 0.05);                                  /* every card at rest */
--shadow-md:  0 2px 6px -1px rgb(16 24 20 / 0.06), 0 1px 2px 0 rgb(16 24 20 / 0.04); /* hover, menus */
--shadow-lg:  0 8px 20px -6px rgb(16 24 20 / 0.1), 0 2px 4px -2px rgb(16 24 20 / 0.05); /* toasts, elevated panels */
--shadow-xl:  0 16px 32px -12px rgb(16 24 20 / 0.14), 0 4px 8px -4px rgb(16 24 20 / 0.05);
--shadow-2xl: 0 24px 48px -16px rgb(16 24 20 / 0.2);                               /* modals */
```

Shadows are tinted with the green-black ink, not pure black. Dark mode swaps in
plain black at higher opacity (0.3 → 0.6). Elevation is mostly carried by the
**border**: `line` at rest, `line-2` on hover.

### Spacing rhythm

- Page container: `max-w-360` (1440px), padding `px-4 sm:px-8 lg:px-10`, `pt-6 pb-16`.
- Content pages often narrow to `max-w-6xl`, with `space-y-8` between sections.
- Card padding: `p-5 sm:p-6` (sections), `1.1rem 1.2rem` (KPI tiles), `0.95rem` on mobile.
- Grid gaps: 16–24px. Inline gaps: 6–12px.
- Modal: head/foot `px-6 py-4` / `py-3.5`; body `px-6 py-5`.

---

## 5. Layout

### 5.1 Staff console shell

```
┌──────────┬─────────────────────────────────────────────┐
│ Sidebar  │ Header (sticky, 60px, blurred canvas)       │
│ 256px    ├─────────────────────────────────────────────┤
│ fixed    │ main  (max 1440px, centered)                │
│          │   Page header: h1 + description │ actions   │
│ groups   │   KPI row (4 tiles)                         │
│ of links │   Cards / tables                            │
│          │                                             │
│ ──────── │                                             │
│ user     │                                             │
└──────────┴─────────────────────────────────────────────┘
```

- **Sidebar** ([Sidebar.svelte](src/lib/components/Sidebar.svelte)): `surface` with a
  right `line` border. Logo row 64px. Nav grouped under small `ink-faint`
  labels (11.5px). Link: 34px tall, 13.5px/500, `ink-soft`; hover `surface-2`;
  active `surface-3` + 600 weight + filled icon in `brand-strong`. The user
  card sits at the foot above a top border. Below `lg` it becomes an off-canvas
  drawer over a scrim.
- **Header** ([Header.svelte](src/lib/components/Header.svelte)): sticky, 60px,
  `color-mix(canvas 88%, transparent)` + 8px backdrop blur. Border appears
  only after scrolling 8px. Left: breadcrumb `Group / Page` (group opens a
  menu). Right: live-session pill (brand-soft), ⌘K search, theme toggle,
  notifications (dot badge), avatar, sign-out.
- **Command palette** on ⌘K / Ctrl K for jumping between pages.
- **One navigation map** ([src/lib/navigation.js](src/lib/navigation.js)) feeds
  sidebar, breadcrumb and palette so they never disagree. Each item has
  `name`, `href`, Material icon and a short `hint`.

### 5.2 Page header pattern

```svelte
<header class="flex flex-wrap items-end justify-between gap-6">
  <div>
    <h1 class="text-2xl font-semibold tracking-tight text-ink">Attendance</h1>
    <p class="mt-1 max-w-2xl text-sm text-ink-mute">One sentence on what this page is for.</p>
  </div>
  <div class="flex items-center gap-3"><!-- inline stats + primary action --></div>
</header>
```

### 5.3 Student / public shell

Used by every page a student reaches from a QR code
([StudentFrame.svelte](src/lib/components/StudentFrame.svelte)):

- Single column, `max-width: 28rem`, `100dvh`, padding ~18px.
- Top row: mark in a bordered 35px tile + wordmark; a "No login needed" pill on the right.
- Eyebrow (brand-strong) → big title → muted subtitle.
- Body: one `.student-card` (radius 16px, padding 24px, `shadow-sm`).
- **One** full-width `.student-cta` (56px tall, radius 14px, brand fill, 16px text).
- Footer: a short privacy reassurance with a shield icon, `ink-faint`.
- **Always light theme**, whatever the device setting.
- Receipts use a `.ticket` treatment: dashed tear line with punched notches.

### 5.4 Auth (login)

Two columns on ≥1024px: form pane (min 28rem) on `surface`, an art/brand
pane on the right. Form max width 360px, centered vertically. Title 28px/600.

### 5.5 Breakpoints

Tailwind defaults: `sm 640`, `md 768`, `lg 1024` (sidebar becomes fixed),
`xl 1280`. Design mobile-first; the console must remain usable on a phone.

---

## 6. Components

Recipes, in Tailwind classes using the tokens. Prefer extracting these into
shared components (see §10) over re-typing them.

### Buttons

| Variant | Classes |
|---|---|
| **Primary** | `inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-mid active:scale-[0.98] disabled:opacity-50` |
| **Secondary** | `rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-2` |
| **Ghost / icon** | `grid h-8 w-8 place-items-center rounded-lg text-ink-mute hover:bg-surface-2 hover:text-ink` |
| **Destructive** | secondary shape with `text-danger-strong`, hover `bg-danger-faint` |
| **Large CTA** (forms, mobile) | `w-full rounded-xl bg-brand py-3 text-sm font-semibold text-white` |

Heights: 32px compact, 36px default, 44px forms, 56px student CTA.
Primary buttons are flat: no gradient and no glow. Hover darkens and
press scales to 0.98. Pair a leading Material icon (16–18px) where it aids scanning.

### Inputs

```css
height: 2.25rem;            /* 2.75rem on auth/forms */
padding: 0 0.65rem;
border: 1px solid var(--color-line-2);
border-radius: var(--radius-xl);
background: var(--color-surface);
font-size: 12–14.5px;
/* hover */  border-color: var(--color-ink-faint);
/* focus */  border-color: var(--color-brand);
             box-shadow: 0 0 0 3px color-mix(in oklab, var(--color-brand) 18%, transparent);
             outline: none;
```

Label above, 13px/500 `ink-soft`, 6px gap. Placeholders use `ink-faint`.
Use `@tailwindcss/forms` as the reset and `accent-brand` for checkboxes and radios.

### Cards

`.glass-card` / `.card`: `bg-surface border border-line rounded-2xl shadow-sm`.
If clickable: hover `border-line-2` + `shadow-md` (no lift, no scale).
Highlighted card: `border-brand/50`. Alert card: border mixed 45% with amber.

### KPI / stat tile

Label (13px/500 `ink-mute`) + tone icon chip (32px, `rounded-lg`, 11% tint) on
top; big tabular value below; optional trend pill
(`bg-brand-soft text-brand-ink` up, `bg-danger-faint text-danger-strong` down,
with `north_east` / `south_east` arrows), 4px meter or sparkline at the foot.
Values count up on first view. See [StatTile.svelte](src/lib/components/StatTile.svelte).

### Badges / status pills

`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium`
with an optional 6px dot.

| State | Style |
|---|---|
| present / verified / completed | `bg-brand-soft text-brand-ink` + brand dot |
| suspicious / pending review | `bg-warn-soft text-warn-ink` + warning dot |
| at risk / rejected | `bg-danger-faint text-danger-strong` + danger dot |
| active / live | `bg-brand text-white` + white dot |
| scheduled / neutral / OD | `bg-surface-2 text-ink-soft` |

### Tables

- Wrapper: a card with `overflow-hidden`.
- `th`: `surface-2` bg, 10.5px/600 uppercase, 0.05em tracking, `ink-mute`, `py-2.5 px-3.5`, nowrap.
- `td`: 13px `ink-soft`, rows divided by `line`; hover `surface-2`.
- Numbers: `.num` → right-aligned, tabular. IDs: Geist Mono 11.5px.
- Pagination under long lists: "21–40 of 134 students", prev / numbered / next,
  32px square buttons, current page `bg-brand text-white`
  ([Pagination.svelte](src/lib/components/Pagination.svelte)).

### Modals and drawers

One recipe for every dialog (`.modal-overlay` / `.modal-panel` in layout.css):
- Overlay: `--scrim` (`rgba(12,16,14,.4)` light / `rgba(0,0,0,.6)` dark) + 8px blur; never scrolls.
- Panel: `surface`, `line` border, radius 16px, `shadow-2xl`, max-height `100dvh − 2rem`.
- Head and foot on `surface-2` with a `line` border; **only the body scrolls**.
- Title 16–18px/700; optional muted subtitle; close `×` top right.
- Footer actions right-aligned: secondary, then primary.
- Required behaviour: focus moves inside on open, Tab is trapped, Esc closes,
  page scroll is locked. See [SlideOverDrawer.svelte](src/lib/components/SlideOverDrawer.svelte).

### Menus / popovers

`surface`, `line` border, `rounded-xl`, `shadow-md`, 6px inner padding. Items
`rounded-lg`, hover `surface-2`, current item `brand-soft` with `brand-ink` icon.
Each item: icon + name (13px/600) + one-line hint (11px `ink-mute`).

### Toasts

Bottom-right, `rounded-xl`, `shadow-lg`, max-w-md, 4px accent rail on the left,
icon + text + close. Tinted by type: success `brand-soft`, error
`danger-container`, warning `warning-container`, info `surface-3`.
Enter with `fly y:16, 260ms, cubicOut`. Use `role="status" aria-live="polite"`.

### Theme toggle

Segmented control of three 32px icon buttons (light / system / dark) with a
sliding thumb. A compact single-button variant exists. Switching themes plays a
circular reveal from the button (700ms) through the View Transitions API.

### Empty, loading and error states

- **Empty:** centered, `ink-mute` 13.5px, inside a `1px dashed line-2` box,
  radius 14px, `py-12`. One sentence on what will appear, plus an action if one exists.
- **Loading:** `.skeleton` blocks (`surface-2`, pulsing 1.4s), shaped like the content.
- **Error:** a card with `text-danger`, a plain sentence, and a retry action.

### Icons

**Material Symbols Outlined** (variable font): weight 350, FILL 0, optical size 24.
Use `.fill-1` (FILL 1, weight 400) for the active or selected state. Common sizes are
15, 16, 18, 20 and 22px. Icons default to `ink-mute` and turn `brand-strong` when active.

### Logo

The lotus mark is a transparent PNG on either theme; the wordmark stays live
text, `Sympho` in `ink` + `Track` in `brand-strong`, bold, tight tracking.
Sizes sm/md/lg = 32/40/48px mark with 16/18/24px wordmark. Product subtitle
optional (10.5px `ink-mute`). New products follow the same pattern:
`Sympho` + `<Product>` with the product half in `brand-strong`.

---

## 7. Motion

### 7.1 Tokens

```css
--ease-spring:   cubic-bezier(0.2, 0.8, 0.2, 1);   /* things arriving */
--ease-out-soft: cubic-bezier(0.22, 0.61, 0.36, 1); /* colour/border changes */
--ease-snap:     cubic-bezier(0.4, 0, 0.2, 1);      /* things leaving */
--duration-fast: 140ms;   /* hover, colour */
--duration-base: 220ms;   /* menus, modals */
--duration-slow: 360ms;   /* page/section entrances */
```

### 7.2 Patterns

| Pattern | Spec |
|---|---|
| Entrance (`.reveal`) | fade + rise 6px, `slow`, spring |
| Stagger (`.stagger`) | children delayed 30ms each, capped at 150ms |
| Scroll reveal (`data-sr`) | fade + 8px rise, 400–500ms, as blocks enter the viewport |
| Bars / meters | grow from 0 (`scaleX`/`scaleY`) 700ms spring when revealed |
| Page change | View Transition: old page fades 140ms, new fades in + rises 6px over 280ms; sidebar and header stay still |
| Modal | overlay fades 180ms; panel rises 8px from 0.99 scale, 220ms spring |
| Press | `scale(0.98)` |
| Counters | KPI numbers count up once |

### 7.3 Rules

- Motion **confirms** changes. It is never ambient in the console.
- No parallax, no tilt, no floating, no hover glow.
- Respect `prefers-reduced-motion`: all durations collapse to ~0 and nothing stays hidden.
- No animation in print.

### 7.4 Live beacon

An 8px dot in `brand`/`signal` with an `::after` copy running Tailwind's `ping`
(2s). Grey (`ink-faint`) and still when off.

---

## 8. Theming

- Three states: **light**, **dark**, **system** (default, no attribute).
- Stored in `localStorage` (`<product>-theme`); applied to
  `<html data-theme="…">` **before first paint** by an inline script in
  `app.html` to avoid a flash.
- `dark:` is a custom variant that honours both `data-theme` and the OS
  preference. Prefer semantic tokens; reach for `dark:` only when a token can't express it.
- Dark values apply to `@media screen` only, so print always uses the light palette.
- Set `<meta name="theme-color">` per scheme (`#f6f7f5` / `#0c0e0d`).
- Public/student routes force light.

---

## 9. Accessibility and interaction

- Focus ring: `outline: 2px solid var(--color-brand); outline-offset: 2px` on
  every interactive element (`:focus-visible`). Inputs use the 3px brand halo instead.
- Skip link to `#main-content` as the first focusable element.
- Text selection: brand at 22% opacity.
- Icon-only buttons always carry `aria-label` and `title`.
- Dialogs: focus in, focus trap, Esc to close, scroll lock, `aria-modal`.
- Never use `ink-faint` or `warning` for text people must read (see §2.9).
- Touch targets ≥ 32px in the console and ≥ 44px on student screens.
- Thin, quiet scrollbars: 8px, `line-2` thumb, transparent track.

---

## 10. Voice and microcopy

The interface sounds calm, plain and human:

- **Sentence case** everywhere: "Student scanner", "Full audit trail", "Run live QR attendance".
- Nav hints are 3–5 word verb phrases: "Write and launch quizzes", "Who did what, when".
- Page descriptions are one sentence that says what to do: "Open a session to put its check-in code on the venue screen."
- Reassure where people worry: "No login needed", "Your location is only used to confirm you are in the room. It is never shown to anyone."
- Greet by first name with the time of day: "Good morning, Priya".
- Counts read naturally: "21–40 of 134 students", "38 of 48 submissions".
- Relative times in mono, short: `4m`, `25m`, `2h`.
- Avoid jargon, exclamation marks and blame in errors.

---

## 11. Known gaps to fix in new builds

Found while auditing SymphoTrack. New products should start clean:

1. **Dark-mode primary button contrast.** White on `#3a8d52` is 4.1:1. Either
   darken dark-mode `brand` to about `#2f7b45`–`#327f48` for fills, or use
   `text-brand-ink`-style dark text on a lighter green.
2. **Button weights drift** between `font-semibold` and `font-bold`, and
   sizes between `text-xs` and `text-sm`. Standardise on **12px / 600** in the
   console and **14px / 600** on large CTAs.
3. **Inputs are redefined per page** (`.field` exists in 5+ files with
   different heights, radii and focus colours). Ship one `Input` component (§6).
4. **Arbitrary pixel sizes** (`text-[11px]` ×235, `text-[10px]` ×135). Add
   named steps (`--text-2xs: 10.5px`, `--text-meta: 11px`, `--text-ui: 13px`)
   to `@theme` and use them instead.
5. **Legacy aliases** (`primary`, `secondary`, `text-main`, `success`, …) only
   exist for old markup. Don't use them in new code.
6. **The shared package diverges.** `@symphozenlabs/ui` (`theme.css`/`tokens.css`)
   uses shadcn-style names and a different, lighter green (`--primary: #5a8a45`).
   Align it with this document by mapping:

   | shadcn var | SymphoZen token |
   |---|---|
   | `--background` | `canvas` |
   | `--card`, `--popover` | `surface`, `elevated` |
   | `--foreground` | `ink` |
   | `--muted` / `--muted-foreground` | `surface-2` / `ink-mute` |
   | `--primary` / `--primary-foreground` | `brand` / `#fff` |
   | `--secondary` / `--accent` | `brand-soft` / `surface-3` |
   | `--border`, `--input` | `line`, `line-2` |
   | `--ring` | `brand` |
   | `--destructive` | `danger` |
   | `--success`, `--warning`, `--info` | `brand`, `warning`, `info` |
   | `--radius` | `0.625rem` (= `rounded-xl`) |

---

## 12. Starting a new product: checklist

- [ ] Copy the `@theme`, dark-theme layers, `@layer base` and `@layer components`
      blocks from [src/routes/layout.css](src/routes/layout.css), dropping the legacy aliases.
- [ ] Load Geist, Geist Mono and Material Symbols Outlined in `app.html`.
- [ ] Add the pre-paint theme script and per-scheme `theme-color` meta tags.
- [ ] Build the shell: 256px sidebar, 60px sticky blurred header, 1440px main.
- [ ] Define one navigation map that feeds the sidebar, breadcrumb and command palette.
- [ ] Use shared Button / Input / Card / Badge / Modal / Toast / StatTile / Pagination /
      EmptyState components; don't restyle them per page.
- [ ] Pick the product's live signal (if any) and use lime only for it.
- [ ] Check contrast for any new colour pair (≥ 4.5:1 for text).
- [ ] Test light, dark, system, reduced motion, mobile (360px) and print.
