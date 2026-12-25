/* ============================================================
   strips.js  ::  At-a-glance reel . Stats count-up . Team logos.

   The HTML holds the finished state: wrapped lists and final numbers.
   With motion allowed, each marquee clones its set just enough to fill
   the strip and hands the loop to CSS; stats count up once on enter.
   ============================================================ */

export function init(ctx) {
  const root = document.querySelector('.s-strips');
  if (!root || !ctx || ctx.tier === 0 || ctx.reduced || !ctx.gsap) return;

  const marquees = Array.from(root.querySelectorAll('[data-marquee]'));
  marquees.forEach(initMarquee);
  initToggle(root);
  initStats(root, ctx);
}

/* ------------------------------------------------------------------ */
function initMarquee(el) {
  const track = el.querySelector('.marquee__track');
  const set = el.querySelector('.marquee__set');
  if (!track || !set) return;
  const speed = parseFloat(el.dataset.speed) || 48; // px per second
  el.dataset.running = '';

  const fill = () => {
    const w = set.offsetWidth;
    if (!w) return;
    const sets = Math.ceil(el.clientWidth / w) + 1;
    while (track.children.length > sets) track.lastElementChild.remove();
    while (track.children.length < sets) {
      const clone = set.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      track.appendChild(clone);
    }
    track.style.setProperty('--mq-sets', sets);
    track.style.setProperty('--mq-dur', `${(w / speed).toFixed(1)}s`);
  };
  fill();
  if ('ResizeObserver' in window) new ResizeObserver(fill).observe(set);
  window.addEventListener('resize', fill, { passive: true });
}

/* One control stops both reels (WCAG 2.2.2). */
function initToggle(root) {
  const btn = root.querySelector('[data-marquee-toggle]');
  if (!btn) return;
  const use = btn.querySelector('use');
  const label = btn.querySelector('span');
  btn.hidden = false;
  btn.addEventListener('click', () => {
    const paused = root.toggleAttribute('data-paused');
    use.setAttribute('href', paused ? '#i-play' : '#i-pause');
    label.textContent = paused ? 'Play' : 'Pause';
  });
}

/* ------------------------------------------------------------------ */
function initStats(root, { gsap, ScrollTrigger }) {
  const grid = root.querySelector('.strips-stats__grid');
  if (!grid) return;
  const items = Array.from(grid.querySelectorAll('[data-stat]')).map((stat) => {
    const num = stat.querySelector('.stat__num');
    const decimals = parseInt(num.dataset.decimals || '0', 10);
    return {
      num,
      rule: stat.querySelector('.stat__rule'),
      target: parseFloat(num.dataset.target) || 0,
      fmt: (v) => (num.dataset.prefix || '') + v.toFixed(decimals),
    };
  });

  ScrollTrigger.create({
    trigger: grid,
    start: 'top 88%',
    once: true,
    onEnter: () => items.forEach(({ num, rule, target, fmt }, i) => {
      const state = { v: 0 };
      gsap.to(state, {
        v: target,
        duration: 1.6,
        delay: i * 0.08,
        ease: 'power3.out',
        onUpdate: () => { num.textContent = fmt(state.v); },
        onComplete: () => { num.textContent = fmt(target); },
      });
      gsap.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.9, delay: i * 0.08, ease: 'power3.out' });
    }),
  });
}
