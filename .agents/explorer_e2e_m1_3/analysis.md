# Playwright E2E Test Runner Configuration Design

This document details the E2E test runner configuration design for the Markmap project, optimized for a local Windows development environment and CI/CD pipelines.

---

## 1. Playwright Dependencies & Windows Setup

To establish the Playwright E2E testing framework, we need to install the core Playwright package as a development dependency.

### Required Packages & Installation Command
Run the following commands in the root directory:
```powershell
# Install the Playwright Test runner package
npm install --save-dev @playwright/test

# Download and install the required browser binaries (Chromium, Firefox, WebKit)
npx playwright install
```

### Windows Local Dev Environment Considerations
Windows development environments introduce specific behaviors that require careful configuration:
1. **Vite Browser Auto-Open Conflict**:
   - **Problem**: The project's `vite.config.js` specifies `server.server.open: true`. When Playwright's `webServer` automatically launches the local server via `npm run dev`, Vite will spawn a physical browser window on the developer's machine. This is intrusive, interrupts work, and degrades local test performance.
   - **Solution**: The `webServer.command` in `playwright.config.js` must explicitly bypass browser spawning. We can achieve this by passing the `--no-open` flag directly to Vite:
     ```bash
     npx vite --no-open
     ```
2. **Port Conflicts**:
   - Vite by default uses port `5173`. If this port is already occupied on a developer's Windows machine, Vite will fallback to a random port or port `5174`. To prevent mismatch errors during test runs, we should lock the dev server to port `5173` using:
     ```bash
     npx vite --port 5173 --no-open
     ```
3. **Execution Policy Restrictions**:
   - On Windows PowerShell, running certain script wrappers (like `playwright`) can occasionally trigger execution policy errors (e.g., `UnauthorizedAccess`). Developers should use `npx playwright test` which runs inside Node and bypasses PowerShell script execution restrictions.
4. **Local Resource Usage & CPU Headroom**:
   - Windows machines running multiple background tasks (including IDEs and build tools) can suffer from CPU throttles during heavily parallelized E2E runs.
   - We configure local runs to utilize all available workers by default (`workers: undefined` let Playwright auto-detect half of the CPU cores), but we disable worker parallelization on CI (`workers: 1`) to ensure stability.

---

## 2. Test Suite Grouping & Structure

Instead of utilizing a single giant spec file, we recommend **grouping tests into separate spec files by feature group**.

### Why Separate Spec Files?
- **Speed (Parallel Execution)**: Playwright parallelizes tests at the file level. Separate spec files allow Playwright to run tests concurrently in isolated browser contexts, cutting down test execution time.
- **State Isolation**: This application relies heavily on `localStorage` for state persistence (`markmap-state` and `markmap-theme`). Separate spec files ensure that test suites can easily clear storage hooks in `beforeEach` without inter-test pollution.
- **Maintainability**: Clear separation of concerns maps test files directly to logical JS files under `src/` (e.g. `interaction.js`, `exporter.js`, `state.js`).

### Recommended Directory Structure
```
tests/
├── pages/
│   └── mindmap-page.js     # Page Object Model (POM) helper
├── canvas.spec.js          # Canvas operations, pan/zoom, auto-layout, theme
├── nodes.spec.js           # Node lifecycle (CRUD), edit state, toggle collapse, coloring
├── reparenting.spec.js     # Drag-and-drop reparenting, Undo/Redo logic
└── import-export.spec.js   # Markdown drag & drop import, export, storage persistence
```

### Detailed Test Plans per Feature Group

#### Group A: Canvas & View Navigation (`tests/canvas.spec.js`)
*Targeting: `src/interaction.js` (Pan/Zoom), `src/layout.js` (Auto-Layout), `src/main.js` (Theme)*
- **Theme Selection**:
  - Verify that clicking `#theme-btn` toggles the `.dark` class on `document.body`.
  - Verify that the theme preference is saved in `localStorage` under `markmap-theme` and survives a page reload.
- **Auto Layout**:
  - Verify that clicking `#layout-btn` repositions nodes and updates the canvas transform styling.
