// src/settings-modals.js
'use strict';

var obsidian = require("obsidian");
var { DEFAULT_SETTINGS } = require('./constants');
var { CuModal } = require('./modals');
var ChatSettingsModal = class extends CuModal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
    this._saveTimer = null;
    this._openHelpTooltip = null;
  }
  _saveQuietly() {
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this.plugin.saveData(this.plugin.settings), 120);
  }
  // The tooltip card is appended to document.body (so it can float outside
  // contentEl's bounds), not inside contentEl — so contentEl.empty() (on
  // Reset re-render or modal close) doesn't remove it or its document-level
  // listeners on its own. Routed through here so onClose() and a fresh
  // onOpen() re-render can both reliably clean it up.
  _closeHelpTooltip() {
    if (!this._openHelpTooltip) return;
    document.removeEventListener("pointerdown", this._openHelpTooltip.outside);
    document.removeEventListener("keydown", this._openHelpTooltip.key);
    this._openHelpTooltip.el.remove();
    this._openHelpTooltip = null;
  }
  onOpen() {
    this._closeHelpTooltip();
    const { contentEl, plugin } = this;
    contentEl.empty();
    this.modalEl.classList.add("cu-chat-settings-modal");
    contentEl.classList.add("cu-chat-settings-content");
    const s = plugin.settings;
    // Model selection lives exclusively in the composer footer's dropdown
    // now — modelId/isClaudeModel are only kept here so the Top-K slider
    // still knows whether to disable itself for the currently-selected model.
    const modelId = plugin._sessionChatModel || s.defaultChatModel || "gemini-3.5-flash";
    const isClaudeModel = modelId.includes("claude");
    const hdr = contentEl.createEl("div", { cls: "cu-settings-header" });
    hdr.createEl("span", { text: "Chat Settings", cls: "cu-settings-title" });
    const resetBtn = hdr.createEl("button", { cls: "cu-settings-reset", title: "Reset chat settings" });
    const resetIcon = resetBtn.createEl("span");
    if (obsidian.setIcon) obsidian.setIcon(resetIcon, "rotate-ccw");
    resetBtn.createEl("span", { text: "Reset" });
    resetBtn.addEventListener("click", async () => {
      Object.assign(plugin.settings, {
        chatTemperature: DEFAULT_SETTINGS.chatTemperature,
        chatTopP: DEFAULT_SETTINGS.chatTopP,
        chatTopK: DEFAULT_SETTINGS.chatTopK,
        chatMaxTokens: DEFAULT_SETTINGS.chatMaxTokens
      });
      await plugin.saveData(plugin.settings);
      this.onOpen();
    });
    const scroll = contentEl.createEl("div", { cls: "cu-settings-scroll" });
    const addHelpLabel = (parent, text, help) => {
      const label = parent.createEl("div", { cls: "cu-settings-label-wrap" });
      label.createEl("span", { text, cls: "cu-settings-label" });
      const info = label.createEl("button", { cls: "cu-settings-help", attr: { type: "button", "aria-label": help } });
      if (obsidian.setIcon) obsidian.setIcon(info, "circle-help");
      if (obsidian.setTooltip) obsidian.setTooltip(info, help);
      else info.title = help;
      // Hover tooltips don't reach touch users, so make the icon actually
      // do something on tap too — a small floating card near the button
      // (Copilot-style), not a toast at the top of the screen. Clicking the
      // same "?" again toggles it closed instead of reopening.
      info.addEventListener("click", () => {
        if (this._openHelpTooltip?.trigger === info) { this._closeHelpTooltip(); return; }
        this._closeHelpTooltip();
        const card = document.createElement("div");
        card.className = "cu-help-tooltip";
        card.textContent = help;
        document.body.appendChild(card);
        const rect = info.getBoundingClientRect();
        const cr = card.getBoundingClientRect();
        const left = Math.max(10, Math.min(rect.left, window.innerWidth - cr.width - 10));
        // Above the button by default (6px gap), same as CompactMenuPopover
        // — the slider this label describes sits directly below the "?",
        // so opening downward covered it. Only flip below if there isn't
        // room above.
        let top = rect.top - cr.height - 3;
        if (top < 10) top = Math.min(window.innerHeight - cr.height - 10, rect.bottom + 3);
        Object.assign(card.style, { left: `${left}px`, top: `${top}px` });
        const outside = (e) => { if (!card.contains(e.target) && e.target !== info) this._closeHelpTooltip(); };
        const key = (e) => { if (e.key === "Escape") this._closeHelpTooltip(); };
        // Same deferred-listener trick as CompactMenuPopover: the click that
        // opens this card would otherwise immediately satisfy the outside-
        // click listener on the same event loop turn and close it right back.
        setTimeout(() => document.addEventListener("pointerdown", outside), 0);
        document.addEventListener("keydown", key);
        this._openHelpTooltip = { el: card, trigger: info, outside, key };
      });
      return label;
    };
    const addSlider = (label, key, min, max, step, help, disabled = false) => {
      const row = scroll.createEl("div", { cls: `cu-settings-slider-row${disabled ? " cu-settings-disabled" : ""}` });
      const top = row.createEl("div", { cls: "cu-settings-slider-top" });
      addHelpLabel(top, label, help);
      // Slider and value now share their own row below the label, instead
      // of the value sitting up in the label row — the slider gets the
      // flexible share of the width, the value a fixed, right-aligned slot.
      const inline = row.createEl("div", { cls: "cu-settings-slider-row-inline" });
      const slider = inline.createEl("input", { type: "range", cls: "cu-settings-slider" });
      const valEl = inline.createEl("span", { text: String(s[key] ?? DEFAULT_SETTINGS[key]), cls: "cu-settings-value" });
      slider.min = min;
      slider.max = max;
      slider.step = step;
      slider.value = String(s[key] ?? DEFAULT_SETTINGS[key]);
      slider.disabled = disabled;
      // Native <input type="range"> has no split-fill pseudo-element, so the
      // "filled" portion left of the thumb is faked with an inline
      // linear-gradient background, recomputed on every input.
      const updateFill = () => {
        const pct = ((Number(slider.value) - min) / (max - min)) * 100;
        slider.style.background = `linear-gradient(to right, var(--cu-accent) 0%, var(--cu-accent) ${pct}%, var(--background-modifier-border) ${pct}%, var(--background-modifier-border) 100%)`;
      };
      updateFill();
      slider.addEventListener("input", () => {
        const v = Number(slider.value);
        valEl.textContent = String(v);
        plugin.settings[key] = v;
        this._saveQuietly();
        updateFill();
      });
    };
    addSlider("Token limit", "chatMaxTokens", 256, 8192, 256, "Maximum number of tokens generated in one response.");
    addSlider("Temperature", "chatTemperature", 0, 1, 0.05, "Controls randomness. Lower values are more deterministic.");
    addSlider("Top-P", "chatTopP", 0, 1, 0.05, "Limits token sampling by cumulative probability.");
    addSlider("Top-K", "chatTopK", 1, 100, 1, "Gemini-only token sampling limit.", isClaudeModel);
    const note = contentEl.createEl("div", { cls: "cu-settings-footnote" });
    note.createEl("em", { text: "Chat settings are saved globally. Top-K is available only for Gemini models." });
  }
  onClose() {
    clearTimeout(this._saveTimer);
    this._closeHelpTooltip();
    void this.plugin.saveData(this.plugin.settings);
    this.plugin.refreshSidebar();
    this.contentEl.empty();
  }
};
module.exports = { ChatSettingsModal };
