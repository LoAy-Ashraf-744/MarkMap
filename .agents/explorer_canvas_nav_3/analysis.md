# Milestone 2 Analysis: Canvas & Navigation

## Overview
This report outlines the technical design and proposed changes to implement Milestone 2: Canvas & Navigation for Markmap. The plan introduces three main features:
1. **Minimap / Overview Panel**: Displays a miniature view of all visible nodes and a highlighted viewport indicator. Supports click/drag to pan the canvas.
2. **Keyboard-First Navigation**: Allows arrow-key traversal through sibling nodes (Up/Down) and parent-child hierarchies based on horizontal visual coordinates (Left/Right).
3. **Multiple Maps & Tabs**: Supports multiple mind maps with independent undo/redo stacks, persistence to localStorage, and map tab renaming/deletion.

---

## 1. Architectural Strategy

To keep the application modular and prevent regressions in existing features (like undo/redo, drag-and-drop reparenting, and auto-layout), we propose introducing two new modular helper classes:
- `src/minimap.js`: Manages rendering the mind map nodes onto a `<canvas>` element and handling interaction logic to pan the main viewport.
- `src/mapManager.js`: Handles managing the list of active maps, tab rendering, map switching, and tab renaming/deletion.

Additionally, we will modify:
- `src/state.js`: To isolate storage keys for each map (`markmap-state-${mapId}`) and serialize/deserialize the history stack (`undoStack` and `redoStack`).
- `src/interaction.js`: To support keyboard event listeners and viewport transform hooks.
- `src/main.js`: To glue these components together.

By using a **single-instance swap** approach in `state.js`, where the active `MindMapState` instance updates its content and switches its active map ID in place, we avoid stale-closure references inside `main.js` and prevent breaking existing event listeners.

---

## 2. Detailed File Changes

### 2.1. `index.html`
We will insert a tab bar directly below the main toolbar, and insert the minimap container inside `#canvas-container`.

#### Proposed Changes:
```html
<!-- Inside index.html, directly below <header class="toolbar"> -->
<div id="tabs-bar" class="tabs-bar">
  <div class="tabs-container" id="tabs-container">
    <!-- Rendered dynamically by MapManager -->
  </div>
  <button id="new-map-btn" class="btn btn-secondary">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"></path></svg>
    New Map
  </button>
</div>

<!-- Inside <div id="canvas-container">, next to <div id="canvas"> -->
<div id="minimap-container">
  <canvas id="minimap-canvas"></canvas>
  <div class="minimap-viewport"></div>
</div>
```

---

### 2.2. `src/style.css`
Add styling for the new UI elements: the tabs bar and the minimap container.

#### Proposed Changes:
```css
/* Tabs Bar Styling */
.tabs-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 24px;
  background: var(--glass-bg);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border-color);
  gap: 12px;
  z-index: 90;
  position: relative;
}

.tabs-container {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none; /* Hide scrollbar for clean UI */
}

.tabs-container::-webkit-scrollbar {
  display: none;
}

.tab {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: var(--surface-color);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-btn);
  font-size: 0.875rem;
  cursor: pointer;
  user-select: none;
  transition: all 0.2s;
  color: var(--text-secondary);
}

.tab:hover {
  background: var(--surface-hover);
}

.tab.is-active {
  background: var(--surface-hover);
  border-color: var(--accent-primary);
  color: var(--text-primary);
  font-weight: 500;
}

.tab-title {
  outline: none;
  min-width: 40px;
}

.tab-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  font-size: 0.75rem;
  color: var(--text-secondary);
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.tab-close:hover {
  background: var(--border-color);
  color: var(--text-primary);
}

/* Minimap Container Styling */
#minimap-container {
  position: absolute;
  bottom: 20px;
  right: 20px;
  width: 200px;
  height: 150px;
  background: var(--glass-bg);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-node);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
  z-index: 10;
  cursor: crosshair;
  pointer-events: auto;
}

#minimap-canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.minimap-viewport {
  position: absolute;
  border: 2px solid var(--accent-primary);
  background: rgba(0, 0, 0, 0.03);
  pointer-events: none;
  box-sizing: border-box;
}

body.dark .minimap-viewport {
  background: rgba(255, 255, 255, 0.03);
}
```

