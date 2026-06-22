# Phase Map — ClickUp AI (Obsidian Plugin)

## Histórico

Este projecto nasce a partir da extracção do bundle `main.js` v2.0.19, gerado numa
sessão externa com o ChatGPT, a partir da base anterior do projecto **PMS ClickUp
Obsidian Plugin** (pasta `Prototype\clickup_plugin_install`, agora descontinuada).

A v2.0.19 introduziu melhorias estruturais significativas (sistema de tabs
Tasks/AI, cards com hierarquia visual, chat persistente, `@` context, anexos)
mas foi gerada de forma rápida e sem processo de fases — resultando em código
funcional mas com problemas estruturais e de qualidade que precisam de
estabilização antes de qualquer feature nova.

---

## Fase 1 — Estabilização Estrutural

**Status:** DONE

**Objectivo:** Corrigir bugs estruturais e débito técnico herdados do v2.0.19
antes de retomar qualquer trabalho de feature nova (v1.6b / `@` mention
attach já está implementado nesta base — falta apenas estabilizar).

**Dependências:** Nenhuma (fase inicial deste projecto).

**Done criteria:**
- Os 6 itens identificados na auditoria estrutural resolvidos ou conscientemente adiados
- Build limpo (`node build.js`)
- Smoke test real no iPad aprovado
- `src/` reformatado onde necessário (sem código minificado numa linha)

**Initial reference doc:** Bundle `main.original.js` (v2.0.19, gerado externamente)

**Docs actualizados nesta fase:** `phase_map.md` (criado), `open_issues.md` (criado)

**Linked Upstream Proposals:** "Descontinuar Prototype\clickup_plugin_install" (aprovado)

**Completion date:** 2026-06-20 — todos os done criteria confirmados pelo
histórico em `open_issues.md` (12 itens estruturais + 3 sub-fases 1.1/1.2/1.3,
todos RESOLVED; build limpo confirmado em cada ronda; smoke test real no iPad
aprovado, log de sessão "plugin carrega e funciona"). Fechada retroactivamente
nesta sessão — o trabalho já estava concluído, só a documentação estava
desactualizada (Fase 2 já tinha ~26 itens tratados em `open_issues.md` sem a
Fase 1 alguma vez ter sido fechada aqui).

---

## Fase 2 — Adequação Visual da UI/UX

**Status:** DONE

**Objectivo:** Refinamento visual e de consistência da interface sobre a base
já estabilizada na Fase 1 — paleta própria, padronização de componentes
(botões, modais, sliders), correcção de bugs visuais reais, limpeza de débito
residual.

**Dependências:** Fase 1 (DONE).

**Done criteria:**
- Itens OPEN actuais resolvidos ou conscientemente adiados:
  - Botão "@": dimensão corrigida (fix CSS pronto, enviar ao VS Code Claude)
  - Marcador de modelo pago `✦` → `$`
  - Quick Create no iPad: truncamento de texto (ou formalmente adiado para o backlog)
- Build limpo (`node build.js`)
- Confirmação visual real no iPad e desktop

**Initial reference doc:** Auditoria visual pós-Fase 1 + Upstream Proposal
"Sistema de Identidade Visual v1" (aprovado)

**Docs actualizados nesta fase:** `phase_map.md` (Fase 2 aberta formalmente
nesta sessão, retroactivo a ~26 itens já tratados em `open_issues.md`);
`upstream_proposals.md` (recriado do zero, UP-018 a UP-021, continuando a
numeração do `upstream_proposals_v1.5.2_ARCHIVE.md` — conteúdo de UP-001 a
UP-017 **não foi migrado**, só existe no archive, mantido por decisão do
Hugo até consolidação futura); `PMS_ClickUp_Plugin_Reference.docx` (novo,
criado nesta sessão — arquitectura/features actuais; o `_ARCHIVE.docx`
v1.5.2 mantido intacto, sem alteração)

**Linked Upstream Proposals:** "Sistema de Identidade Visual v1" (aprovado,
implementado); "Indicadores de capacidade do modelo + Transcrição de áudio"
(UP-019, proposed, não iniciada); "Consolidar sizing de ícones SVG" (UP-020,
resolved); "Native select popup branco no Windows" (UP-021, resolved)

**Completion date:** 2026-06-21 — todos os done criteria confirmados:
zero itens OPEN em `open_issues.md` (13 itens RESOLVED nesta sessão,
incluindo redesenho da linha de acções do chat, Identidade Glass completa
— cards/botões/tabs —, hierarquia de tipografia, slider, anel de foco +
popup nativo, remoção do Chat History + Save Manual + bug crítico do
teclado preso, e a limpeza/optimização final — UP-020 + fixes pequenos);
build limpo confirmado em todas as rondas; confirmação visual real no
iPad e desktop extensiva ao longo de toda a sessão.

---

## Fase 3 — Revisão e Correção da Lógica de Funcionamento

**Status:** IN PROGRESS

**Objectivo:** Revisão e correcção da lógica de funcionamento do plugin
(comportamento funcional, não visual), dividida em 4 sub-fases por área:

- **3.1 — Aba Task:** toda a lógica de criação/extracção/envio de tasks
  (New task/Subtask/Selection, normalize, anexos processados nesta aba).
- **3.2 — Aba AI:** toda a lógica do chat (modelos, parâmetros, contexto,
  anexos no chat).
- **3.3 — Configuração do plugin:** settings em si (Chat Settings, AI
  Settings, ClickUp Settings).
- **3.4 — Outros:** o que não couber nas 3 acima.

**Dependências:** Fase 2 (DONE).

**Done criteria:** Cumulativo/aberto — itens adicionados a `open_issues.md`
conforme forem surgindo em testes reais (mesmo padrão da Fase 2). Cada
sub-fase (3.1–3.4) é considerada fechada quando zero itens OPEN tagueados
nela. Fase 3 fecha quando as 4 sub-fases estiverem fechadas.

**Initial reference doc:** Nenhum — revisão feita contra comportamento
esperado real (não há spec/CSD escrita para a lógica funcional).

**Docs actualizados nesta fase:** `phase_map.md` (Fase 3 aberta, estrutura
3.1–3.4 definida); `open_issues.md` (3 itens iniciais registados).

**Linked Upstream Proposals:** —

**Completion date:** —
**Docs actualizados nesta fase:** `phase_map.md` (Fase 3 aberta, estrutura
3.1–3.4 definida); `open_issues.md` (itens 2–14 registados e actualizados
ao longo das sessões de 21–22/06/2026).

**Linked Upstream Proposals:** UP-022 (badges de capacidade por modelo —
implementado); UP-023 (toggle imageFallbackEnabled — implementado).

**Alterações desta fase (22/06/2026):**
- Migração multi-provider completa (Gemini, Claude, OpenAI) — Groq removido
  do chat/normalize; `groqApiKey` mantido para Whisper futuro (item 12)
- Suporte a anexos docx/xlsx/zip no chat via SheetJS mini (bundle 681kb)
- Fix Claude API 400: `temperature` e `top_p` mutuamente exclusivos
- Defaults de geração ajustados: `chatTemperature: 0.3`, `chatTopP: 0.9`
- UP-022/023 RESOLVED: badges ⚡👁$ em 4 dropdowns + toggle fallback vision
- Git inicializado na pasta do projecto
- `open_issues.md` restaurado após corrupção de encoding

**Itens OPEN pendentes (fecho da Fase 3):**
- Items 4, 9, 10: pendente teste iPad
- Items 5b, 6: decidir após testes
- Item 11: xlsx no Haiku — pendente investigação
- Items 13, 14: próxima sessão

**Completion date:** —
