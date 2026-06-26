function parseRichContent(text) {
  if (!text) return '';
  let html = text;
  html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
  html = html.replace(/_(.*?)_/g, '<em>$1</em>');
  html = html.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" class="rich-link" style="color: var(--accent-primary); text-decoration: underline;">$1</a>');
  return html;
}

export class Renderer {
  constructor(state, container, nodesLayer, edgesLayer) {
    this.state = state;
    this.container = container;
    this.nodesLayer = nodesLayer;
    this.edgesLayer = edgesLayer;
    
    // Subscribe to state changes to trigger re-renders
    this.state.onStateChange = () => this.render();
  }

  render() {
    this.renderNodes();
    this.renderEdges();
  }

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

  renderNodes() {
    const visibleIds = this.getVisibleNodes();

    // Collect current DOM nodes
    const existingNodes = new Map();
    Array.from(this.nodesLayer.children).forEach(el => {
      existingNodes.set(el.dataset.id, el);
    });

    // Create or update nodes
    this.state.nodes.forEach(node => {
      if (!visibleIds.has(node.id)) return;

      let el = existingNodes.get(node.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'node';
        if (node.id === this.state.rootId) {
          el.classList.add('is-root');
        }
        el.dataset.id = node.id;
        
        const content = document.createElement('div');
        content.className = 'node-content';
        el.appendChild(content);

        const actions = document.createElement('div');
        actions.className = 'node-actions';
        actions.innerHTML = `
          <div class="shape-picker">
            <button class="shape-btn" data-shape="rectangle" title="Rectangle"><span class="material-symbols-outlined">rectangle</span></button>
            <button class="shape-btn" data-shape="pill" title="Pill"><span class="material-symbols-outlined">width_full</span></button>
            <button class="shape-btn" data-shape="circle" title="Circle"><span class="material-symbols-outlined">circle</span></button>
            <button class="shape-btn" data-shape="diamond" title="Diamond"><span class="material-symbols-outlined">change_history</span></button>
            <button class="shape-btn" data-shape="parallelogram" title="Parallelogram"><span class="material-symbols-outlined">polyline</span></button>
          </div>
          <div class="color-picker">
            <button class="color-swatch" style="background: var(--surface-color)" data-color=""></button>
            <button class="color-swatch" style="background: #ef4444" data-color="#ef4444"></button>
            <button class="color-swatch" style="background: #3b82f6" data-color="#3b82f6"></button>
            <button class="color-swatch" style="background: #10b981" data-color="#10b981"></button>
            <button class="color-swatch" style="background: #f59e0b" data-color="#f59e0b"></button>
            <button class="color-swatch" style="background: #8b5cf6" data-color="#8b5cf6"></button>
          </div>
          <button class="node-action add-child" title="Add Child"><span class="material-symbols-outlined">add_circle</span></button>
          <button class="node-action add-sibling" title="Add Sibling"><span class="material-symbols-outlined">add_box</span></button>
          <button class="node-action delete-node" title="Delete"><span class="material-symbols-outlined">delete</span></button>
        `;
        el.appendChild(actions);

        const collapseToggle = document.createElement('div');
        collapseToggle.className = 'collapse-toggle';
        el.appendChild(collapseToggle);
        
        const handles = document.createElement('div');
        handles.className = 'node-handles';
        handles.innerHTML = `
          <div class="handle top"></div>
          <div class="handle right"></div>
          <div class="handle bottom"></div>
          <div class="handle left"></div>
        `;
        el.appendChild(handles);
        
        this.nodesLayer.appendChild(el);
      }
      
      // Update properties
      el.style.left = `${node.x}px`;
      el.style.top = `${node.y}px`;
      
      if (node.color) {
        el.style.setProperty('--node-bg-color', node.color);
        el.style.setProperty('--node-text-color', '#ffffff'); // Ensure text is visible on colored backgrounds
      } else {
        el.style.removeProperty('--node-bg-color');
        el.style.removeProperty('--node-text-color');
      }

      el.dataset.shape = node.shape || 'rectangle';

      const collapseToggle = el.querySelector('.collapse-toggle');
      if (node.children.length > 0) {
        collapseToggle.style.display = 'flex';
        collapseToggle.textContent = node.collapsed ? '▶' : '▼';
      } else {
        collapseToggle.style.display = 'none';
      }
      
      const content = el.querySelector('.node-content');
      if (!el.classList.contains('is-editing')) {
        const parsed = parseRichContent(node.text);
        if (content.innerHTML !== parsed) {
          content.innerHTML = parsed;
        }
      }

      existingNodes.delete(node.id); // Mark as processed
    });

    // Remove deleted nodes
    existingNodes.forEach(el => el.remove());
  }

