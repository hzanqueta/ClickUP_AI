// src/sidebar.js
'use strict';

var obsidian = require("obsidian");
var { VIEW_TYPE, CHAT_MODELS, NORMALIZE_MODELS, getAvailableModels } = require('./constants');
var { apiErrorMessage } = require('./api-clickup');
var { getAIClient, TEXT_FREE_TIER_CHAIN, runFreeTierFallback } = require('./api-ai');
var { parseTasksSection } = require('./helpers');
var { ChatSettingsModal } = require('./settings-modals');
var { ChatStore, ContextMenuPopover, AttachMenuPopover, VaultNotePickerModal, VaultFolderPickerModal, WebContextModal, fetchWebContext, buildContextText, readExternalFile, formatBytes } = require('./chat-context');
var { watchKeyboard, computeBaselineHeight } = require('./keyboard-avoidance');
// In-flow composer: .cu-chat-shell stays in normal document flow.
// Keyboard avoidance uses the _keyboardSpacerEl approach (see _setupMobileKeyboardObserver).
const CU_CHAT_USE_FIXED_OVERLAY = false;
// Obsidian's desktop status bar (backlink count, word count, etc.) is a
// fixed-height bar docked to the bottom of the whole app window, outside
// the workspace/leaf area entirely — so it isn't reflected in this view's
// own height at all. It's static (doesn't animate or change height at
// runtime the way an on-screen keyboard does), so unlike the mobile
// keyboard-spacer system this just needs a one-time measurement. Used only
// as a fallback if .status-bar isn't found or reports a bogus height.
const DESKTOP_STATUS_BAR_FALLBACK_HEIGHT = 24;
var ClickUpSidebarView = class extends obsidian.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this._uiStateByPath = {};
    this._renderVersion = 0;
    this._activeChatPath = null;
    this._activeContextSignature = "";
    this._activeTab = "tasks";
    this._sendBtn = null;
    this._sendLabelEl = null;
    this._taskCountEl = null;
    this._taskStatusEl = null;
    this._createButtons = [];
    this._includeNoteContextByPath = {};
    this._chatStore = new ChatStore(plugin);
    this._chatSession = null;
    this._pendingAttachments = [];
    this._contextPopover = null;
    this._attachPopover = null;
    this._focusAIOnRender = false;
    this._keyboardTeardown = null;
    this._chatOverlayPlaceholder = null;
    this._chatOverlayShell = null;
    this._chatOverlayParent = null;
    this._chatOverlayBaseline = null;
    this._keyboardBaselineHeight = 0;
    this._mountEl = null;
    this._wasContainerVisible = null;
    this._keyboardSpacerEl = null;
    this._aiViewEl = null;
    this._nativeChromeBelowView = 0;
  }
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "ClickUp AI";
  }
  getIcon() {
    return "list-todo";
  }
  _getMountEl() {
    if (this._mountEl && this._mountEl.isConnected) return this._mountEl;
    let mountEl = this.contentEl;
    if (!mountEl || mountEl === this.containerEl) {
      mountEl = Array.from(this.containerEl.children || []).find((el) => el.classList?.contains("view-content"));
    }
    if (!mountEl) {
      mountEl = this.containerEl.createDiv({ cls: "view-content" });
    }
    this._mountEl = mountEl;
    return mountEl;
  }
  async onOpen() {
    await this.render();
    this._setupMobileKeyboardObserver();
    this.registerEvent(this.plugin.app.workspace.on("layout-change", () => {
      window.requestAnimationFrame(() => this._setupMobileKeyboardObserver());
    }));
  }
  async onClose() {
    this._captureTransientState();
    this._contextPopover?.close();
    this._attachPopover?.close();
    this._teardownMobileKeyboardObserver();
    const mountEl = this._mountEl || this.contentEl;
    if (mountEl) {
      mountEl.empty();
      mountEl.removeClass("cu-sidebar");
    }
    this._mountEl = null;
    this._wasContainerVisible = null;
    this._aiViewEl = null;
    this._nativeChromeBelowView = 0;
  }
  // Obsidian calls this whenever this view's container is resized by its
  // WorkspaceLeaf, including the size jumping to/from 0 when the pane
  // collapses or is hidden (e.g. the mobile drawer closing).
  onResize() {
    if (CU_CHAT_USE_FIXED_OVERLAY) {
      // The chat overlay is a fixed-position element appended directly to
      // document.body, so it doesn't passively follow the pane's own
      // visibility/layout changes the way normal in-flow content does —
      // it has to be explicitly folded back in when hidden and recaptured
      // against the real layout once visible again, otherwise it's left
      // stuck ("ghost") at stale geometry.
      if (!obsidian.Platform?.isMobile) return;
      const containerVisible = this._isContainerVisible();
      const wasVisible = this._wasContainerVisible;
      this._wasContainerVisible = containerVisible;
      if (wasVisible === null || containerVisible === wasVisible) return;
      if (!containerVisible) {
        this._restoreChatOverlay();
        return;
      }
      if (this._activeTab !== "ai") return;
      const mountEl = this._mountEl || this._getMountEl();
      if (!mountEl) return;
      const doc = this.containerEl.doc || document;
      const win = doc.defaultView || window;
      this._restoreChatOverlay();
      this._captureChatBaseline(doc, win, mountEl);
      this._activateChatOverlay(doc, win, mountEl);
      return;
    }
    // In-flow approach: nothing needs to be re-parented. But on some mobile
    // WebViews, resizing the pane while it's narrow (e.g. dragging it
    // narrower) shortly before hiding it entirely can leave a stale
    // layout/paint pass from the narrow size showing for a frame once the
    // pane is hidden — a "ghost" of the wrong width. Forcing a synchronous
    // reflow right when each resize happens (rather than only reacting to
    // keyboard/focus events) flushes that out before a later resize/hide
    // could reuse it, and keeps _nativeChromeBelowView fresh across plain
    // pane resizes too (tab switches, sidebar resizes, orientation, etc.).
    if (!obsidian.Platform?.isMobile || this._activeTab !== "ai") return;
    const doc = this.containerEl.doc || document;
    const win = doc.defaultView || window;
    const chatShellEl = this._aiViewEl?.querySelector?.(".cu-chat-shell") || null;
    void this.containerEl.getBoundingClientRect();
    if (chatShellEl) void chatShellEl.getBoundingClientRect();
    if (this._keyboardSpacerEl?.isConnected) void this._keyboardSpacerEl.getBoundingClientRect();
    this._measureNativeChromeBelowView(doc, win);
  }
  _isContainerVisible() {
    const rect = this.containerEl.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }
  // Desktop-only: Obsidian's status bar (.status-bar, a direct child of
  // <body>, outside the workspace) can otherwise overlap the bottom of the
  // chat view. Mobile has no status bar and already gets correct clearance
  // from the keyboard-spacer system (_measureNativeChromeBelowView), so
  // this is intentionally a separate, simpler mechanism — no observers, no
  // dynamic re-measurement, just a one-time inset applied per render.
  _applyDesktopStatusBarClearance(aiView) {
    if (obsidian.Platform?.isMobile) return;
    const doc = aiView.ownerDocument || document;
    const statusBar = doc.querySelector(".status-bar");
    const measured = statusBar?.getBoundingClientRect().height;
    const clearance = measured > 0 ? measured : DESKTOP_STATUS_BAR_FALLBACK_HEIGHT;
    aiView.style.paddingBottom = `${clearance}px`;
  }
  _captureChatBaseline(doc, win, mountEl) {
    if (!CU_CHAT_USE_FIXED_OVERLAY) return;
    const chatShell = mountEl?.querySelector?.(".cu-chat-shell");
    if (!chatShell || this._chatOverlayShell) return;
    const rect = chatShell.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this._chatOverlayBaseline = {
      width: rect.width,
      height: rect.height,
      left: rect.left,
      top: rect.top
    };
    this._keyboardBaselineHeight = computeBaselineHeight(doc, win);
  }
  _activateChatOverlay(doc, win, mountEl) {
    if (!CU_CHAT_USE_FIXED_OVERLAY) return;
    if (this._chatOverlayShell?.isConnected) return;
    const chatShell = mountEl?.querySelector?.(".cu-chat-shell");
    if (!chatShell) return;
    if (!this._chatOverlayBaseline) this._captureChatBaseline(doc, win, mountEl);
    const baseline = this._chatOverlayBaseline;
    if (!baseline) return;
    const placeholder = doc.createElement("div");
    placeholder.className = "cu-chat-overlay-placeholder";
    placeholder.style.height = `${baseline.height}px`;
    placeholder.style.minHeight = `${baseline.height}px`;
    placeholder.style.flex = `0 0 ${baseline.height}px`;
    placeholder.style.visibility = "hidden";
    placeholder.style.pointerEvents = "none";
    const parent = chatShell.parentNode;
    if (!parent) return;
    parent.insertBefore(placeholder, chatShell);
    this._chatOverlayPlaceholder = placeholder;
    this._chatOverlayShell = chatShell;
    this._chatOverlayParent = parent;
    const computed = getComputedStyle(mountEl);
    [
      "--cu-radius-lg",
      "--cu-radius-md",
      "--cu-surface",
      "--cu-surface-raised",
      "--cu-border",
      "--cu-soft-accent"
    ].forEach((name) => {
      const value = computed.getPropertyValue(name);
      if (value) chatShell.style.setProperty(name, value.trim());
    });
    chatShell.classList.add("cu-chat-overlay-active");
    Object.assign(chatShell.style, {
      position: "fixed",
      left: `${baseline.left}px`,
      top: `${baseline.top}px`,
      width: `${baseline.width}px`,
      minWidth: `${baseline.width}px`,
      maxWidth: `${baseline.width}px`,
      height: `${baseline.height}px`,
      minHeight: `${baseline.height}px`,
      maxHeight: `${baseline.height}px`,
      margin: "0",
      transform: "none",
      zIndex: "100000",
      boxSizing: "border-box"
    });
    doc.body.appendChild(chatShell);
    this._syncChatOverlayPosition(doc, win, 0);
  }
  _syncChatOverlayPosition(doc, win, keyboardHeight = 0) {
    const shell = this._chatOverlayShell;
    const placeholder = this._chatOverlayPlaceholder;
    const baseline = this._chatOverlayBaseline;
    if (!shell || !placeholder || !baseline) return;
    const slotRect = placeholder.getBoundingClientRect();
    const width = slotRect.width || baseline.width;
    const left = slotRect.width ? slotRect.left : baseline.left;
    let top = slotRect.top || baseline.top;
    if (keyboardHeight > 0) {
      const vv = win.visualViewport;
      const baselineHeight = this._keyboardBaselineHeight || Math.max(
        doc.documentElement.clientHeight || 0,
        win.innerHeight || 0
      );
      const topFromKeyboardVariable = baselineHeight - keyboardHeight;
      const visualBottom = vv ? vv.offsetTop + vv.height : topFromKeyboardVariable;
      const visualViewportActuallyShrank = !!vv && vv.height < baselineHeight - 24;
      const keyboardTop = visualViewportActuallyShrank
        ? Math.max(topFromKeyboardVariable, visualBottom)
        : topFromKeyboardVariable;
      top = Math.max(0, keyboardTop - baseline.height);
    }
    Object.assign(shell.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      minWidth: `${width}px`,
      maxWidth: `${width}px`
    });
  }
  _restoreChatOverlay() {
    const shell = this._chatOverlayShell;
    const placeholder = this._chatOverlayPlaceholder;
    const parent = this._chatOverlayParent;
    if (shell) {
      if (placeholder?.isConnected && parent?.isConnected) parent.insertBefore(shell, placeholder);
      shell.classList.remove("cu-chat-overlay-active");
      [
        "position", "left", "top", "width", "min-width", "max-width",
        "height", "min-height", "max-height", "margin", "transform",
        "z-index", "box-sizing", "--cu-radius-lg", "--cu-radius-md",
        "--cu-surface", "--cu-surface-raised", "--cu-border", "--cu-soft-accent"
      ].forEach((name) => shell.style.removeProperty(name));
    }
    placeholder?.remove();
    this._chatOverlayPlaceholder = null;
    this._chatOverlayShell = null;
    this._chatOverlayParent = null;
    this._chatOverlayBaseline = null;
    this._keyboardBaselineHeight = 0;
  }
  // `--keyboard-height` (read by estimateKeyboardHeight/watchKeyboard) is a
  // global estimate of the on-screen keyboard's height, and it's the one
  // signal we know actually works here (it's what the old fixed-overlay
  // code used, just with too generous a margin). Obsidian's own native
  // chrome below the pane (status bar, tab strip, etc. — none of which we
  // control or can see in this DOM) already eats into that space before
  // the keyboard even shows up, so the spacer only needs `keyboardHeight`
  // minus however much of that native chrome already sits below our view.
  //
  // Earlier this measured .cu-ai-view's bottom edge live and subtracted it
  // from the visualViewport's *current* visible bottom — but that involved
  // two values from different coordinate spaces (layout-viewport rect vs.
  // visual-viewport geometry) sampled at different points in the keyboard
  // animation, and in practice it undershot (composer ended up under the
  // keyboard) instead of overshooting. So: don't replace the proven
  // keyboardHeight signal — just correct it. The correction itself
  // (nativeChromeBelowView) never touches the spacer or the keyboard at
  // all, so unlike the old baseline capture, it can be safely re-measured
  // at any time, keyboard open or closed, without ever "baking in" a
  // stale keyboard gap.
  _measureNativeChromeBelowView(doc, win) {
    const aiViewEl = this._aiViewEl;
    if (!aiViewEl?.isConnected) return;
    const rect = aiViewEl.getBoundingClientRect();
    if (!rect.height) return;
    const fullHeight = computeBaselineHeight(doc, win);
    this._nativeChromeBelowView = Math.max(0, fullHeight - rect.bottom);
  }
  _spacerHeightForKeyboard(keyboardHeight) {
    return Math.max(0, keyboardHeight - this._nativeChromeBelowView);
  }
  _setupMobileKeyboardObserver() {
    if (!obsidian.Platform?.isMobile) return;
    this._teardownMobileKeyboardObserver();
    const doc = this.containerEl.doc || document;
    const win = doc.defaultView || window;
    this._keyboardTeardown = watchKeyboard(doc, win, (keyboardHeight) => {
      const mountEl = this._mountEl || this._getMountEl();
      if (!mountEl) return;
      const activeEl = doc.activeElement;
      const chatFocused = !!this._chatTextarea && (
        activeEl === this._chatTextarea ||
        mountEl.contains(activeEl) ||
        this._chatOverlayShell?.contains(activeEl)
      );
      const keyboardOpen = this._activeTab === "ai" && chatFocused && keyboardHeight > 0;
      // CSS reacts to this class either way (e.g. trimming padding), so it
      // stays unconditional regardless of which composer strategy is active.
      mountEl.classList.toggle("cu-keyboard-open", keyboardOpen);
      if (!CU_CHAT_USE_FIXED_OVERLAY) {
        // In-flow approach: the WebView's visualViewport doesn't passively
        // shrink the layout the way plain mobile Safari would, so instead
        // of repositioning anything we grow an invisible spacer at the
        // bottom of .cu-ai-view to match the keyboard height. Being a
        // non-shrinking flex child, it eats into .cu-ai-scroll's flexible
        // space, which pushes .cu-chat-shell (and the input inside it) up
        // above the keyboard using plain document flow.
        const spacer = this._keyboardSpacerEl;
        if (spacer) {
          if (keyboardOpen) {
            spacer.style.height = `${this._spacerHeightForKeyboard(keyboardHeight)}px`;
          } else {
            spacer.style.height = "0px";
            // Keyboard-independent measurement (see _measureNativeChromeBelowView)
            // — safe to refresh here regardless of the spacer's height.
            this._measureNativeChromeBelowView(doc, win);
          }
        }
        if (keyboardOpen) this._chatTextarea?.scrollIntoView?.({ block: "nearest" });
        return;
      }
      if (!this._chatOverlayShell && this._activeTab === "ai") {
        this._captureChatBaseline(doc, win, mountEl);
        this._activateChatOverlay(doc, win, mountEl);
      }
      if (!this._chatOverlayShell) return;
      if (keyboardOpen) {
        this._syncChatOverlayPosition(doc, win, keyboardHeight);
      } else {
        this._keyboardBaselineHeight = computeBaselineHeight(doc, win);
        this._syncChatOverlayPosition(doc, win, 0);
      }
    });
  }
  _teardownMobileKeyboardObserver() {
    this._keyboardTeardown?.();
    this._keyboardTeardown = null;
    const mountEl = this._mountEl;
    mountEl?.classList.remove("cu-keyboard-open");
    if (this._keyboardSpacerEl) this._keyboardSpacerEl.style.height = "0px";
    this._restoreChatOverlay();
  }
  _captureTransientState() {
    const path = this._activeChatPath;
    if (!path) return;
    const state = this._uiStateByPath[path] || {};
    if (this._chatTextarea) state.draft = this._chatTextarea.value;
    if (this._chatHistoryEl) state.chatScrollTop = this._chatHistoryEl.scrollTop;
    state.sidebarScrollTop = this._aiScrollEl ? this._aiScrollEl.scrollTop : (this._mountEl?.scrollTop || 0);
    this._uiStateByPath[path] = state;
  }
  _setIcon(el, icon, fallback = "") {
    // Render the compact toolbar icons ourselves. Some Obsidian/theme
    // combinations were creating an empty SVG container for these buttons,
    // so the text fallback never became visible.
    const inlineIcons = {
      "refresh-cw": [
        '<path d="M20 11a8.1 8.1 0 0 0-15.5-2"/>',
        '<path d="M4 4v5h5"/>',
        '<path d="M4 13a8.1 8.1 0 0 0 15.5 2"/>',
        '<path d="M20 20v-5h-5"/>'
      ].join(""),
      "settings": [
        '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.09a2 2 0 0 1 1 1.74v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>',
        '<circle cx="12" cy="12" r="3"/>'
      ].join(""),
      "message-circle-plus": [
        '<path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h6"/>',
        '<path d="M19 3v6"/>',
        '<path d="M16 6h6"/>'
      ].join(""),
      "history": '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/><path d="M12 7v5l3 2"/>',
      "paperclip": '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
      "at-sign": '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
      "x": '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
      "file": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
      "folder": '<path d="M3 5a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
      "globe": '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20"/><path d="M12 2a15 15 0 0 0 0 20"/>',
      "copy": '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
      "trash-2": '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
      "corner-down-right": '<polyline points="15 10 20 15 15 20"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/>',
      "save": '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>'
    };
    const markup = inlineIcons[icon];
    if (markup) {
      while (el.firstChild) el.removeChild(el.firstChild);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("aria-hidden", "true");
      svg.classList.add("cu-inline-icon");
      svg.innerHTML = markup;
      el.appendChild(svg);
      return;
    }
    try {
      if (obsidian.setIcon) obsidian.setIcon(el, icon);
    } catch (e) {
    }
    if (!el.querySelector("svg") && fallback) el.textContent = fallback;
  }
  _iconButton(parent, icon, title, fallback = "•") {
    const button = parent.createEl("button", { cls: "cu-icon-btn cu-btn-icon-ghost" });
    button.setAttribute("aria-label", title);
    if (obsidian.setTooltip) obsidian.setTooltip(button, title);
    this._setIcon(button, icon, fallback);
    return button;
  }
  _setButtonDisabled(button, disabled, title = "") {
    if (!button) return;
    button.disabled = disabled;
    button.classList.toggle("cu-disabled", disabled);
    button.title = title;
  }
  _updateTaskControls(tasks, context) {
    const count = tasks.length;
    const hasTasks = count > 0;
    // Same definition as _renderTasks — keep in sync so a later refresh
    // (refreshNoteState) can't re-disable Quick Create out from under a
    // destination that's still showing as configured.
    const hasList = !!(context.listId || context.listName);
    if (this._taskCountEl) {
      this._taskCountEl.textContent = hasTasks ? String(count) : "0";
      this._taskCountEl.classList.toggle("cu-task-count-ready", hasTasks);
    }
    if (this._taskStatusEl) {
      this._taskStatusEl.textContent = hasTasks ? `${count} unchecked task${count === 1 ? "" : "s"} ready` : "No tasks detected under ## Tasks";
      this._taskStatusEl.classList.toggle("cu-note-status-ready", hasTasks);
    }
    if (this._sendBtn) {
      if (this._sendLabelEl) this._sendLabelEl.textContent = hasTasks ? `Send ${count} task${count === 1 ? "" : "s"}` : "Send tasks";
      this._setButtonDisabled(
        this._sendBtn,
        !hasTasks,
        hasTasks ? `Send ${count} task(s) to ClickUp` : "No unchecked tasks found under ## Tasks"
      );
    }
    this._createButtons.forEach((button) => this._setButtonDisabled(
      button,
      !hasList,
      hasList ? "" : "Set or link a ClickUp list first"
    ));
  }
  async refreshNoteState() {
    const { plugin } = this;
    const activeFile = plugin.app.workspace.getActiveFile();
    let tasks = [];
    if (activeFile && activeFile.extension === "md") {
      try {
        tasks = parseTasksSection(await plugin.app.vault.read(activeFile));
      } catch (e) {
      }
    }
    const context = plugin.resolveActiveContext(activeFile);
    const signature = plugin.contextSignature(context);
    if (signature !== this._activeContextSignature) {
      await this.render();
      return;
    }
    this._updateTaskControls(tasks, context);
  }
  _renderHeader(containerEl, hasAI) {
    const { plugin } = this;
    const header = containerEl.createEl("div", { cls: "cu-sidebar-header" });
    const titleWrap = header.createEl("div", { cls: "cu-sidebar-title-wrap" });
    const logo = titleWrap.createEl("div", { cls: "cu-sidebar-logo" });
    this._setIcon(logo, "check-square", "✓");
    const titleText = titleWrap.createEl("div", { cls: "cu-sidebar-title-text" });
    titleText.createEl("div", { text: "ClickUp AI", cls: "cu-sidebar-title" });
    titleText.createEl("div", { text: "Obsidian task bridge", cls: "cu-sidebar-subtitle" });
    const headerIcons = header.createEl("div", { cls: "cu-header-icons" });
    const settingsBtn = this._iconButton(headerIcons, "settings", "Plugin settings", "⚙");
    settingsBtn.addEventListener("click", () => {
      plugin.app.setting.open();
      plugin.app.setting.openTabById(plugin.manifest.id);
    });
    const refreshBtn = this._iconButton(headerIcons, "refresh-cw", "Refresh", "↻");
    refreshBtn.addEventListener("click", () => this.render());
    const tabs = containerEl.createEl("div", { cls: `cu-view-tabs${hasAI ? "" : " cu-view-tabs-single"}`, attr: { role: "tablist" } });
    const addTab = (id, label, icon) => {
      const tab = tabs.createEl("button", {
        cls: `cu-view-tab${this._activeTab === id ? " cu-view-tab-active" : ""}`,
        attr: { role: "tab", "aria-selected": this._activeTab === id ? "true" : "false" }
      });
      const tabIcon = tab.createEl("span", { cls: "cu-view-tab-icon" });
      this._setIcon(tabIcon, icon, id === "tasks" ? "☑" : "✦");
      tab.createEl("span", { text: label });
      tab.addEventListener("click", () => {
        if (this._activeTab === id) return;
        this._activeTab = id;
        this.render();
      });
    };
    addTab("tasks", "Tasks", "list-checks");
    if (hasAI) addTab("ai", "AI", "sparkles");
  }
  _renderDestinationCard(parent, context, hasList = !!(context.listId || context.listName)) {
    const { plugin } = this;
    const hasCtx = !!context.spaceId || !!context.listId || hasList;
    const card = parent.createEl("section", { cls: "cu-card cu-destination-card" });
    const cardHead = card.createEl("div", { cls: "cu-card-header" });
    const heading = cardHead.createEl("div");
    heading.createEl("div", { text: "DESTINATION", cls: "cu-card-eyebrow" });
    heading.createEl("div", { text: "Where tasks will be created", cls: "cu-card-description" });
    const changeBtn = cardHead.createEl("button", {
      text: hasCtx ? "Change" : "Choose",
      cls: hasCtx ? "cu-btn-text-secondary" : "cu-btn-text-primary"
    });
    changeBtn.addEventListener("click", (e) => plugin.cmdSetContext(e.currentTarget));
    if (hasCtx) {
      const sourceLabel = context.source === "note" ? "Linked to this note" : "Global default";
      const sourceBadge = card.createEl("div", { cls: `cu-context-source cu-context-source-${context.source || "default"}` });
      const sourceIcon = sourceBadge.createEl("span", { cls: "cu-context-source-icon" });
      this._setIcon(sourceIcon, context.source === "note" ? "link" : "globe-2", context.source === "note" ? "↗" : "◎");
      sourceBadge.createEl("span", { text: sourceLabel });
      const pathParts = [context.workspaceName, context.spaceName, context.folderName].filter(Boolean);
      if (pathParts.length) card.createEl("div", { text: pathParts.join("  ›  "), cls: "cu-destination-path" });
      const listRow = card.createEl("div", { cls: "cu-destination-list-row" });
      const listIcon = listRow.createEl("div", { cls: "cu-destination-list-icon" });
      this._setIcon(listIcon, "list", "≡");
      const listText = listRow.createEl("div", { cls: "cu-destination-list-text" });
      listText.createEl("div", {
        text: hasList ? context.listName || `List ${context.listId}` : "No list selected",
        cls: "cu-destination-list-name"
      });
      listText.createEl("div", {
        text: hasList ? "Ready for task creation" : "A list will be requested when sending",
        cls: "cu-destination-list-status"
      });
    } else {
      const empty = card.createEl("div", { cls: "cu-card-empty" });
      const icon = empty.createEl("div", { cls: "cu-card-empty-icon" });
      this._setIcon(icon, "map-pin", "•");
      const text = empty.createEl("div", { cls: "cu-card-empty-copy" });
      text.createEl("div", { text: "No ClickUp destination", cls: "cu-card-empty-title" });
      text.createEl("div", { text: "Choose a workspace, space and list to enable task creation.", cls: "cu-card-empty-text" });
    }
  }
  _renderNoteCard(parent, activeFile, tasks, context, hasAI) {
    const { plugin } = this;
    const hasFile = !!activeFile;
    const hasMarkdown = activeFile?.extension === "md";
    const card = parent.createEl("section", { cls: "cu-card cu-note-card" });
    const header = card.createEl("div", { cls: "cu-note-card-header" });
    const noteIcon = header.createEl("div", { cls: "cu-note-file-icon" });
    this._setIcon(noteIcon, hasMarkdown ? "file-text" : "file", "▤");
    const noteTitle = header.createEl("div", { cls: "cu-note-title-wrap" });
    noteTitle.createEl("div", { text: "CURRENT NOTE", cls: "cu-card-eyebrow" });
    noteTitle.createEl("div", {
      text: hasFile ? activeFile.basename : "No file selected",
      cls: "cu-note-title"
    });
    const count = header.createEl("div", { text: String(tasks.length), cls: `cu-task-count${tasks.length ? " cu-task-count-ready" : ""}` });
    this._taskCountEl = count;
    const status = card.createEl("div", {
      text: tasks.length ? `${tasks.length} unchecked task${tasks.length === 1 ? "" : "s"} ready` : "No tasks detected under ## Tasks",
      cls: `cu-note-status${tasks.length ? " cu-note-status-ready" : ""}`
    });
    this._taskStatusEl = status;
    const actions = card.createEl("div", { cls: "cu-note-actions" });
    const extractBtn = actions.createEl("button", { cls: "cu-btn-text-primary" });
    const extractIcon = extractBtn.createEl("span", { cls: "cu-button-icon" });
    this._setIcon(extractIcon, "sparkles", "✦");
    extractBtn.createEl("span", { text: "Extract tasks with AI", cls: "cu-button-label" });
    extractBtn.addEventListener("click", () => plugin.cmdNormalize());
    const canExtract = hasFile && hasAI;
    this._setButtonDisabled(
      extractBtn,
      !canExtract,
      !hasFile ? "Select a file first" : !hasAI ? "Add a Gemini or Anthropic API key in Settings" : ""
    );
    // Lets the user switch the normalize model without leaving the sidebar —
    // same session-only-override pattern as the chat model selector in the
    // AI tab footer (plugin._sessionNormalizeModel, not persisted to settings).
    const availNormalizeModels = getAvailableModels(NORMALIZE_MODELS, plugin.settings);
    if (availNormalizeModels.length) {
      if (!plugin._sessionNormalizeModel || !availNormalizeModels.find((m) => m.id === plugin._sessionNormalizeModel)) {
        plugin._sessionNormalizeModel = availNormalizeModels.find((m) => m.id === plugin.settings.defaultNormalizeModel)?.id || availNormalizeModels[0]?.id;
      }
      // Same markup as the chat model selector (AI tab footer) — wrap >
      // select.cu-chat-model-select + chevron, no extra label/row wrapper —
      // so the two controls render visually identical.
      const normalizeModelWrap = actions.createEl("div", { cls: "cu-chat-model-wrap cu-normalize-model-wrap" });
      const normalizeModelSel = normalizeModelWrap.createEl("select", { cls: "cu-chat-model-select" });
      availNormalizeModels.forEach((m) => {
        const badgeText = m.label + (m.fast ? " ⚡" : "") + (m.vision ? " 👁" : "") + (!m.free ? " $" : "");
        const opt = normalizeModelSel.createEl("option", { text: badgeText, value: m.id });
        if (m.id === plugin._sessionNormalizeModel) opt.selected = true;
      });
      // Pre-warms the native <select> widget right after insertion — a
      // freshly-created select in Electron/Chromium can fail to open its
      // native popup on the very first real click (mousedown/focus still
      // fire normally, confirmed via logging; only the native popup itself
      // silently fails to show). A synchronous focus+blur with no user
      // gesture forces Chromium to finish initializing it ahead of time, so
      // the user's actual first click opens the list reliably.
      normalizeModelSel.focus();
      normalizeModelSel.blur();
      normalizeModelSel.addEventListener("change", () => {
        plugin._sessionNormalizeModel = normalizeModelSel.value;
      });
      const normalizeModelChevron = normalizeModelWrap.createEl("span", { cls: "cu-chat-model-chevron" });
      this._setIcon(normalizeModelChevron, "chevron-down", "⌄");
    }
    const sendBtn = actions.createEl("button", { cls: "cu-btn-text-secondary" });
    const sendIcon = sendBtn.createEl("span", { cls: "cu-button-icon" });
    this._setIcon(sendIcon, "send", "↑");
    const sendLabel = sendBtn.createEl("span", { text: "Send tasks", cls: "cu-button-label" });
    sendBtn.addEventListener("click", () => plugin.cmdSendTasks(sendBtn));
    this._sendBtn = sendBtn;
    this._sendLabelEl = sendLabel;
    if (plugin._lastNormalizeInfo) {
      const last = card.createEl("div", { cls: "cu-last-operation" });
      const icon = last.createEl("span");
      this._setIcon(icon, "check-circle-2", "✓");
      last.createEl("span", { text: `Last extraction used ${plugin._lastNormalizeInfo}` });
    }
    this._updateTaskControls(tasks, context);
  }
  _renderQuickCreate(parent, hasList) {
    const { plugin } = this;
    const card = parent.createEl("section", { cls: "cu-card cu-quick-card" });
    const heading = card.createEl("div", { cls: "cu-card-header cu-card-header-compact" });
    const left = heading.createEl("div");
    left.createEl("div", { text: "QUICK CREATE", cls: "cu-card-eyebrow" });
    const grid = card.createEl("div", { cls: "cu-quick-grid" });
    const addAction = (label, icon, handler) => {
      const button = grid.createEl("button", { cls: "cu-btn-text-secondary" });
      const iconWrap = button.createEl("span", { cls: "cu-button-icon" });
      const fallbackIcons = { plus: "+", "corner-down-right": "↳", "text-select": "T" };
      this._setIcon(iconWrap, icon, fallbackIcons[icon] || "•");
      button.createEl("span", { text: label, cls: "cu-button-label" });
      button.addEventListener("click", (event) => handler(event.currentTarget));
      this._createButtons.push(button);
      this._setButtonDisabled(button, !hasList, !hasList ? "Set or link a ClickUp list first" : "");
    };
    addAction("New task", "plus", (triggerEl) => plugin.cmdNewTask("", triggerEl));
    addAction("New Subtask", "corner-down-right", (triggerEl) => plugin.cmdNewSubtask(triggerEl));
    const selBtn = grid.createEl("button", { cls: "cu-btn-text-secondary" });
    const selIconWrap = selBtn.createEl("span", { cls: "cu-button-icon" });
    this._setIcon(selIconWrap, "text-select", "T");
    selBtn.createEl("span", { text: "Task from Selection", cls: "cu-button-label" });
    selBtn.addEventListener("click", (e) => plugin.cmdTaskFromSelection(e.currentTarget));
    this._createButtons.push(selBtn);
    this._setButtonDisabled(selBtn, !hasList, !hasList ? "Set or link a ClickUp list first" : "");
  }
  _renderTasks(parent, activeFile, tasks, context, hasAI) {
    const content = parent.createEl("div", { cls: "cu-task-view" });
    // Single source of truth for "is a destination list configured",
    // shared by the Destination card and the Quick Create gate so they
    // can never disagree. Falls back to listName so a list that's
    // displayed as configured (e.g. listId present only on the persisted
    // default, not yet round-tripped into context) still counts — the
    // actual send/create commands still re-validate the real listId
    // before calling the API, so this can't bypass real validation.
    const hasList = !!(context.listId || context.listName);
    this._renderDestinationCard(content, context, hasList);
    this._renderNoteCard(content, activeFile, tasks, context, hasAI);
    this._renderQuickCreate(content, hasList);
    const footer = content.createEl("div", { cls: "cu-view-footer" });
    const icon = footer.createEl("span");
    this._setIcon(icon, "info", "i");
    footer.createEl("span", { text: "Only unchecked tasks under ## Tasks are sent." });
  }
  _renderAI(parent, activeFile) {
    const { plugin } = this;
    const aiView = parent.createEl("div", { cls: "cu-ai-view" });
    this._applyDesktopStatusBarClearance(aiView);
    const availChatModels = getAvailableModels(CHAT_MODELS, plugin.settings);
    if (!plugin._sessionChatModel || !availChatModels.find((m) => m.id === plugin._sessionChatModel)) {
      plugin._sessionChatModel = availChatModels.find((m) => m.id === plugin.settings.defaultChatModel)?.id || availChatModels[0]?.id;
    }
    if (!this._chatSession) this._chatSession = this._chatStore.createSession(activeFile, plugin._sessionChatModel);
    const session = this._chatSession;
    session.contexts = session.contexts || [];
    session.messages = session.messages || [];
    const chatKey = session.id;
    const savedUiState = this._uiStateByPath[chatKey] || {};
    const scroll = aiView.createEl("div", { cls: "cu-ai-scroll" });
    this._aiScrollEl = scroll;
    const relevantSection = scroll.createEl("section", { cls: "cu-card cu-relevant-card" });
    const relevantHeader = relevantSection.createEl("div", { cls: "cu-ai-section-header" });
    const relevantTitle = relevantHeader.createEl("div", { cls: "cu-ai-section-title-wrap" });
    relevantTitle.createEl("span", { text: "CURRENT NOTE", cls: "cu-card-eyebrow" });
    const refreshRelevant = this._iconButton(relevantHeader, "refresh-cw", "Refresh relevant note", "↻");
    refreshRelevant.classList.add("cu-ai-section-action");
    refreshRelevant.addEventListener("click", () => this.render());
    const relevantBody = relevantSection.createEl("div", { cls: "cu-relevant-notes" });
    const renderRelevantNote = () => {
      relevantBody.empty();
      if (!activeFile || activeFile.extension !== "md") {
        relevantBody.createEl("div", { text: "No active markdown note found", cls: "cu-relevant-empty" });
        return;
      }
      const attached = session.contexts.some((c) => c.type === "note" && c.path === activeFile.path);
      const note = relevantBody.createEl("div", { cls: "cu-relevant-note" });
      const icon = note.createEl("span", { cls: "cu-relevant-note-icon" });
      this._setIcon(icon, "file-text", "▤");
      const text = note.createEl("div", { cls: "cu-relevant-note-text" });
      text.createEl("div", { text: activeFile.basename, cls: "cu-relevant-note-name" });
      text.createEl("div", { text: attached ? "Attached to this conversation" : "Active note", cls: "cu-relevant-note-status" });
      const toggle = note.createEl("button", { cls: `cu-relevant-note-toggle${attached ? " cu-relevant-note-toggle-active" : ""}`, title: attached ? "Remove from context" : "Add to context" });
      if (obsidian.setTooltip) obsidian.setTooltip(toggle, attached ? "Detach from conversation" : "Attach to conversation");
      this._setIcon(toggle, attached ? "check-circle-2" : "plus-circle", attached ? "✓" : "+");
      toggle.addEventListener("click", async () => {
        if (attached) session.contexts = session.contexts.filter((c) => !(c.type === "note" && c.path === activeFile.path));
        else session.contexts.push({ id: `note:${activeFile.path}`, type: "note", path: activeFile.path, label: activeFile.basename });
        await this._chatStore.save(session);
        await this.render();
      });
    };
    renderRelevantNote();
    // Suggested prompts — shown only when chat is empty
    const suggestedPromptsOuter = scroll.createEl("section", { cls: "cu-card cu-suggested-prompts-card" });
    suggestedPromptsOuter.style.display = session.messages.length === 0 ? "block" : "none";
    suggestedPromptsOuter.createEl("div", { text: "SUGGESTED PROMPTS", cls: "cu-card-eyebrow" });
    const suggestedPromptsContainer = suggestedPromptsOuter.createEl("div", { cls: "cu-suggested-prompts" });
    suggestedPromptsContainer.style.display = "flex";
    const suggestedPrompts = [
      { title: "Convert to Tasks", description: "Convert my notes into structured tasks" },
      { title: "Extract Action Items", description: "Summarize and extract action items from this note" },
      { title: "Project Milestones", description: "Break down this project into milestones and subtasks" },
      { title: "Find Gaps", description: "What's unclear or missing in my notes?" }
    ];
    suggestedPrompts.forEach(({ title, description }) => {
      const card = suggestedPromptsContainer.createEl("div", { cls: "cu-suggested-prompt" });
      const cardText = card.createEl("div", { cls: "cu-suggested-prompt-text" });
      cardText.createEl("div", { text: title, cls: "cu-suggested-prompt-title" });
      cardText.createEl("div", { text: description, cls: "cu-suggested-prompt-desc" });
      const cardIcon = card.createEl("div", { cls: "cu-suggested-prompt-icon" });
      cardIcon.textContent = "↵";
      card.addEventListener("click", () => {
        textarea.value = description;
        sendMessage();
      });
    });
    let textarea;
    const conversationSection = scroll.createEl("section", { cls: "cu-ai-section cu-conversation-section" });
    const conversationTitle = conversationSection.createEl("div", { text: "Conversation", cls: "cu-ai-section-title cu-conversation-title", attr: { "aria-hidden": "true" } });
    const chatHistory = conversationSection.createEl("div", { cls: "cu-chat-history" });
    const renderMessageAttachments = (bubble, attachments) => {
      if (!attachments?.length) return;
      const row = bubble.createEl("div", { cls: "cu-message-attachments" });
      attachments.forEach((att) => {
        const chip = row.createEl("div", { cls: "cu-message-attachment", title: `${att.name} · ${formatBytes(att.size)}` });
        const icon = chip.createEl("span"); this._setIcon(icon, att.kind === "image" ? "image" : "file", "▧");
        chip.createEl("span", { text: att.name });
      });
    };
    const renderMessages = () => {
      chatHistory.empty();
      // Hide suggested prompts once chat has messages
      suggestedPromptsOuter.style.display = session.messages.length === 0 ? "block" : "none";
      conversationSection.classList.toggle("cu-conversation-empty", session.messages.length === 0);
      conversationTitle.style.display = session.messages.length ? "block" : "none";
      session.messages.forEach((msg, idx) => {
        const bubble = chatHistory.createEl("div", { cls: `cu-chat-bubble cu-chat-${msg.role}` });
        renderMessageAttachments(bubble, msg.attachments);
        bubble.createEl("div", { text: msg.text, cls: "cu-chat-text" });
        if (msg.role === "model") {
          const ts = new Date(msg.created || Date.now());
          bubble.createEl("div", {
            cls: "cu-chat-timestamp",
            text: ts.toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })
          });
          const actRow = bubble.createEl("div", { cls: "cu-chat-act-row" });
          const insertBtn = actRow.createEl("button", { cls: "cu-chat-act-btn", title: "Append to end of note" });
          this._setIcon(insertBtn, "corner-down-right", "↳");
          insertBtn.addEventListener("click", async () => {
            const file = plugin.app.workspace.getActiveFile();
            if (!file || file.extension !== "md") return void new obsidian.Notice("No active markdown note.");
            try { await plugin.app.vault.modify(file, await plugin.app.vault.read(file) + "\n\n" + msg.text); new obsidian.Notice("✓ Appended to note."); } catch (e) { new obsidian.Notice("Could not write to note."); }
          });
          const copyBtn = actRow.createEl("button", { cls: "cu-chat-act-btn", title: "Copy to clipboard" });
          this._setIcon(copyBtn, "copy", "⧉");
          copyBtn.addEventListener("click", async () => { await navigator.clipboard.writeText(msg.text); new obsidian.Notice("✓ Copied to clipboard."); });
          const applyBtn = actRow.createEl("button", { cls: "cu-chat-act-btn cu-chat-act-primary", title: "Integrate this response into the note via AI" });
          this._setIcon(applyBtn, "refresh-cw", "↻");
          applyBtn.addEventListener("click", async () => {
            const file = plugin.app.workspace.getActiveFile();
            if (!file || file.extension !== "md") return void new obsidian.Notice("No active markdown note.");
            applyBtn.disabled = true; applyBtn.classList.add("cu-chat-act-busy");
            try {
              const applyModel = plugin._sessionNormalizeModel || plugin.settings.defaultNormalizeModel;
              const noteContent = await plugin.app.vault.read(file);
              let rewritten;
              if (applyModel === "auto-free") {
                const outcome = await runFreeTierFallback(TEXT_FREE_TIER_CHAIN, plugin.settings, (stepId) => getAIClient(stepId, plugin.settings).apply(noteContent, msg.text, stepId));
                if (!outcome) return void new obsidian.Notice("Free tier exhausted. Add a Gemini API key in Settings, or try again later.");
                rewritten = outcome.result;
              } else {
                rewritten = await getAIClient(applyModel, plugin.settings).apply(noteContent, msg.text, applyModel);
              }
              if (!rewritten) return void new obsidian.Notice("AI returned empty response.");
              await plugin.app.vault.modify(file, rewritten); new obsidian.Notice("✓ Note updated.");
            } catch (e) { new obsidian.Notice(apiErrorMessage(e, "AI")); }
            finally { applyBtn.classList.remove("cu-chat-act-busy"); applyBtn.disabled = false; }
          });
          const deleteBtn = actRow.createEl("button", { cls: "cu-chat-act-btn", title: "Delete this exchange" });
          this._setIcon(deleteBtn, "trash-2", "🗑");
          deleteBtn.addEventListener("click", async () => {
            const modelIdx = session.messages.indexOf(msg);
            if (modelIdx === -1) return;
            const removeFrom = (modelIdx > 0 && session.messages[modelIdx - 1].role === "user") ? modelIdx - 1 : modelIdx;
            session.messages.splice(removeFrom, modelIdx - removeFrom + 1);
            await this._chatStore.save(session);
            await this.render();
          });
        }
      });
      if (session.messages.length) requestAnimationFrame(() => { scroll.scrollTop = scroll.scrollHeight; });
    };
    renderMessages();
    const chatShell = aiView.createEl("div", { cls: "cu-chat-shell" });
    const toolbar = chatShell.createEl("div", { cls: "cu-ai-toolbar cu-ai-toolbar-inline" });
    const mode = toolbar.createEl("div", { cls: "cu-ai-mode" });
    mode.createEl("span", { text: "chat", cls: "cu-ai-mode-title" });
    mode.createEl("span", { text: session.title === "New chat" ? "new conversation" : session.title, cls: "cu-ai-mode-badge" });
    const aiHeaderIcons = toolbar.createEl("div", { cls: "cu-ai-header-icons" });
    const newChatBtn = this._iconButton(aiHeaderIcons, "message-circle-plus", "New chat", "+");
    const saveBtn = this._iconButton(aiHeaderIcons, "save", "Save conversation", "💾");
    saveBtn.disabled = plugin.settings.chatAutosave !== false;
    const aiSettingsBtn = this._iconButton(aiHeaderIcons, "settings", "Chat settings", "⚙");
    aiSettingsBtn.addEventListener("click", () => new ChatSettingsModal(plugin.app, plugin).openNear(aiSettingsBtn));
    newChatBtn.addEventListener("click", async () => {
      try { await this._chatStore.save(session); } catch (e) {}
      this._chatSession = this._chatStore.createSession(plugin.app.workspace.getActiveFile(), plugin._sessionChatModel);
      this._pendingAttachments = [];
      this._focusAIOnRender = true;
      await this.render();
    });
    saveBtn.addEventListener("click", async () => {
      saveBtn.blur();
      await this._chatStore.save(session, true);
      new obsidian.Notice("✓ Conversation saved.");
      await this.render();
    });
    const composer = chatShell.createEl("div", { cls: "cu-chat-dock" });
    const contextArea = composer.createEl("div", { cls: "cu-chat-context-area" });
    const contextRow = contextArea.createEl("div", { cls: "cu-chat-context-row" });
    const addContextBtn = this._iconButton(contextRow, "at-sign", "Add Obsidian or web context", "@");
    const removeContext = async (id) => { session.contexts = session.contexts.filter((c) => c.id !== id); await this._chatStore.save(session); await this.render(); };
    session.contexts.forEach((ctx) => {
      const chip = contextRow.createEl("div", { cls: `cu-context-token cu-context-token-${ctx.type}`, title: ctx.path || ctx.url || ctx.label });
      const icon = chip.createEl("span", { cls: "cu-context-token-icon" }); this._setIcon(icon, ctx.type === "folder" ? "folder" : ctx.type === "web" ? "globe" : "file-text", ctx.type === "folder" ? "▱" : ctx.type === "web" ? "◎" : "▤");
      chip.createEl("span", { text: ctx.label || ctx.path || ctx.url, cls: "cu-context-token-label" });
      const remove = chip.createEl("button", { title: "Remove context", cls: "cu-context-token-remove" }); this._setIcon(remove, "x", "×");
      remove.addEventListener("click", () => removeContext(ctx.id));
    });
    addContextBtn.addEventListener("click", () => {
      this._contextPopover?.close();
      this._contextPopover = new ContextMenuPopover(addContextBtn, (type) => {
        if (type === "note") {
          const selected = session.contexts.filter((c) => c.type === "note").map((c) => c.path);
          new VaultNotePickerModal(plugin.app, selected, async (paths) => {
            const nonNotes = session.contexts.filter((c) => c.type !== "note");
            session.contexts = nonNotes.concat(paths.map((path) => { const f=plugin.app.vault.getAbstractFileByPath(path); return { id:`note:${path}`,type:"note",path,label:f?.basename||path }; }));
            await this._chatStore.save(session); await this.render();
          }).openNear(addContextBtn);
        } else if (type === "folder") {
          new VaultFolderPickerModal(plugin.app, async (path) => {
            if (!session.contexts.some((c)=>c.type==="folder"&&c.path===path)) session.contexts.push({id:`folder:${path}`,type:"folder",path,label:path.split("/").pop()||path});
            await this._chatStore.save(session); await this.render();
          }).openNear(addContextBtn);
        } else if (type === "web") {
          new WebContextModal(plugin.app, async (url) => {
            const notice = new obsidian.Notice("Reading web page…", 0);
            try { const ctx=await fetchWebContext(url); session.contexts=session.contexts.filter((c)=>c.id!==ctx.id); session.contexts.push(ctx); await this._chatStore.save(session); await this.render(); }
            catch(e){ new obsidian.Notice(e.message||"Could not read web page."); }
            finally{ notice.hide(); }
          }).openNear(addContextBtn);
        }
      });
      this._contextPopover.open();
    });
    const attachmentsArea = composer.createEl("div", { cls: "cu-pending-attachments" });
    const renderPendingAttachments = () => {
      attachmentsArea.empty(); attachmentsArea.style.display = this._pendingAttachments.length ? "flex" : "none";
      this._pendingAttachments.forEach((att) => {
        const card = attachmentsArea.createEl("div", { cls: `cu-pending-attachment cu-pending-${att.kind}`, title: `${att.name} · ${formatBytes(att.size)}` });
        if (att.kind === "image" && att.data) card.createEl("img", { attr: { src: `data:${att.mimeType};base64,${att.data}`, alt: att.name } });
        else { const icon=card.createEl("span",{cls:"cu-pending-attachment-icon"}); this._setIcon(icon,"file","▧"); }
        const copy=card.createEl("span",{cls:"cu-pending-attachment-copy"}); copy.createEl("strong",{text:att.name}); copy.createEl("small",{text:formatBytes(att.size)});
        const remove=card.createEl("button",{title:"Remove attachment"});this._setIcon(remove,"x","×");remove.onclick=()=>{this._pendingAttachments=this._pendingAttachments.filter((a)=>a.id!==att.id);renderPendingAttachments();};
      });
    };
    renderPendingAttachments();
    textarea = composer.createEl("textarea", { cls: "cu-chat-input", placeholder: "Your AI assistant for Obsidian…" });
    textarea.value = savedUiState.draft || "";
    this._activeChatPath = chatKey; this._chatTextarea = textarea; this._chatHistoryEl = chatHistory;
    const inputBar = composer.createEl("div", { cls: "cu-chat-input-bar" });
    const attachBtn = this._iconButton(inputBar, "paperclip", "Attach", "📎"); attachBtn.classList.add("cu-attach-file-btn");
    const cameraInput = composer.createEl("input", { type: "file", cls: "cu-hidden-file-input", attr: { accept: "image/*", capture: "environment" } });
    const libraryInput = composer.createEl("input", { type: "file", cls: "cu-hidden-file-input", attr: { accept: "image/*", multiple: "multiple" } });
    const fileInput = composer.createEl("input", { type: "file", cls: "cu-hidden-file-input", attr: { multiple: "multiple" } });
    const handleFiles = async (input) => {
      const files = [...(input.files || [])]; input.value = "";
      for (const file of files) {
        try { this._pendingAttachments.push(await readExternalFile(file)); }
        catch (e) { new obsidian.Notice(e.message || `Could not attach ${file.name}.`); }
      }
      renderPendingAttachments();
      textarea.focus();
    };
    cameraInput.addEventListener("change", () => handleFiles(cameraInput));
    libraryInput.addEventListener("change", () => handleFiles(libraryInput));
    fileInput.addEventListener("change", () => handleFiles(fileInput));
    attachBtn.addEventListener("click", () => {
      this._attachPopover?.close();
      const touchDevice = window.matchMedia?.("(pointer: coarse)")?.matches || /iPad|iPhone|Android/i.test(navigator.userAgent || "");
      const hasCamera = touchDevice || !!navigator.mediaDevices?.getUserMedia;
      this._attachPopover = new AttachMenuPopover(attachBtn, (type) => {
        if (type === "camera") cameraInput.click();
        else if (type === "library") libraryInput.click();
        else fileInput.click();
      }, hasCamera);
      this._attachPopover.open();
    });
    const modelWrap = inputBar.createEl("div", { cls: "cu-chat-model-wrap" });
    const modelSel = modelWrap.createEl("select", { cls: "cu-chat-model-select" });
    availChatModels.forEach((m) => { const badgeText = m.label + (m.fast ? " ⚡" : "") + (m.vision ? " 👁" : "") + (!m.free ? " $" : ""); const opt=modelSel.createEl("option",{text:badgeText,value:m.id}); if(m.id===plugin._sessionChatModel)opt.selected=true; });
    modelSel.addEventListener("change", () => { plugin._sessionChatModel=modelSel.value; session.model=modelSel.value; modelSel.blur(); });
    const modelChevron = modelWrap.createEl("span", { cls: "cu-chat-model-chevron" }); this._setIcon(modelChevron, "chevron-down", "⌄");
    const sendBtn = inputBar.createEl("button", { cls: "cu-chat-send-btn cu-btn-icon-ghost", title: "Send (Enter)" });
    if (obsidian.setTooltip) obsidian.setTooltip(sendBtn, "Send (Enter)");
    const sendIcon = sendBtn.createEl("span"); this._setIcon(sendIcon, "send", "↑");
    const setSendBusy = (busy) => { textarea.disabled=busy;sendBtn.disabled=busy;attachBtn.disabled=busy;sendBtn.classList.toggle("cu-loading",busy);this._setIcon(sendIcon,busy?"loader-circle":"send",busy?"…":"↑"); };
    const sendMessage = async () => {
      const prompt = textarea.value.trim();
      if (!prompt && !this._pendingAttachments.length) return;
      const attachments = this._pendingAttachments.splice(0);
      textarea.value = ""; renderPendingAttachments(); setSendBusy(true);
      const userMessage = { role:"user", text:prompt || "Please analyze the attached file(s).", attachments, created:new Date().toISOString() };
      session.messages.push(userMessage);
      if (session.title === "New chat") session.title = (prompt || attachments.map((a)=>a.name).join(", ") || "New chat").replace(/\s+/g," ").slice(0,72);
      session.model = plugin._sessionChatModel;
      await this._chatStore.save(session); renderMessages();
      try {
        const contextText = await buildContextText(plugin.app, session.contexts);
        const chatModel = plugin._sessionChatModel || plugin.settings.defaultChatModel;
        const genParams = { temperature:plugin.settings.chatTemperature??.7,topP:plugin.settings.chatTopP??.95,topK:plugin.settings.chatTopK??40,maxTokens:plugin.settings.chatMaxTokens??2048,systemPrompt:plugin.settings.chatSystemPrompt||"",disableBuiltinSystemPrompt:!!plugin.settings.disableBuiltinSystemPrompt };
        if (chatModel === "auto-free") {
          const outcome = await runFreeTierFallback(TEXT_FREE_TIER_CHAIN, plugin.settings, (stepId) => getAIClient(stepId, plugin.settings).chat(session.messages, contextText, stepId, genParams));
          if (!outcome) {
            const exhausted = "Free tier exhausted. Add a Gemini API key in Settings, or try again later.";
            new obsidian.Notice(exhausted);
            session.messages.push({role:"model",text:`⚠ ${exhausted}`,created:new Date().toISOString()});
          } else {
            session.messages.push({role:"model",text:outcome.result,created:new Date().toISOString()});
          }
        } else {
          const client = getAIClient(chatModel, plugin.settings);
          const reply = await client.chat(session.messages, contextText, chatModel, genParams);
          session.messages.push({role:"model",text:reply,created:new Date().toISOString()});
        }
      } catch (e) { session.messages.push({role:"model",text:`⚠ ${apiErrorMessage(e,"AI")}`,created:new Date().toISOString()}); }
      await this._chatStore.save(session); renderMessages(); setSendBusy(false); setTimeout(()=>textarea.focus(),50);
    };
    sendBtn.addEventListener("click",sendMessage);
    textarea.addEventListener("keydown",(e)=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage();}});
    if (CU_CHAT_USE_FIXED_OVERLAY && obsidian.Platform?.isMobile) {
      const doc = this.containerEl.doc || document;
      const win = doc.defaultView || window;
      const mountEl = this._mountEl || this._getMountEl();
      this._captureChatBaseline(doc, win, mountEl);
      this._activateChatOverlay(doc, win, mountEl);
    }
    if (!CU_CHAT_USE_FIXED_OVERLAY && obsidian.Platform?.isMobile) {
      // The keyboard-height spacer (grown/shrunk in _setupMobileKeyboardObserver)
      // must be the last child of .cu-ai-view so it pushes the chat shell
      // above it up in normal flow instead of being clipped underneath.
      this._aiViewEl = aiView;
      this._keyboardSpacerEl = aiView.createEl("div", { cls: "cu-keyboard-spacer" });
      // Measure how much native chrome already sits below .cu-ai-view —
      // see _measureNativeChromeBelowView for why this is keyboard-agnostic.
      const doc = this.containerEl.doc || document;
      this._measureNativeChromeBelowView(doc, doc.defaultView || window);
      // Simplest native way to keep the composer visible once the keyboard
      // opens: ask the browser to scroll it into view, instead of computing
      // a fixed position by hand. The spacer resizes asynchronously as the
      // keyboard animates in, so this also gets re-triggered from the
      // keyboard watcher below once the spacer's height actually changes.
      textarea.addEventListener("focus", () => {
        requestAnimationFrame(() => textarea.scrollIntoView({ block: "end", behavior: "smooth" }));
      });
    }
    const restoreScrollState=()=>{if(typeof savedUiState.sidebarScrollTop==="number")scroll.scrollTop=savedUiState.sidebarScrollTop;};requestAnimationFrame(restoreScrollState);setTimeout(restoreScrollState,75);
    if (this._focusAIOnRender) {
      this._focusAIOnRender = false;
      const focusComposer = () => {
        try { textarea.focus({ preventScroll: true }); } catch (e) { textarea.focus(); }
        try { textarea.scrollIntoView({ block: "end" }); } catch (e) {}
        requestAnimationFrame(() => {
          scroll.scrollTop = scroll.scrollHeight;
        });
      };
      requestAnimationFrame(focusComposer);
      setTimeout(focusComposer, 120);
    }
  }
  async render() {
    const { plugin } = this;
    const mountEl = this._getMountEl();
    this._restoreChatOverlay();
    this._captureTransientState();
    this._contextPopover?.close();
    this._attachPopover?.close();
    const renderVersion = ++this._renderVersion;
    this.containerEl.removeClass("cu-sidebar");
    mountEl.empty();
    mountEl.addClass("cu-sidebar");
    const activeFile = plugin.app.workspace.getActiveFile();
    let tasks = [];
    if (activeFile && activeFile.extension === "md") {
      try {
        tasks = parseTasksSection(await plugin.app.vault.read(activeFile));
      } catch (e) {
      }
    }
    if (renderVersion !== this._renderVersion) return;
    const context = plugin.resolveActiveContext(activeFile);
    const hasGeminiKey = !!plugin.settings.geminiApiKey;
    const hasClaudeKey = !!plugin.settings.claudeApiKey;
    const hasAI = hasGeminiKey || hasClaudeKey || !!plugin.settings.openaiApiKey;
    if (!hasAI) this._activeTab = "tasks";
    this._activeContextSignature = plugin.contextSignature(context);
    this._sendBtn = null;
    this._sendLabelEl = null;
    this._taskCountEl = null;
    this._taskStatusEl = null;
    this._createButtons = [];
    this._renderHeader(mountEl, hasAI);
    const body = mountEl.createEl("main", { cls: "cu-view-body" });
    if (this._activeTab === "ai" && hasAI) {
      this._renderAI(body, activeFile);
    } else {
      this._renderTasks(body, activeFile, tasks, context, hasAI);
      this._activeChatPath = activeFile?.path || "__no_file__";
      this._chatTextarea = null;
      this._chatHistoryEl = null;
      this._aiScrollEl = null;
      this._keyboardSpacerEl = null;
      this._aiViewEl = null;
      this._nativeChromeBelowView = 0;
    }
  }
};
module.exports = { ClickUpSidebarView };
