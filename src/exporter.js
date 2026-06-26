export function exportToMarkdown(state) {
  const root = state.getRoot();
  if (!root) return '';

  let markdown = '```mermaid\n';
  // Left-to-Right flowchart
  markdown += 'graph LR\n';
  
  // Create safe, short IDs for Mermaid to prevent parsing issues with UUIDs
  const safeIds = new Map();
  let counter = 1;
  state.nodes.forEach(node => {
    safeIds.set(node.id, `n${counter++}`);
  });

  // Define all nodes with their labels
  state.nodes.forEach(node => {
    // Escape quotes and newlines for Mermaid compatibility
    const cleanText = node.text.replace(/"/g, '&quot;').replace(/\n/g, '<br/>');
    const safeId = safeIds.get(node.id);
    
    let shapeOpen = '[';
    let shapeClose = ']';
    
    if (node.shape === 'pill') {
      shapeOpen = '([';
      shapeClose = '])';
    } else if (node.shape === 'circle') {
      shapeOpen = '((';
      shapeClose = '))';
    } else if (node.shape === 'diamond') {
      shapeOpen = '{';
      shapeClose = '}';
    } else if (node.shape === 'parallelogram') {
      shapeOpen = '[/';
      shapeClose = '/]';
    }

    markdown += `  ${safeId}${shapeOpen}"${cleanText}"${shapeClose}\n`;
    
    if (node.color) {
      markdown += `  style ${safeId} fill:${node.color}\n`;
    }
  });

  markdown += '\n';

  // Define all edges (Parent --> Child)
  state.nodes.forEach(node => {
    if (node.parent) {
      markdown += `  ${safeIds.get(node.parent)} --> ${safeIds.get(node.id)}\n`;
    }
  });

  markdown += '```\n';
  return markdown;
}

export function downloadMarkdown(content, filename = 'markmap.md') {
  downloadFile(content, filename, 'text/markdown;charset=utf-8;');
}

export function exportToJson(state) {
  // state.nodes is a Map. Let's serialize the map.
  const nodesArr = Array.from(state.nodes.entries()).map(([id, node]) => ({
    id,
    text: node.text,
    x: node.x,
    y: node.y,
    parent: node.parent,
    children: node.children,
    color: node.color,
    collapsed: node.collapsed
  }));
  return JSON.stringify({ rootId: state.rootId, nodes: nodesArr }, null, 2);
}

export function downloadFile(content, filename, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.display = 'none';
  
  document.body.appendChild(link);
  link.click();
  
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

import html2canvas from 'html2canvas';

export async function exportToPng(element, filename = 'markmap.png') {
  try {
    const canvas = await html2canvas(element, { backgroundColor: null });
    canvas.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 'image/png');
  } catch (e) {
    console.error('Failed to export PNG', e);
  }
}

export function exportToSvg(edgesLayer, nodesLayer, filename = 'markmap.svg') {
  // Simple SVG export: we create an SVG string combining edges and nodes.
  // Nodes are HTML, so we use foreignObject.
  const svgNS = 'http://www.w3.org/2000/svg';
  
  const width = Math.max(edgesLayer.getBoundingClientRect().width, 1000);
  const height = Math.max(edgesLayer.getBoundingClientRect().height, 1000);

  const computed = getComputedStyle(document.body);
  const textPrimary = computed.getPropertyValue('--text-primary').trim() || '#000';
  const textSecondary = computed.getPropertyValue('--text-secondary').trim() || '#666';

  let svgContent = `<svg xmlns="${svgNS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  
  // Inject style block for SVG edges
  svgContent += `<style>
    .edge { fill: none; stroke: ${textPrimary}; stroke-width: 2px; }
    .arrow-polygon { fill: ${textPrimary}; }
    .edge-label { fill: ${textSecondary}; font-family: sans-serif; font-size: 10px; }
  </style>`;
  
  // Add defs (arrowhead)
  const defs = edgesLayer.querySelector('defs');
  if (defs) {
    svgContent += defs.outerHTML;
  }
  
  // Add paths
  const pathsGroup = edgesLayer.querySelector('#paths-group');
  if (pathsGroup) {
    svgContent += pathsGroup.outerHTML;
  }

  // Add nodes as foreignObject
  svgContent += `<foreignObject width="${width}" height="${height}">
    <div xmlns="http://www.w3.org/1999/xhtml" style="width: 100%; height: 100%; position: relative;">
      ${nodesLayer.innerHTML}
    </div>
  </foreignObject>`;
  
  svgContent += '</svg>';
  
  downloadFile(svgContent, filename, 'image/svg+xml;charset=utf-8;');
}
