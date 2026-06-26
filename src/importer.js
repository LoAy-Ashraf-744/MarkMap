import { layoutTree } from './layout.js';

export function importFromMarkdown(markdown, state) {
  // Check if it's our exported Mermaid flowchart
  if (markdown.includes('```mermaid') && markdown.includes('graph LR')) {
    parseMermaid(markdown, state);
  } else {
    // Otherwise try parsing as a nested bullet list
    parseNestedList(markdown, state);
  }
}

function parseMermaid(markdown, state) {
  const nodeRegex = /^\s*([a-zA-Z0-9_-]+)(\[|\(\[|\(\(|\{|\[\/)"([^"]*)"(?:\]|\]\)|\)\)|\}|\]\/)/gm;
  const edgeRegex = /^\s*([a-zA-Z0-9_-]+)\s*-->\s*([a-zA-Z0-9_-]+)/gm;
  const styleRegex = /^\s*style\s+([a-zA-Z0-9_-]+)\s+fill:([^,\s]+)/gm;
  
  const nodes = new Map();
  let match;
  
  // Extract nodes
  while ((match = nodeRegex.exec(markdown)) !== null) {
    let shape = 'rectangle';
    if (match[2] === '([') shape = 'pill';
    else if (match[2] === '((') shape = 'circle';
    else if (match[2] === '{') shape = 'diamond';
    else if (match[2] === '[/') shape = 'parallelogram';

    nodes.set(match[1], { 
      id: match[1], 
      text: match[3].replace(/<br\/>/g, '\n').replace(/&quot;/g, '"'), 
      children: [], 
      parent: null,
      shape: shape,
      color: null
    });
  }
  
  // Extract edges
  while ((match = edgeRegex.exec(markdown)) !== null) {
    const parentId = match[1];
    const childId = match[2];
    if (nodes.has(parentId) && nodes.has(childId)) {
      nodes.get(parentId).children.push(childId);
      nodes.get(childId).parent = parentId;
    }
  }
  
  // Extract styles
  while ((match = styleRegex.exec(markdown)) !== null) {
    const id = match[1];
    const color = match[2];
    if (nodes.has(id)) {
      nodes.get(id).color = color;
    }
  }
  
  if (nodes.size === 0) return;
  
  applyParsedNodes(nodes, state);
}

function parseNestedList(markdown, state) {
  const lines = markdown.split('\n');
  const nodes = new Map();
  const stack = []; // array of { depth, id }
  
  lines.forEach(line => {
    // Match spaces or tabs followed by -, *, or +
    const match = line.match(/^(\s*)[-*+]\s+(.+)$/);
    if (!match) return;
    
    // Calculate depth based on indentation (assuming 2 spaces or 1 tab per level)
    let depth = 0;
    const indentSpace = match[1];
    if (indentSpace.includes('\t')) {
      depth = indentSpace.length;
    } else {
      depth = Math.floor(indentSpace.length / 2);
    }

    const text = match[2].trim();
    const id = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15);
    
    const node = { id, text, children: [], parent: null };
    nodes.set(id, node);
    
    // Pop stack until we find the parent level
    while (stack.length > 0 && stack[stack.length - 1].depth >= depth) {
      stack.pop();
    }
    
    if (stack.length > 0) {
      const parentId = stack[stack.length - 1].id;
      node.parent = parentId;
      nodes.get(parentId).children.push(id);
    }
    
    stack.push({ depth, id });
  });
  
  if (nodes.size === 0) return;
  
  applyParsedNodes(nodes, state);
}

function applyParsedNodes(nodes, state) {
  // Find root (node with no parent)
  let rootId = null;
  for (const [id, node] of nodes.entries()) {
    if (!node.parent) {
      rootId = id;
      break;
    }
  }
  
  if (!rootId) rootId = Array.from(nodes.keys())[0]; // fallback
  
  // Auto-layout the tree
  layoutTree(rootId, nodes, window.innerWidth / 2 - 300, window.innerHeight / 2);
  
  // Update state
  state.rootId = rootId;
  state.nodes = nodes;
  
  state.isHistoryTrackingPaused = true;
  state.saveToStorage();
  state.isHistoryTrackingPaused = false;
  state.pushHistory();
}

