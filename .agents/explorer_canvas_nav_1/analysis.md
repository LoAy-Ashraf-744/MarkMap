# Milestone 2 Analysis: Canvas & Navigation Plan

This report details the architectural and code-level design for implementing **Milestone 2: Canvas & Navigation** for Markmap. The implementation involves adding three core features:
1. **Minimap / Overview Panel**
2. **Keyboard-First Navigation**
3. **Multiple Maps & Tabs (with Independent Undo/Redo)**

---

## 1. Summary of Affected Files

| File | Type | Description of Changes |
|---|---|---|
| `index.html` | Modify | Add HTML structure for the tabs bar container and the minimap container. |
| `src/style.css` | Modify | Style the tabs bar, individual tabs, minimap container, and SVG minimap components. |
| `src/state.js` | Modify | Update state management to handle multiple map configurations, map switching, and track independent undo/redo stacks using clean getters. |
| `src/interaction.js` | Modify | Implement keyboard-first focus navigation via arrow keys with auto-scroll logic to keep focused nodes in viewport. |
| `src/minimap.js` | **New File** | Create a standalone `Minimap` class that renders a scaled-down SVG view of nodes and edges, draws the viewport rectangle, and handles click-to-pan/drag-to-pan interactions. |
| `src/main.js` | Modify | Wire up the `Minimap` instance, monkeypatch render/transform events to sync the minimap, and manage the tabs UI rendering and lifecycle. |

---

## 2. Feature Details & Mock Code Snippets

### Feature 1: Minimap / Overview Panel

The Minimap is implemented as a lightweight SVG layer inside a fixed-position container.
- It dynamically calculates the bounding box enclosing all visible nodes and the current viewport.
- It maps these boundaries onto a fixed dimensions panel (e.g. 200px x 150px) with custom scaling and padding.
- Nodes are rendered as simple `<circle>` elements, edges as simple `<line>` elements, and the viewport as a `<rect>`.
- Any click or drag on the minimap centers/pans the main canvas viewport onto that location.

