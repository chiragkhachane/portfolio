# CONTRACT.md — Foundation contract for the parallel build phase

This file is **law** for the 8 parallel section agents and the Integration agent.
The Foundation phase wrote: `index.html`, `css/tokens.css`, `css/base.css`,
`css/components.css`, all `js/core/*`, all `js/motion/*`, `js/ui/*`, `js/main.js`.

**Read this first. Then read `COPY.md` (verbatim strings) and `_legacy/index.html` (content source).**

---

## 0. Hard rules (non-negotiable)

- **All-dark "Obsidian" system.** No light/paper surfaces. No rainbow gradients.
  No glassmorphism / `backdrop-filter: blur`. No colored glows — hairline borders only.
- **NO emoji anywhere.** Use the inline SVG sprite (see §7). Font Awesome is allowed
  ONLY for residual brand glyphs that have no sprite icon.
- **Use ONLY the tokens in §1.** Never hardcode hex values. Reference `var(--token)`.
- **Fonts:** Instrument Serif (display headings, weight 400, never bold), Inter (body/UI),
  JetBrains Mono (eyebrows / labels / numbers).
- **Motion:** every animation must guard on `ctx.tier` AND `prefers-reduced-motion`.
  Tier 0 = instant/visible (no WebGL, no scrub, no scroll-trap). Animate only
  `transform`, `opacity`, `clip-path`.
- **One writer per file.** Each section agent owns exactly three files:
  `partials/<name>.html`, `css/sections/<name>.css`, `js/sections/<name>.js`.
  Do NOT touch `index.html`, `css/tokens.css`, `css/base.css`, `css/components.css`,
  `js/main.js`, `js/core/*`, `js/motion/*`, `js/ui/*`, or another section's files.
- **Accessibility:** real `<a href>` anchors, `:focus-visible` (handled globally),
  `aria-label`s per `COPY.md`, no scroll traps, keyboard operable.

---

## 1. Design tokens (`css/tokens.css`, on `:root`)

Reference via `var(--token)`. Do not redefine.

**Surfaces:** `--bg #08080A` · `--obsidian #0B0B0E` · `--obsidian-raise #141419` · `--obsidian-high #1C1C22`
**Hairlines:** `--line #26262E` · `--line-soft #1A1A20`
**Text:** `--bone #F4F1EA` · `--bone-soft #9A9AA6` · `--bone-dim #6E6E78`
**Accent (lime):** `--accent #C8FF3D` · `--accent-press #A6DC1F` · `--accent-glow rgba(200,255,61,.22)`
**Metal:** `--metal #8A8FA3` · `--metal-dim #5A5E6B`
**Shadow (only one):** `--shadow`
**Semantic aliases:** `--surface` `--surface-2` `--surface-3` `--text` `--text-soft` `--text-dim`

**Fonts:** `--font-display` · `--font-body` · `--font-mono`

**Type scale:** `--fs-display` · `--fs-h2` · `--fs-h3` · `--fs-lead` · `--fs-body` · `--fs-small` · `--fs-eyebrow`
**Line heights:** `--lh-display` · `--lh-heading` · `--lh-body`

**Spacing (8px base):** `--sp-1`..`--sp-8` · `--section-pad-y` · `--container-max 1400px`
**Radii:** `--r-sm 8px` · `--r-md 14px` · `--r-lg 20px` · `--r-pill 100px`
**Motion:** `--ease-out cubic-bezier(.16,1,.30,1)` · `--ease-inout cubic-bezier(.65,0,.35,1)` ·
`--dur-fast .18s` · `--dur-base .32s` · `--dur-slow .6s`
**Z-index:** `--z-canvas -2` · `--z-grain 1` · `--z-content 2` · `--z-nav 100` · `--z-cursor 9000` · `--z-loader 9999`

---

## 2. Global element/role classes (`css/base.css`)

Already provided — use, don't redefine:
- `.eyebrow` (mono, uppercase, +.18em, metal) · `.eyebrow--tick` (lime leading tick, in components)
- `.display` (font-display) · `.section-title` (font-display, --fs-h2) · `.lead`
- `.accent-word { color: var(--accent) }` — wrap the lime word in titles, e.g.
  `About <span class="accent-word">Chirag</span>`
