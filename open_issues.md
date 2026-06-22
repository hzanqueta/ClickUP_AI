# Open Issues — ClickUp AI

_Live tracking. Sem histórico — apenas estado actual. Cada item tagueado com a fase do `phase_map.md`._

---

## Fase 3 — Revisão e Correção da Lógica de Funcionamento

### OPEN

2. **[3.2, 3.3] UP-022 + UP-023 — Badges de capacidade + toggle fallback vision — RESOLVED (22/06/2026)**

   **Implementação COMPLETA e TESTADA:**
   - ✅ Constants: `vision` e `fast` fields adicionados a 9 modelos
   - ✅ Settings + 4 dropdowns: badges visíveis (⚡, 👁, $)
   - ✅ Task tab: selector compacto (120-160px), centrado
   - ✅ AI tab: selector com badges, mesmo styling
   - ✅ Toggle `imageFallbackEnabled`: presente, controla fallback em Excalidraw/imagem/PDF
   - ✅ Guard vision: bloqueia se toggle OFF + modelo sem vision; tenta fallback se toggle ON
   - ✅ Build: `node --check` + `node build.js` sucesso
   - ✅ Teste desktop/iPad: badges completos, seletor centrado, chevron OK

   **Desvio necessário (implementado):**
   Guard vision modificada com `&& !this.settings.imageFallbackEnabled` — permite fallback para modelos sem visão quando toggle ON.


9. **[3.3] BUG — seletor de modelo (Task tab + AI tab) exigia 2 cliques; flickering da sidebar ao clicar na nota — RESOLVIDO NO DESKTOP, PENDENTE TESTE NO iPAD (22/06/2026).**
   Dois bugs distintos com causa raiz comum (`active-leaf-change` em `plugin.js` disparando `refreshSidebar()` em excesso):
   - **Double-click no seletor**: `focus()`/`blur()` de pré-aquecimento adicionado em `normalizeModelSel` (sidebar.js) como workaround para falha nativa do Electron/Chromium com `<select>` recém-inserido no DOM.
   - **Flickering + impossibilidade de editar nota**: `active-leaf-change` disparava render completo a cada mudança de foco, incluindo cliques na nota ativa. Dois fixes aplicados em `plugin.js`:
     (1) Guard: skip refresh quando leaf entrante é a própria sidebar.
     (2) Track de `_lastActiveFilePath`: skip refresh se o ficheiro ativo não mudou (apenas foco mudou de leaf para leaf sem trocar nota).
   Confirmado funcionando no desktop (sem flickering, seletor abre no 1º clique, nota editável normalmente). **iPad sem bateria — testar na próxima sessão:** seletor 1º clique (Task + AI tab), flickering, edição de nota.

10. **[3.3] Quick Create — melhorias implementadas e testadas no desktop (22/06/2026), pendente teste no iPad:**
    - Botão "Subtask" renomeado para "New Subtask".
    - Botão "Selection" renomeado para "Task from Selection"; captura de seleção via `registerDomEvent(document, "selectionchange")` em `plugin.js` — mantém `_lastEditorSelection` atualizado continuamente, resolve falha de CodeMirror perder seleção antes do clique.
    - `writeTaskLinkToNote` agora escreve formato completo: `- [ ] nome <!-- due: YYYY-MM-DD --> <!-- priority: N --> <!-- comment: texto -->` (dueDate convertido de timestamp ms para string; priority incluída se > 0; comment incluído se presente).
    - `parseTasksSection` (helpers.js) agora extrai `<!-- priority: N -->`.
    - Prompt de normalização AI (api-ai.js) atualizado em 7 ocorrências para incluir `<!-- priority: N -->` no formato de exemplo e regra explicativa (1=urgent, 2=high, 3=normal, 4=low; só incluir se explícito ou fortemente implícito no texto).
    - `cmdSendTasks` já lia `task.priority` — agora funciona de ponta a ponta pois `parseTasksSection` extrai o valor.
    Confirmado no desktop: data YYYY-MM-DD correta, priority na nota e no ClickUp, Task from Selection funcional, Extract Tasks com priority. **Testar no iPad na próxima sessão.**

