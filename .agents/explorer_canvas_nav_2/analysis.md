# Milestone 2: Canvas & Navigation - Implementation Analysis

This document provides a detailed implementation plan for Milestone 2: Canvas & Navigation features for the Markmap project. 

The planned features are:
1. **Minimap / Overview Panel**: A small corner panel displaying a miniature layout of all visible nodes and a viewport rectangle representing the current screen view. Clicks or drags on the minimap update the main view's pan.
2. **Keyboard-First Navigation**: Arrow-key navigation to move selection focus between sibling nodes (Up/Down) and parents/children (Left/Right), automatically centering or panning the node into the viewport if it goes out of bounds.
3. **Multiple Maps / Tabs**: A tabbed interface to switch between independent mind maps, persisting each map's state to `localStorage` under distinct keys, while preserving separate undo/redo stacks in memory.

---

## File-by-File Impact Matrix

The table below details which existing files must be modified, which new files should be created, and the purpose of each change:

| File Path | Action | Description / Purpose |
| :--- | :--- | :--- |
| **`index.html`** | Modify | Insert HTML container structures for the tabs bar (`#tabs-bar`) and the minimap panel (`#minimap-container`). |
| **`src/style.css`** | Modify | Add CSS styling for tabs, active states, tab controls, inline renaming inputs, and the minimap container / viewport overlay. |
| **`src/state.js`** | Modify | Refactor storage to load/save multiple maps, store active map ID, implement in-memory undo/redo sessions per map, and expose map CRUD operations. |
| **`src/interaction.js`** | Modify | Add arrow key event handlers for focus navigation, implement `scrollIntoView(nodeId)` camera centering, and track/notify transform changes. |
| **`src/main.js`** | Modify | Instantiate new UI controllers (`Minimap` and `TabsManager`), orchestrate multi-map lifecycle, and wire up event communication between modules. |
| **`src/minimap.js`** | **Create** | Introduce the `Minimap` class to handle canvas-based rendering of the map miniature and translate viewport coordinates. |
| **`src/tabs.js`** | **Create** | Introduce the `TabsManager` class to render the tab interface, handle tab switching, addition, deletion, and inline double-click renaming. |

---

## Feature 1: Minimap / Overview Panel

### Design Overview
The Minimap will be located in the bottom-right corner of the `#canvas-container` and consist of:
1. A `<canvas>` element for lightweight rendering of the nodes' positions and connecting lines.
2. A absolute-positioned HTML `<div>` representing the viewport box. Using an HTML element for the viewport box simplifies styling (such as borders and cursor style) and permits dragging via standard pointer events.

### Math & Coordinates Mapping
To map coordinates between the main mind map space $(x, y)$ and the minimap canvas $(mx, my)$:
1. Find the bounding box of all visible nodes and union it with the current viewport bounding box in map space. Add padding (e.g. 100px) around it. Let this bounding box be $[x_{min}, x_{max}]$ and $[y_{min}, y_{max}]$.
2. Map this bounding box to the fixed minimap dimensions (e.g. $200 \times 150$ pixels) maintaining aspect ratio. Let the scale factor be `minimapScale` and offsets be `offsetX`, `offsetY`.
3. Coordinates translation:
   $$\text{minimap\_x} = x \cdot \text{minimapScale} + \text{offsetX}$$
   $$\text{minimap\_y} = y \cdot \text{minimapScale} + \text{offsetY}$$
4. Dragging translation:
   If the viewport box is dragged on the minimap by $\Delta mx$ pixels, the map-space displacement is:
   $$\Delta x = \frac{\Delta mx}{\text{minimapScale}}$$
   Updating the main viewport transform becomes:
   $$\text{transform.x} = \text{startTransform.x} - \Delta x \cdot \text{mainTransform.scale}$$
   $$\text{transform.y} = \text{startTransform.y} - \Delta y \cdot \text{mainTransform.scale}$$

