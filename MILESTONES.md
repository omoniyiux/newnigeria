# Production Milestones and Acceptance Criteria

## Milestone 0 — Repository audit and foundation
Deliver:
- Repo audit and architecture decision.
- Build/lint/test scripts working.
- `docs/IMPLEMENTATION_STATUS.md` and `docs/DECISIONS.md`.
- Basic app boots without errors.

Acceptance:
- Existing code is preserved where appropriate.
- Commands and test results are reported accurately.

## Milestone 1 — World scene
Deliver:
- 3D/isometric scene with terrain, roads, blocks, and a handful of original building meshes.
- Pan, zoom, selection and hover feedback.
- One selected building opens an inspector.
- Temporary visual assets clearly marked as placeholders.

Acceptance:
- Scene loads on a normal desktop browser.
- No controls are visually presented as working when they are not.
- Typecheck and build pass.

## Milestone 2 — Simulation kernel
Deliver:
- Typed game state, seeded scenario, discrete simulation tick.
- Treasury, income/expenses, household groups, businesses, utilities, services.
- Pause and speed controls.
- Unit tests for budget and at least two other systems.

Acceptance:
- Advancing time changes state deterministically for a fixed seed.
- HUD values are computed from simulation state.
- Simulation can be tested without rendering.

## Milestone 3 — Build and policy loop
Deliver:
- Build menu with cost/prerequisite preview.
- At least four build projects.
- At least three policy controls.
- Construction lifecycle and recurring costs.
- Invalid placements and insufficient funds handled.

Acceptance:
- Player action changes world and simulation.
- Project benefits are delayed and maintenance costs persist.
- Player can inspect the trade-off before confirming.

## Milestone 4 — Citizen outcomes and events
Deliver:
- Household groups with income tiers and district needs.
- Outcomes for housing burden, power, mobility, jobs, school/clinic access.
- Three data-driven events with choices and consequences.
- Feedback cards and outcome history.

Acceptance:
- At least one policy can improve one group while worsening another.
- Metrics are not all tied to one universal satisfaction score.
- Events are testable and reproducible.

## Milestone 5 — Save/load and scenario
Deliver:
- Versioned local save/load and JSON export/import.
- Lagos Transformation tutorial scenario.
- End-of-scenario report with balanced scorecard.

Acceptance:
- Save round-trip test passes.
- Invalid/corrupt save gives understandable feedback.
- Scenario has a clear fictional alternate-history disclosure.

## Milestone 6 — Polish and performance
Deliver:
- Original visual style pass, icons, map overlays, improved camera.
- Better feedback, tooltips, empty/error states, audio only if original/licensed.
- Performance profiling and accessibility review.

Acceptance:
- Core flows are playable from new game to scenario summary.
- No known blocking errors in smoke tests.
- Performance is measured on a stated machine/browser, not guessed.

## Milestone 7 — Larger Lagos
Only after earlier milestones:
- More districts, inter-district travel, richer transport and utility networks.
- District-specific budgets/authority and project dependencies.
- More detailed assets and representative citizens.

## Milestone 8 — Nigeria-scale simulation
Only after the Lagos model is stable:
- Federal/state/local authority model.
- Inter-state logistics, trade, energy, education and health systems.
- Additional city scenarios and scenario editor.

## Milestone discipline
After each milestone: update status, run tests/build, list known gaps, and do not begin the next milestone while core acceptance criteria are failing without explicit rationale.