- `.mono` · `.serif`
- `.container` (max 1400px, fluid padding) · `.section` (vertical rhythm + z-index)
- `.divider` / `.hairline` (1px line)
- `.visually-hidden` (for SR-only labels)
- `.skip-link`, custom scrollbar, grain, cursor styles — all global, leave alone.
- Reduced-motion + tier-0 reveal reset is global. `html[data-tier="0"] [data-reveal]`
  and the `prefers-reduced-motion` block force reveals visible — you still must guard JS.

`#bg-canvas` is fixed at `z-index:-2`. Your section backgrounds are transparent or use
`--bg`/`--obsidian`/`--obsidian-raise` so the aurora can bleed where intended.

---

## 3. Shared components (`css/components.css`)

Compose these; do not redefine:
- `.btn` + `.btn-accent` (lime fill / ink `#08080A` text) + `.btn-ghost` (hairline) + `.btn-icon` (round)
- `.chip` (mono, hairline, no fill — use for tech tags)
- `.card` (obsidian-raise, hairline, radius `--r-md`, `--shadow`)
- `.status-pill` with `data-status="live|prototype|build"` (CSS dot, no emoji; `live` pulses lime)
- `.badge` (lime hairline label)
- `.status-dot` (+ `.status-dot--ping` for the "available" badge)
- `.section-head` (eyebrow + title + lead stack)
- `.device-frame` + `.device-frame__bar` + `.device-frame__dot` (projects previews; hairline chrome)
- Magnetic/cursor hooks: add `data-magnetic` (optional `data-magnetic-strength="0.4"`) and
  `data-cursor` attributes — the UI layer wires them on tier 1.

---

## 4. Section partial structure

Each section agent produces `partials/<name>.html`. Integration inlines its contents into the
matching `<!-- SECTION:<name> -->...<!-- /SECTION:<name> -->` markers in `index.html` (§6).

**Root element convention (required):**
```html
<section class="section s-<name>" data-theme="dark" id="<anchor-id-if-any>">
  <div class="container"> ... </div>
</section>
```
- `s-<name>` is your CSS namespace root. **Scope ALL your selectors under `.s-<name>`**
  (e.g. `.s-about .card { ... }`) so styles never leak across sections.
- Nav and Footer are not inside `<main>`. Nav root may be `<nav class="s-nav">…`,
  footer `<footer class="s-footer">…`. Sticky bar fills the `sticky-hire-bar` slot.
- **Anchor IDs that MUST exist** (anchors/nav depend on them):
  `#home` (hero root), `#about`, `#experience`, `#projects`, `#contact`.
  (Legacy `#design` is folded into Projects — keep a `#design`-targetable element inside
  the projects section if you want the design sub-nav to work, otherwise drop the nav link.)

---

## 5. Reveal API (declarative, `js/motion/reveal.js`)

Add `data-reveal="<type>"` to any element to animate it in on scroll.
`main.js` calls `initReveal(ctx)` once at boot; `ScrollTrigger.batch` fires at `top 85%` with stagger.

**Types:** `up` (fade + rise 40px) · `fade` · `scale` (from .94) · `line` (clip-path wipe up) ·
`split` (per-line; pair with the SplitText helper — see below).

- Initial hidden states are set by `reveal.js`. **Do not** also set `opacity:0` in your CSS for
  `[data-reveal]` elements (double-hide → flash). If you need a custom reveal, run your own
  GSAP in your `init(ctx)` and DON'T add `data-reveal`.
- Tier 0 / reduced motion: everything is forced visible (global CSS + JS guard).
- Optional masked per-line headline reveal: `import { splitLines } from '../motion/split.js'`
  then `await splitLines(el, ctx, { autoplay: true })`. It waits for `document.fonts.ready`
  internally (avoids CLS). Returns `{ animate, lines }` or `null` on tier 0.
- Scramble-decode: `import { scramble } from '../motion/scramble.js'`;
  `scramble(el, 'AI', ctx, { duration: 0.9 })`. Pre-sizes to avoid reflow. The hero "AI" word
  should be `<span class="scramble" data-text="AI">AI</span>` (see COPY).

---

## 6. Section JS modules (`js/sections/<name>.js`)