### Mock Code: `src/minimap.js`
```javascript
export class Minimap {
  constructor(state, interactions, container, minimapEl) {
    this.state = state;
    this.interactions = interactions;
    this.mainContainer = container; // #canvas-container
    this.minimapEl = minimapEl;     // #minimap-container
    
    this.canvas = this.minimapEl.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.viewportBox = this.minimapEl.querySelector('#minimap-viewport');
    
    this.width = 200;
    this.height = 150;
    this.padding = 15;
    
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    
    this.mapBounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.isDraggingViewport = false;
    
    this.initEvents();
  }

  initEvents() {
    this.minimapEl.addEventListener('pointerdown', this.onPointerDown.bind(this));
    window.addEventListener('pointermove', this.onPointerMove.bind(this));
    window.addEventListener('pointerup', this.onPointerUp.bind(this));
  }

  update() {
    this.drawNodes();
    this.updateViewportRect();
  }

  calculateBounds() {
    const visibleIds = this.getVisibleNodeIds();
    if (visibleIds.size === 0) {
      this.mapBounds = { minX: 0, maxX: this.width, minY: 0, maxY: this.height };
      return;
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    visibleIds.forEach(id => {
      const node = this.state.getNode(id);
      if (node) {
        const halfW = 60, halfH = 22; // node dimension approximations
        minX = Math.min(minX, node.x - halfW);
        maxX = Math.max(maxX, node.x + halfW);
        minY = Math.min(minY, node.y - halfH);
        maxY = Math.max(maxY, node.y + halfH);
      }
    });

    const rect = this.mainContainer.getBoundingClientRect();
    const transform = this.interactions.transform;
    const vMinX = -transform.x / transform.scale;
    const vMinY = -transform.y / transform.scale;
    const vMaxX = (rect.width - transform.x) / transform.scale;
    const vMaxY = (rect.height - transform.y) / transform.scale;

    minX = Math.min(minX, vMinX);
    maxX = Math.max(maxX, vMaxX);
    minY = Math.min(minY, vMinY);
    maxY = Math.max(maxY, vMaxY);

    const extraPadding = 80;
    minX -= extraPadding; maxX += extraPadding;
    minY -= extraPadding; maxY += extraPadding;

    this.mapBounds = { minX, maxX, minY, maxY };

    const boundsW = maxX - minX;
    const boundsH = maxY - minY;
    
    const scaleX = (this.width - 2 * this.padding) / boundsW;
    const scaleY = (this.height - 2 * this.padding) / boundsH;
    this.scale = Math.min(scaleX, scaleY);
    
    this.offsetX = this.padding + (this.width - 2 * this.padding - boundsW * this.scale) / 2 - minX * this.scale;
    this.offsetY = this.padding + (this.height - 2 * this.padding - boundsH * this.scale) / 2 - minY * this.scale;
  }

  toMinimapCoords(x, y) {
    return {
      x: x * this.scale + this.offsetX,
      y: y * this.scale + this.offsetY
    };
  }

  toMapCoords(mx, my) {
    return {
      x: (mx - this.offsetX) / this.scale,
      y: (my - this.offsetY) / this.scale
    };
  }

  getVisibleNodeIds() {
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

  drawNodes() {
    this.calculateBounds();
    this.ctx.clearRect(0, 0, this.width, this.height);

    const visibleIds = this.getVisibleNodeIds();
    
    this.ctx.lineWidth = 1;
    this.ctx.strokeStyle = document.body.classList.contains('dark') ? '#333' : '#e5e7eb';
    
    this.state.nodes.forEach(node => {
      if (!visibleIds.has(node.id)) return;
      if (node.parent && visibleIds.has(node.parent)) {
        const parent = this.state.getNode(node.parent);
        if (parent) {
          const pStart = this.toMinimapCoords(parent.x, parent.y);
          const pEnd = this.toMinimapCoords(node.x, node.y);
          this.ctx.beginPath();
          this.ctx.moveTo(pStart.x, pStart.y);
          this.ctx.lineTo(pEnd.x, pEnd.y);
          this.ctx.stroke();
        }
      }
    });

    this.state.nodes.forEach(node => {
      if (!visibleIds.has(node.id)) return;
      const pos = this.toMinimapCoords(node.x, node.y);
      const isRoot = node.id === this.state.rootId;
      const isSelected = node.id === this.interactions.selectedNodeId;
      
      this.ctx.beginPath();
      this.ctx.arc(pos.x, pos.y, isRoot ? 4 : 2.5, 0, Math.PI * 2);
      
      if (isSelected) {
        this.ctx.fillStyle = '#000000'; // Or primary theme color
      } else if (node.color) {
        this.ctx.fillStyle = node.color;
      } else {
        this.ctx.fillStyle = document.body.classList.contains('dark') ? '#a0a0a0' : '#4b5563';
      }
      this.ctx.fill();
    });
  }

  updateViewportRect() {
    const rect = this.mainContainer.getBoundingClientRect();
    const transform = this.interactions.transform;
    
    const xMin = -transform.x / transform.scale;
    const yMin = -transform.y / transform.scale;
    const xMax = (rect.width - transform.x) / transform.scale;
    const yMax = (rect.height - transform.y) / transform.scale;
    
    const tl = this.toMinimapCoords(xMin, yMin);
    const br = this.toMinimapCoords(xMax, yMax);
    
    this.viewportBox.style.left = `${tl.x}px`;
    this.viewportBox.style.top = `${tl.y}px`;
    this.viewportBox.style.width = `${br.x - tl.x}px`;
    this.viewportBox.style.height = `${br.y - tl.y}px`;
  }

  onPointerDown(e) {
    e.preventDefault();
    const rect = this.minimapEl.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    
    if (e.target === this.viewportBox) {
      this.isDraggingViewport = true;
      this.dragStartMouse = { x: e.clientX, y: e.clientY };
      this.dragStartTransform = { ...this.interactions.transform };
    } else {
      const mapPos = this.toMapCoords(mx, my);
      const containerRect = this.mainContainer.getBoundingClientRect();
      
      this.interactions.transform.x = containerRect.width / 2 - mapPos.x * this.interactions.transform.scale;
      this.interactions.transform.y = containerRect.height / 2 - mapPos.y * this.interactions.transform.scale;
      this.interactions.updateTransform();
      this.update();
    }
  }

  onPointerMove(e) {
    if (!this.isDraggingViewport) return;
    const dx = e.clientX - this.dragStartMouse.x;
    const dy = e.clientY - this.dragStartMouse.y;
    
    this.interactions.transform.x = this.dragStartTransform.x - (dx / this.scale) * this.interactions.transform.scale;
    this.interactions.transform.y = this.dragStartTransform.y - (dy / this.scale) * this.interactions.transform.scale;
    this.interactions.updateTransform();
    this.updateViewportRect();
  }

  onPointerUp() {
    this.isDraggingViewport = false;
  }
}
```

