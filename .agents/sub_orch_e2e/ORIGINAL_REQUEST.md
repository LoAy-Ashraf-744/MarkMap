# Original User Request

## Initial Request — 2026-06-26T00:58:57+03:00

Design and build a comprehensive, opaque-box E2E test suite for the new frontend-only features of Markmap.
The features are:
1. Minimap/Overview Panel
2. Multi-Select & Batch Operations (via Shift+Click or drag box)
3. Advanced Export Formats (Image/SVG/JSON)
4. Rich Node Content (multi-line & links)
5. Search & Filter
6. Templates & Quick Start
7. Presentation Mode
8. Keyboard-First Navigation (arrow keys)
9. Connector Labels
10. Multiple Maps/Tabs

Key Constraints:
- Derivation: Test cases must be derived from ORIGINAL_REQUEST.md.
- Opaque-box: Interact with the app exactly as an end user would. Do not depend on internal implementation variables or design modules.
- Infrastructure: Set up a robust E2E test runner (e.g. Playwright or Puppeteer with Chromium) and configure it in the project.
- Test coverage requirements (N = 10):
  - Tier 1: Feature Coverage (>= 50 test cases, 5 per feature).
  - Tier 2: Boundary & Corner (>= 50 test cases, 5 per feature).
  - Tier 3: Cross-Feature (>= 10 test cases covering pairwise feature interactions).
  - Tier 4: Real-World Application (>= 5 test cases covering complex end-to-end workflows).
  - Total minimum: 115 test cases.
- Output: When complete, publish `TEST_READY.md` at the project root and `TEST_INFRA.md` in your working directory.
- Follow the workflow protocol: Create BRIEFING.md and progress.md in your working directory. Check the E2E Testing Track instructions in the project pattern.
- Report all progress back to parent conversation ID: 014d4749-1761-4f7c-9a0d-4a5a50fea716.
