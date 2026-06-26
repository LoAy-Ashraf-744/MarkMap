# Playwright E2E Testing Design Report

This report outlines the proposed design and configuration for a comprehensive End-to-End (E2E) testing suite using Playwright in the Vite-based Markmap project.

---

## Executive Summary

The Markmap project is a client-side visual mind map editor built on vanilla JavaScript and Vite. It utilizes complex user interactions (custom mouse pointer events, drag-and-drop reparenting, zooming/panning, keyboard shortcuts, history stacks, and drag-and-drop file import). To verify these features reliably, we design a Playwright E2E testing suite that:
1. **Auto-starts the Vite server** (in development or production preview mode) without triggering local browser popups.
2. **Runs in parallel and isolates state** by clearing and resetting `localStorage` before every test case.
3. **Uses the Page Object Model (POM)** pattern to encapsulate all complex selector logic and visual canvas manipulation gestures into a reusable interface.
4. **Organizes test coverage** into 10 modular test files, one for each of the core frontend features.

---

## 1. Playwright Configuration (`playwright.config.js`)

To set up Playwright, create a `playwright.config.js` (or `.ts`) file in the root directory. To run E2E tests efficiently, we must auto-start the Vite local server. 

### Overriding Vite's Auto-Open Behavior
In `vite.config.js`, the server is configured to automatically open the browser on start (`server: { open: true }`). During automated testing (especially in headless CI runs), we must disable this behavior to prevent empty browser windows from opening.
We achieve this by passing the `--no-open` flag to the server start command.

### Dynamic Environment Switching (Dev vs. Production Preview)
It is a best practice to test both the hot-reloading development server (for rapid local debugging) and the production-compiled preview bundle (representing what users actually execute). We can configure `playwright.config.js` to switch dynamically using an environment variable (`E2E_ENV`).

### Configuration Code
Create `playwright.config.js` in the root:

```javascript
import { defineConfig, devices } from '@playwright/test';

// Determine environment
const isProd = process.env.E2E_ENV === 'production';
const port = isProd ? 4173 : 5173;
const serverCommand = isProd
  ? 'npm run preview -- --no-open'
  : 'npm run dev -- --no-open';

export default defineConfig({
  testDir: './tests/e2e',
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you left test.only in the source code */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI to manage resource limits */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. HTML for local/CI analysis */
  reporter: [
    ['html', { open: 'never' }],
    ['list']
  ],
  /* Shared settings for all the projects below */
  use: {
    /* Base URL to use in actions like `await page.goto('/')` */
    baseURL: `http://localhost:${port}`,
    /* Collect trace when retrying the failed test */
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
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

  /* Run the local server before starting the tests */
  webServer: {
    command: serverCommand,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000, // Generous timeout for cold builds/Vite starts
  },
});
```

---

## 2. Package Commands (`package.json`)

To enable developers and CI workflows to run the tests easily, we define E2E-related scripts. 

Because environment variable declaration syntax differs between Windows (`set E2E_ENV=...`) and Unix/macOS (`E2E_ENV=...`), we use `cross-env` to ensure cross-platform compatibility. This is crucial for the developer's Windows environment.

Add the following scripts to the `scripts` section of `package.json`:

```json
"scripts": {
  "dev": "vite",
  "build": "vite build",
  "preview": "vite preview",
  "test:e2e": "playwright test",
  "test:e2e:prod": "cross-env E2E_ENV=production npm run build && cross-env E2E_ENV=production playwright test",
  "test:e2e:ui": "playwright test --ui",
  "test:e2e:debug": "playwright test --debug",
  "test:e2e:report": "playwright show-report"
}
```

### Explanation of Commands:
- `npm run test:e2e`: Runs E2E tests against the development server (`http://localhost:5173`). Fast for local code iteration.
- `npm run test:e2e:prod`: Compiles the project using `npm run build` and runs E2E tests against the production preview server (`http://localhost:4173`). Recommended for CI pipelines.
- `npm run test:e2e:ui`: Opens Playwright's interactive UI mode (allows stepping through tests, viewing DOM states, and live debugging).
- `npm run test:e2e:debug`: Runs tests headfully and launches the Playwright Inspector for step-by-step debugging.
- `npm run test:e2e:report`: Displays the HTML report generated by the last test execution.

---

## 3. Modular Test Organization (10 Features)

We divide E2E tests into 10 modular files corresponding to the 10 core features of the frontend application. Organizing tests into separate files enables Playwright to run them in parallel across multiple worker processes.

### State Isolation Strategy
Because the editor stores state in `localStorage` (`markmap-state` and `markmap-theme`), state can leak between tests, leading to flaky assertions. We enforce isolation by clearing `localStorage` and reloading the page before each test runs:

```javascript
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});
```

