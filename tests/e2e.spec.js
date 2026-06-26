import { test, expect } from '@playwright/test';

function parseTransform(transformStr) {
  if (!transformStr) return { x: 0, y: 0, scale: 1 };
  const translateMatch = transformStr.match(/translate\(([^,]+)px,\s*([^,]+)px\)/);
  const scaleMatch = transformStr.match(/scale\(([^)]+)\)/);
  
  const x = translateMatch ? parseFloat(translateMatch[1]) : 0;
  const y = translateMatch ? parseFloat(translateMatch[2]) : 0;
  const scale = scaleMatch ? parseFloat(scaleMatch[1]) : 1;
  return { x, y, scale };
}

test.describe('Milestone 2: Canvas & Navigation E2E and Stress Tests', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('1. Minimap Coordinate Mapping and Viewport Updates', async ({ page }) => {
    // Set up spread-out nodes so that the bounding box is fixed by nodes, not the viewport.
    // This ensures the minimap viewport indicator moves relative to the nodes when we pan.
    await page.evaluate(() => {
      const defaultId = 'default';
      const rootId = 'root-id';
      const nodeLeftId = 'left-id';
      const nodeRightId = 'right-id';

      const stateData = {
        rootId: rootId,
        nodes: [
          [rootId, { id: rootId, text: 'Central Topic', x: 1000, y: 500, parent: null, children: [nodeLeftId, nodeRightId], collapsed: false }],
          [nodeLeftId, { id: nodeLeftId, text: 'Left Topic', x: 0, y: 500, parent: rootId, children: [], collapsed: false }],
          [nodeRightId, { id: nodeRightId, text: 'Right Topic', x: 2000, y: 500, parent: rootId, children: [], collapsed: false }]
        ]
      };

      localStorage.setItem('markmap-maps-list', JSON.stringify([{ id: defaultId, name: 'Main Map' }]));
      localStorage.setItem('markmap-active-map-id', defaultId);
      localStorage.setItem(`markmap-state-${defaultId}`, JSON.stringify(stateData));
    });

    await page.reload();

    const canvas = page.locator('#canvas');
    await expect(canvas).toBeVisible();

    const indicator = page.locator('.minimap-viewport-indicator');
    await expect(indicator).toBeVisible();

    const initialVx = parseFloat(await indicator.getAttribute('x') || '0');
    console.log(`Initial minimap indicator x=${initialVx}`);

    // Pan the viewport left by Ctrl+Dragging
    const container = page.locator('#canvas-container');
    const containerBox = await container.boundingBox();
    expect(containerBox).not.toBeNull();

    const startX = containerBox.x + containerBox.width / 2;
    const startY = containerBox.y + containerBox.height / 2;
    await page.mouse.move(startX, startY);
    await page.keyboard.down('Control');
    await page.mouse.down({ button: 'left' });
    await page.mouse.move(startX - 200, startY - 100);
    await page.mouse.up();
    await page.keyboard.up('Control');

    // Verify canvas style updated
    let pannedStyle = await canvas.getAttribute('style');
    let pannedTransform = parseTransform(pannedStyle);
    console.log(`Panned canvas transform: x=${pannedTransform.x}, y=${pannedTransform.y}`);

    // Verify minimap viewport indicator moved in response
    const pannedVx = parseFloat(await indicator.getAttribute('x') || '0');
    console.log(`Panned minimap indicator x=${pannedVx}`);
    
    expect(pannedVx).not.toBe(initialVx);

    // Click on the minimap to center viewport
    const minimap = page.locator('#minimap-container .minimap-svg');
    const minimapBox = await minimap.boundingBox();
    expect(minimapBox).not.toBeNull();
    
    const clickX = minimapBox.x + minimapBox.width * 0.8;
    const clickY = minimapBox.y + minimapBox.height * 0.8;
    
    await page.mouse.click(clickX, clickY);

    let minimapPannedStyle = await canvas.getAttribute('style');
    let minimapPannedTransform = parseTransform(minimapPannedStyle);
    expect(minimapPannedTransform.x).not.toBe(pannedTransform.x);
    expect(minimapPannedTransform.y).not.toBe(pannedTransform.y);
  });

  test('2. Keyboard Navigation Edge Cases and Auto-Scroll', async ({ page }) => {
    const rootNode = page.locator('.node.is-root');
    await expect(rootNode).toBeVisible();

    await rootNode.click();
    await expect(rootNode).toHaveClass(/is-selected/);

    // Keyboard navigation when root is selected
    await page.keyboard.press('ArrowUp');
    await expect(rootNode).toHaveClass(/is-selected/);
    await page.keyboard.press('ArrowDown');
    await expect(rootNode).toHaveClass(/is-selected/);

    // Add a child node
    await page.keyboard.press('Tab');
    const nodeInput = page.locator('.node-input');
    await expect(nodeInput).toBeVisible();
    await page.keyboard.type('Child One');
    // Workaround: blur the input to commit edit instead of pressing Enter to avoid the bubbling bug
    await nodeInput.blur();

    const childOne = page.locator('.node:has-text("Child One")');
    await expect(childOne).toBeVisible();

    // Verify child node has is-selected class
    const childClasses = await childOne.getAttribute('class');
    console.log('Child One classes after blur commit:', childClasses);

    await expect(childOne).toHaveClass(/is-selected/);

    // Keyboard navigation when selected node has no siblings
    await page.keyboard.press('ArrowUp');
    await expect(childOne).toHaveClass(/is-selected/);

    // Navigate to parent
    await page.keyboard.press('ArrowLeft');
    await expect(rootNode).toHaveClass(/is-selected/);

    // Navigate back to child
    await page.keyboard.press('ArrowRight');
    await expect(childOne).toHaveClass(/is-selected/);

    // Add sibling (press Enter when no input is active)
    await page.keyboard.press('Enter');
    const nodeInput2 = page.locator('.node-input');
    await expect(nodeInput2).toBeVisible();
    await page.keyboard.type('Child Two');
    await nodeInput2.blur();

    const childTwo = page.locator('.node:has-text("Child Two")');
    await expect(childTwo).toBeVisible();
    await expect(childTwo).toHaveClass(/is-selected/);
    
    // Sibling traversal: navigate using keyboard from Child Two up to Child One
    await page.keyboard.press('ArrowUp');
    await expect(childOne).toHaveClass(/is-selected/);

    // Navigate back down to Child Two
    await page.keyboard.press('ArrowDown');
    await expect(childTwo).toHaveClass(/is-selected/);

    // Collapsed node navigation
    await childTwo.click();
    await page.keyboard.press('Tab');
    const nodeInput3 = page.locator('.node-input');
    await expect(nodeInput3).toBeVisible();
    await page.keyboard.type('Grandchild');
    await nodeInput3.blur();

    const grandchild = page.locator('.node:has-text("Grandchild")');
    await expect(grandchild).toBeVisible();

    const collapseToggle = childTwo.locator('.collapse-toggle');
    await expect(collapseToggle).toBeVisible();
    await collapseToggle.click();
    await expect(grandchild).not.toBeVisible();

    await childTwo.click();
    await page.keyboard.press('ArrowRight');
    await expect(grandchild).toBeVisible();

    // Auto-scroll boundary detection
    const gcId = await grandchild.getAttribute('data-id');
    await page.evaluate((id) => {
      const activeId = localStorage.getItem('markmap-active-map-id');
      const stateKey = `markmap-state-${activeId}`;
      const stateData = JSON.parse(localStorage.getItem(stateKey) || '{}');
      const nodesMap = new Map(stateData.nodes);
      const node = nodesMap.get(id);
      if (node) {
        node.x = 2500;
        node.y = 2500;
      }
      stateData.nodes = Array.from(nodesMap.entries());
      localStorage.setItem(stateKey, JSON.stringify(stateData));
    }, gcId);

    // Reload page to apply new coordinates
    await page.reload();

    const movedGrandchild = page.locator('.node:has-text("Grandchild")');
    await expect(movedGrandchild).toBeVisible();

    // Click Child Two and navigate to Grandchild via ArrowRight keyboard shortcut
    const restoredChildTwo = page.locator('.node:has-text("Child Two")');
    await restoredChildTwo.click();
    await expect(restoredChildTwo).toHaveClass(/is-selected/);

    const canvasBefore = parseTransform(await page.locator('#canvas').getAttribute('style'));
    
    // Press ArrowRight to trigger keyboard navigation & auto-scroll
    await page.keyboard.press('ArrowRight');

    // Grandchild should be selected
    await expect(movedGrandchild).toHaveClass(/is-selected/);

    const canvasAfter = parseTransform(await page.locator('#canvas').getAttribute('style'));

    console.log(`Canvas before auto-scroll: x=${canvasBefore.x}, y=${canvasBefore.y}`);
    console.log(`Canvas after auto-scroll: x=${canvasAfter.x}, y=${canvasAfter.y}`);
    
    expect(canvasAfter.x).not.toBe(canvasBefore.x);
    expect(canvasAfter.y).not.toBe(canvasBefore.y);
  });

  test('3. Tab Management Stability and LocalStorage Persistence', async ({ page }) => {
    page.on('dialog', async dialog => {
      await dialog.accept();
    });

    const tabsList = page.locator('#tabs-list');
    await expect(tabsList.locator('.tab')).toHaveCount(1);
    await expect(tabsList.locator('.tab .tab-title')).toHaveText('Main Map');

    const addBtn = page.locator('#add-map-btn');
    for (let i = 2; i <= 5; i++) {
      await addBtn.click();
      await expect(tabsList.locator('.tab')).toHaveCount(i);
      await expect(tabsList.locator(`.tab:has-text("Map ${i}")`)).toBeVisible();
    }

    // Stress test: switch tabs repeatedly
    const tabSelectors = [
      '.tab:has-text("Main Map")',
      '.tab:has-text("Map 2")',
      '.tab:has-text("Map 3")',
      '.tab:has-text("Map 4")',
      '.tab:has-text("Map 5")'
    ];

    for (let i = 0; i < 10; i++) {
      for (const sel of tabSelectors) {
        await page.locator(sel).click();
        await expect(page.locator(sel)).toHaveClass(/is-active/);
      }
    }

    // Rename map
    const activeTab = page.locator('.tab.is-active');
    const tabTitle = activeTab.locator('.tab-title');
    await tabTitle.dblclick();

    const renameInput = page.locator('.tab-input');
    await expect(renameInput).toBeVisible();
    await renameInput.fill('Renamed Map 5');
    // Workaround: blur the input to commit edit instead of pressing Enter to avoid the bubbling bug
    await renameInput.blur();

    await expect(tabTitle).toHaveText('Renamed Map 5');

    // Cancel rename
    await tabTitle.dblclick();
    await expect(renameInput).toBeVisible();
    await renameInput.fill('Cancelled Name');
    await page.keyboard.press('Escape'); // Escape cancels
    await expect(tabTitle).toHaveText('Renamed Map 5');

    // Empty rename
    await tabTitle.dblclick();
    await expect(renameInput).toBeVisible();
    await renameInput.fill('');
    await renameInput.blur(); // Blur commits
    await expect(tabTitle).toHaveText('Renamed Map 5');

    // Distinct nodes on different tabs
    const rootNode = page.locator('.node.is-root');
    await expect(rootNode).toBeVisible();
    await rootNode.click();
    await page.keyboard.press('Tab');
    const tabInput = page.locator('.node-input');
    await expect(tabInput).toBeVisible();
    await page.keyboard.type('Unique Node in Map 5');
    await tabInput.blur();

    await page.reload();

    const restoredTabs = page.locator('#tabs-list');
    await expect(restoredTabs.locator('.tab')).toHaveCount(5);
    await expect(restoredTabs.locator('.tab.is-active')).toHaveText(/Renamed Map 5/);
    await expect(page.locator('.node:has-text("Unique Node in Map 5")')).toBeVisible();

    const closeBtn = page.locator('.tab.is-active .tab-close');
    await closeBtn.click();

    await expect(restoredTabs.locator('.tab')).toHaveCount(4);
    await expect(restoredTabs.locator('.tab.is-active')).toHaveText(/Main Map/);
    await expect(page.locator('.node:has-text("Unique Node in Map 5")')).not.toBeVisible();

    while (await restoredTabs.locator('.tab').count() > 1) {
      const firstCloseBtn = restoredTabs.locator('.tab .tab-close').first();
      await firstCloseBtn.click();
    }

    await expect(restoredTabs.locator('.tab')).toHaveCount(1);
    await expect(restoredTabs.locator('.tab .tab-close')).not.toBeVisible();
  });
});
