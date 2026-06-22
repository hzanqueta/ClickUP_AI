// src/keyboard-avoidance.js
'use strict';

// Shared mobile on-screen-keyboard detection used by both the sidebar chat
// overlay (sidebar.js) and modal keyboard avoidance (modals.js). Each
// consumer keeps its own response logic (repositioning, baseline caching
// policy, etc.) - this module only owns the observers/listeners and the
// height-estimation math so that logic isn't duplicated in two places.

// Typical iPad-portrait on-screen keyboard height. Used as a last-resort
// estimate by callers that need to position something *before* the keyboard
// has actually opened — and therefore before --keyboard-height or any
// visualViewport shrink exists yet to measure (e.g. proactively avoiding the
// keyboard for a modal that's about to show a text field, right as it opens).
const DEFAULT_KEYBOARD_HEIGHT_ESTIMATE = 320;

function computeBaselineHeight(doc, win) {
  const vv = win.visualViewport;
  return Math.max(
    doc.documentElement.clientHeight || 0,
    win.innerHeight || 0,
    vv ? vv.offsetTop + vv.height : 0
  );
}

// Reads the `--keyboard-height` CSS var Obsidian sets on mobile. Some call
// sites also want a fallback estimate derived from how much the
// visualViewport has shrunk relative to a known baseline, for cases where
// that CSS var isn't (yet) populated.
function estimateKeyboardHeight(doc, win, baselineHeight, options = {}) {
  const { useViewportGapFallback = false, viewportGapThreshold = 80 } = options;
  const root = doc.documentElement;
  const cssKeyboardHeight = parseFloat(
    win.getComputedStyle(root).getPropertyValue("--keyboard-height") || "0"
  ) || 0;
  if (cssKeyboardHeight > 0 || !useViewportGapFallback) return cssKeyboardHeight;
  const vv = win.visualViewport;
  const viewportGap = vv ? Math.max(0, baselineHeight - (vv.offsetTop + vv.height)) : 0;
  return viewportGap > viewportGapThreshold ? viewportGap : 0;
}

// Sets up a MutationObserver on documentElement (style/class attributes,
// where Obsidian flips the `--keyboard-height` var) plus visualViewport
// resize/scroll, window resize and focusin/focusout listeners. Whenever any
// of those fire, re-estimates the keyboard height and invokes
// onKeyboardChange(keyboardHeight). Returns a teardown function.
//
// options.getBaselineHeight: () => number — lets the caller supply its own
// cached/refreshed baseline (used by the viewport-gap fallback). Defaults to
// always computing a fresh baseline.
// options.useViewportGapFallback / options.viewportGapThreshold: forwarded
// to estimateKeyboardHeight.
function watchKeyboard(doc, win, onKeyboardChange, options = {}) {
  const { getBaselineHeight, useViewportGapFallback = false, viewportGapThreshold = 80 } = options;
  const root = doc.documentElement;
  const resolveBaseline = typeof getBaselineHeight === "function"
    ? getBaselineHeight
    : () => computeBaselineHeight(doc, win);

  const notify = () => {
    const baselineHeight = resolveBaseline();
    const keyboardHeight = estimateKeyboardHeight(doc, win, baselineHeight, {
      useViewportGapFallback,
      viewportGapThreshold
    });
    onKeyboardChange(keyboardHeight);
  };

  const observer = new MutationObserver(notify);
  observer.observe(root, { attributes: true, attributeFilter: ["style", "class"] });
  doc.addEventListener("focusin", notify, true);
  doc.addEventListener("focusout", notify, true);
  win.visualViewport?.addEventListener("resize", notify);
  win.visualViewport?.addEventListener("scroll", notify);
  win.addEventListener("resize", notify);
  notify();

  return function teardown() {
    observer.disconnect();
    doc.removeEventListener("focusin", notify, true);
    doc.removeEventListener("focusout", notify, true);
    win.visualViewport?.removeEventListener("resize", notify);
    win.visualViewport?.removeEventListener("scroll", notify);
    win.removeEventListener("resize", notify);
  };
}

module.exports = { watchKeyboard, computeBaselineHeight, estimateKeyboardHeight, DEFAULT_KEYBOARD_HEIGHT_ESTIMATE };