### Page Object Model (POM) Design
We create a `MindMapPage` helper class in `tests/e2e/pom/MindMapPage.js`. This centralizes CSS selectors and low-level gestures (e.g. mouse dragging, keyboard event triggers, file drop events) to keep individual test specs clean and readable.

#### POM Code (`tests/e2e/pom/MindMapPage.js`)

```javascript
/**
 * Page Object Model for the Markmap Mind Map Editor
 */
export class MindMapPage {
  constructor(page) {
    this.page = page;
    this.container = page.locator('#canvas-container');
    this.canvas = page.locator('#canvas');
    this.nodesLayer = page.locator('#nodes-layer');
    this.edgesLayer = page.locator('#edges-layer');
    this.exportBtn = page.locator('#export-btn');
    this.layoutBtn = page.locator('#layout-btn');
    this.addNodeBtn = page.locator('#add-node-btn');
    this.themeBtn = page.locator('#theme-btn');
  }

  /**
   * Navigates to the editor and clears localStorage to ensure test isolation
   */
  async goto() {
    await this.page.goto('/');
    await this.page.evaluate(() => localStorage.clear());
    await this.page.reload();
  }

  /**
   * Locates a node in the DOM by its visible text
   */
  getNode(text) {
    return this.nodesLayer.locator('.node').filter({ hasText: text });
  }

  /**
   * Double-clicks a node, edits its text, and presses Enter to commit
   */
  async editNodeText(nodeText, newText) {
    const node = this.getNode(nodeText);
    await node.dblclick();
    
    const input = node.locator('input.node-input');
    await input.waitFor({ state: 'visible' });
    
    // Clear and fill new text
    await input.fill(newText);
    await input.press('Enter');
  }

  /**
   * Selects a node by clicking it
   */
  async selectNode(text) {
    const node = this.getNode(text);
    await node.click();
  }

  /**
   * Adds a child node via the Node button in the toolbar
   */
  async addChildFromToolbar(parentNodeText, childText) {
    await this.selectNode(parentNodeText);
    await this.addNodeBtn.click();
    
    // An input is opened for the new node. Enter the text and submit.
    const input = this.nodesLayer.locator('input.node-input');
    await input.waitFor({ state: 'visible' });
    await input.fill(childText);
    await input.press('Enter');
  }

  /**
   * Adds a child node using the node's hover action buttons
   */
  async addChildFromNode(parentNodeText, childText) {
    const parentNode = this.getNode(parentNodeText);
    // Hover to reveal actions
    await parentNode.hover();
    
    const addChildBtn = parentNode.locator('.node-action.add-child');
    await addChildBtn.click();
    
    const input = this.nodesLayer.locator('input.node-input');
    await input.waitFor({ state: 'visible' });
    await input.fill(childText);
    await input.press('Enter');
  }

  /**
   * Adds a sibling node using the node's hover action buttons
   */
  async addSiblingFromNode(siblingNodeText, siblingText) {
    const node = this.getNode(siblingNodeText);
    await node.hover();
    
    const addSiblingBtn = node.locator('.node-action.add-sibling');
    await addSiblingBtn.click();
    
    const input = this.nodesLayer.locator('input.node-input');
    await input.waitFor({ state: 'visible' });
    await input.fill(siblingText);
    await input.press('Enter');
  }

  /**
   * Deletes a node via the hover delete action button
   */
  async deleteNodeFromNode(nodeText) {
    const node = this.getNode(nodeText);
    await node.hover();
    await node.locator('.node-action.delete-node').click();
  }

  /**
   * Sets node color using the hover color picker swatches
   */
  async setNodeColor(nodeText, colorHex) {
    const node = this.getNode(nodeText);
    await node.hover();
    
    // Find the swatch with matching data-color attribute
    const swatch = node.locator(`.color-swatch[data-color="${colorHex}"]`);
    await swatch.click();
  }

  /**
   * Toggles the collapse/expand state of a node
   */
  async toggleCollapse(nodeText) {
    const node = this.getNode(nodeText);
    const toggle = node.locator('.collapse-toggle');
    await toggle.click();
  }

  /**
   * Drags a node onto another node to reparent it.
   * Moving in multiple steps ensures the pointermove event registers the drop target.
   */
  async dragAndDropNode(sourceText, targetText) {
    const sourceNode = this.getNode(sourceText);
    const targetNode = this.getNode(targetText);
    
    const sourceBox = await sourceNode.boundingBox();
    const targetBox = await targetNode.boundingBox();
    
    if (!sourceBox || !targetBox) {
      throw new Error('Could not retrieve bounding boxes for drag-and-drop');
    }
    
    const startX = sourceBox.x + sourceBox.width / 2;
    const startY = sourceBox.y + sourceBox.height / 2;
    const endX = targetBox.x + targetBox.width / 2;
    const endY = targetBox.y + targetBox.height / 2;
    
    // Perform manual pointer dragging gesture
    await this.page.mouse.move(startX, startY);
    await this.page.mouse.down();
    await this.page.mouse.move(endX, endY, { steps: 10 });
    await this.page.mouse.up();
  }

  /**
   * Pans the canvas using Ctrl + Drag
   */
  async panCanvas(dx, dy) {
    const containerBox = await this.container.boundingBox();
    const startX = containerBox.x + containerBox.width / 2;
    const startY = containerBox.y + containerBox.height / 2;
    
    await this.page.mouse.move(startX, startY);
    await this.page.keyboard.down('Control');
    await this.page.mouse.down();
    await this.page.mouse.move(startX + dx, startY + dy, { steps: 5 });
    await this.page.mouse.up();
    await this.page.keyboard.up('Control');
  }

  /**
   * Zooms the canvas relative to the center
   */
  async zoomCanvas(deltaY) {
    const containerBox = await this.container.boundingBox();
    const x = containerBox.x + containerBox.width / 2;
    const y = containerBox.y + containerBox.height / 2;
    
    await this.page.mouse.move(x, y);
    await this.page.mouse.wheel(0, deltaY);
  }

  /**
   * Simulates a drag-and-drop file import by dispatching a synthetic drop event
   */
  async dropMarkdownFile(fileContent, fileName) {
    await this.page.evaluate(({ content, name }) => {
      const container = document.getElementById('canvas-container');
      const file = new File([content], name, { type: 'text/markdown' });
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      
      const dropEvent = new DragEvent('drop', {
        bubbles: true,
        cancelable: true,
        dataTransfer
      });
      
      container.dispatchEvent(dropEvent);
    }, { content: fileContent, name: fileName });
  }

  /**
   * Exports the mind map and intercepts the file download
   */
  async exportMarkdown() {
    const downloadPromise = this.page.waitForEvent('download');
    await this.exportBtn.click();
    const download = await downloadPromise;
    const suggestedName = download.suggestedFilename();
    const tempPath = await download.path();
    return { name: suggestedName, path: tempPath };
  }
}
```