- Each module **must** export `export function init(ctx) { ... }`.
- `ctx = { tier, reduced, gsap, ScrollTrigger, lenis }`.
  - `tier`: `0 | 1 | 2` (0 = no motion/WebGL; 1 = full; 2 = mobile/low-power).
  - `reduced`: boolean (`prefers-reduced-motion`).
  - `gsap`, `ScrollTrigger`: already plugin-registered (ScrollTrigger, SplitText, CustomEase).
  - `lenis`: the Lenis instance or `null` (tier 0 = native scroll).
- **No global side effects at import time.** Do all work inside `init(ctx)`.
- `main.js` dynamically imports `./sections/<name>.js` for
  `[nav, hero, strips, about, experience, projects, testimonials, contact, footer]`
  after `window.load`, each wrapped in try/catch — one failure cannot break the page.
  A missing module is fine (the page renders without it).
- Import shared helpers via relative paths: `'../motion/tokens.js'` (EASE/DUR/STAGGER/DISTANCE,
  and a registered CustomEase `'ckOut'` mirroring `--ease-out`), `'../motion/split.js'`,
  `'../motion/scramble.js'`. Import libs by bare specifier: `'gsap'`, `'gsap/ScrollTrigger'`,
  `'gsap/SplitText'`, `'gsap/CustomEase'`, `'lenis'`, `'three'` (§9).
- Use `ctx.gsap` / `ctx.ScrollTrigger` (or import them — same singletons).
- If you create ScrollTriggers, they're refreshed centrally by `main.js` after fonts + hero image
  load. If you mutate layout async, call `ctx.ScrollTrigger.refresh()` yourself.

**Motion guard pattern (use this):**
```js
export function init(ctx) {
  if (ctx.tier === 0 || ctx.reduced) return; // markup already visible; enhance only
  const { gsap, ScrollTrigger } = ctx;
  // ...transform/opacity/clip-path only...
}
```

---

## 7. Inline SVG icon sprite (in `index.html`, hidden)

Reference: `<svg class="icon" aria-hidden="true"><use href="#i-target"/></svg>`
(`.icon` = 1.25em, currentColor, 1.5px stroke). Available ids:

`i-target` · `i-growth` · `i-bridge` · `i-rocket` · `i-spark` · `i-dot` · `i-arrow` ·
`i-linkedin` · `i-github` · `i-mail` · `i-monogram`

