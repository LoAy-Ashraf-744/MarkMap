# Review Report - Milestone 2: Canvas & Navigation

## Review Summary

**Verdict**: REQUEST_CHANGES

The changes implemented by `worker_canvas_nav` introduce the SVG Minimap, keyboard navigation, and multiple maps/tabs. Programmatic build (`npm run build`) and state tests (`tests/state.test.js`) compile and pass successfully. However, manual inspection and code analysis reveal critical regressions and correctness issues in UI interaction, undo/redo history integrity, and minimap rendering. 

Most notably, **drag-and-drop reparenting is completely broken in the UI**, and **redo history is wiped out by simply clicking on a node**.

---

## Findings

### [Critical] Finding 1: Drag-and-Drop Reparenting is Broken in the UI
- **What**: Drag-and-drop reparenting does not work.
- **Where**: `src/interaction.js` (lines 135 and 146) and `src/style.css` (around line 278).
- **Why**: When dragging a node, the mouse pointer is always inside the boundaries of the dragged node. Since the dragged node has `pointer-events: auto` (which is default for `.node` in `src/style.css`), calling `document.elementFromPoint(e.clientX, e.clientY)` always returns the dragged node itself (or one of its child elements). Since `targetNode.dataset.id === this.selectedNodeId` is true, the code rejects reparenting. Thus, it is impossible to hover over or drop onto a target parent node.
- **Suggestion**: Disables pointer events on the dragged node during drag operations so that `elementFromPoint` can detect the node underneath.
  - In `src/interaction.js` on pointer down / drag start, add a class `is-dragging` to the dragged element (or set `el.style.pointerEvents = 'none'`).
  - Restore the class/style on pointer up.
  - In `src/style.css`, add: `.node.is-dragging { pointer-events: none; }`.

### [Major] Finding 2: Redo Stack Wiped and Undo Polluted on Simple Click Selection
- **What**: Simply clicking on a node (to select it) clears the redo stack and pushes a duplicate state to the undo stack.
- **Where**: `src/interaction.js` lines 104-118 (`onPointerDown`) and lines 144-152 (`onPointerUp`).
- **Why**: In `onPointerDown`, when clicking a node, `this.isDragging` is set to `true` unconditionally. On `onPointerUp`, the code checks `if (this.isDragging && this.selectedNodeId)` and calls `this.state.pushHistory()` unconditionally. This pushes a duplicate state to the undo stack and clears the redo stack even if the node did not move.
- **Suggestion**: Save the node's starting coordinates `(x, y)` in `onPointerDown`. In `onPointerUp`, check if the node actually moved or was reparented, and only push history if it moved and was not reparented.
  ```javascript
  // Save starting pos in onPointerDown
  this.dragStartPos = { x: node.x, y: node.y };
  
  // In onPointerUp, check if moved
  const node = this.state.getNode(this.selectedNodeId);
  const moved = node && (node.x !== this.dragStartPos.x || node.y !== this.dragStartPos.y);
  ...
  if (moved && !reparented) {
    this.state.pushHistory();
  }
  ```

### [Major] Finding 3: Double History Push on Reparenting
- **What**: Reparenting a node pushes two identical states to the history stack.
- **Where**: `src/state.js` line 368 (`reparentNode`) and `src/interaction.js` line 151 (`onPointerUp`).
- **Why**: Both `this.state.reparentNode(...)` and `onPointerUp` call `this.state.pushHistory()`. This causes the undo stack to contain two consecutive identical states. The user has to click Undo twice to revert the reparenting.
- **Suggestion**: Ensure `pushHistory()` is not called in `onPointerUp` if a reparenting action was taken.

### [Minor] Finding 4: Minimap Selection Indicator Desync
- **What**: The minimap selected node dot does not update immediately when selection changes via clicking or keyboard navigation.
- **Where**: `src/interaction.js` (lines 35-47, `selectNode`) and `src/minimap.js` (lines 145-148).
- **Why**: `selectNode` only manipulates classes of DOM nodes on the main canvas. It does not notify the minimap. Unless a pan, zoom, or state change occurs, the minimap node selection visual representation becomes out-of-sync.
- **Suggestion**: Trigger `minimap.render()` when selection changes. In `src/main.js`, monkeypatch `interactions.selectNode` similar to `updateTransform` to call `minimap.render()`.

### [Minor] Finding 5: Redundant Minimap Render Calls
- **What**: Minimap is rendered twice on every state change.
- **Where**: `src/main.js` lines 48-52 and 90-94.
- **Why**: `state.onStateChange` calls both `renderer.render()` (which is monkeypatched to call `minimap.render()`) and `minimap.render()` directly.
- **Suggestion**: Remove `minimap.render()` from `state.onStateChange` since it is already covered by the monkeypatched `renderer.render()`.

---

## Verified Claims

- **Vite compilation succeeds** → verified via running `npm run build` → **PASS**
- **State unit tests pass** → verified via running `node tests/state.test.js` → **PASS**
- **Offline functionality** → verified via checking dependencies (zero external JS dependencies, fallback system-ui fonts exist in CSS) → **PASS**
- **Multi-map storage isolation & legacy migration** → verified via analyzing `src/state.js` load/save logic → **PASS**

---

## Coverage Gaps

- **E2E UI Test coverage** — Risk level: **High** — Recommendation: **Investigate/Implement**. Programmatic state tests do not catch pointer-based UI bugs (like the drag-and-drop pointer-events issue). Basic E2E tests using Playwright should be added to verify dragging, dropping, and tab selection.

---

## Unverified Items

- **Visual layout rendering under extreme zoom/pan** — Reason not verified: No browser execution environment available for manual rendering check. Verified code logic instead.

---

## Adversarial Stress Test Challenges

### [Critical] Challenge 1: Mouse click acts as history invalidator
- **Assumption challenged**: Dragging/dropping mouse interactions only push history when a mutation actually occurs.
- **Attack scenario**: User selects a node, clicks undo to undo a previous operation, then clicks another node to inspect it.
- **Blast radius**: Redo history is permanently cleared, and the undo stack is polluted with duplicate states, breaking core application undo/redo flow.
- **Mitigation**: Implement coordinate comparison or move tracking flags to isolate actual drag mutations from selection clicks.

### [Critical] Challenge 2: Pointer events block drop target sensing
- **Assumption challenged**: `document.elementFromPoint` can sense underneath a dragged node.
- **Attack scenario**: User drags Node A over Node B. Since Node A is directly under the pointer, it shields Node B from pointer sensing.
- **Blast radius**: Drag-and-drop reparenting fails to execute in the browser.
- **Mitigation**: Temporarily apply `pointer-events: none` to the node being dragged.