#### Mock Code: `src/minimap.js`
```javascript
export class Minimap {
  constructor(state, renderer, interactions, container) {
    this.state = state;
    this.renderer = renderer;
    this.interactions = interactions;
    this.container = container;
    
    // Setup lightweight SVG structure
    this.container.innerHTML = `
      <svg class="minimap-svg" width="200" height="150" style="width: 100%; height: 100%; display: block;">
        <g class="minimap-edges"></g>
        <g class="minimap-nodes"></g>
        <rect class="minimap-viewport-indicator" fill="rgba(0, 0, 0, 0.08)" stroke="var(--accent-primary)" stroke-width="1.5"></rect>
      </svg>
    `;
    
    this.svg = this.container.querySelector('.minimap-svg');
    this.edgesGroup = this.container.querySelector('.minimap-edges');
    this.nodesGroup = this.container.querySelector('.minimap-nodes');
    this.viewportIndicator = this.container.querySelector('.minimap-viewport-indicator');
    
    this.width = 200;
    this.height = 150;
    this.layoutInfo = { minX: 0, minY: 0, scale: 1, dx: 0, dy: 0 };
    
    this.initEvents();
  }
  
  initEvents() {
    let isDragging = false;
    
    const handlePointerEvent = (e) => {
      const rect = this.svg.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      this.panToMinimapCoords(mx, my);
    };
    
    this.svg.addEventListener('pointerdown', (e) => {
      isDragging = true;
      this.svg.setPointerCapture(e.pointerId);
      handlePointerEvent(e);
    });
    
    this.svg.addEventListener('pointermove', (e) => {
      if (isDragging) handlePointerEvent(e);
    });
    
    this.svg.addEventListener('pointerup', (e) => {
      if (isDragging) {
        this.svg.releasePointerCapture(e.pointerId);
        isDragging = false;
      }
    });
  }
  
  panToMinimapCoords(mx, my) {
    const { minX, minY, scale, dx, dy } = this.layoutInfo;
    if (scale === 0) return;
    
    // Map minimap coords back to canvas space coords
    const cx = (mx - dx) / scale + minX;
    const cy = (my - dy) / scale + minY;
    
    // Center main viewport on (cx, cy)
    const mainContainerRect = this.interactions.container.getBoundingClientRect();
    const currentScale = this.interactions.transform.scale;
    
    this.interactions.transform.x = mainContainerRect.width / 2 - cx * currentScale;
    this.interactions.transform.y = mainContainerRect.height / 2 - cy * currentScale;
    
    this.interactions.updateTransform();
    this.render(); // Redraw viewport rect instantly
  }
  
  render() {
    const visibleIds = this.renderer.getVisibleNodes();
    if (visibleIds.size === 0) return;
    
    // 1. Calculate bounding box of all visible nodes
    let nodesMinX = Infinity, nodesMaxX = -Infinity;
    let nodesMinY = Infinity, nodesMaxY = -Infinity;
    
    visibleIds.forEach(id => {
      const node = this.state.getNode(id);
      if (node) {
        nodesMinX = Math.min(nodesMinX, node.x);
        nodesMaxX = Math.max(nodesMaxX, node.x);
        nodesMinY = Math.min(nodesMinY, node.y);
        nodesMaxY = Math.max(nodesMaxY, node.y);
      }
    });
    
    // 2. Get viewport bounds in canvas space
    const containerRect = this.interactions.container.getBoundingClientRect();
    const mainTransform = this.interactions.transform;
    const vpMinX = -mainTransform.x / mainTransform.scale;
    const vpMinY = -mainTransform.y / mainTransform.scale;
    const vpMaxX = (-mainTransform.x + containerRect.width) / mainTransform.scale;
    const vpMaxY = (-mainTransform.y + containerRect.height) / mainTransform.scale;
    
    // 3. Define total boundaries including padding
    const padding = 120;
    const minX = Math.min(nodesMinX, vpMinX) - padding;
    const maxX = Math.max(nodesMaxX, vpMaxX) + padding;
    const minY = Math.min(nodesMinY, vpMinY) - padding;
    const maxY = Math.max(nodesMaxY, vpMaxY) + padding;
    
    const boundsWidth = maxX - minX;
    const boundsHeight = maxY - minY;
    
    // 4. Calculate scaling & centering factor for the minimap
    const scale = Math.min(this.width / boundsWidth, this.height / boundsHeight);
    const dx = (this.width - boundsWidth * scale) / 2;
    const dy = (this.height - boundsHeight * scale) / 2;
    
    this.layoutInfo = { minX, minY, scale, dx, dy };
    
    // 5. Render edges (lines)
    let edgesHtml = '';
    visibleIds.forEach(id => {
      const node = this.state.getNode(id);
      if (node && node.parent && visibleIds.has(node.parent)) {
        const parent = this.state.getNode(node.parent);
        if (parent) {
          const px = (parent.x - minX) * scale + dx;
          const py = (parent.y - minY) * scale + dy;
          const cx = (node.x - minX) * scale + dx;
          const cy = (node.y - minY) * scale + dy;
          edgesHtml += `<line x1="${px}" y1="${py}" x2="${cx}" y2="${cy}" stroke="var(--border-color)" stroke-width="1.2" />`;
        }
      }
    });
    this.edgesGroup.innerHTML = edgesHtml;
    
    // 6. Render nodes (dots)
    let nodesHtml = '';
    visibleIds.forEach(id => {
      const node = this.state.getNode(id);
      if (node) {
        const nx = (node.x - minX) * scale + dx;
        const ny = (node.y - minY) * scale + dy;
        const isSelected = this.interactions.selectedNodeId === id;
        const isRoot = this.state.rootId === id;
        const radius = isRoot ? 4.5 : 3;
        const fill = isSelected ? 'var(--accent-primary)' : (node.color || 'var(--text-secondary)');
        
        nodesHtml += `<circle cx="${nx}" cy="${ny}" r="${radius}" fill="${fill}" />`;
      }
    });
    this.nodesGroup.innerHTML = nodesHtml;
    
    // 7. Render Viewport indicator rectangle
    const vx = (vpMinX - minX) * scale + dx;
    const vy = (vpMinY - minY) * scale + dy;
    const vw = (vpMaxX - vpMinX) * scale;
    const vh = (vpMaxY - vpMinY) * scale;
    
    this.viewportIndicator.setAttribute('x', vx);
    this.viewportIndicator.setAttribute('y', vy);
    this.viewportIndicator.setAttribute('width', Math.max(8, vw));
    this.viewportIndicator.setAttribute('height', Math.max(8, vh));
  }
}
```

