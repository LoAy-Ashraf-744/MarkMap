# Review Report: Canvas & Navigation (Milestone 2)

## Review Summary

**Verdict**: **REQUEST_CHANGES**

The Canvas & Navigation implementation introduces the SVG Minimap, Keyboard Navigation, and Multiple Maps/Tabs features. The code is structured well, compiles successfully (`npm run build` passes), and all existing unit tests pass. Offline support is handled correctly (the application uses inline SVGs and has a system font fallback if Google Fonts is unavailable).

However, during verification and stress testing, we identified two major correctness bugs in state persistence and history tracking, along with a navigation usability issue:
1. **Active map ID persistence failure**: Switching tabs does not persist the newly active map ID to `localStorage`. Page reloads revert back to the old active map.
2. **Duplicate history entries on reparenting**: Drag-and-drop reparenting pushes two identical states onto the undo stack, forcing the user to press `Ctrl+Z` twice to undo a single drag-and-drop action.
3. **Keyboard navigation asymmetry**: Pressing `ArrowLeft` on collapsed nodes located on the left side of the mind map fails to expand them and incorrectly jumps to their parent.

---

## Findings

### [Major] Finding 1: Active Map ID is not persisted on switch

- **What**: When switching maps using `switchMap`, the updated active map ID (`markmap-active-map-id`) is not saved to `localStorage`.
- **Where**: `src/state.js`, in `switchMap(mapId)` (lines 168-199).
- **Why**: `switchMap` calls `this.saveToStorage()` at the very beginning of the function when `this.activeMapId` still holds the *old* map ID. It is never called again after `this.activeMapId` is updated to the *new* map ID. As a result, page reloads restore the old map instead of the last active one.
- **Suggestion**: Call `this.saveToStorage()` (or write `markmap-active-map-id` directly to `localStorage`) at the end of `switchMap` after the state is fully loaded and updated.

### [Major] Finding 2: Duplicate history entries pushed during reparenting

- **What**: Drag-and-drop reparenting of a node pushes two identical state snapshots onto the undo stack.
- **Where**: 
  - `src/state.js`, in `reparentNode(nodeId, newParentId)` (line 368).
  - `src/interaction.js`, in `onPointerUp(e)` (line 151).
- **Why**: Both `reparentNode` and `onPointerUp` call `pushHistory()`. Since the node position and parent structure do not change between the end of `reparentNode` and the execution of `onPointerUp`, identical serialized states are appended. This corrupts the undo history, requiring the user to press Undo (`Ctrl+Z`) twice to undo a single reparent action.
- **Suggestion**: Deduplicate state pushes in `pushHistory()` by checking if the serialized representation of the state matches the top of the `undoStack`:
  ```javascript
  pushHistory() {
    if (this.isHistoryTrackingPaused) return;
    const dataStr = JSON.stringify({
      rootId: this.rootId,
      nodes: Array.from(this.nodes.entries())
    });
    if (this.undoStack.length > 0 && this.undoStack[this.undoStack.length - 1] === dataStr) return;
    this.undoStack.push(dataStr);
    this.redoStack = [];
  }
  ```

### [Minor] Finding 3: Keyboard navigation asymmetry on left-side collapsed nodes

- **What**: Left-side collapsed nodes cannot be expanded using `ArrowLeft`. Pressing `ArrowLeft` navigates to their parent (right), while `ArrowRight` expands them but also navigates to their parent.
- **Where**: `src/interaction.js`, in `handleKeyboardNavigation(key)` (lines 259-291).
- **Why**: The collapse expansion logic is hardcoded under `ArrowRight`. For left-side nodes, the children are located to the left. Navigation outwards into children should be mapped to `ArrowLeft`, while navigation inwards to the parent is `ArrowRight`. Under the current logic:
  - Pressing `ArrowLeft` on a collapsed left-side node triggers the fallback logic, which selects the parent (to the right).
  - Pressing `ArrowRight` triggers the expansion logic (expanding leftwards), but then selects the parent (to the right).
- **Suggestion**: Determine the side of the node relative to the root node (e.g. `node.x < root.x` vs `node.x > root.x`) and trigger expansion on `ArrowLeft` for left-side nodes, and on `ArrowRight` for right-side nodes.

### [Minor] Finding 4: Storage pollution on map deletion

- **What**: Deleting the active map writes `markmap-state-null` to `localStorage`.
- **Where**: `src/state.js`, in `deleteMap(mapId)` (lines 220-222).
- **Why**: When the active map is deleted, `this.activeMapId` is set to `null` before calling `this.switchMap(this.maps[0].id)`. Inside `switchMap`, the first call is `this.saveToStorage()`, which writes to the key `markmap-state-null` because `this.activeMapId` is `null`.
- **Suggestion**: In `deleteMap`, switch to the fallback map first, and then perform the cleanup/deletion of the deleted map keys from `localStorage`.

---

## Verified Claims

- **Vite Compilation**: Verified via `npm run build` -> **PASS**.
- **State Unit Tests**: Verified via `node tests/state.test.js` -> **PASS**.
- **Multiple Maps/Tabs CRUD**: Maps can be created, renamed, switched, and deleted in-memory and are rendered correctly -> **PASS**.
- **Minimap Visuals & Interaction**: The SVG minimap draws nodes, edges, and viewport indicators, and allows dragging to pan the viewport -> **PASS**.
- **Offline Resilience**: The app uses native SVG styling and system UI font fallbacks, ensuring offline availability -> **PASS**.

---

## Stress Test Results

- **Page Reload Persistence**: Verified by switching maps and reinstantiating state. **FAILED** (reverts back to original active map on load).
- **Reparent Undo Integrity**: Verified by checking the length of the undo stack and state similarity after reparenting. **FAILED** (pushed duplicate state, requiring double undo).
- **Keyboard Navigation (Left-Side Nodes)**: Verified by analyzing ArrowLeft/ArrowRight transitions on left-side collapsed nodes. **FAILED** (asymmetric behavior).
