import { MindMapState } from '../src/state.js';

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
} catch (e) {
  // fallback if already defined
}

// Simple Assertion Helper
function assert(condition, message) {
  if (!condition) {
    console.error(`❌ Assertion Failed: ${message}`);
    process.exit(1);
  }
}

async function runTests() {
  console.log('Running MindMapState tests...');

  // Test 1: Initialization & Default Map
  localStorage.clear();
  const state = new MindMapState();
  assert(state.maps.length === 1, 'Should initialize with 1 map');
  assert(state.activeMapId === 'default', 'Active map ID should be default');
  assert(state.getRoot() !== null, 'Root node should exist');
  assert(state.getRoot().text === 'Central Topic', 'Root text should be Central Topic');
  assert(state.undoStack.length === 1, 'Initial undo stack should have 1 entry');
  console.log('✅ Test 1: Initialization passed');

  // Test 2: Map CRUD Operations
  const mapId2 = state.createNewMap('Second Map');
  assert(state.maps.length === 2, 'Should have 2 maps now');
  assert(state.activeMapId === mapId2, 'Active map ID should switch to new map');
  assert(state.getRoot().text === 'Central Topic', 'New map should have default root');
  assert(state.undoStack.length === 1, 'New map undo stack should start with 1 entry');
  
  // Edit Second Map
  state.addNode(state.rootId, 'Second Map Child', 100, 100);
  assert(state.getRoot().children.length === 1, 'Second map should have 1 child');
  assert(state.undoStack.length === 2, 'Second map undo stack should have 2 entries');

  // Switch back to default Map
  state.switchMap('default');
  assert(state.activeMapId === 'default', 'Active map ID should be default');
  assert(state.getRoot().children.length === 0, 'Default map should still have 0 children');
  assert(state.undoStack.length === 1, 'Default map undo stack should still have 1 entry');
  console.log('✅ Test 2: Map CRUD and independent history passed');

  // Test 3: Map Deletion
  state.deleteMap(mapId2);
  assert(state.maps.length === 1, 'Should have 1 map remaining');
  assert(state.activeMapId === 'default', 'Active map should fallback to default');
  assert(localStorage.getItem(`markmap-state-${mapId2}`) === null, 'Deleted map state should be removed from localStorage');
  console.log('✅ Test 3: Map deletion passed');

  // Test 4: Migration from Legacy Format
  localStorage.clear();
  const legacyData = {
    rootId: 'legacy-root',
    nodes: [['legacy-root', { id: 'legacy-root', text: 'Legacy Root', x: 500, y: 500, parent: null, children: [] }]]
  };
  localStorage.setItem('markmap-state', JSON.stringify(legacyData));

  const migratedState = new MindMapState();
  assert(migratedState.activeMapId === 'default', 'Migrated active map should be default');
  assert(migratedState.getRoot().text === 'Legacy Root', 'Root text should be imported from legacy format');
  assert(localStorage.getItem('markmap-state') === null, 'Legacy storage key should be deleted');
  assert(localStorage.getItem('markmap-state-default') !== null, 'Legacy state should be migrated to default key');
  console.log('✅ Test 4: Migration passed');

  console.log('🎉 All MindMapState tests passed successfully!');
}

runTests();
