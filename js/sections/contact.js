/* ============================================================
   contact.js  ::  async Formspree submit with sending / success /
   error states. Signal-red Send with a 3-dot loader (CSS) + check
   draw (GSAP, with a CSS dashoffset fallback). Floating labels and
   underline draws are pure CSS (:focus). On tier >= 1 the field rows
   reveal with a short masked rise so the form arrives in sequence.
   Copy verbatim from COPY.md. Animates transform/opacity/stroke only.
   ============================================================ */

import { EASE, DUR, STAGGER } from '../motion/tokens.js';

const MSG = {
  sending: 'Sending',
  success: "Got it. I'll reply within a day.",
  error: 'That didn\'t go through. Email me directly at chiragkhachane.ck71@gmail.com.',
};

export function init(ctx) {
  const form = document.querySelector('[data-contact-form]');
  if (!form) return;

  const gsap    = ctx && ctx.gsap;
  const reduced = ctx ? ctx.reduced : false;
  const tier    = ctx ? ctx.tier : 0;
  const motion  = tier !== 0 && !reduced && !!gsap;

  const submit    = form.querySelector('[data-contact-submit]');
  const status    = form.querySelector('[data-contact-status]');
  const check     = form.querySelector('.s-contact__check');
  const checkPath = check ? check.querySelector('path') : null;

  /* ---- Field rows arrive in sequence (tier >= 1) ----------- */
  if (motion && ctx.ScrollTrigger) {
    const fields = Array.from(form.querySelectorAll('.s-contact__field'));
    if (fields.length) {
      gsap.set(fields, { opacity: 0, y: 24 });
      ctx.ScrollTrigger.create({
        trigger: form,
        start: 'top 82%',
        once: true,
        onEnter: () => gsap.to(fields, {
          opacity: 1, y: 0,
          duration: DUR.slow, ease: EASE.out, stagger: STAGGER.base,
        }),
      });
    }
  }

  /* ---- Submit flow ----------------------------------------- */
  const setStatus = (text, kind) => {
    if (!status) return;
    status.textContent = text || '';
    status.classList.toggle('is-success', kind === 'success');
    status.classList.toggle('is-error', kind === 'error');
  };

  const resetSubmit = () => {
    if (!submit) return;
    submit.classList.remove('is-sending', 'is-success');
    submit.disabled = false;
  };

  const drawCheck = () => {
    if (!checkPath) return;
    if (motion) {
      gsap.fromTo(checkPath,
        { strokeDashoffset: 30 },
        { strokeDashoffset: 0, duration: 0.5, ease: 'power2.out' });
    } else {
      checkPath.style.strokeDashoffset = '0';
    }
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    if (submit) {
      submit.disabled = true;
      submit.classList.add('is-sending');
    }
    setStatus(MSG.sending, null);

    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });

      if (res.ok) {
        if (submit) {
          submit.classList.remove('is-sending');
          submit.classList.add('is-success');
        }
        drawCheck();
        setStatus(MSG.success, 'success');
        form.reset();
        setTimeout(resetSubmit, 2600);
      } else {
        throw new Error('Bad response: ' + res.status);
      }
    } catch (err) {
      resetSubmit();
      setStatus(MSG.error, 'error');
    }
  });
}
