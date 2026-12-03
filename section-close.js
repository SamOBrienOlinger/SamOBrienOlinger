(() => {
  'use strict';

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
      // The button is now inside hidden details content. Move focus to the
      // persistent trigger before returning to the section's opening position.
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    button.hidden = false;
  }
})();
