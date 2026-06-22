# Open Issues — ClickUp AI

_Live tracking. Sem histórico — apenas estado actual. Cada item tagueado com a fase do `phase_map.md`._

---

## Fase 4 — Features Novas

### OPEN

12. **[Fase 4] Groq Whisper — implementar transcrição de áudio.**
   `groqApiKey` mantido nas Settings. Futura classe `GroqWhisperAPI` usará endpoint `/openai/v1/audio/transcriptions` com modelo `whisper-large-v3-turbo` (free tier: 7200s/dia). Implementar em sessão dedicada.



### RESOLVED

11. **[Fase 4] xlsx no Haiku (Claude) — RESOLVED (22/06/2026).** Testado com ficheiro xlsx real — funcionou correctamente. Erro 400 anterior era `temperature`/`top_p` mutuamente exclusivos na API Claude, corrigido na mesma sessão.

13. **[Fase 4] Suggested Prompts — RESOLVED (22/06/2026).** Reimplementado do zero em `sidebar.js` com layout card (`cu-card`) + eyebrow "SUGGESTED PROMPTS" + 4 sub-cards (título + descrição + ícone ↵). Prompts: "Convert to Tasks", "Extract Action Items", "Project Milestones", "Find Gaps". Aparecem quando `session.messages.length === 0`, desaparecem ao enviar primeira mensagem. Clique envia directamente via `sendMessage()`. CSS adicionado em `styles.js`. Testado desktop: visual consistente com o resto do plugin.

14. **[Fase 4] Botão Settings na sidebar — RESOLVED (22/06/2026).** Botão ícone "settings" adicionado em `_renderHeader()` antes do botão refresh. Chama `plugin.app.setting.open()` + `openTabById(plugin.manifest.id)` para abrir directamente as settings do plugin. Testado desktop.

---

## Fase 3 — Revisão e Correção da Lógica de Funcionamento

### OPEN

4. **[3.2, 3.3] Migração multi-provider — IMPLEMENTAÇÃO COMPLETA, PENDENTE TESTE iPAD.**
   Providers activos: Gemini (gemini-3.1-flash-lite, gemini-3.5-flash), Claude (haiku-4-5-20251001, sonnet-4-6), OpenAI (gpt-5.4-mini, gpt-5.4). Groq removido do chat/normalize. Cadeia fallback texto: Gemini Lite → Gemini Flash. Cadeia fallback imagem/PDF: Gemini Flash → Gemini Lite. Testar no iPad: todos os providers, fallback auto-free, badges ⚡👁$.

6. **[3.2, 3.3] Alocação função↔modelo — RESOLVED (22/06/2026).** Resolvido como consequência da limpeza de código: todos os paths de normalize (excalidraw, canvas, txt/csv, md, image, pdf) usam agora `getAIClient(model)` + `TEXT_FREE_TIER_CHAIN`/`IMAGE_FREE_TIER_CHAIN`. O modelo é sempre o seleccionado pelo utilizador. Sem restrições hardcoded. Default: Gemini Lite para normalize e chat.

9. **[3.3] Seletor de modelo + flickering — RESOLVIDO NO DESKTOP, PENDENTE TESTE iPAD.**
   Double-click no seletor resolvido com focus/blur de pré-aquecimento. Flickering resolvido com guard em `active-leaf-change`. Testar no iPad: seletor 1º clique (Task + AI tab), flickering, edição de nota.

10. **[3.3] Quick Create melhorias — RESOLVIDO NO DESKTOP, PENDENTE TESTE iPAD.**
    New Subtask, Task from Selection, formato completo com priority e due date. Testar no iPad.

### RESOLVED

2. **[3.2, 3.3] UP-022 + UP-023 — Badges ⚡👁$ + toggle imageFallbackEnabled — RESOLVED (22/06/2026).** Badges visíveis nos 4 dropdowns. Guard vision com fallback quando toggle ON. Testado desktop/iPad.

3. **[3.2, 3.3] Excalidraw embed via vision — RESOLVED (22/06/2026).** Fluxo vision: detecta embed, exporta PNG via Excalidraw API, processa via IMAGE_FREE_TIER_CHAIN. Testado pelo Hugo com desenho manuscrito.

5. **[3.2] Limites qwen/qwen3.6-27b no Groq — OBSOLETO.** Groq chat/normalize removido (22/06/2026).

5b. **[3.2] Resíduos multi-provider — RESOLVED (22/06/2026).** GeminiAPI fallback irrelevante. Reset ChatSettings já não toca no modelo. apply() com auto-free já usa TEXT_FREE_TIER_CHAIN.

5c. **[3.2, 3.3] Dropdowns não filtravam por API key — RESOLVED.** getAvailableModels() unificado em constants.js. Testado Hugo (22/06/2026).

5d–5i. **[3.1–3.3] Bugs de seletor/degradação/strings PT/sessão — todos RESOLVED (21/06/2026).** Ver histórico de sessões anteriores.

7. **[3.2, 3.3] max_tokens Groq configurável — OBSOLETO.** Groq chat/normalize removido (22/06/2026).

8. **[3.3] Remover Groq chat/normalize — RESOLVED (22/06/2026).** Classe GroqAPI chat/normalize removida. groqApiKey mantido para Whisper futuro (item 12).

---

## Fase 2 — Refinamento de UI/UX

### OPEN

_(nenhum item aberto)_

### NOTA DE DECISÃO

- **[Fase 2] Cor dos ícones/badges usa `--interactive-accent` (tema Obsidian), não `--cu-accent`** — decisão deliberada do Hugo. Registado para não voltar a ser sinalizado.

### RESOLVED

_(todos os itens da Fase 2 RESOLVED — ver histórico de sessões anteriores)_

---

## Session Log

- **22/06/2026** — Item 11 RESOLVED (xlsx Haiku). Item 13 RESOLVED (Suggested Prompts — 4 cards, layout cu-card, ícone ↵, auto-hide). Item 14 RESOLVED (botão Settings sidebar). Limpeza de código: imageFallback description corrigida, excalidraw/canvas/txt-csv normalizados para getAIClient()+TEXT_FREE_TIER_CHAIN, imports GeminiAPI/ClaudeAPI removidos de plugin.js, geminiKey/claudeKey removidos. Comentário CU_CHAT_USE_FIXED_OVERLAY encurtado. Ícone ribbon: check-square → list-todo. Nome sidebar/ribbon: ClickUp → ClickUp AI. Versão: 2.0.19 → 2.0.20. PMS_ClickUp_Plugin_Reference.docx atualizado (data, fase, modelos, Settings +3 linhas, Known Issues).

---

## Fase 1 — Estabilização Estrutural

### RESOLVED

_(todos os itens da Fase 1 RESOLVED — ver histórico de sessões anteriores)_
