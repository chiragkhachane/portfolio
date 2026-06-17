/* ============================================================
   hero.js — awe-inspiring, FLOWING hero entrance on the 3-col markup.
     LEFT   status pill + masked-line headline (scramble-decode on "AI")
     CENTER commanding transparent portrait cutout (rises + scales, grounded)
     RIGHT  intro paragraph + editorial CTAs (staggered)
   One richly choreographed page-load GSAP timeline (ref: complex-timeline demo):
   long expo/power eases, layered overlaps, masked-line wipe, photo rise+scale,
   status / intro / CTA stagger, scramble "AI". Then SMOOTH, scrub-linked scroll
   parallax (photo + headline + side columns move at different rates) and a
   subtle native-pointer parallax on the photo. Everything eased, nothing twitchy.
   Native scroll, no custom cursor. Tier/reduced-motion guarded: content is
   visible by default; we only transform/opacity/clip it, so a missed animation
   never ships blank.
   Owner: Hero agent. Markup owned by Foundation (do not edit).
   ============================================================ */

import { scramble } from '../motion/scramble.js';
import * as flow from '../motion/flow.js';

export function init(ctx) {
  const root = document.querySelector('.s-hero');
  if (!root) return;

  const g = ctx && ctx.gsap;
  const ST = ctx && ctx.ScrollTrigger;
  const tier = ctx ? ctx.tier : 0;
  const reduced = !ctx || tier === 0 || ctx.reduced;

  const status = root.querySelector('.s-hero__status');
  const headline = root.querySelector('.s-hero__headline');
  const lines = root.querySelectorAll('.s-hero__line');
  const accent = root.querySelector('.s-hero__headline .scramble');
  const photo = root.querySelector('.s-hero__photo');
  const photoImg = root.querySelector('.s-hero__photo-img');
  const left = root.querySelector('.s-hero__left');
  const right = root.querySelector('.s-hero__right');
  const lead = root.querySelector('.s-hero__lead');
  const cta = root.querySelector('.s-hero__cta');
  const ctaItems = cta ? cta.children : [];
  const scrollCue = root.querySelector('.s-hero__scroll');

  // ---- Reduced motion / tier 0: everything already visible. Only resolve the
  // scramble word to its final text (no animation) and stop. ----
  if (reduced || !g) {
    if (accent) scramble(accent, accent.getAttribute('data-text'), { tier, reduced: true }, { autoplay: true });
    return;
  }

  // Mask the headline lines: each line sits inside an overflow-clipped row so
  // the words wipe up from below (masked line reveal, not a typewriter).
  const lineWrappers = [];
  if (lines.length) {
    lines.forEach((line) => {
      const wrap = document.createElement('span');
      wrap.className = 's-hero__line-mask';
      line.parentNode.insertBefore(wrap, line);
      wrap.appendChild(line);
      lineWrappers.push(wrap);
    });
    g.set(lines, { yPercent: 115 });
  }

  // Initial states for the supporting content (cleared by the timeline).
  // The portrait rises further and from a deeper scale for a more commanding
  // entrance; it overlaps the headline so the whole composition flows in as one.
  if (status) g.set(status, { autoAlpha: 0, y: 16 });
  if (photo) g.set(photo, { autoAlpha: 0, yPercent: 20, scale: 0.9, transformOrigin: '50% 100%' });
  if (lead) g.set(lead, { autoAlpha: 0, y: 26 });
  if (ctaItems.length) g.set(ctaItems, { autoAlpha: 0, y: 20 });
  if (scrollCue) g.set(scrollCue, { autoAlpha: 0, y: 12 });

  // ---- The entrance: a complex, layered, long-eased timeline. ----
  // Defaults use the registered 'flow' CustomEase (long expo-like settle); the
  // photo gets power4 for a heavier, grounded landing.
  const tl = g.timeline({ defaults: { ease: flow.EASE.flow }, delay: 0.15 });

  // 1. Status pill drops in first, setting the rhythm.
  if (status) tl.to(status, { autoAlpha: 1, y: 0, duration: 0.8 }, 0);

  // 2. Headline lines wipe up from the mask, staggered (masked-line reveal).
  if (lines.length) {
    tl.to(lines, {
      yPercent: 0,
      duration: 1.25,
      stagger: 0.1,
      ease: 'expo.out',
    }, 0.12);
  }

  // 3. Portrait rises + scales in, overlapping the headline so the composition
  //    flows as one cinematic move. Heavier power4 ease = grounded landing.
  if (photo) {
    tl.to(photo, {
      autoAlpha: 1,
      yPercent: 0,
      scale: 1,
      duration: 1.5,
      ease: 'power4.out',
    }, 0.3);
  }

  // 4. Intro paragraph, then CTAs stagger in on the headline's tail.
  if (lead) tl.to(lead, { autoAlpha: 1, y: 0, duration: 0.95 }, 0.6);
  if (ctaItems.length) {
    tl.to(ctaItems, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.1 }, 0.74);
  }

  // 5. Scroll cue settles last.
  if (scrollCue) tl.to(scrollCue, { autoAlpha: 1, y: 0, duration: 0.7 }, 1.05);

  // 6. Scramble-decode "AI" as the first headline line lands.
  if (accent) {
    tl.add(() => {
      scramble(accent, accent.getAttribute('data-text'), { tier, reduced: false }, { duration: 0.95, autoplay: true });
    }, 0.62);
  }

  // Once lines have landed, unclip the masks so descenders/hover aren't cut.
  tl.add(() => {
    lineWrappers.forEach((w) => { w.style.overflow = 'visible'; });
  }, '>-0.1');

  // ---- Native-pointer parallax on the portrait (tier 1, fine pointer only).
  // Subtle, decoupled follow via quickTo — gentle, never twitchy. ----
  if (tier >= 1 && photo && photoImg && !ctx.reduced) {
    const fine = window.matchMedia('(pointer: fine)').matches;
    if (fine) {
      const xTo = g.quickTo(photoImg, 'x', { duration: 0.9, ease: 'power3.out' });
      const yTo = g.quickTo(photoImg, 'y', { duration: 0.9, ease: 'power3.out' });
      const rTo = g.quickTo(photoImg, 'rotation', { duration: 1.0, ease: 'power3.out' });
      const onMove = (e) => {
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        const nx = (e.clientX - cx) / cx; // -1..1
        const ny = (e.clientY - cy) / cy;
        xTo(nx * 16);
        yTo(ny * 12);
        rTo(nx * 1.2);
      };
      window.addEventListener('pointermove', onMove, { passive: true });
    }
  }

  // ---- SMOOTH scroll parallax: layered, scrub-linked, gentle. Each element
  // drifts at a different rate so the hero feels like depth, not a flat plane.
  // All scrubbed (flow.SCRUB lag = buttery), eased 'none', transform-only. ----
  if (ST && tier >= 1) {
    const pStart = 'top top';
    const pEnd = 'bottom top';

    // Portrait: the foreground subject lifts most.
    flow.parallax(photo, { from: 0, to: -14, scrub: flow.SCRUB, start: pStart, end: pEnd, ctx });
    // Headline: lifts a touch faster than the photo for layered separation.
    flow.parallax(headline, { from: 0, to: -22, scrub: flow.SCRUB, start: pStart, end: pEnd, ctx });
    // Right column drifts the gentlest — background plane.
    if (right) flow.parallax(right, { from: 0, to: -9, scrub: flow.SCRUB, start: pStart, end: pEnd, ctx });
    // Left status sits between.
    if (status) flow.parallax(status, { from: 0, to: -16, scrub: flow.SCRUB, start: pStart, end: pEnd, ctx });
    // Scroll cue eases away as you leave.
    if (scrollCue) {
      g.to(scrollCue, {
        autoAlpha: 0,
        y: -10,
        ease: 'none',
        scrollTrigger: { trigger: root, start: 'top top', end: '20% top', scrub: flow.SCRUB },
      });
    }

    // Drive the hero 3D world's scroll hook (optional; guard with optional chaining).
    feedHero3dScroll(ST, root);
  }
}

/* Feed hero scroll progress (0..1) to the 3D world when present. */
function feedHero3dScroll(ST, root) {
  ST.create({
    trigger: root,
    start: 'top top',
    end: 'bottom top',
    scrub: true,
    onUpdate: (self) => {
      window.__hero3d?.setScroll?.(self.progress);
    },
  });
}

export default { init };
