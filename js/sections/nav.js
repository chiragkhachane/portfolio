/* ============================================================
   nav.js — navigation behavior.
   - solid surface + hairline once the page scrolls
   - active-link underline, read from real section positions (so pinned
     sections above can never throw it off)
   - full-screen mobile menu: a disclosure owned by the burger. While open the
     rest of the page is inert; Esc, the burger, a link, or widening the window
     all close it.
   No dependency on ScrollTrigger; GSAP is only used for the menu stagger.
   ============================================================ */

export function init(ctx) {
  const nav = document.querySelector('.s-nav');
  if (!nav) return;
  const motion = !!ctx && ctx.tier !== 0 && !ctx.reduced;
  initScrollState(nav);
  initOverlay(nav, ctx && ctx.gsap, motion);
  nav.dataset.ready = ''; // tells the inline failsafe the menu works
}

/* ============================================================ */
function initScrollState(nav) {
  const menu = nav.querySelector('.s-nav__menu');
  const indicator = nav.querySelector('.s-nav__indicator');
  const bar = nav.querySelector('[data-nav-progress]');
  const links = Array.from(nav.querySelectorAll('.s-nav__menu .s-nav__link'));
  const sections = links
    .map((link) => ({ link, el: document.querySelector(link.getAttribute('href')) }))
    .filter((s) => s.el);
  let active = null;

  const moveIndicator = () => {
    if (!indicator || !menu || !active) return;
    const m = menu.getBoundingClientRect();
    const r = active.getBoundingClientRect();
    if (!r.width) return;
    indicator.style.width = r.width + 'px';
    indicator.style.transform = `translateX(${r.left - m.left}px)`;
    indicator.classList.add('is-visible');
  };

  const setActive = (link) => {
    if (link === active) return;
    active = link;
    links.forEach((l) => {
      l.classList.toggle('is-active', l === link);
      if (l === link) l.setAttribute('aria-current', 'true');
      else l.removeAttribute('aria-current');
    });
    moveIndicator();
  };

  let raf = 0;
  const update = () => {
    raf = 0;
    const doc = document.documentElement;
    const y = window.scrollY || 0;
    nav.classList.toggle('is-solid', y > 24);
    if (bar) {
      const max = (doc.scrollHeight - doc.clientHeight) || 1;
      bar.style.transform = `scaleX(${Math.min(1, Math.max(0, y / max)).toFixed(4)})`;
    }
    // The current section is the last one whose top has passed 45% of the screen.
    const line = window.innerHeight * 0.45;
    let current = sections[0];
    sections.forEach((s) => { if (s.el.getBoundingClientRect().top <= line) current = s; });
    if (current) setActive(current.link);
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(update); };

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', () => { queue(); moveIndicator(); }, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);
  update();
}

/* ============================================================ */
function initOverlay(nav, gsap, motion) {
  const burger = nav.querySelector('[data-nav-burger]');
  const overlay = nav.querySelector('[data-nav-overlay]');
  if (!burger || !overlay) return;

  const outside = Array.from(document.querySelectorAll('main, footer, .skip-link, [data-hirebar]'));
  const isOpen = () => nav.classList.contains('is-menu-open');
  let hideTimer = 0;

  const open = () => {
    clearTimeout(hideTimer); // a pending close must not hide a reopened menu
    overlay.hidden = false;
    void overlay.offsetWidth; // start the CSS transition from the hidden state
    nav.classList.add('is-menu-open');
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', 'Close menu');
    document.documentElement.style.overflow = 'hidden';
    outside.forEach((el) => { el.inert = true; });
    if (motion && gsap) {
      gsap.fromTo(overlay.querySelectorAll('.s-nav__overlay-menu li, .s-nav__overlay-foot'),
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out', stagger: 0.05, overwrite: true });
    }
  };

  const close = ({ refocus = true } = {}) => {
    if (!isOpen()) return;
    nav.classList.remove('is-menu-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Open menu');
    document.documentElement.style.overflow = '';
    outside.forEach((el) => { el.inert = false; });
    window.dispatchEvent(new Event('scroll')); // the hire bar decides its own state
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { overlay.hidden = true; }, motion ? 340 : 0);
    if (refocus) burger.focus({ preventScroll: true });
  };

  burger.addEventListener('click', () => (isOpen() ? close() : open()));
  overlay.querySelectorAll('[data-overlay-link]').forEach((l) => {
    l.addEventListener('click', () => close({ refocus: false }));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { e.preventDefault(); close(); }
  });
  // Rotating or widening past the breakpoint hides the menu, so release the page.
  window.matchMedia('(min-width: 861px)').addEventListener('change', (e) => {
    if (e.matches) close({ refocus: false });
  });
}
