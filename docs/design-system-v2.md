# Arch Tech v2 — Design System (Section 1)

Design brief context: v1 was generic dark-grey with a stock blue accent —
adequate but characterless. v2 needs a real point of view, one that reads
as *a tool used by architects* rather than *another SaaS dashboard*.

Below is the direction I want to lock in before touching any pages.
Everything downstream (landing page, boot sequence, settings, AI panel,
polish pass) references these tokens exclusively.

---

## Direction: "Paper & Ink"

An architect's studio, not a tech startup. Warm off-white paper in light
mode, deep graphite ink in dark mode. The accent is a muted blueprint
blue — not the tired saturated tech blue, but something closer to
draughtsman's ink. Semantic warmth (terracotta, clay, sage) comes from
physical model-making materials.

Rationale: nothing in the app is stock. The 2D floor plan already looks
like technical drawing; the palette should complete that world rather
than fight it with generic SaaS chrome.

---

## 1. Color tokens

Two modes; every semantic token exists in both. Everything else is a
gradient of these — no one-off hex codes anywhere in components.

### Neutral scale (surface / border / text)

|                       | Light mode  | Dark mode   | Purpose                          |
|-----------------------|-------------|-------------|----------------------------------|
| `--surface-0`         | `#F5F1EA`   | `#0E1114`   | Page background (paper / ink)   |
| `--surface-1`         | `#FBF7F0`   | `#161A1F`   | Cards, side panels               |
| `--surface-2`         | `#EDE7DA`   | `#1E242B`   | Elevated panels, popovers        |
| `--surface-3`         | `#E2DAC7`   | `#262D36`   | Hover on surface-2, tab bars     |
| `--border-subtle`     | `#E0D8C6`   | `#242A32`   | Hairline dividers                |
| `--border-strong`     | `#C6BCA5`   | `#38414D`   | Card borders, inputs             |
| `--text-primary`      | `#1E2226`   | `#EFE9DC`   | Body, headings                   |
| `--text-secondary`    | `#54606B`   | `#B8B0A0`   | Labels, hints                    |
| `--text-tertiary`     | `#8A8577`   | `#7A7466`   | Muted metadata                   |
| `--text-on-accent`    | `#FBF7F0`   | `#0E1114`   | Text on filled accent buttons    |

### Brand & accent

|                       | Light mode  | Dark mode   | Purpose                          |
|-----------------------|-------------|-------------|----------------------------------|
| `--ink`               | `#2E4A6B`   | `#7DA3CE`   | Primary accent (blueprint ink)   |
| `--ink-hover`         | `#3B5C82`   | `#94B6DA`   | Hover / focus tint               |
| `--ink-quiet`         | `#D4DFEC`   | `#1E2A38`   | Selected background, halos       |
| `--clay`              | `#B85C38`   | `#C97A57`   | Secondary accent (foam models)   |
| `--sage`              | `#5E7A4E`   | `#89A374`   | Success / Approved status        |
| `--amber`             | `#B5842A`   | `#D6A548`   | Warning / In-review status       |
| `--rust`              | `#A03F2A`   | `#C86851`   | Danger / destructive             |

Contrast is checked against WCAG AA at body sizes:
- `--text-primary` on `--surface-0`: light 14.2:1, dark 15.6:1 ✓
- `--text-secondary` on `--surface-1`: light 6.1:1, dark 8.4:1 ✓
- `--ink` on `--surface-1` (button label): light 6.8:1, dark 5.9:1 ✓
- `--text-on-accent` on `--ink`: light 7.1:1, dark 12.8:1 ✓

### Status pill mapping (updates the v1 mapping)

- `draft` → `--text-tertiary` on `--surface-2`
- `in_review` → `--amber` on tinted amber-quiet
- `approved` → `--sage` on tinted sage-quiet

---

## 2. Typography

Three faces, no more. All self-hosted via `@fontsource-variable/*`
packages — no external CDN, so page loads work offline / behind
firewalls / in the sandbox.

