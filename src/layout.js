export function layoutTree(rootId, nodes, startX, startY) {
  let currentY = startY;
  
  function traverse(nodeId, depth) {
    const node = nodes.get(nodeId);
    if (!node) return 0;
    
    // Check if the node is visible (not inside a collapsed parent)
    // Actually, for a full layout, maybe we want to layout everything?
    // The importer doesn't have collapsed nodes yet, but since we are reusing it for
    // "Auto Layout" on the current state, we might want to respect collapse state.
    // For now, let's just lay out the whole tree as if it was expanded to keep it simple and robust,
    // or maybe only visible nodes? Let's layout everything to avoid overlapping when expanded later.
    node.x = startX + (depth * 250);
    
    if (node.children.length === 0) {
      node.y = currentY;
      currentY += 80;
      return 1;
    }
    
    let childrenCount = 0;
    const startChildY = currentY;
    
    node.children.forEach(childId => {
      childrenCount += traverse(childId, depth + 1);
    });
    
    // Parent Y is vertically centered relative to its children
    node.y = startChildY + ((currentY - startChildY - 80) / 2);
    
    return childrenCount;
  }
  
  traverse(rootId, 0);
}
