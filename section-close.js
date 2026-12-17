(() => {
  'use strict';

  const stack = document.querySelector('[data-focus-reveal]');
  const sections = stack ? Array.from(stack.querySelectorAll(':scope > section.portfolio-section')) : [];
  const panels = sections.map(section => section.querySelector(':scope > details[data-section-disclosure]'));

  function syncSections(active = panels.find(panel => panel?.open)) {
    if (!stack) return;
    // Only the three main disclosures are exclusive. Nested project, research
    // and experience disclosures keep their state when their parent closes.
    for (const panel of panels) {
      if (panel?.open && panel !== active) panel.open = false;
    }
    const activeSection = active?.parentElement;
    const order = sections.filter(section => section !== activeSection);
    if (activeSection) order.push(activeSection);
    const focused = document.activeElement;
    let reordered = false;
    // Move the existing nodes, so reading and Tab order match the compact
    // headings above the active section. Leave an already-correct order alone.
    order.forEach((section, index) => {
      if (stack.children[index] !== section) {
        stack.insertBefore(section, stack.children[index] || null);
        reordered = true;
      }
    });
    if (focused instanceof HTMLElement && document.activeElement !== focused && focused.isConnected) {
      focused.focus({ preventScroll: true });
    }
    if (reordered) stack.dispatchEvent(new Event('portfolio:section-layout', { bubbles: true }));
  }

  for (const panel of panels) {
    if (!panel) continue;
    // Native toggle events may arrive after paint. Reorder before the opening
    // animation measures the new layout, even when switching between panels.
    const sync = () => syncSections(panel.open ? panel : undefined);
    if (window.MutationObserver) {
      new MutationObserver(sync).observe(panel, { attributeFilter: ['open'] });
    } else {
      panel.addEventListener('toggle', sync);
    }
  }
  syncSections();

  // These controls enhance the three native top-level <details> disclosures.
  // Leave them hidden if JavaScript is unavailable: the original <summary>
  // always remains an accessible way to close each section.
  for (const id of ['work-panel', 'approach-panel', 'working-together-panel']) {
    const panel = document.getElementById(id);
    const summary = panel?.querySelector(':scope > summary');
    const button = panel?.querySelector(':scope > .hierarchy-content > [data-section-close]');
    if (!panel || !summary || !button) continue;
    button.addEventListener('click', () => {
      if (!panel.open) return;
      panel.open = false;
      syncSections();
      // The button is now inside hidden details content. Move focus to the
      // persistent trigger before returning to the section's opening position.
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    button.hidden = false;
  }
})();
