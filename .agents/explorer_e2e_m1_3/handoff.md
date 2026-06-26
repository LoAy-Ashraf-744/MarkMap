# Handoff Report - Playwright E2E Configuration Design

## 1. Observation

During the read-only investigation, the following codebase details were observed:
- **Missing Testing Infrastructure**: There are no testing dependencies, files, or configurations in the root directory (verified via `find_by_name`).
- **Dependencies**: The `package.json` file only contains Vite:
  ```json
  "devDependencies": {
    "vite": "^8.1.0"
  }
  ```
- **Vite Configuration**: The `vite.config.js` file (lines 9-11) has `server.open` enabled:
  ```javascript
  server: {
    open: true,
  }
  ```
- **App Interactions**:
  - `src/main.js` sets up listeners for theme toggle (`theme-btn`), layout (`layout-btn`), add node (`add-node-btn`), export (`export-btn`), and drag-and-drop file import.
  - `src/interaction.js` manages zoom, panning, shortcuts (`Tab`, `Enter`, `Delete`, `Backspace`, `Escape`, `F2`, `Ctrl+Z`, `Ctrl+Y`), node select, and node inline editing.
  - `src/state.js` manages nodes state data map, undo/redo stack, and serialization to/from local storage under key `markmap-state`.
  - `src/importer.js` and `src/exporter.js` manage importing and exporting Mermaid / nested lists.

---

## 2. Logic Chain

1. **Vite Browser Auto-Open Bypass**: Since `vite.config.js` configures `server.open: true`, launching the dev server via Playwright's `webServer` would spawn physical browser windows on local Windows machines. We bypass this by executing `npx vite --no-open` as the `webServer.command` parameter in `playwright.config.js`.
2. **Parallel Spec Grouping**: Since Playwright parallelizes test execution at the file level and our application possesses distinct logical features (Canvas/Navigation, Node CRUD/Editing, Hierarchy/Undo-Redo, and Import/Export/Persistence), grouping tests into 4 spec files maximizes test execution speed and isolates `localStorage` updates.
3. **Selector Resiliency**: Since selectors (e.g., `.node[data-id="..."]`, `input.node-input`) are shared across multiple tests, encapsulating them into a Page Object Model (`tests/pages/mindmap-page.js`) makes the E2E suite robust against UI structure changes.

---

## 3. Caveats

- We assumed standard Node.js and npm are installed in the developer environment.
- We did not write actual spec code to source directories since this is a read-only investigation.
- We assumed typical port `5173` is available locally; if not, developers can specify a fallback port using `npx vite --port <PORT> --no-open`.

---

## 4. Conclusion

The Playwright configuration and test grouping plan have been designed and documented. We recommend:
1. Installing `@playwright/test`.
2. Initializing browser binaries with `npx playwright install`.
3. Creating the `playwright.config.js` utilizing the provided template (focusing on the `--no-open` flag).
4. Creating a structured `tests/` directory containing separate spec files for each major feature set, utilizing a Page Object Model.

---

## 5. Verification Method

To verify the setup:
1. Run `npm install -D @playwright/test` and `npx playwright install`.
2. Save the designed `playwright.config.js` to the root folder.
3. Run `npx playwright test` to execute E2E tests and verify that the HTML report generates correctly.
4. Verify that the browser does not open a default web tab when the test runner launches the Vite server.
