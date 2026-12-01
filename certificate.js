(() => {
  'use strict';

  const triggers = Array.from(document.querySelectorAll('[data-certificate-open]'));
  const dialog = document.getElementById('phd-certificate-dialog');
  const closeButton = dialog?.querySelector('.certificate-close');
  const card = dialog?.querySelector('.certificate-card');
  if (!triggers.length || !closeButton || typeof dialog.showModal !== 'function') return;

  const root = document.documentElement;
  let activeTrigger;
  let returnPosition;
  let pressedBackdrop = false;
  let dismissedByPointer = false;
  const pointerFocusClass = 'certificate-pointer-dismissed';
  // Restore the standard focus indicator as soon as the visitor uses the keyboard.
  const clearPointerFocus = () => triggers.forEach(trigger => trigger.classList.remove(pointerFocusClass));
  document.addEventListener('keydown', clearPointerFocus, true);

  triggers.forEach(trigger => {
    trigger.addEventListener('pointerdown', clearPointerFocus);
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', dialog.id);
    trigger.addEventListener('click', event => {
      // Keep open-in-new-tab, downloads and the no-script image link available.
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
      if (dialog.open) { event.preventDefault(); return; }
      clearPointerFocus();
      activeTrigger = trigger;
      dismissedByPointer = false;
      returnPosition = { left: window.scrollX, top: window.scrollY };
      dialog.querySelector('img').loading = 'eager';
      dialog.showModal();
      event.preventDefault();
      root.classList.add('certificate-open');
      closeButton.focus({ preventScroll: true });
    });
  });

  card?.addEventListener('mouseenter', () => card.classList.add('is-lifted'));
  card?.addEventListener('mouseleave', () => card.classList.remove('is-lifted'));

  closeButton.addEventListener('click', event => {
    dismissedByPointer = event.detail > 0;
    dialog.close();
  });
  // Escape is a keyboard dismissal: keep the return-focus indicator for navigation.
  dialog.addEventListener('cancel', () => { dismissedByPointer = false; });

  // Keep Tab cycling through the viewer's controls at either boundary.
  // Native modal inertness alone can still send Tab into the browser chrome.
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
    const controls = Array.from(dialog.querySelectorAll('button:not([disabled]), a[href], [tabindex]'))
      .filter(element => element.tabIndex >= 0 && element.getClientRects().length);
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  });

  // Dismiss only a gesture that starts and finishes outside the frame.
  // Clicking the certificate or dragging from it must not close the viewer.
  const isBackdrop = event => {
    if (event.target !== dialog) return false;
    const box = dialog.getBoundingClientRect();
    return event.clientX < box.left || event.clientX > box.right
      || event.clientY < box.top || event.clientY > box.bottom;
  };
  dialog.addEventListener('pointerdown', event => { pressedBackdrop = isBackdrop(event); });
  dialog.addEventListener('pointercancel', () => { pressedBackdrop = false; });
  dialog.addEventListener('click', event => {
    if (pressedBackdrop && isBackdrop(event)) {
      dismissedByPointer = true;
      dialog.close();
    }
    pressedBackdrop = false;
  });

  // Native dialog handles Escape and makes the rest of the page inert.
  dialog.addEventListener('close', () => {
    const previousScrollBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    root.classList.remove('certificate-open');
    if (returnPosition) window.scrollTo(returnPosition);
    root.style.scrollBehavior = previousScrollBehavior;
    returnPosition = undefined;
    pressedBackdrop = false;
    card?.classList.remove('is-lifted');
    // Native focus restoration keeps screen-reader and keyboard navigation in place.
    // On touch Safari, a pointer dismissal can incorrectly keep :focus-visible active.
    activeTrigger?.classList.toggle(pointerFocusClass, dismissedByPointer);
    activeTrigger?.focus({ preventScroll: true });
    activeTrigger = undefined;
    dismissedByPointer = false;
  });
})();