---

## Feature 2: Keyboard-First Navigation

### Navigation Rules
When arrow keys are pressed while no text inputs are focused:
1. **Selection Init**: If no node is currently selected, pressing any arrow key selects the Root node.
2. **Up / Down**: Moves focus to the previous or next sibling in the parent's children list.
3. **Left**: Moves focus to the parent node.
4. **Right**: Moves focus to the first child. If the node is collapsed, expand it first, then focus the first child.
5. **Scroll into View**: Centering occurs if the newly selected node moves too close to the screen edges (within 50px buffer).

### Mock Code Addition: `src/interaction.js`
Inside the existing `onKeyDown(e)` in `InteractionManager`:
```javascript
  // Inside onKeyDown(e):
  if (document.activeElement.tagName === 'INPUT') return;

  const arrowKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  if (arrowKeys.includes(e.key)) {
    e.preventDefault();
    if (!this.selectedNodeId) {
      // Default focus start at root
      this.selectNode(this.state.rootId);
      this.scrollIntoView(this.state.rootId);
      return;
    }
    
    const node = this.state.getNode(this.selectedNodeId);
    if (!node) return;

    if (e.key === 'ArrowUp' && node.parent) {
      const parent = this.state.getNode(node.parent);
      const idx = parent.children.indexOf(node.id);
      if (idx > 0) this.navigateToNode(parent.children[idx - 1]);
    } 
    else if (e.key === 'ArrowDown' && node.parent) {
      const parent = this.state.getNode(node.parent);
      const idx = parent.children.indexOf(node.id);
      if (idx < parent.children.length - 1) this.navigateToNode(parent.children[idx + 1]);
    } 
    else if (e.key === 'ArrowLeft' && node.parent) {
      this.navigateToNode(node.parent);
    } 
    else if (e.key === 'ArrowRight' && node.children.length > 0) {
      if (node.collapsed) {
        this.state.toggleCollapse(node.id);
        this.renderer.render(); // Ensure children are rendered
      }
      this.navigateToNode(node.children[0]);
    }
    return;
  }
```

