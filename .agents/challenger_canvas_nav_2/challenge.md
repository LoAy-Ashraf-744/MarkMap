# Adversarial Stress-Testing Report — Milestone 2: Canvas & Navigation

This report evaluates the correctness, edge cases, and robustness of the Canvas, Navigation, and Tab Management features implemented in Milestone 2. Testing was performed programmatically and interactively via Playwright E2E test suites running on a headless Chromium browser instance.

## Challenge Summary

**Overall risk assessment**: MEDIUM
- The core canvas navigation, viewport calculations, and tab persistence states are robust, functional, and performant.
- However, two critical/medium usability bugs were uncovered during stress-testing relating to keyboard shortcut event propagation and physical UI collision. These must be addressed to ensure a seamless user experience.

---

## 🔒 Attack Surface

### 1. [CRITICAL] Keydown Event Bubbling / Shortcut Collision Bug

- **Assumption challenged**: User interaction in input text fields (for renaming nodes and tabs) is isolated and will not trigger canvas shortcuts.
- **Attack scenario**: 
  - Select a node and press `Tab` to create and edit a child node.
  - Type a name and press `Enter` to commit the name.
  - **Result**: The input commits and is removed from the DOM, returning focus to the canvas. However, the `Enter` keydown event continues to bubble up to the `window` listener. Since the input is no longer the active element when the window listener executes, the window listener interprets the `Enter` keypress as a shortcut command to create a sibling node (`addSiblingTo`).
  - This results in an unwanted sibling node being created immediately every time the user commits a node edit or a tab rename using `Enter`.
  - Pressing `Escape` to cancel an edit also bubbles up and triggers `selectNode(null)`, deselecting the node completely.
- **Blast radius**: HIGH. Creates unwanted nodes and changes selection state whenever text inputs are committed using standard keyboard keys.
- **Mitigation**: Add `e.stopPropagation()` in the input keydown listeners in both `src/interaction.js` and `src/tabs.js` to stop the bubble when `Enter` or `Escape` are handled.

### 2. [MEDIUM] Sibling Node Action Menu Overlap (Physical UI Collision)

- **Assumption challenged**: Sibling nodes in the layout do not overlap and remain independently clickable.
- **Attack scenario**:
  - Two sibling nodes are positioned vertically via the auto-layout function (spaced 60px apart in Y).
  - Select the lower node. Its `.node-actions` toolbar slides up (`top: -44px` relative to the node, `z-index: 50`).
  - **Result**: The actions toolbar of the lower selected node overlaps directly on top of the sibling node above it. Because the toolbar has a higher z-index (`50` vs `20` for the node), clicking the upper sibling node is intercepted by the lower node's action toolbar (specifically the `Child +` button).
  - This prevents the user from clicking the sibling node directly above the selected node.
- **Blast radius**: MEDIUM. Hinders mouse navigation and node selection in vertically dense sections of the mind map.
- **Mitigation**:
  - Increase the vertical spacing of children in the auto-layout function from `60px` to at least `80px` to clear the height of the `.node-actions` toolbar.
  - Or display the actions toolbar dynamically (e.g. on the side, or only on hover with higher mouse precedence).

---

## Stress Test Results

| Feature / Scenario | Expected Behavior | Actual Behavior | Pass/Fail |
|---|---|---|---|
| **Minimap Coordinate Panning** | Viewport indicator correctly tracks canvas coordinates, and clicking the minimap centers the canvas. | Indicator updates and canvas pans correctly. | **PASS** |
| **Keyboard Nav (Root Node)** | Arrow keys do not crash when selecting root with no parent or siblings. | Core remains stable, selection is maintained. | **PASS** |
| **Keyboard Nav (Single Child)** | ArrowUp/Down do nothing when no siblings exist. | Focus remains on the single child. | **PASS** |
| **Keyboard Nav (Parent/Child)** | ArrowLeft focuses parent, ArrowRight focuses closest child. | Traversal works seamlessly. | **PASS** |
| **Keyboard Nav (Collapsed Node)** | ArrowRight on a collapsed node expands it. | Node expands and children are rendered. | **PASS** |
| **Auto-scroll Centering** | Navigating to an off-screen node centers the viewport on it. | Canvas transform shifts to bring node into view. | **PASS** |
| **Tab Switch Stress Test** | Switching tabs rapidly 50 times does not crash the UI. | Tabs switch cleanly, state remains intact. | **PASS** |
| **Tab Rename Integrity** | Renaming tab to empty string or escaping reverts to previous name. | Renames correctly, reverts on escape/empty. | **PASS** |
| **Tab Deletion Fallback** | Deleting active tab shifts focus to default/first remaining tab. | Tab deleted, active state falls back properly. | **PASS** |
| **Tab Persistence** | Tab lists and active states survive a page reload. | Saved state is loaded correctly from localStorage. | **PASS** |

*Note: Workarounds were implemented in the test suite to bypass the keydown bubbling bug (using `.blur()` instead of `Enter` to commit text) and the click interception bug (using keyboard navigation instead of mouse clicks for sibling selection) to allow all other aspects of the system to be verified.*

---

## Unchallenged Areas

- **Touch and pinch-to-zoom gestures on mobile browsers**: Out of scope for this milestone (desktop canvas navigation and keyboard focus are the focus).
- **Vast maps (1000+ nodes)**: While basic rendering was checked, memory limits or extreme scaling factors under heavy load were not tested.
