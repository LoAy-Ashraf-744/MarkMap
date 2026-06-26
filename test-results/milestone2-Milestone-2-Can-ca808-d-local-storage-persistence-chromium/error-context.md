# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: milestone2.spec.js >> Milestone 2: Canvas & Navigation E2E Tests >> 3. Tab Management Stability >> switching tabs, deleting, renaming, and local storage persistence
- Location: tests\milestone2.spec.js:235:5

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('#add-map-btn')
    - locator resolved to <button id="add-map-btn"></button>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
    - waiting 20ms
    - waiting for element to be visible, enabled and stable
    - element is not visible
  - retrying click action
    - waiting 100ms
  - element was detached from the DOM, retrying
    - locator resolved to <button id="add-map-btn"></button>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
    17 × waiting for element to be visible, enabled and stable
       - element is not visible
     - retrying click action
       - waiting 500ms
  2 × element was detached from the DOM, retrying
      - locator resolved to <button id="add-map-btn"></button>
    - attempting click action
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 20ms
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 500ms
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 500ms
    3 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 500ms
  2 × element was detached from the DOM, retrying
      - locator resolved to <button id="add-map-btn"></button>
    - attempting click action
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 20ms
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 500ms
      - waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 500ms
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 500ms
  - element was detached from the DOM, retrying
    - locator resolved to <button id="add-map-btn"></button>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
    11 × waiting for element to be visible, enabled and stable
       - element is not visible
     - retrying click action
       - waiting 500ms
  - element was detached from the DOM, retrying
    - locator resolved to <button id="add-map-btn"></button>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
    6 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 500ms

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - banner [ref=e2]:
    - generic [ref=e3]:
      - img [ref=e4]
      - heading "Markmap" [level=1] [ref=e10]
    - generic [ref=e11]:
      - generic [ref=e13]: "?"
      - button "Toggle Dark Mode" [ref=e14] [cursor=pointer]:
        - img [ref=e15]
      - button "Layout" [ref=e17] [cursor=pointer]:
        - img [ref=e18]
        - text: Layout
      - button "Node" [ref=e20] [cursor=pointer]:
        - img [ref=e21]
        - text: Node
      - button "Minimap" [ref=e23] [cursor=pointer]
      - button "Templates" [ref=e24] [cursor=pointer]
      - button "Present" [ref=e25] [cursor=pointer]
      - generic [ref=e26]:
        - textbox "Search..." [ref=e27]
        - button "<" [ref=e28] [cursor=pointer]
        - button ">" [ref=e29] [cursor=pointer]
        - generic [ref=e30]: 0/0
        - button "Filter" [ref=e31] [cursor=pointer]
      - generic [ref=e33]:
        - button "Export .md" [ref=e34] [cursor=pointer]
        - button "v" [ref=e35] [cursor=pointer]
  - generic [ref=e36]:
    - generic [ref=e39] [cursor=pointer]: Main Map
    - button "+" [ref=e40] [cursor=pointer]
  - generic [ref=e41]:
    - generic [ref=e42]:
      - img
      - generic [ref=e44] [cursor=pointer]: Central Topic
    - img [ref=e46] [cursor=pointer]
