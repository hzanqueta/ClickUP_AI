// src/constants.js
'use strict';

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
  defaultChatModel: "gemini-3.1-flash-lite",
  normalizeOutputFolder: "Notes",
  chatTemperature: 0.3,
  chatTopP: 0.9,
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
  { id: "claude-haiku-4-5-20251001", label: "Haiku", provider: "claude", free: false, vision: true, fast: true },
  { id: "claude-sonnet-4-6", label: "Sonnet", provider: "claude", free: false, vision: true, fast: false },
  { id: "gpt-5.4-mini", label: "GPT-5.4 mini", provider: "openai", free: false, vision: true, fast: true },
  { id: "gpt-5.4", label: "GPT-5.4", provider: "openai", free: false, vision: true, fast: false }
];
var CHAT_MODELS = [
  { id: "auto-free", label: "Automatic (Free Tier)", provider: "auto", free: true, vision: true, fast: false },
  { id: "gemini-3.1-flash-lite", label: "Gemini Lite", provider: "gemini", free: true, vision: true, fast: true },
  { id: "gemini-3.5-flash", label: "Gemini Flash", provider: "gemini", free: true, vision: true, fast: false },
  { id: "claude-haiku-4-5-20251001", label: "Haiku", provider: "claude", free: false, vision: true, fast: true },
  { id: "claude-sonnet-4-6", label: "Sonnet", provider: "claude", free: false, vision: true, fast: false },
  { id: "gpt-5.4-mini", label: "GPT-5.4 mini", provider: "openai", free: false, vision: true, fast: true },
  { id: "gpt-5.4", label: "GPT-5.4", provider: "openai", free: false, vision: true, fast: false }
];
// Single source of truth for "which models can actually be used given the
// API keys currently in settings" — shared by the Settings tab's "Default
// model" dropdowns, the Task tab's normalize quick-select, and the AI tab's
// chat quick-select. Each provider is gated on its own key; "auto"
// (Automatic/Free Tier) is gated on Gemini specifically, since
// TEXT_FREE_TIER_CHAIN/IMAGE_FREE_TIER_CHAIN in api-ai.js only ever use
// that keyField now that Groq has been removed as a chat/normalize
// provider (groqApiKey is kept in settings for future Whisper support).
function getAvailableModels(models, settings) {
  const skip = (m) => {
    if (m.provider === "gemini") return !settings.geminiApiKey;
    if (m.provider === "claude") return !settings.claudeApiKey;
    if (m.provider === "openai") return !settings.openaiApiKey;
    if (m.provider === "auto") return !settings.geminiApiKey;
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
module.exports = {
  BASE_URL,
  VIEW_TYPE,
  PRIORITY_OPTIONS,
  DEFAULT_SETTINGS,
  NORMALIZE_MODELS,
  CHAT_MODELS,
  getAvailableModels,
  SUPPORTED_NORMALIZE_EXTENSIONS
};
