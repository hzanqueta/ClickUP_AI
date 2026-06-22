// src/chat-context.js
'use strict';

var obsidian = require("obsidian");
var { CuModal } = require('./modals');
var { parseCanvas, parseExcalidraw } = require('./helpers');
var TEXT_EXTENSIONS = new Set(["md", "txt", "csv", "json", "yaml", "yml", "xml", "html", "htm", "js", "jsx", "ts", "tsx", "css", "scss", "py", "java", "c", "cc", "cpp", "h", "hpp", "sql", "log", "canvas", "excalidraw"]);
function chatId() {
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
function visibleVaultPath(path) {
  return !String(path || "").split("/").some((part) => part.startsWith("."));
}
function cleanTitle(text) {
  return String(text || "New chat").replace(/\s+/g, " ").trim().slice(0, 72) || "New chat";
}
function escapeYaml(value) {
  return JSON.stringify(String(value || ""));
}
function bytesToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 32768;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
}
function encodeData(value) {
  return bytesToBase64(new TextEncoder().encode(JSON.stringify(value)).buffer);
}
function decodeData(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes));
}
function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
function attachmentMetadata(att) {
  return { id: att.id, name: att.name, size: att.size, mimeType: att.mimeType, kind: att.kind };
}
var ChatStore = class {
  constructor(plugin) {
    this.plugin = plugin;
  }
  get folder() {
    return this.plugin.settings.chatHistoryFolder || "ClickUp/Chat History";
  }
  createSession(activeFile = null, model = "") {
    const now = new Date().toISOString();
    const contexts = [];
    if (activeFile?.extension === "md" && visibleVaultPath(activeFile.path)) {
      contexts.push({ id: `note:${activeFile.path}`, type: "note", path: activeFile.path, label: activeFile.basename });
    }
    return { id: chatId(), title: "New chat", created: now, updated: now, model, contexts, messages: [], filePath: "" };
  }
  async ensureFolder() {
    const parts = this.folder.split("/").filter(Boolean);
    let current = "";
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      if (!this.plugin.app.vault.getAbstractFileByPath(current)) {
        try { await this.plugin.app.vault.createFolder(current); } catch (e) {}
      }
    }
  }
  _serializable(session) {
    return {
      id: session.id,
      title: session.title,
      created: session.created,
      updated: session.updated,
      model: session.model || "",
      contexts: session.contexts || [],
      messages: (session.messages || []).map((m) => ({
        role: m.role,
        text: m.text || "",
        created: m.created || "",
        attachments: (m.attachments || []).map(attachmentMetadata)
      }))
    };
  }
  _markdown(session) {
    const data = this._serializable(session);
    const transcript = data.messages.map((m) => {
      const role = m.role === "model" ? "Assistant" : "User";
      const files = m.attachments?.length ? `\n\n> Attachments: ${m.attachments.map((a) => a.name).join(", ")}` : "";
      return `## ${role}\n\n${m.text || ""}${files}`;
    }).join("\n\n---\n\n");
    return `---\ntype: clickup-ai-chat\nid: ${escapeYaml(data.id)}\ntitle: ${escapeYaml(data.title)}\ncreated: ${escapeYaml(data.created)}\nupdated: ${escapeYaml(data.updated)}\nmodel: ${escapeYaml(data.model)}\n---\n\n# ${data.title}\n\n${transcript || "_Empty conversation_"}\n\n<!-- clickup-chat-data:${encodeData(data)} -->\n`;
  }
  async save(session, force = false) {
    if (!force && !this.plugin.settings.chatAutosave) return session;
    await this.ensureFolder();
    session.updated = new Date().toISOString();
    if (!session.filePath) session.filePath = `${this.folder}/${session.id}.md`;
    const content = this._markdown(session);
    const existing = this.plugin.app.vault.getAbstractFileByPath(session.filePath);
    if (existing instanceof obsidian.TFile) await this.plugin.app.vault.modify(existing, content);
    else await this.plugin.app.vault.create(session.filePath, content);
    return session;
  }
  async load(path) {
    const file = this.plugin.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof obsidian.TFile)) throw new Error("Chat file not found.");
    const raw = await this.plugin.app.vault.read(file);
    const match = raw.match(/<!-- clickup-chat-data:([A-Za-z0-9+/=]+) -->/);
    if (!match) throw new Error("This file is not a valid ClickUp AI chat.");
    const data = decodeData(match[1]);
    data.filePath = path;
    data.messages = data.messages || [];
    data.contexts = data.contexts || [];
    return data;
  }
  async list() {
    const prefix = `${this.folder}/`;
    const files = this.plugin.app.vault.getFiles().filter((f) => f.extension === "md" && f.path.startsWith(prefix));
    const sessions = [];
    for (const file of files) {
      try { sessions.push(await this.load(file.path)); } catch (e) {}
    }
    return sessions.sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
  }
  async remove(session) {
    if (!session?.filePath) return;
    const file = this.plugin.app.vault.getAbstractFileByPath(session.filePath);
    if (file) await this.plugin.app.vault.trash(file, true);
  }
};
async function fetchWebContext(url) {
  let normalized;
  try {
    normalized = new URL(url.trim());
  } catch (e) {
    throw new Error("Enter a valid URL.");
  }
  if (!["http:", "https:"].includes(normalized.protocol)) throw new Error("Only http:// and https:// URLs are supported.");
  const response = obsidian.requestUrl ? await obsidian.requestUrl({ url: normalized.href, method: "GET" }) : { text: await (await fetch(normalized.href)).text() };
  const html = response.text || "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,style,noscript,svg,nav,footer,form").forEach((el) => el.remove());
  const title = cleanTitle(doc.querySelector("title")?.textContent || normalized.hostname);
  const text = String(doc.body?.innerText || doc.body?.textContent || html).replace(/\n{3,}/g, "\n\n").replace(/[ \t]+/g, " ").trim();
  if (!text) throw new Error("No readable text was found on this page.");
  return { id: `web:${normalized.href}`, type: "web", url: normalized.href, label: title, text: text.slice(0, 5e4) };
}
function collectFolderFiles(folder, output = []) {
  if (!folder?.children) return output;
  folder.children.forEach((child) => {
    if (!visibleVaultPath(child.path)) return;
    if (child instanceof obsidian.TFolder) collectFolderFiles(child, output);
    else if (child instanceof obsidian.TFile && TEXT_EXTENSIONS.has(child.extension?.toLowerCase())) output.push(child);
  });
  return output;
}
async function buildContextText(app, contexts) {
  const chunks = [];
  let total = 0;
  const MAX_TOTAL = 7e4;
  const append = (label, text) => {
    if (!text || total >= MAX_TOTAL) return;
    const remaining = MAX_TOTAL - total;
    const clipped = String(text).slice(0, remaining);
    chunks.push(`--- ${label} ---\n${clipped}`);
    total += clipped.length;
  };
  for (const ctx of contexts || []) {
    if (total >= MAX_TOTAL) break;
    if (ctx.type === "web") {
      append(`WEB: ${ctx.label || ctx.url}\nURL: ${ctx.url}`, ctx.text || "");
      continue;
    }
    if (ctx.type === "note") {
      const file = app.vault.getAbstractFileByPath(ctx.path);
      if (file instanceof obsidian.TFile) append(`NOTE: ${ctx.path}`, await app.vault.read(file));
      continue;
    }
    if (ctx.type === "folder") {
      const folder = app.vault.getAbstractFileByPath(ctx.path);
      if (!(folder instanceof obsidian.TFolder)) continue;
      const files = collectFolderFiles(folder).slice(0, 40);
      for (const file of files) {
        if (total >= MAX_TOTAL) break;
        let raw = await app.vault.read(file);
        if (file.extension === "canvas") raw = parseCanvas(raw) || raw;
        if (file.extension === "excalidraw") raw = parseExcalidraw(raw) || raw;
        append(`FOLDER ${ctx.path} / FILE: ${file.path}`, raw.slice(0, 1.2e4));
      }
    }
  }
  return chunks.join("\n\n");
}
// Shared ZIP reader for extractDocx/extractXlsx/extractZip — .docx/.xlsx/.zip
// are all ZIP containers. Prefers window.fflate.unzipSync (already bundled
// with Obsidian, handles DEFLATE/STORED and central-directory edge cases
// correctly) and falls back to a minimal local-file-header scan + native
// DecompressionStream("deflate-raw") when fflate isn't available. Returns
// a { filename: Uint8Array } map, or null if nothing could be read.
async function unzipEntries(buffer) {
  try {
    const bytes = new Uint8Array(buffer);
    if (window.fflate?.unzipSync) return window.fflate.unzipSync(bytes);
    const entries = {};
    const dec = new TextDecoder();
    let offset = 0;
    while (offset < bytes.length - 4) {
      if (bytes[offset] === 0x50 && bytes[offset + 1] === 0x4b && bytes[offset + 2] === 0x03 && bytes[offset + 3] === 0x04) {
        const method = bytes[offset + 8] | (bytes[offset + 9] << 8);
        const compSize = bytes[offset + 18] | (bytes[offset + 19] << 8) | (bytes[offset + 20] << 16) | (bytes[offset + 21] << 24);
        const nameLen = bytes[offset + 26] | (bytes[offset + 27] << 8);
        const extraLen = bytes[offset + 28] | (bytes[offset + 29] << 8);
        const nameStart = offset + 30;
        const name = dec.decode(bytes.subarray(nameStart, nameStart + nameLen));
        const dataStart = nameStart + nameLen + extraLen;
        const raw = bytes.subarray(dataStart, dataStart + compSize);
        if (!name.endsWith("/") && compSize > 0) {
          if (method === 0) {
            entries[name] = raw;
          } else if (method === 8 && typeof DecompressionStream !== "undefined") {
            const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
            entries[name] = new Uint8Array(await new Response(stream).arrayBuffer());
          }
        }
        offset = dataStart + compSize;
      } else {
        offset++;
      }
    }
    return entries;
  } catch (e) {
    return null;
  }
}
function decodeXmlEntities(str) {
  return str.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&amp;/g, "&");
}
async function extractDocx(buffer) {
  try {
    const entries = await unzipEntries(buffer);
    const docXml = entries?.["word/document.xml"];
    if (!docXml) return null;
    const xml = new TextDecoder().decode(docXml);
    const paragraphs = xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || [];
    const lines = paragraphs.map((p) => {
      const runs = p.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
      return runs.map((r) => decodeXmlEntities(r.replace(/<w:t[^>]*>/, "").replace(/<\/w:t>/, ""))).join(" ");
    });
    const text = lines.join("\n").trim();
    return text ? text.slice(0, 8e4) : null;
  } catch (e) {
    return null;
  }
}
async function extractXlsx(buffer) {
  try {
    const entries = await unzipEntries(buffer);
    if (!entries) return null;
    let sharedStrings = [];
    const sharedXml = entries["xl/sharedStrings.xml"];
    if (sharedXml) {
      const xml = new TextDecoder().decode(sharedXml);
      const items = xml.match(/<si[ >][\s\S]*?<\/si>/g) || [];
      sharedStrings = items.map((si) => {
        const runs = si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || [];
        return runs.map((r) => decodeXmlEntities(r.replace(/<t[^>]*>/, "").replace(/<\/t>/, ""))).join("");
      });
    }
    const sheetNames = Object.keys(entries).filter((n) => /^xl\/worksheets\/.+\.xml$/i.test(n)).sort();
    if (!sheetNames.length) return null;
    const blocks = sheetNames.map((name, idx) => {
      const xml = new TextDecoder().decode(entries[name]);
      const rows = xml.match(/<row[ >][\s\S]*?<\/row>/g) || [];
      const lines = rows.map((row) => {
        const cells = row.match(/<c[ >][\s\S]*?<\/c>|<c[^>]*\/>/g) || [];
        return cells.map((cell) => {
          const v = cell.match(/<v>([\s\S]*?)<\/v>/);
          if (!v) return "";
          return /t="s"/.test(cell) ? sharedStrings[parseInt(v[1], 10)] ?? "" : v[1];
        }).join("\t");
      });
      return `Sheet${idx + 1}:\n${lines.join("\n")}`;
    });
    const text = blocks.join("\n\n").trim();
    return text ? text.slice(0, 8e4) : null;
  } catch (e) {
    return null;
  }
}
async function extractZip(buffer) {
  try {
    const entries = await unzipEntries(buffer);
    if (!entries) return null;
    const textExts = ["md", "txt", "csv", "json", "yaml", "yml", "xml", "html", "htm", "js", "ts", "py", "css", "log", "sql"];
    let out = "";
    for (const name of Object.keys(entries)) {
      const bytes = entries[name];
      const ext = name.split(".").pop()?.toLowerCase() || "";
      out += textExts.includes(ext)
        ? `--- ${name} ---\n${new TextDecoder().decode(bytes).slice(0, 2e3)}\n\n`
        : `--- ${name} --- (${formatBytes(bytes.byteLength)})\n\n`;
      if (out.length >= 8e4) break;
    }
    const text = out.trim();
    return text ? text.slice(0, 8e4) : null;
  } catch (e) {
    return null;
  }
}
async function readExternalFile(file) {
  const max = 20 * 1024 * 1024;
  if (file.size > max) throw new Error(`${file.name} is larger than 20 MB.`);
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const mimeType = file.type || ({ pdf: "application/pdf", md: "text/markdown", txt: "text/plain", csv: "text/csv", json: "application/json", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" }[ext] || "application/octet-stream");
  const id = `file:${Date.now()}:${Math.random().toString(36).slice(2)}`;
  if (["docx", "doc"].includes(ext)) {
    const extracted = await extractDocx(await file.arrayBuffer());
    if (extracted) return { id, name: file.name, size: file.size, mimeType, kind: "text", text: extracted };
  }
  if (["xlsx", "xls"].includes(ext)) {
    const buf = await file.arrayBuffer();
    const extracted = await extractXlsx(buf);
    if (extracted) return { id, name: file.name, size: file.size, mimeType, kind: "text", text: extracted };
    // Extraction failed — never send xlsx as binary (all providers reject the MIME type).
    // Last resort: surface a clear error so the user knows what happened.
    throw new Error(`Could not extract content from ${file.name}. Try saving it as .csv or .pdf first.`);
  }
  if (ext === "zip") {
    const extracted = await extractZip(await file.arrayBuffer());
    if (extracted) return { id, name: file.name, size: file.size, mimeType, kind: "text", text: extracted };
  }
  const textLike = mimeType.startsWith("text/") || ["md", "txt", "csv", "json", "yaml", "yml", "xml", "html", "htm", "js", "ts", "py", "css", "log", "sql"].includes(ext);
  const result = { id, name: file.name, size: file.size, mimeType, kind: textLike ? "text" : mimeType.startsWith("image/") ? "image" : mimeType === "application/pdf" ? "pdf" : "binary" };
  if (textLike) result.text = (await file.text()).slice(0, 8e4);
  else result.data = bytesToBase64(await file.arrayBuffer());
  return result;
}
function appendPopoverIcon(el, name) {
  const icons = {
    note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h6"/>',
    folder: '<path d="M3 5a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    web: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20"/><path d="M12 2a15 15 0 0 0 0 20"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>'
  };
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = icons[name] || icons.file;
  el.appendChild(svg);
}
var CompactMenuPopover = class {
  constructor(triggerEl, title, items, onSelect) {
    this.triggerEl = triggerEl;
    this.title = title;
    this.items = items;
    this.onSelect = onSelect;
  }
  open() {
    this.close();
    const pop = document.createElement("div");
    pop.className = "cu-context-popover";
    const title = document.createElement("div");
    title.className = "cu-context-popover-title";
    title.textContent = this.title;
    pop.appendChild(title);
    this.items.forEach((item) => {
      const button = document.createElement("button");
      button.className = "cu-context-popover-item";
      button.type = "button";
      const icon = document.createElement("span");
      icon.className = "cu-context-popover-icon";
      appendPopoverIcon(icon, item.icon);
      const copy = document.createElement("span");
      const strong = document.createElement("strong");
      strong.textContent = item.label;
      const small = document.createElement("small");
      small.textContent = item.desc;
      copy.append(strong, small);
      button.append(icon, copy);
      button.addEventListener("click", () => { this.close(); this.onSelect(item.id); });
      pop.appendChild(button);
    });
    document.body.appendChild(pop);
    this.el = pop;
    const rect = this.triggerEl.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    const left = Math.max(10, Math.min(rect.left, window.innerWidth - pr.width - 10));
    let top = rect.top - pr.height - 6;
    if (top < 10) top = Math.min(window.innerHeight - pr.height - 10, rect.bottom + 6);
    Object.assign(pop.style, { left: `${left}px`, top: `${top}px` });
    this._outside = (e) => { if (!pop.contains(e.target) && !this.triggerEl.contains(e.target)) this.close(); };
    this._key = (e) => { if (e.key === "Escape") this.close(); };
    setTimeout(() => document.addEventListener("pointerdown", this._outside), 0);
    document.addEventListener("keydown", this._key);
  }
  close() {
    if (this._outside) document.removeEventListener("pointerdown", this._outside);
    if (this._key) document.removeEventListener("keydown", this._key);
    this.el?.remove();
    this.el = null;
  }
};
var ContextMenuPopover = class extends CompactMenuPopover {
  constructor(triggerEl, onSelect) {
    super(triggerEl, "Add context", [
      { id: "note", icon: "note", label: "Note", desc: "Choose one or more notes" },
      { id: "folder", icon: "folder", label: "Folder", desc: "Use readable files in a vault folder" },
      { id: "web", icon: "web", label: "Web", desc: "Add a web page URL" }
    ], onSelect);
  }
};
var AttachMenuPopover = class extends CompactMenuPopover {
  constructor(triggerEl, onSelect, showCamera = true) {
    const items = [];
    if (showCamera) items.push({ id: "camera", icon: "camera", label: "Take Photo", desc: "Use the device camera" });
    items.push(
      { id: "library", icon: "image", label: "Photo Library", desc: "Choose one or more images" },
      { id: "file", icon: "file", label: "Choose File", desc: "Select any supported file" }
    );
    super(triggerEl, "Attach", items, onSelect);
  }
};
var VaultNotePickerModal = class extends CuModal {
  constructor(app, selectedPaths, onSubmit) {
    super(app);
    this.selected = new Set(selectedPaths || []);
    this.onSubmit = onSubmit;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: "Add notes to context", cls: "cu-modal-title" });
    const input = contentEl.createEl("input", { type: "search", placeholder: "Search notes…", cls: "cu-search-input" });
    const list = contentEl.createEl("div", { cls: "cu-context-picker-list" });
    const files = this.app.vault.getMarkdownFiles().filter((f) => visibleVaultPath(f.path)).sort((a, b) => a.path.localeCompare(b.path));
    const render = () => {
      list.empty();
      const q = input.value.trim().toLowerCase();
      files.filter((f) => !q || f.path.toLowerCase().includes(q)).slice(0, 250).forEach((file) => {
        const row = list.createEl("label", { cls: "cu-context-picker-row" });
        const cb = row.createEl("input", { type: "checkbox" });
        cb.checked = this.selected.has(file.path);
        const copy = row.createEl("span");
        copy.createEl("strong", { text: file.basename });
        copy.createEl("small", { text: file.parent?.path || "/" });
        cb.addEventListener("change", () => cb.checked ? this.selected.add(file.path) : this.selected.delete(file.path));
      });
    };
    input.addEventListener("input", render);
    render();
    const actions = contentEl.createEl("div", { cls: "cu-modal-btn-row" });
    actions.createEl("button", { text: "Cancel", cls: "cu-btn-text-secondary" }).onclick = () => this.close();
    actions.createEl("button", { text: "Add selected", cls: "cu-btn-text-primary" }).onclick = () => {
      const paths = [...this.selected];
      this.close();
      this.onSubmit(paths);
    };
    setTimeout(() => input.focus(), 50);
  }
  onClose() {
    this.contentEl.empty();
  }
};
var VaultFolderPickerModal = class extends CuModal {
  constructor(app, onSubmit) {
    super(app);
    this.onSubmit = onSubmit;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: "Add vault folder", cls: "cu-modal-title" });
    const input = contentEl.createEl("input", { type: "search", placeholder: "Search folders…", cls: "cu-search-input" });
    const list = contentEl.createEl("div", { cls: "cu-context-picker-list" });
    const folders = [];
    const walk = (folder) => {
      (folder.children || []).forEach((child) => {
        if (!visibleVaultPath(child.path)) return;
        if (child instanceof obsidian.TFolder) {
          folders.push(child);
          walk(child);
        }
      });
    };
    walk(this.app.vault.getRoot());
    folders.sort((a, b) => a.path.localeCompare(b.path));
    const render = () => {
      list.empty();
      const q = input.value.trim().toLowerCase();
      folders.filter((f) => !q || f.path.toLowerCase().includes(q)).slice(0, 250).forEach((folder) => {
        const row = list.createEl("button", { cls: "cu-context-picker-button" });
        row.createEl("span", { text: "▱", cls: "cu-context-picker-symbol" });
        const copy = row.createEl("span");
        copy.createEl("strong", { text: folder.name });
        copy.createEl("small", { text: folder.parent?.path || "/" });
        row.onclick = () => {
          this.close();
          this.onSubmit(folder.path);
        };
      });
    };
    input.addEventListener("input", render);
    render();
    setTimeout(() => input.focus(), 50);
  }
  onClose() {
    this.contentEl.empty();
  }
};
var WebContextModal = class extends CuModal {
  constructor(app, onSubmit) {
    super(app);
    this.onSubmit = onSubmit;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: "Add web context", cls: "cu-modal-title" });
    contentEl.createEl("p", { text: "The readable page content will remain attached to this conversation.", cls: "cu-hint" });
    const input = contentEl.createEl("input", { type: "url", placeholder: "https://example.com/article", cls: "cu-input" });
    const actions = contentEl.createEl("div", { cls: "cu-modal-btn-row" });
    actions.createEl("button", { text: "Cancel", cls: "cu-btn-text-secondary" }).onclick = () => this.close();
    const add = actions.createEl("button", { text: "Add", cls: "cu-btn-text-primary" });
    const submit = () => {
      const url = input.value.trim();
      if (!url) {
        new obsidian.Notice("Enter a URL.");
        return;
      }
      this.close();
      this.onSubmit(url);
    };
    add.onclick = submit;
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submit();
    });
    setTimeout(() => input.focus(), 50);
  }
  onClose() {
    this.contentEl.empty();
  }
};
module.exports = { ChatStore, ContextMenuPopover, AttachMenuPopover, VaultNotePickerModal, VaultFolderPickerModal, WebContextModal, fetchWebContext, buildContextText, readExternalFile, formatBytes };