  renderEdges() {
    const pathsGroup = document.getElementById('paths-group');
    if (!pathsGroup) return;

    // Collect current DOM paths/labels
    const existingPaths = new Map();
    Array.from(pathsGroup.children).forEach(el => {
      existingPaths.set(el.dataset.id, el);
    });

    const visibleIds = this.getVisibleNodes();

    this.state.nodes.forEach(node => {
      if (!visibleIds.has(node.id)) return;

      if (node.parent && visibleIds.has(node.parent)) {
        const parent = this.state.getNode(node.parent);
        if (parent) {
          // Get node widths from DOM or default to a reasonable estimate
          const nodeEl = document.querySelector(`.node[data-id="${node.id}"]`);
          const parentEl = document.querySelector(`.node[data-id="${parent.id}"]`);
          
          const nodeW = nodeEl ? nodeEl.offsetWidth : 120;
          const nodeH = nodeEl ? nodeEl.offsetHeight : 44;
          const parentW = parentEl ? parentEl.offsetWidth : 120;
          const parentH = parentEl ? parentEl.offsetHeight : 44;
          
          const pRect = { x: parent.x, y: parent.y, width: parentW, height: parentH };
          const cRect = { x: node.x, y: node.y, width: nodeW, height: nodeH };

          const connection = this.getBestConnectionPoints(pRect, cRect);
          const p = connection.p;
          const c = connection.c;

          const startX = p.x;
          const startY = p.y;
          
          // Push arrow tip 12px out from the node edge
          const endX = c.x + c.nx * 12;
          const endY = c.y + c.ny * 12;

          const d = this.getDynamicBezierPath(startX, startY, p.nx, p.ny, endX, endY, c.nx, c.ny);
          
          const pathId = `${parent.id}-${node.id}`;
          let pathEl = existingPaths.get(pathId);
          if (!pathEl) {
            pathEl = document.createElementNS("http://www.w3.org/2000/svg", "path");
            pathEl.setAttribute('class', 'edge');
            pathEl.setAttribute('marker-end', 'url(#arrowhead)');
            pathEl.dataset.id = pathId;
            pathsGroup.appendChild(pathEl);
          }
          
          pathEl.setAttribute('d', d);
          existingPaths.delete(pathId);

          // Render edge label
          const labelId = `label-${parent.id}-${node.id}`;
          let labelEl = existingPaths.get(labelId);
          if (!labelEl) {
            labelEl = document.createElementNS("http://www.w3.org/2000/svg", "text");
            labelEl.setAttribute('class', 'edge-label');
            labelEl.setAttribute('data-testid', 'edge-label');
            labelEl.setAttribute('text-anchor', 'middle');
            labelEl.setAttribute('dy', '-4');
            labelEl.setAttribute('fill', 'var(--text-secondary)');
            labelEl.setAttribute('font-size', '10px');
            labelEl.dataset.id = labelId;
            pathsGroup.appendChild(labelEl);
          }
          const midX = (startX + endX) / 2;
          const midY = (startY + endY) / 2;
          labelEl.setAttribute('x', midX);
          labelEl.setAttribute('y', midY);
          labelEl.textContent = node.edgeLabel || 'connects';
          existingPaths.delete(labelId);
        }
      }
    });

    // Remove deleted paths/labels
    existingPaths.forEach(el => el.remove());
  }

  getBestConnectionPoints(pRect, cRect) {
    const pPoints = [
      { side: 'top', x: pRect.x, y: pRect.y - pRect.height/2, nx: 0, ny: -1 },
      { side: 'bottom', x: pRect.x, y: pRect.y + pRect.height/2, nx: 0, ny: 1 },
      { side: 'left', x: pRect.x - pRect.width/2, y: pRect.y, nx: -1, ny: 0 },
      { side: 'right', x: pRect.x + pRect.width/2, y: pRect.y, nx: 1, ny: 0 }
    ];
    
    const cPoints = [
      { side: 'top', x: cRect.x, y: cRect.y - cRect.height/2, nx: 0, ny: -1 },
      { side: 'bottom', x: cRect.x, y: cRect.y + cRect.height/2, nx: 0, ny: 1 },
      { side: 'left', x: cRect.x - cRect.width/2, y: cRect.y, nx: -1, ny: 0 },
      { side: 'right', x: cRect.x + cRect.width/2, y: cRect.y, nx: 1, ny: 0 }
    ];

    let bestDist = Infinity;
    let bestPair = null;

    pPoints.forEach(p => {
      cPoints.forEach(c => {
        let dist = Math.hypot(p.x - c.x, p.y - c.y);
        
        // Discount naturally opposite facing sides for cleaner looking graphs
        if ((p.side === 'right' && c.side === 'left') ||
            (p.side === 'left' && c.side === 'right') ||
            (p.side === 'top' && c.side === 'bottom') ||
            (p.side === 'bottom' && c.side === 'top')) {
            dist *= 0.6; // Strong preference for opposite faces
        }

        if (dist < bestDist) {
          bestDist = dist;
          bestPair = { p, c };
        }
      });
    });

    return bestPair;
  }

  getDynamicBezierPath(startX, startY, pNx, pNy, endX, endY, cNx, cNy) {
    const dx = Math.abs(endX - startX);
    const dy = Math.abs(endY - startY);
    // Increase offset if the target is further away to maintain smooth curvature
    const offset = Math.max(dx, dy) * 0.4;
    const minOffset = 40;
    const finalOffset = Math.max(offset, minOffset);
    
    const cp1X = startX + pNx * finalOffset;
    const cp1Y = startY + pNy * finalOffset;
    
    const cp2X = endX + cNx * finalOffset;
    const cp2Y = endY + cNy * finalOffset;
    
    return `M ${startX} ${startY} C ${cp1X} ${cp1Y}, ${cp2X} ${cp2Y}, ${endX} ${endY}`;
  }
}