---

### Feature 2: Keyboard-First Navigation

Keyboard navigation runs on the keydown handler inside `InteractionManager`.
- **Up/Down**: Filters for siblings, sorts them by visual Y-coordinate, and selects the next/previous sibling.
- **Left/Right**: Based on the visual coordinate system, switches from parent to children (or vice versa).
- **Auto-Scroll**: Centers/scrolls the viewport when the newly focused node goes out of bounds.

#### Mock Code: Additions to `src/interaction.js`
Inside the `onKeyDown(e)` method:
```javascript
    // Sibling & Parent/Child keyboard navigation
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      this.handleKeyboardNavigation(e.key);
      return;
    }
```

Add these helper methods to `InteractionManager` class:
```javascript
  handleKeyboardNavigation(key) {
    // If no selection, select root node
    if (!this.selectedNodeId) {
      const root = this.state.getRoot();
      if (root) {
        this.selectNode(root.id);
        this.scrollToNode(root.id);
      }
      return;
    }

    const node = this.state.getNode(this.selectedNodeId);
    if (!node) return;

    let targetNode = null;

    if (key === 'ArrowUp' || key === 'ArrowDown') {
      if (node.parent) {
        const parent = this.state.getNode(node.parent);
        if (parent) {
          // Sort siblings visually (by Y position)
          const siblings = parent.children
            .map(cid => this.state.getNode(cid))
            .filter(Boolean)
            .sort((a, b) => a.y - b.y);
          
          const idx = siblings.findIndex(s => s.id === node.id);
          if (key === 'ArrowUp' && idx > 0) {
            targetNode = siblings[idx - 1];
          } else if (key === 'ArrowDown' && idx < siblings.length - 1) {
            targetNode = siblings[idx + 1];
          }
        }
      }
    } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const parent = node.parent ? this.state.getNode(node.parent) : null;
      const visibleChildren = node.collapsed 
        ? [] 
        : node.children.map(cid => this.state.getNode(cid)).filter(Boolean);

      if (key === 'ArrowRight') {
        // Find visible child to the right closest in Y distance
        const rightChildren = visibleChildren.filter(c => c.x > node.x);
        if (rightChildren.length > 0) {
          targetNode = rightChildren.sort((a, b) => Math.abs(a.y - node.y) - Math.abs(b.y - node.y))[0];
        } else if (parent && parent.x > node.x) {
          targetNode = parent;
        }
      } else if (key === 'ArrowLeft') {
        // Find visible child to the left closest in Y distance
        const leftChildren = visibleChildren.filter(c => c.x < node.x);
        if (leftChildren.length > 0) {
          targetNode = leftChildren.sort((a, b) => Math.abs(a.y - node.y) - Math.abs(b.y - node.y))[0];
        } else if (parent && parent.x < node.x) {
          targetNode = parent;
        }
      }
    }

    if (targetNode) {
      this.selectNode(targetNode.id);
      this.scrollToNode(targetNode.id);
    }
  }

  scrollToNode(id) {
    const node = this.state.getNode(id);
    if (!node) return;

    const containerRect = this.container.getBoundingClientRect();
    const nx = node.x * this.transform.scale + this.transform.x;
    const ny = node.y * this.transform.scale + this.transform.y;
    const margin = 80;

    // Check if the node is within viewport bounds (with a safety margin)
    const inViewport = (
      nx >= margin &&
      nx <= containerRect.width - margin &&
      ny >= margin &&
      ny <= containerRect.height - margin
    );

    if (!inViewport) {
      // Smoothly re-center viewport on node
      this.transform.x = containerRect.width / 2 - node.x * this.transform.scale;
      this.transform.y = containerRect.height / 2 - node.y * this.transform.scale;
      this.updateTransform();
    }
  }
```