- **Zooming & Panning**:
  - Verify that wheel events modify the transform style (scale).
  - Verify that dragging the canvas with the mouse (with middle click or Ctrl + left click) modifies the translate translation coordinates.

#### Group B: Node CRUD & Inline Editing (`tests/nodes.spec.js`)
*Targeting: `src/state.js` (CRUD), `src/interaction.js` (Inline Edit)*
- **Adding Nodes**:
  - Verify clicking `#add-node-btn` adds a child node to the selected (or root) node.
  - Verify pressing `Tab` adds a child node to the currently selected node.
  - Verify pressing `Enter` adds a sibling node to the currently selected node.
- **Editing Nodes**:
  - Verify double-clicking a node content transitions the node into editing mode (renders an `<input>` element).
  - Verify pressing `Enter` or blurring the input saves the edited text.
  - Verify pressing `Escape` cancels editing and reverts to the previous text.
- **Deleting Nodes**:
  - Verify that clicking the delete action button on a selected node removes it.
  - Verify that pressing `Delete` or `Backspace` on a selected node removes it.
  - Verify that the central root node cannot be deleted.
- **Collapsing & Customizing Nodes**:
  - Verify clicking the collapse/expand toggle hides/shows child elements.
  - Verify clicking a color swatch on the node successfully updates the node's background color class.

#### Group C: Hierarchy & History (`tests/reparenting.spec.js`)
*Targeting: `src/state.js` (Reparenting, Undo/Redo), `src/interaction.js` (Drag-and-Drop)*
- **Drag-and-Drop Reparenting**:
  - Verify dragging a node and dropping it onto another node reparents it under the target node.
  - Verify that a node cannot be reparented under itself or one of its own children.
- **History (Undo/Redo)**:
  - Verify that performing an edit (e.g., adding a node) and pressing `Ctrl+Z` reverts the action.
  - Verify that pressing `Ctrl+Y` or `Ctrl+Shift+Z` re-applies the reverted action.

#### Group D: File Operations & Persistence (`tests/import-export.spec.js`)
*Targeting: `src/importer.js`, `src/exporter.js`, `src/state.js` (localStorage)*
- **Markdown Export**:
  - Verify clicking `#export-btn` triggers a file download containing the valid Mermaid flowchart syntax (`graph LR`).
- **Markdown Import (Drag & Drop)**:
  - Mock a file drop event containing bullet-list Markdown or Mermaid code, and verify that the canvas renders the new node tree.
- **Local Storage Persistence**:
  - Add a node, reload the page, and verify that the added node is loaded from `localStorage` under `markmap-state`.

---

## 3. Recommended Page Object Model (POM) Design

To write cleaner and more resilient E2E tests, the suite should adopt a Page Object Model. Below is the proposed skeleton for `tests/pages/mindmap-page.js`.

```javascript
import { expect } from '@playwright/test';

export class MindmapPage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
    
    // Selectors
    this.container = page.locator('#canvas-container');
    this.canvas = page.locator('#canvas');
    this.addNodeBtn = page.locator('#add-node-btn');
    this.layoutBtn = page.locator('#layout-btn');
    this.themeBtn = page.locator('#theme-btn');
    this.exportBtn = page.locator('#export-btn');
    
    // Dynamic Selectors
    this.nodeLocator = (id) => page.locator(`.node[data-id="${id}"]`);
    this.nodeContentLocator = (id) => this.nodeLocator(id).locator('.node-content');
    this.nodeInputLocator = (id) => this.nodeLocator(id).locator('input.node-input');
  }

  async goto() {
    await this.page.goto('/');
    // Clear localStorage to ensure a clean state before each test
    await this.page.evaluate(() => localStorage.clear());
    // Reload to apply the empty state
    await this.page.reload();
  }

  async getRootNodeId() {
    // Retrieve the ID of the root node from the DOM
    const rootNode = this.page.locator('.node').first();
    return await rootNode.getAttribute('data-id');
  }

  async addNode(parentId) {
    await this.selectNode(parentId);
    await this.addNodeBtn.click();
    // Playwright auto-waits for the new node to appear in the editing state
    const input = this.page.locator('input.node-input');
    await expect(input).toBeVisible();
  }

  async selectNode(id) {
    const node = this.nodeLocator(id);
    await node.click();
    await expect(node).toHaveClass(/is-selected/);
  }

  async editNodeText(id, newText) {
    const content = this.nodeContentLocator(id);
    await content.dblclick();
    
    const input = this.nodeInputLocator(id);
    await expect(input).toBeVisible();
    await input.fill(newText);
    await input.press('Enter');
    
    await expect(content).toHaveText(newText);
  }

  async dragAndDropNode(nodeId, targetParentId) {
    const sourceNode = this.nodeLocator(nodeId);
    const targetNode = this.nodeLocator(targetParentId);
    
    // Perform mouse drag and drop
    await sourceNode.hover();
    await this.page.mouse.down();
    await targetNode.hover();
    await this.page.mouse.up();
  }
}
```