---

### 2.3. `src/state.js`
Modify the `MindMapState` to accept a switchable `mapId`, persist the history stacks (`undoStack` / `redoStack`) to localStorage, and support in-place switching of map IDs.

#### Proposed Changes:
1. Update `constructor(mapId = 'default')` to accept and set `this.mapId`.
2. Add a `switchMap(mapId)` method to swap the active map data and reload the history stacks.
3. Update `loadFromStorage` and `saveToStorage` to store states under specific map keys: `markmap-state-${this.mapId}` and serialize the history stacks.
4. Ensure `pushHistory` calls `saveToStorage` to write the updated history stacks to storage.

#### Mock Implementation:
```javascript
export class MindMapState {
  constructor(mapId = 'default') {
    this.mapId = mapId;
    this.nodes = new Map();
    this.rootId = null;
    this.onStateChange = () => {};
    
    this.undoStack = [];
    this.redoStack = [];
    this.isHistoryTrackingPaused = false;
    
    this.loadFromStorage();
    if (this.undoStack.length === 0) {
      this.pushHistory(); // Capture initial state
    }
  }

  switchMap(mapId) {
    this.mapId = mapId;
    this.loadFromStorage();
    this.onStateChange();
  }

  pushHistory() {
    if (this.isHistoryTrackingPaused) return;
    const data = {
      rootId: this.rootId,
      nodes: Array.from(this.nodes.entries())
    };
    this.undoStack.push(JSON.stringify(data));
    this.redoStack = [];
    
    this.saveToStorage(); // Persist changes and updated stacks
  }

  undo() {
    if (this.undoStack.length <= 1) return;
    
    const current = this.undoStack.pop();
    this.redoStack.push(current);
    
    const previousStr = this.undoStack[this.undoStack.length - 1];
    const previous = JSON.parse(previousStr);
    
    this.rootId = previous.rootId;
    this.nodes = new Map(previous.nodes);
    
    this.isHistoryTrackingPaused = true;
    this.saveToStorage();
    this.isHistoryTrackingPaused = false;
  }

  redo() {
    if (this.redoStack.length === 0) return;
    
    const nextStr = this.redoStack.pop();
    this.undoStack.push(nextStr);
    
    const next = JSON.parse(nextStr);
    this.rootId = next.rootId;
    this.nodes = new Map(next.nodes);
    
    this.isHistoryTrackingPaused = true;
    this.saveToStorage();
    this.isHistoryTrackingPaused = false;
  }

  loadFromStorage() {
    const saved = localStorage.getItem(`markmap-state-${this.mapId}`);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        this.rootId = data.rootId;
        this.nodes = new Map(data.nodes);
        this.undoStack = data.undoStack || [];
        this.redoStack = data.redoStack || [];
        return;
      } catch (e) {
        console.error('Failed to parse saved map state', e);
      }
    }
    
    // Default initial state
    this.rootId = this.generateId();
    this.nodes.clear();
    this.nodes.set(this.rootId, {
      id: this.rootId,
      text: 'Central Topic',
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      parent: null,
      children: [],
      collapsed: false,
      color: null
    });
    this.undoStack = [];
    this.redoStack = [];
  }

  saveToStorage() {
    const data = {
      rootId: this.rootId,
      nodes: Array.from(this.nodes.entries()),
      undoStack: this.undoStack,
      redoStack: this.redoStack
    };
    localStorage.setItem(`markmap-state-${this.mapId}`, JSON.stringify(data));
    this.onStateChange();
  }
  
  // Existing state modification methods (addNode, moveNode, etc.) remain unchanged
}
```

---

### 2.4. `src/interaction.js`
Update `InteractionManager` to bind arrow keys for navigation, auto-pan the viewport to keep the selected node in view, and provide hooks for transform events.

#### Proposed Changes:
1. In `initEvents()`, listen for keyboard events.
2. In `updateTransform()`, call an optional `this.onTransformChange()` callback to update the minimap viewport position.
3. Add `handleKeyboardNavigation(key)` to traverse sibling or parent/child nodes based on coordinates.
4. Add `scrollIntoView(nodeId)` to ensure panned/zoomed canvas keeps the active focus visible.