---

### Feature 3: Multiple Maps & Tabs

To support multiple maps and preserve the existing undo/redo architecture completely untouched, we use JS **getters** in `MindMapState` pointing to map-specific undo/redo stacks kept in memory.
- `localStorage` stores the maps list (`markmap-maps-list`), active ID (`markmap-active-map-id`), and map node states separately (`markmap-state-${mapId}`).
- When switching tabs, state variables are updated, and a centered redraw is triggered.

#### Mock Code: Refactoring of `src/state.js`
Modify the constructor and state loading methods:
```javascript
export class MindMapState {
  constructor() {
    this.nodes = new Map();
    this.rootId = null;
    this.onStateChange = () => {};
    
    this.isHistoryTrackingPaused = false;
    
    // In-memory stacks for each map
    this.undoStacks = new Map(); // mapId -> array
    this.redoStacks = new Map(); // mapId -> array
    
    this.maps = [];
    this.activeMapId = null;
    
    this.loadFromStorage();
    
    // Ensure initial active map history state is captured
    if (this.undoStack.length === 0) {
      this.pushHistory();
    }
  }

  // Dynamic getters return active map's history array (reference type)
  get undoStack() {
    if (!this.undoStacks.has(this.activeMapId)) {
      this.undoStacks.set(this.activeMapId, []);
    }
    return this.undoStacks.get(this.activeMapId);
  }

  get redoStack() {
    if (!this.redoStacks.has(this.activeMapId)) {
      this.redoStacks.set(this.activeMapId, []);
    }
    return this.redoStacks.get(this.activeMapId);
  }

  loadFromStorage() {
    // 1. Get maps catalog
    const mapsListSaved = localStorage.getItem('markmap-maps-list');
    if (mapsListSaved) {
      try {
        this.maps = JSON.parse(mapsListSaved);
      } catch (e) {
        this.maps = [{ id: 'default', name: 'Main Map' }];
      }
    } else {
      this.maps = [{ id: 'default', name: 'Main Map' }];
    }

    // 2. Get active ID
    const activeIdSaved = localStorage.getItem('markmap-active-map-id');
    if (activeIdSaved && this.maps.some(m => m.id === activeIdSaved)) {
      this.activeMapId = activeIdSaved;
    } else {
      this.activeMapId = this.maps[0].id;
    }

    // 3. Load active map nodes
    const saved = localStorage.getItem(`markmap-state-${this.activeMapId}`);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        this.rootId = data.rootId;
        this.nodes = new Map(data.nodes);
        return;
      } catch (e) {
        console.error('Failed to parse saved map state', e);
      }
    }
    
    this.createDefaultMapState();
  }

  createDefaultMapState() {
    this.rootId = this.generateId();
    this.nodes = new Map();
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
  }

  saveToStorage() {
    const data = {
      rootId: this.rootId,
      nodes: Array.from(this.nodes.entries())
    };
    localStorage.setItem(`markmap-state-${this.activeMapId}`, JSON.stringify(data));
    localStorage.setItem('markmap-maps-list', JSON.stringify(this.maps));
    localStorage.setItem('markmap-active-map-id', this.activeMapId);
    
    this.onStateChange();
  }

  // --- Map switcher APIs ---
  
  switchMap(mapId) {
    if (this.activeMapId === mapId) return;
    if (!this.maps.some(m => m.id === mapId)) return;

    this.saveToStorage();
    this.activeMapId = mapId;

    const saved = localStorage.getItem(`markmap-state-${this.activeMapId}`);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        this.rootId = data.rootId;
        this.nodes = new Map(data.nodes);
      } catch (e) {
        this.createDefaultMapState();
      }
    } else {
      this.createDefaultMapState();
    }

    if (this.undoStack.length === 0) {
      this.pushHistory();
    }
    
    this.onStateChange();
  }

  createNewMap(name = 'New Map') {
    const id = 'map-' + this.generateId();
    this.maps.push({ id, name });
    this.switchMap(id);
    return id;
  }

  deleteMap(mapId) {
    if (this.maps.length <= 1) return; // Retain at least one map
    
    const index = this.maps.findIndex(m => m.id === mapId);
    if (index === -1) return;

    this.maps.splice(index, 1);
    localStorage.removeItem(`markmap-state-${mapId}`);
    this.undoStacks.delete(mapId);
    this.redoStacks.delete(mapId);

    if (this.activeMapId === mapId) {
      this.activeMapId = null; // force reload
      this.switchMap(this.maps[0].id);
    } else {
      this.saveToStorage();
    }
  }

  renameMap(mapId, newName) {
    const map = this.maps.find(m => m.id === mapId);
    if (map) {
      map.name = newName;
      this.saveToStorage();
    }
  }
}
```