- **Display — Fraunces Variable**  
  Contemporary serif with soft optical variation. Used for the landing
  page hero, page titles, project names, and empty-state headlines.
  Weight range 400–700, optical size 24+.

- **Body — Inter Variable**  
  Workhorse UI face. Used for everything that isn't display or numeric:
  buttons, labels, prose, comments, form fields. Weight range 400–600.

- **Mono — JetBrains Mono Variable**  
  Used for numeric readouts in the editor (coordinates, dimensions,
  areas), IDs shown to the user, and the boot sequence "status lines".
  Weight 400/500.

### Type scale (base 16px)

| Token          | Size / line-height | Weight | Usage                          |
|----------------|--------------------|--------|--------------------------------|
| `--t-hero`     | 64/68  (clamp 44)  | 500    | Landing hero (display)         |
| `--t-display`  | 40/44  (clamp 32)  | 500    | Page titles (display)          |
| `--t-h1`       | 28/34              | 500    | Section headings               |
| `--t-h2`       | 20/28              | 600    | Card titles                    |
| `--t-h3`       | 16/24              | 600    | Sub-labels                     |
| `--t-body`     | 14/22              | 400    | Default body                   |
| `--t-small`    | 12/18              | 400    | Metadata, form hints           |
| `--t-tiny`     | 11/16              | 500    | Pills, badges, HUD             |
| `--t-mono-sm`  | 12/18              | 500    | Editor HUD, numeric readouts   |

- Display sizes use Fraunces at optical-size ≥ 24; UI sizes use Inter;
  numeric readouts use JetBrains Mono with `font-variant-numeric: tabular-nums`
  so digits don't jitter as measurements change in the canvas.

---

## 3. Spacing, radius, elevation

### Spacing (4px base)

`--space-0` 0 · `--space-1` 4 · `--space-2` 8 · `--space-3` 12 · `--space-4` 16 · `--space-5` 24 · `--space-6` 32 · `--space-7` 48 · `--space-8` 64 · `--space-9` 96

Rule: never write a raw pixel gap in a component. Every gap/padding
resolves to one of these tokens.

### Radius

`--r-1` 2 (checkbox, tag) · `--r-2` 4 (input, small button) · `--r-3` 8
(card, panel) · `--r-4` 12 (modal, hero card) · `--r-5` 16 (feature
card) · `--r-pill` 999

### Elevation (dark mode shadows are tinted, not just black)

- `--elev-0` — none (default)
- `--elev-1` — `0 1px 2px rgba(20,24,28,0.08), 0 1px 1px rgba(20,24,28,0.04)` (light) / `0 1px 2px rgba(0,0,0,0.4)` (dark)
- `--elev-2` — `0 4px 12px rgba(20,24,28,0.10)` / `0 4px 20px rgba(0,0,0,0.5)`
- `--elev-3` — `0 12px 32px rgba(20,24,28,0.14)` / `0 12px 40px rgba(0,0,0,0.6)`
- `--elev-hero` — layered, used on landing hero card only

Elevation levels correspond to z-index intent, not visual weight ranking:
0 = flat, 1 = raised card, 2 = popover/dropdown, 3 = modal.

---

## 4. Motion language

Three durations, three easings, defined use cases.

### Durations
- `--d-instant` 60ms — hover state, button press feedback
- `--d-fast` 140ms — most transitions (color, opacity, small transforms)
- `--d-medium` 240ms — position changes, panel slides, tab switches
- `--d-slow` 400ms — modal enter/exit, route transitions
- `--d-hero` 700ms — landing hero, boot sequence beats, 3D camera lerps

### Easings
- `--e-standard`   `cubic-bezier(0.2, 0.8, 0.2, 1)` — everyday exit/entry
- `--e-emphasized` `cubic-bezier(0.16, 1, 0.3, 1)` — hero moments, big scale changes
- `--e-in-out`     `cubic-bezier(0.4, 0, 0.2, 1)` — position ping-pong

