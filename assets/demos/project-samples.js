// The topic explorer and local composer share showcase-demos.js with the
// creative preview. All samples live inside native project disclosures.
(() => {
  'use strict';
  for (const sample of document.querySelectorAll('details[data-sample]')) {
    const trigger = sample.querySelector('summary');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'peek-reset';
    close.textContent = 'Close sample';
    function dismiss() {
      sample.open = false;
      trigger.focus({ preventScroll: true });
      trigger.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
    close.addEventListener('click', dismiss);
    sample.addEventListener('keydown', event => {
      if (sample.open && event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        dismiss();
      }
    });
    sample.querySelector('.peek-body').append(close);
  }

  function enableChoices(sample, render, initial = null) {
    const group = sample.querySelector('[role="group"]');
    const choices = [...group.querySelectorAll('button')];
    const reset = sample.querySelector('.peek-reset');
    function select(choice) {
      for (const button of choices) button.setAttribute('aria-pressed', String(button === choice));
      render(choice);
    }
    for (const button of choices) button.addEventListener('click', () => select(button));
    reset.addEventListener('click', () => {
      select(initial);
      choices[0].focus();
    });
    group.hidden = reset.hidden = false;
  }

  const journey = document.getElementById('journey-demo');
  const feedback = journey.querySelector('[role="status"]');
  enableChoices(journey, choice => {
    feedback.hidden = !choice;
    feedback.textContent = choice?.dataset.feedback || '';
  });

  const sky = document.getElementById('sky-demo');
  const scene = sky.querySelector('.sky-scene');
  // Load the existing illustration and the portfolio's static sky layer only
  // on demand. The aspect ratio reserves the space before either file arrives.
  function showScene() {
    if (!sky.open || !scene.hidden) return;
    scene.hidden = false;
    enableChoices(sky, choice => {
      const night = choice.dataset.sky === 'aurora';
      scene.classList.toggle('is-night', night);
      scene.setAttribute('aria-label', night
        ? 'Green and violet Northern Lights over Yellowknife’s skyline and lakes'
        : 'Yellowknife skyline and lakes in daylight');
    }, sky.querySelector('[data-sky="day"]'));
  }
  sky.addEventListener('toggle', showScene);
  showScene();
})();
