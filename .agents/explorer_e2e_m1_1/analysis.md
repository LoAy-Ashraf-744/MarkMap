# Playwright E2E Testing Infrastructure Setup Analysis

## Executive Summary
This report analyzes the current web server setup and project structure of the Markmap project, and proposes a complete, production-ready Playwright E2E testing infrastructure. Since Markmap is a highly interactive, client-side mind map editor, E2E testing is crucial to ensure that canvas events, node creations/deletions, keyboard shortcuts, and serialization export functions work correctly across different browsers.

---

## 1. Current Web Server & Dev Dependencies Assessment

### Observations
1. **Web Server Setup**: The project uses **Vite** as its build tool and development server, configured via `vite.config.js`:
   ```javascript
   import { defineConfig } from 'vite';

   export default defineConfig({
     root: '.',
     build: {
       outDir: 'dist',
       emptyOutDir: true,
     },
     server: {
       open: true,
     }
   });
   ```
   *Critical detail*: The `server.open: true` option forces Vite to open a browser window in the user's default browser whenever `npm run dev` starts. For headless E2E testing, this behavior is counter-productive.
2. **Current Dev Dependencies**: The `package.json` contains only a single dev dependency:
   ```json
   "devDependencies": {
     "vite": "^8.1.0"
   }
   ```
3. **Project Modules**: The source code is organized as a client-side JavaScript module application in the `src/` directory, loaded via `index.html` as a module script (`/src/main.js`).

---

## 2. Playwright Configuration Design (`playwright.config.js`)

To configure Playwright, we will create a `playwright.config.js` in the project root. The configuration addresses the `server.open: true` issue by launching the dev server with the `--open false` CLI flag.

```javascript
import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E Testing Configuration
 */
export default defineConfig({
  // Directory where E2E test files are located
  testDir: './tests/e2e',
  
  // Run tests in files in parallel
  fullyParallel: true,
  
  // Fail the build on CI if you accidentally left test.only in the source code
  forbidOnly: !!process.env.CI,
  
  // Retry on CI only
  retries: process.env.CI ? 2 : 0,
  
  // Opt out of parallel tests on CI.
  workers: process.env.CI ? 1 : undefined,
  
  // Reporter to use
  reporter: 'html',
  
  // Shared settings for all the projects below.
  use: {
    // Base URL to use in actions like `await page.goto('/')`
    baseURL: 'http://localhost:5173',
    
    // Collect trace when retrying a failed test
    trace: 'on-first-retry',
    
    // Default viewport size matching a standard desktop resolution
    viewport: { width: 1280, height: 720 },
    
    // Capture screenshot on failure
    screenshot: 'only-on-failure',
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

  /* Run the local dev server before starting the tests */
  webServer: {
    // Overriding vite.config.js's "open: true" setting using "--open false"
    command: 'npx vite --port 5173 --open false',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
```

---

## 3. Script Modifications (`package.json`)

To enable developers and CI workflows to run E2E tests, the `scripts` and `devDependencies` sections in `package.json` should be extended.

### Proposed Scripts
```json
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "test:e2e:debug": "playwright test --debug",
    "test:e2e:codegen": "playwright codegen"
  }
```

### Proposed DevDependencies Addition
```json
  "devDependencies": {
    "@playwright/test": "^1.49.0",
    "vite": "^8.1.0"
  }
```

---

## 4. Test Directory & Spec Structure

Since Markmap features interactive mind map manipulation (node editing, keyboard traversal, import/export, and styling), a structured test layout inside a dedicated `tests/e2e/` folder is recommended.

```text
tests/
└── e2e/
    ├── canvas.spec.js       # Verifies interactive canvas: drag-panning, double-clicking, shortcuts
    ├── toolbar.spec.js      # Verifies UI header controls: dark mode toggle, layout triggers, adding nodes
    ├── import-export.spec.js # Verifies Markdown rendering import and .md exporting flow
    └── helpers.js           # Shared utilities for simulating keystrokes or retrieving node bounds
```

### Purpose and Scope of Each File

1. **`tests/e2e/canvas.spec.js`**:
   - Tests that double-clicking a node opens the text editing mode.
   - Tests keyboard shortcuts:
     - Selecting a node and pressing `Tab` creates a child node.
     - Selecting a node and pressing `Enter` creates a sibling node.
     - Selecting a node and pressing `Delete` removes the node.
   - Tests drag-and-drop actions to verify nodes can be moved around.

2. **`tests/e2e/toolbar.spec.js`**:
   - Tests the dark mode toggle button (`#theme-btn`) and verifies that the `dark-mode` class is correctly applied to the document body or SVG layout, altering fill colors.
   - Tests clicking the "Node" button (`#add-node-btn`) to ensure a new node is created.
   - Tests clicking the "Layout" button (`#layout-btn`) to verify auto-layout alignment is recalculated.

3. **`tests/e2e/import-export.spec.js`**:
   - Tests clicking the "Export .md" button (`#export-btn`) to ensure the mind map successfully triggers a download of a Markdown file containing the correct hierarchical structure.
   - Tests initial state rendering to confirm standard Markdown importer syntax works as expected.

4. **`tests/e2e/helpers.js`**:
   - Contains utilities to interact with SVGs, retrieve bounding box properties, or simulate raw mouse drags and key down sequences on targeted coordinates.

---

## 5. Required NPM Packages & Installation Guide

To set up this E2E infrastructure, the developer needs to install `@playwright/test` and then download the required browser binaries.

### Step 1: Install `@playwright/test`
Run the following command to add Playwright as a development dependency:
```bash
npm install --save-dev @playwright/test
```

### Step 2: Install Browser Binaries
Run the Playwright command to install chromium, firefox, and webkit binaries inside Playwright's local cache:
```bash
npx playwright install
```

---

## 6. Recommended Gitignore Updates

To prevent test reports, temporary output, and trace recordings from being checked into git, add the following lines to the project's `.gitignore` file:

```text
# Playwright test artifacts
/playwright-report/
/test-results/
/playwright/.cache/
```