4. **[3.2, 3.3] Migração multi-provider de modelos AI — IMPLEMENTAÇÃO COMPLETA (21/06/2026), PENDENTE TESTE REAL (iPad/desktop)**

   Status: Código validado (`node --check` sucesso, `node build.js` 215.5kb → 232.8kb). Pronto para teste real no iPad/desktop antes de marcar RESOLVED.

   **Modelos por provider (`NORMALIZE_MODELS` e `CHAT_MODELS`):**
   - Gemini: `gemini-3.1-flash-lite` ("Lite"), `gemini-3.5-flash` ("Flash")
   - Claude: `claude-haiku-4-5-20251001`, `claude-sonnet-4-6`
   - OpenAI: `gpt-5.4-mini`, `gpt-5.4`
   - Groq: `openai/gpt-oss-120b` (texto), `qwen/qwen3.6-27b` (texto + vision)

   **Defaults:** `defaultNormalizeModel: "gemini-3.1-flash-lite"`, `defaultChatModel: "openai/gpt-oss-120b"`.

   **Cadeia fallback texto:** Groq GPT-OSS-120B → Gemini Lite → Groq Qwen3.6-27B → Gemini 3.5 Flash → aviso free tier esgotado.

   **Cadeia fallback imagem/PDF:** Gemini 3.5 Flash → Gemini Lite → Groq Qwen3.6-27B → aviso free tier esgotado.

   Desvio aceite: campos API key (Groq/OpenAI) ficaram em `plugin.js`, não em `settings-modals.js` — local correto, onde já viviam `geminiApiKey`/`claudeApiKey`. Bug pré-existente corrigido como efeito colateral: Notice nunca fechava no sucesso de normalize de imagem/PDF.

   Fora de escopo nesta entrega: Groq `qwen3.6-27b` RPM/RPD exactos não confirmados (ver item 5); allocation/ranking final por função ainda não validada na prática (ver item 6).

5. **[3.2] Confirmar limites reais de `qwen/qwen3.6-27b` no Groq** — não encontrados publicados com confiança (modelo lançado há poucos dias, substituiu `qwen3-32b`). Verificar no console Groq do Hugo após primeiro uso.

5b. **[3.2] Resíduos fora do escopo da migração multi-provider (item 4), sinalizados pelo VS Code Claude na implementação — não corrigidos de propósito, decidir junto com item 6:**
   - `GeminiAPI.chat()` (api-ai.js) — default ainda `"gemini-2.5-flash"` (não é ID morto, mas inconsistente com `defaultChatModel` agora ser Groq).
   - `settings-modals.js` linha ~40 — botão "Reset" do `ChatSettingsModal` também volta para `"gemini-2.5-flash"`.
   - Fluxo "Rewrite note" (`apply()`, usado no botão Apply do chat) não tem suporte a `auto-free` — só normalize-texto, normalize-imagem/PDF e chat têm a cadeia de fallback.

   **Desvio documentado (UP-022/UP-023):**
   Guard vision necessitou ajuste — adicionado `&& !this.settings.imageFallbackEnabled` em 3 pontos (Excalidraw, imagem, PDF) para permitir que fallback seja tentado quando toggle ON, mesmo com modelo selecionado sem visão. Isto é intencionalmente diferente do comportamento inicial de "bloqueia sempre se sem vision" — o toggle agora controla a decisão.

7. **[3.2, 3.3] FUTURO (não implementar agora) — `max_tokens` do Groq configurável.** Hoje hardcoded em `GroqAPI` (`normalize`/`normalizeVision` = 2048; `chat` = `genParams.maxTokens ?? 2048`). Groq free tier tem limite combinado de 6000 TPM por request (input + output) — notas grandes podem estourar. Adiado por decisão do Hugo (21/06/2026). Ficará obsoleto após item 8.

8. **[3.3] Remover Groq completamente — decisão tomada (22/06/2026), implementar na próxima sessão dedicada.** Motivação: além das limitações de free tier (6000 TPM combinado, 30 RPM), o Qwen thinking-strip continua produzindo output com blocos de reasoning mesmo após fix de regex — resultado inutilizável para vision/normalize. Groq GPT-OSS-120B não suporta imagem. Gemini cobre todos os casos (texto + vision, 1M TPM free). Decisão: remover tudo — classe `GroqAPI` em `api-ai.js`, modelos Groq em `constants.js`, `groqApiKey` + UI em `plugin.js`/`settings-modals.js`, referências na cadeia de fallback (`TEXT_FREE_TIER_CHAIN`, `IMAGE_FREE_TIER_CHAIN`). Item 5 e item 7 ficam automaticamente obsoletos após esta remoção.

