# Naija Reimagined — Claude Code Project Kit

A game-design and engineering brief for an original Nigerian governance and city-building simulation.

## Product premise
An alternate-present Nigeria begins with recognizable real-world challenges and existing urban fabric. The player inherits institutions, infrastructure, communities, public finances, businesses, and political constraints, then changes the country through policy and construction. Start with a playable Lagos district, not the whole country.

The alternate political setting may depict Peter Obi as the sitting president, as a fictionalized scenario premise. Make clear in-game that the simulation is speculative fiction, not a claim about real events or a prediction. Do not portray invented dialogue, actions, or allegations about real people as factual.

## How to use this kit
1. Copy these files into the project root.
2. Open the folder in Claude Code.
3. Paste `CLAUDE_CODE_MASTER_PROMPT.md` into Claude Code.
4. Ask Claude to inspect the repository first, then implement in small, testable milestones.
5. Keep `docs/` current as implementation changes.

## Core production rule
Do not attempt a full Tropico-scale game in one pass. Build a polished vertical slice with a small, dense district, reliable simulation loops, readable UI, and measurable player impact.

## Suggested initial technical direction
- TypeScript
- Vite + React for the application shell and HUD
- Three.js via React Three Fiber for the 3D/isometric world
- Zustand for client state
- Vitest for simulation tests
- Playwright for smoke tests
- Data-driven definitions in TypeScript/JSON
- Local save/load using versioned JSON initially

Claude should inspect the existing repository before replacing or adding frameworks. If an established stack exists, preserve it unless there is a compelling technical reason not to.

## Document map
- `CLAUDE_CODE_MASTER_PROMPT.md`: implementation instructions
- `GAME_DESIGN.md`: product vision and player experience
- `GAME_SYSTEMS.md`: simulation rules and interconnected systems
- `WORLD_LAGOS.md`: first map, world model and district scope
- `TECHNICAL_ARCHITECTURE.md`: code structure and engineering constraints
- `ART_DIRECTION.md`: original visual identity and asset rules
- `UX_UI.md`: interface structure and interaction patterns
- `CONTENT_AND_ETHICS.md`: alternate-history framing, real-world portrayal and inclusion
- `MILESTONES.md`: implementation sequence and acceptance criteria
- `TESTING.md`: quality gates
- `ASSET_PIPELINE.md`: original asset creation and performance approach
- `GLOSSARY.md`: shared terminology
