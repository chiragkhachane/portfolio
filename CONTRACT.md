# CONTRACT.md — Foundation contract (Phase 1, LOCKED direction)

This file is **law** for the parallel section agents and the Integration agent.
Foundation owns: `index.html`, `css/tokens.css`, `css/base.css`,
`css/components.css`, `js/main.js`, `js/webgl/hero-world.js`, image cleanup.

**Read this first. Then read `COPY.md` (verbatim strings) and `_legacy/index.html`
(content source).**

---

## 0. Hard rules (non-negotiable — the user rejected 3 prior attempts; honor this)

- **Theme = WHITE base + BLACK feature sections MIXED IN.** Near-white page
  surfaces with full-black (`#0A0A0A`) sections interleaved for high-contrast
  **editorial rhythm**. NOT warm cream. NOT all-dark. NOT all-light.
- **ONE restrained accent = signal red**, used sparingly (a word, a tick, a
  status dot, the primary button). Never as fills/glows across a section.
- **Fonts:** Archivo (body/UI) + Archivo Expanded (display). Heavy weight, strong
  size contrast. Already loaded in `<head>`.
- **Full screen width.** Sections are full-bleed (`100%` width via `.container`,
  generous `--gutter`). The old 1320px cap is GONE. Only long-form text columns
  get a readable cap via `.measure`.
- **Everything flowing.** Smooth GSAP scroll-reveals + transitions, intentional
  and **varied** (not one uniform fade). **Native scroll** (no Lenis, no
  smooth-scroll lib). Animate **only** `transform`, `opacity`, `clip-path`,
  `filter`.
- **NO custom cursor.** Native cursor only. The `.cursor-ring`/`.cursor-dot` DOM,
  CSS, and the `js/ui/cursor.js` import are all removed. `data-magnetic` is fine
  (subtle pull, native pointer). Do NOT reintroduce `html[data-cursor]{cursor:none}`.
- **NO emoji.** Use the inline SVG sprite (§7). Font Awesome only for residual
  brand glyphs with no sprite icon.
