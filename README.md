# Chirag Khachane: portfolio

Personal site for Chirag Khachane, AI product leader and founder.

**Live:** https://chiragkhachane.github.io/portfolio/

## Run it

No build step. Serve the folder and open it:

```bash
npm start        # python3 -m http.server 8080
```

ES modules need a server, so opening `index.html` from disk will not work.

## Layout

| Path | What it holds |
| --- | --- |
| `index.html` | All page content. It is complete and readable without JavaScript. |
| `css/tokens.css` | Color, type, spacing and motion tokens, plus the dark section theme. |
| `css/sections/`, `js/sections/` | One stylesheet and one module per section. |
| `js/lib/` | Local bundles of GSAP 3.13.0 and the parts of three.js 0.160.0 the site uses. |
| `assets/`, `logos/` | Images, icons, fonts. |
| `PRODUCT.md` | Design intent and what to avoid. |

`_legacy/`, `partials/`, `CONTRACT.md`, `COPY.md` and the root `script.js` and `styles.css` are earlier working material. The live page does not use them, and `partials/` is out of date.

## Deploy

Pushing to `main` runs `.github/workflows/static.yml`, which publishes only the files listed in its "Stage public files" step. **Add new top-level files there or they will not go live.**

## Query flags

`?tier=0` turns off motion and WebGL, `?tier=1` forces the full experience, `?tier=2` the lighter one.

## Rebuilding `js/lib`

The bundles are plain re-exports, minified with esbuild:

```js
// gsap.js
export { gsap } from 'gsap';
export { ScrollTrigger } from 'gsap/ScrollTrigger';
export { CustomEase } from 'gsap/CustomEase';
export { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
```

```bash
npx esbuild gsap.js --bundle --minify --format=esm --outfile=js/lib/gsap.js
```