#### Mock Implementation:
```javascript
// Add inside InteractionManager class

initEvents() {
  // Existing mouse/pointer down, pointer move, pointer up, wheel events...
  this.container.addEventListener('pointerdown', this.onPointerDown.bind(this));
  window.addEventListener('pointermove', this.onPointerMove.bind(this));
  window.addEventListener('pointerup', this.onPointerUp.bind(this));
  this.container.addEventListener('wheel', this.onWheel.bind(this), { passive: false });
  
  // Keydown listener
  window.addEventListener('keydown', this.onKeyDown.bind(this));
}

updateTransform() {
  this.canvas.style.transform = `translate(${this.transform.x}px, ${this.transform.y}px) scale(${this.transform.scale})`;
  if (this.onTransformChange) {
    this.onTransformChange();
  }
}

onKeyDown(e) {
  // Don't trigger shortcuts if editing text
  if (document.activeElement.tagName === 'INPUT') return;

  // Arrow Key Navigation
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    this.handleKeyboardNavigation(e.key);
    return;
  }

  // Existing shortcut handlers (undo/redo, Tab, Enter, Backspace, Escape, F2, Export)...
  if (e.key === 'z' && e.ctrlKey) {
    e.preventDefault();
    if (e.shiftKey) this.state.redo();
    else this.state.undo();
    return;
  }
  // ...
}

handleKeyboardNavigation(key) {
  if (!this.selectedNodeId) {
    // If no node selected, default focus to the root node
    this.selectNode(this.state.rootId);
    this.scrollIntoView(this.state.rootId);
    return;
  }

  const curr = this.state.getNode(this.selectedNodeId);
  if (!curr) return;

  if (key === 'ArrowUp' || key === 'ArrowDown') {
    // Navigate to previous/next sibling
    if (!curr.parent) return; // Root has no siblings
    const parentNode = this.state.getNode(curr.parent);
    if (!parentNode) return;

    // Filter and sort siblings by visual Y coordinate
    const siblings = parentNode.children
      .map(id => this.state.getNode(id))
      .filter(n => n !== undefined)
      .sort((a, b) => a.y - b.y);

    const currIndex = siblings.findIndex(n => n.id === curr.id);
    if (key === 'ArrowUp' && currIndex > 0) {
      const targetId = siblings[currIndex - 1].id;
      this.selectNode(targetId);
      this.scrollIntoView(targetId);
    } else if (key === 'ArrowDown' && currIndex < siblings.length - 1) {
      const targetId = siblings[currIndex + 1].id;
      this.selectNode(targetId);
      this.scrollIntoView(targetId);
    }
  } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
    // Navigate parent <-> child based on visual orientation (left/right hierarchy)
    const candidates = [];
    
    // Parent node is a candidate
    if (curr.parent) {
      const parentNode = this.state.getNode(curr.parent);
      if (parentNode) candidates.push(parentNode);
    }
    
    // Child nodes are candidates (only if parent is not collapsed)
    if (!curr.collapsed) {
      curr.children.forEach(childId => {
        const childNode = this.state.getNode(childId);
        if (childNode) candidates.push(childNode);
      });
    }

    // Filter by visual orientation relative to current node
    let filtered = [];
    if (key === 'ArrowLeft') {
      filtered = candidates.filter(node => node.x < curr.x);
    } else {
      filtered = candidates.filter(node => node.x > curr.x);
    }

    if (filtered.length > 0) {
      // Find candidate closest horizontally and vertically (sort by absolute vertical distance first)
      filtered.sort((a, b) => Math.abs(a.y - curr.y) - Math.abs(b.y - curr.y));
      const targetId = filtered[0].id;
      this.selectNode(targetId);
      this.scrollIntoView(targetId);
    }
  }
}

scrollIntoView(nodeId) {
  const node = this.state.getNode(nodeId);
  if (!node) return;

  const margin = 100; // boundary padding in pixels
  const screenX = node.x * this.transform.scale + this.transform.x;
  const screenY = node.y * this.transform.scale + this.transform.y;
  
  let needsUpdate = false;
  
  if (screenX < margin) {
    this.transform.x += margin - screenX;
    needsUpdate = true;
  } else if (screenX > this.container.clientWidth - margin) {
    this.transform.x += this.container.clientWidth - margin - screenX;
    needsUpdate = true;
  }

  if (screenY < margin) {
    this.transform.y += margin - screenY;
    needsUpdate = true;
  } else if (screenY > this.container.clientHeight - margin) {
    this.transform.y += this.container.clientHeight - margin - screenY;
    needsUpdate = true;
  }

  if (needsUpdate) {
    this.updateTransform();
  }
}
```