```

# Test source

```ts
  141 |         expect(textAfter).toBe('Child 2');
  142 |       } else {
  143 |         await page.keyboard.press('ArrowUp');
  144 |         await page.waitForTimeout(100);
  145 |         const textAfter = await page.locator('.node.is-selected .node-content').textContent();
  146 |         expect(textAfter).toBe('Child 1');
  147 |       }
  148 | 
  149 |       // Navigate back to Root using ArrowLeft from a child
  150 |       await page.keyboard.press('ArrowLeft');
  151 |       await page.waitForTimeout(100);
  152 |       await expect(page.locator('.node.is-root')).toHaveClass(/is-selected/);
  153 | 
  154 |       // Collapse navigation:
  155 |       await child1Node.click();
  156 |       await expect(child1Node).toHaveClass(/is-selected/);
  157 | 
  158 |       // Add subchild via Tab
  159 |       await page.keyboard.press('Tab');
  160 |       await page.waitForSelector('.node-input');
  161 |       await page.keyboard.insertText('Subchild 1');
  162 |       await page.locator('.node-input').blur();
  163 |       await page.waitForTimeout(200);
  164 | 
  165 |       const subchildNode = page.locator('.node').filter({ has: page.locator('.node-content', { hasText: /^Subchild 1$/ }) });
  166 |       await expect(subchildNode).toBeVisible();
  167 | 
  168 |       // Go back to Child 1
  169 |       await child1Node.click();
  170 |       await expect(child1Node).toHaveClass(/is-selected/);
  171 | 
  172 |       // Toggle collapse using UI button on Child 1
  173 |       const collapseBtn = child1Node.locator('.collapse-toggle');
  174 |       await expect(collapseBtn).toBeVisible();
  175 |       await collapseBtn.click();
  176 |       await page.waitForTimeout(200);
  177 | 
  178 |       // Subchild 1 should now be collapsed (hidden)
  179 |       await expect(subchildNode).not.toBeVisible();
  180 | 
  181 |       // Pressing ArrowRight on collapsed Child 1 should expand it
  182 |       await page.keyboard.press('ArrowRight');
  183 |       await page.waitForTimeout(200);
  184 | 
  185 |       // Subchild 1 should be visible again and selected
  186 |       await expect(subchildNode).toBeVisible();
  187 |       await expect(subchildNode).toHaveClass(/is-selected/);
  188 |     });
  189 | 
  190 |     test('auto-scroll boundary detection', async ({ page }) => {
  191 |       const rootNode = page.locator('.node.is-root');
  192 |       await rootNode.click();
  193 |       await expect(rootNode).toHaveClass(/is-selected/);
  194 | 
  195 |       // Add a chain of children using blur to avoid Enter bubble bug
  196 |       for (let i = 1; i <= 6; i++) {
  197 |         await page.keyboard.press('Tab');
  198 |         await page.waitForSelector('.node-input');
  199 |         await page.keyboard.insertText(`Deep Child ${i}`);
  200 |         await page.locator('.node-input').blur();
  201 |         await page.waitForTimeout(200);
  202 |       }
  203 | 
  204 |       // Read transform X
  205 |       const getTransformX = async () => {
  206 |         const transformStr = await page.locator('#canvas').evaluate(el => el.style.transform);
  207 |         const match = transformStr.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/);
  208 |         return match ? parseFloat(match[1]) : 0;
  209 |       };
  210 | 
  211 |       const initialX = await getTransformX();
  212 | 
  213 |       // Click root to center back
  214 |       await rootNode.click();
  215 |       await page.waitForTimeout(200);
  216 |       const rootX = await getTransformX();
  217 | 
  218 |       // Keyboard navigate to Deep Child 6 from parent (Deep Child 5) to trigger scrollToNode
  219 |       const deepChild5 = page.locator('.node').filter({ has: page.locator('.node-content', { hasText: /^Deep Child 5$/ }) });
  220 |       await deepChild5.click();
  221 |       await page.waitForTimeout(200);
  222 |       
  223 |       const beforeNavX = await getTransformX();
  224 | 
  225 |       // Press ArrowRight to navigate to Deep Child 6 (which is off-screen)
  226 |       await page.keyboard.press('ArrowRight');
  227 |       await page.waitForTimeout(300);
  228 | 
  229 |       const finalX = await getTransformX();
  230 |       expect(finalX).toBeLessThan(beforeNavX); // Should scroll/pan left to bring Deep Child 6 into view
  231 |     });
  232 |   });
  233 | 
  234 |   test.describe('3. Tab Management Stability', () => {
  235 |     test('switching tabs, deleting, renaming, and local storage persistence', async ({ page }) => {
  236 |       const tabs = page.locator('.tab');
  237 |       await expect(tabs).toHaveCount(1);
  238 |       await expect(tabs.first()).toHaveText(/Main Map/);
  239 | 
  240 |       const addMapBtn = page.locator('#add-map-btn');
> 241 |       await addMapBtn.click();
      |                       ^ Error: locator.click: Test timeout of 30000ms exceeded.
  242 |       await page.waitForTimeout(100);
  243 |       await addMapBtn.click();
  244 |       await page.waitForTimeout(100);
  245 | 
  246 |       await expect(tabs).toHaveCount(3);
  247 |       await expect(tabs.nth(2)).toHaveClass(/is-active/);
  248 | 
  249 |       // Switch tabs
  250 |       await tabs.nth(0).click();
  251 |       await expect(tabs.nth(0)).toHaveClass(/is-active/);
  252 |       await tabs.nth(1).click();
  253 |       await expect(tabs.nth(1)).toHaveClass(/is-active/);
  254 | 
  255 |       // Edit map 2 root node using F2 (since double click is missing for nodes)
  256 |       const rootNode = page.locator('.node.is-root');
  257 |       await rootNode.click();
  258 |       await page.keyboard.press('F2');
  259 |       await page.waitForSelector('.node-input');
  260 |       await page.keyboard.press('Control+A');
  261 |       await page.keyboard.press('Backspace');
  262 |       await page.keyboard.insertText('Second Map Root');
  263 |       await page.locator('.node-input').blur(); // blur to avoid Enter bubble bug
  264 |       await page.waitForTimeout(200);
  265 | 
  266 |       // Rename Map 2 tab via double click on tab title (double click is supported on tabs!)
  267 |       const tabTitle2 = tabs.nth(1).locator('.tab-title');
  268 |       await tabTitle2.dblclick();
  269 |       await page.waitForSelector('.tab-input');
  270 |       await page.keyboard.press('Control+A');
  271 |       await page.keyboard.press('Backspace');
  272 |       await page.keyboard.insertText('Renamed Map');
  273 |       await page.keyboard.press('Enter'); // Enter on tab inputs works fine because tabs.js handles it differently
  274 |       await page.waitForTimeout(200);
  275 | 
  276 |       await expect(tabTitle2).toHaveText('Renamed Map');
  277 | 
  278 |       // Verify localStorage persistence
  279 |       const mapsList = await page.evaluate(() => localStorage.getItem('markmap-maps-list'));
  280 |       expect(mapsList).toContain('Renamed Map');
  281 | 
  282 |       // Reload
  283 |       await page.reload();
  284 |       await page.waitForTimeout(200);
  285 | 
  286 |       const reloadedTabs = page.locator('.tab');
  287 |       await expect(reloadedTabs).toHaveCount(3);
  288 |       await expect(reloadedTabs.nth(1)).toHaveClass(/is-active/);
  289 |       await expect(reloadedTabs.nth(1).locator('.tab-title')).toHaveText('Renamed Map');
  290 | 
  291 |       const reloadedRoot = page.locator('.node.is-root');
  292 |       await expect(reloadedRoot.locator('.node-content')).toHaveText('Second Map Root');
  293 | 
  294 |       // Delete map
  295 |       page.on('dialog', async dialog => {
  296 |         expect(dialog.message()).toContain('Delete map "Renamed Map"?');
  297 |         await dialog.accept();
  298 |       });
  299 | 
  300 |       const closeBtn = reloadedTabs.nth(1).locator('.tab-close');
  301 |       await closeBtn.click();
  302 |       await page.waitForTimeout(200);
  303 | 
  304 |       const finalTabs = page.locator('.tab');
  305 |       await expect(finalTabs).toHaveCount(2);
  306 |       await expect(finalTabs.first()).toHaveClass(/is-active/);
  307 |     });
  308 |   });
  309 | 
  310 |   test.describe('4. Empirical Bug / Failure Verification', () => {
  311 |     test('verify that double-clicking a node does NOT open node text editor (missing feature)', async ({ page }) => {
  312 |       const rootNode = page.locator('.node.is-root');
  313 |       await expect(rootNode).toBeVisible();
  314 | 
  315 |       // Double click the root node
  316 |       await rootNode.dblclick();
  317 |       
  318 |       // Expect that the input editor does NOT appear (the selector .node-input should be hidden/absent)
  319 |       const input = page.locator('.node-input');
  320 |       await expect(input).toBeHidden({ timeout: 2000 });
  321 |     });
  322 | 
  323 |     test('verify that Enter key press inside text input causes double-creation / keydown bubble bug', async ({ page }) => {
  324 |       // Focus container and select root
  325 |       await page.click('#canvas-container');
  326 |       await page.keyboard.press('ArrowRight');
  327 |       
  328 |       // Press Tab to add child
  329 |       await page.keyboard.press('Tab');
  330 |       await page.waitForSelector('.node-input');
  331 |       
  332 |       // Type text
  333 |       await page.keyboard.insertText('Buggy Node');
  334 |       
  335 |       // Press Enter key to commit
  336 |       await page.keyboard.press('Enter');
  337 |       await page.waitForTimeout(300);
  338 | 
  339 |       // Because of the bubble bug:
  340 |       // 1. "Buggy Node" is committed.
  341 |       // 2. The event bubbles up and triggers the window's "Enter" listener.
```