---

## 4. Playwright Configuration Outline (`playwright.config.js`)

Below is the detailed design and implementation outline for `playwright.config.js`.

```javascript
// @ts-check
import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables.
 * https://github.com/motdotla/dotenv
 */
// require('dotenv').config();

export default defineConfig({
  // Directory where all test files are located
  testDir: './tests',

  // Maximum time one test can run for (30 seconds)
  timeout: 30 * 1000,

  // Assertion timeout config (5 seconds)
  expect: {
    timeout: 5000,
  },

  // Run tests in files in parallel
  fullyParallel: true,

  // Fail the build on CI if you accidentally left test.only in the source code.
  forbidOnly: !!process.env.CI,

  // Retry on CI only (helps combat flakiness in cloud virtual machines)
  retries: process.env.CI ? 2 : 0,

  // Opt out of parallel tests on CI to maintain stability.
  // Locally, use default parallelization (half of the available CPU cores).
  workers: process.env.CI ? 1 : undefined,

  // Reporter to use. Open reporter locally only when tests fail.
  reporter: process.env.CI
    ? [['github'], ['list']]
    : [['html', { open: 'never' }], ['list']],

  // Shared settings for all the projects below.
  use: {
    // Base URL to use in actions like `await page.goto('/')`.
    // Configured to match our local Vite development server.
    baseURL: 'http://localhost:5173',

    // Collect trace when retrying a failed test.
    trace: 'on-first-retry',

    // Take screenshot on failure to aid debugging
    screenshot: 'only-on-failure',

    // Record video on failure
    video: 'retain-on-failure',

    // Viewport size used for E2E tests
    viewport: { width: 1280, height: 720 },
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
  ],

  /* Run your local dev server before starting the tests */
  webServer: {
    // Run vite server targeting port 5173
    // Explicitly pass --no-open to prevent spawning physical browser tabs on local Windows environment
    command: 'npx vite --port 5173 --no-open',
    
    // The url that playwright expects to be active before starting tests
    url: 'http://localhost:5173',

    // Reuse the server already running locally to save startup time.
    // Always start a fresh server on CI.
    reuseExistingServer: !process.env.CI,

    // Fail if server startup takes longer than 2 minutes (helps diagnostic on slower machines)
    timeout: 120 * 1000,

    // Suppress verbose output of standard build tools, but keep stderr for errors
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
```

---

## 5. Verification Method

Once implemented, the setup can be verified using the following steps on Windows:

1. **Verify Packages**: Ensure `@playwright/test` is present in `package.json` under `devDependencies`.
2. **Launch Dev Server**: Run `npm run dev` to verify the local server runs normally on port `5173`.
3. **Execute E2E Tests**: Run `npx playwright test`. Playwright should launch the webServer in the background (suppressing browser popup because of `--no-open`), execute the tests across Chromium, Firefox, and WebKit headlessly, and generate a test report.
4. **Interactive Mode**: Run `npx playwright test --ui` to check if tests can be ran interactively via Playwright's UI Mode.