- **NO em-dashes in copy.** Use a colon, period, or "to" (e.g. "0 to 1", "May 2024,
  Present"). Use ONLY the tokens in §1 — never hardcode hex; reference `var(--token)`.
- **Accessibility:** real `<a href>` anchors, `:focus-visible` (global), `aria-label`s
  per COPY, no scroll traps, keyboard operable. Text contrast >= 4.5:1 (near-white on
  black sections, near-black on white).
- **One writer per file.** Each section agent owns `partials/<name>.html`,
  `css/sections/<name>.css`, `js/sections/<name>.js`. Do NOT touch Foundation files.

---

## 1. Design tokens (`css/tokens.css`)

Reference via `var(--token)`. **Two themes**, flipped by `data-theme`:
`:root` = LIGHT (default), `[data-theme="dark"]` = BLACK feature section.

### Semantic aliases (USE THESE — they flip automatically with `data-theme`)
| Alias | Light value | Dark value | Use |
|---|---|---|---|
| `--surface`    | near-white | `#0A0A0A`     | section/page ground |
| `--surface-2`  | white      | raised black  | cards, panels |
| `--surface-3`  | faint gray | higher black  | insets |
| `--text`       | near-black | near-white    | primary text |
| `--text-soft`  | gray ~6.6:1| gray ~7:1     | secondary text |
| `--text-dim`   | gray ~4.7:1| gray ~4.6:1   | tertiary / large only |
| `--line`       | light rule | dark rule     | hairlines |
| `--line-soft`  | lighter    | darker        | faint hairlines |
| `--rule`       | ink rule   | bone rule     | heavy editorial separator |

**Accent (constant across themes):** `--accent` signal red `oklch(58% 0.218 27)` ·
`--accent-press` (darker, AA on white text) · `--accent-glow` · `--accent-ink`
(text on the red fill).

**Legacy names still resolve** (mapped to the active theme so existing section CSS
keeps working): surfaces `--bg --obsidian --obsidian-raise --obsidian-high`;
text `--bone --bone-soft --bone-dim`; `--metal --metal-dim`; `--shadow`.
Prefer the semantic aliases in new CSS.

**`data-theme="dark"` usage:** put `data-theme="dark"` on a `<section>`/`<nav>`/
`<footer>` root. `base.css` paints `{ background: var(--bg); color: var(--text); }`
for it, and tokens.css re-binds every alias inside. No other work needed to flip a
section. Scope your section CSS to the aliases and it inverts for free.

**Fonts:** `--font-display` (Archivo Expanded) · `--font-body` (Archivo) ·
`--font-mono` (Archivo + tabular-nums, NOT a real mono).

**Type scale:** `--fs-display` (up to 7rem) · `--fs-h2` · `--fs-h3` · `--fs-lead` ·
`--fs-body` · `--fs-small` · `--fs-eyebrow`. Line heights `--lh-display .96` ·
`--lh-heading 1.05` · `--lh-body 1.6`.

**Width system:** `--container-wide: 100%` (full-bleed) · `--container-max` (legacy
alias -> wide) · `--measure: 66ch` (text columns) · `--gutter`
(`clamp(1.25rem, .6rem + 4vw, 5rem)`).

**Spacing** `--sp-1..8`, `--section-pad-y`. **Radii** `--r-sm/md/lg` (mostly square),
`--r-pill`. **Motion** `--ease-out` `--ease-inout` `--dur-fast/.base/.slow`.
**Z-index** `--z-canvas -2` · `--z-grain 1` · `--z-content 2` · `--z-nav 100` ·
`--z-loader 9999`.

---

## 2. Layout / global classes (`css/base.css`)

- `.container` — **full-bleed**: `width:100%`, `max-width: var(--container-wide)`,
  `padding-inline: var(--gutter)`. Spans the screen. Use for every section wrapper.
- `.measure` — `max-width: var(--measure)` (~66ch). Apply to **long-form prose
  blocks only**, never to whole sections.
- `.section` — vertical rhythm + `z-index: var(--z-content)`.
- `[data-theme="dark"]` — paints the black ground + near-white text (see §1).
- Typography roles: `.display` `.section-title` `.lead` `.eyebrow`
  (`.eyebrow--tick` in components) `.mono` `.serif` (`.serif` = display font)
  `.accent-word` (red). `.visually-hidden`, `.skip-link`, custom scrollbar, grain,
  icon helper, `.svg-sprite` — global, leave alone.
- **Grain** is a very subtle fixed `body::after` (opacity .02, multiply) — kept light
  on white. Do not amplify it.
- Reduced-motion + `html[data-tier="0"] [data-reveal]` force reveals visible
  (global). You still must guard JS on `ctx.tier`/`ctx.reduced`.
- **No custom-cursor CSS exists** anymore. Native pointer only.

`#bg-canvas` is `position:fixed; inset:0; z-index:-2; display:block;
pointer-events:none` — a site-wide subtle WebGL layer behind everything. The hero
mounts its OWN canvas (see §8). Section backgrounds use `--surface`/`--bg`/etc.

---

## 3. Shared components (`css/components.css`)

Compose; do not redefine: `.btn` + `.btn-accent` (red fill, light ink) + `.btn-ghost`
(ink outline, inverts on hover) + `.btn-icon` (square). `.chip` (hairline). `.card`
(raised surface, hairline, `--shadow`). `.status-pill` `data-status="live|prototype|build"`
(CSS dot, live pulses accent). `.badge`. `.status-dot` (+ `--ping`). `.section-head`.
`.device-frame` + `.device-frame__bar` + `.device-frame__dot`. Magnetic hook:
`data-magnetic` (optional `data-magnetic-strength="0.4"`) — wired on tier 1.
`data-cursor` may remain in markup (harmless: it just sets `cursor:pointer`); the
custom-cursor JS is gone.

---

## 4. Section theme assignments (the editorial RHYTHM — set on the section roots in index.html)

White (default, no attr) and black (`data-theme="dark"`) alternate:

| Order | Section | Theme | Notes |
|---|---|---|---|
| nav      | `nav`          | **adaptive/white** | no `data-theme` — sits over white hero; dark text |
| 1 | `hero`         | **WHITE** | the signature 3-col hero (§5) |
| 2 | `strips`       | **DARK**  | featured-in + stats + trusted, high-impact band |
| 3 | `about`        | **WHITE** | about + why-me + highlights + stack |
| 4 | `experience`   | **DARK**  | timeline with accent filament |
| 5 | `projects`     | **WHITE** | Selected Work (full-bleed h-track) + PulseScribe |
| 6 | `testimonials` | **DARK**  | quote stage |
| 7 | `contact`      | **WHITE** | form + channels |
| footer | `footer`     | **DARK**  | dark anchor |
| sticky-hire-bar | —      | own | mobile CTA |

Section agents: **do NOT hardcode light/dark colors.** Reference the semantic
aliases (`--surface`, `--text`, `--line`, ...) and your section inverts correctly
in whichever theme Integration assigns its root. If your section looks wrong in the
opposite theme, you used a raw value — fix it to an alias.

---

## 5. Hero markup structure (Foundation owns; the signature the user loves)

Root: `<section class="section s-hero" id="home">` (WHITE, no data-theme). Anchor
`#home` must exist. Structure:

```
.s-hero
  canvas.hero-canvas[data-hero3d]      <- hero-local 3D mount (BEHIND the cutout)
  .s-hero__grid                        <- 3 cols: 1fr | cutout | 1fr
    .s-hero__left
      .s-hero__status (.s-hero__dot)   <- "Open to AI product roles"
      h1.s-hero__headline              <- COPY headline; "AI" = <span class="scramble accent-word" data-text="AI">AI</span>
        span.s-hero__line  (x3)
    figure.s-hero__photo               <- CENTER, transparent cutout
      img.s-hero__photo-img            <- src="Chirag_Profile_BG_removed-clean.png"
    .s-hero__right
      p.s-hero__lead                   <- COPY intro
      .s-hero__cta                     <- btn-accent "Hire me" (Calendly) / btn-ghost "Résumé" (Drive) / btn-icon LinkedIn
  a.s-hero__scroll[href="#about"]      <- "See the work" cue
```

The portrait is a **transparent PNG cutout** (no frame box, soft drop-shadow grounds
it). `css/sections/hero.css` (Foundation) owns the layout; the **3D world agent owns
what renders on `.hero-canvas`**.

---

## 6. Section JS modules (`js/sections/<name>.js`)

- Export `export function init(ctx) { ... }`. No import-time side effects.
- `ctx = { tier, reduced, gsap, ScrollTrigger, lenis }`.
  - `tier`: `0 | 1 | 2` (0 = no motion/WebGL; 1 = full; 2 = mobile/low-power).
  - `reduced`: boolean (`prefers-reduced-motion`).
  - `gsap`, `ScrollTrigger`: plugin-registered (ScrollTrigger, SplitText, CustomEase).
  - `lenis`: **always `null`** (native scroll). Do not use it.
- `main.js` lazy-imports `./sections/<name>.js` for
  `[nav, hero, strips, about, experience, projects, testimonials, contact, footer]`
  after `window.load`, each in try/catch. A missing/throwing module never breaks the page.
- Import shared helpers by relative path (`'../motion/...'`); libs by bare specifier
  (`'gsap'`, `'gsap/ScrollTrigger'`, `'gsap/SplitText'`, `'gsap/CustomEase'`, `'three'`).
- **Motion guard pattern:** `if (ctx.tier === 0 || ctx.reduced) return;` then animate
  only transform/opacity/clip-path/filter. Vary the reveals — masked line wipes,
  letter-swaps, kinetic scroll, stacking cards — NOT one uniform fade everywhere.
- Reveal API: add `data-reveal="up|fade|scale|line|split"`; `main.js` calls
  `initReveal(ctx)` once. Do NOT also set `opacity:0` in CSS on `[data-reveal]` (double-hide).

---

## 7. Inline SVG icon sprite (in `index.html`, hidden)

`<svg class="icon" aria-hidden="true"><use href="#i-target"/></svg>`. Ids:
`i-target` · `i-growth` · `i-bridge` · `i-rocket` · `i-spark` · `i-dot` · `i-arrow` ·
`i-linkedin` · `i-github` · `i-mail` · `i-monogram`. No emoji; no Font Awesome except
residual brand glyphs.

---

## 8. Hero 3D — `window.__hero3d` (Foundation infra; world agent fills the visuals)

- **Canvas selector:** `.hero-canvas` / `[data-hero3d]` inside `.s-hero`. CSS places it
  `position:absolute; inset:0; z-index:0` — BEHIND the cutout (`z-index:2`), in front of
  `#bg-canvas`. Never blocks first paint.
- **Module:** `js/webgl/hero-world.js`, lazy-imported by `main.js` only on
  `ctx.tier >= 1 && !ctx.reduced`. Real Three.js (r0.160, import specifier `"three"`).
- **API the world agent MUST keep stable** (main.js depends on it):
  ```js
  export function init(ctx, canvas) -> world | null   // null => page renders without 3D
  world.render(time, dt)   // registered into the single rAF loop via setWebglRender
  world.setReveal(v 0..1)  // hero entrance reveal (optional)
  world.setScroll(p 0..1)  // scroll-progress hook (optional)
  world.dispose()          // full GPU teardown; main.js calls on demotion to tier 0
  ```
- `main.js` stores the return on `window.__hero3d` and registers `world.render`.
  Anyone calling it must guard: `window.__hero3d?.setScroll(p)`.
- Requirements (already met by the Foundation default; keep them): DPR-capped, sized to
  the **canvas box** (not window), monochrome-friendly (quiet near-ink field + sparse
  signal-red, transparent so the white hero shows through), handles
  `webglcontextlost/restored`, disposes geometry+material+renderer.
- The current default is a drifting depth-faded point lattice with pointer parallax —
  **the world agent may replace the visible content** (e.g. ASCII/displaced geometry)
  but must honor the API + constraints above. NOT aurora/beams/globe.

---

## 9. Import map specifiers (exact bare names, in `index.html`)

```
three               -> three@0.160.0 (build/three.module.js)
gsap                -> gsap@3.13.0
gsap/ScrollTrigger  -> gsap@3.13.0 ScrollTrigger
gsap/SplitText      -> gsap@3.13.0 SplitText
gsap/CustomEase     -> gsap@3.13.0 CustomEase
gsap/DrawSVGPlugin  -> gsap@3.13.0 DrawSVGPlugin   (NEW: loader + SVG path draws)
gsap/Flip           -> gsap@3.13.0 Flip            (NEW: layout transitions)
three               -> three@0.160.0 (build/three.module.js)
lenis               -> lenis@1.1.18  (present but UNUSED — native scroll)
```
All plugins are pre-registered in `main.js`:
`gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, DrawSVGPlugin, Flip)`.
Sections import them by bare specifier (e.g. `import { Flip } from 'gsap/Flip'`)
and may use them without re-registering. Two shared `CustomEase`s are registered
once in `main.js` and referenced by name: **`'flow'`** (long expo-like settle) and
**`'flowInOut'`** (symmetric smooth). Prefer these for reveals.

---

## 10. Section markers in `index.html` (Integration fills these)

In DOM order — before `<main>`: `nav`. Inside `<main>`: `hero`, `strips`, `about`,
`experience`, `projects`, `testimonials`, `contact`. After `<main>`: `footer`,
`sticky-hire-bar`. The page is valid and loads with no JS errors even when slots are
empty. Anchor ids that MUST exist: `#home`, `#about`, `#experience`, `#projects`,
`#contact` (legacy `#design` lands inside Projects).

**Selected Work is FULL-WIDTH** and must not clip. The wrapper is full-bleed; the
selected-work agent owns the horizontal track (do not let a left-clipping container box it).

**Selected Work is now 3 panels (was 4).** PulseScribe was folded into Vantrexia and
removed as a standalone flagship. The track is: `01/03` Vantrexia · `02/03` MyTreks ·
`03/03` Patient Risk Stratification. `data-panel` is `0,1,2`; rail `data-seg` is `0,1,2`.
The legacy `#design` anchor + `data-design-anchor` now live on the **Vantrexia** case
(`#case-vantrexia`). The projects-section JS must scope to 3 panels (do not assume 4).

---

## 9b. REFINEMENT PASS — flow.js, loader, PulseScribe fold, motion conventions (Phase 2)

This is a **refinement** of the accepted white+black editorial base, not a rebuild.
User verdict to fix: motion not awe-inspiring, 3D weak, hero photo too small, logos
vanish on black bands, some text unreadable, experience animation distracting,
testimonial rendered with no spaces between words, PulseScribe must fold into Vantrexia.

### Motion conventions (the GSAP-demo north star — apply EVERYWHERE)
Study: scrubbed-bento-gallery, image-sequence, draw-a-path, complex-timeline.
- **Scrub everything** that tracks scroll. Use a **numeric** scrub (`1` to `1.5`),
  never `scrub: true` — the lag is what makes it buttery. Default lives in
  `flow.SCRUB` (1.2).
- **Long eases.** Use `power3.out` / `expo.out` / the registered `'flow'` /
  `'flowInOut'` CustomEases. No back/elastic, no short/snappy eases.
- **Smooth layered parallax** across sections — small `yPercent` drifts (-8..12),
  scrub-linked, layered so foreground/background move at different rates.
- **Nothing twitchy or distracting.** The experience timeline especially must be
  SUBTLE: gentle scrubbed filament draw + soft reveals, not jumpy node pops.
- Animate **only** transform / opacity / clip-path / filter. Tier/reduced guards
  on all of it.

### `js/motion/flow.js` — shared smooth-flow API (Foundation owns; sections import)
`import * as flow from '../motion/flow.js';` All helpers are no-ops on low motion
when you pass `ctx` (they return `null`), so callers stay terse.
- `flow.SCRUB` — `1.2`. The default scrub smoothing. Use for scroll-linked tweens.
- `flow.EASE` — `{ out:'power3.out', inOut:'power2.inOut', expo:'expo.out',
  flow:'flow', flowInOut:'flowInOut' }`.
- `flow.lowMotion(ctx)` -> bool. True when `tier===0 || reduced`.
- `flow.parallax(el, { from=0, to=-12, scrub=SCRUB, start, end, prop='yPercent', ctx })`
  -> Tween. Subtle scrub-linked drift. Use `prop:'xPercent'` for horizontal.
- `flow.reveal(targets, { from, duration=1.1, ease=EASE.flow, stagger=.08, start='top 80%', trigger, ctx })`
  -> Tween. One-shot long-eased entrance (rise+fade by default). Clears props on low motion.
- `flow.scrubTimeline(trigger, { start, end, scrub=SCRUB, pin=false, ctx })`
  -> paused Timeline pre-wired to a scrub ScrollTrigger. Add `.to/.from` choreography.
- `flow.onScroll(trigger, vars)` -> ScrollTrigger. Thin create() wrapper.

### Draw-a-path loader (Foundation, done)
`#pageLoader` now holds an inline CK-signature SVG (`.loader-sig`, paths marked
`[data-loader-path]`). `main.js dismissLoader()` runs `drawSVG: 0% -> 100%`
(staggered, `'flow'` ease) then a `clip-path` wipe, then sets `data-done`.
Reduced-motion / tier 0: CSS shows the finished signature instantly and we dismiss
fast. The 6s failsafe in `index.html` is unchanged.

### Hero photo size — ACTION FOR THE HERO AGENT (`css/sections/hero.css`)
User says the cutout is too small/off. **Enlarge it.** Current `.s-hero__photo`
`max-width: 38vw` (desktop) is too small. Target: center column
`max-width: min(46vw, 620px)`, **bottom-aligned and grounded** (align-self/justify the
figure to the baseline of the hero grid so it sits planted, soft drop-shadow only —
no frame box). Scale the responsive breakpoints up proportionally
(960px: ~min(56vw,520px); 640px: keep it dominant, e.g. min(78vw,360px)).
Foundation did NOT edit hero.css — this is the hero agent's task.

### Logos/icons visibility on BLACK bands — ACTION FOR strips + experience agents
Logos vanish as dark squares on `data-theme="dark"` sections (strips, experience).
Fix in your section CSS: give logo `<img>` a light treatment on dark ground, e.g.
a near-white plate/chip behind each logo, or `filter: brightness(0) invert(1)` for
mono marks, or `background: var(--surface-2); padding; border-radius` tiles so the
logo reads. Verify each logo is visible on black. Foundation does not own these files.

### Testimonial "no spaces between words" bug — ACTION FOR testimonials agent
The **static HTML copy is correct** (spaces present; Joe Trapp quote updated to the
`$7M` version). The no-space rendering is a JS bug in `js/sections/testimonials.js`
(likely a SplitText words/chars rejoin or a `textContent` rebuild dropping whitespace).
Fix it there. Also: the standalone PulseScribe `.s-testimonials__design` / `.tm-proto`
markup was REMOVED from `index.html`; the matching CSS in
`css/sections/testimonials.css` (lines ~203-286) is now **dead** — remove it.

### New Vantrexia case markup (Foundation added; projects agent should style)
The Vantrexia case body now has a `<p class="case__note">` with an inline
`<a class="case__inline-link">` ("See the prototype" -> PulseScribe Figma). Style
`.case__note` (small, `--text-soft`) and `.case__inline-link` (underline, accent on
hover) in `css/sections/projects.css`. They render acceptably unstyled if missed.

---

## 11. Curated component shortlist — QUESTION EVERY PICK

From a survey of 21st.dev. Use **distinctive, non-cliche** patterns. For each section,
ask: *"Is this the first thing every AI portfolio reaches for?"* If yes, pick something
more distinctive from the preferred lanes.

**BANNED (first-instinct / cliche):** Aurora, Sparkles, Meteors, Beams, Globe, Bento
grid, generic Marquee, Spotlight, Typewriter, Lamp, gradient-text, glassmorphism /
`backdrop-filter: blur`.

**Preferred lanes (vary across sections — do not repeat one everywhere):**
- masked / clip line reveals (vertical-cut-reveal)
- letter-swap / scramble-on-hover (hero "AI" uses scramble-decode)
- kinetic scroll galleries / horizontal pinned tracks
- stacking / tilted scroll cards
- animated SVG line paths (e.g. experience filament)
- ASCII / displaced-geometry 3D (hero world lane)

Animate transform/opacity/clip-path/filter only. Guard on `ctx.tier`/`ctx.reduced`.

---

## 12. Real-asset paths

- **Hero portrait (cutout, transparent):** `Chirag_Profile_BG_removed-clean.png`
- **Social/photo (og, twitter, JSON-LD):** `Chirag_Profile_Pic-clean.png`
  (the old `CK_Webiste_image.*`, `Chirag_Profile_Pic_Oct22.png`,
  `Chirag_Profile_BG_removed.png`, `Chirag_Profile_Pic.png` are **deleted** — do not
  reference them.)
- Logos in `logos/`. Highland logo is a remote googleapis URL (see legacy/strips).
- Resume: `https://drive.google.com/file/d/1Kh1am9cxGJLR0DuCXegni8BpieXfjK-l/view?usp=sharing`
- Calendly: `https://calendly.com/chiragkhachane-ck71/30min`
- Formspree: `https://formspree.io/f/xdkorrnd`
- PulseScribe embed: `https://embed.figma.com/proto/62H6uWCA1sKf6ME08QAEXz/PulseScribe?...&embed-host=share`

---

## 13. Handoff checklist (per section)

- [ ] Root `<section class="section s-<name>" [data-theme="dark"] [id]>`; CSS scoped under `.s-<name>`.
- [ ] Only semantic aliases / tokens — zero hardcoded colors; no blur/rainbow/glow/emoji/em-dash.
- [ ] Full-bleed `.container`; `.measure` only on prose columns; nothing clips horizontally.
- [ ] `init(ctx)` exported; no import-time side effects; guarded on `ctx.tier`/`ctx.reduced`.
- [ ] Reveals are VARIED (not all `fade`); via `data-reveal` and NOT also `opacity:0` in CSS.
- [ ] Real `<a href>`; `aria-label`s per COPY; keyboard operable; no scroll trap.
- [ ] Copy verbatim from `COPY.md`. `window.__hero3d` calls use optional chaining.
- [ ] Page still renders if your JS throws (Integration loads it in try/catch).