---

### 2.5. `src/main.js`
Update the initialization script to coordinate the map switching, UI rendering, and updates between components.

#### Proposed Changes:
```javascript
// Add imports at the top
import { Minimap } from './minimap.js';
import { MapManager } from './mapManager.js';

// Inside DOMContentLoaded:
document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('canvas-container');
  const canvas = document.getElementById('canvas');
  const nodesLayer = document.getElementById('nodes-layer');
  const edgesLayer = document.getElementById('edges-layer');
  
  // Theme setup...
  
  // 1. Initialize State
  const state = new MindMapState();
  
  // 2. Initialize Core components
  const renderer = new Renderer(state, canvas, nodesLayer, edgesLayer);
  const interactions = new InteractionManager(state, renderer, container, canvas);
  
  // 3. Initialize proposed custom Canvas & Navigation components
  const minimap = new Minimap(state, interactions, 'minimap-container');
  const mapManager = new MapManager(state, container, interactions);
  
  // 4. Configure hook-ups
  state.onStateChange = () => {
    renderer.render();
    minimap.render();
  };
  
  interactions.onTransformChange = () => {
    minimap.render();
  };
  
  // Initial render and centering
  renderer.render();
  minimap.render();
  mapManager.renderTabs();
  
  const rootNode = state.getRoot();
  if (rootNode) {
    const rect = container.getBoundingClientRect();
    interactions.transform.x = rect.width / 2 - rootNode.x;
    interactions.transform.y = rect.height / 2 - rootNode.y;
    interactions.updateTransform();
  }
  
  // Hook tab updating when imports are processed
  container.addEventListener('drop', (e) => {
    e.preventDefault();
    container.classList.remove('drag-over');
    
    if (e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.name.endsWith('.md')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          importFromMarkdown(event.target.result, state);
          renderer.render();
          
          // Rename the current tab name after file import root text
          const rootNode = state.getRoot();
          if (rootNode) {
            mapManager.maps = mapManager.maps.map(m => {
              if (m.id === state.mapId) {
                return { ...m, name: rootNode.text };
              }
              return m;
            });
            mapManager.saveMapsList();
            mapManager.renderTabs();
            
            const rect = container.getBoundingClientRect();
            interactions.transform.x = rect.width / 2 - rootNode.x;
            interactions.transform.y = rect.height / 2 - rootNode.y;
            interactions.updateTransform();
          }
        };
        reader.readAsText(file);
      }
    }
  });
  
  // Other toolbar events remain unchanged...
});
```

---

## 3. New Modules to Create

### 3.1. `src/minimap.js`
This module encapsulates the minimap canvas drawing and coordinate transformations.

