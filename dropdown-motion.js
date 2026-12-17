(() => {
  'use strict';
  // Keep the native disclosure state, keyboard handling and deep links intact.
  // Only deliberate interactions animate. Fragment navigation stays immediate.
  const home = document.querySelector('.portfolio-home');
  if (!home || !window.matchMedia || !Element.prototype.animate) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const pending = new WeakSet();
  const primary = 'details[name="portfolio-focus"]';
  const stack = home.querySelector('[data-focus-reveal]');
  const disclosures = [...home.querySelectorAll('details')];

  function stop(element) {
    const animation = active.get(element);
    if (!animation) return;
    active.delete(element);
    animation.cancel();
    element.classList.remove('dropdown-opening', 'dropdown-closing');
    if (element.parentElement?.matches(primary)) {
      element.inert = false;
      stack?.style.removeProperty('min-height');
    }
  }
  function stopAll(event) {
    for (const element of active.keys()) {
      // A second activation of the same summary reverses the live animation.
      if (element.parentElement?.matches(primary)) {
        const summary = event.target instanceof Element && event.target.closest('summary');
        if (summary && summary.parentElement === element.parentElement &&
            (event.type === 'pointerdown' || ['Enter', ' '].includes(event.key))) continue;
        if (element.classList.contains('dropdown-closing')) {
          if (event.type === 'pointerdown' || event.type === 'keydown') continue;
          element.parentElement.open = false;
        }
      }
      stop(element);
    }
  }
  function stopWithin(parent) {
    for (const element of active.keys()) {
      if (parent.contains(element)) stop(element);
    }
  }
  function animateBody(element, closing = false) {
    if (!element || motion.matches || !element.isConnected) return;
    stop(element);
    const style = getComputedStyle(element);
    const height = element.getBoundingClientRect().height;
    if (style.display === 'none' || height <= 1) return;
    const main = element.parentElement.matches(primary);
    const duration = main ? (closing ? 340 : 660)
      : Number.parseFloat(style.getPropertyValue('--dropdown-open-duration')) || 520;
    const easing = main ? style.getPropertyValue('--section-easing').trim() || 'ease-in-out'
      : style.getPropertyValue('--dropdown-open-easing').trim() || 'ease-out';
    // Animate the measured border box rather than guessing a max-height.
    // The animation has no fill, so late images, fonts and nested panels
    // can resize naturally after it completes.
    const start = { height: '1px', paddingTop: '0px', paddingBottom: '0px',
      borderTopWidth: '0px', borderBottomWidth: '0px' };
    const end = { height: height + 'px', paddingTop: style.paddingTop,
      paddingBottom: style.paddingBottom, borderTopWidth: style.borderTopWidth,
      borderBottomWidth: style.borderBottomWidth };
    if (main) {
      start.opacity = 0;
      end.opacity = 1;
    }
    const bounds = main && stack?.getBoundingClientRect();
    const state = closing ? 'dropdown-closing' : 'dropdown-opening';
    element.classList.add(state);
    let animation;
    try {
      animation = element.animate(closing ? [end, start] : [start, end], { duration, easing });
    } catch {
      element.classList.remove(state);
      return;
    }
    if (closing) element.inert = true;
    if (bounds) {
      // Compact headings and a collapsing body can briefly make the page
      // shorter than the viewport. Keep the current scroll position possible.
      const visible = Math.max(0, innerHeight - bounds.top);
      stack.style.minHeight = Math.min(visible, bounds.height) + 'px';
    }
    animation.id = closing ? 'portfolio-dropdown-close' : 'portfolio-dropdown-open';
    active.set(element, animation);
    animation.finished.then(() => {
      if (active.get(element) !== animation) return;
      if (element.classList.contains('dropdown-closing')) element.parentElement.open = false;
      stop(element);
    }, () => {
      if (active.get(element) === animation) stop(element);
    });
    return animation;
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
  // Following a fragment during a collapse takes precedence over that close.
  window.addEventListener('hashchange', () => { if (stack) stopWithin(stack); });
  document.addEventListener('click', event => {
    if (!event.isTrusted || event.defaultPrevented || motion.matches) return;
    if (stack && event.target instanceof Element && event.target.closest('a[href^="#"]')) stopWithin(stack);
    const summary = event.target instanceof Element ? event.target.closest('summary') : null;
    const panel = summary && summary.parentElement;
    if (!panel?.matches('details') || !home.contains(panel)) return;
    if (panel.open) {
      pending.delete(panel);
      if (panel.matches(primary)) {
        const body = panel.querySelector(':scope > .hierarchy-content');
        const running = active.get(body);
        if (running) {
          event.preventDefault();
          body.classList.toggle('dropdown-opening');
          body.inert = body.classList.toggle('dropdown-closing');
          running.reverse();
          return;
        }
        stopWithin(panel);
        // Keep native details content rendered until the collapse finishes.
        if (animateBody(body, true)) event.preventDefault();
      } else {
        stopWithin(panel);
      }
    } else {
      if (stack && panel.matches(primary)) stopWithin(stack);
      pending.add(panel);
      // A prevented or immediately reversed click must not leave a stale
      // request that could animate a later programmatic deep-link opening.
      requestAnimationFrame(() => { if (!panel.open) pending.delete(panel); });
    }
  }, true);

  for (const panel of disclosures) {
    const onToggle = () => {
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
      animateBody(content);
    };
    // Measure after section-close.js has arranged the cards but before the
    // browser can paint the fully expanded content for a frame.
    if (panel.matches(primary) && window.MutationObserver) {
      new MutationObserver(onToggle).observe(panel, { attributeFilter: ['open'] });
    } else {
      panel.addEventListener('toggle', onToggle);
    }
  }

  const menu = home.querySelector('.menu-toggle');
  const nav = home.querySelector('#site-nav');
  if (menu && nav) {
    // The existing navigation handler has already set aria-expanded.
    menu.addEventListener('click', event => {
      if (event.isTrusted && menu.getAttribute('aria-expanded') === 'true') animateBody(nav);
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
