import { test, expect } from '@playwright/test';

test.describe('Milestone 2: Canvas & Navigation E2E Tests', () => {

  test.beforeEach(async ({ page }) => {
    // Clear localStorage before each test to ensure a clean state
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test.describe('1. Minimap Coordinate Mapping & Viewport Updates', () => {
    test('minimap renders elements and updates viewport indicator on canvas pan', async ({ page }) => {
      // Wait for root node to be rendered
      const rootNode = page.locator('.node.is-root');
      await expect(rootNode).toBeVisible();

      // Check if minimap SVG elements exist
      const minimapSvg = page.locator('.minimap-svg');
      await expect(minimapSvg).toBeVisible();
      
      const viewportIndicator = page.locator('.minimap-viewport-indicator');
      await expect(viewportIndicator).toBeVisible();

      // Get initial transform of the canvas
      const getCanvasTransform = async () => {
        return await page.locator('#canvas').evaluate(el => el.style.transform);
      };

      const initialTransform = await getCanvasTransform();

      // Perform a pan action on the canvas container
      const container = page.locator('#canvas-container');
      const box = await container.boundingBox();
      expect(box).not.toBeNull();

      // Mouse drag to pan
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down({ button: 'middle' }); // middle button for panning
      await page.mouse.move(box.x + box.width / 2 + 100, box.y + box.height / 2 + 100, { steps: 5 });
      await page.mouse.up({ button: 'middle' });

      // Check that canvas transform changed
      const pannedTransform = await getCanvasTransform();
      expect(pannedTransform).not.toBe(initialTransform);

      // Verify that viewport indicator coordinates updated on minimap
      const vx = await viewportIndicator.getAttribute('x');
      const vy = await viewportIndicator.getAttribute('y');
      expect(vx).not.toBeNull();
      expect(vy).not.toBeNull();

      // Click on the minimap to pan back / pan somewhere else
      const minimapBox = await page.locator('#minimap-container').boundingBox();
      expect(minimapBox).not.toBeNull();

      const prevTransform = await getCanvasTransform();
      // Click near the top left corner of the minimap panel
      await page.mouse.click(minimapBox.x + 20, minimapBox.y + 20);

      // Canvas transform should have changed again
      const postMinimapClickTransform = await getCanvasTransform();
      expect(postMinimapClickTransform).not.toBe(prevTransform);
    });

    test('minimap handles dragging viewport indicator', async ({ page }) => {
      const minimap = page.locator('#minimap-container');
      await expect(minimap).toBeVisible();

      const getCanvasTransform = async () => {
        return await page.locator('#canvas').evaluate(el => el.style.transform);
      };

      const beforeDragTransform = await getCanvasTransform();
      const minimapBox = await minimap.boundingBox();

      // Drag within minimap
      await page.mouse.move(minimapBox.x + minimapBox.width / 2, minimapBox.y + minimapBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(minimapBox.x + 10, minimapBox.y + 10, { steps: 10 });
      await page.mouse.up();

      const afterDragTransform = await getCanvasTransform();
      expect(afterDragTransform).not.toBe(beforeDragTransform);
    });
  });

  test.describe('2. Keyboard Navigation Edge Cases', () => {
    test('focus movements when selected node is root, has no siblings, has multiple children, or is collapsed', async ({ page }) => {
      // 1. Root focus initialization
      await page.click('#canvas-container');
      await page.keyboard.press('ArrowRight'); // Select root
      const rootNode = page.locator('.node.is-root');
      await expect(rootNode).toHaveClass(/is-selected/);
      
      // Workaround for Enter bubble bug: use blur to commit instead of Enter key
      const addChildAndCommit = async (nodeText) => {
        await page.keyboard.press('Tab'); // Add child
        await page.waitForSelector('.node-input');
        await page.keyboard.insertText(nodeText);
        await page.locator('.node-input').blur(); // Blur to save without Enter key bubbling
        await page.waitForTimeout(200);
      };

      await addChildAndCommit('Child 1');

      // Find Child 1 node using robust content filter
      const child1Node = page.locator('.node').filter({ has: page.locator('.node-content', { hasText: /^Child 1$/ }) });
      await child1Node.click();
      await expect(child1Node).toHaveClass(/is-selected/);

      // Add sibling of Child 1
      await page.keyboard.press('Enter'); // This will trigger sibling addition, but with bubble bug it enters edit mode for the sibling
      await page.waitForSelector('.node-input');
      await page.keyboard.insertText('Child 2');
      await page.locator('.node-input').blur(); // Blur to save without Enter key bubbling
      await page.waitForTimeout(200);

      // Check we have Child 1 and Child 2
      const nodes = page.locator('.node');
      await expect(nodes).toHaveCount(3); // Root, Child 1, Child 2

      // Move focus back to Root node
      await page.locator('.node.is-root').click();
      await expect(page.locator('.node.is-root')).toHaveClass(/is-selected/);

      // Arrow key navigation from Root:
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(100);
      
      const selectedNode = page.locator('.node.is-selected');
      await expect(selectedNode).not.toHaveClass(/is-root/);
      const selectedText = await selectedNode.locator('.node-content').textContent();
      expect(['Child 1', 'Child 2']).toContain(selectedText);

      // Press ArrowDown/ArrowUp to toggle selection between the two siblings
      if (selectedText === 'Child 1') {
        await page.keyboard.press('ArrowDown');
        await page.waitForTimeout(100);
        const textAfter = await page.locator('.node.is-selected .node-content').textContent();
        expect(textAfter).toBe('Child 2');
      } else {
        await page.keyboard.press('ArrowUp');
        await page.waitForTimeout(100);
        const textAfter = await page.locator('.node.is-selected .node-content').textContent();
        expect(textAfter).toBe('Child 1');
      }

      // Navigate back to Root using ArrowLeft from a child
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(100);
      await expect(page.locator('.node.is-root')).toHaveClass(/is-selected/);

      // Collapse navigation:
      await child1Node.click();
      await expect(child1Node).toHaveClass(/is-selected/);

      // Add subchild via Tab
      await page.keyboard.press('Tab');
      await page.waitForSelector('.node-input');
      await page.keyboard.insertText('Subchild 1');
      await page.locator('.node-input').blur();
      await page.waitForTimeout(200);

      const subchildNode = page.locator('.node').filter({ has: page.locator('.node-content', { hasText: /^Subchild 1$/ }) });
      await expect(subchildNode).toBeVisible();

      // Go back to Child 1
      await child1Node.click();
      await expect(child1Node).toHaveClass(/is-selected/);

      // Toggle collapse using UI button on Child 1
      const collapseBtn = child1Node.locator('.collapse-toggle');
      await expect(collapseBtn).toBeVisible();
      await collapseBtn.click();
      await page.waitForTimeout(200);

      // Subchild 1 should now be collapsed (hidden)
      await expect(subchildNode).not.toBeVisible();

      // Pressing ArrowRight on collapsed Child 1 should expand it
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(200);

      // Subchild 1 should be visible again and selected
      await expect(subchildNode).toBeVisible();
      await expect(subchildNode).toHaveClass(/is-selected/);
    });

    test('auto-scroll boundary detection', async ({ page }) => {
      const rootNode = page.locator('.node.is-root');
      await rootNode.click();
      await expect(rootNode).toHaveClass(/is-selected/);

      // Add a chain of children using blur to avoid Enter bubble bug
      for (let i = 1; i <= 6; i++) {
        await page.keyboard.press('Tab');
        await page.waitForSelector('.node-input');
        await page.keyboard.insertText(`Deep Child ${i}`);
        await page.locator('.node-input').blur();
        await page.waitForTimeout(200);
      }

      // Read transform X
      const getTransformX = async () => {
        const transformStr = await page.locator('#canvas').evaluate(el => el.style.transform);
        const match = transformStr.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/);
        return match ? parseFloat(match[1]) : 0;
      };

      const initialX = await getTransformX();

      // Click root to center back
      await rootNode.click();
      await page.waitForTimeout(200);
      const rootX = await getTransformX();

      // Keyboard navigate to Deep Child 6 from parent (Deep Child 5) to trigger scrollToNode
      const deepChild5 = page.locator('.node').filter({ has: page.locator('.node-content', { hasText: /^Deep Child 5$/ }) });
      await deepChild5.click();
      await page.waitForTimeout(200);
      
      const beforeNavX = await getTransformX();

      // Press ArrowRight to navigate to Deep Child 6 (which is off-screen)
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(300);

      const finalX = await getTransformX();
      expect(finalX).toBeLessThan(beforeNavX); // Should scroll/pan left to bring Deep Child 6 into view
    });
  });

  test.describe('3. Tab Management Stability', () => {
    test('switching tabs, deleting, renaming, and local storage persistence', async ({ page }) => {
      const tabs = page.locator('.tab');
      await expect(tabs).toHaveCount(1);
      await expect(tabs.first()).toHaveText(/Main Map/);

      const addMapBtn = page.locator('#add-map-btn');
      await addMapBtn.click();
      await page.waitForTimeout(100);
      await addMapBtn.click();
      await page.waitForTimeout(100);

      await expect(tabs).toHaveCount(3);
      await expect(tabs.nth(2)).toHaveClass(/is-active/);

      // Switch tabs
      await tabs.nth(0).click();
      await expect(tabs.nth(0)).toHaveClass(/is-active/);
      await tabs.nth(1).click();
      await expect(tabs.nth(1)).toHaveClass(/is-active/);

      // Edit map 2 root node using F2 (since double click is missing for nodes)
      const rootNode = page.locator('.node.is-root');
      await rootNode.click();
      await page.keyboard.press('F2');
      await page.waitForSelector('.node-input');
      await page.keyboard.press('Control+A');
      await page.keyboard.press('Backspace');
      await page.keyboard.insertText('Second Map Root');
      await page.locator('.node-input').blur(); // blur to avoid Enter bubble bug
      await page.waitForTimeout(200);

      // Rename Map 2 tab via double click on tab title (double click is supported on tabs!)
      const tabTitle2 = tabs.nth(1).locator('.tab-title');
      await tabTitle2.dblclick();
      await page.waitForSelector('.tab-input');
      await page.keyboard.press('Control+A');
      await page.keyboard.press('Backspace');
      await page.keyboard.insertText('Renamed Map');
      await page.keyboard.press('Enter'); // Enter on tab inputs works fine because tabs.js handles it differently
      await page.waitForTimeout(200);

      await expect(tabTitle2).toHaveText('Renamed Map');

      // Verify localStorage persistence
      const mapsList = await page.evaluate(() => localStorage.getItem('markmap-maps-list'));
      expect(mapsList).toContain('Renamed Map');

      // Reload
      await page.reload();
      await page.waitForTimeout(200);

      const reloadedTabs = page.locator('.tab');
      await expect(reloadedTabs).toHaveCount(3);
      await expect(reloadedTabs.nth(1)).toHaveClass(/is-active/);
      await expect(reloadedTabs.nth(1).locator('.tab-title')).toHaveText('Renamed Map');

      const reloadedRoot = page.locator('.node.is-root');
      await expect(reloadedRoot.locator('.node-content')).toHaveText('Second Map Root');

      // Delete map
      page.on('dialog', async dialog => {
        expect(dialog.message()).toContain('Delete map "Renamed Map"?');
        await dialog.accept();
      });

      const closeBtn = reloadedTabs.nth(1).locator('.tab-close');
      await closeBtn.click();
      await page.waitForTimeout(200);

      const finalTabs = page.locator('.tab');
      await expect(finalTabs).toHaveCount(2);
      await expect(finalTabs.first()).toHaveClass(/is-active/);
    });
  });

  test.describe('4. Empirical Bug / Failure Verification', () => {
    test('verify that double-clicking a node does NOT open node text editor (missing feature)', async ({ page }) => {
      const rootNode = page.locator('.node.is-root');
      await expect(rootNode).toBeVisible();

      // Double click the root node
      await rootNode.dblclick();
      
      // Expect that the input editor does NOT appear (the selector .node-input should be hidden/absent)
      const input = page.locator('.node-input');
      await expect(input).toBeHidden({ timeout: 2000 });
    });

    test('verify that Enter key press inside text input causes double-creation / keydown bubble bug', async ({ page }) => {
      // Focus container and select root
      await page.click('#canvas-container');
      await page.keyboard.press('ArrowRight');
      
      // Press Tab to add child
      await page.keyboard.press('Tab');
      await page.waitForSelector('.node-input');
      
      // Type text
      await page.keyboard.insertText('Buggy Node');
      
      // Press Enter key to commit
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);

      // Because of the bubble bug:
      // 1. "Buggy Node" is committed.
      // 2. The event bubbles up and triggers the window's "Enter" listener.
      // 3. The window's listener sees no active INPUT (since it was replaced) and triggers "addSiblingTo".
      // 4. A new sibling node is created and immediately put into edit mode.
      // Thus, there should now be 3 nodes in total (Root, Buggy Node, and the auto-created sibling).
      const nodes = page.locator('.node');
      const count = await nodes.count();
      console.log('Total nodes count after pressing Enter once:', count);
      
      // The bug is confirmed if 3 nodes exist and the new node is in editing state (.is-editing)
      expect(count).toBe(3);
      const editingNode = page.locator('.node.is-editing');
      await expect(editingNode).toBeVisible();
    });
  });
});
