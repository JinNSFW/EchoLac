'use strict';
// Cold-start splash timing and reduced-motion handling.

// Cold-start splash: stays at least 2.4s (1.8s with reduced motion) and until fonts are in, never past 4s.
// The first screen renders under it as it fades, so its own entrance animations play in view.
// The SVG logo failed: show the PNG once. Also checked at start-up, as the error may fire before lib/dom-actions.js listens.
function splashLogoFallback(ev, img) {
  img.removeAttribute('data-error');
  img.src = 'assets/logo-192.png';
}
function splash() {
  const el = $('#splash');
  if (!el) return route();
  const logo = el.querySelector('img[data-error]');
  if (logo?.complete && !logo.naturalWidth) splashLogoFallback(null, logo);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const min = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1800 : 2400;
  Promise.race([Promise.all([wait(min), document.fonts?.ready]), wait(4000)]).then(() => {
    route();
    el.classList.add('out');
    setTimeout(() => el.remove(), 450);
  });
}
