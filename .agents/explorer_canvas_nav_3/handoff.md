# Handoff Report — explorer_canvas_nav_3

## 1. Observation
We analyzed the following files in the codebase:
- `index.html`: Contains canvas elements:
  ```html
  <div id="canvas-container">
    <div id="canvas">
      <svg id="edges-layer">...
      <div id="nodes-layer"></div>
    </div>
  </div>
  ```
- `src/state.js`: Stores state in a Map and persists under `'markmap-state'` (line 62):
  ```javascript
  const saved = localStorage.getItem('markmap-state');
  ```
  It pushes history (`undoStack`) but only does so in-memory unless saved (line 15-23).
- `src/renderer.js`: Overwrites `this.state.onStateChange` in constructor:
  ```javascript
  this.state.onStateChange = () => this.render();
  ```
- `src/interaction.js`: Listens to `keydown` on window:
  ```javascript
  window.addEventListener('keydown', this.onKeyDown.bind(this));
  ```
  And handles keyboard actions (lines 178-217) but currently has no arrow key mapping. It updates canvas transform:
  ```javascript
  updateTransform() {
    this.canvas.style.transform = `translate(${this.transform.x}px, ${this.transform.y}px) scale(${this.transform.scale})`;
  }
  ```
- `src/main.js`: Boots up the app (line 33-35):
  ```javascript
  const state = new MindMapState();
  const renderer = new Renderer(state, canvas, nodesLayer, edgesLayer);
  const interactions = new InteractionManager(state, renderer, container, canvas);
  ```

---

## 2. Logic Chain
- **Minimap viewport calculation**: The canvas-container's bounding box can be transformed by the zoom/pan transform in `InteractionManager` to find the exact viewport coordinates in canvas space.
  - Viewport bounds: `vX1 = -t.x / t.scale`, `vY1 = -t.y / t.scale`, etc.
  - Mapping these bounds onto a `<canvas>` element using a calculated aspect ratio scale factor allows rendering a miniature representing the viewport.
- **Single-instance State Swapping**: Simply changing the active `mapId` inside the existing `state` instance and reloading from storage is safer than creating a new `state` instance because `main.js` contains closures bound to `state`. If we swapped the instance itself, those closures would refer to the old state instance. Thus, updating the state in place prevents breaking toolbar event listeners.
- **Keyboard arrow key navigation**:
  - Up/Down navigation can be implemented by looking up `curr.parent`, getting its children sorted by their `y` coordinate, and shifting focus to the previous/next sibling.
  - Left/Right navigation can look up `curr.parent` and `curr.children`, filter them based on whether their `x` coordinate is less or greater than `curr.x`, and select the closest candidate.

---

## 3. Caveats
- Since there are no unit tests in this project (as observed in `package.json`), all verification must be done manually via the browser by starting the dev server (`npm run dev`).
- The keyboard navigation filters candidates by horizontal coordinate `x`. If a user drags children such that they overlap vertically or horizontally, the closest candidate might jump unexpectedly, but this is handled by sorting candidates by vertical proximity first.

---

## 4. Conclusion
Milestone 2 can be cleanly implemented by adding two new modules: `src/minimap.js` and `src/mapManager.js`, and adjusting event hooks in `src/interaction.js` and `src/state.js` as detailed in `analysis.md`. The design is completely backwards-compatible and does not break undo/redo, auto-layout, or drag-and-drop.

---

## 5. Verification Method
1. Start the Vite dev server using `npm run dev`.
2. Open the page and verify the Tab bar is rendered. Check that double clicking on tabs renames them and clicking `New Map` initializes a separate map.
3. Check that the minimap updates when adding/dragging/deleting nodes, and drag/click on the minimap centers the viewport.
4. Select a node, use the Arrow keys, and check that focus shifts as expected. Zoom in and navigate off-screen; verify that the canvas auto-pans to center the newly selected node.