Helper methods to add to `InteractionManager` in `src/interaction.js`:
```javascript
  navigateToNode(id) {
    this.selectNode(id);
    this.scrollIntoView(id);
  }

  scrollIntoView(id) {
    const node = this.state.getNode(id);
    if (!node) return;

    const rect = this.container.getBoundingClientRect();
    const vx = node.x * this.transform.scale + this.transform.x;
    const vy = node.y * this.transform.scale + this.transform.y;
    
    const margin = 50;
    const isOut = vx < margin || vx > rect.width - margin || vy < margin || vy > rect.height - margin;
    
    if (isOut) {
      // Center the node in the viewport
      this.transform.x = rect.width / 2 - node.x * this.transform.scale;
      this.transform.y = rect.height / 2 - node.y * this.transform.scale;
      this.updateTransform();
    }
  }
```

---

## Feature 3: Multiple Maps & Tabs

### Storage and Session Architecture
To achieve independent undo/redo stacks and independent canvas viewports:
1. **Storage Scheme**:
   - `markmap-maps-list`: JSON array containing map metadata (`[{ id, name }, ...]`).
   - `markmap-active-map-id`: ID of the current active map.
   - `markmap-state-[mapId]`: JSON object representing the node hierarchy for `[mapId]`.
   - `markmap-transform-[mapId]`: Viewport zoom/pan transform object (`{ x, y, scale }`) for `[mapId]`.
2. **In-Memory Sessions**:
   - Keep a `Map` named `sessions` in `MindMapState` storing the state stacks: `{ undoStack: [], redoStack: [] }`.
   - When switching maps, push the active undo/redo arrays to `sessions` and restore the target map's arrays.
3. **Migration Strategy**:
   - If old single-map state is detected in `localStorage.getItem('markmap-state')`, create a new random map ID, migrate the old state to `markmap-state-[newId]`, list it in the maps catalog, and delete the legacy key. This guarantees backward compatibility.

