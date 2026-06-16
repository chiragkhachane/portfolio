/* ============================================================
   hero.js — cinematic hero entrance on the restored 3-col markup.
     LEFT   status pill + masked-line headline (scramble-decode on "AI")
     CENTER transparent portrait cutout (rises + scales in, cursor parallax)
     RIGHT  intro paragraph + editorial CTAs (staggered)
   One orchestrated page-load timeline + restrained scroll parallax that
   feeds window.__hero3d?.setScroll. Native scroll, no custom cursor.
   Tier/reduced-motion guarded: content is visible by default, we only
   transform/opacity/clip it in, so a missed animation never ships blank.
   Owner: Hero agent. Markup owned by Foundation (do not edit).
   ============================================================ */

import { scramble } from '../motion/scramble.js';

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
    g.set(lines, { yPercent: 112 });
  }

  // Initial states for the supporting content (cleared by the timeline).
  if (status) g.set(status, { autoAlpha: 0, y: 14 });
  if (photo) g.set(photo, { autoAlpha: 0, yPercent: 14, scale: 0.92, transformOrigin: '50% 100%' });
  if (lead) g.set(lead, { autoAlpha: 0, y: 22 });
  if (ctaItems.length) g.set(ctaItems, { autoAlpha: 0, y: 18 });
  if (scrollCue) g.set(scrollCue, { autoAlpha: 0, y: 10 });

  // ---- The entrance: an eased, layered reveal. Not one uniform fade. ----
  const tl = g.timeline({ defaults: { ease: 'expo.out' }, delay: 0.12 });

  // Status pill drops in first.
  if (status) tl.to(status, { autoAlpha: 1, y: 0, duration: 0.7 }, 0);

  // Headline lines wipe up, staggered.
  if (lines.length) {
    tl.to(lines, {
      yPercent: 0,
      duration: 1.05,
      stagger: 0.085,
      ease: 'expo.out',
    }, 0.08);
  }

  // Portrait rises and scales in, overlapping the headline for cinematic flow.
  if (photo) {
    tl.to(photo, {
      autoAlpha: 1,
      yPercent: 0,
      scale: 1,
      duration: 1.25,
      ease: 'power4.out',
    }, 0.28);
  }

  // Intro paragraph, then CTAs stagger in.
  if (lead) tl.to(lead, { autoAlpha: 1, y: 0, duration: 0.85 }, 0.55);
  if (ctaItems.length) {
    tl.to(ctaItems, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.09 }, 0.68);
  }

  // Scroll cue last.
  if (scrollCue) tl.to(scrollCue, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.95);

  // Fire the scramble-decode on "AI" as the headline finishes settling.
  if (accent) {
    tl.add(() => {
      scramble(accent, accent.getAttribute('data-text'), { tier, reduced: false }, { duration: 0.85, autoplay: true });
    }, 0.5);
  }

  // Once lines have landed, unclip the masks so descenders/hover aren't cut.
  tl.add(() => {
    lineWrappers.forEach((w) => { w.style.overflow = 'visible'; });
  });

  // ---- Cursor parallax on the portrait (tier 1, native pointer, no custom
  // cursor). gsap.quickTo gives a smooth, decoupled follow. ----
  if (tier >= 1 && photo && photoImg && !ctx.reduced) {
    const fine = window.matchMedia('(pointer: fine)').matches;
    if (fine) {
      const xTo = g.quickTo(photoImg, 'x', { duration: 0.8, ease: 'power3.out' });
      const yTo = g.quickTo(photoImg, 'y', { duration: 0.8, ease: 'power3.out' });
      const rTo = g.quickTo(photoImg, 'rotation', { duration: 0.9, ease: 'power3.out' });
      const onMove = (e) => {
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        const nx = (e.clientX - cx) / cx; // -1..1
        const ny = (e.clientY - cy) / cy;
        xTo(nx * 18);
        yTo(ny * 14);
        rTo(nx * 1.4);
      };
      window.addEventListener('pointermove', onMove, { passive: true });
    }
  }

  // ---- Scroll: portrait + headline lift on exit, fed to the 3D world. ----
  if (ST && tier >= 1) {
    if (photo) {
      g.to(photo, {
        yPercent: -10,
        ease: 'none',
        scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: 0.6 },
      });
    }
    if (headline) {
      g.to(headline, {
        yPercent: -16,
        ease: 'none',
        scrollTrigger: { trigger: root, start: 'top top', end: 'bottom top', scrub: 0.6 },
      });
    }
    // Drive the hero 3D world's scroll hook (optional; guard with optional chaining).
    ScrollTriggerScroll(g, ST, root);
  }
}

/* Feed hero scroll progress (0..1) to the 3D world when present. */
function ScrollTriggerScroll(g, ST, root) {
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
