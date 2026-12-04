(() => {
  'use strict';

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  // Keep the address usable even when clipboard permission or JavaScript is unavailable.
  const emailLink = document.getElementById('contact-email');
  const copyEmailButton = document.getElementById('copy-email');
  const copyEmailStatus = document.getElementById('copy-email-status');
  if (emailLink && copyEmailButton && copyEmailStatus) {
    copyEmailButton.hidden = false;
    copyEmailButton.addEventListener('click', async () => {
      copyEmailButton.disabled = true;
      copyEmailStatus.textContent = '';
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(emailLink.textContent.trim());
        copyEmailStatus.textContent = 'Email address copied.';
      } catch {
        copyEmailStatus.textContent = 'Select and copy the email address above.';
      } finally {
        copyEmailButton.disabled = false;
      }
    });
  }

  // Reveal the three hero words in sequence whenever the heading enters view.
  // Text stays readable if JavaScript, IntersectionObserver or motion is unavailable.
  const heroTitle = document.getElementById('hero-title');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let heroObserver;
  let heroMotionReady = false;
  function syncHeroReveal() {
    heroObserver?.disconnect();
    heroTitle?.classList.remove('is-revealing');
    if (!heroTitle || !heroMotionReady || reducedMotion.matches || !('IntersectionObserver' in window)) return;

    heroObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        entry.target.classList.toggle('is-revealing', entry.isIntersecting);
      });
    }, { rootMargin: '0px 0px -15% 0px', threshold: 0 });
    heroObserver.observe(heroTitle);
  }
  // Do not fade essential text while webfonts are pending. A timed-out font
  // fallback also stays readable rather than animating long after page load.
  Promise.resolve(window.portfolioFontReady).then(() => {
    if (document.documentElement.classList.contains('font-fallback')) return;
    heroMotionReady = true;
    document.documentElement.classList.add('hero-motion-ready');
    syncHeroReveal();
  });
  syncHeroReveal();
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', syncHeroReveal);
  else reducedMotion.addListener(syncHeroReveal);

  // Budget the uncropped hero photograph from the actual message height.
  // The text remains in natural flow; tiny or zoomed viewports may scroll.
  const heroMessage = document.querySelector('.portfolio-home .hero-message');
  const heroSection = heroMessage?.closest('.hero');
  if (heroSection && heroMessage) {
    const fitHeroImage = () => {
      const height = Math.ceil(heroMessage.getBoundingClientRect().height) + 'px';
      if (heroSection.style.getPropertyValue('--hero-message-height') !== height) {
        heroSection.style.setProperty('--hero-message-height', height);
      }
    };
    fitHeroImage();
    if ('ResizeObserver' in window) new ResizeObserver(fitHeroImage).observe(heroMessage);
    window.addEventListener('resize', fitHeroImage, { passive: true });
    Promise.resolve(window.portfolioFontReady).then(fitHeroImage);
  }

  // Keep copied page text free of rich webpage formats that iOS apps may attach as files.
  document.addEventListener('copy', event => {
    if (event.defaultPrevented || !event.clipboardData) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    const isEditable = node => {
      const element = node instanceof Element ? node : node?.parentElement;
      return element?.isContentEditable || Boolean(element?.closest('input, textarea'));
    };
    if ([event.target, document.activeElement, selection.anchorNode, selection.focusNode].some(isEditable)) return;
    if (event.target instanceof Element && event.target.closest('img, svg')) return;
    const text = selection.toString();
    if (!text) return;
    try {
      event.clipboardData.clearData();
      event.clipboardData.setData('text/plain', text);
      event.preventDefault();
    } catch { /* Leave the browser's normal Copy action available if the write fails. */ }
  });

  let pendingFragmentAlignment;
  function alignPendingFragment() {
    const request = pendingFragmentAlignment;
    if (!request) return;
    requestAnimationFrame(() => {
      if (pendingFragmentAlignment !== request || window.location.hash !== request.hash || !request.target.isConnected) return;
      request.target.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
  document.addEventListener('portfolio:section-layout', alignPendingFragment);
  const scrollingKeys = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
  const cancelFragmentAlignment = () => { pendingFragmentAlignment = null; };
  // Font completion must not return a visitor who has already moved on.
  // Keep this independent of the optional header and navigation controls.
  for (const type of ['wheel', 'touchmove', 'pointerdown']) {
    window.addEventListener(type, cancelFragmentAlignment, { passive: true });
  }
  window.addEventListener('keydown', event => {
    if (scrollingKeys.has(event.key)) cancelFragmentAlignment();
  });

  // Open the target section and every containing disclosure before navigating.
  // Leave supplementary content closed unless the fragment specifically targets it.
  function revealFocusPanel(hash) {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const panel = target.matches('details') ? target : target.querySelector(':scope > details[data-section-disclosure]');
    const ancestors = [];
    let current = panel || target.closest('details');
    while (current) {
      ancestors.push(current);
      current = current.parentElement?.closest('details');
    }
    const opensContent = ancestors.some(disclosure => !disclosure.open);
    for (const disclosure of ancestors.reverse()) disclosure.open = true;
    if (opensContent) {
      pendingFragmentAlignment = { hash, target };
      // Preserve the immediate native jump, then align again once either the
      // chosen fonts or the stable fallback has its final layout metrics.
      alignPendingFragment();
      const fontReadiness = window.portfolioFontReady || document.fonts?.ready;
      fontReadiness?.then(alignPendingFragment, alignPendingFragment);
    }
  }
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
      revealFocusPanel(link.hash);
      moveFocusToSection(link.hash);
    });
  });
  window.addEventListener('hashchange', () => revealFocusPanel(window.location.hash));
  revealFocusPanel(window.location.hash);

  const root = document.documentElement;
  const themeButton = document.querySelector('.theme-toggle');
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  let savedTheme;
  try { savedTheme = localStorage.getItem('portfolio-theme'); } catch { /* Storage may be blocked. */ }
  const hasThemePreference = () => savedTheme === 'light' || savedTheme === 'dark';
  function applyTheme(theme) {
    root.dataset.theme = theme;
    themeButton?.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#111e2d' : '#f7f9fc');
  }
  applyTheme(hasThemePreference() ? savedTheme : systemTheme.matches ? 'dark' : 'light');
  if (themeButton) {
    themeButton.addEventListener('click', () => {
      savedTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(savedTheme);
      try { localStorage.setItem('portfolio-theme', savedTheme); } catch { /* Theme still works for this visit. */ }
    });
    themeButton.hidden = false;
  }
  const syncSystemTheme = () => {
    if (!hasThemePreference()) applyTheme(systemTheme.matches ? 'dark' : 'light');
  };
  if (systemTheme.addEventListener) systemTheme.addEventListener('change', syncSystemTheme);
  else systemTheme.addListener(syncSystemTheme);

  const header = document.querySelector('[data-header]');
  const menuButton = document.querySelector('.menu-toggle');
  const navigation = document.getElementById('site-nav');
  if (!header || !menuButton || !navigation) return;

  const menuLabel = menuButton.querySelector('[data-menu-label]');
  const desktop = window.matchMedia('(min-width: 64rem)');
  const navLinks = Array.from(navigation.querySelectorAll('a[href^="#"]'));
  const sections = navLinks.map(link => document.getElementById(link.hash.slice(1))).filter(Boolean);
  // The chosen main section moves below the other two headings. Resolve its
  // current order when reading the page, rather than caching the initial order.
  const orderedSections = () => sections.slice()
    .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  function sectionForHash(hash) {
    const target = document.getElementById(hash.slice(1));
    return target && orderedSections().reverse().find(section => section.contains(target));
  }
  let navigationTarget = sectionForHash(window.location.hash);

  function setMenu(open, returnFocus = false) {
    const expanded = open && !desktop.matches;
    menuButton.setAttribute('aria-expanded', String(expanded));
    navigation.classList.toggle('is-open', expanded);
    if (menuLabel) menuLabel.textContent = expanded ? 'Close' : 'Menu';
    if (returnFocus) menuButton.focus();
  }

  function markActive(id) {
    navLinks.forEach(link => {
      if (link.hash === `#${id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function moveFocusToSection(hash) {
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
      target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
    }
    // Keep native links, URL fragments and scrolling intact while moving keyboard focus.
    target.focus({ preventScroll: true });
  }

  menuButton.addEventListener('click', () => {
    setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
  });

  navLinks.forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
      const wasExpanded = menuButton.getAttribute('aria-expanded') === 'true';
      setMenu(false);
      navigationTarget = sectionForHash(link.hash);
      markActive(link.hash.slice(1));
      if (wasExpanded) moveFocusToSection(link.hash);
    });
  });

  header.querySelector('.brand')?.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
    setMenu(false);
    navigationTarget = sectionForHash('#top');
    markActive('top');
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      setMenu(false, true);
    }
  });

  document.addEventListener('click', event => {
    if (!header.contains(event.target) && menuButton.getAttribute('aria-expanded') === 'true') {
      setMenu(false, navigation.contains(document.activeElement));
    }
  });

  header.addEventListener('focusout', () => {
    requestAnimationFrame(() => {
      if (!header.contains(document.activeElement)) setMenu(false);
    });
  });

  const onBreakpointChange = () => {
    const focusWouldBeHidden = desktop.matches
      ? document.activeElement === menuButton
      : navigation.contains(document.activeElement);
    setMenu(false);
    if (focusWouldBeHidden) {
      if (desktop.matches) navLinks[0]?.focus();
      else menuButton.focus();
    }
    measureHeader();
  };
  if (desktop.addEventListener) desktop.addEventListener('change', onBreakpointChange);
  else desktop.addListener(onBreakpointChange);

  function measureHeader() {
    // Ignore the expanded menu when calculating sticky-header anchor clearance.
    if (menuButton.getAttribute('aria-expanded') !== 'true') {
      document.documentElement.style.setProperty('--header-height', `${Math.ceil(header.getBoundingClientRect().height)}px`);
    }
  }

  // Enhance only after keyboard, touch and breakpoint handlers are ready.
  menuButton.hidden = false;
  header.classList.add('nav-ready');
  measureHeader();
  if ('ResizeObserver' in window) new ResizeObserver(measureHeader).observe(header);

  // The last section above the reading line is stable even for very tall sections.
  // Background includes Research and Experience in the same navbar section.
  let updateScheduled = false;
  function updateActiveSection() {
    updateScheduled = false;
    // A wrapped or two-row header can place an anchor below the usual reading line.
    const anchorClearance = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    const readingLine = Math.max(Math.min(window.innerHeight * .32, 260), anchorClearance + 1);
    let current = '';
    const currentSections = orderedSections();
    for (const section of currentSections) {
      if (section.getBoundingClientRect().top <= readingLine) current = section.id;
    }
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3) {
      // Short final sections can prevent an earlier anchor reaching the header.
      // Honour the visible link target until the reader starts scrolling manually.
      const targetBox = navigationTarget?.getBoundingClientRect();
      current = targetBox && targetBox.bottom > anchorClearance && targetBox.top < window.innerHeight
        ? navigationTarget.id : currentSections[currentSections.length - 1]?.id || current;
    }
    markActive(current);
  }
  function scheduleActiveUpdate() {
    if (!updateScheduled) {
      updateScheduled = true;
      requestAnimationFrame(updateActiveSection);
    }
  }
  window.addEventListener('scroll', scheduleActiveUpdate, { passive: true });
  window.addEventListener('resize', scheduleActiveUpdate, { passive: true });
  document.addEventListener('portfolio:section-layout', scheduleActiveUpdate);
  window.addEventListener('hashchange', () => {
    navigationTarget = sectionForHash(window.location.hash);
    scheduleActiveUpdate();
  });
  function clearNavigationTarget() {
    navigationTarget = null;
    scheduleActiveUpdate();
  }
  window.addEventListener('wheel', clearNavigationTarget, { passive: true });
  window.addEventListener('touchmove', clearNavigationTarget, { passive: true });
  window.addEventListener('pointerdown', clearNavigationTarget, { passive: true });
  window.addEventListener('keydown', event => {
    if (scrollingKeys.has(event.key)) clearNavigationTarget();
  });
  window.addEventListener('pageshow', event => {
    // A freshly loaded page already starts with a closed menu. Do not reset
    // it after a visitor has interacted during initial load. Only a restored
    // history page needs its old navigation state cleared.
    if (event.persisted) setMenu(false);
    scheduleActiveUpdate();
  });
  scheduleActiveUpdate();
})();