### Mock Code: `src/state.js` (Multi-map Extensions)
```javascript
  // Refactor state.js constructor to initialize multi-map variables:
  this.maps = [];
  this.activeMapId = null;
  this.sessions = new Map(); // Stores { undoStack, redoStack } per map
  this.onActiveMapChange = (oldId, newId) => {};

  loadFromStorage() {
    let mapsList = localStorage.getItem('markmap-maps-list');
    let activeId = localStorage.getItem('markmap-active-map-id');
    
    // Migration logic for old single-map format
    const oldSaved = localStorage.getItem('markmap-state');
    if (oldSaved && !mapsList) {
      const defaultId = this.generateId();
      mapsList = JSON.stringify([{ id: defaultId, name: 'Imported Map' }]);
      activeId = defaultId;
      localStorage.setItem(`markmap-state-${defaultId}`, oldSaved);
      localStorage.removeItem('markmap-state');
    }
    
    if (mapsList) {
      this.maps = JSON.parse(mapsList);
      this.activeMapId = activeId || this.maps[0].id;
    } else {
      this.activeMapId = this.generateId();
      this.maps = [{ id: this.activeMapId, name: 'Central Topic' }];
      localStorage.setItem('markmap-maps-list', JSON.stringify(this.maps));
      localStorage.setItem('markmap-active-map-id', this.activeMapId);
    }
    
    const savedState = localStorage.getItem(`markmap-state-${this.activeMapId}`);
    if (savedState) {
      try {
        const data = JSON.parse(savedState);
        this.rootId = data.rootId;
        this.nodes = new Map(data.nodes);
        return;
      } catch (e) {
        console.error('Failed to parse saved map state', e);
      }
    }
    
    // Default setup
    this.rootId = this.generateId();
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

  // Multi-map CRUD operations:
  getMaps() {
    return this.maps;
  }

  getActiveMapId() {
    return this.activeMapId;
  }

  setActiveMap(id) {
    if (id === this.activeMapId) return;
    const oldId = this.activeMapId;
    
    this.sessions.set(oldId, {
      undoStack: this.undoStack,
      redoStack: this.redoStack
    });
    
    this.onActiveMapChange(oldId, id);
    
    this.activeMapId = id;
    
    const savedState = localStorage.getItem(`markmap-state-${id}`);
    if (savedState) {
      const data = JSON.parse(savedState);
      this.rootId = data.rootId;
      this.nodes = new Map(data.nodes);
    }
    
    const session = this.sessions.get(id);
    if (session) {
      this.undoStack = session.undoStack;
      this.redoStack = session.redoStack;
    } else {
      this.undoStack = [];
      this.redoStack = [];
      this.pushHistory();
    }
    
    this.saveToStorage();
  }

  createMap(name) {
    const id = this.generateId();
    this.maps.push({ id, name });
    
    const defaultRootId = this.generateId();
    const defaultState = {
      rootId: defaultRootId,
      nodes: [[defaultRootId, {
        id: defaultRootId,
        text: 'Central Topic',
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
        parent: null,
        children: [],
        collapsed: false,
        color: null
      }]]
    };
    
    localStorage.setItem(`markmap-state-${id}`, JSON.stringify(defaultState));
    this.setActiveMap(id);
  }

  deleteMap(id) {
    if (this.maps.length <= 1) return;
    const idx = this.maps.findIndex(m => m.id === id);
    if (idx === -1) return;
    
    this.maps.splice(idx, 1);
    localStorage.removeItem(`markmap-state-${id}`);
    localStorage.removeItem(`markmap-transform-${id}`);
    this.sessions.delete(id);
    
    if (this.activeMapId === id) {
      const nextActiveId = this.maps[0].id;
      this.activeMapId = null;
      this.setActiveMap(nextActiveId);
    } else {
      this.saveToStorage();
    }
  }

  renameMap(id, newName) {
    const map = this.maps.find(m => m.id === id);
    if (map) {
      map.name = newName;
      this.saveToStorage();
    }
  }
```

### Tab Controller: `src/tabs.js`
A dedicated UI manager that compiles current tab elements, switches active states, triggers inline double-click input renames, and manages deletion:
```javascript
export class TabsManager {
  constructor(state, interactions, tabsContainer) {
    this.state = state;
    this.interactions = interactions;
    this.container = tabsContainer;
    this.listEl = this.container.querySelector('#tabs-list');
    this.newBtn = this.container.querySelector('#new-map-btn');
    
    this.initEvents();
    this.render();
  }

  initEvents() {
    this.newBtn.addEventListener('click', () => {
      const name = `Map ${this.state.maps.length + 1}`;
      this.state.createMap(name);
      this.startEditingTab(this.state.getActiveMapId());
    });
    
    this.listEl.addEventListener('click', (e) => {
      const tabEl = e.target.closest('.tab-item');
      if (!tabEl) return;
      const mapId = tabEl.dataset.id;
      
      if (e.target.classList.contains('tab-close')) {
        e.stopPropagation();
        if (confirm('Are you sure you want to delete this map?')) {
          this.state.deleteMap(mapId);
        }
        return;
      }
      
      if (mapId !== this.state.getActiveMapId()) {
        this.state.setActiveMap(mapId);
      }
    });
    
    this.listEl.addEventListener('dblclick', (e) => {
      const tabTitle = e.target.closest('.tab-title');
      if (!tabTitle) return;
      
      const tabEl = tabTitle.closest('.tab-item');
      this.startEditingTab(tabEl.dataset.id);
    });
  }

  startEditingTab(mapId) {
    const tabEl = this.listEl.querySelector(`.tab-item[data-id="${mapId}"]`);
    if (!tabEl || tabEl.classList.contains('is-editing')) return;
    
    const titleEl = tabEl.querySelector('.tab-title');
    const currentName = titleEl.textContent;
    tabEl.classList.add('is-editing');
    
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'tab-input';
    input.value = currentName;
    
    titleEl.innerHTML = '';
    titleEl.appendChild(input);
    input.focus();
    input.select();
    
    const commitRename = () => {
      if (!tabEl.classList.contains('is-editing')) return;
      tabEl.classList.remove('is-editing');
      const newName = input.value.trim() || currentName;
      if (newName !== currentName) {
        this.state.renameMap(mapId, newName);
      } else {
        titleEl.textContent = currentName;
      }
    };
    
    input.addEventListener('blur', commitRename);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') commitRename();
      if (e.key === 'Escape') {
        input.value = currentName;
        commitRename();
      }
    });
  }

  render() {
    const activeId = this.state.getActiveMapId();
    const maps = this.state.getMaps();
    
    this.listEl.innerHTML = maps.map(map => `
      <div class="tab-item ${map.id === activeId ? 'is-active' : ''}" data-id="${map.id}">
        <span class="tab-title">${map.name}</span>
        ${maps.length > 1 ? '<span class="tab-close" title="Delete Map">&times;</span>' : ''}
      </div>
    `).join('');
  }
}
```

