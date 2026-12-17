(() => {
  'use strict';

  const stack = document.querySelector('[data-focus-reveal]');
  if (!stack) return;
  const panels = [...stack.querySelectorAll(':scope > section > details[data-section-disclosure]')];
  const bodies = panels.map(panel => panel.querySelector(':scope > .hierarchy-content'));

  // Keep the native summaries in place. The selected body spans the grid
  // below them, so its changing height only moves the footer.
  if (window.ResizeObserver) {
    stack.classList.add('fixed-choices');
    let measuredBody;
    const size = new ResizeObserver(() => {
      const current = bodies.find(body => body.parentElement.open);
      const height = current?.getBoundingClientRect().height || 0;
      stack.style.setProperty('--section-height', height + 'px');
      // A deep link can scroll before the first measurement reserves space
      // for the footer. Realign once for each new body, never on every frame.
      if (current && height && current !== measuredBody) {
        stack.dispatchEvent(new Event('portfolio:section-layout', { bubbles: true }));
      }
      measuredBody = height ? current : null;
    });
    for (const body of bodies) size.observe(body, { box: 'border-box' });

    // Keep all three phone headings close together. Move each description
    // into the matching panel on small screens, without duplicating text.
    const narrow = matchMedia('(width < 52rem)');
    panels.forEach((panel, index) => {
      const label = panel.querySelector(':scope > summary .focus-label');
      const intro = label.querySelector('p');
      const placeIntro = () => {
        if (narrow.matches) bodies[index].prepend(intro);
        else label.append(intro);
      };
      placeIntro();
      narrow.addEventListener('change', placeIntro);
    });
  }

  for (const panel of panels) {
    panel.addEventListener('toggle', () => {
      // Keep exclusivity in browsers that do not support the details name.
      if (panel.open) {
        for (const other of panels) {
          if (other !== panel && other.open) other.open = false;
        }
      }
      stack.dispatchEvent(new Event('portfolio:section-layout', { bubbles: true }));
    });
    const summary = panel.querySelector(':scope > summary');
    const button = panel.querySelector(':scope > .hierarchy-content > [data-section-close]');
    if (!summary || !button) continue;
    button.addEventListener('click', () => {
      if (!panel.open) return;
      panel.open = false;
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
    button.hidden = false;
  }
})();