---

## 4. Test Case Suites for the 10 Frontend Features

We map the tests into 10 separate spec files under `tests/e2e/`.

### 1. Initialization and Persistence (`tests/e2e/persistence.spec.js`)
* **Objective**: Verify the application initializes with a default state, and saves state to `localStorage` which persists after a reload.
* **Test Design**:
  ```javascript
  import { test, expect } from '@playwright/test';
  import { MindMapPage } from './pom/MindMapPage';

  test.describe('Mind Map Initialization and Persistence', () => {
    test('renders default Central Topic initially', async ({ page }) => {
      const mmp = new MindMapPage(page);
      await mmp.goto();
      await expect(mmp.getNode('Central Topic')).toBeVisible();
    });

    test('persists node additions and edits on page reload', async ({ page }) => {
      const mmp = new MindMapPage(page);
      await mmp.goto();
      
      await mmp.addChildFromToolbar('Central Topic', 'Persistent Child');
      await page.reload();
      
      await expect(mmp.getNode('Central Topic')).toBeVisible();
      await expect(mmp.getNode('Persistent Child')).toBeVisible();
    });
  });
  ```

### 2. Node Creation (`tests/e2e/node-creation.spec.js`)
* **Objective**: Verify adding child and sibling nodes via keyboard shortcuts (`Tab`/`Enter`), toolbar buttons, and hover action buttons.
* **Test Design**:
  ```javascript
  import { test, expect } from '@playwright/test';
  import { MindMapPage } from './pom/MindMapPage';

  test.describe('Node Creation', () => {
    test.beforeEach(async ({ page }) => {
      const mmp = new MindMapPage(page);
      await mmp.goto();
    });

    test('adds child node from hover actions', async ({ page }) => {
      const mmp = new MindMapPage(page);
      await mmp.addChildFromNode('Central Topic', 'Child A');
      await expect(mmp.getNode('Child A')).toBeVisible();
    });

    test('adds sibling node from hover actions', async ({ page }) => {
      const mmp = new MindMapPage(page);
      await mmp.addChildFromNode('Central Topic', 'Child A');
      await mmp.addSiblingFromNode('Child A', 'Sibling B');
      await expect(mmp.getNode('Sibling B')).toBeVisible();
    });

    test('adds node using keyboard shortcuts', async ({ page }) => {
      const mmp = new MindMapPage(page);
      await mmp.selectNode('Central Topic');
      
      // Pressing Tab adds child
      await page.keyboard.press('Tab');
      const input = mmp.nodesLayer.locator('input.node-input');
      await input.fill('Keyboard Child');
      await input.press('Enter');
      
      await expect(mmp.getNode('Keyboard Child')).toBeVisible();
    });
  });
  ```

