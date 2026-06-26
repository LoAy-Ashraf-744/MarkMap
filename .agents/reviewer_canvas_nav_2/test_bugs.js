import { MindMapState } from '../../src/state.js';

// Setup Mock Globals for Node.js environment
global.window = {
  innerWidth: 1024,
  innerHeight: 768
};

const store = {};
global.localStorage = {
  getItem: (key) => store[key] || null,
  setItem: (key, val) => { store[key] = String(val); },
  removeItem: (key) => { delete store[key]; },
  clear: () => { for (const k in store) delete store[k]; }
};

try {
  Object.defineProperty(globalThis, 'crypto', {
    value: {
      randomUUID: () => 'test-uuid-' + Math.random().toString(36).substring(2, 9)
    },
    configurable: true
  });
} catch (e) {}

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ Assertion Failed: ${message}`);
    process.exit(1);
  }
}

function testBugs() {
  console.log('Testing suspected bugs...');

  // --- Bug 1: Active map ID persistence ---
  localStorage.clear();
  let state = new MindMapState();
  
  // Create and switch to a new map
  const mapId2 = state.createNewMap('Second Map');
  assert(state.activeMapId === mapId2, 'Active map ID should be the second map');
  
  // Re-instantiate state to simulate page reload
  let stateReloaded = new MindMapState();
  console.log(`Active map after reload: ${stateReloaded.activeMapId} (Expected: ${mapId2})`);
  
  // Wait, let's see if the bug is present
  if (stateReloaded.activeMapId !== mapId2) {
    console.log('❌ Bug 1 Confirmed: Reloading does not restore the active map switched via switchMap');
  } else {
    console.log('✅ Bug 1 Not Present');
  }

  // --- Bug 2: Reparenting double history push ---
  localStorage.clear();
  const state2 = new MindMapState();
  const root = state2.getRoot();
  const nodeA = state2.addNode(root.id, 'Node A', 100, 100);
  const nodeB = state2.addNode(root.id, 'Node B', 200, 200);

  const initialUndoLength = state2.undoStack.length; // captures root + A + B
  console.log(`Undo stack length before reparenting: ${initialUndoLength}`);
  
  // Simulate reparentNode
  state2.reparentNode(nodeB.id, nodeA.id);
  // Simulate pointer up after drag-drop reparent (reparentNode called, then onPointerUp calls pushHistory)
  state2.pushHistory();

  console.log(`Undo stack length after reparenting + pointerup: ${state2.undoStack.length}`);
  
  // Verify undo stack states
  const stack = state2.undoStack;
  const lastState = JSON.parse(stack[stack.length - 1]);
  const secondLastState = JSON.parse(stack[stack.length - 2]);

  const lastNodesStr = JSON.stringify(lastState.nodes);
  const secondLastNodesStr = JSON.stringify(secondLastState.nodes);

  if (lastNodesStr === secondLastNodesStr) {
    console.log('❌ Bug 2 Confirmed: Duplicate history states pushed on reparenting');
  } else {
    console.log('✅ Bug 2 Not Present');
  }
}

testBugs();