```javascript
export class Minimap {
  constructor(state, interactions, containerId) {
    this.state = state;
    this.interactions = interactions;
    this.container = document.getElementById(containerId);
    this.canvas = this.container.querySelector('canvas');
    this.viewport = this.container.querySelector('.minimap-viewport');
    this.ctx = this.canvas.getContext('2d');
    
    this.isDragging = false;
    this.mapParams = null;

    this.resizeCanvas();
    this.initEvents();
    
    // Handle resizing windows
    window.addEventListener('resize', () => {
      this.resizeCanvas();
      this.render();
    });
  }

  resizeCanvas() {
    this.canvas.width = this.container.clientWidth;
    this.canvas.height = this.container.clientHeight;
  }

  initEvents() {
    this.container.addEventListener('pointerdown', (e) => {
      this.container.setPointerCapture(e.pointerId);
      this.isDragging = true;
      this.panToMinimapPoint(e);
    });

    this.container.addEventListener('pointermove', (e) => {
      if (this.isDragging) {
        this.panToMinimapPoint(e);
      }
    });

    this.container.addEventListener('pointerup', (e) => {
      if (this.isDragging) {
        this.container.releasePointerCapture(e.pointerId);
        this.isDragging = false;
      }
    });
  }

  // Retrieve visible node ids in tree
  getVisibleNodes() {
    const visible = new Set();
    const traverse = (nodeId) => {
      if (!nodeId) return;
      visible.add(nodeId);
      const node = this.state.getNode(nodeId);
      if (node && !node.collapsed) {
        node.children.forEach(traverse);
      }
    };
    if (this.state.rootId) traverse(this.state.rootId);
    return visible;
  }

  render() {
    const mW = this.canvas.width;
    const mH = this.canvas.height;
    
    const visibleIds = this.getVisibleNodes();
    if (visibleIds.size === 0) return;
    
    // Find bounds of mind map nodes
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    
    visibleIds.forEach(id => {
      const node = this.state.getNode(id);
      if (!node) return;
      if (node.x < minX) minX = node.x;
      if (node.x > maxX) maxX = node.x;
      if (node.y < minY) minY = node.y;
      if (node.y > maxY) maxY = node.y;
    });
    
    // Viewport coordinates in canvas space
    const cWidth = this.interactions.container.clientWidth;
    const cHeight = this.interactions.container.clientHeight;
    const t = this.interactions.transform;
    
    const vX1 = -t.x / t.scale;
    const vY1 = -t.y / t.scale;
    const vX2 = (cWidth - t.x) / t.scale;
    const vY2 = (cHeight - t.y) / t.scale;
    
    // Expand bounds to fit the viewport as well (prevents indicator from clipping off)
    const boundsX1 = Math.min(minX - 100, vX1);
    const boundsX2 = Math.max(maxX + 100, vX2);
    const boundsY1 = Math.min(minY - 100, vY1);
    const boundsY2 = Math.max(maxY + 100, vY2);
    
    const boundsWidth = boundsX2 - boundsX1;
    const boundsHeight = boundsY2 - boundsY1;
    
    // Fit to minimap aspect ratio with a padding margin
    const scale = Math.min(mW / boundsWidth, mH / boundsHeight) * 0.92;
    const dx = (mW - boundsWidth * scale) / 2;
    const dy = (mH - boundsHeight * scale) / 2;
    
    // Cache for pointer conversion
    this.mapParams = { boundsX1, boundsY1, scale, dx, dy };
    
    // Clear Canvas
    this.ctx.clearRect(0, 0, mW, mH);
    
    const bodyStyle = getComputedStyle(document.body);
    const borderColor = bodyStyle.getPropertyValue('--border-color').trim() || '#e5e7eb';
    const primaryColor = bodyStyle.getPropertyValue('--accent-primary').trim() || '#000000';
    
    // Draw lines
    visibleIds.forEach(id => {
      const node = this.state.getNode(id);
      if (node && node.parent && visibleIds.has(node.parent)) {
        const parent = this.state.getNode(node.parent);
        const mx1 = (parent.x - boundsX1) * scale + dx;
        const my1 = (parent.y - boundsY1) * scale + dy;
        const mx2 = (node.x - boundsX1) * scale + dx;
        const my2 = (node.y - boundsY1) * scale + dy;
        
        this.ctx.beginPath();
        this.ctx.moveTo(mx1, my1);
        this.ctx.lineTo(mx2, my2);
        this.ctx.strokeStyle = borderColor;
        this.ctx.lineWidth = 1;
        this.ctx.stroke();
      }
    });
    
    // Draw nodes
    visibleIds.forEach(id => {
      const node = this.state.getNode(id);
      if (!node) return;
      const mx = (node.x - boundsX1) * scale + dx;
      const my = (node.y - boundsY1) * scale + dy;
      
      this.ctx.beginPath();
      this.ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
      this.ctx.fillStyle = node.color || primaryColor;
      this.ctx.fill();
    });
    
    // Position the HTML viewport box overlay
    const viewLeft = (vX1 - boundsX1) * scale + dx;
    const viewTop = (vY1 - boundsY1) * scale + dy;
    const viewWidth = (vX2 - vX1) * scale;
    const viewHeight = (vY2 - vY1) * scale;
    
    this.viewport.style.left = `${viewLeft}px`;
    this.viewport.style.top = `${viewTop}px`;
    this.viewport.style.width = `${viewWidth}px`;
    this.viewport.style.height = `${viewHeight}px`;
  }

  panToMinimapPoint(e) {
    if (!this.mapParams) return;
    const { boundsX1, boundsY1, scale, dx, dy } = this.mapParams;
    const mRect = this.canvas.getBoundingClientRect();
    
    const mx = e.clientX - mRect.left;
    const my = e.clientY - mRect.top;
    
    // Convert minimap mouse coords back to canvas coordinates
    const cx = (mx - dx) / scale + boundsX1;
    const cy = (my - dy) / scale + boundsY1;
    
    // Center viewport at the coordinate (cx, cy)
    const t = this.interactions.transform;
    const cWidth = this.interactions.container.clientWidth;
    const cHeight = this.interactions.container.clientHeight;
    
    t.x = cWidth / 2 - cx * t.scale;
    t.y = cHeight / 2 - cy * t.scale;
    this.interactions.updateTransform();
  }
}
```

