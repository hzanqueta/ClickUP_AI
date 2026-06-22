// src/context-modal.js
'use strict';

var obsidian = require("obsidian");
var { apiErrorMessage } = require('./api-clickup');
var { CuModal, NameModal } = require('./modals');
var SendContextModal = class extends CuModal {
  constructor(app, api, settings, onConfirm, mode = "send") {
    super(app);
    this.api = api;
    this.settings = settings;
    this.onConfirm = onConfirm;
    this.mode = mode;
    this.ctx = {
      workspaceId: settings.defaultWorkspaceId || "",
      workspaceName: settings.defaultWorkspaceName || "",
      spaceId: settings.defaultSpaceId || "",
      spaceName: settings.defaultSpaceName || "",
      folderId: settings.defaultFolderId || "",
      folderName: settings.defaultFolderName || "",
      listId: settings.defaultListId || "",
      listName: settings.defaultListName || ""
    };
    this._workspaces = null;
    this._spaces = null;
    this._folders = null;
    this._lists = null;
  }
  onOpen() {
    this.buildModal();
  }
  onClose() {
    this.contentEl.empty();
    // Every call site creates a fresh SendContextModal instance per open
    // (confirmed: no cached/reused reference in plugin.js), so this isn't
    // currently reachable as a live bug — defensive cleanup regardless,
    // so a cached list from a previous session can never be reused if
    // that ever changes.
    this._workspaces = null;
    this._spaces = null;
    this._folders = null;
    this._lists = null;
  }
  // ClickUp IDs always come back as strings from the API, and DOM <select>
  // values are always strings too — but a persisted setting (defaultListId
  // etc.) can end up holding a different representation of "the same" id
  // (e.g. a number if it was ever round-tripped through something that
  // didn't preserve type, or stray whitespace), which fails a strict ===
  // even though it's really the same list. Compare as trimmed strings
  // everywhere an id from settings/ctx gets matched against an id fetched
  // fresh from the API, instead of relying on === directly.
  _idsMatch(a, b) {
    if (a === null || a === undefined || b === null || b === undefined) return false;
    return String(a).trim() === String(b).trim();
  }
  _makePanelSelect(container, label, placeholder) {
    container.createEl("div", { text: label, cls: "cu-panel-label" });
    const wrap = container.createEl("div", { cls: "cu-aisettings-select-wrap" });
    const sel = wrap.createEl("select", { cls: "cu-aisettings-select" });
    const opt = sel.createEl("option", { text: placeholder, value: "" });
    opt.dataset.placeholder = placeholder;
    wrap.createEl("span", { text: "\u203A", cls: "cu-aisettings-chevron" });
    sel.disabled = true;
    return sel;
  }
  _fillSelect(sel, items, selectedId) {
    while (sel.options.length > 1) sel.remove(1);
    // option[0] is always the static "— select X —" placeholder created by
    // _makePanelSelect. _setLoading() temporarily repurposes its text to
    // "Loading…" — reset it here unconditionally so every successful fill
    // (whether from a user-driven change or the initial restore) clears
    // that, instead of relying on each call site to remember to do it.
    if (sel.options[0]) sel.options[0].text = sel.options[0].dataset.placeholder || "— select —";
    items.forEach((item) => {
      const opt = sel.createEl("option", { text: item.name, value: item.id || "__null__" });
      if (selectedId != null && this._idsMatch(item.id, selectedId)) opt.selected = true;
      else if (item.id === null && selectedId === null) opt.selected = true;
    });
    // A genuinely empty selectedId ("" / null / undefined) means "nothing
    // saved" — leave the dropdown on its placeholder. Only fall back to
    // the first real item when selectedId is an actual non-empty value
    // that simply didn't match anything (an orphaned id, e.g. a workspace
    // that got deleted). Previously "" passed the `!= null` check below
    // (it's not null, just empty) and fell into this same fallback,
    // auto-selecting the first workspace/space even when nothing had ever
    // been saved to settings.
    const hasSavedId = selectedId !== null && selectedId !== undefined && selectedId !== "";
    const hasSelection = selectedId != null && items.some((i) => this._idsMatch(i.id, selectedId) || i.id === null && selectedId === null);
    if (hasSavedId && !hasSelection && items.length > 0) sel.selectedIndex = 1;
    else if (!hasSelection) sel.selectedIndex = 0;
  }
  _setLoading(sel) {
    while (sel.options.length > 1) sel.remove(1);
    sel.options[0].text = "Loading\u2026";
    sel.disabled = true;
  }
  _resetSelect(sel) {
    while (sel.options.length > 1) sel.remove(1);
    sel.options[0].text = sel.options[0].dataset.placeholder || "\u2014 select \u2014";
    sel.disabled = true;
    sel.selectedIndex = 0;
  }
  async buildModal() {
    this.contentEl.empty();
    await this._build(this.contentEl, () => this.close());
  }
  async _build(container, closeFn) {
    const title = this.mode === "context" ? "Set Active Context" : "Send Tasks to ClickUp";
    const hdr = container.createEl("div", { cls: "cu-panel-header" });
    hdr.createEl("span", { text: title, cls: "cu-panel-title" });
    const wsSelect = this._makePanelSelect(container, "Workspace", "\u2014 select workspace \u2014");
    const spSelect = this._makePanelSelect(container, "Space", "\u2014 select workspace \u2014");
    const fdSelect = this._makePanelSelect(container, "Folder", "\u2014 select space \u2014");
    const lstSelect = this._makePanelSelect(container, "List", "\u2014 select space \u2014");
    wsSelect.disabled = false;
    spSelect.disabled = true;
    fdSelect.disabled = true;
    lstSelect.disabled = true;
    const btnRow = container.createEl("div", { cls: "cu-panel-done-row" });
    btnRow.createEl("button", { text: "Cancel", cls: "cu-btn-text-secondary" }).addEventListener("click", closeFn);
    const actionBtn = btnRow.createEl("button", {
      text: this.mode === "context" ? "\u2714 Save Context" : "\u2191 Send",
      cls: "cu-btn-text-primary cu-disabled"
    });
    actionBtn.addEventListener("click", () => {
      if (this.mode === "send" && !this.ctx.listId) {
        new obsidian.Notice("Select a list before sending.");
        return;
      }
      closeFn();
      this.onConfirm(this.ctx);
    });
    const refreshAction = () => {
      const ready = this.mode === "context" ? !!this.ctx.spaceId : !!this.ctx.listId;
      if (ready) actionBtn.removeClass("cu-disabled");
      else actionBtn.addClass("cu-disabled");
    };
    try {
      if (!this._workspaces) this._workspaces = await this.api.getWorkspaces();
    } catch (e) {
      // Don't bail out of _build() here \u2014 that would skip every listener
      // attachment below, leaving the whole modal dead (workspace select
      // visible but inert, Cancel still works but nothing else does).
      // Show the error and continue with an empty workspace list instead.
      new obsidian.Notice(apiErrorMessage(e, "ClickUp"));
      this._workspaces = [];
    }
    this._fillSelect(wsSelect, this._workspaces, this.ctx.workspaceId);
    wsSelect.addEventListener("change", async () => {
      wsSelect.blur();
      const ws = this._workspaces.find((w) => this._idsMatch(w.id, wsSelect.value));
      Object.assign(this.ctx, { workspaceId: ws?.id || "", workspaceName: ws?.name || "", spaceId: "", spaceName: "", folderId: "", folderName: "", listId: "", listName: "" });
      this._spaces = this._folders = this._lists = null;
      this._resetSelect(spSelect);
      this._resetSelect(fdSelect);
      this._resetSelect(lstSelect);
      refreshAction();
      if (!ws) return;
      const ok = await this._loadSpaces(ws.id, spSelect, null);
      if (ok && this._spaces.length === 1) {
        spSelect.selectedIndex = 1;
        spSelect.dispatchEvent(new Event("change"));
      }
    });
    spSelect.addEventListener("change", async () => {
      spSelect.blur();
      const sp = this._spaces?.find((s) => this._idsMatch(s.id, spSelect.value));
      Object.assign(this.ctx, { spaceId: sp?.id || "", spaceName: sp?.name || "", folderId: "", folderName: "", listId: "", listName: "" });
      this._folders = this._lists = null;
      this._resetSelect(fdSelect);
      this._resetSelect(lstSelect);
      refreshAction();
      if (!sp) return;
      const ok = await this._loadFolders(sp.id, fdSelect, null);
      if (ok) {
        fdSelect.value = "__null__";
        await this._loadLists(sp.id, null, lstSelect, refreshAction);
      }
    });
    fdSelect.addEventListener("change", async () => {
      fdSelect.blur();
      const val = fdSelect.value;
      if (val === "__new__") {
        fdSelect.value = this.ctx.folderId || "__null__";
        new NameModal(this.app, "New Folder", "Folder name...", async (name) => {
          try {
            const created = await this.api.createFolder(this.ctx.spaceId, name);
            this.ctx.folderId = created.id;
            this.ctx.folderName = created.name;
            this._folders = [...this._folders || [], created];
            const fdItems = [{ id: null, name: "\u2014 No folder (Space root)" }, ...this._folders, { id: "__new__", name: "+ Create new folder" }];
            this._fillSelect(fdSelect, fdItems, created.id);
            fdSelect.disabled = false;
            this.ctx.listId = "";
            this.ctx.listName = "";
            await this._loadLists(this.ctx.spaceId, created.id, lstSelect, refreshAction);
          } catch (e) {
            new obsidian.Notice(apiErrorMessage(e, "ClickUp"));
          }
        }).openNear(fdSelect);
        return;
      }
      const folderId = val === "__null__" ? null : val;
      const folder = folderId ? this._folders?.find((f) => this._idsMatch(f.id, folderId)) : null;
      this.ctx.folderId = folderId || "";
      this.ctx.folderName = folder?.name || "";
      this.ctx.listId = "";
      this.ctx.listName = "";
      await this._loadLists(this.ctx.spaceId, folderId, lstSelect, refreshAction);
    });
    lstSelect.addEventListener("change", async () => {
      lstSelect.blur();
      const val = lstSelect.value;
      if (val === "__new__") {
        lstSelect.value = this.ctx.listId || "";
        new NameModal(this.app, "New List", "List name...", async (name) => {
          try {
            const created = await this.api.createList(this.ctx.spaceId, this.ctx.folderId || null, name);
            this.ctx.listId = created.id;
            this.ctx.listName = created.name;
            this._lists = [...this._lists || [], created];
            this._fillSelect(lstSelect, [...this._lists, { id: "__new__", name: "+ Create new list" }], created.id);
            lstSelect.disabled = false;
            refreshAction();
          } catch (e) {
            new obsidian.Notice(apiErrorMessage(e, "ClickUp"));
          }
        }, this.app.workspace.getActiveFile()?.basename || "").openNear(lstSelect);
        return;
      }
      const lst = this._lists?.find((l) => this._idsMatch(l.id, val));
      this.ctx.listId = lst?.id || "";
      this.ctx.listName = lst?.name || "";
      refreshAction();
    });
    // Restore a previously saved selection. wsSelect was already
    // pre-selected via _fillSelect() above \u2014 to the saved workspace if it
    // matched, or to _fillSelect's own "first item" fallback if it didn't
    // (e.g. nothing was saved, or the saved id was stale). Driving this off
    // this.ctx.workspaceId directly (the old code) was the bug: when the
    // saved id doesn't match, the select still falls back to showing the
    // first workspace as selected, but this.ctx.workspaceId stays
    // empty/unmatched \u2014 so the cascade silently never ran, leaving Space
    // empty even though Workspace looked selected. Drive it off wsSelect's
    // actual resulting value instead, so the cascade always matches what's
    // really shown \u2014 whether that's a genuine restore or just the fallback.
    const initialWs = this._workspaces?.find((w) => this._idsMatch(w.id, wsSelect.value));
    if (initialWs) {
      if (!this._idsMatch(this.ctx.workspaceId, initialWs.id)) {
        Object.assign(this.ctx, { workspaceId: initialWs.id, workspaceName: initialWs.name });
      }
      const spOk = await this._loadSpaces(initialWs.id, spSelect, this.ctx.spaceId || null);
      if (spOk && this.ctx.spaceId && this._spaces.find((s) => this._idsMatch(s.id, this.ctx.spaceId))) {
        const fdOk = await this._loadFolders(this.ctx.spaceId, fdSelect, this.ctx.folderId || null);
        // this.ctx.folderId may have just been corrected by _loadFolders()
        // itself (e.g. a stale saved folder id fell back to "Space root"),
        // so re-read it here rather than reusing the pre-call value —
        // otherwise this would query Lists against a folder id that no
        // longer matches what's actually shown as selected.
        if (fdOk) await this._loadLists(this.ctx.spaceId, this.ctx.folderId || null, lstSelect, refreshAction);
      }
    }
    refreshAction();
  }
  // Shared by the spSelect/wsSelect "change" listeners and the initial
  // restoration below \u2014 each owns its own loading state and error
  // handling, so a failure at one level (e.g. folders) can't clobber a
  // level that already loaded successfully (e.g. spaces).
  async _loadSpaces(workspaceId, spSelect, selectedSpaceId) {
    this._setLoading(spSelect);
    try {
      this._spaces = await this.api.getSpaces(workspaceId);
      this._fillSelect(spSelect, this._spaces, selectedSpaceId);
      spSelect.disabled = false;
      return true;
    } catch (e) {
      this._resetSelect(spSelect);
      new obsidian.Notice(apiErrorMessage(e, "ClickUp"));
      return false;
    }
  }
  async _loadFolders(spaceId, fdSelect, selectedFolderId) {
    this._setLoading(fdSelect);
    try {
      this._folders = await this.api.getFolders(spaceId);
      const fdItems = [{ id: null, name: "\u2014 No folder (Space root)" }, ...this._folders, { id: "__new__", name: "+ Create new folder" }];
      this._fillSelect(fdSelect, fdItems, selectedFolderId);
      fdSelect.disabled = false;
      // Same self-consistency fix as _loadLists(): _fillSelect() may have
      // fallen back to a default (typically "No folder / Space root")
      // rather than genuinely restoring selectedFolderId \u2014 e.g. a stale
      // saved folder id that no longer exists in this space. Read back
      // what's actually selected now and sync this.ctx to match, so a
      // caller that goes on to load Lists right after queries against the
      // real selection instead of a stale id.
      const val = fdSelect.value;
      if (val === "__new__") {
        // Not a real folder (the "+ Create new folder" entry) \u2014 leave
        // this.ctx.folderId alone, there's nothing to sync to.
      } else if (val === "__null__") {
        this.ctx.folderId = "";
        this.ctx.folderName = "";
      } else {
        const selectedFolder = this._folders.find((f) => this._idsMatch(f.id, val));
        if (selectedFolder) {
          this.ctx.folderId = selectedFolder.id;
          this.ctx.folderName = selectedFolder.name;
        }
      }
      return true;
    } catch (e) {
      this._resetSelect(fdSelect);
      new obsidian.Notice(apiErrorMessage(e, "ClickUp"));
      return false;
    }
  }
  async _loadLists(spaceId, folderId, lstSelect, refreshAction) {
    this._setLoading(lstSelect);
    try {
      const lists = folderId ? await this.api.getListsFromFolder(folderId) : await this.api.getListsFromSpace(spaceId);
      this._lists = lists;
      this._fillSelect(lstSelect, [...lists, { id: "__new__", name: "+ Create new list" }], this.ctx.listId || null);
      lstSelect.disabled = false;
      if (this.ctx.listId && !lists.find((l) => this._idsMatch(l.id, this.ctx.listId))) {
        this.ctx.listId = "";
        this.ctx.listName = "";
        lstSelect.selectedIndex = 0;
        new obsidian.Notice("Saved list not found \u2014 please reselect.");
      }
      // _fillSelect() may have fallen back to auto-selecting the first
      // real list (e.g. this.ctx.listId was empty/stale to begin with, or
      // just got cleared above) \u2014 that only changes lstSelect's visual
      // value, it doesn't update this.ctx on its own. Read back whatever's
      // actually selected now and sync this.ctx to match, so this stays
      // self-consistent regardless of which caller invoked _loadLists()
      // (the Space-change listener, the Folder-change listener, or the
      // initial restoration) \u2014 this.ctx always reflects what's really
      // shown, instead of refreshAction() seeing a stale/empty listId
      // while the dropdown already shows a list selected.
      const selectedList = lists.find((l) => this._idsMatch(l.id, lstSelect.value));
      if (selectedList) {
        this.ctx.listId = selectedList.id;
        this.ctx.listName = selectedList.name;
      }
      refreshAction();
    } catch (e) {
      this._lists = [];
      this._fillSelect(lstSelect, [{ id: "__new__", name: "+ Create new list" }], null);
      lstSelect.disabled = false;
      new obsidian.Notice(apiErrorMessage(e, "ClickUp"));
    }
  }
};
module.exports = { SendContextModal };