---

## Integration & Wiring in `src/main.js`

To connect all parts without interfering with existing reactive mechanisms:
1. In `main.js`, coordinate the state updates to trigger both the `Renderer`, the `Minimap`, and the `TabsManager`.
2. Intercept `onActiveMapChange` in `main.js` to preserve and restore the viewport transforms of `InteractionManager`.
3. Intercept `updateTransform` in `InteractionManager` (e.g. by using a callback) to tell the minimap to refresh the position of its viewport box.

### Mock Code changes in `src/main.js`
```javascript
  // --- UI Elements ---
  const container = document.getElementById('canvas-container');
  const canvas = document.getElementById('canvas');
  const nodesLayer = document.getElementById('nodes-layer');
  const edgesLayer = document.getElementById('edges-layer');
  
  // Insert containers into DOM dynamically or pre-defined in index.html
  // Minimap container:
  const minimapContainer = document.createElement('div');
  minimapContainer.id = 'minimap-container';
  minimapContainer.className = 'minimap-container';
  minimapContainer.innerHTML = '<canvas></canvas><div id="minimap-viewport" class="minimap-viewport"></div>';
  container.appendChild(minimapContainer);

  // Tabs container:
  const tabsBar = document.createElement('div');
  tabsBar.id = 'tabs-bar';
  tabsBar.className = 'tabs-bar';
  tabsBar.innerHTML = '<div class="tabs-list" id="tabs-list"></div><button id="new-map-btn" class="btn-tab-add" title="New Map">+</button>';
  document.body.insertBefore(tabsBar, container);

  // --- Initializing State and Managers ---
  const state = new MindMapState();
  const renderer = new Renderer(state, canvas, nodesLayer, edgesLayer);
  const interactions = new InteractionManager(state, renderer, container, canvas);
  const minimap = new Minimap(state, interactions, container, minimapContainer);
  const tabsManager = new TabsManager(state, interactions, tabsBar);

  // --- Multicast State Changes ---
  state.onStateChange = () => {
    renderer.render();
    tabsManager.render();
    minimap.update();
  };

  // --- Active Map Changing Transform Hook ---
  state.onActiveMapChange = (oldId, newId) => {
    if (oldId) {
      localStorage.setItem(`markmap-transform-${oldId}`, JSON.stringify(interactions.transform));
    }
    
    // Clear selection
    interactions.selectNode(null);
    
    // Load new transform
    const saved = localStorage.getItem(`markmap-transform-${newId}`);
    if (saved) {
      interactions.transform = JSON.parse(saved);
    } else {
      const rootNode = state.getRoot();
      if (rootNode) {
        const rect = container.getBoundingClientRect();
        interactions.transform.x = rect.width / 2 - rootNode.x;
        interactions.transform.y = rect.height / 2 - rootNode.y;
        interactions.transform.scale = 1;
      }
    }
    interactions.updateTransform();
  };

  // --- Linking Interaction Events to Minimap ---
  // Overwrite updateTransform or add a hook:
  const originalUpdateTransform = interactions.updateTransform.bind(interactions);
  interactions.updateTransform = () => {
    originalUpdateTransform();
    minimap.updateViewportRect();
  };

  // Handle Drag & Drop to Create New Tab
  container.addEventListener('drop', (e) => {
    e.preventDefault();
    container.classList.remove('drag-over');
    
    if (e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.name.endsWith('.md')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const mapName = file.name.replace(/\.md$/, '');
          state.createMap(mapName);
          importFromMarkdown(event.target.result, state);
          
          // Re-center on the new imported root
          const rootNode = state.getRoot();
          if (rootNode) {
            const rect = container.getBoundingClientRect();
            interactions.transform.x = rect.width / 2 - rootNode.x;
            interactions.transform.y = rect.height / 2 - rootNode.y;
            interactions.transform.scale = 1;
            interactions.updateTransform();
          }
        };
        reader.readAsText(file);
      }
    }
  });

  // Initial update
  state.onStateChange();
```

