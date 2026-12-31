/**
 * ReturnFocus - Keyboard focus after the dialogs of the backend.
 *
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

/**
 * Whether nothing has the focus, neither in the module nor in the backend
 * around it.
 */
function isFocusLost() {
  const outer = top.document.activeElement;

  return !outer || outer === top.document.body
    || (outer === window.frameElement && document.activeElement === document.body);
}

/**
 * Give the focus back to a control after the dialogs of its action, unless the
 * user has moved it meanwhile. TYPO3 13.4 leaves it nowhere when a dialog
 * closes. TYPO3 14.3 returns it, but not to a control that is disabled at that
 * moment. Call this when the control is enabled again.
 *
 * @param {HTMLElement|null} control
 */
export async function returnFocus(control) {
  await Promise.all(Array.from(
    top.document.querySelectorAll('typo3-backend-modal'),
    (dialog) => new Promise((resolve) => {
      dialog.addEventListener('typo3-modal-hidden', resolve, { once: true });
    }),
  ));

  if (isFocusLost()) {
    control?.focus();
  }
  if (isFocusLost()) {
    // The control is disabled or gone: Tab goes on from its place in the module.
    window.focus();
  }
}
