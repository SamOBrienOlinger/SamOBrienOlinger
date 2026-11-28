(() => {
  'use strict';

  const carousel = document.querySelector('[data-carousel]');
  if (!carousel) return;
  const section = carousel.closest('section');
  const disclosure = carousel.closest('details');
  const track = carousel.querySelector('.work-track');
  const slides = Array.from(track.children);
  const toolbar = carousel.querySelector('.carousel-toolbar');
  const count = carousel.querySelector('[data-project-number]');
  const status = carousel.querySelector('[data-carousel-status]');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (slides.length < 2) return;

  let current = 0;
  let target = 0;
  let visible = false;
  let animationFrame = null;
  let scrollTimer;
  let lastWidth = track.clientWidth;

  // Inert end copies make the wrap seamless without duplicating accessible content.
  function makeClone(slide) {
    const clone = slide.cloneNode(true);
    clone.removeAttribute('data-project');
    clone.setAttribute('data-carousel-clone', '');
    clone.setAttribute('aria-hidden', 'true');
    clone.inert = true;
    [clone, ...clone.querySelectorAll('[id]')].forEach(element => element.removeAttribute('id'));
    clone.querySelectorAll('[aria-labelledby], [aria-describedby]').forEach(element => {
      element.removeAttribute('aria-labelledby');
      element.removeAttribute('aria-describedby');
    });
    return clone;
  }
  track.prepend(makeClone(slides[slides.length - 1]));
  track.append(makeClone(slides[0]));
  const positions = Array.from(track.children);

  function updateControls() {
    carousel.dataset.rotation = 'paused';
  }

  function cancelAnimation() {
    if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    animationFrame = null;
    track.classList.remove('is-animating');
  }

  function schedule() {
    updateControls();
    // This catalogue is manual. Merely reading or waiting never changes the project.
    if (!visible || document.hidden || (disclosure && !disclosure.open)) return;
    preloadNearby();
  }

  function pause() {
    cancelAnimation();
    updateControls();
  }

  function preloadNearby() {
    if (disclosure && !disclosure.open) return;
    for (const offset of [-1, 0, 1]) {
      slides[(current + offset + slides.length) % slides.length].querySelectorAll('img').forEach(img => { img.loading = 'eager'; });
    }
  }

  function updateCurrent(index, announce = true) {
    const changed = current !== index;
    current = target = index;
    slides.forEach((slide, i) => {
      slide.inert = i !== index;
      slide.setAttribute('aria-hidden', String(i !== index));
    });
    count.textContent = String(index + 1).padStart(2, '0');
    carousel.dataset.currentProject = slides[index].dataset.project;
    carousel.style.setProperty('--project-progress', (index + 1) / slides.length);
    // Defer the additional catalogue artwork until the catalogue is opened.
    if (visible) preloadNearby();
    if (changed && announce) status.textContent = slides[index].getAttribute('aria-label');
  }

  function goTo(physicalIndex, smooth = true) {
    cancelAnimation();
    target = (physicalIndex - 1 + slides.length) % slides.length;
    // A collapsed card has no measurable slide positions. Restore them when it opens.
    if (!track.clientWidth) return;
    const destination = positions[physicalIndex].offsetLeft;
    if (!smooth || motion.matches) {
      track.scrollTo({ left: destination, behavior: 'instant' });
      schedule();
      return;
    }
    const origin = track.scrollLeft;
    const duration = 350;
    const started = performance.now();
    track.classList.add('is-animating');
    function frame(now) {
      const progress = Math.min((now - started) / duration, 1);
      const eased = progress < .5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
      track.scrollLeft = origin + (destination - origin) * eased;
      if (progress < 1) {
        animationFrame = requestAnimationFrame(frame);
      } else {
        animationFrame = null;
        track.classList.remove('is-animating');
        settle();
        schedule();
      }
    }
    animationFrame = requestAnimationFrame(frame);
  }

  function move(direction) {
    goTo(target + 1 + direction);
  }

  function settle() {
    if (animationFrame !== null || !track.clientWidth) return;
    clearTimeout(scrollTimer);
    let nearest = 0;
    positions.forEach((slide, i) => {
      if (Math.abs(slide.offsetLeft - track.scrollLeft) < Math.abs(positions[nearest].offsetLeft - track.scrollLeft)) nearest = i;
    });
    const index = (nearest - 1 + slides.length) % slides.length;
    updateCurrent(index);
    if (nearest === 0 || nearest === positions.length - 1) goTo(index + 1, false);
  }

  track.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(settle, 140);
  }, { passive: true });
  track.addEventListener('scrollend', settle);

  // Direct manipulation interrupts an unfinished button/keyboard transition.
  section.addEventListener('pointerdown', pause, { passive: true });
  section.addEventListener('touchstart', pause, { passive: true });
  section.addEventListener('wheel', pause, { passive: true });
  section.addEventListener('focusin', pause);
  section.addEventListener('keydown', event => {
    pause();
    if (event.target !== track) return;
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) event.preventDefault();
    if (event.key === 'ArrowLeft') move(-1);
    if (event.key === 'ArrowRight') move(1);
    if (event.key === 'Home') goTo(1);
    if (event.key === 'End') goTo(slides.length);
  });
  carousel.querySelector('[data-previous]').addEventListener('click', () => { pause(); move(-1); });
  carousel.querySelector('[data-next]').addEventListener('click', () => { pause(); move(1); });

  const onMotionChange = () => {
    if (motion.matches) pause();
    schedule();
  };
  if (motion.addEventListener) motion.addEventListener('change', onMotionChange);
  else motion.addListener(onMotionChange);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimation();
    schedule();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting && entries[0].intersectionRatio >= .15;
      schedule();
    }, { threshold: .15 }).observe(carousel);
  } else {
    visible = true;
  }
  function resize() {
    const width = track.clientWidth;
    if (!width) {
      lastWidth = 0;
      clearTimeout(scrollTimer);
      cancelAnimation();
      return;
    }
    if (Math.abs(width - lastWidth) < 1) return;
    lastWidth = width;
    goTo(current + 1, false);
  }
  disclosure?.addEventListener('toggle', () => {
    resize();
    schedule();
  });
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(track);
  else window.addEventListener('resize', resize);

  updateCurrent(0, false);
  goTo(1, false);
  toolbar.hidden = false;
  carousel.classList.add('carousel-ready');
  schedule();
})();
