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
        <rect class="minimap-viewport-indicator minimap-viewport" fill="rgba(127, 127, 127, 0.15)" stroke="var(--accent-primary)" stroke-width="1.5"></rect>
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
        const halfW = 40;
        const halfH = 15;
        nodesMinX = Math.min(nodesMinX, node.x - halfW);
        nodesMaxX = Math.max(nodesMaxX, node.x + halfW);
        nodesMinY = Math.min(nodesMinY, node.y - halfH);
        nodesMaxY = Math.max(nodesMaxY, node.y + halfH);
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
    
    const boundsWidth = Math.max(1, maxX - minX);
    const boundsHeight = Math.max(1, maxY - minY);
    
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
        const isSelected = this.interactions.selectedNodeIds.has(id);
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
