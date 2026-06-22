"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// src/constants.js
var require_constants = __commonJS({
  "src/constants.js"(exports2, module2) {
    "use strict";
    var BASE_URL = "https://api.clickup.com/api/v2";
    var VIEW_TYPE = "clickup-sidebar";
    var PRIORITY_OPTIONS = [
      { label: "No Priority", value: "0" },
      { label: "Urgent", value: "1" },
      { label: "High", value: "2" },
      { label: "Normal", value: "3" },
      { label: "Low", value: "4" }
    ];
    var DEFAULT_SETTINGS = {
      apiKey: "",
      defaultWorkspaceId: "",
      defaultWorkspaceName: "",
      defaultSpaceId: "",
      defaultSpaceName: "",
      defaultFolderId: "",
      defaultFolderName: "",
      defaultListId: "",
      defaultListName: "",
      backupEnabled: false,
      dueDatesEnabled: true,
      commentsEnabled: true,
      geminiApiKey: "",
      claudeApiKey: "",
      groqApiKey: "",
      openaiApiKey: "",
      defaultNormalizeModel: "gemini-3.1-flash-lite",
      defaultChatModel: "openai/gpt-oss-120b",
      normalizeOutputFolder: "Notes",
      chatTemperature: 0.7,
      chatTopP: 0.95,
      chatTopK: 40,
      chatMaxTokens: 2048,
      chatSystemPrompt: "",
      disableBuiltinSystemPrompt: false,
      chatHistoryFolder: "ClickUp/Chat History",
      chatAutosave: true,
      imageFallbackEnabled: true
    };
    var NORMALIZE_MODELS = [
      { id: "auto-free", label: "Automatic (Free Tier)", provider: "auto", free: true, vision: true, fast: false },
      { id: "gemini-3.1-flash-lite", label: "Gemini Lite", provider: "gemini", free: true, vision: true, fast: true },
      { id: "gemini-3.5-flash", label: "Gemini Flash", provider: "gemini", free: true, vision: true, fast: false },
      { id: "openai/gpt-oss-120b", label: "Groq GPT-OSS", provider: "groq", free: true, vision: false, fast: false },
      { id: "qwen/qwen3.6-27b", label: "Groq Qwen", provider: "groq", free: true, vision: true, fast: false },
      { id: "claude-haiku-4-5-20251001", label: "Haiku", provider: "claude", free: false, vision: true, fast: true },
      { id: "claude-sonnet-4-6", label: "Sonnet", provider: "claude", free: false, vision: true, fast: false },
      { id: "gpt-5.4-mini", label: "GPT-5.4 mini", provider: "openai", free: false, vision: true, fast: true },
      { id: "gpt-5.4", label: "GPT-5.4", provider: "openai", free: false, vision: true, fast: false }
    ];
    var CHAT_MODELS = [
      { id: "auto-free", label: "Automatic (Free Tier)", provider: "auto", free: true, vision: true, fast: false },
      { id: "gemini-3.1-flash-lite", label: "Gemini Lite", provider: "gemini", free: true, vision: true, fast: true },
      { id: "gemini-3.5-flash", label: "Gemini Flash", provider: "gemini", free: true, vision: true, fast: false },
      { id: "openai/gpt-oss-120b", label: "Groq GPT-OSS", provider: "groq", free: true, vision: false, fast: false },
      { id: "qwen/qwen3.6-27b", label: "Groq Qwen", provider: "groq", free: true, vision: true, fast: false },
      { id: "claude-haiku-4-5-20251001", label: "Haiku", provider: "claude", free: false, vision: true, fast: true },
      { id: "claude-sonnet-4-6", label: "Sonnet", provider: "claude", free: false, vision: true, fast: false },
      { id: "gpt-5.4-mini", label: "GPT-5.4 mini", provider: "openai", free: false, vision: true, fast: true },
      { id: "gpt-5.4", label: "GPT-5.4", provider: "openai", free: false, vision: true, fast: false }
    ];
    function getAvailableModels(models, settings) {
      const skip = (m) => {
        if (m.provider === "gemini") return !settings.geminiApiKey;
        if (m.provider === "claude") return !settings.claudeApiKey;
        if (m.provider === "groq") return !settings.groqApiKey;
        if (m.provider === "openai") return !settings.openaiApiKey;
        if (m.provider === "auto") return !(settings.geminiApiKey || settings.groqApiKey);
        return false;
      };
      return models.filter((m) => !skip(m));
    }
    var SUPPORTED_NORMALIZE_EXTENSIONS = [
      "md",
      "excalidraw",
      "canvas",
      "png",
      "jpg",
      "jpeg",
      "webp",
      "pdf",
      "txt",
      "csv"
    ];
    module2.exports = {
      BASE_URL,
      VIEW_TYPE,
      PRIORITY_OPTIONS,
      DEFAULT_SETTINGS,
      NORMALIZE_MODELS,
      CHAT_MODELS,
      getAvailableModels,
      SUPPORTED_NORMALIZE_EXTENSIONS
    };
  }
});

// src/api-clickup.js
var require_api_clickup = __commonJS({
  "src/api-clickup.js"(exports2, module2) {
    "use strict";
    var { BASE_URL } = require_constants();
    function apiErrorMessage(err, service = "API") {
      const msg = err.message || "";
      if (msg.includes("503")) return `${service} unavailable (503) \u2014 try again in a few seconds.`;
      if (msg.includes("502") || msg.includes("504")) return `${service} gateway error \u2014 try again shortly.`;
      if (msg.includes("429")) return `${service} rate limit reached \u2014 wait a moment and retry.`;
      if (msg.includes("401") || msg.includes("403")) return `${service} authentication error \u2014 check your API key in Settings.`;
      if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) return `Network error \u2014 check your connection.`;
      return `${service} error: ${msg}`;
    }
    var ClickUpAPI = class {
      constructor(apiKey) {
        this.apiKey = apiKey;
      }
      async request(method, path, body = null) {
        const res = await fetch(`${BASE_URL}${path}`, {
          method,
          headers: { "Authorization": this.apiKey, "Content-Type": "application/json" },
          body: body ? JSON.stringify(body) : void 0
        });
        if (!res.ok) {
          const e = await res.text();
          throw new Error(`ClickUp API ${res.status}: ${e}`);
        }
        return res.json();
      }
      async getWorkspaces() {
        return (await this.request("GET", "/team")).teams;
      }
      async getSpaces(wsId) {
        return (await this.request("GET", `/team/${wsId}/space?archived=false`)).spaces;
      }
      async getFolders(spaceId) {
        return (await this.request("GET", `/space/${spaceId}/folder?archived=false`)).folders;
      }
      async getListsFromSpace(spaceId) {
        return (await this.request("GET", `/space/${spaceId}/list?archived=false`)).lists;
      }
      async getListsFromFolder(folderId) {
        return (await this.request("GET", `/folder/${folderId}/list?archived=false`)).lists;
      }
      async getList(listId) {
        return this.request("GET", `/list/${listId}`);
      }
      async getTasksFromList(listId) {
        return (await this.request("GET", `/list/${listId}/task?archived=false`)).tasks;
      }
      async createTask(listId, data) {
        return this.request("POST", `/list/${listId}/task`, data);
      }
      async createList(spaceId, folderId, name) {
        if (folderId) return this.request("POST", `/folder/${folderId}/list`, { name });
        return this.request("POST", `/space/${spaceId}/list`, { name });
      }
      async createFolder(spaceId, name) {
        return this.request("POST", `/space/${spaceId}/folder`, { name });
      }
      async addComment(taskId, text) {
        return this.request("POST", `/task/${taskId}/comment`, { comment_text: text });
      }
    };
    module2.exports = { ClickUpAPI, apiErrorMessage };
  }
});

