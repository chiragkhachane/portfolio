/* ============================================================
   nav.js — navigation behavior.
   - transparent -> solid obsidian + hairline on scroll (ScrollTrigger,
     with a scroll-listener fallback on tier 0 / no ScrollTrigger).
   - active-link lime underline tracked by ScrollTrigger per section.
   - full-screen overlay mobile menu: stagger reveal, hamburger->X
     (CSS), focus trap, Esc to close. Exposes window.__closeMenu().
   - "Hire me" buttons open the Calendly popup.
   Animates transform/opacity only.
   ============================================================ */

const CALENDLY_URL = 'https://calendly.com/chiragkhachane-ck71/30min';

export function init(ctx) {
  const nav = document.querySelector('.s-nav');
  if (!nav) return;

  const gsap = ctx && ctx.gsap;
  const ScrollTrigger = ctx && ctx.ScrollTrigger;
  const tier = ctx ? ctx.tier : 0;
  const reduced = ctx ? ctx.reduced : false;
  const motion = tier !== 0 && !reduced && !!gsap;

  /* ---- 1. Calendly wiring (works on every tier) -------------- */
  wireCalendly();

  /* ---- 2. Solid-on-scroll ------------------------------------ */
  const setSolid = () => {
    const y = window.scrollY || window.pageYOffset || 0;
    nav.classList.toggle('is-solid', y > 24);
  };
  if (ScrollTrigger) {
    ScrollTrigger.create({
      start: 'top -24',
      end: 99999,
      onUpdate: (self) => nav.classList.toggle('is-solid', self.scroll() > 24),
      onToggle: setSolid,
    });
  } else {
    window.addEventListener('scroll', setSolid, { passive: true });
  }
  setSolid();

  /* ---- 3. Active-link indicator ------------------------------ */
  initActiveLink(nav, ScrollTrigger, motion);

  /* ---- 4. Mobile overlay menu -------------------------------- */
  initOverlay(nav, gsap, motion);

  /* ---- 5. Scroll progress bar under the header --------------- */
  initProgress(nav);
}

/* ============================================================ */
function wireCalendly() {
  const open = (e) => {
    if (e) e.preventDefault();
    if (window.Calendly && typeof window.Calendly.initPopupWidget === 'function') {
      window.Calendly.initPopupWidget({ url: CALENDLY_URL });
    } else {
      // Graceful fallback if widget script not yet loaded.
      window.open(CALENDLY_URL, '_blank', 'noopener,noreferrer');
    }
  };
  document.querySelectorAll('[data-nav-hire]').forEach((el) => {
    el.addEventListener('click', open);
  });
}

/* ============================================================ */
function initActiveLink(nav, ScrollTrigger, motion) {
  const menu = nav.querySelector('.s-nav__menu');
  const indicator = nav.querySelector('.s-nav__indicator');
  const links = Array.from(nav.querySelectorAll('.s-nav__menu .s-nav__link'));
  if (!links.length) return;

  const linkFor = (id) => links.find((l) => l.getAttribute('href') === '#' + id);

  const moveIndicator = (link) => {
    if (!indicator || !menu || !link) return;
    const navRect = menu.getBoundingClientRect();
    const r = link.getBoundingClientRect();
    indicator.style.width = r.width + 'px';
    indicator.style.transform = 'translateX(' + (r.left - navRect.left) + 'px)';
    indicator.classList.add('is-visible');
  };

  const setActive = (id) => {
    let active = null;
    links.forEach((l) => {
      const on = l.getAttribute('href') === '#' + id;
      l.classList.toggle('is-active', on);
      if (on) active = l;
    });
    if (active) moveIndicator(active);
    else if (indicator) indicator.classList.remove('is-visible');
  };

  const sections = ['home', 'about', 'experience', 'projects', 'contact']
    .map((id) => ({ id, el: document.getElementById(id) }))
    .filter((s) => s.el);

  if (ScrollTrigger) {
    sections.forEach(({ id, el }) => {
      ScrollTrigger.create({
        trigger: el,
        start: 'top 45%',
        end: 'bottom 45%',
        onToggle: (self) => { if (self.isActive) setActive(id); },
      });
    });
    // Reposition indicator on resize/refresh.
    ScrollTrigger.addEventListener('refresh', () => {
      const cur = links.find((l) => l.classList.contains('is-active'));
      if (cur) moveIndicator(cur);
    });
  }
  window.addEventListener('resize', () => {
    const cur = links.find((l) => l.classList.contains('is-active'));
    if (cur) moveIndicator(cur);
  });

  // Click sets active immediately for responsiveness.
  links.forEach((l) => l.addEventListener('click', () => {
    setActive((l.getAttribute('href') || '').slice(1));
  }));

  // Initial state.
  setActive('home');
}

