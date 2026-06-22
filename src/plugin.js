// src/plugin.js
'use strict';

var obsidian = require("obsidian");
var { DEFAULT_SETTINGS, VIEW_TYPE, NORMALIZE_MODELS, CHAT_MODELS, getAvailableModels, SUPPORTED_NORMALIZE_EXTENSIONS } = require('./constants');
var { ClickUpAPI, apiErrorMessage } = require('./api-clickup');
var { GeminiAPI, ClaudeAPI, getAIClient, TEXT_FREE_TIER_CHAIN, IMAGE_FREE_TIER_CHAIN, runFreeTierFallback } = require('./api-ai');
var { parseExcalidraw, parseCanvas, fileToBase64, mimeTypeFromExtension, parseTasksSection, parseDueDate, noteHasTasks, IMAGE_EXTENSIONS } = require('./helpers');
var { CuModal, PickerModal, NameModal, TaskFormModal } = require('./modals');
var { SendContextModal } = require('./context-modal');
var { ClickUpSidebarView } = require('./sidebar');
var { addStyles } = require('./styles');
var ClickUpSettingsTab = class extends obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl, plugin } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "ClickUp Plugin" });
    const s = plugin.settings;
    containerEl.createEl("h3", { text: "ClickUp" });
    new obsidian.Setting(containerEl).setName("API key").setDesc("ClickUp personal API token (Settings \u2192 Apps \u2192 API Token)").addText((text) => text.setPlaceholder("pk_...").setValue(s.apiKey).onChange(async (val) => {
      plugin.settings.apiKey = val.trim();
      await plugin.saveSettings();
      plugin.api = new ClickUpAPI(plugin.settings.apiKey);
    }));
    containerEl.createEl("h3", { text: "AI" });
    // Helper to compose model label with capability badges
    const getModelLabel = (m) => {
      let label = m.label;
      if (m.fast) label += " ⚡";
      if (m.vision) label += " 👁";
      if (!m.free) label += " $";
      return label;
    };
    // Clears and rebuilds a model dropdown's <option> list against the
    // *current* settings state \u2014 shared by the initial render below and
    // refreshModelDropdowns(), called whenever an API key field changes,
    // so adding/removing a key updates what's selectable immediately
    // instead of requiring Settings to be closed and reopened.
    // settingsKey is read (and, if the current selection no longer has a
    // key, gracefully rewritten) directly off plugin.settings rather than
    // taking a value snapshot \u2014 needed for the same "filter is now
    // dynamic" reason getAvailableModels() depends on plugin.settings for.
    const populateModelDropdown = (dd, models, settingsKey) => {
      const available = getAvailableModels(models, plugin.settings);
      dd.selectEl.empty();
      if (!available.length) {
        dd.addOption("", "\u2014 no API key configured \u2014");
      } else {
        available.forEach((m) => dd.addOption(m.id, getModelLabel(m)));
      }
      const currentVal = plugin.settings[settingsKey];
      if (available.some((m) => m.id === currentVal)) {
        dd.setValue(currentVal);
        return;
      }
      // The previously-selected model's key was removed (or nothing was
      // selected yet) \u2014 fall back to the first still-available *real*
      // model (excluding "auto"), in list order. "auto-free" is always
      // first in NORMALIZE_MODELS/CHAT_MODELS and getAvailableModels()
      // keeps it whenever Gemini or Groq has a key \u2014 so picking
      // available[0] directly was landing on "auto" whenever one of
      // those two was still configured, even though a real model with
      // its own key was available and should have been preferred. Only
      // fall through to "auto" itself when zero real models have a key
      // (auto is then the last resort, still gated on Gemini/Groq per
      // getAvailableModels() above); only fall through to empty when
      // nothing is available at all.
      const realAvailable = available.filter((m) => m.provider !== "auto");
      const autoAvailable = available.find((m) => m.provider === "auto");
      const fallback = realAvailable[0]?.id || autoAvailable?.id || "";
      dd.setValue(fallback);
      if (currentVal) {
        const label = settingsKey === "defaultNormalizeModel" ? "Normalize" : "Chat";
        new obsidian.Notice(`Default model for ${label} was reset \u2014 its API key is no longer configured.`);
      }
      plugin.settings[settingsKey] = fallback;
      plugin.saveSettings();
    };
    let normalizeDd, chatDd;
    const refreshModelDropdowns = () => {
      if (normalizeDd) populateModelDropdown(normalizeDd, NORMALIZE_MODELS, "defaultNormalizeModel");
      if (chatDd) populateModelDropdown(chatDd, CHAT_MODELS, "defaultChatModel");
    };
    new obsidian.Setting(containerEl).setName("Google AI Studio API key").setDesc("Free at aistudio.google.com \u2014 Gemini models").addText((text) => {
      text.inputEl.type = "password";
      text.setPlaceholder("AIza...").setValue(s.geminiApiKey).onChange(async (val) => {
        plugin.settings.geminiApiKey = val.trim();
        await plugin.saveSettings();
        refreshModelDropdowns();
      });
    });
    new obsidian.Setting(containerEl).setName("Anthropic API key").setDesc("Optional \u2014 enables Claude models (claude.ai/account)").addText((text) => {
      text.inputEl.type = "password";
      text.setPlaceholder("sk-ant-...").setValue(s.claudeApiKey).onChange(async (val) => {
        plugin.settings.claudeApiKey = val.trim();
        await plugin.saveSettings();
        refreshModelDropdowns();
      });
    });
    new obsidian.Setting(containerEl).setName("Groq API Key").setDesc("Optional \u2014 enables free Groq models (console.groq.com)").addText((text) => {
      text.inputEl.type = "password";
      text.setPlaceholder("gsk_...").setValue(s.groqApiKey).onChange(async (val) => {
        plugin.settings.groqApiKey = val.trim();
        await plugin.saveSettings();
        refreshModelDropdowns();
      });
    });
    new obsidian.Setting(containerEl).setName("OpenAI API Key").setDesc("Optional \u2014 enables GPT models (platform.openai.com)").addText((text) => {
      text.inputEl.type = "password";
      text.setPlaceholder("sk-...").setValue(s.openaiApiKey).onChange(async (val) => {
        plugin.settings.openaiApiKey = val.trim();
        await plugin.saveSettings();
        refreshModelDropdowns();
      });
    });
    new obsidian.Setting(containerEl).setName("Default model \u2014 Normalize").setDesc("Gemini Lite recommended (free, fast). $ = paid, \u26a1 = fast, \ud83d\udc41 = vision.").addDropdown((dd) => {
      normalizeDd = dd;
      populateModelDropdown(dd, NORMALIZE_MODELS, "defaultNormalizeModel");
      dd.onChange(async (val) => {
        plugin.settings.defaultNormalizeModel = val;
        await plugin.saveSettings();
        // The Task tab's quick-select only recalculates
        // _sessionNormalizeModel when it becomes *invalid* (its key was
        // removed) \u2014 changing the default to a different, still-valid
        // model wouldn't otherwise be picked up until Obsidian restarted.
        // Clearing the session override lets sidebar.js's existing
        // fallback (availNormalizeModels.find(...) || [0]) naturally pick
        // up the new default on next render.
        plugin._sessionNormalizeModel = null;
        plugin.refreshSidebar();
      });
    });
    new obsidian.Setting(containerEl).setName("Default model \u2014 Chat").setDesc("Groq GPT-OSS recommended (free, fast). $ = paid, \u26a1 = fast, \ud83d\udc41 = vision.").addDropdown((dd) => {
      chatDd = dd;
      populateModelDropdown(dd, CHAT_MODELS, "defaultChatModel");
      dd.onChange(async (val) => {
        plugin.settings.defaultChatModel = val;
        await plugin.saveSettings();
        // Same reasoning as the Normalize handler above, for the AI tab's
        // chat quick-select.
        plugin._sessionChatModel = null;
        plugin.refreshSidebar();
      });
    });
    new obsidian.Setting(containerEl).setName("Chat history folder").setDesc("Persistent AI conversations are saved as readable Markdown files inside the vault.").addText((text) => text.setPlaceholder("ClickUp/Chat History").setValue(s.chatHistoryFolder || "ClickUp/Chat History").onChange(async (val) => {
      plugin.settings.chatHistoryFolder = val.trim().replace(/^\/+|\/+$/g, "") || "ClickUp/Chat History";
      await plugin.saveSettings();
    }));
    new obsidian.Setting(containerEl).setName("Autosave chat history").setDesc("Save the conversation after context changes and every message.").addToggle((tog) => tog.setValue(s.chatAutosave !== false).onChange(async (val) => {
      plugin.settings.chatAutosave = val;
      await plugin.saveSettings();
    }));
    new obsidian.Setting(containerEl).setName("Use free tier fallback for images").setDesc("Automatically tries Gemini → Qwen when processing images, PDFs, and Excalidraw drawings. Disable if you prefer to use your selected model directly.").addToggle((tog) => tog.setValue(s.imageFallbackEnabled !== false).onChange(async (val) => {
      plugin.settings.imageFallbackEnabled = val;
      await plugin.saveSettings();
    }));
    new obsidian.Setting(containerEl).setName("Original backup").setDesc("Collapsible callout with original before rewrite").addToggle((tog) => tog.setValue(s.backupEnabled).onChange(async (val) => {
      plugin.settings.backupEnabled = val;
      await plugin.saveSettings();
    }));
    new obsidian.Setting(containerEl).setName("Normalize output folder").setDesc("Companion notes for Excalidraw, Canvas, and images are created here.").addText((text) => text.setPlaceholder("Notes").setValue(s.normalizeOutputFolder || "Notes").onChange(async (val) => {
      plugin.settings.normalizeOutputFolder = val.trim() || "Notes";
      await plugin.saveSettings();
    }));
    containerEl.createEl("h3", { text: "Task sending" });
    new obsidian.Setting(containerEl).setName("Due dates").setDesc("Read <!-- due --> in tasks").addToggle((tog) => tog.setValue(s.dueDatesEnabled).onChange(async (val) => {
      plugin.settings.dueDatesEnabled = val;
      await plugin.saveSettings();
    }));
    new obsidian.Setting(containerEl).setName("Comments").setDesc("Read <!-- comment --> in tasks").addToggle((tog) => tog.setValue(s.commentsEnabled).onChange(async (val) => {
      plugin.settings.commentsEnabled = val;
      await plugin.saveSettings();
    }));
  }
};
var ClickUpPlugin2 = class extends obsidian.Plugin {
  async onload() {
    await this.loadSettings();
    this.api = new ClickUpAPI(this.settings.apiKey);
    this.registerView(VIEW_TYPE, (leaf) => new ClickUpSidebarView(leaf, this));
    this.addRibbonIcon("check-square", "ClickUp", () => this.activateSidebar());
    this.addSettingTab(new ClickUpSettingsTab(this.app, this));
    this.addCommand({ id: "set-context", name: "CU: Set Context", callback: () => this.cmdSetContext() });
    this.addCommand({ id: "new-task", name: "CU: New Task", callback: () => this.cmdNewTask() });
    this.addCommand({ id: "new-subtask", name: "CU: New Subtask", callback: () => this.cmdNewSubtask() });
    this.addCommand({ id: "task-from-sel", name: "CU: Task from Selection", editorCallback: () => this.cmdTaskFromSelection() });
    this.addCommand({ id: "send-tasks", name: "CU: Send Tasks to ClickUp", callback: () => this.cmdSendTasks() });
    this.addCommand({ id: "normalize", name: "CU: Normalize Note", callback: () => this.cmdNormalize() });
    this._lastEditorSelection = "";
    this._lastActiveFilePath = this.app.workspace.getActiveFile()?.path ?? null;
    this.registerEvent(this.app.workspace.on("active-leaf-change", (leaf) => {
      if (leaf?.view?.getViewType?.() === VIEW_TYPE) return;
      const nowFile = this.app.workspace.getActiveFile()?.path ?? null;
      if (nowFile === this._lastActiveFilePath) return;
      this._lastActiveFilePath = nowFile;
      this.refreshSidebar();
    }));
    // CodeMirror clears the editor's selection before a pointerdown/mousedown
    // on the sidebar button finishes firing, so capturing the selection on
    // that event is unreliable. document-level "selectionchange" fires while
    // the selection is still live in the editor, so _lastEditorSelection
    // stays current and "Task from Selection" can fall back to it once focus
    // has already moved to the sidebar by the time the button is clicked.
    this.registerDomEvent(document, "selectionchange", () => {
      const ed = this.app.workspace.activeEditor?.editor;
      if (!ed) return;
      const sel = ed.getSelection?.()?.trim();
      if (sel) this._lastEditorSelection = sel;
    });
    this.registerEvent(this.app.vault.on("modify", (file) => {
      const active = this.app.workspace.getActiveFile();
      if (active && file.path === active.path) this.refreshSidebarNoteState();
    }));
    this.registerEvent(this.app.metadataCache.on("changed", (file) => {
      const active = this.app.workspace.getActiveFile();
      if (active && file.path === active.path) this.refreshSidebarNoteState();
    }));
    addStyles();
  }
  onunload() {
    this.app.workspace.detachLeavesOfType(VIEW_TYPE);
  }
  async loadSettings() {
    const saved = await this.loadData();
    const { normalizeVia, claudeApiEnabled, ...clean } = saved || {};
    this.settings = Object.assign({}, DEFAULT_SETTINGS, clean);
  }
  async saveSettings() {
    await this.saveData(this.settings);
    this.refreshSidebar();
  }
  async activateSidebar() {
    this.app.workspace.detachLeavesOfType(VIEW_TYPE);
    await this.app.workspace.getRightLeaf(false).setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(this.app.workspace.getLeavesOfType(VIEW_TYPE)[0]);
  }
  refreshSidebar() {
    if (this._refreshPending) return;
    this._refreshPending = true;
    setTimeout(() => {
      this._refreshPending = false;
      this.app.workspace.getLeavesOfType(VIEW_TYPE).forEach((leaf) => {
        if (leaf.view instanceof ClickUpSidebarView) leaf.view.render();
      });
    }, 150);
  }
  refreshSidebarNoteState() {
    clearTimeout(this._noteStateRefreshTimer);
    this._noteStateRefreshTimer = setTimeout(() => {
      this.app.workspace.getLeavesOfType(VIEW_TYPE).forEach((leaf) => {
        if (leaf.view instanceof ClickUpSidebarView) leaf.view.refreshNoteState();
      });
    }, 250);
  }
  contextSignature(context) {
    return [context.source, context.workspaceId, context.spaceId, context.folderId, context.listId, context.listName].join("|");
  }
  resolveActiveContext(file = this.app.workspace.getActiveFile()) {
    const fm = file ? this.app.metadataCache.getFileCache(file)?.frontmatter || {} : {};
    const noteListId = fm.clickup_list_id ? String(fm.clickup_list_id) : "";
    if (noteListId) {
      const sameAsDefault = noteListId === String(this.settings.defaultListId || "");
      return {
        source: "note",
        workspaceId: fm.clickup_workspace_id ? String(fm.clickup_workspace_id) : sameAsDefault ? this.settings.defaultWorkspaceId || "" : "",
        workspaceName: fm.clickup_workspace_name || (sameAsDefault ? this.settings.defaultWorkspaceName || "" : ""),
        spaceId: fm.clickup_space_id ? String(fm.clickup_space_id) : sameAsDefault ? this.settings.defaultSpaceId || "" : "",
        spaceName: fm.clickup_space_name || (sameAsDefault ? this.settings.defaultSpaceName || "" : ""),
        folderId: fm.clickup_folder_id ? String(fm.clickup_folder_id) : sameAsDefault ? this.settings.defaultFolderId || "" : "",
        folderName: fm.clickup_folder_name || (sameAsDefault ? this.settings.defaultFolderName || "" : ""),
        listId: noteListId,
        listName: fm.clickup_list_name || (sameAsDefault ? this.settings.defaultListName || "" : "")
      };
    }
    return {
      source: this.settings.defaultListId || this.settings.defaultSpaceId ? "default" : "none",
      workspaceId: this.settings.defaultWorkspaceId || "",
      workspaceName: this.settings.defaultWorkspaceName || "",
      spaceId: this.settings.defaultSpaceId || "",
      spaceName: this.settings.defaultSpaceName || "",
      folderId: this.settings.defaultFolderId || "",
      folderName: this.settings.defaultFolderName || "",
      listId: this.settings.defaultListId || "",
      listName: this.settings.defaultListName || ""
    };
  }
  guardApiKey() {
    if (!this.settings.apiKey) {
      new obsidian.Notice("ClickUp: Set your API key in Settings first.");
      return false;
    }
    return true;
  }
  getActiveListId() {
    return this.resolveActiveContext().listId;
  }
  async cmdSetContext(triggerEl) {
    if (!this.guardApiKey()) return;
    const modal = new SendContextModal(this.app, this.api, this.settings, async (ctx) => {
      Object.assign(this.settings, {
        defaultWorkspaceId: ctx.workspaceId,
        defaultWorkspaceName: ctx.workspaceName,
        defaultSpaceId: ctx.spaceId,
        defaultSpaceName: ctx.spaceName,
        defaultFolderId: ctx.folderId || "",
        defaultFolderName: ctx.folderName || "",
        defaultListId: ctx.listId || "",
        defaultListName: ctx.listName || ""
      });
      await this.saveSettings();
      new obsidian.Notice(`\u2714 Context saved: ${ctx.listName || ctx.spaceName}`);
    }, "context");
    if (triggerEl) modal.openNear(triggerEl);
    else modal.open();
  }
  async cmdNormalize() {
    const file = this.app.workspace.getActiveFile();
    if (!file) {
      new obsidian.Notice("No active file.");
      return;
    }
    const ext = file.extension?.toLowerCase();
    if (!SUPPORTED_NORMALIZE_EXTENSIONS.includes(ext)) {
      new obsidian.Notice(`Normalize does not support .${ext} files.`);
      return;
    }
    if (!this.settings.geminiApiKey && !this.settings.claudeApiKey && !this.settings.groqApiKey && !this.settings.openaiApiKey) {
      new obsidian.Notice("No AI key set. Add a Gemini, Anthropic, Groq, or OpenAI key in Settings.");
      return;
    }
    const model = this._sessionNormalizeModel || this.settings.defaultNormalizeModel;
    await this.cmdNormalizeWithModel(file, model);
  }
  async cmdNormalizeWithModel(file, model) {
    const modelDef = NORMALIZE_MODELS.find((m) => m.id === model);
    const label = modelDef?.label || model;
    const ext = file.extension?.toLowerCase();
    const notice = new obsidian.Notice(`Normalizing via ${label}\u2026`, 0);
    const geminiKey = this.settings.geminiApiKey;
    const claudeKey = this.settings.claudeApiKey;
    try {
      let normalized = "";
      if (ext === "md") {
        const content = await this.app.vault.read(file);
        const excalidrawEmbedMatch = content.match(/!\[\[([^\]]+\.excalidraw)\]\]/);
        if (excalidrawEmbedMatch && this.app.plugins.plugins["obsidian-excalidraw-plugin"]) {
          const excalidrawFile = this.app.metadataCache.getFirstLinkpathDest(excalidrawEmbedMatch[1], file.path);
          if (excalidrawFile) {
            let excalidrawLeaf = this.app.workspace.getLeavesOfType("excalidraw").find((l) => l.view?.file?.path === excalidrawFile.path);
            const weOpenedLeaf = !excalidrawLeaf;
            if (!excalidrawLeaf) {
              excalidrawLeaf = this.app.workspace.getLeaf("tab");
              await excalidrawLeaf.openFile(excalidrawFile, { active: false });
              const view = excalidrawLeaf.view;
              let waited = 0;
              while (!view.excalidrawAPI && waited < 3000) {
                await new Promise((r) => setTimeout(r, 100));
                waited += 100;
              }
              if (!view.excalidrawAPI) {
                excalidrawLeaf.detach();
                notice.hide();
                new obsidian.Notice("Excalidraw file took too long to load.");
                return;
              }
            }
            const excalidrawView = excalidrawLeaf.view;
            const scene = excalidrawView.getScene();
            const blob = await excalidrawView.png(scene, null, false);
            if (weOpenedLeaf) excalidrawLeaf.detach();
            if (!blob) {
              notice.hide();
              new obsidian.Notice("Failed to export Excalidraw drawing.");
              return;
            }
            const arrayBuffer = await blob.arrayBuffer();
            const bytes = new Uint8Array(arrayBuffer);
            let binary = "";
            for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
            const base64 = btoa(binary);
            if (model !== "auto-free" && !this.settings.imageFallbackEnabled && modelDef?.vision !== true) {
              notice.hide();
              new obsidian.Notice("Model doesn't support images. Select Gemini, Claude, or OpenAI.");
              return;
            }
            let excalidrawVisionLabel = label;
            if (model === "auto-free") {
              const outcome = await runFreeTierFallback(IMAGE_FREE_TIER_CHAIN, this.settings, (stepId) => getAIClient(stepId, this.settings).normalizeVision(base64, "image/png", stepId));
              if (!outcome) {
                notice.hide();
                new obsidian.Notice("Free tier exhausted. Add a Gemini or Groq API key in Settings, or try again later.");
                return;
              }
              normalized = outcome.result;
              excalidrawVisionLabel = outcome.label;
            } else if (!this.settings.imageFallbackEnabled) {
              normalized = await getAIClient(model, this.settings).normalizeVision(base64, "image/png", model);
            } else {
              const outcome = await runFreeTierFallback(IMAGE_FREE_TIER_CHAIN, this.settings, (stepId) => getAIClient(stepId, this.settings).normalizeVision(base64, "image/png", stepId));
              if (!outcome) {
                normalized = await getAIClient(model, this.settings).normalizeVision(base64, "image/png", model);
              } else {
                normalized = outcome.result;
                excalidrawVisionLabel = outcome.label;
              }
            }
            notice.hide();
            if (!normalized) {
              new obsidian.Notice("AI returned empty response.");
              return;
            }
            await this.createCompanionNote(file, normalized, excalidrawVisionLabel);
            return;
          }
        }
        let effectiveLabel = label;
        if (model === "auto-free") {
          const outcome = await runFreeTierFallback(TEXT_FREE_TIER_CHAIN, this.settings, (stepId) => getAIClient(stepId, this.settings).normalize(content, stepId));
          if (!outcome) {
            notice.hide();
            new obsidian.Notice("Free tier exhausted. Add a Gemini or Groq API key in Settings, or try again later.");
            return;
          }
          normalized = outcome.result;
          effectiveLabel = outcome.label;
        } else {
          const client = getAIClient(model, this.settings);
          normalized = await client.normalize(content, model);
        }
        notice.hide();
        if (!normalized) {
          new obsidian.Notice("AI returned empty response.");
          return;
        }
        const cleaned = normalized.replace(/^## Context\s*\nNo additional context\.\s*\n*/m, "");
        const final = this.settings.backupEnabled ? `> [!note]- Original (backup)
${content.split("\n").map((l) => "> " + l).join("\n")}

` + cleaned : cleaned;
        await this.app.vault.modify(file, final);
        this._lastNormalizeInfo = effectiveLabel;
        new obsidian.Notice(`\u2714 Note normalized \u2014 via ${effectiveLabel}.`);
        return;
      }
      if (ext === "excalidraw") {
        const extracted = parseExcalidraw(await this.app.vault.read(file));
        if (!extracted) {
          notice.hide();
          new obsidian.Notice("No text elements found in Excalidraw file.");
          return;
        }
        let excalidrawLabel = "Gemini Lite";
        if (geminiKey) {
          try {
            normalized = await new GeminiAPI(geminiKey).normalize(extracted, "gemini-3.1-flash-lite");
          } catch (e) {
            if (!claudeKey) throw e;
            new obsidian.Notice("Gemini unavailable \u2014 trying Haiku\u2026");
            normalized = await new ClaudeAPI(claudeKey).normalize(extracted, "claude-haiku-4-5-20251001");
            excalidrawLabel = "Haiku";
          }
        } else {
          normalized = await new ClaudeAPI(claudeKey).normalize(extracted, "claude-haiku-4-5-20251001");
          excalidrawLabel = "Haiku";
        }
        await this.createCompanionNote(file, normalized, excalidrawLabel);
        return;
      }
      if (ext === "canvas") {
        const extracted = parseCanvas(await this.app.vault.read(file));
        if (!extracted) {
          notice.hide();
          new obsidian.Notice("No text content found in Canvas file.");
          return;
        }
        let canvasLabel = "Gemini Lite";
        if (geminiKey) {
          try {
            normalized = await new GeminiAPI(geminiKey).normalize(extracted, "gemini-3.1-flash-lite");
          } catch (e) {
            if (!claudeKey) throw e;
            normalized = await new ClaudeAPI(claudeKey).normalize(extracted, "claude-haiku-4-5-20251001");
            canvasLabel = "Haiku";
          }
        } else {
          normalized = await new ClaudeAPI(claudeKey).normalize(extracted, "claude-haiku-4-5-20251001");
          canvasLabel = "Haiku";
        }
        await this.createCompanionNote(file, normalized, canvasLabel);
        return;
      }
      if (IMAGE_EXTENSIONS.includes(ext)) {
        const mimeType = mimeTypeFromExtension(ext);
        const base64 = await fileToBase64(this.app, file);
        if (model !== "auto-free" && !this.settings.imageFallbackEnabled && modelDef?.vision !== true) {
          notice.hide();
          new obsidian.Notice("Model doesn't support images. Select Gemini, Claude, or OpenAI.");
          return;
        }
        let imgLabel = label;
        if (model === "auto-free") {
          const outcome = await runFreeTierFallback(IMAGE_FREE_TIER_CHAIN, this.settings, (stepId) => getAIClient(stepId, this.settings).normalizeVision(base64, mimeType, stepId));
          if (!outcome) {
            notice.hide();
            new obsidian.Notice("Free tier exhausted. Add a Gemini or Groq API key in Settings, or try again later.");
            return;
          }
          normalized = outcome.result;
          imgLabel = outcome.label;
        } else if (!this.settings.imageFallbackEnabled) {
          normalized = await getAIClient(model, this.settings).normalizeVision(base64, mimeType, model);
        } else {
          const outcome = await runFreeTierFallback(IMAGE_FREE_TIER_CHAIN, this.settings, (stepId) => getAIClient(stepId, this.settings).normalizeVision(base64, mimeType, stepId));
          if (!outcome) {
            normalized = await getAIClient(model, this.settings).normalizeVision(base64, mimeType, model);
          } else {
            normalized = outcome.result;
            imgLabel = outcome.label;
          }
        }
        notice.hide();
        if (!normalized) {
          new obsidian.Notice("AI returned empty response.");
          return;
        }
        await this.createCompanionNote(file, normalized, imgLabel);
        return;
      }
      if (ext === "pdf") {
        const base64 = await fileToBase64(this.app, file);
        if (model !== "auto-free" && !this.settings.imageFallbackEnabled && modelDef?.vision !== true) {
          notice.hide();
          new obsidian.Notice("Model doesn't support images. Select Gemini, Claude, or OpenAI.");
          return;
        }
        // Claude needs its own normalizePdf() (document content block) \u2014
        // unlike Gemini, it can't take a PDF through normalizeVision().
        // Groq/OpenAI don't support PDF at all; their normalizeVision()
        // throws a clear error for it, surfaced below via apiErrorMessage.
        const callDirectModel = () => {
          const client = getAIClient(model, this.settings);
          return modelDef?.provider === "claude" ? client.normalizePdf(base64, model) : client.normalizeVision(base64, "application/pdf", model);
        };
        let pdfLabel = label;
        if (model === "auto-free") {
          // Qwen (3rd link) has no normalizePdf and explicitly rejects PDF
          // mime types in GroqAPI.normalizeVision() \u2014 that throw is caught
          // by runFreeTierFallback the same as any other failed step, so
          // reaching that link for a PDF just falls straight through to
          // the exhausted-chain notice below, matching the spec ("para PDF,
          // se chegar ao 3\u00ba elo, pular direto para o aviso de esgotado").
          const outcome = await runFreeTierFallback(IMAGE_FREE_TIER_CHAIN, this.settings, (stepId) => getAIClient(stepId, this.settings).normalizeVision(base64, "application/pdf", stepId));
          if (!outcome) {
            notice.hide();
            new obsidian.Notice("Free tier exhausted. Add a Gemini or Groq API key in Settings, or try again later.");
            return;
          }
          normalized = outcome.result;
          pdfLabel = outcome.label;
        } else if (!this.settings.imageFallbackEnabled) {
          normalized = await callDirectModel();
        } else {
          const outcome = await runFreeTierFallback(IMAGE_FREE_TIER_CHAIN, this.settings, (stepId) => getAIClient(stepId, this.settings).normalizeVision(base64, "application/pdf", stepId));
          if (!outcome) {
            normalized = await callDirectModel();
          } else {
            normalized = outcome.result;
            pdfLabel = outcome.label;
          }
        }
        notice.hide();
        if (!normalized) {
          new obsidian.Notice("AI returned empty response.");
          return;
        }
        await this.createCompanionNote(file, normalized, pdfLabel);
        return;
      }
      if (ext === "txt" || ext === "csv") {
        const raw = await this.app.vault.read(file);
        if (!raw.trim()) {
          notice.hide();
          new obsidian.Notice("File is empty.");
          return;
        }
        const truncated = raw.slice(0, 4e3);
        let txtLabel = "Gemini Lite";
        if (geminiKey) {
          try {
            normalized = await new GeminiAPI(geminiKey).normalize(truncated, "gemini-3.1-flash-lite");
          } catch (e) {
            if (!claudeKey) throw e;
            new obsidian.Notice("Gemini unavailable \u2014 trying Haiku\u2026");
            normalized = await new ClaudeAPI(claudeKey).normalize(truncated, "claude-haiku-4-5-20251001");
            txtLabel = "Haiku";
          }
        } else {
          normalized = await new ClaudeAPI(claudeKey).normalize(truncated, "claude-haiku-4-5-20251001");
          txtLabel = "Haiku";
        }
        notice.hide();
        if (!normalized) {
          new obsidian.Notice("AI returned empty response.");
          return;
        }
        await this.createCompanionNote(file, normalized, txtLabel);
        return;
      }
      notice.hide();
      new obsidian.Notice(`Normalize does not support .${ext} files.`);
    } catch (e) {
      notice.hide();
      new obsidian.Notice(apiErrorMessage(e, "AI"));
    }
  }
  async createCompanionNote(sourceFile, normalizedContent, label) {
    const folderPath = this.settings.normalizeOutputFolder || "Notes";
    if (!this.app.vault.getAbstractFileByPath(folderPath)) {
      await this.app.vault.createFolder(folderPath);
    }
    const baseName = sourceFile.basename;
    const notePath = `${folderPath}/${baseName}.md`;
    const existing = this.app.vault.getAbstractFileByPath(notePath);
    if (existing) {
      const confirmed = await new Promise((resolve) => {
        const modal = new CuModal(this.app);
        modal.contentEl.createEl("h3", { text: "Note already exists", cls: "cu-modal-title" });
        modal.contentEl.createEl("p", { text: `${notePath} already exists. Replace it or open the existing note?`, cls: "cu-hint" });
        const btnRow = modal.contentEl.createEl("div", { cls: "cu-modal-btn-row" });
        btnRow.createEl("button", { text: "Open existing", cls: "cu-btn-text-secondary" }).addEventListener("click", () => {
          modal.close();
          resolve("open");
        });
        btnRow.createEl("button", { text: "Replace", cls: "cu-btn-text-primary" }).addEventListener("click", () => {
          modal.close();
          resolve("replace");
        });
        modal.open();
      });
      if (confirmed === "open") {
        await this.app.workspace.getLeaf(false).openFile(existing);
        return;
      }
      const embedLink = `![[${sourceFile.name}]]

`;
      await this.app.vault.modify(existing, embedLink + normalizedContent);
      await this.app.workspace.getLeaf(false).openFile(existing);
      this._lastNormalizeInfo = label;
      new obsidian.Notice(`\u2714 Note updated: ${notePath} \u2014 via ${label}.`);
    } else {
      const embedLink = `![[${sourceFile.name}]]

`;
      const newFile = await this.app.vault.create(notePath, embedLink + normalizedContent);
      await this.app.workspace.getLeaf(false).openFile(newFile);
      this._lastNormalizeInfo = label;
      new obsidian.Notice(`\u2714 Note created: ${notePath} \u2014 via ${label}`);
    }
  }
  async cmdSendTasks(triggerEl = null) {
    if (!this.guardApiKey()) return;
    const file = this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") {
      new obsidian.Notice("Open a markdown note first.");
      return;
    }
    const content = await this.app.vault.read(file);
    const tasks = parseTasksSection(content);
    if (!tasks.length) {
      new obsidian.Notice("No tasks found under ## Tasks in this note.");
      return;
    }
    new SendContextModal(this.app, this.api, this.settings, async (ctx) => {
      this.settings.defaultWorkspaceId = ctx.workspaceId;
      this.settings.defaultWorkspaceName = ctx.workspaceName;
      this.settings.defaultSpaceId = ctx.spaceId;
      this.settings.defaultSpaceName = ctx.spaceName;
      this.settings.defaultFolderId = ctx.folderId || "";
      this.settings.defaultFolderName = ctx.folderName || "";
      this.settings.defaultListId = ctx.listId || "";
      this.settings.defaultListName = ctx.listName || "";
      await this.saveSettings();
      const listId = ctx.listId;
      if (!listId) {
        new obsidian.Notice("No list selected.");
        return;
      }
      const notice = new obsidian.Notice(`Sending ${tasks.length} task(s)\u2026`, 0);
      let created = 0, skipped = 0, errors = 0;
      const existing = (await this.api.getTasksFromList(listId)).map((t) => t.name.toLowerCase());
      for (const task of tasks) {
        if (existing.includes(task.name.toLowerCase())) {
          skipped++;
          continue;
        }
        try {
          const body = { name: task.name };
          if (task.priority && task.priority > 0) body.priority = task.priority;
          if (this.settings.dueDatesEnabled && task.due) {
            const ts = parseDueDate(task.due);
            if (ts) body.due_date = ts;
          }
          const ct = await this.api.createTask(listId, body);
          if (this.settings.commentsEnabled && task.comment) await this.api.addComment(ct.id, task.comment);
          for (const sub of task.subtasks) {
            const sb = { name: sub.name, parent: ct.id };
            if (sub.priority && sub.priority > 0) sb.priority = sub.priority;
            if (this.settings.dueDatesEnabled && sub.due) {
              const ts = parseDueDate(sub.due);
              if (ts) sb.due_date = ts;
            }
            const cs = await this.api.createTask(listId, sb);
            if (this.settings.commentsEnabled && sub.comment) await this.api.addComment(cs.id, sub.comment);
          }
          created++;
        } catch (e) {
          console.error(`Failed: ${task.name}`, e);
          errors++;
        }
      }
      notice.hide();
      const parts = [];
      if (created) parts.push(`${created} sent`);
      if (skipped) parts.push(`${skipped} skipped (duplicate)`);
      if (errors) parts.push(`${errors} failed`);
      new obsidian.Notice(`\u2714 ${parts.join(", ")}`);
    }, "send")[triggerEl ? "openNear" : "open"](triggerEl);
  }
  async cmdNewTask(defaultName = "", triggerEl = null) {
    if (!this.guardApiKey()) return;
    const listId = this.getActiveListId();
    if (!listId) {
      new obsidian.Notice("No list in context. Set context first.");
      return;
    }
    new TaskFormModal(this.app, "New Task", defaultName, async ({ name, dueDate, priority, comment }) => {
      try {
        const body = { name };
        if (priority > 0) body.priority = priority;
        if (dueDate) body.due_date = dueDate;
        const task = await this.api.createTask(listId, body);
        if (comment) await this.api.addComment(task.id, comment);
        new obsidian.Notice(`\u2714 Task created: ${task.name}`);
        this.writeTaskLinkToNote(task, { dueDate, priority, comment }, false);
      } catch (e) {
        new obsidian.Notice(apiErrorMessage(e, "ClickUp"));
      }
    })[triggerEl ? "openNear" : "open"](triggerEl);
  }
  async cmdNewSubtask(triggerEl = null) {
    if (!this.guardApiKey()) return;
    const listId = this.getActiveListId();
    if (!listId) {
      new obsidian.Notice("No list in context. Set context first.");
      return;
    }
    try {
      const tasks = await this.api.getTasksFromList(listId);
      if (!tasks.length) {
        new obsidian.Notice("No tasks in this list.");
        return;
      }
      new PickerModal(this.app, "Select Parent Task", tasks, (parentTask) => {
        new TaskFormModal(this.app, `Subtask of: ${parentTask.name}`, "", async ({ name, dueDate, priority, comment }) => {
          try {
            const body = { name, parent: parentTask.id };
            if (priority > 0) body.priority = priority;
            if (dueDate) body.due_date = dueDate;
            const subtask = await this.api.createTask(listId, body);
            if (comment) await this.api.addComment(subtask.id, comment);
            new obsidian.Notice(`\u2714 Subtask created: ${subtask.name}`);
            this.writeTaskLinkToNote(subtask, { dueDate, priority, comment }, true);
          } catch (e) {
            new obsidian.Notice(apiErrorMessage(e, "ClickUp"));
          }
        })[triggerEl ? "openNear" : "open"](triggerEl);
      })[triggerEl ? "openNear" : "open"](triggerEl);
    } catch (e) {
      new obsidian.Notice(apiErrorMessage(e, "ClickUp"));
    }
  }
  cmdTaskFromSelection(triggerEl = null) {
    const ed = this.app.workspace.activeEditor?.editor;
    const sel = (ed ? ed.getSelection().trim() : "") || this._lastEditorSelection || "";
    if (!sel) {
      new obsidian.Notice("Select some text first.");
      return;
    }
    this._lastEditorSelection = "";
    this.cmdNewTask(sel, triggerEl);
  }
  async writeTaskLinkToNote(task, taskMeta = {}, isSubtask = false) {
    const file = this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") return;
    try {
      const content = await this.app.vault.read(file);
      let taskLine = `- [ ] ${task.name}`;
      if (taskMeta.dueDate) {
        const d = new Date(taskMeta.dueDate);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        taskLine += ` <!-- due: ${yyyy}-${mm}-${dd} -->`;
      }
      if (taskMeta.priority && taskMeta.priority > 0) {
        taskLine += ` <!-- priority: ${taskMeta.priority} -->`;
      }
      if (taskMeta.comment) {
        taskLine += ` <!-- comment: ${taskMeta.comment} -->`;
      }
      const indent = isSubtask ? "  " : "";
      const entry = `${indent}${taskLine}`;
      let newContent;
      if (content.includes("## Tasks")) {
        newContent = content.replace(
          /(## Tasks[\s\S]*?)(\n##\s|$)/,
          (match, tasksBlock, after) => `${tasksBlock}\n${entry}${after}`
        );
      } else {
        newContent = content.trimEnd() + `\n\n## Tasks\n${entry}\n`;
      }
      await this.app.vault.modify(file, newContent);
    } catch (e) {
      console.warn("Could not write task link:", e);
    }
  }
};
module.exports = ClickUpPlugin2;
