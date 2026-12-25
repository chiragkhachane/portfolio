/* ============================================================
   contact.js  ::  mounts the Calendly scheduler as the section nears.
   The panel already contains a working direct link, so a blocked, slow or
   failed embed costs nothing: the link stays and the status says why.
   ============================================================ */

import * as flow from '../motion/flow.js';

const CALENDLY_CSS = 'https://assets.calendly.com/assets/external/widget.css';
const CALENDLY_JS = 'https://assets.calendly.com/assets/external/widget.js';
const TIMEOUT = 12000;

export function init(ctx) {
  if (!flow.lowMotion(ctx)) {
    flow.parallax(document.querySelector('.s-contact__channels'), { from: 4, to: -8, ctx });
  }

  const mount = document.querySelector('[data-calendly-embed]');
  if (!mount || !mount.dataset.url || !('IntersectionObserver' in window)) return;
  const status = mount.querySelector('[data-calendly-status]');

  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    status.textContent = 'Loading available times\u2026';
    loadWidget().then(() => {
      const shell = mount.firstElementChild;
      window.Calendly.initInlineWidget({ url: mount.dataset.url, parentElement: mount });
      shell.remove();
      mount.dataset.state = 'loaded';
      // The panel just changed height; re-measure everything below it.
      if (ctx && ctx.ScrollTrigger) ctx.ScrollTrigger.refresh();
    }).catch(() => {
      status.textContent = 'The calendar did not load here. It still opens on Calendly:';
    });
  }, { rootMargin: '420px 0px' });
  io.observe(mount);
}

function loadWidget() {
  if (window.Calendly && window.Calendly.initInlineWidget) return Promise.resolve();
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = CALENDLY_CSS;
  document.head.appendChild(css);
  return new Promise((resolve, reject) => {
    const js = document.createElement('script');
    const timer = setTimeout(reject, TIMEOUT);
    js.src = CALENDLY_JS;
    js.async = true;
    js.onload = () => {
      clearTimeout(timer);
      if (window.Calendly && window.Calendly.initInlineWidget) resolve();
      else reject();
    };
    js.onerror = () => { clearTimeout(timer); reject(); };
    document.head.appendChild(js);
  });
}
