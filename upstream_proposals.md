# Upstream Proposals — ClickUp AI

_Vivo. Numeração contínua a partir de `upstream_proposals_v1.5.2_ARCHIVE.md`
(geração anterior do projecto, terminou em UP-017). Cada proposal: Type,
Status (Proposed/Accepted/Rejected/Deferred), Description, Impact if
accepted, Impact if rejected._

---

## UP-018 — Sistema de Identidade Visual v1

**Type:** Improvement

**Status:** Accepted — IMPLEMENTED (ver `open_issues.md`, Fase 2)

**Description:** Sistema de 3 níveis de botão (Tab/Texto/Ícone-ghost),
paleta própria `--cu-accent` (#5B6EE8), largura de modais consistente,
sliders com fill dinâmico, simplificação do Chat Settings. Baseado em
screenshots reais do estado anterior, comparação com Obsidian Copilot
(layout/padrão, não cor).

**Impact if accepted:** Consistência visual em toda a sidebar/modais;
implementado, confirmado pelo Hugo no iPad/desktop.

**Impact if rejected:** N/A — já implementado.

---

## UP-019 — Indicadores de capacidade do modelo + Transcrição de áudio

**Type:** Improvement

**Status:** Proposed (parcialmente descartado, ver nota)

**Description:** Badge de capacidade tipo "vision" nos selectors de
modelo — **descartado**: confirmado em `api-ai.js` que os 5 modelos
actuais (Gemini Lite/Flash/2.5, Haiku, Sonnet) processam imagem/PDF de
forma equivalente, badge não diferenciaria nada. Transcrição de áudio
permanece como feature nova maior, não scoped ainda (pipeline,
localização na UI, modelo dedicado vs serviço externo).

**Impact if accepted:** Suporte a anexos de áudio no chat — feature nova,
precisa de sessão de scoping própria.

**Impact if rejected:** Sem mudança; anexos continuam limitados aos
formatos já suportados (imagem, PDF, docx, xlsx, json, yaml, html).

---

## UP-020 — Consolidar sizing de ícones SVG numa classe central (`cu-inline-icon`)

**Type:** Improvement

**Status:** Resolved — implementado via VS Code Claude (sessão de limpeza
final da Fase 2). Classe central `.cu-inline-icon` com `--cu-icon-size`
criada; 21 das 22 regras `svg { width/height }` sem defesa migradas
(a 22ª contagem original estava errada — só havia 21 candidatos reais,
as outras 2 já tinham a defesa completa). Build limpo, confirmado
selector a selector contra o inventário original. Auditoria identificou
15 ícones em contexto `flex`/`inline-flex` real (risco genuíno do bug),
6 em `display: grid` (defesa aplicada por consistência, não prioridade
de teste) — lista completa em `open_issues.md`. Confirmação visual no
iPad pendente.

**Description:** Origem: bug real encontrado e corrigido nesta sessão —
ícone SVG novo (`cu-chat-act-btn`) colapsava para `width: 0px` no iPad
(Safari/WebKit) porque a regra CSS só tinha `width`, sem `flex-basis`/
`min-width` a reforçar; SVG sem atributos `width`/`height` próprios tem
tamanho intrínseco 0, e num container flex isso colapsa o item mesmo com
`width` declarado em CSS. A regra `.cu-icon-btn svg` (toolbar) já tinha a
defesa (`min-width` + `flex: 0 0 16px`), e foi por isso que só os ícones
*novos* desta sessão tiveram o problema — não os antigos.

Proposta: centralizar numa única classe `.cu-inline-icon` (já aplicada
automaticamente a todo SVG criado por `_setIcon()`) com a defesa completa
via variável CSS `--cu-icon-size`, eliminando ~15-20 regras `svg {
width/height }` duplicadas espalhadas por `styles.js`. Inclui auditoria
de todos os ícones pequenos existentes (`relevant-note-icon`,
`settings-help`, `context-token-icon`, etc.) para confirmar se algum
sofre do mesmo bug sem nunca ter sido reportado (ícone de 11-13px em
falta é fácil de não notar).

**Impact if accepted:** Um único ponto de manutenção para sizing de
ícones; elimina classe de bug recorrente (SVG colapsando em flex no
iPad) de forma sistémica, não só pontual. Risco: toca ~15-20 selectors,
precisa de confirmação visual de cada ícone afectado no iPad e desktop
depois da mudança — sessão própria, não patch rápido.

**Impact if rejected:** Continuamos a corrigir caso a caso, sempre que um
ícone novo for adicionado e alguém reportar que "não aparece no iPad" —
mesmo padrão de bug pode repetir-se silenciosamente em ícones já
existentes nunca testados de perto.

Awaiting approval to proceed.

---

## UP-021 — Substituir `<select>` nativo por dropdown custom (modelo AI)

**Type:** Improvement

**Status:** Resolved (causa raiz era `background: transparent`, não o
`<select>` nativo em si — ver achado técnico abaixo). A proposta de
substituir por dropdown custom já não é necessária para o caso original;
mantida como nota histórica e para qualquer `<select>` futuro que precise
manter fundo transparente por design.

**Description:** O popup nativo da lista de opções do selector de modelo
AI (`select.cu-chat-model-select`, partilhado entre o chat e o normalize)
aparece branco no Windows desktop mesmo com o plugin em tema escuro do
Obsidian. Investigado nesta sessão: `color-scheme: dark` foi aplicado ao
`<select>` mas não teve efeito. Pesquisa confirmou que isto é uma
limitação de plataforma, não um bug do plugin — o popup de um `<select>`
nativo é desenhado pelo SO/Electron a nível do processo principal
(`nativeTheme.themeSource`), fora do alcance do CSS de um plugin. Um
thread oficial do fórum do Obsidian sobre o mesmo sintoma (popup branco
num tema escuro) confirma isto, com resposta de moderador apontando para
configuração do SO, não da app.

Única forma real de controlo total: substituir o `<select>` nativo por
um dropdown HTML/CSS próprio (lista custom, não elemento `<select>`).

**Actualização**: o mesmo sintoma foi reportado também em
`.cu-aisettings-select` (dropdowns WORKSPACE/SPACE/FOLDER/LIST do modal
"Set Active Context"), não só no `.cu-chat-model-select` original.
Testadas duas variações de `background` sólido escuro no `:focus` sem
qualquer efeito no popup — reforça que não é uma propriedade CSS do
`<select>` em si que controla isto, consistente com a conclusão da
pesquisa (limite do processo principal do Electron). Confirma que isto
não é um caso isolado — afecta todo `<select>` nativo no plugin.

**Achado técnico chave**: não é a cor usada que quebra o popup — é o
próprio acto de definir qualquer regra `:focus` customizada no
`<select>`. Testado: cor translúcida (glass) → popup branco; cor sólida
escura (`--background-modifier-hover`) → popup branco igual; **nenhuma**
regra `:focus` customizada (comportamento 100% nativo) → popup volta a
ficar escuro. Hipótese: o Chromium/Electron do Obsidian só usa o popup
"tema escuro do SO" quando reconhece o `<select>` como puro nativo
não-estilizado; qualquer `:focus` definido pelo autor (CSS do plugin)
parece desqualificar essa detecção e cai para o skin branco de fallback,
independentemente da cor escolhida. Regra prática até `<select>` nativo
ser substituído (ver proposta abaixo): **nunca definir `:focus` custom
nestes elementos** — é pior que não ter nenhum, porque troca "anel nativo
feio" por "popup branco ilegível", uma troca pior. Os `.cu-select`/
`.cu-aisettings-select` desta sessão foram revertidos para 100% nativo
por causa disto.

**Causa raiz confirmada (não é a teoria do `:focus` acima — essa foi
testada e descartada)**: é o `background: transparent` do `<select>`.
Removidas as regras `:focus` de `select.cu-chat-model-select` por
completo (manteve só `outline: none` incondicional) e o popup continuou
branco — descarta a pseudo-classe `:focus` como causa. Trocado depois
`background: transparent` → `background: var(--background-secondary)`
(cor sólida) e o popup passou a escuro correctamente. Conclusão: o
Chromium/Electron parece usar a cor de fundo sólida do próprio
`<select>` para decidir a aparência do popup nativo — com `transparent`
não tem nada para "amostrar" e cai no skin branco por defeito; com uma
cor sólida opaca, consegue inferir tema escuro correctamente. Isto
explica também por que `.cu-aisettings-select`/`.cu-select`
(WORKSPACE/SPACE/FOLDER/LIST) sempre funcionaram bem — já usavam
`background: var(--background-secondary)` desde o início, nunca
`transparent`.

**RESOLVIDO**: `select.cu-chat-model-select` (selector de modelo AI,
chat + normalize) — trocado para fundo sólido, popup confirmado escuro
pelo Hugo, aceite o novo visual (deixa de ser transparente/"flutuante"
na barra, ganha uma pílula visível). Não é mais um caso aberto deste
UP-021, mas mantenho o achado da causa raiz aqui por ser a explicação
definitiva de todo o padrão.

**Impact if accepted:** Resolve definitivamente a inconsistência visual
no Windows desktop; dá controlo total sobre hover/active/cores. Custo:
mais código para manter, replicar comportamento de teclado/acessibilidade
que o `<select>` nativo dá de graça, testar em iPad e desktop.

**Impact if rejected:** Popup continua branco no Windows desktop ao abrir
o selector — inconsistência visual menor, sem impacto funcional.

---

## UP-022 — Verificação real de tier (free vs pago) na cadeia "Automático"

**Type:** Assumption

**Status:** Accepted (21/06/2026) — implementação ainda não iniciada,
fica para sub-fase 3.2 junto com item 5c/5d em `open_issues.md`.

**Description:** A cadeia "Automático (Free Tier)" (item 4,
`open_issues.md`) assume que os modelos escolhidos (Groq GPT-OSS-120B,
Gemini Lite, Groq Qwen3.6-27B, Gemini Flash) correspondem ao free tier de
cada provider, mas não verifica o tier real da API key do utilizador —
nenhuma chamada a endpoint de billing/plano antes ou depois de usar a
key. O rótulo "Free Tier" no Notice/UI é nominal (suposição de design),
não uma garantia verificada. Risco prático: uma key paga do mesmo
provider seria usada do mesmo jeito pela cadeia "Automático", consumindo
cota paga silenciosamente sob o rótulo "Free Tier".

**Impact if accepted:** Investigar se cada provider (Gemini, Claude,
OpenAI, Groq) expõe endpoint de billing/tier consultável de forma
simples. Se sim: implementar checagem real antes de rotular a resposta
como "Free Tier". Se não (provável para pelo menos alguns providers):
decidir entre (a) renomear a feature para algo que não prometa "free
tier" como garantia (ex. "Automático (modelos leves)"), ou (b) manter a
suposição como está, documentando a limitação visivelmente no settings/
tooltip ao lado da opção.

**Impact if rejected:** Feature continua rotulada "Free Tier" sem
garantia real — risco de uso silencioso de cota paga sem o utilizador
perceber.

---

## UP-022 — Indicadores de capacidade por modelo nos dropdowns

**Type:** Improvement

**Status:** Accepted — PRIORITY, implementar na próxima sessão

**Description:** Adicionar badges visuais de capacidade nos dropdowns de
seleção de modelo (Task tab, AI tab, Settings). Três capacidades a
indicar:
- 👁 Vision — modelo processa imagens/PDF/Excalidraw (Gemini ambos,
  Claude ambos, OpenAI ambos; não Groq GPT-OSS-120B)
- ⚡ Fast — modelo leve/rápido (Gemini Lite, Haiku, GPT-mini)
- $ — modelo pago (já existe, manter)
Implementação: adicionar campo `vision: bool` e `fast: bool` em cada
entrada de `NORMALIZE_MODELS`/`CHAT_MODELS` em `constants.js`. Nos
dropdowns, compor o label como:
  `${m.label}${m.fast ? " ⚡" : ""}${m.vision ? " 👁" : ""}${m.free ? "" : " $"}`
Usar os mesmos badges nas duas abas (Task + AI) e nos dois dropdowns de
Settings. Guard de vision: se utilizador seleciona modelo sem `vision:
true` e tenta normalizar imagem/PDF/Excalidraw, mostrar Notice claro
("Este modelo não suporta vision. Seleciona Gemini ou Claude.") em vez
de erro genérico da API.

**Impact if accepted:** UX mais clara, utilizador sabe o que cada modelo
faz antes de selecionar. Guard elimina erros confusos de API quando
modelo não suporta o tipo de ficheiro.

**Impact if rejected:** Utilizador descobre limitações de vision por
erro em runtime, sem orientação prévia.

---

## UP-023 — Toggle de fallback vision nas Settings

**Type:** Improvement

**Status:** Accepted — PRIORITY, implementar na próxima sessão

**Description:** Adicionar toggle em Settings para ativar/desativar o
fluxo de fallback automático para processamento de imagem/vision
(`IMAGE_FREE_TIER_CHAIN`). Quando desativado, o plugin usa o modelo
selecionado diretamente e mostra erro normal se falhar — sem fallback
silencioso. Label sugerido: "Use free tier fallback for images" com
descrição: "Automatically tries Gemini → Groq Qwen when processing
images, PDFs, and Excalidraw drawings. Disable if you prefer to use
your selected model directly." Setting nova: `imageFallbackEnabled`
(bool, default: true) em `DEFAULT_SETTINGS`. Guard em
`cmdNormalizeWithModel`: se `!settings.imageFallbackEnabled`, skip
`IMAGE_FREE_TIER_CHAIN` e usa modelo selecionado direto.

**Impact if accepted:** Utilizador com modelos pagos configurados pode
desativar o fallback e ter comportamento previsível. Evita uso
inesperado de modelos diferentes do selecionado.

**Impact if rejected:** Fallback sempre ativo — utilizador com chave
paga pode ter imagens processadas por Gemini free sem perceber.