Map for Why-Me cards (COPY order): 1 Strategy → `i-target`, 2 Outcomes → `i-growth`,
3 Regulated → `i-bridge`, 4 0-to-1 → `i-rocket`. Nav logo → `i-monogram`. Arrows → `i-arrow`.
Status dots → CSS dot on `.status-pill` / `.status-dot` (don't use `i-dot` for those).
If you need an icon not in the sprite, prefer adding it visually with stroke paths inline in
your partial (still currentColor, 1.5px) rather than emoji or Font Awesome.

---

## 8. WebGL API — `window.__aurora`

The WebGL agent (`js/webgl/scene.js`) exports `initAurora(ctx)`; `main.js` calls it on tier ≥ 1
only, stores the return on `window.__aurora`, and registers its `render(time, dt)` into the single
`gsap.ticker` loop. The persistent canvas is `#bg-canvas` (fixed, `z-index:-2`).

`window.__aurora` exposes (hero/projects MAY call — **always guard with optional chaining**, it is
`null` on tier 0 / mobile-demoted / not yet loaded):
```js
window.__aurora?.setReveal(v);        // v 0..1 — hero entrance reveal of the field
window.__aurora?.setScroll(p);        // p 0..1 — global scroll progress (curtains drift/disperse)
window.__aurora?.distortRegion(rect); // DOMRect — RGB-shift/slice distortion at a region
window.__aurora?.dispose();           // teardown (main.js calls on demotion to tier 0)
```
Never assume it exists. Example: `if (window.__aurora) window.__aurora.setScroll(p)`.

---

## 9. Import map specifiers (use these exact bare names)

```
three               -> three@0.160.0  (build/three.module.js)
gsap                -> gsap@3.12.5
gsap/ScrollTrigger  -> gsap@3.12.5 ScrollTrigger.js
gsap/SplitText      -> gsap@3.12.5 SplitText.js
gsap/CustomEase     -> gsap@3.12.5 CustomEase.js
lenis               -> lenis@1.1.18 (dist/lenis.mjs)
```
All loaded from `cdn.jsdelivr.net` via the import map in `index.html`'s `<head>`
(with `es-module-shims` for older browsers). Vendored copies may later live in `/js/lib/`.
Import GSAP plugins from their subpath specifiers (e.g. `import { ScrollTrigger } from 'gsap/ScrollTrigger'`).
Plugins are already registered in `main.js`; re-registering is harmless but unnecessary.

---

## 10. Section markers in `index.html` (Integration fills these)

In document order:
- Before `<main>`: `<!-- SECTION:nav -->` … `<!-- /SECTION:nav -->`
- Inside `<main>`: `hero`, `strips`, `about`, `experience`, `projects`, `testimonials`, `contact`
- After `<main>`: `<!-- SECTION:footer -->` … `<!-- /SECTION:footer -->`
- `<!-- SECTION:sticky-hire-bar -->` … `<!-- /SECTION:sticky-hire-bar -->`

The page is valid and loads with no JS errors even when every slot is empty (graceful).
The aurora canvas, cursor elements, loader, skip link, and icon sprite are already present.

**Section → content mapping (from `_legacy/index.html` + `COPY.md`):**
| Section | Owns / contains | Anchor id |
|---|---|---|
| `nav` | top navigation, CK monogram logo, menu, hamburger | — |
| `hero` | hero (kept 3-col layout), status badge, headline w/ scramble "AI", CTAs, photo | `#home` |
| `strips` | featured-in marquee, trusted-companies marquee, 4 stat count-ups | — |
| `about` | about lead/body, Why-Me (4 cards), Key Highlights, Skills/Stack | `#about` |
| `experience` | 7-role timeline w/ lime progress filament | `#experience` |
| `projects` | 4 flagship case studies (h-scroll) + 3 build-log + PulseScribe design embed | `#projects` (+ `#design`) |
| `testimonials` | 3 testimonials | — |
| `contact` | contact form (Formspree), email/phone/LinkedIn | `#contact` |
| `footer` | footer wordmark, social, copyright | — |
| `sticky-hire-bar` | mobile sticky CTA | — |

---

## 11. Useful real-asset paths (in repo root unless noted)

- Hero photo: `Chirag_Profile_Pic.png` (real, 1024px), bg-removed `Chirag_Profile_BG_removed.png`.
  `og:image`/JSON-LD already point at `Chirag_Profile_Pic.png`.
- Logos: `logos/` (e.g. `accenture.png`, `mytreks_logo.png`, `vantrexia_logo.png`,
  `primarycare_ipa_logo.png`, `third-estate.jpeg`, `atreya.jpeg`, `persistent.svg`,
  `gohighlevel.svg`, `CK_Times_Square.jpeg`). Highland logo is a remote googleapis URL (see legacy).
- Resume: `https://drive.google.com/file/d/1Kh1am9cxGJLR0DuCXegni8BpieXfjK-l/view?usp=sharing`
- Calendly: `https://calendly.com/chiragkhachane-ck71/30min`
- Formspree: `https://formspree.io/f/xdkorrnd`
- PulseScribe embed: `https://embed.figma.com/proto/62H6uWCA1sKf6ME08QAEXz/PulseScribe?...&embed-host=share`

---

## 12. Checklist before you hand off a section

- [ ] Root is `<section class="section s-<name>" data-theme="dark" [id]>`; all CSS scoped under `.s-<name>`.
- [ ] Only token vars used — zero hardcoded colors; no blur/rainbow/glow/emoji.
- [ ] `init(ctx)` exported; no import-time side effects; guarded on `ctx.tier`/`ctx.reduced`.
- [ ] Reveals via `data-reveal` (and you did NOT also `opacity:0` them in CSS).
- [ ] Real `<a href>` anchors; `aria-label`s per COPY; keyboard operable; no scroll trap.
- [ ] Copy is verbatim from `COPY.md`.
- [ ] Animates only transform/opacity/clip-path; `window.__aurora` calls use optional chaining.
- [ ] Page still renders if your JS throws (Integration loads it in try/catch).