6. **[3.2, 3.3] Revisão de alocação função↔modelo — fica para o FECHO da Fase 3, não antes.** Itens a validar na prática antes de fechar:
   - Confirmar se a ordem de fallback por ranking bate com a qualidade real observada, em especial `qwen/qwen3.6-27b` (vision não testada na prática).
   - Decidir alocação final de Haiku e Sonnet — hoje ficam disponíveis em Normalize e Chat sem papel definido.
   - Revisitar se `defaultNormalizeModel`/`defaultChatModel` escolhidos continuam a fazer sentido.

### RESOLVED

3. **[3.2, 3.3] Excalidraw embed via vision — RESOLVED (22/06/2026).** Decisão tomada: fluxo vision (não texto). Quando a nota `.md` ativa contém embed `![[arquivo.excalidraw]]`, o plugin detecta o embed, resolve o TFile via `metadataCache.getFirstLinkpathDest()`, abre a view do Excalidraw em background se não estiver aberta (polling até 3s para `excalidrawAPI` inicializar, fecha depois), exporta PNG via `view.png(scene, null, false)` → base64 → `IMAGE_FREE_TIER_CHAIN` ou modelo selecionado. Se plugin Excalidraw não instalado ou embed não encontrado, cai no fluxo de texto normal sem erro. Testado pelo Hugo (22/06/2026): nota com desenho manuscrito processada corretamente via Gemini free tier, companion note gerada com tasks extraídas.

5c. **[3.2, 3.3] BUG — dropdowns "Default model" não filtravam por API key; "Automático" aparecia sem Gemini/Groq key — RESOLVED.** Testado pelo Hugo (22/06/2026): só aparecem modelos cujo provider tem API key configurada; "Automático" só aparece se há Gemini ou Groq key. Confirmado funcionando nos 4 dropdowns via `getAvailableModels` unificado (ver 5h).

5d. **[3.1] `SendContextModal` auto-selecionava primeiro item sem default salvo — RESOLVED.** Era stale build (versão antiga em memória), não bug real. Testado pelo Hugo (21/06/2026) após reiniciar o Obsidian: placeholders ficam vazios corretamente quando `data.json` não tem default salvo.

5e. **[3.2, 3.3] Degradação ao remover key ia para "Automático" em vez do primeiro modelo real disponível — RESOLVED.** Causa: `available[0]` pegava "auto-free" (sempre primeiro no array) sem checar se havia modelo real disponível primeiro. Fix: prioriza modelo real → "auto" (só se válido) → placeholder. Testado pelo Hugo (21/06/2026).

5f. **[3.2, 3.3] `skipModel("auto")` checava as 4 keys quando a cadeia free-tier só usa Gemini/Groq — RESOLVED.** Gate de "auto" mudado para `!(geminiApiKey || groqApiKey)`. Testado pelo Hugo (21/06/2026).

5g. **[3.2, 3.3] Auditoria de strings em português remanescentes na UI — RESOLVED.** `constants.js` label "Automático (Free Tier)" → "Automatic (Free Tier)". Comentários de código em PT deixados intactos de propósito. Testado pelo Hugo (21/06/2026).

5h. **[3.2, 3.3] Seletores rápidos por sessão (Task tab e AI/Chat tab) nunca passaram pelo fix do 5f — RESOLVED.** 3 implementações divergentes da mesma regra unificadas numa função só, `getAvailableModels(models, settings)` em `constants.js`, usada pelos 4 dropdowns. Testado pelo Hugo (21/06/2026).

5i. **[3.2, 3.3] Mudar "Default model" nas Settings não atualizava Task tab/AI tab sem reiniciar o Obsidian — RESOLVED.** Os 2 `onChange` de "Default model" em `plugin.js` agora resetam a variável de sessão correspondente para `null` e chamam `plugin.refreshSidebar()`. Testado pelo Hugo (21/06/2026).

13. **[3.2] "Limite atingido" no normalize com Gemini Lite/Flash — diagnosticado.** Gemini 2.5 Flash com 29/20 RPD (free tier ultrapassado); Gemini 2.0 Flash/Flash-Lite confirmados shutdown desde 1/Jun/2026. Não é bug de código — é rate limit real da API somado a modelos descontinuados. Resolução entra no item 4 OPEN.

14. **[3.2] Erro ao seleccionar modelos Anthropic no chat — diagnosticado, parcialmente confirmado resolvido.** Causa: `claude-haiku-4-5` sem sufixo de data exigido pela API (`-20251001`). ID corrigido entra no item 4 OPEN para eliminar de vez a causa raiz.


