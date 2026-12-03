(() => {
  'use strict';
  // Native <details>/<summary> works without scripts. Enhance dismissals.
  const menu = document.getElementById('contact');
  if (!menu?.matches('details.nav-contact-menu')) return;
  const summary = menu.querySelector(':scope > summary');
  const mobileToggle = document.querySelector('.menu-toggle');
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      event.preventDefault();
      event.stopPropagation();
      menu.open = false;
      summary.focus({ preventScroll: true });
    }
  });
  document.addEventListener('pointerdown', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener('focusin', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  menu.querySelectorAll('.contact-actions a').forEach(link => {
    link.addEventListener('click', () => { menu.open = false; });
  });
  mobileToggle?.addEventListener('click', () => {
    if (mobileToggle.getAttribute('aria-expanded') === 'false') menu.open = false;
  });
  window.addEventListener('pageshow', event => {
    // The main navigation resets its mobile state on pageshow, so reopen
    // a bookmarked Contact dropdown after that reset has completed.
    if (location.hash === '#contact') openContactDeepLink();
    else if (event.persisted) menu.open = false;
  });
  function openContactDeepLink() {
    if (location.hash !== '#contact') return;
    if (mobileToggle && getComputedStyle(mobileToggle).display !== 'none'
      && mobileToggle.getAttribute('aria-expanded') === 'false') {
      mobileToggle.click();
    }
    menu.open = true;
  }
  window.addEventListener('hashchange', openContactDeepLink);
  openContactDeepLink();
})();