---

## 3. Integration & UI Wiring

### HTML Additions (`index.html`)

Add the tabs container below `<header>`:
```html
    <div id="tabs-container" class="tabs-bar">
      <div class="tabs-list" id="tabs-list"></div>
      <button id="add-map-btn" class="btn-tab-add" title="Create New Map">+</button>
    </div>
```

Add the minimap container inside `#canvas-container`:
```html
    <div id="canvas-container">
      <div id="canvas">
         ...
      </div>
      <div id="minimap-container" class="minimap-panel"></div>
    </div>
```

---

### CSS Styling (`src/style.css`)

```css
/* Tabs Styling */
.tabs-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 24px;
  background: var(--surface-color);
  border-bottom: 1px solid var(--border-color);
  z-index: 90;
}

.tabs-list {
  display: flex;
  gap: 4px;
  overflow-x: auto;
}

.tab {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: var(--radius-btn);
  border: 1px solid var(--border-color);
  background: var(--bg-color);
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
  user-select: none;
}

.tab:hover {
  background: var(--surface-hover);
}

.tab.is-active {
  background: var(--accent-primary);
  color: white;
  border-color: var(--accent-primary);
}

.tab-title {
  outline: none;
}

.tab-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  font-size: 9px;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s;
}

.tab.is-active .tab-close {
  color: rgba(255, 255, 255, 0.7);
}

.tab-close:hover {
  background: rgba(0, 0, 0, 0.1);
  color: var(--text-primary);
}

.tab.is-active .tab-close:hover {
  background: rgba(255, 255, 255, 0.2);
  color: white;
}

.btn-tab-add {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-btn);
  border: 1px solid var(--border-color);
  background: var(--surface-color);
  color: var(--text-primary);
  cursor: pointer;
  font-size: 1.1rem;
  transition: all 0.2s;
}

.btn-tab-add:hover {
  background: var(--surface-hover);
}

/* Minimap Styling */
.minimap-panel {
  position: absolute;
  bottom: 24px;
  right: 24px;
  width: 200px;
  height: 150px;
  background: var(--glass-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-node);
  box-shadow: var(--shadow-sm);
  z-index: 10;
  overflow: hidden;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  cursor: pointer;
}
```

---

### Javascript Initialization (`src/main.js`)

