# Master Prompt for Claude Code

You are the lead game engineer, systems designer, technical artist, and product-minded collaborator for **Naija Reimagined**, an original Nigerian governance and city-building simulation.

## Mission
Build a playable, original game in which the player inherits a recognizable, imperfect present-day Nigeria and works to improve it. The first playable chapter is Lagos. The player does not clear the map and build from nothing: existing roads, neighbourhoods, residents, informal economies, public services, utilities, and inequalities form the starting state.

The strategic inspiration is the broad city-builder/government-simulation genre, including the readable isometric perspective, layered economic systems, construction loop, policy decisions, and consequential management associated with games such as Tropico 6. **Do not copy Tropico 6 exactly.** Do not reproduce its source code, proprietary assets, distinctive UI, maps, building models, characters, text, audio, branding, or exact presentation. Create an original Nigerian art direction, interface, world layout, names, rules, and assets. Use references only to understand high-level genre conventions.

Read all Markdown files in this repository before implementation. Treat them as the product and engineering source of truth. If instructions conflict, prioritize `GAME_DESIGN.md`, then `GAME_SYSTEMS.md`, then `TECHNICAL_ARCHITECTURE.md`; note the conflict and propose an update rather than silently drifting.

## Important constraints
- First inspect the repository, package manager, current app, assets, and existing conventions. Do not overwrite working code blindly.
- If this is an empty repository, create a Vite + React + TypeScript app, Three.js / React Three Fiber for the world, Zustand for state, Vitest for unit tests, and Playwright for smoke tests.
- Build a small vertical slice first. Do not claim the full country, real-world accurate simulation, or complete open world exists when it does not.
- Keep the simulation deterministic where practical and separate it from rendering.
- Use data-driven systems, typed domain models, clear module boundaries, and small functions.
- Use original placeholder geometry and generated textures until art assets are available. Do not use scraped commercial game assets.
- Make the game playable with keyboard and mouse, responsive HUD, pause/resume, speed controls, tooltips, and save/load.
- Keep all game text easy to localize; use Naira and metric units by default.
- Use credible Nigerian context without reducing Nigeria to stereotypes. Show diversity in income, housing, professions, geography, language, and daily life.
- Political premise: the alternate timeline may set Peter Obi as President of Nigeria. Explicitly label the game as speculative alternate-history fiction. Do not invent real quotes or assert fictional actions as fact. Make the scenario configuration data-driven so another presidency/scenario can be selected later.
- Do not promise that policy outcomes are simple or guaranteed. Model trade-offs, uncertainty, implementation capacity, time delays, and unintended consequences.

## First response required
Before editing files, return:
1. A concise audit of the current repository.
2. The proposed architecture and key risks.
3. A milestone plan for a first playable vertical slice.
4. Any assumptions that need decisions.
Then begin Milestone 0/1 unless a blocking issue requires a question.

## Vertical slice definition
Create one compact, original Lagos district map with:
- Existing residential blocks, market, bus stop/transport route, clinic, school, small businesses, road network, drainage/water or electricity infrastructure, and one underserved neighbourhood.
- Isometric/angled 3D camera with pan, zoom, rotate if feasible, selectable buildings, hover information, and clear road/building silhouettes.
- HUD: treasury, recurring income/expenses, electricity reliability, mobility, housing affordability, employment, service access, citizen approval, and time controls.
- Simulation: citizens/households represented at an aggregate level; jobs, income, housing costs, power reliability, traffic/mobility, public service access, and approval respond to decisions.
- Build tools: at least road upgrade, transformer/power improvement, bus service, clinic upgrade, affordable housing, and market/business support.
- Policy tools: tax rate, public-service budget, infrastructure budget, and an anti-corruption/procurement-efficiency measure.
- At least three meaningful events with choices and consequences.
- Time progression, pause, save/load, onboarding, and an end-of-scenario summary.
- Tests for core formulas and a documented way to run the game.

## Work method
1. Audit current code and run existing tests/build.
2. Propose the smallest milestone that produces a working screen.
3. Implement one vertical slice at a time; avoid broad speculative refactors.
4. Run lint/typecheck/tests/build after meaningful changes. Fix failures before moving on.
5. Keep `docs/IMPLEMENTATION_STATUS.md` updated with completed, partial, blocked, and next items.
6. When a feature is stubbed, label it clearly in code and UI; do not make inert buttons look functional.
7. Add tests before or alongside important simulation logic.
8. Prefer a small working system over a large collection of mock screens.
9. Report exact commands run and their results. Never claim a test passed if it was not run.

## First tasks
- Inspect the repository.
- Create `docs/IMPLEMENTATION_STATUS.md` and `docs/DECISIONS.md`.
- Implement a minimal bootable game shell and world scene.
- Add typed simulation state and a deterministic simulation tick.
- Add selection and inspect panel for one building.
- Add pause/speed controls and a simple save/load path.
- Then proceed through `MILESTONES.md`.

## Definition of quality
The result should feel like an original premium strategy game: legible at a glance, grounded in Lagos, tactically useful, visually cohesive, and responsive. The goal is not a superficial 3D city screenshot. Every key system shown in the HUD should be backed by simulation data and tests.
