// src/modals.js
'use strict';

var obsidian = require("obsidian");
var { PRIORITY_OPTIONS, VIEW_TYPE } = require('./constants');
var { apiErrorMessage } = require('./api-clickup');
var { watchKeyboard, computeBaselineHeight, estimateKeyboardHeight, DEFAULT_KEYBOARD_HEIGHT_ESTIMATE } = require('./keyboard-avoidance');
// If a modal's normal (un-avoided) position would land with its bottom
// edge below this fraction of the visible viewport height, it's considered
// at risk of being covered by an on-screen keyboard — an iPad keyboard in
// portrait typically covers roughly the bottom 40-45% of the screen.
const KEYBOARD_RISK_ZONE_START_FRACTION = 0.6;
var CuModal = class extends obsidian.Modal {
  // Every plugin modal uses the same compact width as Chat Settings.
  // Positioning is completed synchronously before the browser can paint,
  // so the modal never appears in an intermediate location.
  open() {
    this.modalEl.classList.add("cu-standard-modal");
    // The mobile chat overlay (sidebar.js) is appended directly to
    // document.body with an inline z-index of 100000 so it floats above
    // the rest of the sidebar. Obsidian's own modal layer sits well below
    // that, so without this every plugin modal would render behind an
    // open chat overlay. Bump this modal's container above it.
    this.containerEl.classList.add("cu-modal-container-elevated");
    // Every CuModal subclass should feel sized to the sidebar it lives
    // next to, not to some fixed desktop-dialog width — set this before
    // super.open() so it's already correct on the first paint.
    this._applySidebarRelativeWidth();
    const result = super.open();
    if (this._openingNear) this._positionNearNow();
    // Decide the resting position before the first paint: if the modal's
    // normal spot risks colliding with the keyboard, jump straight to the
    // avoided position now instead of showing the un-avoided spot first
    // and repositioning once the keyboard actually opens (see
    // _applyInitialKeyboardAvoidance for the risk-zone check).
    this._applyInitialKeyboardAvoidance();
    this._setupKeyboardAvoidance();
    return result;
  }
  close() {
    this._teardownKeyboardAvoidance();
    return super.close();
  }
  _isTextEntry(el) {
    if (!el || !this.modalEl.contains(el)) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName?.toLowerCase();
    if (tag === "textarea") return true;
    if (tag !== "input") return false;
    const type = (el.getAttribute("type") || "text").toLowerCase();
    return !["button", "checkbox", "radio", "range", "color", "file", "submit", "reset", "date", "time", "datetime-local", "month", "week"].includes(type);
  }
  // Same eligibility rules as _isTextEntry, but asks "does this modal have
  // *any* field that could summon the keyboard" rather than "is one
  // currently focused" — used to decide proactively, before anything has
  // been focused yet, whether keyboard avoidance is worth doing at all.
  _modalHasTextEntry() {
    const candidates = this.modalEl.querySelectorAll("input, textarea, [contenteditable]");
    for (const el of candidates) {
      if (this._isTextEntry(el)) return true;
    }
    return false;
  }
  // Prefers the exact sidebar the trigger button lives in (captured by
  // openNear()); falls back to any currently-visible .cu-sidebar, then to
  // the plugin's own leaf, then to a sane default.
  _resolveSidebarWidth() {
    if (this._nearSidebarWidth) return this._nearSidebarWidth;
    const doc = this.modalEl.ownerDocument || document;
    const visibleSidebar = [...doc.querySelectorAll(".cu-sidebar")].find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    if (visibleSidebar) return visibleSidebar.getBoundingClientRect().width;
    // Last resort: ask the workspace for the plugin's own leaf directly,
    // instead of guessing rightSplit vs leftSplit. Obsidian mobile doesn't
    // lay out panes in the same left/right split structure desktop uses,
    // so that guess isn't reliable there — but every leaf, on any
    // platform, exposes its own view's containerEl regardless of which
    // split (if any) currently holds it.
    const leaf = this.app.workspace?.getLeavesOfType?.(VIEW_TYPE)?.[0];
    const leafWidth = leaf?.view?.containerEl?.getBoundingClientRect().width;
    return leafWidth || 300;
  }
  // Every CuModal subclass should read as sized for the sidebar it opens
  // from, not as a generic desktop dialog — 85-90% of the sidebar's width,
  // clamped so very narrow or very wide sidebars still get a reasonable
  // modal. min-width/max-width on .cu-standard-modal enforce the same
  // clamp at the CSS level as a safety net.
  _applySidebarRelativeWidth() {
    const sidebarWidth = this._resolveSidebarWidth();
    const target = Math.round(Math.min(420, Math.max(280, sidebarWidth * 0.88)));
    this.modalEl.style.width = `${target}px`;
    // Cached for diagnostics: re-calling _resolveSidebarWidth() later (e.g.
    // from a debug log in a requestAnimationFrame after open() returns)
    // can give a different, misleading answer once _nearSidebarWidth has
    // already been reset by openNear()'s cleanup — this is what was
    // actually used, at the moment it mattered.
    this._appliedSidebarWidth = sidebarWidth;
  }
  _captureKeyboardLayoutHeight(doc, win) {
    this._keyboardLayoutHeight = computeBaselineHeight(doc, win);
  }
  _getKeyboardBaselineHeight(doc, win) {
    return this._keyboardLayoutHeight || Math.max(
      doc.documentElement.clientHeight || 0,
      win.innerHeight || 0
    );
  }
  _saveKeyboardBaseStyles() {
    if (this._keyboardBaseStyles) return;
    const style = this.modalEl.style;
    const rect = this.modalEl.getBoundingClientRect();
    this._keyboardBaseStyles = {
      position: style.position,
      left: style.left,
      right: style.right,
      top: style.top,
      bottom: style.bottom,
      transform: style.transform,
      margin: style.margin,
      maxHeight: style.maxHeight,
      overflow: style.overflow,
      rectLeft: rect.left,
      rectHeight: rect.height
    };
  }
  _restoreKeyboardPosition() {
    if (!this._keyboardBaseStyles) return;
    const style = this.modalEl.style;
    const base = this._keyboardBaseStyles;
    style.position = base.position;
    style.left = base.left;
    style.right = base.right;
    style.top = base.top;
    style.bottom = base.bottom;
    style.transform = base.transform;
    style.margin = base.margin;
    style.maxHeight = base.maxHeight;
    style.overflow = base.overflow;
    this.modalEl.classList.remove("cu-keyboard-adjusted-modal");
    this._keyboardBaseStyles = null;
  }
  // The actual avoidance math — shared by the live updater
  // (_updateKeyboardAvoidance, gated on a field actually being focused) and
  // the proactive pre-paint pass (_applyInitialKeyboardAvoidance, gated on
  // the modal merely containing a field that's about to be focusable).
  _applyKeyboardAvoidedPosition(keyboardHeight, baselineHeight) {
    this._saveKeyboardBaseStyles();
    const margin = 12;
    const keyboardTop = Math.max(margin, baselineHeight - keyboardHeight);
    const availableHeight = Math.max(180, keyboardTop - margin * 2);
    const rect = this.modalEl.getBoundingClientRect();
    const base = this._keyboardBaseStyles;
    const targetHeight = Math.min(base?.rectHeight || rect.height, availableHeight);
    const desiredTop = Math.max(margin, keyboardTop - margin - targetHeight);
    Object.assign(this.modalEl.style, {
      position: "fixed",
      left: `${base?.rectLeft ?? rect.left}px`,
      right: "auto",
      top: `${desiredTop}px`,
      bottom: "auto",
      transform: "none",
      margin: "0",
      maxHeight: `${availableHeight}px`,
      overflow: "hidden"
    });
    this.modalEl.classList.add("cu-keyboard-adjusted-modal");
  }
  _updateKeyboardAvoidance(keyboardHeight) {
    if (!obsidian.Platform?.isMobile || !this.modalEl?.isConnected) return;
    const doc = this.modalEl.ownerDocument || document;
    const win = doc.defaultView || window;
    const baselineHeight = this._getKeyboardBaselineHeight(doc, win);
    if (keyboardHeight === undefined) {
      keyboardHeight = estimateKeyboardHeight(doc, win, baselineHeight, { useViewportGapFallback: true });
    }
    const activeEl = doc.activeElement;
    const needsKeyboard = this._isTextEntry(activeEl);
    if (!needsKeyboard || keyboardHeight <= 0) {
      // The keyboard closing (or focus leaving a text field) should not
      // move the modal — it stays wherever it was positioned while the
      // keyboard was open. Just refresh the pre-keyboard baseline so the
      // next time the keyboard opens it's measured against the current
      // (keyboard-free) layout.
      if (keyboardHeight <= 0) this._captureKeyboardLayoutHeight(doc, win);
      return;
    }
    this._applyKeyboardAvoidedPosition(keyboardHeight, baselineHeight);
  }
  // Called synchronously from open(), before the browser's first paint of
  // this modal. If the modal's normal (already-computed) position would
  // land low enough on screen that an iPad keyboard would realistically
  // cover it, jump straight to the keyboard-avoided position now — so the
  // very first thing the user sees is the resting position, never the
  // un-avoided spot followed by a jump once the keyboard actually opens.
  //
  // `attempt` exists because, for some modals (notably TaskFormModal and
  // NameModal opened via openNear() — e.g. Task/Subtask/Selection and the
  // Folder/List creation modals under Destination), modalEl isn't
  // reliably measurable on the very first synchronous tick after
  // super.open() — getBoundingClientRect() can still report a zero/near-
  // zero rect at that instant (e.g. while Obsidian's own open
  // animation/positioning hasn't settled, or right as a previous
  // modal-on-modal flow is still tearing down). Bailing out there, as
  // before, meant these modals never got proactively positioned at all —
  // they'd sit at the un-avoided spot until the keyboard actually opened
  // and the live watcher corrected it, which is exactly the visible jump
  // this was supposed to eliminate. Retrying for a few frames instead of
  // giving up immediately is imperceptible (well under the ~250ms a
  // keyboard takes to animate in) but ensures the proactive position still
  // lands before the user can focus anything.
  _applyInitialKeyboardAvoidance(attempt = 0) {
    if (!obsidian.Platform?.isMobile) return;
    if (!this.modalEl?.isConnected) return;
    if (!this._modalHasTextEntry()) return;
    const rect = this.modalEl.getBoundingClientRect();
    if (!rect.height) {
      if (attempt < 10) {
        requestAnimationFrame(() => this._applyInitialKeyboardAvoidance(attempt + 1));
      }
      return;
    }
    const doc = this.modalEl.ownerDocument || document;
    const win = doc.defaultView || window;
    this._captureKeyboardLayoutHeight(doc, win);
    const baselineHeight = this._getKeyboardBaselineHeight(doc, win);
    // Use the *currently* visible viewport (already shrunk if the keyboard
    // happens to already be open) to decide whether the modal's bottom
    // edge is in the risk zone — that's the area that's actually at risk
    // of being covered right now.
    const visibleHeight = win.visualViewport?.height || baselineHeight;
    const riskZoneStart = visibleHeight * KEYBOARD_RISK_ZONE_START_FRACTION;
    if (rect.bottom <= riskZoneStart) return;
    // In the risk zone: prefer a live keyboard-height signal (the keyboard
    // may already be open if the user was typing elsewhere when this modal
    // was triggered); otherwise fall back to a typical iPad-portrait
    // keyboard height so the first paint is still close even with zero
    // prior signal. _updateKeyboardAvoidance will fine-tune this further
    // once the keyboard actually reports its real height.
    let keyboardHeight = estimateKeyboardHeight(doc, win, baselineHeight, { useViewportGapFallback: true });
    if (keyboardHeight <= 0) keyboardHeight = DEFAULT_KEYBOARD_HEIGHT_ESTIMATE;
    this._applyKeyboardAvoidedPosition(keyboardHeight, baselineHeight);
  }
  _setupKeyboardAvoidance() {
    if (!obsidian.Platform?.isMobile) return;
    // Only tear down a previously-running *watcher* here — not the full
    // _teardownKeyboardAvoidance(), which also calls
    // _restoreKeyboardPosition(). open() calls _applyInitialKeyboardAvoidance()
    // (which can already apply the avoided position and populate
    // _keyboardBaseStyles) immediately before this runs; calling the full
    // teardown here was restoring the modal straight back to its
    // un-avoided position in the same synchronous tick, before the first
    // paint — undoing the proactive fix right after applying it. That was
    // the actual cause of the TaskFormModal/NameModal jump: it wasn't a
    // _positionNearNow() vs _applyKeyboardAvoidedPosition() conflict, it
    // was this defensive-teardown call clobbering both of them afterward.
    this._teardownKeyboardWatcher();
    const doc = this.modalEl.ownerDocument || document;
    const win = doc.defaultView || window;
    this._captureKeyboardLayoutHeight(doc, win);
    this._keyboardTeardown = watchKeyboard(doc, win, (keyboardHeight) => {
      this._updateKeyboardAvoidance(keyboardHeight);
    }, {
      getBaselineHeight: () => this._getKeyboardBaselineHeight(doc, win),
      useViewportGapFallback: true
    });
  }
  _teardownKeyboardWatcher() {
    this._keyboardTeardown?.();
    this._keyboardTeardown = null;
  }
  _teardownKeyboardAvoidance() {
    this._teardownKeyboardWatcher();
    this._restoreKeyboardPosition();
    this._keyboardLayoutHeight = 0;
  }
  // Positions the modal from the viewport's right edge and aligns it with the trigger.
  // The trigger geometry is captured before open(); the final modal geometry is
  // applied synchronously inside open(), before the first paint.
  _positionNearNow() {
    const triggerRect = this._nearTriggerRect;
    if (!triggerRect) return;
    const modalRect = this.modalEl.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const margin = 12;
    const sidebarWidth = this._nearSidebarWidth || 300;
    const requestedRightGap = Math.max(12, Math.round(sidebarWidth * 0.3));
    const rightGap = modalRect.width + requestedRightGap + margin <= viewportW
      ? requestedRightGap
      : margin;
    let top;
    if (triggerRect.top + modalRect.height <= viewportH - margin) {
      top = triggerRect.top;
    } else if (triggerRect.bottom - modalRect.height >= margin) {
      top = triggerRect.bottom - modalRect.height;
    } else {
      top = Math.max(margin, Math.min(triggerRect.top, viewportH - modalRect.height - margin));
    }
    this.modalEl.classList.add("cu-positioned-modal");
    Object.assign(this.modalEl.style, {
      position: "fixed",
      left: "auto",
      right: `${rightGap}px`,
      top: `${top}px`,
      bottom: "auto",
      transform: "none",
      margin: "0"
    });
    // Keyboard avoidance (proactive risk-zone check + live fine-tuning) is
    // handled uniformly for every modal back in open(), right after this
    // returns — no need to duplicate it here.
    const doc = this.modalEl.ownerDocument || document;
    this._captureKeyboardLayoutHeight(doc, doc.defaultView || window);
  }
  openNear(triggerEl) {
    const triggerRect = triggerEl?.getBoundingClientRect?.();
    const sidebars = [...document.querySelectorAll(".cu-sidebar")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const sidebarEl = triggerEl?.closest?.(".cu-sidebar") || sidebars[0];
    this._nearTriggerRect = triggerRect || null;
    this._nearSidebarWidth = sidebarEl?.getBoundingClientRect?.().width || 300;
    this._openingNear = true;
    try {
      return this.open();
    } finally {
      this._openingNear = false;
      this._nearTriggerRect = null;
      this._nearSidebarWidth = 0;
    }
  }
};
var PickerModal = class extends CuModal {
  constructor(app, title, items, onChoose) {
    super(app);
    this.title = title;
    this.items = items;
    this.onChoose = onChoose;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: this.title, cls: "cu-modal-title" });
    const searchInput = contentEl.createEl("input", { type: "text", placeholder: "Search...", cls: "cu-search-input" });
    const list = contentEl.createEl("div", { cls: "cu-picker-list" });
    const render = (filter = "") => {
      list.empty();
      const filtered = this.items.filter((i) => i.name.toLowerCase().includes(filter.toLowerCase()));
      if (!filtered.length) {
        list.createEl("div", { text: "No results.", cls: "cu-picker-empty" });
        return;
      }
      filtered.forEach((item) => {
        const row = list.createEl("div", { cls: "cu-picker-row" });
        row.createEl("div", { text: item.name, cls: "cu-picker-row-name" });
        if (item.sub) row.createEl("div", { text: item.sub, cls: "cu-picker-row-sub" });
        row.addEventListener("click", () => {
          this.close();
          this.onChoose(item);
        });
      });
    };
    render();
    searchInput.addEventListener("input", (e) => render(e.target.value));
    setTimeout(() => searchInput.focus(), 50);
  }
  onClose() {
    this.contentEl.empty();
  }
};
var NameModal = class extends CuModal {
  constructor(app, title, placeholder, onSubmit, defaultValue = "") {
    super(app);
    this.title = title;
    this.placeholder = placeholder;
    this.onSubmit = onSubmit;
    this.defaultValue = defaultValue;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: this.title, cls: "cu-modal-title" });
    const input = contentEl.createEl("input", { type: "text", cls: "cu-input", placeholder: this.placeholder, value: this.defaultValue });
    const btnRow = contentEl.createEl("div", { cls: "cu-modal-btn-row" });
    btnRow.createEl("button", { text: "Cancel", cls: "cu-btn-text-secondary" }).addEventListener("click", () => this.close());
    const ok = btnRow.createEl("button", { text: "Create", cls: "cu-btn-text-primary" });
    const submit = () => {
      const val = input.value.trim();
      if (!val) {
        new obsidian.Notice("Name is required.");
        return;
      }
      this.close();
      this.onSubmit(val);
    };
    ok.addEventListener("click", submit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submit();
    });
    setTimeout(() => {
      input.focus();
      input.select();
    }, 50);
  }
  onClose() {
    this.contentEl.empty();
  }
};
var TaskFormModal = class extends CuModal {
  constructor(app, title, defaultName, onSubmit) {
    super(app);
    this.title = title;
    this.defaultName = defaultName || "";
    this.onSubmit = onSubmit;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: this.title, cls: "cu-modal-title" });
    contentEl.createEl("label", { text: "Task name", cls: "cu-label" });
    const nameInput = contentEl.createEl("input", { type: "text", cls: "cu-input", value: this.defaultName });
    contentEl.createEl("label", { text: "Due date (optional)", cls: "cu-label" });
    const dateInput = contentEl.createEl("input", { type: "date", cls: "cu-input" });
    contentEl.createEl("label", { text: "Priority", cls: "cu-label" });
    const prioSelect = contentEl.createEl("select", { cls: "cu-select" });
    PRIORITY_OPTIONS.forEach((p) => {
      const opt = prioSelect.createEl("option", { text: p.label, value: p.value });
      if (p.value === "0") opt.selected = true;
    });
    contentEl.createEl("label", { text: "Comment (optional)", cls: "cu-label" });
    const commentInput = contentEl.createEl("textarea", { cls: "cu-textarea", placeholder: "Add a comment..." });
    const btnRow = contentEl.createEl("div", { cls: "cu-modal-btn-row" });
    btnRow.createEl("button", { text: "Cancel", cls: "cu-btn-text-secondary" }).addEventListener("click", () => this.close());
    const submitBtn = btnRow.createEl("button", { text: "Create", cls: "cu-btn-text-primary" });
    const submit = () => {
      const name = nameInput.value.trim();
      if (!name) {
        new obsidian.Notice("Task name is required.");
        return;
      }
      const dueDate = dateInput.value ? new Date(dateInput.value).getTime() : null;
      this.close();
      this.onSubmit({ name, dueDate, priority: parseInt(prioSelect.value), comment: commentInput.value.trim() });
    };
    submitBtn.addEventListener("click", submit);
    nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submit();
    });
    setTimeout(() => {
      nameInput.focus();
      nameInput.select();
    }, 50);
  }
  onClose() {
    this.contentEl.empty();
  }
};
module.exports = { CuModal, PickerModal, NameModal, TaskFormModal };