---

### 3.2. `src/mapManager.js`
This module manages multiple tabs, creates new maps, handles deletion, renames tabs, and invokes `state.switchMap(mapId)`.

```javascript
export class MapManager {
  constructor(state, container, interactions) {
    this.state = state;
    this.container = container;
    this.interactions = interactions;
    
    this.maps = [];
    this.tabsContainer = document.getElementById('tabs-container');
    this.newMapBtn = document.getElementById('new-map-btn');
    
    this.loadMapsList();
    this.initEvents();
  }

  loadMapsList() {
    const savedList = localStorage.getItem('markmap-maps-list');
    const savedActiveId = localStorage.getItem('markmap-active-map-id');
    
    if (savedList) {
      this.maps = JSON.parse(savedList);
      const activeId = savedActiveId;
      if (this.maps.some(m => m.id === activeId)) {
        this.state.switchMap(activeId);
      } else {
        this.state.switchMap(this.maps[0].id);
      }
    } else {
      // First execution: setup default map using state's current mapId
      const defaultId = this.state.mapId || 'default';
      this.maps = [{ id: defaultId, name: 'Default Map' }];
      this.state.switchMap(defaultId);
      this.saveMapsList();
    }
  }

  saveMapsList() {
    localStorage.setItem('markmap-maps-list', JSON.stringify(this.maps));
    localStorage.setItem('markmap-active-map-id', this.state.mapId);
  }

  initEvents() {
    this.newMapBtn.addEventListener('click', () => {
      this.createNewMap();
    });

    this.tabsContainer.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('.tab-close');
      if (closeBtn) {
        e.stopPropagation();
        const mapId = closeBtn.closest('.tab').dataset.id;
        this.deleteMap(mapId);
        return;
      }

      const tabEl = e.target.closest('.tab');
      if (tabEl) {
        const mapId = tabEl.dataset.id;
        this.switchMap(mapId);
      }
    });

    this.tabsContainer.addEventListener('dblclick', (e) => {
      const tabTitle = e.target.closest('.tab-title');
      if (tabTitle) {
        const tabEl = tabTitle.closest('.tab');
        const mapId = tabEl.dataset.id;
        this.startRenamingTab(tabEl, tabTitle, mapId);
      }
    });
  }

  switchMap(mapId) {
    if (this.state.mapId === mapId) return;
    this.state.switchMap(mapId);
    this.saveMapsList();
    this.renderTabs();
    
    // Center view on new map's root node
    const rootNode = this.state.getRoot();
    if (rootNode) {
      const rect = this.container.getBoundingClientRect();
      this.interactions.transform.x = rect.width / 2 - rootNode.x;
      this.interactions.transform.y = rect.height / 2 - rootNode.y;
      this.interactions.transform.scale = 1; // Reset zoom for clarity
      this.interactions.updateTransform();
    }
    this.interactions.selectNode(null);
  }

  createNewMap() {
    const id = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15);
    const mapCount = this.maps.length + 1;
    this.maps.push({ id, name: `Map ${mapCount}` });
    this.saveMapsList();
    this.switchMap(id);
  }

  deleteMap(mapId) {
    if (this.maps.length <= 1) {
      alert("Cannot delete the last map.");
      return;
    }
    if (!confirm("Are you sure you want to delete this map?")) {
      return;
    }
    
    // Remove individual map's state storage
    localStorage.removeItem(`markmap-state-${mapId}`);
    
    const index = this.maps.findIndex(m => m.id === mapId);
    this.maps = this.maps.filter(m => m.id !== mapId);
    
    if (this.state.mapId === mapId) {
      const nextActiveIndex = Math.max(0, index - 1);
      const nextActiveId = this.maps[nextActiveIndex].id;
      this.state.switchMap(nextActiveId);
    }
    
    this.saveMapsList();
    this.renderTabs();
    
    // Center view
    const rootNode = this.state.getRoot();
    if (rootNode) {
      const rect = this.container.getBoundingClientRect();
      this.interactions.transform.x = rect.width / 2 - rootNode.x;
      this.interactions.transform.y = rect.height / 2 - rootNode.y;
      this.interactions.transform.scale = 1;
      this.interactions.updateTransform();
    }
    this.interactions.selectNode(null);
  }

  startRenamingTab(tabEl, titleEl, mapId) {
    titleEl.contentEditable = true;
    titleEl.focus();
    
    // Highlight all text in title span
    const range = document.createRange();
    range.selectNodeContents(titleEl);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    
    const commitRename = () => {
      titleEl.contentEditable = false;
      const newName = titleEl.textContent.trim() || 'Untitled Map';
      
      const map = this.maps.find(m => m.id === mapId);
      if (map && map.name !== newName) {
        map.name = newName;
        this.saveMapsList();
      }
      this.renderTabs();
    };
    
    titleEl.addEventListener('blur', commitRename, { once: true });
    titleEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitRename();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        const map = this.maps.find(m => m.id === mapId);
        titleEl.textContent = map ? map.name : 'Untitled Map';
        titleEl.contentEditable = false;
        this.renderTabs();
      }
    });
  }

  renderTabs() {
    this.tabsContainer.innerHTML = '';
    this.maps.forEach(map => {
      const tab = document.createElement('div');
      tab.className = `tab ${map.id === this.state.mapId ? 'is-active' : ''}`;
      tab.dataset.id = map.id;
      
      const titleSpan = document.createElement('span');
      titleSpan.className = 'tab-title';
      titleSpan.textContent = map.name;
      tab.appendChild(titleSpan);
      
      const closeSpan = document.createElement('span');
      closeSpan.className = 'tab-close';
      closeSpan.innerHTML = '&times;';
      tab.appendChild(closeSpan);
      
      this.tabsContainer.appendChild(tab);
    });
  }
}
```

---

## 4. Verification Plan

The implementer should verify the implementation using the following checklist:

1. **Minimap**:
   - Verify that adding a node, folding a branch, or reparenting is reflected in the minimap instantly.
   - Zoom in/out or drag-pan the main canvas and verify the minimap viewport indicator scales and positions accurately.
   - Click or drag on the minimap and check that the main canvas pans smoothly to center on the target coordinates.
2. **Keyboard Navigation**:
   - Focus a node and press `ArrowUp` / `ArrowDown` to navigate siblings.
   - Press `ArrowLeft` / `ArrowRight` to transition parents <-> children. Verify this works correctly even if nodes are manually dragged to the left or right of their parents.
   - Navigate off-screen using arrow keys and verify that the canvas auto-pans to center the newly selected node.
3. **Multiple Maps**:
   - Create a new map, verify that it starts with a default "Central Topic" and has its own undo/redo stacks.
   - Rename a tab, reload the page, and check if the name is preserved.
   - Switch between maps and verify undo/redo actions are fully isolated (e.g. undoing on map A has no effect on map B).
   - Verify that deleting a tab removes it from storage.
