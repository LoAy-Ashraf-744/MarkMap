# Plan: Markmap Frontend-Only Features

## Problem Taxonomy
- **Category**: SWE (Software Engineering) / Project (Multi-feature enhancement of vanilla JS codebase).
- **Orchestration Pattern**: Project Pattern (Dual Track: Implementation Track + E2E Testing Track).

## Milestones
| Milestone | Track | Name | Scope | Dependencies | Status |
|---|---|---|---|---|---|
| M1 | Testing | E2E Test Suite | Build test infrastructure, coverage for all Tier 1-4 features. Publish `TEST_READY.md`. | None | PLANNED |
| M2 | Impl | Canvas & Navigation | Minimap/Overview Panel, Keyboard-First Navigation, Multiple Maps/Tabs. | None | PLANNED |
| M3 | Impl | Selection & Connections | Multi-Select & Batch Operations, Connector Labels. | M2 | PLANNED |
| M4 | Impl | Rich Content & Search | Rich Node Content (multi-line & links), Search & Filter, Templates & Quick Start. | None | PLANNED |
| M5 | Impl | Exports & Presentation | Advanced Export Formats (Image/SVG/JSON), Presentation Mode. | M4 | PLANNED |
| M6 | Impl | Validation & Hardening | Phase 1: Pass 100% E2E tests. Phase 2: Adversarial coverage hardening (Challenger-driven Tier 5). | M1, M2, M3, M4, M5 | PLANNED |

## Subagent Spawn & Folder Mapping
- M1: `d:\LearningAndPrograming\Projects\markmap\.agents\sub_orch_e2e` (Sub-orchestrator for testing track)
- M2 to M5: Dispatched via sub-orchestrators/workers mapped under `.agents/` with their respective scopes.
- M6: Final integration and validation.

## Verification & Integrity Gates
- Every milestone implementation must pass review and challenger verification.
- The Forensic Auditor will verify that all implementations are genuine (no hardcoding, no dummy mocks).
- No external APIs, libraries, or network calls are allowed.
