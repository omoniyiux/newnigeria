# Technical Architecture

## 1. Principles
- Simulation is independent from rendering and UI.
- TypeScript strict mode.
- Data-driven assets and policies.
- Deterministic simulation tick where possible.
- No network requirement for the first playable build.
- Versioned save format.
- Test domain rules without mounting the 3D scene.
- Keep modules small; avoid a monolithic game component.

## 2. Suggested stack
Use existing repository choices if already established. For a new project:
- Vite + React + TypeScript
- Three.js with React Three Fiber and Drei
- Zustand for UI/game state
- Vitest for unit tests
- Playwright for smoke tests
- ESLint and Prettier if not already present

## 3. Suggested structure
```text
src/
  app/
    App.tsx
    routes.ts
  game/
    config/
      balance.ts
      scenario.ts
    domain/
      types.ts
      ids.ts
      events.ts
    simulation/
      tick.ts
      budget.ts
      power.ts
      mobility.ts
      housing.ts
      economy.ts
      services.ts
      trust.ts
      events.ts
      scoring.ts
    world/
      mapData.ts
      placement.ts
      picking.ts
    rendering/
      GameScene.tsx
      CameraController.tsx
      Terrain.tsx
      Roads.tsx
      Buildings.tsx
      AmbientPeople.tsx
    state/
      gameStore.ts
      selectors.ts
      saveLoad.ts
    content/
      buildings.ts
      policies.ts
      eventDefinitions.ts
      districts.ts
  ui/
    hud/
    panels/
    overlays/
    components/
  assets/
  tests/
docs/
```

## 4. Domain model
Define typed interfaces for:
- GameState
- ScenarioConfig
- District
- HouseholdGroup
- Business
- Building
- RoadSegment
- UtilityNetwork
- PublicService
- Project
- Policy
- Budget
- EventInstance
- SimulationMetrics
- SaveGame

Use stable string IDs, not array indices, for entity identity. Avoid storing derived metrics when they can be computed safely from source state; if cached, document invalidation.

## 5. Simulation tick
Suggested sequence:
1. Apply scheduled policy changes.
2. Progress procurement/construction.
3. Calculate supply and service availability.
4. Update mobility and business productivity.
5. Update household essential costs and disposable income.
6. Calculate public revenue and operating costs.
7. Update trust/approval by district and household group.
8. Trigger eligible events using seeded randomness.
9. Update metrics and history.
10. Record an audit summary for the UI.

Make ordering explicit and testable. Consider whether a subsystem reads prior-tick or current-tick state.

## 6. State management
Zustand stores player-facing state: current simulation, selection, overlays, speed, modal, and save status. Domain functions should be pure where possible. Do not put complex formulas in React components.

## 7. Rendering
Use a clear angled/isometric-style 3D camera. The world should be legible at different zoom levels. Keep simulation entities separate from mesh objects through stable IDs. Use instancing or batching for repeated objects. Start with primitive shapes and original materials, then replace them with bespoke assets.

## 8. Save/load
Use versioned JSON:
- `schemaVersion`
- `gameVersion`
- scenario ID
- simulation tick
- random seed/state
- game state
- event history

Validate loaded saves. Include migration functions when schema changes. Save locally in the browser initially; provide export/import JSON as a fallback.

## 9. Performance
Target a stable 60 FPS on a reasonable midrange laptop for the small initial district, but measure rather than assume. Use low-poly assets, instancing, limited shadows, texture atlases, LOD or simplified distant objects, and avoid excessive React rerenders. Keep simulation tick rate independent from render rate.

## 10. Error handling
Show helpful feedback for invalid placements, insufficient funds, missing prerequisites, save failures, and corrupt save files. Never fail silently.

## 11. Code quality
No `any` unless justified and contained. Avoid giant components, magic numbers, duplicated formulas, hidden global state, and placeholder buttons without handlers. Add comments for non-obvious design decisions rather than narrating every line.
