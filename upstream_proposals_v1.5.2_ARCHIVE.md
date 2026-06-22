# Upstream Proposals — ClickUp Obsidian Plugin

> **ARCHIVE NOTE (added when migrating to D:\AI\Tools\Plugins\ClickUp AI\):**
> Este documento é histórico, preservado tal como estava na pasta antiga
> `Prototype\clickup_plugin_install\`. Reflecte decisões e estado da v1.5.2
> (single-file `main.js`, ~1560 linhas). A base actual do projecto é a
> v2.0.19 (extraída para `src/` modular), com arquitectura significativamente
> diferente (tabs Tasks/AI, chat persistente, keyboard avoidance, etc.).
> Não editar este ficheiro para reflectir o estado actual — serve apenas
> como registo do histórico de decisões da v1.x. Para o estado actual, ver
> `phase_map.md` e `open_issues.md` nesta mesma pasta.

Melhorias propostas, pendentes de aprovação. Não executar sem Accept explícito.
Status possíveis: Proposed | Accepted | Rejected | Deferred

---

## UP-001 — Pre-fill list/folder name from active file

**Type:** Improvement
**Status:** Accepted — IMPLEMENTED in v1.3.0
**Target version:** 1.3.0

**Description:**
Pré-preencher o NameModal com o `basename` do ficheiro activo ao criar New List ou New Folder via sidebar.

**Tested:** Not yet — pending iPad deploy.

---

## UP-002 — Folder option in Set Context / New List flow

**Type:** Improvement
**Status:** Resolved — already implemented in v1.2.0
**Target version:** —

**Description:**
`cmdNewList` já tem picker de folder com opção "Space root (no folder)". Comportamento correcto.

---

## UP-003 — Guard Send Tasks / Normalize para ficheiros não-.md

**Type:** Improvement
**Status:** Accepted — IMPLEMENTED in v1.3.0 — **parcialmente revertido em v1.7 (UP-016)**
**Target version:** 1.3.0

**Description:**
Guard adicionado em `cmdNormalize` e `cmdSendTasks`. Se ficheiro activo não for `.md`, mostra Notice explicativo.

**Tested:** Not yet — pending iPad deploy.

---

## UP-004 — Copilot Setup Helper modal

**Type:** Improvement
**Status:** Obsoleto — Copilot removido em v1.3.3 (UP-007). Não será implementado.
**Target version:** —

**Description:**
Botão "Copilot setup" no Settings bottom sheet que abre um modal com nome do comando, instruções, e prompt copiável. Menos prioritário dado UP-005.

---

## UP-005 — Via In-app Gemini (Gemini API directa, free tier)

**Type:** Improvement
**Status:** Accepted — IMPLEMENTED in v1.3.0
**Target version:** 1.3.0

**Description:**
Classe `GeminiAPI` adicionada. Nova via `inapp_gemini` em `cmdNormalize` → `cmdNormalizeGemini`. Campo Google AI Studio API key no Settings. Via padrão alterada para `inapp_gemini`. ViaPickerModal actualizado com 4 opções.

**Tested:** Not yet — pending iPad deploy.

---

## UP-007 — Remover via In-app (Copilot)

**Type:** Scope Change
**Status:** Accepted
**Target version:** 1.4.0

**Description:**
Remover a via `inapp` (Copilot) do ViaPickerModal, Settings dropdown, e `cmdNormalize`. Remover também a constante `COPILOT_NORMALIZE_CMD` e o select-all associado. Via padrão passa a ser `inapp_gemini`.

**Rationale:** Depender de outro plugin é frágil. In-app Gemini cobre o mesmo caso de uso de forma directa e gratuita.

**Impact if accepted:** Código mais limpo, sem dependência do Copilot.

---

## UP-008 — Set Context integrado em Send Tasks / New List / New Folder

**Type:** Improvement
**Status:** Absorvido por UP-015 — SendContextModal implementado em v1.4.0 cobre este scope.

**Description:**
Unificar Set Context, New List, New Folder e Send Tasks num fluxo de navegação integrado. Elimina o grupo Structure da sidebar.

**Flow unificado (com contexto activo):**
- Send Tasks / Normalize: usa contexto actual directamente
- New List / New Folder: parte do contexto actual, mostra "Creating in: Workspace › Space" + botão "Change"
  - Folder: picker com opções "Select existing", "Create new", "Skip (no folder)"
  - List: picker com opções "Select existing", "Create new"

**Flow sem contexto (ou após "Change"):**
Picker completo: Workspace → Space → Folder → List

**Sidebar simplificada:**
- Grupo Note: Normalize + Send Tasks
- Grupo Create: Task, Subtask, From selection
- Set context / Change context no bloco de contexto activo
- Eliminar grupo Structure (New List e New Folder integrados no fluxo acima)

**Impact if accepted:** UX muito mais fluida, sidebar mais limpa, elimina grupo Structure.
**Impact if rejected:** Manter fluxos separados e grupo Structure (comportamento actual).

Awaiting approval to proceed.

## UP-009 — API error guard (503 e outros erros de servidor)

**Type:** Improvement
**Status:** IMPLEMENTED in v1.3.4

**Description:**
Erros de servidor (5xx) e de rede devem mostrar mensagem clara e accionável, separada de erros do plugin. Exemplos: "Gemini API unavailable (503) — try again in a few seconds.", "Network error — check your connection."

**Impact if accepted:** UX mais clara, utilizador sabe se é problema do servidor ou do plugin.
**Impact if rejected:** Notice genérico com o código de erro (comportamento actual).

Awaiting approval to proceed.

---

## UP-010 — ## Context vazio na normalização

**Type:** Improvement
**Status:** IMPLEMENTED in v1.3.5

---

## UP-011 — Remover grupo Structure da sidebar

**Type:** Scope Change
**Status:** IMPLEMENTED in v1.3.4

---

## UP-012 — Set Context: criar Folder se não existir

**Type:** Bug / UX
**Status:** IMPLEMENTED in v1.3.4

---

## UP-013 — Send Tasks sempre habilitado; navegação de contexto inline

**Type:** Scope Change
**Status:** IMPLEMENTED in v1.3.4 / v1.4.0 (refinado por UP-015)

---

## UP-014 — Send Tasks: detecção de duplicados

**Type:** Improvement
**Status:** IMPLEMENTED in v1.4.0

---

## UP-015 — Revisão do fluxo de contexto (UP-013 amendment)

**Type:** Scope Change
**Status:** IMPLEMENTED in v1.4.0 — SendContextModal com pré-preenchimento e validação (v1.4.1)

---

## UP-016 — Multi-format normalize (Excalidraw, Canvas, imagem)

**Type:** Improvement
**Status:** Proposed
**Target version:** 1.7.0

**Description:**
Remover guard `.md` — substituir por detecção de tipo. Três parsers:
- `.excalidraw` → JSON, extrair elementos com texto → tasks
- `.canvas` → JSON, nodes + edges (edges = hierarquia task/subtask) → tasks
- Imagem (PNG/JPG) → base64 → Gemini Vision API ou Claude Vision → tasks

**Nota:** Para imagem/canvas/excalidraw, `claude-sonnet-4-6` é significativamente superior ao Gemini Flash na interpretação de estruturas visuais e JSON complexo. Selector de modelo no Normalize cobre este caso.

**Impact if accepted:** Plugin funciona com qualquer ficheiro do vault, não só notas Markdown.
**Impact if rejected:** Guard `.md` mantido, apenas notas suportadas.

Awaiting approval to proceed.

---

## UP-017 — Multi-model selector (Chat + Normalize)

**Type:** Improvement
**Status:** Accepted — IMPLEMENTED in v1.5.1

**Description:**
Selector de modelo para Chat e para Normalize, independentes. Claude API key nas Settings (sempre visível); se preenchida, modelos Claude aparecem nos selectors.

**Modelos disponíveis:**

Normalize:
- `gemini-2.5-flash` (default) — grátis, bom para texto estruturado
- `gemini-2.0-flash-lite` — grátis, mais rápido, menos preciso
- `claude-sonnet-4-6` — pago, melhor para visual/estruturado (especialmente UP-016)
- `claude-haiku-4-5` — pago, rápido

Chat:
- `gemini-2.0-flash-lite` (default) — grátis, 30 RPM
- `gemini-2.5-flash` — grátis, 15 RPM, melhor qualidade
- `claude-haiku-4-5` — pago, muito rápido, bom para conversação

**Settings:**
- Campo "Claude API key" sempre visível na secção AI
- Modelos Claude só aparecem nos selectors se API key estiver preenchida

**Sidebar — selector de agente no chat:**
- Selector visual (botões) logo acima da caixa de input
- Persiste na sessão (não por nota)
- Só aparece se Claude key configurada (senão só Gemini disponível, sem selector)

**Altura da caixa de input:**
- Aumentar 1.5× (de ~52px para ~78px min-height)

**Impact if accepted:** Utilizador escolhe o modelo certo para cada tarefa. Claude Sonnet é a melhor opção para UP-016 (imagens, canvas, excalidraw).
**Impact if rejected:** Modelos fixos (Gemini 2.0 Flash Lite para chat, Gemini 2.5 Flash para normalize).
