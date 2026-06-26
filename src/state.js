export class MindMapState {
  constructor() {
    this.nodes = new Map();
    this.rootId = null;
    this.onStateChange = () => {};
    
    this.undoStacks = new Map(); // mapId -> array
    this.redoStacks = new Map(); // mapId -> array
    
    this.maps = [];
    this.activeMapId = null;
    this.isHistoryTrackingPaused = false;
    
    this.loadFromStorage();
    
    if (this.undoStack.length === 0) {
      this.pushHistory(); // Capture initial state
    }
  }

  get undoStack() {
    if (!this.activeMapId) return [];
    if (!this.undoStacks.has(this.activeMapId)) {
      this.undoStacks.set(this.activeMapId, []);
    }
    return this.undoStacks.get(this.activeMapId);
  }

  set undoStack(val) {
    if (this.activeMapId) {
      this.undoStacks.set(this.activeMapId, val);
    }
  }

  get redoStack() {
    if (!this.activeMapId) return [];
    if (!this.redoStacks.has(this.activeMapId)) {
      this.redoStacks.set(this.activeMapId, []);
    }
    return this.redoStacks.get(this.activeMapId);
  }

  set redoStack(val) {
    if (this.activeMapId) {
      this.redoStacks.set(this.activeMapId, val);
    }
  }

  pushHistory() {
    if (this.isHistoryTrackingPaused) return;
    const data = {
      rootId: this.rootId,
      nodes: Array.from(this.nodes.entries())
    };
    const dataStr = JSON.stringify(data);
    if (this.undoStack.length > 0 && this.undoStack[this.undoStack.length - 1] === dataStr) return;
    this.undoStack.push(dataStr);
    this.redoStack = [];
  }

  undo() {
    if (this.undoStack.length <= 1) return; // Cannot undo past initial state
    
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

  generateId() {
    return crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15);
  }

  loadFromStorage() {
    // Migration logic for old single-map format
    const oldSaved = localStorage.getItem('markmap-state');
    const mapsListSaved = localStorage.getItem('markmap-maps-list');
    
    if (oldSaved && !mapsListSaved) {
      const defaultId = 'default';
      this.maps = [{ id: defaultId, name: 'Main Map' }];
      this.activeMapId = defaultId;
      localStorage.setItem(`markmap-state-${defaultId}`, oldSaved);
      localStorage.setItem('markmap-maps-list', JSON.stringify(this.maps));
      localStorage.setItem('markmap-active-map-id', defaultId);
      localStorage.removeItem('markmap-state');
    }

    if (mapsListSaved) {
      try {
        this.maps = JSON.parse(mapsListSaved);
      } catch (e) {
        this.maps = [{ id: 'default', name: 'Main Map' }];
      }
    } else {
      this.maps = [{ id: 'default', name: 'Main Map' }];
    }

    const activeIdSaved = localStorage.getItem('markmap-active-map-id');
    if (activeIdSaved && this.maps.some(m => m.id === activeIdSaved)) {
      this.activeMapId = activeIdSaved;
    } else {
      this.activeMapId = this.maps[0].id;
    }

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
      color: null,
      shape: 'rectangle'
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

  switchMap(mapId) {
    if (this.activeMapId === mapId) return;
    if (!this.maps.some(m => m.id === mapId)) return;

    this.saveToStorage();
    
    const oldId = this.activeMapId;
    this.activeMapId = mapId;

    if (this.onActiveMapChange) {
      this.onActiveMapChange(oldId, mapId);
    }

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
    
    localStorage.setItem('markmap-active-map-id', this.activeMapId);
    this.onStateChange();
  }

  createNewMap(name = 'New Map') {
    const id = 'map-' + this.generateId();
    this.maps.push({ id, name });
    this.switchMap(id);
    return id;
  }

  deleteMap(mapId) {
    if (this.maps.length <= 1) return;
    
    if (this.activeMapId === mapId) {
      const fallback = this.maps.find(m => m.id !== mapId);
      if (fallback) {
        this.switchMap(fallback.id);
      }
    }

    const index = this.maps.findIndex(m => m.id === mapId);
    if (index === -1) return;

    this.maps.splice(index, 1);
    localStorage.removeItem(`markmap-state-${mapId}`);
    localStorage.removeItem(`markmap-transform-${mapId}`);
    this.undoStacks.delete(mapId);
    this.redoStacks.delete(mapId);

    this.saveToStorage();
  }

  renameMap(mapId, newName) {
    const map = this.maps.find(m => m.id === mapId);
    if (map) {
      map.name = newName;
      this.saveToStorage();
    }
  }

  getNode(id) {
    return this.nodes.get(id);
  }

  getRoot() {
    return this.getNode(this.rootId);
  }

  addNode(parentId, text, x, y) {
    const parent = this.getNode(parentId);
    if (!parent) return null;

    const id = this.generateId();
    const node = {
      id,
      text,
      x,
      y,
      parent: parentId,
      children: [],
      collapsed: false,
      color: null,
      shape: 'rectangle'
    };

    this.nodes.set(id, node);
    parent.children.push(id);
    this.saveToStorage();
    this.pushHistory();
    return node;
  }

  updateNodeText(id, text) {
    const node = this.getNode(id);
    if (node) {
      node.text = text;
      this.saveToStorage();
      this.pushHistory();
    }
  }

  moveNode(id, x, y) {
    const node = this.getNode(id);
    if (node) {
      // Calculate delta to move children recursively
      const dx = x - node.x;
      const dy = y - node.y;
      
      this._moveNodeRecursive(node, dx, dy);
      this.saveToStorage();
    }
  }

  _moveNodeRecursive(node, dx, dy) {
    node.x += dx;
    node.y += dy;
    node.children.forEach(childId => {
      const child = this.getNode(childId);
      if (child) {
        this._moveNodeRecursive(child, dx, dy);
      }
    });
  }

  deleteNode(id) {
    if (id === this.rootId) return; // Cannot delete root
    
    const node = this.getNode(id);
    if (!node) return;

    // Remove from parent's children array
    if (node.parent) {
      const parent = this.getNode(node.parent);
      if (parent) {
        parent.children = parent.children.filter(childId => childId !== id);
      }
    }

    // Recursively delete all children
    this._deleteRecursive(id);
    this.saveToStorage();
    this.pushHistory();
  }

  _deleteRecursive(id) {
    const node = this.getNode(id);
    if (!node) return;
    
    node.children.forEach(childId => this._deleteRecursive(childId));
    this.nodes.delete(id);
  }

  toggleCollapse(id) {
    const node = this.getNode(id);
    if (node && node.children.length > 0) {
      node.collapsed = !node.collapsed;
      this.saveToStorage();
      this.pushHistory();
    }
  }

  updateNodeColor(id, color) {
    const node = this.getNode(id);
    if (node) {
      node.color = color;
      this.saveToStorage();
      this.pushHistory();
    }
  }

  updateNodeShape(id, shape) {
    const node = this.getNode(id);
    if (node) {
      node.shape = shape;
      this.saveToStorage();
      this.pushHistory();
    }
  }

  reparentNode(nodeId, newParentId) {
    const node = this.getNode(nodeId);
    const newParent = this.getNode(newParentId);
    
    if (!node || !newParent || nodeId === this.rootId || nodeId === newParentId) return;

    let current = newParent;
    while (current) {
      if (current.id === nodeId) return;
      current = this.getNode(current.parent);
    }

    if (node.parent) {
      const oldParent = this.getNode(node.parent);
      if (oldParent) {
        oldParent.children = oldParent.children.filter(childId => childId !== nodeId);
      }
    }

    node.parent = newParentId;
    newParent.children.push(nodeId);

    this.saveToStorage();
    this.pushHistory();
  }
}
