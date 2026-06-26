# Project: Markmap Frontend Enhancements

## Architecture
- **State Management (`state.js`)**: Holds the hierarchical node tree (stored as a map of nodes), coordinates the undo/redo history stack, and persists state to `localStorage` for offline support.
- **Rendering (`renderer.js`)**: Renders HTML/CSS representation for nodes (into `#nodes-layer`) and SVG bezier paths for connection edges (into `#edges-layer` / `#paths-group`).
- **Interactions (`interaction.js`)**: Manages mouse/touch interactions (drag node, drag-and-drop reparenting, zooming, panning canvas) and keyboard shortcuts.
- **Data Exchange (`importer.js`, `exporter.js`)**: Serializes/deserializes tree configurations.
- **Tree Layout (`layout.js`)**: Automatically computes coordinates for nodes to form a clean, non-overlapping horizontal hierarchy.

## Code Layout
- `index.html` - The single-page application structure, HTML UI container, toolbar, and help overlay.
- `src/style.css` - Global theme variables, UI layout styles, and node rendering cosmetics.
- `src/main.js` - Application bootstrap, initialization, and core DOM event mapping.
- `src/state.js` - `MindMapState` class for nodes data and action history.
- `src/renderer.js` - `Renderer` class for SVG/HTML canvas updates.
- `src/interaction.js` - `InteractionManager` for events, shortcuts, and canvas transformations.
- `src/layout.js` - Horizontal layout positioning calculation.
- `src/exporter.js` - Handles serializing to Mermaid flowchart format.
- `src/importer.js` - Parses Mermaid or markdown nested list formats.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | E2E Test Suite | Opaque-box E2E test infrastructure (Tiers 1-4). Outputs `TEST_READY.md`. | None | IN_PROGRESS (Conv: 0c8b7310-8a90-4436-82bd-7b2421ca9748) |
| 2 | Canvas & Navigation | Minimap, keyboard navigation (arrow keys), and multiple maps/tabs in UI. | None | IN_PROGRESS (Conv: 2a2d777a-6a27-479e-9e36-62c83ec42a67) |
| 3 | Selection & Connections | Multi-select and batch operations, connector labels. | M2 | PLANNED |
| 4 | Rich Content & Search | Support for multi-line and link content in nodes, search & filter in canvas, templates & quick start. | None | PLANNED |
| 5 | Exports & Presentation | Save as SVG, PNG, and JSON; full screen presentation mode with stepped navigation. | M4 | PLANNED |
| 6 | Validation & Hardening | Final verification passing all tests plus Tier 5 adversarial coverage hardening. | M1, M2, M3, M4, M5 | PLANNED |

## Interface Contracts
- **State Notifications**: The `Renderer` registers a handler for `state.onStateChange` which executes `render()` to sync the visual representation whenever nodes are added, edited, moved, reparented, or colored.
- **Canvas Transforms**: Visual zooming/panning is tracked on `interactions.transform` and applied directly as a CSS transform to `#canvas`.
- **Node Storage**: Nodes are stored as flat map entries with links: `{ id, text, parent, children: [], collapsed, color }`.
