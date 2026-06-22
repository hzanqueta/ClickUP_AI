// src/api-ai.js
'use strict';

var { NORMALIZE_MODELS, CHAT_MODELS } = require('./constants');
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
- Only add <!-- priority: N --> if priority is explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" → 1; "high" → 2; "low priority" → 4). Omit if uncertain.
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

RULES: Everything that is not a task goes into ## Context. Only add due/comment/priority if explicitly present. Only add <!-- priority: N --> if explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" → 1; "high" → 2; "low priority" → 4). Omit if uncertain. Do not add preamble.`;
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
          parts.push({ text: `ATTACHED FILE: ${att.name}\n${att.text}` });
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
          content.push({ type: "text", text: `ATTACHED FILE: ${att.name}\n${att.text}` });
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
      // Claude API rejects requests with both temperature and top_p set.
      // Priority: temperature wins if both are set.
      ...(genParams.temperature != null
        ? { temperature: genParams.temperature }
        : genParams.topP != null ? { top_p: genParams.topP } : {})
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
- Only add <!-- priority: N --> if priority is explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" → 1; "high" → 2; "low priority" → 4). Omit if uncertain.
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
// OpenAI Chat Completions provider. Same structural pattern as ClaudeAPI
// (chat/normalize/normalizeVision/apply) — both gpt-5.4-mini and gpt-5.4
// support images natively, so there's no per-model vision check here.
// Still no PDF support.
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
          textBody = `ATTACHED FILE: ${att.name}\n${att.text}\n\n${textBody}`;
        } else if (att.data && att.mimeType?.startsWith("image/")) {
          imageParts.push({ type: "image_url", image_url: { url: `data:${att.mimeType};base64,${att.data}` } });
        } else if (att.data) {
          throw new Error(`${model} cannot read ${att.name} (${att.mimeType || "unknown type"}) directly on OpenAI. Use Gemini or Claude for this attachment, or convert it to text/image.`);
        } else {
          textBody = `Attachment metadata: ${att.name || "file"}. The original file data is no longer available in this restored conversation.\n\n${textBody}`;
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
    const prompt = `Rewrite the note below into the following format. Preserve all information exactly — do not add, remove, or interpret content. Replace the entire note content with the result. Do not add any preamble or explanation.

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
- Only add <!-- priority: N --> if priority is explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" → 1; "high" → 2; "low priority" → 4). Omit if uncertain.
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

RULES: Everything that is not a task goes into ## Context. Only add due/comment/priority if explicitly present. Only add <!-- priority: N --> if explicitly stated or strongly implied (e.g. "urgent", "asap", "critical" → 1; "high" → 2; "low priority" → 4). Omit if uncertain. Do not add preamble.`;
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
- Do not add preamble or explanation — output only the final note.`;
    const data = await this._post({ model, messages: [{ role: "user", content: prompt }], max_completion_tokens: 8192 });
    return data.choices?.[0]?.message?.content || "";
  }
};
function getAIClient(modelId, settings) {
  const def = [...NORMALIZE_MODELS, ...CHAT_MODELS].find((m) => m.id === modelId);
  if (def?.provider === "claude") return new ClaudeAPI(settings.claudeApiKey);
  if (def?.provider === "openai") return new OpenAIAPI(settings.openaiApiKey);
  return new GeminiAPI(settings.geminiApiKey);
}
// "Automático (Free Tier)" fallback chains, shared by Normalize (text and
// image/PDF) and Chat. Each step is tried only if its required API key
// exists in settings; missing key or a thrown error both just advance to
// the next step. callFn receives (modelId, apiKey) and returns the API
// call's result text — every call site below wraps its own client/method
// call in a closure so this stays generic across normalize/chat/vision.
// Groq was removed as a chat/normalize provider — both chains are
// Gemini-only now (groqApiKey is kept in settings for future Whisper
// audio transcription support, unrelated to these chains).
const TEXT_FREE_TIER_CHAIN = [
  { id: "gemini-3.1-flash-lite", keyField: "geminiApiKey" },
  { id: "gemini-3.5-flash", keyField: "geminiApiKey" }
];
const IMAGE_FREE_TIER_CHAIN = [
  { id: "gemini-3.5-flash", keyField: "geminiApiKey" },
  { id: "gemini-3.1-flash-lite", keyField: "geminiApiKey" }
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
module.exports = { GeminiAPI, ClaudeAPI, OpenAIAPI, getAIClient, TEXT_FREE_TIER_CHAIN, IMAGE_FREE_TIER_CHAIN, runFreeTierFallback };