/* ============================================================ */
function initOverlay(nav, gsap, motion) {
  const burger = nav.querySelector('[data-nav-burger]');
  const overlay = nav.querySelector('[data-nav-overlay]');
  if (!burger || !overlay) return;

  const overlayLinks = Array.from(overlay.querySelectorAll('[data-overlay-link]'));
  const focusables = () => [burger, ...overlayLinks].filter((el) => el && !el.hasAttribute('hidden'));
  let lastFocused = null;

  const open = () => {
    if (nav.classList.contains('is-menu-open')) return;
    lastFocused = document.activeElement;
    overlay.hidden = false;
    // force reflow so the transition runs from hidden state
    void overlay.offsetWidth;
    nav.classList.add('is-menu-open');
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', 'Close menu');
    document.documentElement.style.overflow = 'hidden';

    if (motion && gsap) {
      const items = overlay.querySelectorAll('.s-nav__overlay-menu li, .s-nav__overlay-foot');
      // Long, eased rise so the menu flows open rather than snapping in.
      gsap.fromTo(items,
        { opacity: 0, y: 32 },
        { opacity: 1, y: 0, duration: 0.8, ease: 'expo.out', stagger: 0.07, delay: 0.06 });
    }
    // Move focus into the dialog.
    const first = overlayLinks[0] || burger;
    if (first) first.focus();
  };

  const close = () => {
    if (!nav.classList.contains('is-menu-open')) return;
    nav.classList.remove('is-menu-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Open menu');
    document.documentElement.style.overflow = '';
    const finish = () => { overlay.hidden = true; };
    if (motion) {
      // hide after the CSS opacity transition (dur-base ~ .32s)
      setTimeout(finish, 340);
    } else {
      finish();
    }
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  };

  const toggle = () => (nav.classList.contains('is-menu-open') ? close() : open());

  burger.addEventListener('click', toggle);

  // Close when an overlay link is activated (anchor nav / hire).
  overlayLinks.forEach((l) => l.addEventListener('click', () => {
    // hire link handled by Calendly wiring (preventDefault); still close menu.
    close();
  }));

  // Keyboard: Esc to close, Tab focus trap.
  document.addEventListener('keydown', (e) => {
    if (!nav.classList.contains('is-menu-open')) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') {
      const f = focusables();
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
  });

  // Expose a global close hook for other modules / integration.
  window.__closeMenu = close;
}

/* ============================================================
   Scroll progress bar: fills as the page scrolls. rAF-throttled,
   dependency-free (no ScrollTrigger), so it tracks true document
   progress through pinned sections too.
   ============================================================ */
function initProgress(nav) {
  const bar = nav.querySelector('[data-nav-progress]');
  if (!bar) return;
  let raf = 0;
  const update = () => {
    raf = 0;
    const doc = document.documentElement;
    const max = (doc.scrollHeight - doc.clientHeight) || 1;
    const y = window.scrollY || doc.scrollTop || 0;
    const p = Math.min(1, Math.max(0, y / max));
    bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}
