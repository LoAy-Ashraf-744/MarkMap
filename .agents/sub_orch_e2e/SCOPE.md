# Scope: E2E Testing Track

## Architecture
- **E2E Test Runner**: Playwright (with `@playwright/test`)
- **Execution Mode**: Opaque-box interaction running against Vite dev server
- **Target URL**: `http://localhost:5173` (or configured via webServer)
- **Directory Layout**:
  - `tests/` - containing test files
  - `playwright.config.js` - Playwright configuration

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | Test Infra Setup | Install Playwright, configure `playwright.config.js`, add `test:e2e` scripts | None | DONE |
| 2 | Tier 1 Features | Implement 50+ happy path tests covering 10 features (5 per feature) | M1 | IN_PROGRESS |
| 3 | Tier 2 Boundaries | Implement 50+ boundary/edge-case tests covering 10 features (5 per feature) | M2 | PLANNED |
| 4 | Tier 3 Combinations | Implement 10+ pairwise cross-feature interaction tests | M3 | PLANNED |
| 5 | Tier 4 Workloads | Implement 5+ real-world application workload scenarios | M4 | PLANNED |
| 6 | Aggregation & Finalize | Verify 100% test pass, run Forensic Auditor, generate `TEST_READY.md` and `TEST_INFRA.md` | M5 | PLANNED |

## Interface Contracts
- **Opaque-box Actions**: All interactions must use standard user-facing selectors (e.g. `role`, `text`, `label`, `css classes` of toolbar buttons, canvas drag-and-drop, standard keyboard inputs like `ArrowRight`, `Tab`, `Shift+Click`).
- **State Verification**: Visual elements, DOM structure checking, file download capture, and local storage validation.
