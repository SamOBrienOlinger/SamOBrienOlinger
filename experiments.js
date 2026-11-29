/* Local, isolated experiments: no storage, network calls or automatic animation. */
(() => {
  'use strict';
  const section = document.querySelector('#experiments');
  if (!section || section.classList.contains('experiments-ready')) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const width = section.querySelector('#composition-width');
  const frame = section.querySelector('[data-composition-frame]');
  const widthOutput = section.querySelector('#composition-width-value');
  const measure = section.querySelector('[data-composition-measure]');
  const updateMeasure = () => {
    const actual = Math.round(frame.getBoundingClientRect().width);
    widthOutput.textContent = `${width.value} px`;
    measure.textContent = `Requested: ${width.value} px. Rendered here: ${actual} px.`;
    section.querySelectorAll('[data-width]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.width === width.value)));
  };
  const setWidth = value => { width.value = value; frame.style.setProperty('--frame-width', `${width.value}px`); updateMeasure(); };
  width.addEventListener('input', () => setWidth(width.value));
  section.querySelectorAll('[data-width]').forEach(button => button.addEventListener('click', () => setWidth(button.dataset.width)));
  section.querySelector('[data-composition-reset]').addEventListener('click', () => setWidth('720'));
  if ('ResizeObserver' in window) new ResizeObserver(updateMeasure).observe(frame);
  else window.addEventListener('resize', updateMeasure, { passive: true });
  updateMeasure();

  const duration = section.querySelector('#motion-duration');
  const easing = section.querySelector('#motion-easing');
  const steady = section.querySelector('[data-motion-steady]');
  const eased = section.querySelector('[data-motion-eased]');
  const pause = section.querySelector('[data-motion-pause]');
  const status = section.querySelector('[data-motion-status]');
  const motionSignals = [steady, eased];
  const readTrackWidths = () => motionSignals.map(signal => signal.parentElement.clientWidth);
  let trackWidths = readTrackWidths();
  let animations = [];
  let generation = 0;
  const label = () => easing.options[easing.selectedIndex].text;
  const cancel = () => {
    generation += 1;
    animations.forEach(animation => animation.cancel());
    animations = [];
    pause.disabled = true;
    pause.textContent = 'Pause';
  };
  // A transform endpoint belongs to the width at which it was calculated.
  // Reset running, paused and filled animations when that constraint changes.
  const trackSizeChanged = () => {
    const nextWidths = readTrackWidths();
    const changed = nextWidths.some((value, index) => value !== trackWidths[index]);
    trackWidths = nextWidths;
    if (!changed || (!animations.length && !motionSignals.some(signal => signal.style.transform))) return;
    cancel();
    motionSignals.forEach(signal => { signal.style.transform = ''; });
    status.textContent = 'Available space changed. Motion reset to the start. Press Play / replay to compare at the new width.';
  };
  if ('ResizeObserver' in window) {
    const trackObserver = new ResizeObserver(trackSizeChanged);
    motionSignals.forEach(signal => trackObserver.observe(signal.parentElement));
  } else {
    window.addEventListener('resize', trackSizeChanged, { passive: true });
  }
  const updateMotionLabels = () => {
    section.querySelector('#motion-duration-value').textContent = `${duration.value} ms`;
    section.querySelector('[data-motion-easing-label]').textContent = label();
    section.querySelector('[data-motion-code]').textContent = `${duration.value}ms ${easing.value} · transform`;
  };
  const settingsChanged = () => { cancel(); steady.style.transform = ''; eased.style.transform = ''; updateMotionLabels(); status.textContent = 'Settings updated. Press play to compare.'; };
  duration.addEventListener('input', settingsChanged);
  easing.addEventListener('change', settingsChanged);
  section.querySelector('[data-motion-play]').addEventListener('click', () => {
    cancel();
    steady.style.transform = '';
    eased.style.transform = '';
    trackWidths = readTrackWidths();
    const distances = motionSignals.map((signal, index) => Math.max(0, trackWidths[index] - signal.offsetWidth));
    if (reducedMotion.matches || typeof steady.animate !== 'function') {
      motionSignals.forEach((signal, index) => { signal.style.transform = `translateX(${distances[index]}px)`; });
      status.textContent = reducedMotion.matches ? 'Reduced motion: both signals are shown at their destination without travel.' : 'The destination is shown. Animation is unavailable in this browser.';
      return;
    }
    const run = generation;
    animations = motionSignals.map((signal, index) => signal.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${distances[index]}px)` }], { duration: Number(duration.value), easing: index === 0 ? 'linear' : easing.value, fill: 'forwards' }));
    pause.disabled = false;
    status.textContent = `Playing ${duration.value} ms: linear compared with ${label().toLowerCase()}.`;
    Promise.all(animations.map(animation => animation.finished)).then(() => {
      if (generation !== run) return;
      pause.disabled = true;
      status.textContent = 'Both arrived together. Their speed changed differently along the way. Replay or change the settings.';
    }).catch(() => { /* Cancellation is an expected state transition. */ });
  });
  pause.addEventListener('click', () => {
    if (!animations.length) return;
    const isPaused = animations[0].playState === 'paused';
    animations.forEach(animation => isPaused ? animation.play() : animation.pause());
    pause.textContent = isPaused ? 'Pause' : 'Resume';
    status.textContent = isPaused ? 'Comparison resumed.' : 'Comparison paused. Press Resume to continue.';
  });
  section.querySelector('[data-motion-reset]').addEventListener('click', () => {
    cancel(); duration.value = '900'; easing.value = 'ease-out'; steady.style.transform = ''; eased.style.transform = ''; updateMotionLabels(); status.textContent = 'Reset to 900 ms, ease out. Ready when you are.';
  });
  const motionPreferenceChanged = () => { cancel(); steady.style.transform = ''; eased.style.transform = ''; status.textContent = reducedMotion.matches ? 'Reduced motion enabled. Play will show the destination without travel.' : 'Motion preference updated. Press play to compare.'; };
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', motionPreferenceChanged);
  else reducedMotion.addListener(motionPreferenceChanged);
  updateMotionLabels();
  if (reducedMotion.matches) status.textContent = 'Reduced motion enabled. Play will show the destination without travel.';

  const scene = section.querySelector('[data-ocean-scene]');
  const sceneHeading = section.querySelector('[data-scene-heading]');
  const sceneCopy = section.querySelector('[data-scene-copy]');
  const discoveries = {
    overview: ['Every detail is a way in.', 'Choose the whale, the garden or the diving bell. Each reveals a different layer of the same small world.'],
    whale: ['Follow a line of curiosity.', 'The whale shifts into focus while the other layers step back. A small state change helps direct attention without taking the rest of the scene away.'],
    coral: ['Small details make a world.', 'The garden grows a little closer. Each branch is a simple SVG path: together, a handful of shapes can create something worth exploring.'],
    bell: ['Make the next step visible.', 'The diving bell lights the water below. Clear feedback works the same way in an interface: it shows what changed and gives you somewhere to go next.']
  };
  const discover = key => {
    scene.dataset.discovery = key;
    sceneHeading.textContent = discoveries[key][0];
    sceneCopy.textContent = discoveries[key][1];
    section.querySelectorAll('[data-scene-choice]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.sceneChoice === key)));
  };
  section.querySelectorAll('[data-scene-choice]').forEach(button => button.addEventListener('click', () => discover(button.dataset.sceneChoice)));
  section.querySelector('[data-scene-reset]').addEventListener('click', () => discover('overview'));
  section.querySelectorAll('[data-composition-controls], [data-motion-controls], [data-scene-controls]').forEach(fieldset => { fieldset.disabled = false; });
  section.classList.add('experiments-ready');
})();