### 3. Node Text Editing (`tests/e2e/node-editing.spec.js`)
* **Objective**: Verify double-click and `F2` edit states, input focus, saving on `Enter`/`blur`, and canceling on `Escape`.
* **Test Design**:
  * Double-click a node → Input becomes visible containing current text.
  * Fill new text → Click outside (blur) or press Enter → Verify label updates.
  * Double-click → Press Escape → Verify label reverts to previous value.
  * Empty the input and save → Verify node defaults to "Empty Topic".

### 4. Node Reparenting (`tests/e2e/node-reparenting.spec.js`)
* **Objective**: Verify dragging a node onto another node updates its parent, and cycle prevention is respected.
* **Test Design**:
  * Set up: `Central Topic` -> `Child A` and `Child B`.
  * Drag `Child B` onto `Child A` via `dragAndDropNode`.
  * Verify visual hierarchy updates (SVG edge source/target nodes update).
  * Try dragging `Central Topic` onto `Child A` -> Verify it does not update parent (as cycle reparenting is ignored by state engine).

### 5. Node Deletion (`tests/e2e/node-deletion.spec.js`)
* **Objective**: Verify deleting nodes removes the node and its children, while preventing root deletion.
* **Test Design**:
  * Create `Child A` -> `Sub-Child B`.
  * Click "Del ×" on `Child A`.
  * Verify both `Child A` and `Sub-Child B` are removed from the DOM.
  * Attempt to press Delete on `Central Topic` -> Verify node is not removed.

### 6. Canvas Panning and Zooming (`tests/e2e/canvas-interactions.spec.js`)
* **Objective**: Verify panning with Ctrl+Drag and zoom wheel gestures modify the canvas transform style.
* **Test Design**:
  * Capture initial `transform` CSS property on `#canvas`.
  * Execute `panCanvas(200, 100)`.
  * Read `transform` style -> Assert that the `translate(...)` coordinates changed by 200px and 100px.
  * Execute `zoomCanvas(-500)` (zoom in) and `zoomCanvas(500)` (zoom out).
  * Read `transform` style -> Assert that the `scale(...)` value changed.

### 7. Node Collapse and Expand (`tests/e2e/node-collapse.spec.js`)
* **Objective**: Verify clicking the collapse toggle hides child nodes and updates indicators.
* **Test Design**:
  * Create `Child A` under `Central Topic`.
  * Collapse toggle `▼` should be visible on `Central Topic`.
  * Click the collapse toggle.
  * Assert that the toggle text changes to `▶`.
  * Assert that `Child A` is no longer visible in the DOM (removed or display set to none).
  * Click toggle again → Verify child returns.

### 8. Node Styling (`tests/e2e/node-styling.spec.js`)
* **Objective**: Verify selecting colors in the swatch container updates the CSS primary accent variable.
* **Test Design**:
  * Hover over `Central Topic`.
  * Click the red color swatch (`#ef4444`).
  * Verify that the node has the inline style property `--accent-primary: #ef4444`.
  * Click the default/empty swatch.
  * Verify that the `--accent-primary` property is removed.

### 9. Undo/Redo History (`tests/e2e/history.spec.js`)
* **Objective**: Verify state undoes and redoes successfully using shortcuts (`Ctrl+Z`, `Ctrl+Y`).
* **Test Design**:
  * Create `Node X`.
  * Press `Control+z`.
  * Verify `Node X` disappears.
  * Press `Control+y`.
  * Verify `Node X` reappears.

### 10. Import and Export (`tests/e2e/import-export.spec.js`)
* **Objective**: Verify exporting mind maps downloads valid markdown, and dropping markdown files parses list/mermaid structures.
* **Test Design**:
  * **Export**: Trigger `exportMarkdown()` -> verify file downloaded with name `markmap.md` and contains expected ```mermaid / graph LR syntax.
  * **Import (Nested List)**: Call `dropMarkdownFile('- Root\n  - Sub A\n  - Sub B', 'test.md')` -> verify nodes `Root`, `Sub A`, `Sub B` render on screen.
  * **Import (Mermaid)**: Drop a mermaid flowchart markdown → verify structure is parsed and correct nodes render.

---

## 5. Verification Plan

To verify this setup after installation:
1. Initialize the Playwright environment by running:
   ```bash
   npm install -D @playwright/test cross-env
   npx playwright install chromium --with-deps
   ```
2. Place `playwright.config.js` in the root.
3. Write the POM helper and spec files to `./tests/e2e/`.
4. Run `npm run test:e2e` to verify the development-mode automated webserver.
5. Run `npm run test:e2e:prod` to verify the production-mode building and preview test runner.
6. Verify output reports in `playwright-report/` or by launching `npm run test:e2e:report`.