// src/api-ai.js
var require_api_ai = __commonJS({
  "src/api-ai.js"(exports2, module2) {
    "use strict";
    var { NORMALIZE_MODELS, CHAT_MODELS } = require_constants();
    var GeminiAPI = class {
      constructor(apiKey) {
        this.apiKey = apiKey;
      }
      _url(model) {
        return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.apiKey}`;
      }
      async _post(model, body) {
        const res = await fetch(this._url(model), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
        if (!res.ok) {
          const e = await res.text();
          throw new Error(`Gemini API ${res.status}: ${e}`);
        }
        return await res.json();
      }
      async normalize(text, model = "gemini-3.1-flash-lite") {
        const prompt = `Rewrite the note below into the following format. Preserve all information exactly \u2014 do not add, remove, or interpret content. Replace the entire note content with the result. Do not add any preamble or explanation.

NOTE:
${text}

OUTPUT FORMAT:

## Context
One paragraph with the background and context of the note. If no context can be identified, write "No additional context."

## Tasks
- [ ] Parent task name <!-- due: YYYY-MM-DD --> <!-- priority: N --> <!-- comment: optional comment -->
  - [ ] Subtask name
- [ ] Another parent task

RULES:
- Everything that is not a task goes into ## Context.
- Tasks go under ## Tasks. Subtasks are indented with exactly 2 spaces.
- Only add <!-- due: ... --> if a date is explicitly mentioned for that task.
- Only add <!-- priority: N --> if priority is explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" \u2192 1; "high" \u2192 2; "low priority" \u2192 4). Omit if uncertain.
- Only add <!-- comment: ... --> if there is specific additional context for that task.`;
        const data = await this._post(model, { contents: [{ parts: [{ text: prompt }] }] });
        return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      }
      async normalizeVision(base64, mimeType, model = "gemini-3.5-flash") {
        const prompt = `Analyse this file and extract all information visible in it. Then rewrite into the following format.

## Context
One paragraph with background and context. If none, write "No additional context."

## Tasks
- [ ] Task name <!-- due: YYYY-MM-DD --> <!-- priority: N --> <!-- comment: optional -->
  - [ ] Subtask

RULES: Everything that is not a task goes into ## Context. Only add due/comment/priority if explicitly present. Only add <!-- priority: N --> if explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" \u2192 1; "high" \u2192 2; "low priority" \u2192 4). Omit if uncertain. Do not add preamble.`;
        const data = await this._post(model, {
          contents: [{ parts: [{ inline_data: { mime_type: mimeType, data: base64 } }, { text: prompt }] }]
        });
        return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      }
      async chat(history, contextText, model = "gemini-3.5-flash", genParams = {}) {
        const builtinSystem = contextText ? `You are a helpful assistant working inside Obsidian. Use the supplied Obsidian context when it is relevant.

OBSIDIAN CONTEXT:
${contextText.slice(0, 6e4)}

Answer in the language used by the user. If the user asks to create tasks or rewrite content, provide the result directly.` : "You are a helpful assistant for Obsidian note-taking. Answer in the language used by the user.";
        const systemParts = [];
        if (!genParams.disableBuiltinSystemPrompt) systemParts.push(builtinSystem);
        if (genParams.systemPrompt?.trim()) systemParts.push(genParams.systemPrompt.trim());
        const systemText = systemParts.join("\n\n");
        const contents = [];
        if (systemText) {
          contents.push({ role: "user", parts: [{ text: systemText }] });
          contents.push({ role: "model", parts: [{ text: "Understood. I will use the supplied context and attachments." }] });
        }
        history.forEach((m) => {
          if (m.role === "model") {
            contents.push({ role: "model", parts: [{ text: m.text || "" }] });
            return;
          }
          const parts = [];
          (m.attachments || []).forEach((att) => {
            if (att.kind === "text" && att.text) {
              parts.push({ text: `ATTACHED FILE: ${att.name}
${att.text}` });
            } else if (att.data && att.mimeType) {
              parts.push({ inline_data: { mime_type: att.mimeType, data: att.data } });
            } else {
              parts.push({ text: `Attachment metadata: ${att.name || "file"} (${att.mimeType || "unknown type"}). The original file data is no longer available in this restored conversation.` });
            }
          });
          parts.push({ text: m.text || "Please analyze the attached file(s)." });
          contents.push({ role: "user", parts });
        });
        const generationConfig = {
          maxOutputTokens: genParams.maxTokens ?? 2048,
          temperature: genParams.temperature ?? 0.7,
          topP: genParams.topP ?? 0.95,
          topK: genParams.topK ?? 40
        };
        const data = await this._post(model, { contents, generationConfig });
        return data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
      }
      async apply(noteContent, aiResponse, model = "gemini-3.5-flash") {
        const prompt = `You are editing an Obsidian note. Integrate the new content into the note naturally.

CURRENT NOTE:
${noteContent}

NEW CONTENT TO INTEGRATE:
${aiResponse}

INSTRUCTIONS:
- Rewrite the full note integrating the new content naturally.
- Preserve the ## Context / ## Tasks structure if present.
- Do not add preamble or explanation \u2014 output only the final note.`;
        const data = await this._post(model, { contents: [{ parts: [{ text: prompt }] }] });
        return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      }
    };
    var ClaudeAPI = class {
      constructor(apiKey) {
        this.apiKey = apiKey;
      }
      _headers() {
        return {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        };
      }
      async chat(history, contextText, model = "claude-haiku-4-5-20251001", genParams = {}) {
        const builtinSystem = contextText ? `You are a helpful assistant working inside Obsidian. Use the supplied Obsidian context when it is relevant.

OBSIDIAN CONTEXT:
${contextText.slice(0, 6e4)}

Answer in the language used by the user. If the user asks to create tasks or rewrite content, provide the result directly.` : "You are a helpful assistant for Obsidian note-taking. Answer in the language used by the user.";
        const systemParts = [];
        if (!genParams.disableBuiltinSystemPrompt) systemParts.push(builtinSystem);
        if (genParams.systemPrompt?.trim()) systemParts.push(genParams.systemPrompt.trim());
        const systemCtx = systemParts.join("\n\n");
        const messages = history.map((m) => {
          if (m.role === "model") return { role: "assistant", content: m.text || "" };
          const content = [];
          (m.attachments || []).forEach((att) => {
            if (att.kind === "text" && att.text) {
              content.push({ type: "text", text: `ATTACHED FILE: ${att.name}
${att.text}` });
            } else if (att.data && att.mimeType?.startsWith("image/")) {
              content.push({ type: "image", source: { type: "base64", media_type: att.mimeType, data: att.data } });
            } else if (att.data && att.mimeType === "application/pdf") {
              content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: att.data } });
            } else if (att.data) {
              throw new Error(`Claude cannot read ${att.name} (${att.mimeType || "unknown type"}) directly. Use Gemini for this attachment or convert it to PDF/text/image.`);
            } else {
              content.push({ type: "text", text: `Attachment metadata: ${att.name || "file"}. The original file data is no longer available in this restored conversation.` });
            }
          });
          content.push({ type: "text", text: m.text || "Please analyze the attached file(s)." });
          return { role: "user", content };
        });
        const body = {
          model,
          messages,
          max_tokens: genParams.maxTokens ?? 2048,
          ...genParams.temperature != null ? { temperature: genParams.temperature } : {},
          ...genParams.topP != null ? { top_p: genParams.topP } : {}
        };
        if (systemCtx) body.system = systemCtx;
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: this._headers(),
          body: JSON.stringify(body)
        });
        if (!res.ok) {
          const e = await res.text();
          throw new Error(`Claude API ${res.status}: ${e}`);
        }
        return (await res.json()).content?.map((part) => part.text || "").join("") || "";
      }
      async apply(noteContent, aiResponse, model = "claude-haiku-4-5-20251001") {
        const prompt = `You are editing an Obsidian note. Integrate the new content into the note naturally.

CURRENT NOTE:
${noteContent}

NEW CONTENT TO INTEGRATE:
${aiResponse}

INSTRUCTIONS:
- Rewrite the full note integrating the new content naturally.
- Preserve the ## Context / ## Tasks structure if present.
- Do not add preamble or explanation \u2014 output only the final note.`;
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: this._headers(),
          body: JSON.stringify({ model, max_tokens: 8192, messages: [{ role: "user", content: prompt }] })
        });
        if (!res.ok) {
          const e = await res.text();
          throw new Error(`Claude API ${res.status}: ${e}`);
        }
        return (await res.json()).content?.[0]?.text || "";
      }
      async normalize(noteContent, model = "claude-haiku-4-5-20251001") {
        const prompt = `Rewrite the note below into the following format. Preserve all information exactly \u2014 do not add, remove, or interpret content. Replace the entire note content with the result. Do not add any preamble or explanation.

NOTE:
${noteContent}

OUTPUT FORMAT:

## Context
One paragraph with the background and context of the note. If no context can be identified, write "No additional context."

## Tasks
- [ ] Parent task name <!-- due: YYYY-MM-DD --> <!-- priority: N --> <!-- comment: optional comment -->
  - [ ] Subtask name
- [ ] Another parent task

RULES:
- Everything that is not a task goes into ## Context.
- Tasks go under ## Tasks. Subtasks are indented with exactly 2 spaces.
- Only add <!-- due: ... --> if a date is explicitly mentioned for that task.
- Only add <!-- priority: N --> if priority is explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" \u2192 1; "high" \u2192 2; "low priority" \u2192 4). Omit if uncertain.
- Only add <!-- comment: ... --> if there is specific additional context for that task.`;
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: this._headers(),
          body: JSON.stringify({ model, max_tokens: 8192, messages: [{ role: "user", content: prompt }] })
        });
        if (!res.ok) {
          const e = await res.text();
          throw new Error(`Claude API ${res.status}: ${e}`);
        }
        return (await res.json()).content?.[0]?.text || "";
      }
      async normalizeVision(base64, mimeType, model = "claude-haiku-4-5-20251001") {
        const prompt = `Analyse this image and extract all information visible in it. Then rewrite into ## Context / ## Tasks format. Do not add preamble.`;
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: this._headers(),
          body: JSON.stringify({ model, max_tokens: 8192, messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: mimeType, data: base64 } }, { type: "text", text: prompt }] }] })
        });
        if (!res.ok) {
          const e = await res.text();
          throw new Error(`Claude API ${res.status}: ${e}`);
        }
        return (await res.json()).content?.[0]?.text || "";
      }
      async normalizePdf(base64, model = "claude-haiku-4-5-20251001") {
        const prompt = `Analyse this PDF document and extract all information in it. Then rewrite into ## Context / ## Tasks format. Do not add preamble.`;
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: this._headers(),
          body: JSON.stringify({ model, max_tokens: 8192, messages: [{ role: "user", content: [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } }, { type: "text", text: prompt }] }] })
        });
        if (!res.ok) {
          const e = await res.text();
          throw new Error(`Claude API ${res.status}: ${e}`);
        }
        return (await res.json()).content?.[0]?.text || "";
      }
    };
    var GroqAPI = class {
      constructor(apiKey) {
        this.apiKey = apiKey;
      }
      _headers() {
        return { "Content-Type": "application/json", "Authorization": `Bearer ${this.apiKey}` };
      }
      async _post(body) {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: this._headers(),
          body: JSON.stringify(body)
        });
        if (!res.ok) {
          const e = await res.text();
          throw new Error(`Groq API ${res.status}: ${e}`);
        }
        return await res.json();
      }
      // Only qwen/qwen3.6-27b is vision-capable on Groq — gpt-oss-120b is
      // text-only, per the spec ("não aceita imagem, lançar erro se tentarem
      // mandar attachment de imagem com esse modelo").
      async chat(history, contextText, model = "openai/gpt-oss-120b", genParams = {}) {
        const supportsImage = model === "qwen/qwen3.6-27b";
        const builtinSystem = contextText ? `Output only direct answers without reasoning blocks. You are a helpful assistant working inside Obsidian. Use the supplied Obsidian context when it is relevant.

OBSIDIAN CONTEXT:
${contextText.slice(0, 6e4)}

Answer in the language used by the user. If the user asks to create tasks or rewrite content, provide the result directly.` : "Output only direct answers without reasoning blocks. You are a helpful assistant for Obsidian note-taking. Answer in the language used by the user.";
        const systemParts = [];
        if (!genParams.disableBuiltinSystemPrompt) systemParts.push(builtinSystem);
        if (genParams.systemPrompt?.trim()) systemParts.push(genParams.systemPrompt.trim());
        const systemText = systemParts.join("\n\n");
        const messages = [];
        if (systemText) messages.push({ role: "system", content: systemText });
        history.forEach((m) => {
          if (m.role === "model") {
            messages.push({ role: "assistant", content: m.text || "" });
            return;
          }
          let textBody = m.text || "Please analyze the attached file(s).";
          const imageParts = [];
          (m.attachments || []).forEach((att) => {
            if (att.kind === "text" && att.text) {
              textBody = `ATTACHED FILE: ${att.name}
${att.text}

${textBody}`;
            } else if (att.data && att.mimeType?.startsWith("image/")) {
              if (!supportsImage) throw new Error(`${model} does not support image attachments on Groq. Use Qwen (qwen/qwen3.6-27b) for this attachment.`);
              imageParts.push({ type: "image_url", image_url: { url: `data:${att.mimeType};base64,${att.data}` } });
            } else if (att.data) {
              throw new Error(`${model} cannot read ${att.name} (${att.mimeType || "unknown type"}) directly on Groq. Use Gemini or Claude for this attachment, or convert it to text/image.`);
            } else {
              textBody = `Attachment metadata: ${att.name || "file"}. The original file data is no longer available in this restored conversation.

${textBody}`;
            }
          });
          messages.push(imageParts.length ? { role: "user", content: [{ type: "text", text: textBody }, ...imageParts] } : { role: "user", content: textBody });
        });
        const data = await this._post({
          model,
          messages,
          max_tokens: genParams.maxTokens ?? 2048,
          temperature: genParams.temperature ?? 0.7,
          top_p: genParams.topP ?? 0.95
        });
        let result = data.choices?.[0]?.message?.content || "";
        result = result.replace(/<think>[\s\S]*?<\/think>\s*/g, "").trim();
        if (result.includes("Here's a thinking process:") || result.includes("1. Analyze")) {
          const taskIndex = result.indexOf("## ");
          if (taskIndex > 0) {
            result = result.substring(taskIndex);
          }
        }
        return result;
      }
      async normalize(text, model = "openai/gpt-oss-120b") {
        const prompt = `Do not include any thinking, reasoning, analysis, or thought process. Output only the final formatted result.

Rewrite the note below into the following format. Preserve all information exactly \u2014 do not add, remove, or interpret content. Replace the entire note content with the result. Do not add any preamble or explanation.

NOTE:
${text}

OUTPUT FORMAT:

## Context
One paragraph with the background and context of the note. If no context can be identified, write "No additional context."

## Tasks
- [ ] Parent task name <!-- due: YYYY-MM-DD --> <!-- priority: N --> <!-- comment: optional comment -->
  - [ ] Subtask name
- [ ] Another parent task

RULES:
- Everything that is not a task goes into ## Context.
- Tasks go under ## Tasks. Subtasks are indented with exactly 2 spaces.
- Only add <!-- due: ... --> if a date is explicitly mentioned for that task.
- Only add <!-- priority: N --> if priority is explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" \u2192 1; "high" \u2192 2; "low priority" \u2192 4). Omit if uncertain.
- Only add <!-- comment: ... --> if there is specific additional context for that task.`;
        const data = await this._post({ model, messages: [{ role: "user", content: prompt }], max_tokens: 2048 });
        let result = data.choices?.[0]?.message?.content || "";
        result = result.replace(/<think>[\s\S]*?<\/think>\s*/g, "").trim();
        const taskIndex = result.indexOf("## ");
        if (taskIndex > 0) {
          result = result.substring(taskIndex);
        }
        return result;
      }
      async normalizeVision(base64, mimeType, model = "qwen/qwen3.6-27b") {
        if (mimeType === "application/pdf") throw new Error("Groq models cannot read PDF files directly in this integration. Use Gemini or Claude for PDF normalize.");
        if (model !== "qwen/qwen3.6-27b") throw new Error(`${model} does not support image input on Groq. Use Qwen (qwen/qwen3.6-27b) instead.`);
        const prompt = `Do not include any thinking, reasoning, analysis, or thought process. Output only the final formatted result.

Analyse this file and extract all information visible in it. Then rewrite into the following format.

## Context
One paragraph with background and context. If none, write "No additional context."

## Tasks
- [ ] Task name <!-- due: YYYY-MM-DD --> <!-- priority: N --> <!-- comment: optional -->
  - [ ] Subtask

RULES: Everything that is not a task goes into ## Context. Only add due/comment/priority if explicitly present. Only add <!-- priority: N --> if explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" \u2192 1; "high" \u2192 2; "low priority" \u2192 4). Omit if uncertain. Do not add preamble.`;
        const data = await this._post({
          model,
          messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } }] }],
          max_tokens: 2048
        });
        let result = data.choices?.[0]?.message?.content || "";
        result = result.replace(/<think>[\s\S]*?<\/think>\s*/g, "").trim();
        const taskIndex = result.indexOf("## ");
        if (taskIndex > 0) {
          result = result.substring(taskIndex);
        }
        return result;
      }
      async apply(noteContent, aiResponse, model = "openai/gpt-oss-120b") {
        const prompt = `You are editing an Obsidian note. Integrate the new content into the note naturally.

CURRENT NOTE:
${noteContent}

NEW CONTENT TO INTEGRATE:
${aiResponse}

INSTRUCTIONS:
- Rewrite the full note integrating the new content naturally.
- Preserve the ## Context / ## Tasks structure if present.
- Do not add preamble or explanation \u2014 output only the final note.`;
        const data = await this._post({ model, messages: [{ role: "user", content: prompt }], max_tokens: 1024 });
        return data.choices?.[0]?.message?.content || "";
      }
    };
    var OpenAIAPI = class {
      constructor(apiKey) {
        this.apiKey = apiKey;
      }
      _headers() {
        return { "Content-Type": "application/json", "Authorization": `Bearer ${this.apiKey}` };
      }
      async _post(body) {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: this._headers(),
          body: JSON.stringify(body)
        });
        if (!res.ok) {
          const e = await res.text();
          throw new Error(`OpenAI API ${res.status}: ${e}`);
        }
        return await res.json();
      }
      async chat(history, contextText, model = "gpt-5.4-mini", genParams = {}) {
        const builtinSystem = contextText ? `You are a helpful assistant working inside Obsidian. Use the supplied Obsidian context when it is relevant.

OBSIDIAN CONTEXT:
${contextText.slice(0, 6e4)}

Answer in the language used by the user. If the user asks to create tasks or rewrite content, provide the result directly.` : "You are a helpful assistant for Obsidian note-taking. Answer in the language used by the user.";
        const systemParts = [];
        if (!genParams.disableBuiltinSystemPrompt) systemParts.push(builtinSystem);
        if (genParams.systemPrompt?.trim()) systemParts.push(genParams.systemPrompt.trim());
        const systemText = systemParts.join("\n\n");
        const messages = [];
        if (systemText) messages.push({ role: "system", content: systemText });
        history.forEach((m) => {
          if (m.role === "model") {
            messages.push({ role: "assistant", content: m.text || "" });
            return;
          }
          let textBody = m.text || "Please analyze the attached file(s).";
          const imageParts = [];
          (m.attachments || []).forEach((att) => {
            if (att.kind === "text" && att.text) {
              textBody = `ATTACHED FILE: ${att.name}
${att.text}

${textBody}`;
            } else if (att.data && att.mimeType?.startsWith("image/")) {
              imageParts.push({ type: "image_url", image_url: { url: `data:${att.mimeType};base64,${att.data}` } });
            } else if (att.data) {
              throw new Error(`${model} cannot read ${att.name} (${att.mimeType || "unknown type"}) directly on OpenAI. Use Gemini or Claude for this attachment, or convert it to text/image.`);
            } else {
              textBody = `Attachment metadata: ${att.name || "file"}. The original file data is no longer available in this restored conversation.

${textBody}`;
            }
          });
          messages.push(imageParts.length ? { role: "user", content: [{ type: "text", text: textBody }, ...imageParts] } : { role: "user", content: textBody });
        });
        const data = await this._post({
          model,
          messages,
          max_completion_tokens: genParams.maxTokens ?? 2048,
          temperature: genParams.temperature ?? 0.7,
          top_p: genParams.topP ?? 0.95
        });
        return data.choices?.[0]?.message?.content || "";
      }
      async normalize(text, model = "gpt-5.4-mini") {
        const prompt = `Rewrite the note below into the following format. Preserve all information exactly \u2014 do not add, remove, or interpret content. Replace the entire note content with the result. Do not add any preamble or explanation.

NOTE:
${text}

OUTPUT FORMAT:

## Context
One paragraph with the background and context of the note. If no context can be identified, write "No additional context."

## Tasks
- [ ] Parent task name <!-- due: YYYY-MM-DD --> <!-- priority: N --> <!-- comment: optional comment -->
  - [ ] Subtask name
- [ ] Another parent task

RULES:
- Everything that is not a task goes into ## Context.
- Tasks go under ## Tasks. Subtasks are indented with exactly 2 spaces.
- Only add <!-- due: ... --> if a date is explicitly mentioned for that task.
- Only add <!-- priority: N --> if priority is explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" \u2192 1; "high" \u2192 2; "low priority" \u2192 4). Omit if uncertain.
- Only add <!-- comment: ... --> if there is specific additional context for that task.`;
        const data = await this._post({ model, messages: [{ role: "user", content: prompt }], max_completion_tokens: 8192 });
        return data.choices?.[0]?.message?.content || "";
      }
      async normalizeVision(base64, mimeType, model = "gpt-5.4-mini") {
        if (mimeType === "application/pdf") throw new Error("OpenAI models cannot read PDF files directly in this integration. Use Gemini or Claude for PDF normalize.");
        const prompt = `Analyse this file and extract all information visible in it. Then rewrite into the following format.

## Context
One paragraph with background and context. If none, write "No additional context."

## Tasks
- [ ] Task name <!-- due: YYYY-MM-DD --> <!-- priority: N --> <!-- comment: optional -->
  - [ ] Subtask

RULES: Everything that is not a task goes into ## Context. Only add due/comment/priority if explicitly present. Only add <!-- priority: N --> if explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" \u2192 1; "high" \u2192 2; "low priority" \u2192 4). Omit if uncertain. Do not add preamble.`;
        const data = await this._post({
          model,
          messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } }] }],
          max_completion_tokens: 8192
        });
        return data.choices?.[0]?.message?.content || "";
      }
      async apply(noteContent, aiResponse, model = "gpt-5.4-mini") {
        const prompt = `You are editing an Obsidian note. Integrate the new content into the note naturally.

CURRENT NOTE:
${noteContent}

NEW CONTENT TO INTEGRATE:
${aiResponse}

INSTRUCTIONS:
- Rewrite the full note integrating the new content naturally.
- Preserve the ## Context / ## Tasks structure if present.
- Do not add preamble or explanation \u2014 output only the final note.`;
        const data = await this._post({ model, messages: [{ role: "user", content: prompt }], max_completion_tokens: 8192 });
        return data.choices?.[0]?.message?.content || "";
      }
    };
    function getAIClient(modelId, settings) {
      const def = [...NORMALIZE_MODELS, ...CHAT_MODELS].find((m) => m.id === modelId);
      if (def?.provider === "claude") return new ClaudeAPI(settings.claudeApiKey);
      if (def?.provider === "groq") return new GroqAPI(settings.groqApiKey);
      if (def?.provider === "openai") return new OpenAIAPI(settings.openaiApiKey);
      return new GeminiAPI(settings.geminiApiKey);
    }
    var TEXT_FREE_TIER_CHAIN = [
      { id: "openai/gpt-oss-120b", keyField: "groqApiKey" },
      { id: "gemini-3.1-flash-lite", keyField: "geminiApiKey" },
      { id: "qwen/qwen3.6-27b", keyField: "groqApiKey" },
      { id: "gemini-3.5-flash", keyField: "geminiApiKey" }
    ];
    var IMAGE_FREE_TIER_CHAIN = [
      { id: "gemini-3.5-flash", keyField: "geminiApiKey" },
      { id: "gemini-3.1-flash-lite", keyField: "geminiApiKey" },
      { id: "qwen/qwen3.6-27b", keyField: "groqApiKey" }
    ];
    async function runFreeTierFallback(chain, settings, callFn) {
      for (const step of chain) {
        const apiKey = settings[step.keyField];
        if (!apiKey) continue;
        try {
          const result = await callFn(step.id, apiKey);
          const def = [...NORMALIZE_MODELS, ...CHAT_MODELS].find((m) => m.id === step.id);
          return { result, label: def?.label || step.id };
        } catch (e) {
          continue;
        }
      }
      return null;
    }
    module2.exports = { GeminiAPI, ClaudeAPI, GroqAPI, OpenAIAPI, getAIClient, TEXT_FREE_TIER_CHAIN, IMAGE_FREE_TIER_CHAIN, runFreeTierFallback };
  }
});