---

## Fase 2 — Refinamento de UI/UX

### OPEN

(nenhum item aberto na Fase 2 — ver RESOLVED abaixo)

### NOTA DE DECISÃO (não é bug)

- **[Fase 2] Cor dos ícones/badges/bolha de chat usa `--interactive-accent` (tema do Obsidian), não `--cu-accent` (#5B6EE8 próprio do plugin)** — Hugo confirmou manter como está — decisão deliberada de deixar estes elementos a seguir a cor do tema do utilizador, `--cu-accent` reservado só para botões/sliders. Registado aqui para não voltar a ser sinalizado como inconsistência numa auditoria futura.

### RESOLVED

13. **[Fase 2] UP-020 — Consolidação de sizing de ícones SVG — RESOLVED**, via VS Code Claude. Classe central `.cu-inline-icon` com variável `--cu-icon-size` criada em `styles.js`; 21 selectors migrados de `svg { width/height }` duplicado para `--cu-icon-size` no elemento pai. Confirmado: todos os 15 ícones de risco confirmados visíveis pelo Hugo no iPad. Testado: `node --check` + `node build.js` (sucesso, bundle 215.5kb).

12. **[Fase 2] Auditoria de limpeza/optimização final — parte 1 (fixes pequenos) — RESOLVED**, via Claude (chat directo). Encontrados e corrigidos: (a) 2 usos residuais de `color-mix()` — `.cu-context-token-web` e `.cu-message-attachment` — trocados por valores fixos compatíveis com WebKit antigo; (b) 2 classes CSS órfãs genuínas removidas; (c) `visibleVaultPath` removida do `module.exports` de `chat-context.js`. Testado: `node --check` + `node build.js` (bundle 215.8kb → 215.3kb).

11. **[Fase 2] Remover "Chat History" + botão "Save Manual" condicional + bug do teclado preso + foco ao trocar de aba + placeholders dos dropdowns "first" — RESOLVED**, via VS Code Claude + Claude chat directo. Decisão: remover o modal `ChatHistoryModal` por completo, manter autosave existente e adicionar botão "Save Manual" sempre visível, activo só quando autosave está desligado. Bug sério do teclado virtual do iPad resolvido adicionando `await this.render()` ao handler do Save. Efeito secundário de foco automático na troca de aba removido. Testado: confirmação visual/funcional directa do Hugo no iPad para cada um dos 5 pontos, individualmente.

10. **[Fase 2] Popovers Add Context/Attach podiam sobrepor outros elementos — RESOLVED** sem alteração de código. Após corrigido o bug do teclado (`saveBtn` a chamar `render()`), o Hugo confirmou que os popovers já abrem correctamente perto do botão, sem precisar de nenhuma correcção dedicada.

9. **[Fase 2] `[CU-BUILD]` marcador de deploy + confirmação de prompts pré-sessão — Fechados como obsoletos/superados**, sem mais acção. O marcador `[CU-BUILD]` nunca chegou a ser implementado e já não parece necessário.

8. **[Fase 2] Anel de foco nativo grosso e truncado em inputs/selects de modais — RESOLVED** parcialmente, via Claude (chat directo). Inputs de texto reais: `outline: none` + estado de foco próprio. `<select>` nativos (WORKSPACE/SPACE/FOLDER/LIST): revertido para 100% nativo — troca aceite como preferível. `select.cu-chat-model-select`: causa raiz encontrada e corrigida (`background: transparent` → `var(--background-secondary)`), popup passa a renderizar escuro correctamente. Testado: bundle final 219.5kb, múltiplas confirmações visuais do Hugo no Windows desktop.

7. **[Fase 2] Slider thumb (Chat Settings) demasiado grande no iPad, depois desalinhado verticalmente da track — RESOLVED** em várias rondas, via Claude (chat directo). Tamanho final 15px. Centragem vertical corrigida com `margin-top: 3.5px`. Causa da não-aplicação inicial: especificidade insuficiente no selector do thumb vs. regra do Obsidian. Resultado final: "quase perfeito", aceite pelo Hugo.

6. **[Fase 2] Linha de acções da mensagem do AI: redesenho ícone-só + Delete + timestamp — RESOLVED** em 3 rondas. Substituídos 3 botões de texto por ícone-só (`corner-down-right`/`copy`/`refresh-cw`), adicionado 4º botão Delete (`trash-2`, clique único imediato sem confirmação — decisão explícita do Hugo). Delete remove o par (mensagem user + model) de `session.messages`. Linha de acções passa a aparecer em todas as mensagens do AI do histórico. Bug WebKit (SVG colapsando para 0px em flex) diagnosticado via `getComputedStyle` e corrigido com `min-width`/`flex: 0 0 14px`. Testado no iPad: ícones visíveis, alinhamento/gap correcto.

0. **[Fase 2] Identidade visual "glass" (cards + botões de texto + tabs) — RESOLVED** em 4 rondas, via VS Code Claude + Claude chat (correcções pontuais). Tratamento translúcido aplicado a `.cu-card`, `.cu-btn-text-primary`/`.cu-btn-text-secondary`, e `.cu-view-tabs`/`.cu-view-tab`. `color-mix()` substituído por `rgba()` puro (suporte universal, incluindo WebKit antigo). Bloco `body.theme-light` adicionado. Testado: bundle final 218.1kb, confirmação visual directa pelo Hugo no iPad e desktop.

1. **[Fase 2] Quick Create no iPad: 3 botões alinhados com texto truncado ("...") — RESOLVED.** Confirmado visualmente pelo Hugo no iPad: já não ocorre. Nenhuma alteração de código feita para este item — possível efeito colateral de mudanças anteriores de layout responsivo.

0. **[Fase 2] Sessão longa: causa raiz sistémica de especificidade CSS do tema (Obsidian/theme `button` a vencer selectors de classe única) + onda de polimento visual/UX em cascata — RESOLVED** em múltiplas rondas, via VS Code Claude. Fix sistemático: duplicar a classe (ex. `.cu-btn-icon-ghost.cu-btn-icon-ghost`) dobra a especificidade sem `!important`. Aplicado em ondas a todos os `<button>` do plugin. Itens resolvidos: botão "@", marcador de modelo pago (✦ → $), botões primários/secundários, botões de ícone redesenho off/on, modais sem "X", tooltips em todos os botões só-ícone, cartão de ajuda do "?", tamanho de letra do chat.

0. **[Fase 2] Marcador de modelo pago ✦ → $ nos 2 selectors de modelo — RESOLVED**, via VS Code Claude. Trocadas as 2 ocorrências reais do marcador (Tasks: `normalizeModelSel`; AI: `modelSel` do chat). 3ª ocorrência de ✦ em `sidebar.js` (~linha 527) intencionalmente não tocada — ícone fallback da própria tab "AI" na navegação.

0. **[Fase 2] Botão "@" (Add context): dimensão maior que os outros botões de ícone no iPad — RESOLVED** em 2 rondas, via VS Code Claude. Trocado `<span>` de texto puro por `this._iconButton(contextRow, "at-sign", ...)`. Bloco CSS órfão `.cu-chat-add-context` removido de `styles.js`. Cor de fundo corrigida via especificidade duplicada (causa raiz sistémica da sessão).

0. **[Fase 2] Botão "@" e itens dos popovers com fundo cinza visível — RESOLVED**, via VS Code Claude, em 3 rondas com diagnóstico real (não adivinhação). Causa raiz: regra do Obsidian/tema com mais especificidade que `.cu-btn-icon-ghost` sozinha. Fix: especificidade duplicada em `.cu-btn-icon-ghost.cu-btn-icon-ghost` e `.cu-context-popover-item.cu-context-popover-item`. Debug temporário removido. Confirmado pelo Hugo: "ficou excelente".

0. **[Fase 2] Auditoria de limpeza geral — código residual acumulado — RESOLVED**, via Claude (chat, diagnóstico) + VS Code Claude (execução). Removidos: `CU_CHAT_DEBUG_RESIZE` (flag debug activa), `console.log("ClickUp plugin v2.0.0 loaded")`, `this._lastDrawerEl` (propriedade nunca lida), 22 classes CSS órfãs em `styles.js`. Bundle: 214.9kb → 211.5kb (~3.4kb a menos).

0. **[Fase 2] Suggested Prompts removido por completo — RESOLVED.** Decisão final do Hugo após 4 rondas de tentativas não resolverem um overlap de título/descrição que só ocorria no desktop. Causa nunca identificada com certeza. Removido por completo: bloco `promptsSection`/`promptsHeader`/`promptsChevron`/`promptsList` e array `SUGGESTED_PROMPTS` de `sidebar.js`, todas as classes `.cu-suggested-*`/`.cu-prompts-*` de `styles.js`. Testado: bundle 225.7kb → 214.9kb (~11kb removidos).

2. **[Fase 2] `[CU-DEBUG3]` nunca tinha sido limpo de `settings-modals.js` — RESOLVED.** `findstr` em todos os ficheiros de `src/` confirma agora zero referências a `CU-DEBUG3` ou `CU-DEBUG4` em qualquer ficheiro.

0. **[Fase 2] Quick Create: botão órfão não esticava + Suggested Prompts: texto sobreposto — RESOLVED**, via VS Code Claude. Quick Create: `container-type: inline-size` + `@container (max-width: 281px)` aplicando `grid-column: 1 / -1` ao último botão. Suggested Prompts: `line-height: 1.3`/`1.35` em título/descrição.

0. **[Fase 2] Layout responsivo multiplataforma — Quick Create + Suggested Prompts — RESOLVED**, via VS Code Claude. Quick Create: `repeat(auto-fit, minmax(90px, 1fr))`. Suggested Prompts: `clamp()` com `cqw` em `font-size`. `min-height: 68px` fixo removido dos cards.

0. **[Fase 2] Sidebar do iPad mais larga que o habitual — investigado, sem causa encontrada no plugin, mitigação defensiva aplicada.** `max-width: min(420px, 45vw)` em `.cu-sidebar` aplicado como tecto de segurança. (Nota: removido posteriormente — ver item RESOLVED da Fase 2 sobre sidebar sem tecto de largura.)

0. **[Fase 2] Texto a extrapolar/cortar em vários componentes — audit sistémico — RESOLVED**, via VS Code Claude. Padrão A (texto+ícone na mesma linha flex): `.cu-button-icon` com `flex-shrink: 0`, `.cu-button-label` com `min-width: 0` + ellipsis. Padrão B (texto puro de comprimento imprevisível): `overflow-wrap: break-word`.

0. **[Fase 2] Sidebar sem tecto de largura + 4 ajustes de UI — RESOLVED**, via VS Code Claude. (1) Removido `max-width` de `.cu-sidebar` — largura passa a ser inteiramente do mecanismo nativo de resize do Obsidian. (2) `.cu-normalize-model-wrap`: `justify-self: start` → `center`. (3) Botão "@" trocado para `_iconButton()` com ícone `"at-sign"`. (4) Selector de modelo do chat: opções passam a mostrar `m.label + (m.free ? "" : " $")`. (5) Bolinha verde decorativa `.cu-chat-model-status` removida de `sidebar.js` e `styles.js` — não tinha ligação a estado real. Testado: bundle 211.5kb → 210.2kb.

---

## Fase 1 — Estabilização Estrutural

### RESOLVED

_(itens de Fase 1 todos RESOLVED — ver histórico de sessões anteriores)_

11. **[3.3] xlsx no Haiku (Claude) não funciona — pendente investigação.**
   docx e zip funcionaram com free tier (Gemini). xlsx funcionou após SheetJS (bundle 690kb). Haiku não conseguiu processar o xlsx — erro não registado. Testar com ficheiro xlsx real no Haiku e registar o erro exacto antes de investigar.

12. **[Fase 4] Groq — manter apenas para Whisper (transcrição de áudio), remover do chat/normalize.**
   Decisão (22/06/2026): `groqApiKey` permanece nas Settings. Classe `GroqAPI` de chat removida (item 8). Futura classe `GroqWhisperAPI` usará endpoint `/openai/v1/audio/transcriptions` com modelo `whisper-large-v3-turbo` (free tier: 7200s/dia). Implementar na sessão de transcrição de áudio.

13. **[Fase 4] Suggested Prompts — reimplementar com comportamento Copilot.**
   Sugerir prompts na aba AI enquanto não há mensagens. Desaparecem assim que o utilizador envia a primeira mensagem (via suggested prompt ou texto próprio). Comportamento idêntico ao Obsidian Copilot. Feature foi removida na Fase 2 por bug de overlap no desktop — reimplementar do zero com layout mais simples.

14. **[Fase 4] Botão/link na sidebar para aceder às opções do plugin (Settings).**
   Restaurar acesso rápido às Settings do plugin directamente da sidebar, sem precisar de ir a Settings → Community Plugins → ClickUp AI.
