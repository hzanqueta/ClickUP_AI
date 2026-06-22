// src/styles.js
'use strict';

function addStyles() {
  const existing = document.getElementById("clickup-plugin-styles");
  if (existing) existing.remove();
  const style = document.createElement("style");
  style.id = "clickup-plugin-styles";
  style.textContent = `
/* ── Design tokens ──
   Typography scale: 10 / 11 / 12 / 14 / 17px
   Radius scale: 6 / 8 / 10 / 12px (pills/circles are exempt)
   Elevation scale: subtle / medium / strong (replaces ad-hoc box-shadows)
   Declared on :root (not .cu-sidebar) because plugin modals (CuModal /
   obsidian.Modal) render their content attached directly to document.body,
   outside the sidebar's DOM subtree entirely — a custom property scoped to
   .cu-sidebar simply doesn't exist for that part of the document, so any
   var(--cu-*) used inside a modal (border-radius, --cu-accent, etc.) would
   silently resolve to nothing/the property's initial value instead of our
   actual design tokens. :root is an ancestor of everything, sidebar and
   modals alike. */
:root {
  --cu-radius-sm: 6px;
  --cu-radius-md: 10px;
  --cu-radius-lg: 12px;
  /* Our own signature color — distinct from Obsidian's theme-dependent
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
  /* rgba(), not color-mix() — color-mix() has no effect on WebKit < 16.2,
     silently leaving the custom property invalid and the glass background
     falling back to fully transparent (confirmed invisible on the Hugo's
     iPad, visible — if faint — on desktop). Plain rgba() has universal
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
  /* Cards are static containers, never clickable themselves — only the
     buttons inside them are. Their hover state exists purely so a card
     doesn't look completely dead under the cursor, so it stays far
     subtler than the button hover/active scale above (which marks real
     interaction). */
  --cu-glass-bg-hover-card: rgba(255, 255, 255, 0.065);
  --cu-glass-highlight-hover-card: rgba(255, 255, 255, 0.18);
}
/* Obsidian sets theme-light/theme-dark on <body> itself — a plain class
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
/* ── Sidebar shell ── */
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

/* ── Shared 3-tier button system ──
   Tier 1: .cu-view-tab — pill/segment tabs (defined below, Main navigation)
   Tier 2: .cu-btn-text-primary / .cu-btn-text-secondary — rectangular text
           buttons. Primary = solid accent, used for the main confirming
           action. Secondary = outline/transparent, used for everything else.
   Tier 3: .cu-btn-icon-ghost — icon-only, invisible until hover/active. */
.cu-btn-text-primary.cu-btn-text-primary, .cu-btn-text-secondary.cu-btn-text-secondary {
  appearance: none;
  -webkit-appearance: none;
  min-height: 38px;
  /* Lets the button shrink below its label's intrinsic width when squeezed
     (e.g. .cu-quick-grid's 3 narrow columns) instead of refusing to shrink
     and overflowing/squeezing its icon — see .cu-button-icon/-label below. */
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

/* UP-020 — central sizing defense for every inline SVG icon _setIcon()
   creates (it adds this class to all of them, sidebar.js). An SVG with no
   width/height attributes of its own has zero intrinsic size — inside a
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

/* ── Main navigation ── */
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

/* ── Cards ── */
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

/* ── Destination card ── */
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
/* The text column needs its own min-width: 0 — without a class on it, the
   plain wrapping <div> defaults to min-width: auto as a flex child and
   refuses to shrink below its content, pushing the row wider than the card. */
.cu-card-empty-copy { min-width: 0; flex: 1; }
.cu-card-empty-title { font-size: 12px; font-weight: 650; color: var(--text-normal); overflow-wrap: break-word; }
.cu-card-empty-text { margin-top: 3px; font-size: 11px; line-height: 1.4; color: var(--text-muted); overflow-wrap: break-word; }

/* ── Current note card ── */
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
   placement only — left-aligned and not stretched to the full grid row. */
.cu-normalize-model-wrap { justify-self: center; }
/* Pattern A (icon + text sharing a flex row): the icon must not shrink
   (flex-shrink: 0) and the text must be allowed to (min-width: 0, plus
   explicit overflow handling) — without both, a squeezed row either
   crushes the icon or lets the text overflow uncontrolled. */
.cu-button-icon { display: inline-flex; flex-shrink: 0; --cu-icon-size: 14px; }
/* Ellipsis here is a last-resort safety net, not the primary strategy —
   .cu-quick-grid's auto-fit columns below mean a label like "Selection"
   normally gets a wider column (or its own row) instead of being squeezed
   into a fixed third of the row width, which is what was actually causing
   "Ne…"/"Su…"/"Sel…" truncation at common widths. This only engages for
   genuinely extreme cases the grid itself can't resolve. */
.cu-button-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cu-last-operation { margin-top: 8px; display: flex; align-items: center; gap: 5px; color: var(--text-faint); font-size: 10px; --cu-icon-size: 11px; }

/* ── Quick create ── */
/* New task / Subtask / Selection are .cu-btn-text-secondary buttons, laid
   out side by side here (icon + label inline, see .cu-button-icon/-label).
   auto-fit + minmax (not a fixed repeat(3, ...)) — a fixed 3-column grid
   forces all 3 buttons into a third of the row's width no matter how
   narrow that is, which is what was truncating "Selection" (the longest
   label) to "Sel…" on a narrow iPad sidebar. With auto-fit, once a column
   can't fit its 90px minimum, the grid drops to 2 (or 1) columns and
   "Selection" gets its own row instead of losing its text. */
/* container-type here (not relying on an ancestor) — this is the exact box
   whose own width decides how many auto-fit columns actually render, and
   that's what the @container query below needs to read. */
.cu-quick-grid { container-type: inline-size; display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 6px; }
/* There are always exactly 3 buttons here (New task / Subtask / Selection),
   added in that fixed order — so the one that ends up alone on its own
   row, when the grid can't fit all 3, is always the 3rd/last one. 3
   columns need 3*90px + 2*6px gap = 282px; below that the grid drops to 2
   columns, orphaning the 3rd button onto its own row at a single column's
   width instead of the full row. Span it across every column whenever
   fewer than 3 fit — harmless when only 1 column fits too (already full
   width then, spanning is a no-op). */
@container (max-width: 281px) {
  .cu-quick-grid > button:last-child { grid-column: 1 / -1; }
}
.cu-view-footer { padding: 1px 3px; display: flex; align-items: flex-start; gap: 5px; color: var(--text-faint); font-size: 10px; line-height: 1.35; --cu-icon-size: 11px; }
.cu-view-footer svg { margin-top: 1px; flex-shrink: 0; }

/* ── AI view toolbar ── */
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

/* ── AI view scroll area + sections ── */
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

/* ── Relevant notes (now a .cu-card, "CURRENT NOTE") ── */
/* .cu-card no longer sits inside .cu-ai-section, so it lost that class's
   padding-bottom/adjacent-sibling spacing that used to create the gap
   before whatever section follows — .cu-card's own padding is on all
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

/* ── Conversation / chat history ── */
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
/* Visual stand-in for the old "Rewriting…" text swap — the button is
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
   (_setupMobileKeyboardObserver) — growing it eats into .cu-ai-scroll's
   flexible space, which pushes the chat shell above the keyboard using
   plain document flow instead of position: fixed. */
.cu-keyboard-spacer { height: 0; flex-shrink: 0; transition: height .15s ease; }

/* ── Chat composer / dock ── */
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
   (border/background/hover handled there) — these are just size/color. */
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

/* ── Shared disabled states ── */
.cu-disabled, .cu-sidebar button:disabled { opacity: .38 !important; cursor: not-allowed !important; pointer-events: none; }

/* ── Compact modal geometry shared by every plugin dialog ── */
.cu-standard-modal {
  /* Fallback only — CuModal.open() sets the real width inline, sized to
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

/* ── Existing panel and modal UI ── */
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
/* .cu-select is a real select element — its background property is what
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
   not fixed UI copy — a long unbroken name (no spaces) needs explicit
   break-word handling, not just the wrapping default block text already gets. */
.cu-picker-row-name { color: var(--text-normal); font-size: 12px; overflow-wrap: break-word; }
.cu-picker-row-sub { margin-top: 2px; color: var(--text-muted); font-size: 10px; overflow-wrap: break-word; }
.cu-picker-empty { padding: 12px; color: var(--text-muted); font-size: 12px; text-align: center; }
.cu-aisettings-select-wrap { position: relative; display: flex; align-items: center; margin: 0 8px; }
.cu-aisettings-select { width: 100%; padding: 7px 24px 7px 8px; border: 1px solid var(--background-modifier-border); border-radius: var(--cu-radius-md); outline: none; appearance: none; -webkit-appearance: none; color: var(--text-normal); background: var(--background-secondary); font-size: 12px; cursor: pointer; }
.cu-aisettings-chevron { position: absolute; right: 8px; pointer-events: none; color: var(--text-faint); }

/* ── Copilot-inspired chat settings modal ── */
.cu-positioned-modal { box-shadow: var(--cu-shadow-strong); }
.cu-chat-settings-modal {
  /* Width comes from .cu-standard-modal + the inline width CuModal.open()
     sets (sidebar-relative) — don't re-fix it here. */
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
   edge and .cu-settings-slider-row — .cu-chat-settings-modal/-content are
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
   instead of the value living up in .cu-settings-slider-top — margin-top
   here replaces what used to be the slider's own margin-top, since the
   slider is now a flex child sized relative to this row, not the column. */
.cu-settings-slider-row-inline { display: flex; align-items: center; margin-top: 9px; }
/* Fixed, right-aligned slot so the four sliders' values (256 / 8192 / 0.7 /
   100, etc.) land in a visually consistent column despite differing digit
   counts. flex-shrink: 0 keeps it from being squeezed as the slider grows. */
.cu-settings-value { flex: 0 0 auto; min-width: 36px; text-align: right; color: var(--text-normal); font-size: 11px; font-variant-numeric: tabular-nums; }
/* input[type="range"].cu-settings-slider (not just .cu-settings-slider):
   measured on-device, this was rendering at a flat 100px — the browser's
   UA-stylesheet intrinsic width for <input type="range">, meaning
   something with higher selector specificity than a single class was
   winning the cascade for the width property (Obsidian's own core styles
   also touch input[type="range"] in places). Raising specificity to
   match, plus !important on width specifically (the one property
   confirmed broken by measurement — not added speculatively to the rest
   of the rule). */
input[type="range"].cu-settings-slider {
  /* The native thumb's center travels the full width of this element's own
     box — at min its left edge lands at this box's left edge, and at max
     its right edge lands at this box's right edge. Insetting the box by
     the thumb's radius (6.5px≈7px, for a 13px-diameter thumb) shifts the
     min-end landing point outward by that same amount, so the thumb
     visually reaches the row's left edge instead of stopping half a
     thumb-width short. The right margin is deliberately 2x the left (14px
     vs 7px): beyond the thumb-radius inset, it also reserves breathing
     room before .cu-settings-value's column starts, so the track doesn't
     run right up to the number. width subtracts left+right margins
     combined (7+14=21), not double one side. calc() instead of
     box-sizing, since this can render inside a modal — outside
     .cu-sidebar's DOM subtree, where .cu-sidebar * { box-sizing:
     border-box; } doesn't apply. flex: 1 1 auto is the primary sizing
     mechanism now (this is a flex child of .cu-settings-slider-row-inline,
     growing to fill the space .cu-settings-value's fixed slot leaves) —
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
  /* Fallback only — settings-modals.js sets the real value/track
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

/* ── Copilot-style context, attachments and persistent chat history ── */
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
/* min-width: 0 is what actually makes the ellipsis below take effect —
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

/* ── Mobile keyboard overlay — preserve exact chat dimensions ── */
body.is-mobile .cu-chat-overlay-active {
  overflow: hidden;
  background: var(--background-primary);
  box-shadow: var(--cu-shadow-medium);
}
body.is-mobile .cu-chat-overlay-placeholder {
  width: 100%;
}

/* ── Touch / coarse-pointer devices ── */
@media (pointer: coarse) {
  .cu-ai-view { min-height: 0; }
  .cu-chat-dock { position: relative; z-index: 4; }
  .cu-chat-dock .cu-chat-input { font-size: 12px !important; }
}

/* ── Narrow panes / touch devices ── */
@media (max-width: 420px) {
  .cu-sidebar-header { padding-inline: 10px; }
  .cu-view-tabs { margin-inline: 10px; }
  .cu-task-view, .cu-ai-view { padding-inline: 10px; }
  .cu-btn-text-primary, .cu-btn-text-secondary { min-height: 42px; }
  .cu-icon-btn { width: 34px; height: 34px; }
}

/* ── AI tab: suggested prompt cards (empty-chat state) ── */
.cu-suggested-prompts {
  flex-direction: column;
  gap: 8px;
  padding: 0;
}
.cu-suggested-prompts-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 4px;
}
.cu-suggested-prompt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--cu-radius-md);
  border: 1px solid var(--cu-border);
  background: var(--cu-surface-raised);
  cursor: pointer;
  transition: background 0.15s;
}
.cu-suggested-prompt:hover {
  background: var(--cu-soft-accent);
}
.cu-suggested-prompt-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.cu-suggested-prompt-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-normal);
}
.cu-suggested-prompt-desc {
  font-size: 11px;
  color: var(--text-muted);
}
.cu-suggested-prompt-icon {
  font-size: 14px;
  color: var(--text-muted);
  flex-shrink: 0;
}
  `;
  document.head.appendChild(style);
}
module.exports = { addStyles };