// src/helpers.js
var require_helpers = __commonJS({
  "src/helpers.js"(exports2, module2) {
    "use strict";
    var IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp"];
    function parseExcalidraw(jsonStr) {
      try {
        const data = JSON.parse(jsonStr);
        return (data.elements || []).filter((el) => el.type === "text" && el.text?.trim()).map((el) => el.text.trim()).join("\n");
      } catch (e) {
        return "";
      }
    }
    function parseCanvas(jsonStr) {
      try {
        const data = JSON.parse(jsonStr);
        const childOf = {};
        (data.edges || []).forEach((e) => {
          childOf[e.toNode] = e.fromNode;
        });
        const nodeMap = {};
        (data.nodes || []).forEach((n) => {
          if (n.type === "text" && n.text) nodeMap[n.id] = n.text.trim();
        });
        const roots = (data.nodes || []).filter((n) => n.type === "text" && n.text && !childOf[n.id]);
        const lines = [];
        const renderNode = (id, depth) => {
          if (!nodeMap[id]) return;
          lines.push(`${"  ".repeat(depth)}- ${nodeMap[id]}`);
          Object.entries(childOf).filter(([, parent]) => parent === id).forEach(([child]) => renderNode(child, depth + 1));
        };
        roots.forEach((n) => renderNode(n.id, 0));
        return lines.join("\n");
      } catch (e) {
        return "";
      }
    }
    async function fileToBase64(app, file) {
      const buffer = await app.vault.readBinary(file);
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
      return btoa(binary);
    }
    function mimeTypeFromExtension(ext) {
      return { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" }[ext] || "image/png";
    }
    function parseTasksSection(content) {
      if (!content) return [];
      const heading = /^## Tasks[ \t]*$/m.exec(content);
      if (!heading) return [];
      const afterHeading = content.slice(heading.index + heading[0].length).replace(/^\r?\n/, "");
      const nextSectionIndex = afterHeading.search(/^#{1,2}\s+.+$/m);
      const section = nextSectionIndex >= 0 ? afterHeading.slice(0, nextSectionIndex) : afterHeading;
      const roots = [];
      let currentParent = null;
      for (const line of section.split(/\r?\n/)) {
        const m = line.match(/^(\s*)- \[ \] (.+)$/);
        if (!m) continue;
        let taskText = m[2];
        const due = taskText.match(/<!--\s*due:\s*([^>]+?)\s*-->/)?.[1]?.trim() || null;
        const comment = taskText.match(/<!--\s*comment:\s*([^>]+?)\s*-->/)?.[1]?.trim() || null;
        const priorityStr = taskText.match(/<!--\s*priority:\s*([^>]+?)\s*-->/)?.[1]?.trim() || null;
        const priority = priorityStr ? parseInt(priorityStr, 10) : 0;
        taskText = taskText.replace(/<!--\s*(?:due|comment|priority):[^>]+-->/g, "").trim();
        if (!taskText) continue;
        const task = { name: taskText, due, comment, priority, subtasks: [] };
        if (m[1].length === 0) {
          roots.push(task);
          currentParent = task;
        } else if (currentParent) {
          currentParent.subtasks.push(task);
        }
      }
      return roots;
    }
    function parseDueDate(dateStr) {
      if (!dateStr) return null;
      const ts = new Date(dateStr).getTime();
      return isNaN(ts) ? null : ts;
    }
    function noteHasTasks(content) {
      return parseTasksSection(content).length > 0;
    }
    module2.exports = {
      IMAGE_EXTENSIONS,
      parseExcalidraw,
      parseCanvas,
      fileToBase64,
      mimeTypeFromExtension,
      parseTasksSection,
      parseDueDate,
      noteHasTasks
    };
  }
});

// src/keyboard-avoidance.js
var require_keyboard_avoidance = __commonJS({
  "src/keyboard-avoidance.js"(exports2, module2) {
    "use strict";
    var DEFAULT_KEYBOARD_HEIGHT_ESTIMATE = 320;
    function computeBaselineHeight(doc, win) {
      const vv = win.visualViewport;
      return Math.max(
        doc.documentElement.clientHeight || 0,
        win.innerHeight || 0,
        vv ? vv.offsetTop + vv.height : 0
      );
    }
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
    function watchKeyboard(doc, win, onKeyboardChange, options = {}) {
      const { getBaselineHeight, useViewportGapFallback = false, viewportGapThreshold = 80 } = options;
      const root = doc.documentElement;
      const resolveBaseline = typeof getBaselineHeight === "function" ? getBaselineHeight : () => computeBaselineHeight(doc, win);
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
    module2.exports = { watchKeyboard, computeBaselineHeight, estimateKeyboardHeight, DEFAULT_KEYBOARD_HEIGHT_ESTIMATE };
  }
});

// src/modals.js
var require_modals = __commonJS({
  "src/modals.js"(exports2, module2) {
    "use strict";
    var obsidian = require("obsidian");
    var { PRIORITY_OPTIONS, VIEW_TYPE } = require_constants();
    var { apiErrorMessage } = require_api_clickup();
    var { watchKeyboard, computeBaselineHeight, estimateKeyboardHeight, DEFAULT_KEYBOARD_HEIGHT_ESTIMATE } = require_keyboard_avoidance();
    var KEYBOARD_RISK_ZONE_START_FRACTION = 0.6;
    var CuModal = class extends obsidian.Modal {
      // Every plugin modal uses the same compact width as Chat Settings.
      // Positioning is completed synchronously before the browser can paint,
      // so the modal never appears in an intermediate location.
      open() {
        this.modalEl.classList.add("cu-standard-modal");
        this.containerEl.classList.add("cu-modal-container-elevated");
        this._applySidebarRelativeWidth();
        const result = super.open();
        if (this._openingNear) this._positionNearNow();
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
        if (keyboardHeight === void 0) {
          keyboardHeight = estimateKeyboardHeight(doc, win, baselineHeight, { useViewportGapFallback: true });
        }
        const activeEl = doc.activeElement;
        const needsKeyboard = this._isTextEntry(activeEl);
        if (!needsKeyboard || keyboardHeight <= 0) {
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
        const visibleHeight = win.visualViewport?.height || baselineHeight;
        const riskZoneStart = visibleHeight * KEYBOARD_RISK_ZONE_START_FRACTION;
        if (rect.bottom <= riskZoneStart) return;
        let keyboardHeight = estimateKeyboardHeight(doc, win, baselineHeight, { useViewportGapFallback: true });
        if (keyboardHeight <= 0) keyboardHeight = DEFAULT_KEYBOARD_HEIGHT_ESTIMATE;
        this._applyKeyboardAvoidedPosition(keyboardHeight, baselineHeight);
      }
      _setupKeyboardAvoidance() {
        if (!obsidian.Platform?.isMobile) return;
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
        const rightGap = modalRect.width + requestedRightGap + margin <= viewportW ? requestedRightGap : margin;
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
    module2.exports = { CuModal, PickerModal, NameModal, TaskFormModal };
  }
});

// src/context-modal.js
var require_context_modal = __commonJS({
  "src/context-modal.js"(exports2, module2) {
    "use strict";
    var obsidian = require("obsidian");
    var { apiErrorMessage } = require_api_clickup();
    var { CuModal, NameModal } = require_modals();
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
        if (a === null || a === void 0 || b === null || b === void 0) return false;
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
        if (sel.options[0]) sel.options[0].text = sel.options[0].dataset.placeholder || "\u2014 select \u2014";
        items.forEach((item) => {
          const opt = sel.createEl("option", { text: item.name, value: item.id || "__null__" });
          if (selectedId != null && this._idsMatch(item.id, selectedId)) opt.selected = true;
          else if (item.id === null && selectedId === null) opt.selected = true;
        });
        const hasSavedId = selectedId !== null && selectedId !== void 0 && selectedId !== "";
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
        const initialWs = this._workspaces?.find((w) => this._idsMatch(w.id, wsSelect.value));
        if (initialWs) {
          if (!this._idsMatch(this.ctx.workspaceId, initialWs.id)) {
            Object.assign(this.ctx, { workspaceId: initialWs.id, workspaceName: initialWs.name });
          }
          const spOk = await this._loadSpaces(initialWs.id, spSelect, this.ctx.spaceId || null);
          if (spOk && this.ctx.spaceId && this._spaces.find((s) => this._idsMatch(s.id, this.ctx.spaceId))) {
            const fdOk = await this._loadFolders(this.ctx.spaceId, fdSelect, this.ctx.folderId || null);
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
          const val = fdSelect.value;
          if (val === "__new__") {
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
    module2.exports = { SendContextModal };
  }
});

// src/settings-modals.js
var require_settings_modals = __commonJS({
  "src/settings-modals.js"(exports2, module2) {
    "use strict";
    var obsidian = require("obsidian");
    var { DEFAULT_SETTINGS } = require_constants();
    var { CuModal } = require_modals();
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
          info.addEventListener("click", () => {
            if (this._openHelpTooltip?.trigger === info) {
              this._closeHelpTooltip();
              return;
            }
            this._closeHelpTooltip();
            const card = document.createElement("div");
            card.className = "cu-help-tooltip";
            card.textContent = help;
            document.body.appendChild(card);
            const rect = info.getBoundingClientRect();
            const cr = card.getBoundingClientRect();
            const left = Math.max(10, Math.min(rect.left, window.innerWidth - cr.width - 10));
            let top = rect.top - cr.height - 3;
            if (top < 10) top = Math.min(window.innerHeight - cr.height - 10, rect.bottom + 3);
            Object.assign(card.style, { left: `${left}px`, top: `${top}px` });
            const outside = (e) => {
              if (!card.contains(e.target) && e.target !== info) this._closeHelpTooltip();
            };
            const key = (e) => {
              if (e.key === "Escape") this._closeHelpTooltip();
            };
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
          const inline = row.createEl("div", { cls: "cu-settings-slider-row-inline" });
          const slider = inline.createEl("input", { type: "range", cls: "cu-settings-slider" });
          const valEl = inline.createEl("span", { text: String(s[key] ?? DEFAULT_SETTINGS[key]), cls: "cu-settings-value" });
          slider.min = min;
          slider.max = max;
          slider.step = step;
          slider.value = String(s[key] ?? DEFAULT_SETTINGS[key]);
          slider.disabled = disabled;
          const updateFill = () => {
            const pct = (Number(slider.value) - min) / (max - min) * 100;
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
    module2.exports = { ChatSettingsModal };
  }
});

// src/chat-context.js
var require_chat_context = __commonJS({
  "src/chat-context.js"(exports2, module2) {
    "use strict";
    var obsidian = require("obsidian");
    var { CuModal } = require_modals();
    var { parseCanvas, parseExcalidraw } = require_helpers();
    var TEXT_EXTENSIONS = /* @__PURE__ */ new Set(["md", "txt", "csv", "json", "yaml", "yml", "xml", "html", "htm", "js", "jsx", "ts", "tsx", "css", "scss", "py", "java", "c", "cc", "cpp", "h", "hpp", "sql", "log", "canvas", "excalidraw"]);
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
        const now = (/* @__PURE__ */ new Date()).toISOString();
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
            try {
              await this.plugin.app.vault.createFolder(current);
            } catch (e) {
            }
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
          const files = m.attachments?.length ? `

> Attachments: ${m.attachments.map((a) => a.name).join(", ")}` : "";
          return `## ${role}

${m.text || ""}${files}`;
        }).join("\n\n---\n\n");
        return `---
type: clickup-ai-chat
id: ${escapeYaml(data.id)}
title: ${escapeYaml(data.title)}
created: ${escapeYaml(data.created)}
updated: ${escapeYaml(data.updated)}
model: ${escapeYaml(data.model)}
---

# ${data.title}

${transcript || "_Empty conversation_"}

<!-- clickup-chat-data:${encodeData(data)} -->
`;
      }
      async save(session, force = false) {
        if (!force && !this.plugin.settings.chatAutosave) return session;
        await this.ensureFolder();
        session.updated = (/* @__PURE__ */ new Date()).toISOString();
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
          try {
            sessions.push(await this.load(file.path));
          } catch (e) {
          }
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
        chunks.push(`--- ${label} ---
${clipped}`);
        total += clipped.length;
      };
      for (const ctx of contexts || []) {
        if (total >= MAX_TOTAL) break;
        if (ctx.type === "web") {
          append(`WEB: ${ctx.label || ctx.url}
URL: ${ctx.url}`, ctx.text || "");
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
            append(`FOLDER ${ctx.path} / FILE: ${file.path}`, raw.slice(0, 12e3));
          }
        }
      }
      return chunks.join("\n\n");
    }
    async function readExternalFile(file) {
      const max = 20 * 1024 * 1024;
      if (file.size > max) throw new Error(`${file.name} is larger than 20 MB.`);
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      const mimeType = file.type || ({ pdf: "application/pdf", md: "text/markdown", txt: "text/plain", csv: "text/csv", json: "application/json", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" }[ext] || "application/octet-stream");
      const textLike = mimeType.startsWith("text/") || ["md", "txt", "csv", "json", "yaml", "yml", "xml", "html", "htm", "js", "ts", "py", "css", "log", "sql"].includes(ext);
      const result = { id: `file:${Date.now()}:${Math.random().toString(36).slice(2)}`, name: file.name, size: file.size, mimeType, kind: textLike ? "text" : mimeType.startsWith("image/") ? "image" : mimeType === "application/pdf" ? "pdf" : "binary" };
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
          button.addEventListener("click", () => {
            this.close();
            this.onSelect(item.id);
          });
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
        this._outside = (e) => {
          if (!pop.contains(e.target) && !this.triggerEl.contains(e.target)) this.close();
        };
        this._key = (e) => {
          if (e.key === "Escape") this.close();
        };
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
        const input = contentEl.createEl("input", { type: "search", placeholder: "Search notes\u2026", cls: "cu-search-input" });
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
        const input = contentEl.createEl("input", { type: "search", placeholder: "Search folders\u2026", cls: "cu-search-input" });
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
            row.createEl("span", { text: "\u25B1", cls: "cu-context-picker-symbol" });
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
    module2.exports = { ChatStore, ContextMenuPopover, AttachMenuPopover, VaultNotePickerModal, VaultFolderPickerModal, WebContextModal, fetchWebContext, buildContextText, readExternalFile, formatBytes };
  }
});

// src/sidebar.js
var require_sidebar = __commonJS({
  "src/sidebar.js"(exports2, module2) {
    "use strict";
    var obsidian = require("obsidian");
    var { VIEW_TYPE, CHAT_MODELS, NORMALIZE_MODELS, getAvailableModels } = require_constants();
    var { apiErrorMessage } = require_api_clickup();
    var { getAIClient, TEXT_FREE_TIER_CHAIN, runFreeTierFallback } = require_api_ai();
    var { parseTasksSection } = require_helpers();
    var { ChatSettingsModal } = require_settings_modals();
    var { ChatStore, ContextMenuPopover, AttachMenuPopover, VaultNotePickerModal, VaultFolderPickerModal, WebContextModal, fetchWebContext, buildContextText, readExternalFile, formatBytes } = require_chat_context();
    var { watchKeyboard, computeBaselineHeight } = require_keyboard_avoidance();
    var CU_CHAT_USE_FIXED_OVERLAY = false;
    var DESKTOP_STATUS_BAR_FALLBACK_HEIGHT = 24;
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
        return "ClickUp";
      }
      getIcon() {
        return "check-square";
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
          const doc2 = this.containerEl.doc || document;
          const win2 = doc2.defaultView || window;
          this._restoreChatOverlay();
          this._captureChatBaseline(doc2, win2, mountEl);
          this._activateChatOverlay(doc2, win2, mountEl);
          return;
        }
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
          const keyboardTop = visualViewportActuallyShrank ? Math.max(topFromKeyboardVariable, visualBottom) : topFromKeyboardVariable;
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
            "position",
            "left",
            "top",
            "width",
            "min-width",
            "max-width",
            "height",
            "min-height",
            "max-height",
            "margin",
            "transform",
            "z-index",
            "box-sizing",
            "--cu-radius-lg",
            "--cu-radius-md",
            "--cu-surface",
            "--cu-surface-raised",
            "--cu-border",
            "--cu-soft-accent"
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
          const chatFocused = !!this._chatTextarea && (activeEl === this._chatTextarea || mountEl.contains(activeEl) || this._chatOverlayShell?.contains(activeEl));
          const keyboardOpen = this._activeTab === "ai" && chatFocused && keyboardHeight > 0;
          mountEl.classList.toggle("cu-keyboard-open", keyboardOpen);
          if (!CU_CHAT_USE_FIXED_OVERLAY) {
            const spacer = this._keyboardSpacerEl;
            if (spacer) {
              if (keyboardOpen) {
                spacer.style.height = `${this._spacerHeightForKeyboard(keyboardHeight)}px`;
              } else {
                spacer.style.height = "0px";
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
        state.sidebarScrollTop = this._aiScrollEl ? this._aiScrollEl.scrollTop : this._mountEl?.scrollTop || 0;
        this._uiStateByPath[path] = state;
      }
      _setIcon(el, icon, fallback = "") {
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
      _iconButton(parent, icon, title, fallback = "\u2022") {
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
        this._setIcon(logo, "check-square", "\u2713");
        const titleText = titleWrap.createEl("div", { cls: "cu-sidebar-title-text" });
        titleText.createEl("div", { text: "ClickUp", cls: "cu-sidebar-title" });
        titleText.createEl("div", { text: "Obsidian task bridge", cls: "cu-sidebar-subtitle" });
        const headerIcons = header.createEl("div", { cls: "cu-header-icons" });
        const refreshBtn = this._iconButton(headerIcons, "refresh-cw", "Refresh", "\u21BB");
        refreshBtn.addEventListener("click", () => this.render());
        const tabs = containerEl.createEl("div", { cls: `cu-view-tabs${hasAI ? "" : " cu-view-tabs-single"}`, attr: { role: "tablist" } });
        const addTab = (id, label, icon) => {
          const tab = tabs.createEl("button", {
            cls: `cu-view-tab${this._activeTab === id ? " cu-view-tab-active" : ""}`,
            attr: { role: "tab", "aria-selected": this._activeTab === id ? "true" : "false" }
          });
          const tabIcon = tab.createEl("span", { cls: "cu-view-tab-icon" });
          this._setIcon(tabIcon, icon, id === "tasks" ? "\u2611" : "\u2726");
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
          this._setIcon(sourceIcon, context.source === "note" ? "link" : "globe-2", context.source === "note" ? "\u2197" : "\u25CE");
          sourceBadge.createEl("span", { text: sourceLabel });
          const pathParts = [context.workspaceName, context.spaceName, context.folderName].filter(Boolean);
          if (pathParts.length) card.createEl("div", { text: pathParts.join("  \u203A  "), cls: "cu-destination-path" });
          const listRow = card.createEl("div", { cls: "cu-destination-list-row" });
          const listIcon = listRow.createEl("div", { cls: "cu-destination-list-icon" });
          this._setIcon(listIcon, "list", "\u2261");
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
          this._setIcon(icon, "map-pin", "\u2022");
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
        this._setIcon(noteIcon, hasMarkdown ? "file-text" : "file", "\u25A4");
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
        this._setIcon(extractIcon, "sparkles", "\u2726");
        extractBtn.createEl("span", { text: "Extract tasks with AI", cls: "cu-button-label" });
        extractBtn.addEventListener("click", () => plugin.cmdNormalize());
        const canExtract = hasFile && hasAI;
        this._setButtonDisabled(
          extractBtn,
          !canExtract,
          !hasFile ? "Select a file first" : !hasAI ? "Add a Gemini or Anthropic API key in Settings" : ""
        );
        const availNormalizeModels = getAvailableModels(NORMALIZE_MODELS, plugin.settings);
        if (availNormalizeModels.length) {
          if (!plugin._sessionNormalizeModel || !availNormalizeModels.find((m) => m.id === plugin._sessionNormalizeModel)) {
            plugin._sessionNormalizeModel = availNormalizeModels.find((m) => m.id === plugin.settings.defaultNormalizeModel)?.id || availNormalizeModels[0]?.id;
          }
          const normalizeModelWrap = actions.createEl("div", { cls: "cu-chat-model-wrap cu-normalize-model-wrap" });
          const normalizeModelSel = normalizeModelWrap.createEl("select", { cls: "cu-chat-model-select" });
          availNormalizeModels.forEach((m) => {
            const badgeText = m.label + (m.fast ? " \u26A1" : "") + (m.vision ? " \u{1F441}" : "") + (!m.free ? " $" : "");
            const opt = normalizeModelSel.createEl("option", { text: badgeText, value: m.id });
            if (m.id === plugin._sessionNormalizeModel) opt.selected = true;
          });
          normalizeModelSel.focus();
          normalizeModelSel.blur();
          normalizeModelSel.addEventListener("change", () => {
            plugin._sessionNormalizeModel = normalizeModelSel.value;
          });
          const normalizeModelChevron = normalizeModelWrap.createEl("span", { cls: "cu-chat-model-chevron" });
          this._setIcon(normalizeModelChevron, "chevron-down", "\u2304");
        }
        const sendBtn = actions.createEl("button", { cls: "cu-btn-text-secondary" });
        const sendIcon = sendBtn.createEl("span", { cls: "cu-button-icon" });
        this._setIcon(sendIcon, "send", "\u2191");
        const sendLabel = sendBtn.createEl("span", { text: "Send tasks", cls: "cu-button-label" });
        sendBtn.addEventListener("click", () => plugin.cmdSendTasks(sendBtn));
        this._sendBtn = sendBtn;
        this._sendLabelEl = sendLabel;
        if (plugin._lastNormalizeInfo) {
          const last = card.createEl("div", { cls: "cu-last-operation" });
          const icon = last.createEl("span");
          this._setIcon(icon, "check-circle-2", "\u2713");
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
          const fallbackIcons = { plus: "+", "corner-down-right": "\u21B3", "text-select": "T" };
          this._setIcon(iconWrap, icon, fallbackIcons[icon] || "\u2022");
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
        const refreshRelevant = this._iconButton(relevantHeader, "refresh-cw", "Refresh relevant note", "\u21BB");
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
          this._setIcon(icon, "file-text", "\u25A4");
          const text = note.createEl("div", { cls: "cu-relevant-note-text" });
          text.createEl("div", { text: activeFile.basename, cls: "cu-relevant-note-name" });
          text.createEl("div", { text: attached ? "Attached to this conversation" : "Active note", cls: "cu-relevant-note-status" });
          const toggle = note.createEl("button", { cls: `cu-relevant-note-toggle${attached ? " cu-relevant-note-toggle-active" : ""}`, title: attached ? "Remove from context" : "Add to context" });
          if (obsidian.setTooltip) obsidian.setTooltip(toggle, attached ? "Detach from conversation" : "Attach to conversation");
          this._setIcon(toggle, attached ? "check-circle-2" : "plus-circle", attached ? "\u2713" : "+");
          toggle.addEventListener("click", async () => {
            if (attached) session.contexts = session.contexts.filter((c) => !(c.type === "note" && c.path === activeFile.path));
            else session.contexts.push({ id: `note:${activeFile.path}`, type: "note", path: activeFile.path, label: activeFile.basename });
            await this._chatStore.save(session);
            await this.render();
          });
        };
        renderRelevantNote();
        let textarea;
        const conversationSection = scroll.createEl("section", { cls: "cu-ai-section cu-conversation-section" });
        const conversationTitle = conversationSection.createEl("div", { text: "Conversation", cls: "cu-ai-section-title cu-conversation-title", attr: { "aria-hidden": "true" } });
        const chatHistory = conversationSection.createEl("div", { cls: "cu-chat-history" });
        const renderMessageAttachments = (bubble, attachments) => {
          if (!attachments?.length) return;
          const row = bubble.createEl("div", { cls: "cu-message-attachments" });
          attachments.forEach((att) => {
            const chip = row.createEl("div", { cls: "cu-message-attachment", title: `${att.name} \xB7 ${formatBytes(att.size)}` });
            const icon = chip.createEl("span");
            this._setIcon(icon, att.kind === "image" ? "image" : "file", "\u25A7");
            chip.createEl("span", { text: att.name });
          });
        };
        const renderMessages = () => {
          chatHistory.empty();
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
                text: ts.toLocaleString(void 0, { dateStyle: "short", timeStyle: "short" })
              });
              const actRow = bubble.createEl("div", { cls: "cu-chat-act-row" });
              const insertBtn = actRow.createEl("button", { cls: "cu-chat-act-btn", title: "Append to end of note" });
              this._setIcon(insertBtn, "corner-down-right", "\u21B3");
              insertBtn.addEventListener("click", async () => {
                const file = plugin.app.workspace.getActiveFile();
                if (!file || file.extension !== "md") return void new obsidian.Notice("No active markdown note.");
                try {
                  await plugin.app.vault.modify(file, await plugin.app.vault.read(file) + "\n\n" + msg.text);
                  new obsidian.Notice("\u2713 Appended to note.");
                } catch (e) {
                  new obsidian.Notice("Could not write to note.");
                }
              });
              const copyBtn = actRow.createEl("button", { cls: "cu-chat-act-btn", title: "Copy to clipboard" });
              this._setIcon(copyBtn, "copy", "\u29C9");
              copyBtn.addEventListener("click", async () => {
                await navigator.clipboard.writeText(msg.text);
                new obsidian.Notice("\u2713 Copied to clipboard.");
              });
              const applyBtn = actRow.createEl("button", { cls: "cu-chat-act-btn cu-chat-act-primary", title: "Integrate this response into the note via AI" });
              this._setIcon(applyBtn, "refresh-cw", "\u21BB");
              applyBtn.addEventListener("click", async () => {
                const file = plugin.app.workspace.getActiveFile();
                if (!file || file.extension !== "md") return void new obsidian.Notice("No active markdown note.");
                applyBtn.disabled = true;
                applyBtn.classList.add("cu-chat-act-busy");
                try {
                  const applyModel = plugin._sessionNormalizeModel || plugin.settings.defaultNormalizeModel;
                  const noteContent = await plugin.app.vault.read(file);
                  let rewritten;
                  if (applyModel === "auto-free") {
                    const outcome = await runFreeTierFallback(TEXT_FREE_TIER_CHAIN, plugin.settings, (stepId) => getAIClient(stepId, plugin.settings).apply(noteContent, msg.text, stepId));
                    if (!outcome) return void new obsidian.Notice("Free tier exhausted. Add a Gemini or Groq API key in Settings, or try again later.");
                    rewritten = outcome.result;
                  } else {
                    rewritten = await getAIClient(applyModel, plugin.settings).apply(noteContent, msg.text, applyModel);
                  }
                  if (!rewritten) return void new obsidian.Notice("AI returned empty response.");
                  await plugin.app.vault.modify(file, rewritten);
                  new obsidian.Notice("\u2713 Note updated.");
                } catch (e) {
                  new obsidian.Notice(apiErrorMessage(e, "AI"));
                } finally {
                  applyBtn.classList.remove("cu-chat-act-busy");
                  applyBtn.disabled = false;
                }
              });
              const deleteBtn = actRow.createEl("button", { cls: "cu-chat-act-btn", title: "Delete this exchange" });
              this._setIcon(deleteBtn, "trash-2", "\u{1F5D1}");
              deleteBtn.addEventListener("click", async () => {
                const modelIdx = session.messages.indexOf(msg);
                if (modelIdx === -1) return;
                const removeFrom = modelIdx > 0 && session.messages[modelIdx - 1].role === "user" ? modelIdx - 1 : modelIdx;
                session.messages.splice(removeFrom, modelIdx - removeFrom + 1);
                await this._chatStore.save(session);
                await this.render();
              });
            }
          });
          if (session.messages.length) requestAnimationFrame(() => {
            scroll.scrollTop = scroll.scrollHeight;
          });
        };
        renderMessages();
        const chatShell = aiView.createEl("div", { cls: "cu-chat-shell" });
        const toolbar = chatShell.createEl("div", { cls: "cu-ai-toolbar cu-ai-toolbar-inline" });
        const mode = toolbar.createEl("div", { cls: "cu-ai-mode" });
        mode.createEl("span", { text: "chat", cls: "cu-ai-mode-title" });
        mode.createEl("span", { text: session.title === "New chat" ? "new conversation" : session.title, cls: "cu-ai-mode-badge" });
        const aiHeaderIcons = toolbar.createEl("div", { cls: "cu-ai-header-icons" });
        const newChatBtn = this._iconButton(aiHeaderIcons, "message-circle-plus", "New chat", "+");
        const saveBtn = this._iconButton(aiHeaderIcons, "save", "Save conversation", "\u{1F4BE}");
        saveBtn.disabled = plugin.settings.chatAutosave !== false;
        const aiSettingsBtn = this._iconButton(aiHeaderIcons, "settings", "Chat settings", "\u2699");
        aiSettingsBtn.addEventListener("click", () => new ChatSettingsModal(plugin.app, plugin).openNear(aiSettingsBtn));
        newChatBtn.addEventListener("click", async () => {
          try {
            await this._chatStore.save(session);
          } catch (e) {
          }
          this._chatSession = this._chatStore.createSession(plugin.app.workspace.getActiveFile(), plugin._sessionChatModel);
          this._pendingAttachments = [];
          this._focusAIOnRender = true;
          await this.render();
        });
        saveBtn.addEventListener("click", async () => {
          saveBtn.blur();
          await this._chatStore.save(session, true);
          new obsidian.Notice("\u2713 Conversation saved.");
          await this.render();
        });
        const composer = chatShell.createEl("div", { cls: "cu-chat-dock" });
        const contextArea = composer.createEl("div", { cls: "cu-chat-context-area" });
        const contextRow = contextArea.createEl("div", { cls: "cu-chat-context-row" });
        const addContextBtn = this._iconButton(contextRow, "at-sign", "Add Obsidian or web context", "@");
        const removeContext = async (id) => {
          session.contexts = session.contexts.filter((c) => c.id !== id);
          await this._chatStore.save(session);
          await this.render();
        };
        session.contexts.forEach((ctx) => {
          const chip = contextRow.createEl("div", { cls: `cu-context-token cu-context-token-${ctx.type}`, title: ctx.path || ctx.url || ctx.label });
          const icon = chip.createEl("span", { cls: "cu-context-token-icon" });
          this._setIcon(icon, ctx.type === "folder" ? "folder" : ctx.type === "web" ? "globe" : "file-text", ctx.type === "folder" ? "\u25B1" : ctx.type === "web" ? "\u25CE" : "\u25A4");
          chip.createEl("span", { text: ctx.label || ctx.path || ctx.url, cls: "cu-context-token-label" });
          const remove = chip.createEl("button", { title: "Remove context", cls: "cu-context-token-remove" });
          this._setIcon(remove, "x", "\xD7");
          remove.addEventListener("click", () => removeContext(ctx.id));
        });
        addContextBtn.addEventListener("click", () => {
          this._contextPopover?.close();
          this._contextPopover = new ContextMenuPopover(addContextBtn, (type) => {
            if (type === "note") {
              const selected = session.contexts.filter((c) => c.type === "note").map((c) => c.path);
              new VaultNotePickerModal(plugin.app, selected, async (paths) => {
                const nonNotes = session.contexts.filter((c) => c.type !== "note");
                session.contexts = nonNotes.concat(paths.map((path) => {
                  const f = plugin.app.vault.getAbstractFileByPath(path);
                  return { id: `note:${path}`, type: "note", path, label: f?.basename || path };
                }));
                await this._chatStore.save(session);
                await this.render();
              }).openNear(addContextBtn);
            } else if (type === "folder") {
              new VaultFolderPickerModal(plugin.app, async (path) => {
                if (!session.contexts.some((c) => c.type === "folder" && c.path === path)) session.contexts.push({ id: `folder:${path}`, type: "folder", path, label: path.split("/").pop() || path });
                await this._chatStore.save(session);
                await this.render();
              }).openNear(addContextBtn);
            } else if (type === "web") {
              new WebContextModal(plugin.app, async (url) => {
                const notice = new obsidian.Notice("Reading web page\u2026", 0);
                try {
                  const ctx = await fetchWebContext(url);
                  session.contexts = session.contexts.filter((c) => c.id !== ctx.id);
                  session.contexts.push(ctx);
                  await this._chatStore.save(session);
                  await this.render();
                } catch (e) {
                  new obsidian.Notice(e.message || "Could not read web page.");
                } finally {
                  notice.hide();
                }
              }).openNear(addContextBtn);
            }
          });
          this._contextPopover.open();
        });
        const attachmentsArea = composer.createEl("div", { cls: "cu-pending-attachments" });
        const renderPendingAttachments = () => {
          attachmentsArea.empty();
          attachmentsArea.style.display = this._pendingAttachments.length ? "flex" : "none";
          this._pendingAttachments.forEach((att) => {
            const card = attachmentsArea.createEl("div", { cls: `cu-pending-attachment cu-pending-${att.kind}`, title: `${att.name} \xB7 ${formatBytes(att.size)}` });
            if (att.kind === "image" && att.data) card.createEl("img", { attr: { src: `data:${att.mimeType};base64,${att.data}`, alt: att.name } });
            else {
              const icon = card.createEl("span", { cls: "cu-pending-attachment-icon" });
              this._setIcon(icon, "file", "\u25A7");
            }
            const copy = card.createEl("span", { cls: "cu-pending-attachment-copy" });
            copy.createEl("strong", { text: att.name });
            copy.createEl("small", { text: formatBytes(att.size) });
            const remove = card.createEl("button", { title: "Remove attachment" });
            this._setIcon(remove, "x", "\xD7");
            remove.onclick = () => {
              this._pendingAttachments = this._pendingAttachments.filter((a) => a.id !== att.id);
              renderPendingAttachments();
            };
          });
        };
        renderPendingAttachments();
        textarea = composer.createEl("textarea", { cls: "cu-chat-input", placeholder: "Your AI assistant for Obsidian\u2026" });
        textarea.value = savedUiState.draft || "";
        this._activeChatPath = chatKey;
        this._chatTextarea = textarea;
        this._chatHistoryEl = chatHistory;
        const inputBar = composer.createEl("div", { cls: "cu-chat-input-bar" });
        const attachBtn = this._iconButton(inputBar, "paperclip", "Attach", "\u{1F4CE}");
        attachBtn.classList.add("cu-attach-file-btn");
        const cameraInput = composer.createEl("input", { type: "file", cls: "cu-hidden-file-input", attr: { accept: "image/*", capture: "environment" } });
        const libraryInput = composer.createEl("input", { type: "file", cls: "cu-hidden-file-input", attr: { accept: "image/*", multiple: "multiple" } });
        const fileInput = composer.createEl("input", { type: "file", cls: "cu-hidden-file-input", attr: { multiple: "multiple" } });
        const handleFiles = async (input) => {
          const files = [...input.files || []];
          input.value = "";
          for (const file of files) {
            try {
              this._pendingAttachments.push(await readExternalFile(file));
            } catch (e) {
              new obsidian.Notice(e.message || `Could not attach ${file.name}.`);
            }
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
        availChatModels.forEach((m) => {
          const badgeText = m.label + (m.fast ? " \u26A1" : "") + (m.vision ? " \u{1F441}" : "") + (!m.free ? " $" : "");
          const opt = modelSel.createEl("option", { text: badgeText, value: m.id });
          if (m.id === plugin._sessionChatModel) opt.selected = true;
        });
        modelSel.addEventListener("change", () => {
          plugin._sessionChatModel = modelSel.value;
          session.model = modelSel.value;
          modelSel.blur();
        });
        const modelChevron = modelWrap.createEl("span", { cls: "cu-chat-model-chevron" });
        this._setIcon(modelChevron, "chevron-down", "\u2304");
        const sendBtn = inputBar.createEl("button", { cls: "cu-chat-send-btn cu-btn-icon-ghost", title: "Send (Enter)" });
        if (obsidian.setTooltip) obsidian.setTooltip(sendBtn, "Send (Enter)");
        const sendIcon = sendBtn.createEl("span");
        this._setIcon(sendIcon, "send", "\u2191");
        const setSendBusy = (busy) => {
          textarea.disabled = busy;
          sendBtn.disabled = busy;
          attachBtn.disabled = busy;
          sendBtn.classList.toggle("cu-loading", busy);
          this._setIcon(sendIcon, busy ? "loader-circle" : "send", busy ? "\u2026" : "\u2191");
        };
        const sendMessage = async () => {
          const prompt = textarea.value.trim();
          if (!prompt && !this._pendingAttachments.length) return;
          const attachments = this._pendingAttachments.splice(0);
          textarea.value = "";
          renderPendingAttachments();
          setSendBusy(true);
          const userMessage = { role: "user", text: prompt || "Please analyze the attached file(s).", attachments, created: (/* @__PURE__ */ new Date()).toISOString() };
          session.messages.push(userMessage);
          if (session.title === "New chat") session.title = (prompt || attachments.map((a) => a.name).join(", ") || "New chat").replace(/\s+/g, " ").slice(0, 72);
          session.model = plugin._sessionChatModel;
          await this._chatStore.save(session);
          renderMessages();
          try {
            const contextText = await buildContextText(plugin.app, session.contexts);
            const chatModel = plugin._sessionChatModel || plugin.settings.defaultChatModel;
            const genParams = { temperature: plugin.settings.chatTemperature ?? 0.7, topP: plugin.settings.chatTopP ?? 0.95, topK: plugin.settings.chatTopK ?? 40, maxTokens: plugin.settings.chatMaxTokens ?? 2048, systemPrompt: plugin.settings.chatSystemPrompt || "", disableBuiltinSystemPrompt: !!plugin.settings.disableBuiltinSystemPrompt };
            if (chatModel === "auto-free") {
              const outcome = await runFreeTierFallback(TEXT_FREE_TIER_CHAIN, plugin.settings, (stepId) => getAIClient(stepId, plugin.settings).chat(session.messages, contextText, stepId, genParams));
              if (!outcome) {
                const exhausted = "Free tier exhausted. Add a Gemini or Groq API key in Settings, or try again later.";
                new obsidian.Notice(exhausted);
                session.messages.push({ role: "model", text: `\u26A0 ${exhausted}`, created: (/* @__PURE__ */ new Date()).toISOString() });
              } else {
                session.messages.push({ role: "model", text: outcome.result, created: (/* @__PURE__ */ new Date()).toISOString() });
              }
            } else {
              const client = getAIClient(chatModel, plugin.settings);
              const reply = await client.chat(session.messages, contextText, chatModel, genParams);
              session.messages.push({ role: "model", text: reply, created: (/* @__PURE__ */ new Date()).toISOString() });
            }
          } catch (e) {
            session.messages.push({ role: "model", text: `\u26A0 ${apiErrorMessage(e, "AI")}`, created: (/* @__PURE__ */ new Date()).toISOString() });
          }
          await this._chatStore.save(session);
          renderMessages();
          setSendBusy(false);
          setTimeout(() => textarea.focus(), 50);
        };
        sendBtn.addEventListener("click", sendMessage);
        textarea.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
          }
        });
        if (CU_CHAT_USE_FIXED_OVERLAY && obsidian.Platform?.isMobile) {
          const doc = this.containerEl.doc || document;
          const win = doc.defaultView || window;
          const mountEl = this._mountEl || this._getMountEl();
          this._captureChatBaseline(doc, win, mountEl);
          this._activateChatOverlay(doc, win, mountEl);
        }
        if (!CU_CHAT_USE_FIXED_OVERLAY && obsidian.Platform?.isMobile) {
          this._aiViewEl = aiView;
          this._keyboardSpacerEl = aiView.createEl("div", { cls: "cu-keyboard-spacer" });
          const doc = this.containerEl.doc || document;
          this._measureNativeChromeBelowView(doc, doc.defaultView || window);
          textarea.addEventListener("focus", () => {
            requestAnimationFrame(() => textarea.scrollIntoView({ block: "end", behavior: "smooth" }));
          });
        }
        const restoreScrollState = () => {
          if (typeof savedUiState.sidebarScrollTop === "number") scroll.scrollTop = savedUiState.sidebarScrollTop;
        };
        requestAnimationFrame(restoreScrollState);
        setTimeout(restoreScrollState, 75);
        if (this._focusAIOnRender) {
          this._focusAIOnRender = false;
          const focusComposer = () => {
            try {
              textarea.focus({ preventScroll: true });
            } catch (e) {
              textarea.focus();
            }
            try {
              textarea.scrollIntoView({ block: "end" });
            } catch (e) {
            }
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
        const hasAI = hasGeminiKey || hasClaudeKey || !!plugin.settings.groqApiKey || !!plugin.settings.openaiApiKey;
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
    module2.exports = { ClickUpSidebarView };
  }
});

// src/styles.js
var require_styles = __commonJS({
  "src/styles.js"(exports2, module2) {
    "use strict";
    function addStyles() {
      const existing = document.getElementById("clickup-plugin-styles");
      if (existing) existing.remove();
      const style = document.createElement("style");
      style.id = "clickup-plugin-styles";
      style.textContent = `
/* \u2500\u2500 Design tokens \u2500\u2500
   Typography scale: 10 / 11 / 12 / 14 / 17px
   Radius scale: 6 / 8 / 10 / 12px (pills/circles are exempt)
   Elevation scale: subtle / medium / strong (replaces ad-hoc box-shadows)
   Declared on :root (not .cu-sidebar) because plugin modals (CuModal /
   obsidian.Modal) render their content attached directly to document.body,
   outside the sidebar's DOM subtree entirely \u2014 a custom property scoped to
   .cu-sidebar simply doesn't exist for that part of the document, so any
   var(--cu-*) used inside a modal (border-radius, --cu-accent, etc.) would
   silently resolve to nothing/the property's initial value instead of our
   actual design tokens. :root is an ancestor of everything, sidebar and
   modals alike. */
:root {
  --cu-radius-sm: 6px;
  --cu-radius-md: 10px;
  --cu-radius-lg: 12px;
  /* Our own signature color \u2014 distinct from Obsidian's theme-dependent
     --interactive-accent, so the plugin's primary actions and slider
     fills look the same regardless of the user's theme. */
  --cu-accent: #5B6EE8;
  --cu-accent-hover: #4A5DD6;
  --cu-surface: var(--background-secondary);
  --cu-surface-raised: var(--background-primary-alt);
  --cu-border: var(--background-modifier-border);
  --cu-soft-accent: color-mix(in srgb, var(--interactive-accent) 12%, transparent);
  --cu-shadow-subtle: 0 1px 2px rgba(0,0,0,.06);
  --cu-shadow-medium: 0 4px 14px rgba(0,0,0,.16);
  --cu-shadow-strong: 0 16px 44px rgba(0,0,0,.30);
  /* rgba(), not color-mix() \u2014 color-mix() has no effect on WebKit < 16.2,
     silently leaving the custom property invalid and the glass background
     falling back to fully transparent (confirmed invisible on the Hugo's
     iPad, visible \u2014 if faint \u2014 on desktop). Plain rgba() has universal
     support. White-tinted, tuned for dark/medium backgrounds; overridden
     below under body.theme-light for light backgrounds, where a white
     overlay this faint would be nearly invisible against near-white. */
  --cu-glass-bg: rgba(255, 255, 255, 0.05);
  --cu-glass-bg-hover: rgba(255, 255, 255, 0.09);
  --cu-glass-bg-active: rgba(255, 255, 255, 0.13);
  --cu-glass-highlight: rgba(255, 255, 255, 0.16);
  --cu-glass-highlight-hover: rgba(255, 255, 255, 0.24);
  --cu-glass-highlight-active: rgba(255, 255, 255, 0.30);
  --cu-glass-border: rgba(255, 255, 255, 0.08);
  --cu-glass-shadow: 0 6px 20px rgba(0,0,0,.22);
  /* Cards are static containers, never clickable themselves \u2014 only the
     buttons inside them are. Their hover state exists purely so a card
     doesn't look completely dead under the cursor, so it stays far
     subtler than the button hover/active scale above (which marks real
     interaction). */
  --cu-glass-bg-hover-card: rgba(255, 255, 255, 0.065);
  --cu-glass-highlight-hover-card: rgba(255, 255, 255, 0.18);
}
/* Obsidian sets theme-light/theme-dark on <body> itself \u2014 a plain class
   selector, no color-mix() or other modern-CSS dependency, so this is
   just as WebKit-old-safe as the rgba() tokens above. body.theme-light's
   specificity (0,1,1) beats :root's (0,0,1), so these values win on light
   themes regardless of source order. Dark tint instead of white (a white
   overlay this faint would barely register against an already
   near-white background) for bg/border; the highlight stays white but
   far more opaque, since light glassmorphism reads as "white catching
   the top edge of a slightly tinted card," not a faint white-on-white
   wash like the dark-theme version. */
body.theme-light {
  --cu-glass-bg: rgba(0, 0, 0, 0.04);
  --cu-glass-bg-hover: rgba(0, 0, 0, 0.07);
  --cu-glass-bg-active: rgba(0, 0, 0, 0.10);
  --cu-glass-highlight: rgba(255, 255, 255, 0.6);
  --cu-glass-highlight-hover: rgba(255, 255, 255, 0.75);
  --cu-glass-highlight-active: rgba(255, 255, 255, 0.85);
  --cu-glass-border: rgba(0, 0, 0, 0.10);
  --cu-glass-shadow: 0 6px 20px rgba(0,0,0,.10);
  --cu-glass-bg-hover-card: rgba(0, 0, 0, 0.055);
  --cu-glass-highlight-hover-card: rgba(255, 255, 255, 0.68);
}
body.theme-light select.cu-chat-model-select { color-scheme: light; }
/* \u2500\u2500 Sidebar shell \u2500\u2500 */
.cu-sidebar {
  height: 100%;
  min-height: 0;
  padding: 0 !important;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--background-primary);
  color: var(--text-normal);
}
.cu-sidebar * { box-sizing: border-box; }
.cu-sidebar button, .cu-sidebar select, .cu-sidebar textarea { font: inherit; }
.cu-sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 13px 12px 10px;
  flex-shrink: 0;
}
.cu-sidebar-title-wrap { display: flex; align-items: center; gap: 9px; min-width: 0; }
.cu-sidebar-logo {
  --cu-icon-size: 17px;
  width: 30px;
  height: 30px;
  border-radius: var(--cu-radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--interactive-accent);
  background: var(--cu-soft-accent);
}
.cu-sidebar-title-text { min-width: 0; }
.cu-sidebar-title { font-size: 14px; line-height: 1.15; font-weight: 700; color: var(--text-normal); }
.cu-sidebar-subtitle { margin-top: 2px; font-size: 11px; color: var(--text-faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cu-header-icons, .cu-ai-header-icons { display: flex; align-items: center; gap: 3px; }

/* \u2500\u2500 Shared 3-tier button system \u2500\u2500
   Tier 1: .cu-view-tab \u2014 pill/segment tabs (defined below, Main navigation)
   Tier 2: .cu-btn-text-primary / .cu-btn-text-secondary \u2014 rectangular text
           buttons. Primary = solid accent, used for the main confirming
           action. Secondary = outline/transparent, used for everything else.
   Tier 3: .cu-btn-icon-ghost \u2014 icon-only, invisible until hover/active. */
.cu-btn-text-primary.cu-btn-text-primary, .cu-btn-text-secondary.cu-btn-text-secondary {
  appearance: none;
  -webkit-appearance: none;
  min-height: 38px;
  /* Lets the button shrink below its label's intrinsic width when squeezed
     (e.g. .cu-quick-grid's 3 narrow columns) instead of refusing to shrink
     and overflowing/squeezing its icon \u2014 see .cu-button-icon/-label below. */
  min-width: 0;
  padding: 7px 11px;
  border-radius: var(--cu-radius-md);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
}
.cu-btn-text-primary.cu-btn-text-primary, .cu-btn-text-secondary.cu-btn-text-secondary {
  border: 1px solid var(--cu-glass-border);
  color: var(--text-normal);
  background: var(--cu-glass-bg);
  border-radius: var(--cu-radius-lg);
  box-shadow: inset 0 1px 0 var(--cu-glass-highlight);
  transition: background .15s ease, box-shadow .15s ease;
}
.cu-btn-text-primary.cu-btn-text-primary:hover, .cu-btn-text-secondary.cu-btn-text-secondary:hover {
  background: var(--cu-glass-bg-hover);
  box-shadow: inset 0 1px 0 var(--cu-glass-highlight-hover);
}
.cu-btn-text-primary.cu-btn-text-primary:active, .cu-btn-text-secondary.cu-btn-text-secondary:active {
  background: var(--cu-glass-bg-active);
  box-shadow: inset 0 1px 0 var(--cu-glass-highlight-active);
}
.cu-btn-icon-ghost.cu-btn-icon-ghost {
  appearance: none;
  -webkit-appearance: none;
  border: 0;
  outline: 0;
  background: transparent;
  box-shadow: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--cu-radius-sm);
  color: var(--text-faint);
  transition: color .12s ease;
  cursor: pointer;
}
.cu-btn-icon-ghost.cu-btn-icon-ghost:hover,
.cu-btn-icon-ghost.cu-btn-icon-ghost:active,
.cu-btn-icon-ghost.cu-btn-icon-ghost:focus-visible {
  color: var(--text-normal);
  background: transparent;
  outline: none;
}

/* UP-020 \u2014 central sizing defense for every inline SVG icon _setIcon()
   creates (it adds this class to all of them, sidebar.js). An SVG with no
   width/height attributes of its own has zero intrinsic size \u2014 inside a
   flex container that collapses it to 0px even with width/height set in
   CSS, unless min-width/min-height/flex-basis reinforce it too. Each icon
   container below sets --cu-icon-size to its own size; this rule is the
   one place that actually applies it with the full defense. */
.cu-inline-icon {
  display: block;
  overflow: visible;
  width: var(--cu-icon-size, 16px);
  height: var(--cu-icon-size, 16px);
  min-width: var(--cu-icon-size, 16px);
  min-height: var(--cu-icon-size, 16px);
  flex: 0 0 var(--cu-icon-size, 16px);
}
.cu-icon-btn {
  width: 30px;
  height: 30px;
  padding: 0;
}
.cu-icon-btn svg, .cu-icon-btn .cu-inline-icon {
  width: 16px;
  height: 16px;
  min-width: 16px;
  min-height: 16px;
  display: block;
  flex: 0 0 16px;
  overflow: visible;
  opacity: 1;
  visibility: visible;
  pointer-events: none;
}
.cu-icon-btn:focus-visible, .cu-view-tab:focus-visible,
.cu-btn-text-primary:focus-visible, .cu-btn-text-secondary:focus-visible { outline: 2px solid var(--interactive-accent); outline-offset: 2px; }

/* \u2500\u2500 Main navigation \u2500\u2500 */
.cu-view-tabs {
  position: relative;
  margin: 0 12px;
  padding: 4px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0;
  overflow: visible;
  border: 1px solid var(--cu-glass-border);
  border-radius: var(--cu-radius-md);
  background: var(--cu-glass-bg);
  flex-shrink: 0;
}
.cu-view-tabs-single { grid-template-columns: 1fr; }
.cu-view-tab.cu-view-tab {
  position: relative;
  z-index: 1;
  min-height: 31px;
  border: 0;
  border-radius: var(--cu-radius-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: transparent;
  color: var(--text-muted);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  opacity: .38;
  transform: scale(.94);
  filter: saturate(.45);
  transition: opacity .16s ease, transform .16s ease, filter .16s ease, box-shadow .16s ease, background .16s ease;
}
.cu-view-tab-icon { display: inline-flex; --cu-icon-size: 17px; }
.cu-view-tab.cu-view-tab:not(.cu-view-tab-active):hover {
  color: var(--text-normal);
  opacity: .72;
  transform: scale(.97);
  filter: none;
  background: var(--cu-glass-bg-hover);
  box-shadow: inset 0 1px 0 var(--cu-glass-highlight-hover);
}
.cu-view-tab-active.cu-view-tab-active {
  z-index: 2;
  opacity: 1;
  transform: none;
  filter: none;
  color: var(--text-normal);
  background: var(--cu-glass-bg-active);
  box-shadow: inset 0 1px 0 var(--cu-glass-highlight-active), var(--cu-glass-shadow);
}
.cu-view-body { flex: 1; min-width: 0; min-height: 0; overflow: hidden; display: flex; flex-direction: column; }
.cu-view-body > .cu-task-view,
.cu-view-body > .cu-ai-view { flex: 1 1 auto; width: 100%; min-width: 0; min-height: 0; }
.cu-task-view {
  height: 100%;
  min-height: 0;
  overflow-y: auto;
  padding: 11px 12px 15px;
  scrollbar-gutter: stable;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cu-ai-view {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--background-primary);
}

/* \u2500\u2500 Cards \u2500\u2500 */
.cu-card {
  padding: 12px;
  border: 1px solid var(--cu-glass-border);
  border-radius: var(--cu-radius-lg);
  background: var(--cu-glass-bg);
  box-shadow: inset 0 1px 0 var(--cu-glass-highlight), var(--cu-glass-shadow);
  transition: background .15s ease, box-shadow .15s ease;
}
.cu-card:hover {
  background: var(--cu-glass-bg-hover-card);
  box-shadow: inset 0 1px 0 var(--cu-glass-highlight-hover-card), var(--cu-glass-shadow);
}
.cu-card-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.cu-card-header-compact { margin-bottom: 9px; }
.cu-card-eyebrow { font-size: 12px; line-height: 1.2; font-weight: 700; letter-spacing: .75px; color: var(--text-faint); }
.cu-card-description { margin-top: 3px; font-size: 11px; line-height: 1.35; color: var(--text-muted); }

/* \u2500\u2500 Destination card \u2500\u2500 */
.cu-context-source {
  width: fit-content;
  margin-top: 10px;
  padding: 4px 7px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border-radius: 999px;
  color: var(--text-muted);
  background: var(--background-primary);
  font-size: 10px;
  font-weight: 600;
}
.cu-context-source-note { color: var(--interactive-accent); background: var(--cu-soft-accent); }
.cu-context-source-icon { display: inline-flex; --cu-icon-size: 11px; }
.cu-destination-path {
  margin-top: 9px;
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.cu-destination-list-row {
  margin-top: 8px;
  padding: 9px;
  display: flex;
  align-items: center;
  gap: 9px;
  border-radius: var(--cu-radius-md);
  background: var(--background-primary);
}
.cu-destination-list-icon {
  --cu-icon-size: 15px;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: var(--cu-radius-md);
  color: var(--interactive-accent);
  background: var(--cu-soft-accent);
}
.cu-destination-list-text { min-width: 0; }
.cu-destination-list-name { font-size: 12px; line-height: 1.25; font-weight: 650; color: var(--text-normal); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cu-destination-list-status { margin-top: 2px; font-size: 11px; color: var(--text-faint); }
.cu-card-empty { margin-top: 11px; padding: 10px; display: flex; align-items: flex-start; gap: 9px; border-radius: var(--cu-radius-md); background: var(--background-primary); }
.cu-card-empty-icon { margin-top: 1px; flex-shrink: 0; color: var(--text-faint); --cu-icon-size: 16px; }
/* The text column needs its own min-width: 0 \u2014 without a class on it, the
   plain wrapping <div> defaults to min-width: auto as a flex child and
   refuses to shrink below its content, pushing the row wider than the card. */
.cu-card-empty-copy { min-width: 0; flex: 1; }
.cu-card-empty-title { font-size: 12px; font-weight: 650; color: var(--text-normal); overflow-wrap: break-word; }
.cu-card-empty-text { margin-top: 3px; font-size: 11px; line-height: 1.4; color: var(--text-muted); overflow-wrap: break-word; }

/* \u2500\u2500 Current note card \u2500\u2500 */
.cu-note-card-header { display: flex; align-items: center; gap: 9px; }
.cu-note-file-icon {
  --cu-icon-size: 16px;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: var(--cu-radius-md);
  color: var(--text-muted);
  background: var(--background-primary);
}
.cu-note-title-wrap { min-width: 0; flex: 1; }
.cu-note-title { margin-top: 3px; font-size: 12px; line-height: 1.25; font-weight: 650; color: var(--text-normal); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cu-task-count {
  min-width: 31px;
  height: 31px;
  padding: 0 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: var(--cu-radius-md);
  color: var(--text-faint);
  background: var(--background-primary);
  font-size: 14px;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}
.cu-task-count-ready { color: var(--interactive-accent); background: var(--cu-soft-accent); }
.cu-note-status { margin: 10px 0 9px; padding: 7px 9px; border-radius: var(--cu-radius-md); color: var(--text-muted); background: var(--background-primary); font-size: 11px; }
.cu-note-status-ready { color: var(--text-normal); }
.cu-note-actions { display: grid; grid-template-columns: 1fr; gap: 6px; }
/* Normalize-model picker, sandwiched between Extract/Send. Carries
   .cu-chat-model-wrap (same as the chat model dropdown in the AI tab
   footer, for an identical compact select+chevron look) plus this for
   placement only \u2014 left-aligned and not stretched to the full grid row. */
.cu-normalize-model-wrap { justify-self: center; }
/* Pattern A (icon + text sharing a flex row): the icon must not shrink
   (flex-shrink: 0) and the text must be allowed to (min-width: 0, plus
   explicit overflow handling) \u2014 without both, a squeezed row either
   crushes the icon or lets the text overflow uncontrolled. */
.cu-button-icon { display: inline-flex; flex-shrink: 0; --cu-icon-size: 14px; }
/* Ellipsis here is a last-resort safety net, not the primary strategy \u2014
   .cu-quick-grid's auto-fit columns below mean a label like "Selection"
   normally gets a wider column (or its own row) instead of being squeezed
   into a fixed third of the row width, which is what was actually causing
   "Ne\u2026"/"Su\u2026"/"Sel\u2026" truncation at common widths. This only engages for
   genuinely extreme cases the grid itself can't resolve. */
.cu-button-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cu-last-operation { margin-top: 8px; display: flex; align-items: center; gap: 5px; color: var(--text-faint); font-size: 10px; --cu-icon-size: 11px; }

/* \u2500\u2500 Quick create \u2500\u2500 */
/* New task / Subtask / Selection are .cu-btn-text-secondary buttons, laid
   out side by side here (icon + label inline, see .cu-button-icon/-label).
   auto-fit + minmax (not a fixed repeat(3, ...)) \u2014 a fixed 3-column grid
   forces all 3 buttons into a third of the row's width no matter how
   narrow that is, which is what was truncating "Selection" (the longest
   label) to "Sel\u2026" on a narrow iPad sidebar. With auto-fit, once a column
   can't fit its 90px minimum, the grid drops to 2 (or 1) columns and
   "Selection" gets its own row instead of losing its text. */
/* container-type here (not relying on an ancestor) \u2014 this is the exact box
   whose own width decides how many auto-fit columns actually render, and
   that's what the @container query below needs to read. */
.cu-quick-grid { container-type: inline-size; display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 6px; }
/* There are always exactly 3 buttons here (New task / Subtask / Selection),
   added in that fixed order \u2014 so the one that ends up alone on its own
   row, when the grid can't fit all 3, is always the 3rd/last one. 3
   columns need 3*90px + 2*6px gap = 282px; below that the grid drops to 2
   columns, orphaning the 3rd button onto its own row at a single column's
   width instead of the full row. Span it across every column whenever
   fewer than 3 fit \u2014 harmless when only 1 column fits too (already full
   width then, spanning is a no-op). */
@container (max-width: 281px) {
  .cu-quick-grid > button:last-child { grid-column: 1 / -1; }
}
.cu-view-footer { padding: 1px 3px; display: flex; align-items: flex-start; gap: 5px; color: var(--text-faint); font-size: 10px; line-height: 1.35; --cu-icon-size: 11px; }
.cu-view-footer svg { margin-top: 1px; flex-shrink: 0; }

/* \u2500\u2500 AI view toolbar \u2500\u2500 */
.cu-ai-toolbar {
  min-height: 45px;
  padding: 7px 12px 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--cu-border);
}
.cu-ai-mode { min-width: 0; display: flex; align-items: center; gap: 7px; }
.cu-ai-mode-title { color: var(--text-normal); font-size: 12px; font-weight: 700; text-transform: lowercase; }
.cu-ai-mode-badge {
  padding: 2px 6px;
  border-radius: 999px;
  color: var(--text-muted);
  background: var(--background-secondary);
  font-size: 10px;
  font-weight: 650;
}
.cu-ai-toolbar-inline {
  min-height: 35px;
  margin: 2px 0 8px;
  padding: 5px 0;
  border-top: 1px solid var(--cu-border);
  border-bottom: 1px solid var(--cu-border);
  background: transparent;
}
.cu-ai-toolbar-inline .cu-ai-mode-title { font-size: 11px; }
.cu-ai-toolbar-inline .cu-ai-mode-badge { font-size: 10px; }
.cu-chat-shell .cu-ai-toolbar-inline {
  min-height: 32px;
  margin: 0 10px;
  padding: 3px 2px;
  border-top: 1px solid var(--cu-border);
  border-bottom: 0;
}
.cu-chat-shell .cu-ai-mode-title { font-size: 10px; }
.cu-chat-shell .cu-ai-mode-badge { font-size: 10px; }

/* \u2500\u2500 AI view scroll area + sections \u2500\u2500 */
.cu-ai-scroll {
  flex: 1;
  width: 100%;
  min-width: 0;
  min-height: 0;
  padding: 12px 13px 18px;
  overflow-y: auto;
  scrollbar-gutter: stable;
}
.cu-ai-section { padding-bottom: 11px; }
.cu-ai-section + .cu-ai-section {
  padding-top: 11px;
  border-top: 1px solid var(--cu-border);
}
.cu-ai-section-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cu-ai-section-title-wrap { display: flex; align-items: center; gap: 6px; }
.cu-ai-section-title { color: var(--text-normal); font-size: 11px; font-weight: 700; }
.cu-ai-section-action { width: 27px; height: 27px; }

/* \u2500\u2500 Relevant notes (now a .cu-card, "CURRENT NOTE") \u2500\u2500 */
/* .cu-card no longer sits inside .cu-ai-section, so it lost that class's
   padding-bottom/adjacent-sibling spacing that used to create the gap
   before whatever section follows \u2014 .cu-card's own padding is on all
   sides (the card's edges), not between it and its next sibling.
   Replaces that lost spacing with the same 11px amount directly. */
.cu-relevant-card { margin-bottom: 11px; }
.cu-relevant-notes { margin-top: 9px; }
.cu-relevant-note {
  min-height: 41px;
  padding: 6px 7px;
  display: flex;
  align-items: center;
  gap: 7px;
  border: 1px solid var(--cu-border);
  border-radius: var(--cu-radius-md);
  background: var(--background-secondary);
}
.cu-relevant-note-icon { display: inline-flex; flex-shrink: 0; color: var(--interactive-accent); --cu-icon-size: 13px; }
.cu-relevant-note-text { min-width: 0; flex: 1; }
.cu-relevant-note-name { color: var(--text-normal); font-size: 12px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cu-relevant-note-status { margin-top: 2px; color: var(--text-faint); font-size: 11px; }
.cu-relevant-empty { padding: 2px 0; color: var(--text-muted); font-size: 11px; }
.cu-relevant-note-toggle.cu-relevant-note-toggle { --cu-icon-size: 15px; width: 25px; height: 25px; display: grid; place-items: center; border: 0; border-radius: var(--cu-radius-sm); background: transparent; color: var(--text-muted); }
.cu-relevant-note-toggle-active { color: var(--interactive-accent); }

/* \u2500\u2500 Conversation / chat history \u2500\u2500 */
.cu-conversation-empty { display: none; }
.cu-conversation-title { margin-bottom: 10px; display: none !important; }
.cu-conversation-section { padding: 0 !important; border-top: 0 !important; }
.cu-chat-history { min-height: 0; display: flex; flex-direction: column; gap: 6px; overflow: visible; }
.cu-chat-bubble { max-width: 96%; padding: 5px 7px; border-radius: var(--cu-radius-md); font-size: 12px; line-height: 1.32; white-space: pre-wrap; overflow-wrap: anywhere; }
.cu-chat-user { align-self: flex-end; color: var(--text-on-accent); background: var(--interactive-accent); border-bottom-right-radius: 3px; }
.cu-chat-model { align-self: flex-start; color: var(--text-normal); background: var(--background-secondary); border: 1px solid var(--cu-border); border-bottom-left-radius: 3px; }
.cu-chat-text { margin: 0; }
.cu-chat-act-row { margin-top: 5px; padding-top: 4px; display: flex; justify-content: flex-end; gap: 2px; flex-wrap: wrap; border-top: 1px solid var(--cu-border); }
.cu-chat-act-btn.cu-chat-act-btn { appearance: none; -webkit-appearance: none; display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; padding: 0; border: 0; outline: 0; border-radius: var(--cu-radius-sm); color: var(--text-faint); background: transparent; box-shadow: none; transition: color .12s ease; cursor: pointer; }
.cu-chat-act-btn.cu-chat-act-btn svg { width: 14px; height: 14px; min-width: 14px; min-height: 14px; flex: 0 0 14px; display: block; overflow: visible; }
.cu-chat-act-btn.cu-chat-act-btn:hover,
.cu-chat-act-btn.cu-chat-act-btn:active,
.cu-chat-act-btn.cu-chat-act-btn:focus-visible { color: var(--text-normal); background: transparent; }
.cu-chat-act-primary { color: var(--interactive-accent); }
/* Visual stand-in for the old "Rewriting\u2026" text swap \u2014 the button is
   icon-only now, so there's no label left to change while the request
   is in flight. */
.cu-chat-act-busy { opacity: .4; pointer-events: none; }
.cu-chat-timestamp { font-size: 10px; color: var(--text-faint); margin: 2px 0; }
.cu-chat-shell {
  position: relative;
  z-index: 6;
  flex: 0 0 auto;
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--background-primary);
}
/* Invisible, non-shrinking flex child appended after .cu-chat-shell inside
   .cu-ai-view. Its height is set to the live keyboard height in sidebar.js
   (_setupMobileKeyboardObserver) \u2014 growing it eats into .cu-ai-scroll's
   flexible space, which pushes the chat shell above the keyboard using
   plain document flow instead of position: fixed. */
.cu-keyboard-spacer { height: 0; flex-shrink: 0; transition: height .15s ease; }

/* \u2500\u2500 Chat composer / dock \u2500\u2500 */
.cu-chat-input { width: 100%; min-height: 66px; max-height: 160px; padding: 3px 4px 7px; border: 0; resize: vertical; outline: 0; color: var(--text-normal); background: transparent; font-size: 12px; line-height: 1.45; }
.cu-chat-input::placeholder { color: var(--text-faint); }
.cu-chat-input-bar { display: flex; align-items: center; justify-content: space-between; gap: 7px; }
.cu-chat-dock {
  margin: 0 10px 10px;
  padding: 8px;
  flex-shrink: 0;
  border: 1px solid var(--cu-border);
  border-radius: var(--cu-radius-lg);
  background: var(--background-secondary);
  box-shadow: var(--cu-shadow-medium);
}
.cu-chat-dock .cu-chat-input {
  min-height: 80px;
  max-height: 184px;
  padding: 5px 7px 3px;
  resize: none;
  font-size: 12px;
  line-height: 1.3;
}
.cu-chat-dock .cu-chat-input-bar { padding-top: 2px; }
.cu-chat-dock:focus-within {
  border-color: var(--cu-border);
  outline: none;
}
.cu-chat-dock .cu-chat-input:focus,
.cu-chat-dock .cu-chat-input:focus-visible {
  border: 0;
  outline: none;
  box-shadow: none;
}
.cu-chat-model-wrap {
  position: relative;
  min-width: 120px;
  max-width: 160px;
  display: inline-flex;
  align-items: center;
}
select.cu-chat-model-select {
  min-width: 120px;
  height: 25px;
  padding: 3px 32px 3px 8px;
  border: 0;
  outline: none;
  border-radius: var(--cu-radius-md);
  appearance: none;
  -webkit-appearance: none;
  color: var(--text-normal);
  background: var(--background-secondary);
  font-size: 10px;
  font-weight: 650;
  cursor: pointer;
}
.cu-chat-model-chevron { position: absolute; top: 50%; right: 5px; display: inline-flex; transform: translateY(-50%); pointer-events: none; color: var(--text-faint); --cu-icon-size: 11px; }
/* .cu-attach-file-btn and .cu-chat-send-btn also carry .cu-btn-icon-ghost
   (border/background/hover handled there) \u2014 these are just size/color. */
.cu-attach-file-btn { flex: 0 0 auto; width: 28px !important; height: 28px !important; }
.cu-chat-send-btn {
  --cu-icon-size: 14px;
  width: 31px;
  height: 31px;
  min-height: 27px;
  padding: 0;
  gap: 5px;
  color: var(--interactive-accent);
  font-size: 10px;
  font-weight: 650;
}
.cu-chat-send-btn:disabled { cursor: wait; }
.cu-chat-send-btn.cu-loading svg { animation: cu-spin .8s linear infinite; }
@keyframes cu-spin { to { transform: rotate(360deg); } }

/* \u2500\u2500 Shared disabled states \u2500\u2500 */
.cu-disabled, .cu-sidebar button:disabled { opacity: .38 !important; cursor: not-allowed !important; pointer-events: none; }

/* \u2500\u2500 Compact modal geometry shared by every plugin dialog \u2500\u2500 */
.cu-standard-modal {
  /* Fallback only \u2014 CuModal.open() sets the real width inline, sized to
     85-90% of the sidebar's width. min/max-width are the actual clamp,
     enforced regardless of where the width value came from. */
  width: 340px;
  min-width: 280px;
  max-width: min(420px, calc(100vw - 24px));
  max-height: min(640px, calc(100vh - 24px));
  box-sizing: border-box;
  overflow: hidden;
}
.cu-standard-modal > .modal-content {
  width: 100%;
  max-width: 100%;
  max-height: inherit;
  box-sizing: border-box;
  overflow-y: auto;
}
.cu-standard-modal .modal-close-button { display: none; }
/* Above the mobile chat overlay's inline z-index: 100000 (sidebar.js),
   so plugin modals never render behind an open chat overlay. */
.cu-modal-container-elevated { z-index: 100100; }

/* \u2500\u2500 Existing panel and modal UI \u2500\u2500 */
.cu-panel-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.cu-panel-title { font-size: 14px; font-weight: 650; color: var(--text-normal); }
.cu-panel-label { margin-top: 7px; display: block; color: var(--text-muted); font-size: 11px; font-weight: 650; text-transform: uppercase; letter-spacing: .35px; }
.cu-input, .cu-textarea, .cu-search-input {
  width: calc(100% - 16px);
  margin: 0 8px;
  padding: 7px 9px;
  border: 1px solid var(--background-modifier-border);
  border-radius: var(--cu-radius-md);
  outline: none;
  color: var(--text-normal);
  background: var(--background-secondary);
  font-size: 12px;
  transition: background .15s ease, box-shadow .15s ease, border-color .15s ease;
}
.cu-select {
  width: calc(100% - 16px);
  margin: 0 8px;
  padding: 7px 9px;
  border: 1px solid var(--background-modifier-border);
  border-radius: var(--cu-radius-md);
  outline: none;
  color: var(--text-normal);
  background: var(--background-secondary);
  font-size: 12px;
}
.cu-input:focus, .cu-textarea:focus, .cu-search-input:focus,
.cu-input:focus-visible, .cu-textarea:focus-visible, .cu-search-input:focus-visible {
  outline: none;
  border-color: var(--cu-glass-border);
  background: var(--cu-glass-bg-hover);
  box-shadow: inset 0 1px 0 var(--cu-glass-highlight-hover);
}
/* .cu-select is a real select element \u2014 its background property is what
   the browser uses to color the native option-list popup too. Earlier
   attempts that changed the background on focus (even to a solid color
   like background-modifier-hover, which is itself a translucent
   overlay token, not opaque) broke the popup to white. Leaving the
   background completely untouched on focus, keeping it pinned to the
   already-opaque background-secondary from the base rule, and only
   touching border-color/outline here is the fix that's expected to work
   without breaking the popup. See UP-021 for the full investigation. */
.cu-hint { color: var(--text-faint); font-size: 11px; line-height: 1.5; }
.cu-panel-done-row, .cu-modal-btn-row { margin-top: 12px; display: flex; justify-content: flex-end; gap: 7px; }
.cu-modal-title { margin: 0 0 12px; font-size: 14px; font-weight: 650; }
.cu-label { margin: 10px 0 4px; display: block; color: var(--text-muted); font-size: 10px; font-weight: 650; text-transform: uppercase; letter-spacing: .35px; }
.cu-textarea { min-height: 72px; resize: vertical; }
.cu-search-input { margin-bottom: 8px; }
.cu-picker-list { max-height: 300px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
.cu-picker-row { padding: 8px 9px; border-radius: var(--cu-radius-md); cursor: pointer; }
.cu-picker-row:hover { background: var(--background-modifier-hover); }
/* Pattern B: workspace/space/folder/list names are arbitrary ClickUp data,
   not fixed UI copy \u2014 a long unbroken name (no spaces) needs explicit
   break-word handling, not just the wrapping default block text already gets. */
.cu-picker-row-name { color: var(--text-normal); font-size: 12px; overflow-wrap: break-word; }
.cu-picker-row-sub { margin-top: 2px; color: var(--text-muted); font-size: 10px; overflow-wrap: break-word; }
.cu-picker-empty { padding: 12px; color: var(--text-muted); font-size: 12px; text-align: center; }
.cu-aisettings-select-wrap { position: relative; display: flex; align-items: center; margin: 0 8px; }
.cu-aisettings-select { width: 100%; padding: 7px 24px 7px 8px; border: 1px solid var(--background-modifier-border); border-radius: var(--cu-radius-md); outline: none; appearance: none; -webkit-appearance: none; color: var(--text-normal); background: var(--background-secondary); font-size: 12px; cursor: pointer; }
.cu-aisettings-chevron { position: absolute; right: 8px; pointer-events: none; color: var(--text-faint); }

/* \u2500\u2500 Copilot-inspired chat settings modal \u2500\u2500 */
.cu-positioned-modal { box-shadow: var(--cu-shadow-strong); }
.cu-chat-settings-modal {
  /* Width comes from .cu-standard-modal + the inline width CuModal.open()
     sets (sidebar-relative) \u2014 don't re-fix it here. */
  max-height: min(640px, calc(100vh - 24px));
  padding: 0 !important;
  overflow: hidden;
  border: 1px solid var(--cu-border);
  border-radius: var(--cu-radius-lg);
}
.cu-chat-settings-modal > .modal-content { overflow: hidden; }
.cu-chat-settings-content { height: 100%; max-height: inherit; display: flex; flex-direction: column; padding: 0 !important; }
.cu-settings-header {
  min-height: 46px;
  /* Horizontal inset kept equal to .cu-settings-scroll's and
     .cu-settings-footnote's below, so the title lines up with the
     labels/sliders/footnote text instead of sitting at a different
     indent. See .cu-settings-scroll for the full inset rationale. */
  padding: 9px 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-shrink: 0;
  border-bottom: 1px solid var(--cu-border);
}
.cu-settings-title { color: var(--text-normal); font-size: 17px; font-weight: 700; }
.cu-settings-reset.cu-settings-reset {
  --cu-icon-size: 13px;
  min-height: 26px;
  padding: 3px 7px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 0;
  border-radius: var(--cu-radius-sm);
  color: var(--text-muted);
  background: transparent;
  font-size: 11px;
  cursor: pointer;
}
.cu-settings-reset.cu-settings-reset:hover { color: var(--text-normal); background: var(--background-modifier-hover); }
/* Horizontal inset is the only padding standing between the modal's inner
   edge and .cu-settings-slider-row \u2014 .cu-chat-settings-modal/-content are
   both padding:0, so there's no other layer stacking on top of this one.
   Kept deliberately small (and equal to .cu-settings-slider's own 8px
   thumb-edge margin below) so sliders span nearly the full modal width
   instead of two separate insets compounding into a visibly short track. */
.cu-settings-scroll { min-height: 0; padding: 12px 8px 13px; overflow-y: auto; }
.cu-settings-label-wrap { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }
.cu-settings-label { color: var(--text-normal); font-size: 12px; font-weight: 650; }
.cu-settings-help.cu-settings-help {
  --cu-icon-size: 15px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-faint);
  line-height: 0;
  cursor: pointer;
}
.cu-settings-help.cu-settings-help:hover { color: var(--text-normal); }
.cu-help-tooltip {
  position: fixed;
  z-index: 100200;
  max-width: 220px;
  padding: 8px 10px;
  border: 1px solid var(--cu-border);
  border-radius: var(--cu-radius-md);
  background: var(--background-primary);
  box-shadow: var(--cu-shadow-medium);
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.4;
}
.cu-settings-slider-row { margin: 11px 0; }
.cu-settings-slider-top { display: flex; align-items: center; gap: 10px; }
/* Slider + value share this row (slider on the left, value on the right)
   instead of the value living up in .cu-settings-slider-top \u2014 margin-top
   here replaces what used to be the slider's own margin-top, since the
   slider is now a flex child sized relative to this row, not the column. */
.cu-settings-slider-row-inline { display: flex; align-items: center; margin-top: 9px; }
/* Fixed, right-aligned slot so the four sliders' values (256 / 8192 / 0.7 /
   100, etc.) land in a visually consistent column despite differing digit
   counts. flex-shrink: 0 keeps it from being squeezed as the slider grows. */
.cu-settings-value { flex: 0 0 auto; min-width: 36px; text-align: right; color: var(--text-normal); font-size: 11px; font-variant-numeric: tabular-nums; }
/* input[type="range"].cu-settings-slider (not just .cu-settings-slider):
   measured on-device, this was rendering at a flat 100px \u2014 the browser's
   UA-stylesheet intrinsic width for <input type="range">, meaning
   something with higher selector specificity than a single class was
   winning the cascade for the width property (Obsidian's own core styles
   also touch input[type="range"] in places). Raising specificity to
   match, plus !important on width specifically (the one property
   confirmed broken by measurement \u2014 not added speculatively to the rest
   of the rule). */
input[type="range"].cu-settings-slider {
  /* The native thumb's center travels the full width of this element's own
     box \u2014 at min its left edge lands at this box's left edge, and at max
     its right edge lands at this box's right edge. Insetting the box by
     the thumb's radius (6.5px\u22487px, for a 13px-diameter thumb) shifts the
     min-end landing point outward by that same amount, so the thumb
     visually reaches the row's left edge instead of stopping half a
     thumb-width short. The right margin is deliberately 2x the left (14px
     vs 7px): beyond the thumb-radius inset, it also reserves breathing
     room before .cu-settings-value's column starts, so the track doesn't
     run right up to the number. width subtracts left+right margins
     combined (7+14=21), not double one side. calc() instead of
     box-sizing, since this can render inside a modal \u2014 outside
     .cu-sidebar's DOM subtree, where .cu-sidebar * { box-sizing:
     border-box; } doesn't apply. flex: 1 1 auto is the primary sizing
     mechanism now (this is a flex child of .cu-settings-slider-row-inline,
     growing to fill the space .cu-settings-value's fixed slot leaves) \u2014
     width/calc() is kept as the flex-basis and as a non-flex fallback, not
     the only thing standing between this and the UA default. */
  flex: 1 1 auto;
  min-width: 0;
  width: calc(100% - 21px) !important;
  height: 4px;
  margin: 0 14px 0 7px;
  appearance: none;
  -webkit-appearance: none;
  border-radius: var(--cu-radius-sm);
  outline: none;
  /* Fallback only \u2014 settings-modals.js sets the real value/track
     split via an inline linear-gradient background on every input event. */
  background: var(--background-modifier-border);
  cursor: pointer;
}
input[type="range"].cu-settings-slider::-webkit-slider-thumb {
  width: 15px;
  height: 15px;
  margin-top: 3.5px;
  appearance: none;
  -webkit-appearance: none;
  border: 0;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0,0,0,.2);
  cursor: pointer;
}
input[type="range"].cu-settings-slider::-moz-range-thumb {
  width: 15px;
  height: 15px;
  border: 0;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0,0,0,.2);
  cursor: pointer;
}
.cu-settings-slider::-moz-range-track {
  height: 4px;
  border-radius: var(--cu-radius-sm);
  background: transparent;
}
.cu-settings-disabled { opacity: .42; pointer-events: none; }
.cu-settings-footnote {
  padding: 7px 8px 8px;
  flex-shrink: 0;
  border-top: 1px solid var(--cu-border);
  color: var(--text-muted);
  background: var(--background-secondary);
  font-size: 10px;
  line-height: 1.35;
}

/* \u2500\u2500 Copilot-style context, attachments and persistent chat history \u2500\u2500 */
.cu-context-popover { position: fixed; z-index: 10000; width: 238px; padding: 6px; border: 1px solid var(--background-modifier-border); border-radius: var(--cu-radius-lg); background: var(--background-primary); box-shadow: var(--cu-shadow-strong); overflow-y: auto; }
.cu-context-popover-title { padding: 4px 7px 6px; color: var(--text-faint); font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.cu-context-popover-item.cu-context-popover-item {
  appearance: none;
  -webkit-appearance: none;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 7px;
  padding: 7px 8px;
  border: 0;
  border-radius: var(--cu-radius-md);
  background: transparent;
  box-shadow: none;
  color: var(--text-normal);
  text-align: left;
  cursor: pointer;
}
.cu-context-popover-item.cu-context-popover-item:hover { background: var(--background-modifier-hover); }
.cu-context-popover-item > span:last-child { min-width: 0; display: flex; flex-direction: column; gap: 2px; align-items: flex-start; text-align: left; }
.cu-context-popover-item strong { font-size: 10px; }
.cu-context-popover-item small { color: var(--text-muted); font-size: 10px; }
.cu-context-popover-icon { --cu-icon-size: 15px; width: 22px; height: 22px; display: grid; place-items: center; flex: 0 0 auto; border: 0; border-radius: 0; background: transparent; color: var(--text-muted); font-size: 14px; }
.cu-context-picker-list { max-height: min(52vh, 420px); overflow: auto; display: flex; flex-direction: column; gap: 3px; margin-top: 8px; padding: 3px; border: 1px solid var(--background-modifier-border); border-radius: var(--cu-radius-md); }
.cu-context-picker-row, .cu-context-picker-button { width: 100%; display: flex; align-items: center; gap: 9px; padding: 7px 8px; border: 0; border-radius: var(--cu-radius-sm); background: transparent; color: var(--text-normal); text-align: left; }
.cu-context-picker-row:hover, .cu-context-picker-button:hover { background: var(--background-modifier-hover); }
.cu-context-picker-row > span, .cu-context-picker-button > span:last-child { min-width: 0; display: flex; flex-direction: column; }
.cu-context-picker-row strong, .cu-context-picker-button strong { overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.cu-context-picker-row small, .cu-context-picker-button small { overflow: hidden; color: var(--text-muted); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.cu-context-picker-symbol { width: 22px; color: var(--text-accent); text-align: center; }
.cu-chat-context-area { display: flex; flex-direction: column; gap: 5px; }
.cu-chat-context-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; min-width: 0; }
.cu-context-token { max-width: 190px; min-height: 23px; display: inline-flex; align-items: center; gap: 5px; padding: 3px 4px 3px 7px; border: 1px solid var(--background-modifier-border); border-radius: var(--cu-radius-md); background: var(--background-secondary); color: var(--text-muted); font-size: 10px; }
.cu-context-token-web { border-color: var(--interactive-accent); }
.cu-context-token-icon { display: inline-flex; flex-shrink: 0; color: var(--text-accent); --cu-icon-size: 13px; }
/* min-width: 0 is what actually makes the ellipsis below take effect \u2014
   without it this flex child won't shrink below its content's intrinsic
   width, so .cu-context-token's max-width: 190px gets exceeded instead. */
.cu-context-token-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cu-context-token-remove { --cu-icon-size: 12px; width: 20px; height: 20px; display: grid; place-items: center; flex: 0 0 auto; padding: 0; border: 0; border-radius: var(--cu-radius-sm); background: transparent; color: var(--text-faint); }
.cu-context-token-remove:hover { background: var(--background-modifier-hover); color: var(--text-normal); }
.cu-pending-attachments { display: none; flex-wrap: wrap; gap: 5px; padding-top: 2px; }
.cu-pending-attachment { position: relative; min-width: 118px; max-width: 210px; min-height: 46px; display: flex; align-items: center; gap: 7px; padding: 5px 27px 5px 6px; border: 1px solid var(--background-modifier-border); border-radius: var(--cu-radius-md); background: var(--background-secondary); }
.cu-pending-attachment img { width: 38px; height: 38px; flex: 0 0 auto; border-radius: var(--cu-radius-sm); object-fit: cover; }
.cu-pending-attachment-icon { --cu-icon-size: 17px; width: 34px; height: 34px; display: grid; place-items: center; flex: 0 0 auto; border-radius: var(--cu-radius-sm); background: var(--background-primary-alt); color: var(--text-accent); }
.cu-pending-attachment-copy { min-width: 0; display: flex; flex-direction: column; }
.cu-pending-attachment-copy strong { overflow: hidden; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
.cu-pending-attachment-copy small { color: var(--text-faint); font-size: 10px; }
.cu-pending-attachment > button { --cu-icon-size: 12px; position: absolute; top: 3px; right: 3px; width: 21px; height: 21px; display: grid; place-items: center; padding: 0; border: 0; border-radius: var(--cu-radius-sm); background: transparent; color: var(--text-muted); }
.cu-pending-attachment > button:hover { background: var(--background-modifier-hover); }
.cu-hidden-file-input { display: none !important; }
.cu-message-attachments { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
.cu-message-attachment { max-width: 190px; display: inline-flex; align-items: center; gap: 5px; padding: 4px 6px; border: 1px solid var(--background-modifier-border); border-radius: var(--cu-radius-sm); font-size: 10px; opacity: .9; }
/* icon span (first child) must not shrink; filename span (last child)
   needs min-width: 0 for its ellipsis to actually engage instead of
   exceeding max-width: 190px above. */
.cu-message-attachment span:first-child { display: inline-flex; flex-shrink: 0; --cu-icon-size: 12px; }
.cu-message-attachment span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* \u2500\u2500 Mobile keyboard overlay \u2014 preserve exact chat dimensions \u2500\u2500 */
body.is-mobile .cu-chat-overlay-active {
  overflow: hidden;
  background: var(--background-primary);
  box-shadow: var(--cu-shadow-medium);
}
body.is-mobile .cu-chat-overlay-placeholder {
  width: 100%;
}

/* \u2500\u2500 Touch / coarse-pointer devices \u2500\u2500 */
@media (pointer: coarse) {
  .cu-ai-view { min-height: 0; }
  .cu-chat-dock { position: relative; z-index: 4; }
  .cu-chat-dock .cu-chat-input { font-size: 12px !important; }
}

/* \u2500\u2500 Narrow panes / touch devices \u2500\u2500 */
@media (max-width: 420px) {
  .cu-sidebar-header { padding-inline: 10px; }
  .cu-view-tabs { margin-inline: 10px; }
  .cu-task-view, .cu-ai-view { padding-inline: 10px; }
  .cu-btn-text-primary, .cu-btn-text-secondary { min-height: 42px; }
  .cu-icon-btn { width: 34px; height: 34px; }
}
  `;
      document.head.appendChild(style);
    }
    module2.exports = { addStyles };
  }
});

// src/plugin.js
var require_plugin = __commonJS({
  "src/plugin.js"(exports2, module2) {
    "use strict";
    var obsidian = require("obsidian");
    var { DEFAULT_SETTINGS, VIEW_TYPE, NORMALIZE_MODELS, CHAT_MODELS, getAvailableModels, SUPPORTED_NORMALIZE_EXTENSIONS } = require_constants();
    var { ClickUpAPI, apiErrorMessage } = require_api_clickup();
    var { GeminiAPI, ClaudeAPI, getAIClient, TEXT_FREE_TIER_CHAIN, IMAGE_FREE_TIER_CHAIN, runFreeTierFallback } = require_api_ai();
    var { parseExcalidraw, parseCanvas, fileToBase64, mimeTypeFromExtension, parseTasksSection, parseDueDate, noteHasTasks, IMAGE_EXTENSIONS } = require_helpers();
    var { CuModal, PickerModal, NameModal, TaskFormModal } = require_modals();
    var { SendContextModal } = require_context_modal();
    var { ClickUpSidebarView } = require_sidebar();
    var { addStyles } = require_styles();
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
        const getModelLabel = (m) => {
          let label = m.label;
          if (m.fast) label += " \u26A1";
          if (m.vision) label += " \u{1F441}";
          if (!m.free) label += " $";
          return label;
        };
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
        new obsidian.Setting(containerEl).setName("Default model \u2014 Normalize").setDesc("Gemini Lite recommended (free, fast). $ = paid, \u26A1 = fast, \u{1F441} = vision.").addDropdown((dd) => {
          normalizeDd = dd;
          populateModelDropdown(dd, NORMALIZE_MODELS, "defaultNormalizeModel");
          dd.onChange(async (val) => {
            plugin.settings.defaultNormalizeModel = val;
            await plugin.saveSettings();
            plugin._sessionNormalizeModel = null;
            plugin.refreshSidebar();
          });
        });
        new obsidian.Setting(containerEl).setName("Default model \u2014 Chat").setDesc("Groq GPT-OSS recommended (free, fast). $ = paid, \u26A1 = fast, \u{1F441} = vision.").addDropdown((dd) => {
          chatDd = dd;
          populateModelDropdown(dd, CHAT_MODELS, "defaultChatModel");
          dd.onChange(async (val) => {
            plugin.settings.defaultChatModel = val;
            await plugin.saveSettings();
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
        new obsidian.Setting(containerEl).setName("Use free tier fallback for images").setDesc("Automatically tries Gemini \u2192 Qwen when processing images, PDFs, and Excalidraw drawings. Disable if you prefer to use your selected model directly.").addToggle((tog) => tog.setValue(s.imageFallbackEnabled !== false).onChange(async (val) => {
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
                  while (!view.excalidrawAPI && waited < 3e3) {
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
            const callDirectModel = () => {
              const client = getAIClient(model, this.settings);
              return modelDef?.provider === "claude" ? client.normalizePdf(base64, model) : client.normalizeVision(base64, "application/pdf", model);
            };
            let pdfLabel = label;
            if (model === "auto-free") {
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
              (match, tasksBlock, after) => `${tasksBlock}
${entry}${after}`
            );
          } else {
            newContent = content.trimEnd() + `

## Tasks
${entry}
`;
          }
          await this.app.vault.modify(file, newContent);
        } catch (e) {
          console.warn("Could not write task link:", e);
        }
      }
    };
    module2.exports = ClickUpPlugin2;
  }
});

// src/main.js
var ClickUpPlugin = require_plugin();
module.exports = ClickUpPlugin;
