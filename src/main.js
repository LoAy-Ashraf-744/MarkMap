import './style.css'
import { MindMapState } from './state.js';
import { Renderer } from './renderer.js';
import { InteractionManager } from './interaction.js';
import { exportToMarkdown, downloadMarkdown, exportToJson, exportToPng, exportToSvg, downloadFile } from './exporter.js';
import { importFromMarkdown } from './importer.js';
import { layoutTree } from './layout.js';
import { Minimap } from './minimap.js';
import { TabsManager } from './tabs.js';

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const container = document.getElementById('canvas-container');
  const canvas = document.getElementById('canvas');
  const nodesLayer = document.getElementById('nodes-layer');
  const edgesLayer = document.getElementById('edges-layer');
  
  const themeBtn = document.getElementById('theme-btn');
  const layoutBtn = document.getElementById('layout-btn');
  const addBtn = document.getElementById('add-node-btn');
  const exportBtn = document.getElementById('export-btn');
  const exportDropdownToggle = document.getElementById('export-dropdown-toggle');
  const exportDropdown = document.getElementById('export-dropdown');
  const exportSvgBtn = document.getElementById('export-svg-btn');
  const exportPngBtn = document.getElementById('export-png-btn');
  const exportJsonBtn = document.getElementById('export-json-btn');
  // Theme setup
  const savedTheme = localStorage.getItem('markmap-theme');
  if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.body.classList.add('dark');
  }

  themeBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    localStorage.setItem('markmap-theme', document.body.classList.contains('dark') ? 'dark' : 'light');
    if (minimap) minimap.render();
  });

  // Initialize
  const state = new MindMapState();
  const renderer = new Renderer(state, canvas, nodesLayer, edgesLayer);
  const interactions = new InteractionManager(state, renderer, container, canvas);

  // Initialize new components
  const minimapContainer = document.getElementById('minimap-container');
  const minimap = new Minimap(state, renderer, interactions, minimapContainer);

  const tabsContainer = document.getElementById('tabs-container');
  const tabsManager = new TabsManager(state, interactions, tabsContainer);

  // Setup state change listener
  state.onStateChange = () => {
    renderer.render();
    tabsManager.render();
    minimap.render();
  };

  // Setup active map change hook to save/load viewport transform
  state.onActiveMapChange = (oldId, newId) => {
    if (oldId) {
      localStorage.setItem(`markmap-transform-${oldId}`, JSON.stringify(interactions.transform));
    }
    interactions.selectNode(null);
    const saved = localStorage.getItem(`markmap-transform-${newId}`);
    if (saved) {
      try {
        interactions.transform = JSON.parse(saved);
      } catch (e) {
        centerOnRoot();
      }
    } else {
      centerOnRoot();
    }
    interactions.updateTransform();
  };

  function centerOnRoot() {
    const rootNode = state.getRoot();
    if (rootNode) {
      const rect = container.getBoundingClientRect();
      interactions.transform.x = rect.width / 2 - rootNode.x;
      interactions.transform.y = rect.height / 2 - rootNode.y;
      interactions.transform.scale = 1;
    }
  }

  // Monkeypatch updateTransform and render to notify Minimap
  const originalUpdateTransform = interactions.updateTransform.bind(interactions);
  interactions.updateTransform = () => {
    originalUpdateTransform();
    minimap.render();
  };

  const originalRender = renderer.render.bind(renderer);
  renderer.render = () => {
    originalRender();
    minimap.render();
  };

  // Initial render
  renderer.render();

  // Restore transform or center view on root node initially
  const savedTransform = localStorage.getItem(`markmap-transform-${state.activeMapId}`);
  if (savedTransform) {
    try {
      interactions.transform = JSON.parse(savedTransform);
    } catch (e) {
      centerOnRoot();
    }
  } else {
    centerOnRoot();
  }
  interactions.updateTransform();

  // Toolbar actions
  layoutBtn.addEventListener('click', () => {
    const rootNode = state.getRoot();
    if (rootNode) {
      // Lay out the tree horizontally
      layoutTree(state.rootId, state.nodes, window.innerWidth / 2 - 300, window.innerHeight / 2);
      
      // Update state and history
      state.isHistoryTrackingPaused = true;
      state.saveToStorage();
      state.isHistoryTrackingPaused = false;
      state.pushHistory();
      
      // Force render
      renderer.render();
      
      // Re-center view on the newly positioned root
      centerOnRoot();
      interactions.updateTransform();
    }
  });

  addBtn.addEventListener('click', () => {
    const selectedNodesArray = Array.from(interactions.selectedNodeIds);
    let targetId = selectedNodesArray.length > 0 ? selectedNodesArray[0] : state.rootId;
    if (!targetId && state.rootId) targetId = state.rootId;
    interactions.addChildTo(targetId);
  });

  exportBtn.addEventListener('click', () => {
    const md = exportToMarkdown(state);
    downloadMarkdown(md, `${state.maps.find(m => m.id === state.activeMapId)?.name || 'markmap'}.md`);
  });

  exportDropdownToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    exportDropdown.style.display = exportDropdown.style.display === 'none' ? 'block' : 'none';
  });

  document.addEventListener('click', () => {
    exportDropdown.style.display = 'none';
  });

  exportJsonBtn.addEventListener('click', () => {
    const jsonContent = exportToJson(state);
    downloadFile(jsonContent, `${state.maps.find(m => m.id === state.activeMapId)?.name || 'markmap'}.json`, 'application/json');
  });

  exportPngBtn.addEventListener('click', () => {
    const name = state.maps.find(m => m.id === state.activeMapId)?.name || 'markmap';
    exportToPng(container, `${name}.png`);
  });

  exportSvgBtn.addEventListener('click', () => {
    const name = state.maps.find(m => m.id === state.activeMapId)?.name || 'markmap';
    exportToSvg(edgesLayer, nodesLayer, `${name}.svg`);
  });

  // Drag and drop Markdown files
  container.addEventListener('dragover', (e) => {
    e.preventDefault();
    container.classList.add('drag-over');
  });

  container.addEventListener('dragleave', () => {
    container.classList.remove('drag-over');
  });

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
          
          // Center view on new root
          centerOnRoot();
          interactions.updateTransform();
        };
        reader.readAsText(file);
      }
    }
  });
});
