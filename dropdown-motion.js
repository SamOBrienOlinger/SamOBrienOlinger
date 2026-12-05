(() => {
  'use strict';
  // Keep the native disclosure state, keyboard handling and deep links intact.
  // Only deliberate user openings animate; programmatic opens and all closes
  // remain immediate. Unsupported browsers retain the original behaviour.
  const home = document.querySelector('.portfolio-home');
  if (!home || !window.matchMedia || !Element.prototype.animate) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const pending = new WeakSet();
  const disclosures = [...home.querySelectorAll('details')];

  function stop(element) {
    const animation = active.get(element);
    if (!animation) return;
    active.delete(element);
    animation.cancel();
    element.classList.remove('dropdown-opening');
  }
  function stopAll() {
    for (const element of active.keys()) stop(element);
  }
  function stopWithin(parent) {
    for (const element of active.keys()) {
      if (parent.contains(element)) stop(element);
    }
  }
  function expand(element) {
    if (!element || motion.matches || !element.isConnected) return;
    stop(element);
    const style = getComputedStyle(element);
    const height = element.getBoundingClientRect().height;
    if (style.display === 'none' || height <= 1) return;
    const duration = Number.parseFloat(style.getPropertyValue('--dropdown-open-duration')) || 520;
    const easing = style.getPropertyValue('--dropdown-open-easing').trim() || 'ease-out';
    // Animate the measured border box rather than guessing a max-height.
    // The animation has no fill, so late images, fonts and nested panels
    // can resize naturally after it completes.
    const start = { height: '1px', paddingTop: '0px', paddingBottom: '0px',
      borderTopWidth: '0px', borderBottomWidth: '0px' };
    const end = { height: height + 'px', paddingTop: style.paddingTop,
      paddingBottom: style.paddingBottom, borderTopWidth: style.borderTopWidth,
      borderBottomWidth: style.borderBottomWidth };
    element.classList.add('dropdown-opening');
    let animation;
    try {
      animation = element.animate([start, end], { duration, easing });
    } catch {
      element.classList.remove('dropdown-opening');
      return;
    }
    animation.id = 'portfolio-dropdown-open';
    active.set(element, animation);
    const clear = () => {
      if (active.get(element) !== animation) return;
      active.delete(element);
      element.classList.remove('dropdown-opening');
    };
    animation.finished.then(clear, clear);
  }

  // Settle any existing expansion before the next deliberate interaction,
  // so a nested control never has to wait for its parent to finish moving.
  document.addEventListener('pointerdown', stopAll, { capture: true, passive: true });
  document.addEventListener('keydown', stopAll, true);
  document.addEventListener('focusin', event => {
    for (const element of active.keys()) {
      if (element.contains(event.target)) stop(element);
    }
  });
  document.addEventListener('click', event => {
    if (!event.isTrusted || event.defaultPrevented || motion.matches) return;
    const summary = event.target instanceof Element ? event.target.closest('summary') : null;
    const panel = summary && summary.parentElement;
    if (!panel?.matches('details') || !home.contains(panel)) return;
    if (panel.open) {
      pending.delete(panel);
      stopWithin(panel);
    } else {
      pending.add(panel);
      // A prevented or immediately reversed click must not leave a stale
      // request that could animate a later programmatic deep-link opening.
      requestAnimationFrame(() => { if (!panel.open) pending.delete(panel); });
    }
  }, true);

  for (const panel of disclosures) {
    panel.addEventListener('toggle', () => {
      if (!panel.open) {
        pending.delete(panel);
        stopWithin(panel);
        return;
      }
      if (!pending.has(panel)) return;
      pending.delete(panel);
      // The homepage disclosures each contain one direct content wrapper.
      // Existing toggle listeners may reorder the top-level cards first.
      const content = [...panel.children].find(child => child.tagName !== 'SUMMARY');
      expand(content);
    });
  }

  const menu = home.querySelector('.menu-toggle');
  const nav = home.querySelector('#site-nav');
  if (menu && nav) {
    // The existing navigation handler has already set aria-expanded.
    menu.addEventListener('click', event => {
      if (event.isTrusted && menu.getAttribute('aria-expanded') === 'true') expand(nav);
      else stopWithin(nav);
    });
    if ('MutationObserver' in window) {
      new MutationObserver(() => {
        if (!nav.classList.contains('is-open')) stopWithin(nav);
      }).observe(nav, { attributes: true, attributeFilter: ['class'] });
    }
  }

  window.addEventListener('resize', stopAll, { passive: true });
  window.addEventListener('pagehide', stopAll);
  if (motion.addEventListener) motion.addEventListener('change', stopAll);
  else motion.addListener(stopAll);
})();