---

## UI Styles Addition: `src/style.css`

Ensure these rules are added to styling to support the layouts and both Light/Dark theme adaptions:

```css
/* Tabs Styling */
.tabs-bar {
  display: flex;
  align-items: center;
  background: var(--surface-color);
  border-bottom: 1px solid var(--border-color);
  padding: 8px 16px 0 16px;
  gap: 8px;
  z-index: 90;
}

.tabs-list {
  display: flex;
  gap: 4px;
  overflow-x: auto;
}

.tab-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: var(--surface-hover);
  border: 1px solid var(--border-color);
  border-bottom: none;
  border-radius: var(--radius-btn) var(--radius-btn) 0 0;
  font-size: 0.825rem;
  cursor: pointer;
  user-select: none;
  transition: all 0.2s;
  color: var(--text-secondary);
}

.tab-item.is-active {
  background: var(--bg-color);
  color: var(--text-primary);
  border-color: var(--border-color);
  font-weight: 500;
  position: relative;
}

.tab-item.is-active::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0; right: 0;
  height: 1px;
  background: var(--bg-color);
}

.tab-title {
  outline: none;
  border: none;
  background: transparent;
  color: inherit;
  font-weight: inherit;
}

.tab-input {
  border: none;
  background: transparent;
  font-family: inherit;
  font-size: inherit;
  color: var(--text-primary);
  outline: none;
  padding: 0;
  width: 80px;
}

.tab-close {
  font-size: 14px;
  cursor: pointer;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  transition: background-color 0.2s;
}

.tab-close:hover {
  background: var(--border-color);
  color: #ef4444;
}

.btn-tab-add {
  background: transparent;
  border: none;
  font-size: 1.25rem;
  color: var(--text-secondary);
  cursor: pointer;
  padding: 2px 6px;
  border-radius: var(--radius-btn);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.2s;
}

.btn-tab-add:hover {
  background: var(--surface-hover);
  color: var(--text-primary);
}

/* Minimap Styling */
.minimap-container {
  position: absolute;
  bottom: 24px;
  right: 24px;
  width: 200px;
  height: 150px;
  background: var(--glass-bg);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  box-shadow: var(--shadow-sm);
  z-index: 100;
  overflow: hidden;
  touch-action: none;
}

.minimap-container canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.minimap-viewport {
  position: absolute;
  border: 2px solid var(--accent-primary);
  background: rgba(0, 0, 0, 0.04);
  box-sizing: border-box;
  cursor: move;
  border-radius: 2px;
}

body.dark .minimap-viewport {
  background: rgba(255, 255, 255, 0.04);
}
```

---

## Integration & Compatibility Verification

1. **Undo/Redo Stack Safety**: Because `state.pushHistory`, `undo`, and `redo` all reference `this.undoStack` and `this.redoStack`, switching maps simply rebinds those property pointers. This guarantees that operations inside Map A never contaminate the undo stack of Map B.
2. **Auto Layout Compatibility**: Calling `layoutTree` uses the current active map coordinates and correctly mutates coordinates in the active `state.nodes` Map. A subsequent save to storage and render works automatically.
3. **Reparenting Compatibility**: The drag-and-drop reparenting mechanism depends on pointer intersection checks and `state.reparentNode(nodeId, parentId)`. Since `reparentNode` modifies `this.nodes` (which is current active map's nodes Map), reparenting operations are inherently restricted to the active tab's context.