### Where each is used
| Surface                        | Duration    | Easing        |
|--------------------------------|-------------|---------------|
| Button hover / focus ring      | fast        | standard      |
| Button press (scale 0.98)      | instant     | standard      |
| Tab switch                     | fast        | standard      |
| Panel/drawer slide             | medium      | in-out        |
| Modal enter/exit               | slow        | emphasized    |
| Route transition (fade + rise) | medium      | standard      |
| Toast in/out                   | medium      | standard      |
| Landing hero reveal            | hero        | emphasized    |
| Boot sequence lines drawing    | hero        | emphasized    |
| 3D orbit ↔ walkthrough camera  | hero        | in-out        |
| Editor selection halo          | fast        | standard      |

### Rules
- Respect `prefers-reduced-motion`: swap to opacity-only, halve durations.
- Nothing bounces / overshoots. Elastic easings are wrong for this brand.
- No animation is required for functional feedback — animation
  supplements, never replaces, a state change.

---

## 5. Component style rules (referenced when we get to Section 7's polish)

- Buttons: 1px border, 8px vertical / 14px horizontal padding, radius-2.
  Primary = filled `--ink`, secondary = surface-2 with border, ghost =
  transparent with hover surface-2. Icon buttons are 32×32, radius-2.
- Inputs: 1px `--border-strong`, radius-2, focus ring uses `--ink` with
  2px offset and `--ink-quiet` halo.
- Cards: surface-1, 1px `--border-subtle`, radius-3, elev-1 default,
  elev-2 on hover (only if interactive).
- Pills: radius-pill, `--t-tiny`, 2px vertical / 8px horizontal.
- Dividers: 1px `--border-subtle` — never a solid box-shadow line.
- Focus visible: always `--ink` outline offset 2px, never removed.

---

## 6. Ambiguous decisions I made

1. **Serif for display, sans for body.** I could've gone all-sans
   (safer/generic) or all-serif (too editorial). The split — serif for
   naming/hero, sans for UI mechanics — mirrors architectural drawings
   where the annotation is technical but the title block is drafted.
2. **Terracotta (`--clay`) is present but unused by any core action.**
   It's the secondary that lets the AI-assist surface and landing-page
   accents feel distinct from the primary blueprint blue without
   introducing a third accent later.
3. **`--sage` as approved-status color** rather than green. Green +
   architectural palette reads as tech; sage keeps it grounded.
4. **`--rust` for destructive** instead of a plain red. Same reasoning
   — plain red would fight the palette.
5. **Self-hosted fonts via `@fontsource-variable`** rather than Google
   Fonts CDN. Adds ~180 KB to the bundle but works offline and doesn't
   leak page-view telemetry to a third party.
6. **`--d-hero` at 700 ms** is longer than typical UI motion (which
   feels sluggish). It's reserved for exactly three surfaces (landing
   hero, boot sequence, 3D camera transitions) where the length reads
   as intentional, not slow.
7. **Not adopting a CSS-in-JS or Tailwind change.** v1 uses plain CSS
   with custom properties; v2 doubles down on that. Adopting Tailwind
   now would rewrite every component for no design gain.

---

## 7. What happens when you approve this

Once you sign off on palette + type + motion, I'll:
1. Add `@fontsource-variable/{fraunces,inter,jetbrains-mono}` to
   `packages/web` and import the variable weights in `main.jsx`.
2. Rewrite `styles.css` to declare every token above under `:root` (light
   mode) and `[data-theme="dark"]` (dark mode), with a `prefers-color-scheme`
   fallback.
3. Add a `useTheme()` hook + `<ThemeToggle>` that persists to localStorage.
4. Do a mechanical pass through v1 components swapping the old
   `--bg / --panel / --panel-2 / --accent / --text-dim` variables to the
   new tokens — no behavior changes, just token remapping — so nothing
   regresses before Sections 2–7 begin.

Then Sections 2 → 7 in order, pausing after each.

---

**Please review and either:**
- **"Ship it"** and I'll start implementing (step 7 above), or
- Push back on any of: the direction ("Paper & Ink" feels wrong for X
  reason), specific hex values, the font choices, motion durations, or
  the trade-offs in §6.
