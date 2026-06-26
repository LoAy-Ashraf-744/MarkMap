# Scope: Implementation Track

## Architecture
- **State Management (`src/state.js`)**:
  - Enhance `MindMapState` to support multiple tabs/maps, multi-selection state, and batch operations.
  - Implement full undo/redo history support for multi-select actions (like batch move or delete).
  - Persist multiple tabs to `localStorage`.
- **Rendering (`src/renderer.js`)**:
  - Draw multiple nodes' selection styling (visual outline).
  - Render connector labels (SVG labels text along edge bezier paths).
  - Render the Minimap/Overview Panel (HTML or SVG sub-canvas representing a scaled-down viewport).
  - Support rich node rendering (multi-line text, rendering markdown links as actual clickable anchors `<a>`).
- **Interactions (`src/interaction.js`)**:
  - Shift+Click selection, bounding-box drag selection.
  - Stepped navigation for Presentation Mode.
  - Arrow key navigation (Left/Right/Up/Down) to change selected node focus.
  - Event mapping for tabs, search input, export buttons, and templates panel.
- **Data Exchange (`src/exporter.js`, `src/importer.js`)**:
  - Importer: Load templates/quick start files, parse multiple tabs.
  - Exporter: Advanced export formats (JSON, SVG download, PNG canvas export).

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M2 | Canvas & Navigation | Minimap/Overview Panel, Keyboard-First Navigation, Multiple Maps/Tabs. | None | PLANNED |
| M3 | Selection & Connections | Multi-Select & Batch Operations, Connector Labels. | M2 | PLANNED |
| M4 | Rich Content & Search | Rich Node Content (multi-line & links), Search & Filter, Templates & Quick Start. | None | PLANNED |
| M5 | Exports & Presentation | Save as SVG, PNG, and JSON; Presentation Mode with stepped navigation. | M4 | PLANNED |
| M6 | Validation & Hardening | Phase 1: Pass 100% E2E tests (Tiers 1-4). Phase 2: Adversarial coverage hardening (Tier 5). | M2, M3, M4, M5 | PLANNED |

## Interface Contracts
### Multiple Maps/Tabs
- `state.tabs`: Array of tab objects `{ id, name, rootId, nodes }`.
- `state.activeTabId`: ID of currently active tab.
- Switch tab triggers `renderer.render()` and updates canvas center.
- Undo/redo stacks are separate per tab, or global? Standard layout: separated or managed cleanly. Let's manage per tab.

### Multi-Select
- `interactions.selectedNodeIds`: Set of currently selected node IDs.
- Batch operations apply to all node IDs in `interactions.selectedNodeIds`.
- Dragging a node in a selection moves all selected nodes by the same delta `(dx, dy)`.

### Connector Labels
- Node configuration can include an optional `label` for its incoming connector.
- SVG `<textPath>` or positioned `<text>` elements along the edge bezier path.
