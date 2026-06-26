## 2026-06-25T22:15:11Z

Create the Playwright page object model (POM) helper at `tests/helpers/mindmap-model.js` and implement the 50 Tier 1 Feature Coverage E2E test cases at `tests/tier1_features.spec.js` based on our designed test cases.

Here is the designed POM structure for `tests/helpers/mindmap-model.js`:
- Encapsulate selectors for:
  - Toolbar buttons: `#add-node-btn`, `#layout-btn`, `#theme-btn`, `#export-btn`, `#presentation-btn`, `#search-input`, `#search-next`, `#search-prev`, `#search-count`, `#search-filter-toggle`
  - Tabs: `.tab-bar`, `.tab-item`, `#add-tab-btn`, `.tab-close`
  - Minimap: `.minimap-panel`, `#toggle-minimap-btn`, `.minimap-viewport`
  - Presentation controls: `#presentation-prev`, `#presentation-next`, `#presentation-exit`, `#presentation-index`
  - Node elements: `.node`, `.node-content`, `.node[data-id]`, `input.node-input`
  - Export elements: `#export-dropdown` / `#export-svg-btn`, `#export-png-btn`, `#export-json-btn`
  - Templates: `#template-overlay`, `.template-option`
  - Connector labels: `.edge-label` or `[data-testid="edge-label"]`
- Implement helpers like:
  - `goto()` (opens the page, clears localStorage, and reloads)
  - `getRootNodeId()` (gets the root node's data-id)
  - `selectNode(id)`
  - `addNode(parentId, text)` (clicks selectNode, clicks add node, fills text, hits enter)
  - `editNodeText(id, newText)` (double clicks node-content, fills input, hits enter)
  - `deleteNode(id)` (selects node, presses Backspace/Delete)
  - `shiftSelectNodes(ids)` (clicks each node while holding Shift key)
  - `dragSelectionBox(fromX, fromY, toX, toY)` (simulates dragging a box to multi-select)
  - `changeSelectedNodesColor(colorClass)`
  - `toggleMinimap()`
  - `exportMap(format)` (captures file download for 'svg', 'png', or 'json')
  - `searchNodes(query)`
  - `toggleFilterMode()`
  - `loadTemplate(templateName)`
  - `enterPresentationMode()`
  - `navigatePresentation(direction)` ('next' or 'prev')
  - `exitPresentationMode()`
  - `addTab()`
  - `switchTab(tabIndex)`
  - `closeTab(tabIndex)`
  - `pressKey(key)`

For `tests/tier1_features.spec.js`:
- Implement exactly 50 test cases, 5 for each of the 10 features (minimap, multiselect, export, richcontent, search, templates, presentation, keyboard, labels, tabs).
- Label each test clearly with its test ID (e.g. `minimap-01: ...`).
- Use standard Playwright matchers and assertions.
- Verify that `npx playwright test --list` succeeds and lists all these test cases.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Provide a detailed handoff report when complete. Work in d:\LearningAndPrograming\Projects\markmap\.agents\worker_e2e_m2\ directory.
