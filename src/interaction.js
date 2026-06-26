export class InteractionManager {
  constructor(state, renderer, container, canvas) {
    this.state = state;
    this.renderer = renderer;
    this.container = container;
    this.canvas = canvas;

    this.selectedNodeIds = new Set();
    this.isDragging = false;
    this.isPanning = false;
    this.isBoxSelecting = false;
    this.selectionBoxEl = null;
    
    // Canvas transform state
    this.transform = { x: 0, y: 0, scale: 1 };
    
    // Drag/Select state
    this.dragStartOffsets = new Map();
    this.panStart = { x: 0, y: 0 };
    this.boxStart = { x: 0, y: 0 };

    this.initEvents();
  }

  initEvents() {
    // Pointer Events (Mouse / Touch)
    this.container.addEventListener('pointerdown', this.onPointerDown.bind(this));
    this.container.addEventListener('dblclick', this.onDoubleClick.bind(this));
    window.addEventListener('pointermove', this.onPointerMove.bind(this));
    window.addEventListener('pointerup', this.onPointerUp.bind(this));
    
    // Zoom
    this.container.addEventListener('wheel', this.onWheel.bind(this), { passive: false });

    // Keyboard Shortcuts
    window.addEventListener('keydown', this.onKeyDown.bind(this));
  }

  selectNode(id, additive = false) {
    if (!additive) {
      this.selectedNodeIds.forEach(nodeId => {
        const el = document.querySelector(`.node[data-id="${nodeId}"]`);
        if (el) el.classList.remove('is-selected');
      });
      this.selectedNodeIds.clear();
    }
    
    if (id) {
      if (additive && this.selectedNodeIds.has(id)) {
        this.selectedNodeIds.delete(id);
        const el = document.querySelector(`.node[data-id="${id}"]`);
        if (el) el.classList.remove('is-selected');
      } else {
        this.selectedNodeIds.add(id);
        const el = document.querySelector(`.node[data-id="${id}"]`);
        if (el) el.classList.add('is-selected');
      }
    }
  }

  updateSelectionBox(clientX, clientY) {
    const left = Math.min(this.boxStart.x, clientX);
    const top = Math.min(this.boxStart.y, clientY);
    const width = Math.abs(clientX - this.boxStart.x);
    const height = Math.abs(clientY - this.boxStart.y);
    
    const containerRect = this.container.getBoundingClientRect();
    
    this.selectionBoxEl.style.left = `${left - containerRect.left}px`;
    this.selectionBoxEl.style.top = `${top - containerRect.top}px`;
    this.selectionBoxEl.style.width = `${width}px`;
    this.selectionBoxEl.style.height = `${height}px`;
  }

  updateTransform() {
    this.canvas.style.transform = `translate(${this.transform.x}px, ${this.transform.y}px) scale(${this.transform.scale})`;
  }

  // --- Pointer Handlers ---

  onPointerDown(e) {
    const colorSwatch = e.target.closest('.color-swatch');
    if (colorSwatch) {
      e.preventDefault();
      e.stopPropagation();
      const nodeId = colorSwatch.closest('.node').dataset.id;
      const color = colorSwatch.dataset.color;
      this.selectedNodeIds.forEach(id => this.state.updateNodeColor(id, color));
      return;
    }

    const shapeBtn = e.target.closest('.shape-btn');
    if (shapeBtn) {
      e.preventDefault();
      e.stopPropagation();
      const nodeId = shapeBtn.closest('.node').dataset.id;
      const shape = shapeBtn.dataset.shape;
      this.selectedNodeIds.forEach(id => this.state.updateNodeShape(id, shape));
      return;
    }

    const collapseToggle = e.target.closest('.collapse-toggle');
    if (collapseToggle) {
      e.preventDefault();
      e.stopPropagation();
      const nodeId = collapseToggle.closest('.node').dataset.id;
      this.state.toggleCollapse(nodeId);
      return;
    }

    const actionBtn = e.target.closest('.node-action');
    if (actionBtn) {
      e.preventDefault();
      e.stopPropagation();
      const nodeId = actionBtn.closest('.node').dataset.id;
      this.selectNode(nodeId);

      if (actionBtn.classList.contains('add-child')) {
        this.addChildTo(nodeId);
      } else if (actionBtn.classList.contains('add-sibling')) {
        this.addSiblingTo(nodeId);
      } else if (actionBtn.classList.contains('delete-node')) {
        this.selectedNodeIds.forEach(id => this.state.deleteNode(id));
        this.selectNode(null);
      }
      return;
    }

    const handle = e.target.closest('.handle');
    if (handle) {
      e.preventDefault();
      e.stopPropagation();
      const nodeId = handle.closest('.node').dataset.id;
      this.selectNode(nodeId);
      
      const direction = handle.classList.contains('top') ? 'top' :
                        handle.classList.contains('right') ? 'right' :
                        handle.classList.contains('bottom') ? 'bottom' : 'left';
      
      this.addChildInDirection(nodeId, direction);
      return;
    }

    const targetNode = e.target.closest('.node');

    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      // Pan
      this.isPanning = true;
      this.panStart = { x: e.clientX - this.transform.x, y: e.clientY - this.transform.y };
      return;
    }

    if (!targetNode && e.button === 0) {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') {
        document.activeElement.blur();
      }
      
      // Box selection
      this.isBoxSelecting = true;
      if (!e.ctrlKey) {
        this.selectNode(null);
      }
      this.boxStart = { x: e.clientX, y: e.clientY };
      
      this.selectionBoxEl = document.createElement('div');
      this.selectionBoxEl.className = 'selection-box';
      this.container.appendChild(this.selectionBoxEl);
      
      this.updateSelectionBox(e.clientX, e.clientY);
      e.preventDefault();
      return;
    }

    if (targetNode && e.button === 0) {
      // Drag node
      const id = targetNode.dataset.id;
      if (!this.selectedNodeIds.has(id)) {
        this.selectNode(id, e.ctrlKey);
      } else if (e.ctrlKey) {
        this.selectNode(id, true);
        e.preventDefault();
        return;
      }
      
      this.isDragging = true;
      
      // Calculate start position taking scale into account
      this.dragStartOffsets.clear();
      this.selectedNodeIds.forEach(nodeId => {
        const n = this.state.getNode(nodeId);
        if (n) {
          this.dragStartOffsets.set(nodeId, {
            x: e.clientX / this.transform.scale - n.x,
            y: e.clientY / this.transform.scale - n.y,
            originalX: n.x,
            originalY: n.y
          });
        }
      });
      e.preventDefault();
    }
  }

  onPointerMove(e) {
    if (this.isPanning) {
      this.transform.x = e.clientX - this.panStart.x;
      this.transform.y = e.clientY - this.panStart.y;
      this.updateTransform();
      return;
    }

    if (this.isBoxSelecting && this.selectionBoxEl) {
      this.updateSelectionBox(e.clientX, e.clientY);
      return;
    }

    if (this.isDragging && this.selectedNodeIds.size > 0) {
      const SNAP_THRESHOLD = 8;
      let snapXTarget = null;
      let snapYTarget = null;
      
      const primaryId = Array.from(this.selectedNodeIds)[0];
      const primaryOffset = this.dragStartOffsets.get(primaryId);
      
      let deltaX = 0;
      let deltaY = 0;
      let rawNewX = e.clientX / this.transform.scale - primaryOffset.x;
      let rawNewY = e.clientY / this.transform.scale - primaryOffset.y;

      if (primaryOffset && !e.shiftKey) { // Hold shift to disable snapping
        const otherNodes = Array.from(this.state.nodes.values()).filter(n => !this.selectedNodeIds.has(n.id) && !n.collapsed); // Only snap to visible, unselected nodes
        
        for (const target of otherNodes) {
          if (Math.abs(rawNewX - target.x) < SNAP_THRESHOLD) {
            rawNewX = target.x;
            snapXTarget = target;
          }
          if (Math.abs(rawNewY - target.y) < SNAP_THRESHOLD) {
            rawNewY = target.y;
            snapYTarget = target;
          }
        }
        
        deltaX = rawNewX - (e.clientX / this.transform.scale - primaryOffset.x);
        deltaY = rawNewY - (e.clientY / this.transform.scale - primaryOffset.y);
      }

      this.selectedNodeIds.forEach(nodeId => {
        const draggedEl = document.querySelector(`.node[data-id="${nodeId}"]`);
        if (draggedEl) {
          draggedEl.classList.add('is-dragging');
        }
        const offset = this.dragStartOffsets.get(nodeId);
        if (offset) {
          const newX = (e.clientX / this.transform.scale - offset.x) + deltaX;
          const newY = (e.clientY / this.transform.scale - offset.y) + deltaY;
          this.state.moveNode(nodeId, newX, newY);
        }
      });
      
      this.drawGuides(primaryId, rawNewX, rawNewY, snapXTarget, snapYTarget);
      
      document.querySelectorAll('.node.drop-target').forEach(el => el.classList.remove('drop-target'));
      if (this.selectedNodeIds.size === 1) {
        const singleId = Array.from(this.selectedNodeIds)[0];
        const targetNode = document.elementFromPoint(e.clientX, e.clientY)?.closest('.node');
        if (targetNode && targetNode.dataset.id !== singleId) {
          targetNode.classList.add('drop-target');
        }
      }

      this.renderer.render(); // force render for smooth dragging
    }
  }

  onPointerUp(e) {
    if (this.isBoxSelecting) {
      this.isBoxSelecting = false;
      if (this.selectionBoxEl) {
        const boxRect = this.selectionBoxEl.getBoundingClientRect();
        this.selectionBoxEl.remove();
        this.selectionBoxEl = null;

        const containerRect = this.container.getBoundingClientRect();
        
        this.state.nodes.forEach(node => {
          if (node.collapsed) return; // Optional: don't select hidden
          
          const screenX = node.x * this.transform.scale + this.transform.x + containerRect.left;
          const screenY = node.y * this.transform.scale + this.transform.y + containerRect.top;
          
          const w = 120 * this.transform.scale;
          const h = 44 * this.transform.scale;
          
          const nodeLeft = screenX - w/2;
          const nodeRight = screenX + w/2;
          const nodeTop = screenY - h/2;
          const nodeBottom = screenY + h/2;

          if (nodeLeft < boxRect.right && nodeRight > boxRect.left &&
              nodeTop < boxRect.bottom && nodeBottom > boxRect.top) {
            this.selectNode(node.id, true);
          }
        });
      }
    }

    if (this.isDragging && this.selectedNodeIds.size > 0) {
      if (this.selectedNodeIds.size === 1) {
        const singleId = Array.from(this.selectedNodeIds)[0];
        const targetNode = document.elementFromPoint(e.clientX, e.clientY)?.closest('.node');
        if (targetNode && targetNode.dataset.id !== singleId) {
          this.state.reparentNode(singleId, targetNode.dataset.id);
        }
      }
      
      let moved = false;
      this.selectedNodeIds.forEach(nodeId => {
        const node = this.state.getNode(nodeId);
        const offset = this.dragStartOffsets.get(nodeId);
        if (node && offset) {
          if (node.x !== offset.originalX || node.y !== offset.originalY) moved = true;
        }
        const draggedEl = document.querySelector(`.node[data-id="${nodeId}"]`);
        if (draggedEl) draggedEl.classList.remove('is-dragging');
      });

      if (moved) this.state.pushHistory();
    }
    this.isDragging = false;
    this.isPanning = false;
    this.clearGuides();
    document.querySelectorAll('.node.drop-target').forEach(el => el.classList.remove('drop-target'));
  }

  drawGuides(primaryId, currentX, currentY, targetXNode, targetYNode) {
    this.clearGuides();
    
    // X snapping means vertical line between the two Ys
    if (targetXNode !== null) {
      const minY = Math.min(currentY, targetXNode.y);
      const maxY = Math.max(currentY, targetXNode.y);
      const height = maxY - minY;
      
      const guideX = document.createElement('div');
      guideX.className = 'alignment-guide vertical';
      guideX.style.left = `${targetXNode.x}px`;
      guideX.style.top = `${minY}px`;
      guideX.style.height = `${height}px`;
      
      // Add a distance label
      const label = document.createElement('div');
      label.className = 'ruler-label vertical';
      label.textContent = `${Math.round(height)}px`;
      guideX.appendChild(label);
      
      this.renderer.nodesLayer.appendChild(guideX);
    }
    
    // Y snapping means horizontal line between the two Xs
    if (targetYNode !== null) {
      const minX = Math.min(currentX, targetYNode.x);
      const maxX = Math.max(currentX, targetYNode.x);
      const width = maxX - minX;
      
      const guideY = document.createElement('div');
      guideY.className = 'alignment-guide horizontal';
      guideY.style.top = `${targetYNode.y}px`;
      guideY.style.left = `${minX}px`;
      guideY.style.width = `${width}px`;
      
      // Add a distance label
      const label = document.createElement('div');
      label.className = 'ruler-label horizontal';
      label.textContent = `${Math.round(width)}px`;
      guideY.appendChild(label);

      this.renderer.nodesLayer.appendChild(guideY);
    }
  }

  clearGuides() {
    document.querySelectorAll('.alignment-guide').forEach(el => el.remove());
  }

  onWheel(e) {
    e.preventDefault();
    const scaleAdjust = e.deltaY * -0.001;
    let newScale = this.transform.scale * (1 + scaleAdjust);
    newScale = Math.max(0.3, Math.min(newScale, 3)); // Clamp zoom

    // Zoom towards mouse position
    const rect = this.container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    this.transform.x = mouseX - (mouseX - this.transform.x) * (newScale / this.transform.scale);
    this.transform.y = mouseY - (mouseY - this.transform.y) * (newScale / this.transform.scale);
    this.transform.scale = newScale;

    this.updateTransform();
  }

  onDoubleClick(e) {
    const targetNode = e.target.closest('.node');
    if (targetNode) {
      // Prevent other actions if we hit a button
      if (e.target.closest('.node-action') || e.target.closest('.shape-btn') || e.target.closest('.color-swatch')) return;
      
      e.preventDefault();
      this.startEditing(targetNode.dataset.id);
    }
  }

  // --- Keyboard & Actions ---

  onKeyDown(e) {
    // Don't trigger shortcuts if editing text
    if (document.activeElement.tagName === 'INPUT') return;

    const primaryId = this.selectedNodeIds.size > 0 ? Array.from(this.selectedNodeIds)[0] : null;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      this.handleKeyboardNavigation(e.key);
      return;
    }

    if (e.key === 'z' && e.ctrlKey) {
      e.preventDefault();
      if (e.shiftKey) {
        this.state.redo();
      } else {
        this.state.undo();
      }
      return;
    }

    if (e.key === 'y' && e.ctrlKey) {
      e.preventDefault();
      this.state.redo();
      return;
    }

    if (e.key === 'Tab' && primaryId) {
      e.preventDefault();
      this.addChildTo(primaryId);
    } else if (e.key === 'Enter' && primaryId) {
      e.preventDefault();
      this.addSiblingTo(primaryId);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && this.selectedNodeIds.size > 0) {
      e.preventDefault();
      this.selectedNodeIds.forEach(id => this.state.deleteNode(id));
      this.selectNode(null);
    } else if (e.key === 'Escape') {
      this.selectNode(null);
    } else if (e.key === 'F2' && primaryId) {
      e.preventDefault();
      this.startEditing(primaryId);
    } else if (e.key === 'e' && e.ctrlKey) {
      e.preventDefault();
      document.getElementById('export-btn').click();
    }
  }

  handleKeyboardNavigation(key) {
    const primaryId = this.selectedNodeIds.size > 0 ? Array.from(this.selectedNodeIds)[0] : null;

    // If no selection, select root node
    if (!primaryId) {
      const root = this.state.getRoot();
      if (root) {
        this.selectNode(root.id);
        this.scrollToNode(root.id);
      }
      return;
    }

    const node = this.state.getNode(primaryId);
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
    } else if (key === 'ArrowLeft') {
      const parent = node.parent ? this.state.getNode(node.parent) : null;
      const visibleChildren = node.collapsed 
        ? [] 
        : node.children.map(cid => this.state.getNode(cid)).filter(Boolean);
      const leftChildren = visibleChildren.filter(c => c.x < node.x);

      if (parent && parent.x < node.x) {
        targetNode = parent;
      } else if (leftChildren.length > 0) {
        targetNode = leftChildren.sort((a, b) => Math.abs(a.y - node.y) - Math.abs(b.y - node.y))[0];
      } else if (parent) {
        targetNode = parent;
      }
    } else if (key === 'ArrowRight') {
      if (node.collapsed && node.children.length > 0) {
        this.state.toggleCollapse(node.id);
        this.renderer.render();
      }
      const visibleChildren = node.children.map(cid => this.state.getNode(cid)).filter(Boolean);
      const rightChildren = visibleChildren.filter(c => c.x > node.x);

      if (rightChildren.length > 0) {
        targetNode = rightChildren.sort((a, b) => Math.abs(a.y - node.y) - Math.abs(b.y - node.y))[0];
      } else if (node.parent) {
        const parent = this.state.getNode(node.parent);
        if (parent && parent.x > node.x) {
          targetNode = parent;
        }
      } else if (visibleChildren.length > 0) {
        targetNode = visibleChildren.sort((a, b) => Math.abs(a.y - node.y) - Math.abs(b.y - node.y))[0];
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

    // Check if the node is within viewport bounds (with a safety margin of 80px)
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

  addChildTo(parentId) {
    const parent = this.state.getNode(parentId);
    if (!parent) return;

    // Simple auto-layout (fan out to the right)
    const numChildren = parent.children.length;
    const newX = parent.x + 200;
    const newY = parent.y + (numChildren * 60) - 30;

    const newNode = this.state.addNode(parentId, 'New Topic', newX, newY);
    if (newNode) {
      this.selectNode(newNode.id);
      this.startEditing(newNode.id);
    }
  }

  addChildInDirection(parentId, direction) {
    const parent = this.state.getNode(parentId);
    if (!parent) return;

    let newX = parent.x;
    let newY = parent.y;
    const offsetDistanceX = 200;
    const offsetDistanceY = 120;

    const siblingsInDir = parent.children.map(cid => this.state.getNode(cid)).filter(c => {
      if (!c) return false;
      if (direction === 'right') return c.x > parent.x;
      if (direction === 'left') return c.x < parent.x;
      if (direction === 'top') return c.y < parent.y && Math.abs(c.x - parent.x) < 150;
      if (direction === 'bottom') return c.y > parent.y && Math.abs(c.x - parent.x) < 150;
      return false;
    });

    const numSiblings = siblingsInDir.length;

    if (direction === 'right') {
      newX = parent.x + offsetDistanceX;
      newY = parent.y + (numSiblings * 60) - (Math.max(0, numSiblings - 1) * 30);
    } else if (direction === 'left') {
      newX = parent.x - offsetDistanceX;
      newY = parent.y + (numSiblings * 60) - (Math.max(0, numSiblings - 1) * 30);
    } else if (direction === 'bottom') {
      newY = parent.y + offsetDistanceY;
      newX = parent.x + (numSiblings * 160) - (Math.max(0, numSiblings - 1) * 80);
    } else if (direction === 'top') {
      newY = parent.y - offsetDistanceY;
      newX = parent.x + (numSiblings * 160) - (Math.max(0, numSiblings - 1) * 80);
    }

    const newNode = this.state.addNode(parentId, 'New Topic', newX, newY);
    if (newNode) {
      this.selectNode(newNode.id);
      this.startEditing(newNode.id);
    }
  }

  addSiblingTo(nodeId) {
    if (nodeId === this.state.rootId) {
      this.addChildTo(nodeId); // Root has no siblings, add child instead
      return;
    }
    const node = this.state.getNode(nodeId);
    if (node && node.parent) {
      this.addChildTo(node.parent);
    }
  }

  // --- Inline Editing ---

  startEditing(id) {
    const el = document.querySelector(`.node[data-id="${id}"]`);
    if (!el || el.classList.contains('is-editing')) return;

    const node = this.state.getNode(id);
    const content = el.querySelector('.node-content');
    
    el.classList.add('is-editing');
    
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'node-input';
    input.value = node.text;
    
    content.innerHTML = '';
    content.appendChild(input);
    input.focus();
    input.select();

    const commitEdit = () => {
      if (!el.classList.contains('is-editing')) return;
      el.classList.remove('is-editing');
      const newText = input.value.trim() || 'Empty Topic';
      
      if (node.text !== newText) {
        this.state.updateNodeText(id, newText);
      }
      content.textContent = node.text; // State will trigger full re-render, this ensures consistent display
    };

    input.addEventListener('blur', commitEdit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        commitEdit();
        // Option: return focus to canvas
        this.container.focus();
      } else if (e.key === 'Escape') {
        input.value = node.text; // Revert
        commitEdit();
      }
    });
  }
}