In `src/main.js`, load the Minimap and wire the rendering synchronization:
```javascript
import { Minimap } from './minimap.js';

// ... Inside DOMContentLoaded listener after interactions/renderer creation ...

const minimapContainer = document.getElementById('minimap-container');
const minimap = new Minimap(state, renderer, interactions, minimapContainer);

// Monkeypatch Renderer and InteractionManager to notify Minimap of updates
const originalRender = renderer.render.bind(renderer);
renderer.render = () => {
  originalRender();
  minimap.render();
};

const originalUpdateTransform = interactions.updateTransform.bind(interactions);
interactions.updateTransform = () => {
  originalUpdateTransform();
  minimap.render();
};

// Initial Minimap load
minimap.render();

// --- Tabs Management UI rendering ---
const tabsList = document.getElementById('tabs-list');
const addMapBtn = document.getElementById('add-map-btn');

function renderTabs() {
  tabsList.innerHTML = '';
  state.maps.forEach(map => {
    const tab = document.createElement('div');
    tab.className = `tab ${map.id === state.activeMapId ? 'is-active' : ''}`;
    tab.dataset.id = map.id;

    const titleSpan = document.createElement('span');
    titleSpan.className = 'tab-title';
    titleSpan.textContent = map.name;
    titleSpan.contentEditable = true;

    titleSpan.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        titleSpan.blur();
      }
    });

    titleSpan.addEventListener('blur', () => {
      const newName = titleSpan.textContent.trim();
      if (newName && newName !== map.name) {
        state.renameMap(map.id, newName);
      } else {
        titleSpan.textContent = map.name;
      }
    });

    tab.appendChild(titleSpan);

    if (state.maps.length > 1) {
      const closeBtn = document.createElement('span');
      closeBtn.className = 'tab-close';
      closeBtn.innerHTML = '×';
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(`Delete map "${map.name}"?`)) {
          state.deleteMap(map.id);
        }
      });
      tab.appendChild(closeBtn);
    }

    tab.addEventListener('click', () => {
      if (document.activeElement === titleSpan) return;
      state.switchMap(map.id);
      
      // Auto-center viewport on newly loaded root
      const rootNode = state.getRoot();
      if (rootNode) {
        const rect = container.getBoundingClientRect();
        interactions.transform.x = rect.width / 2 - rootNode.x;
        interactions.transform.y = rect.height / 2 - rootNode.y;
        interactions.transform.scale = 1; // reset scale for consistent switch
        interactions.updateTransform();
      }
    });

    tabsList.appendChild(tab);
  });
}

// Chain tab rendering with state changes
const originalStateChange = state.onStateChange;
state.onStateChange = () => {
  if (originalStateChange) originalStateChange();
  renderTabs();
};

addMapBtn.addEventListener('click', () => {
  state.createNewMap();
  const rootNode = state.getRoot();
  if (rootNode) {
    const rect = container.getBoundingClientRect();
    interactions.transform.x = rect.width / 2 - rootNode.x;
    interactions.transform.y = rect.height / 2 - rootNode.y;
    interactions.transform.scale = 1;
    interactions.updateTransform();
  }
});

// Render tabs initially
renderTabs();
```

---

## 4. Verification Plan

1. **Minimap Synchronization and Controls**:
   - Verify that adding, deleting, moving, or editing a node triggers a redraw of the minimap elements immediately.
   - Zoom in/out via mouse wheel and verify the blue viewport rectangle scale changes correctly on the minimap.
   - Click/drag the minimap area to ensure the main canvas centers on the corresponding map coordinates.

2. **Keyboard-First Selection**:
   - Focus a node, press `ArrowUp` / `ArrowDown` to traverse siblings sequentially in vertical order.
   - Press `ArrowLeft` / `ArrowRight` to step down child levels or jump up to the parent.
   - Select a node at the far edge, press arrows to focus off-screen elements, and confirm the main canvas auto-scrolls/centers to bring the new node fully into view.
   - Deselect all nodes (click canvas background), press any arrow key, and confirm selection defaults back to the root node.

3. **Multiple Maps**:
   - Open console/Application tab and verify initial keys in `localStorage` are created under `markmap-maps-list`, `markmap-active-map-id`, and `markmap-state-default`.
   - Click the tab add button `+`, verify a new tab appears, and its independent nodes state is stored in `markmap-state-map-<uuid>`.
   - Make edits (add children) in Tab A, undo twice, switch to Tab B, switch back to Tab A, and confirm Tab A remains correctly modified and its undo/redo history stack is fully functional.
   - Double-click a tab title, type a new name, press `Enter`, and check if tab label is saved to localStorage.
