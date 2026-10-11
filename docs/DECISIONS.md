# Architecture and Product Decisions

Record dated decisions here.

## Initial assumptions
- [2026-10-11] Build a small Lagos district vertical slice before expanding to the whole city or country.
- [2026-10-11] Use an original visual identity inspired by the broad city-builder genre; do not clone proprietary game assets or exact UI.
- [2026-10-11] Keep the Peter Obi presidency premise clearly labeled as alternate-history fiction and configurable.
- [2026-10-11] Use aggregate household groups first for simulation performance and legibility.
- [2026-10-11] Simulation rules must be testable independently of rendering.

## Open questions
- Target platform after browser prototype: desktop browser, downloadable PC build, or both?
- Desired balance between city-builder strategy and third-person street-level exploration?
- Which real Lagos district should inform the fictionalized first map, if any?

## Decisions made during implementation
- [2026-10-11] **Stack.** Vite 8, React 19, TypeScript strict, three.js r186 via React Three Fiber 9, Zustand 5, Vitest 5, Playwright using the system Chrome. Drei was skipped to save disk space; the camera rig and helpers are custom.
- [2026-10-11] **Simulation is pure and deterministic.** `tick(state) → state` uses a seeded mulberry32 RNG whose state lives in the save. Tick order is policy phase-in → projects → infrastructure decay → metrics → slow social state (business, skills, extortion, trust, population, rents) → budget → modifiers → events and demands → metrics, history and objectives.
- [2026-10-11] **Calibration.** Inherited transformer, clinic, school and road capacities are calibrated at world generation to target starting service levels. State and federal transfers are calibrated so the inherited budget starts roughly balanced. All values are game abstractions (see `src/game/config/balance.ts`).
- [2026-10-11] **Real place names (user request).** Districts use real Lagos area names (Surulere, Yaba, Lekki Phase 1, Apapa, Oshodi, Makoko) and real street names, but the layout compresses geography into one map and is not survey-accurate. Businesses, officials and characters are fictional composites; titles such as Iyaloja, Baálẹ̀ and DPO describe common roles, not real office holders. No real organisation is accused of wrongdoing; extortion and harassment are modelled as systemic problems.
- [2026-10-11] **Presentation (user request for a Tropico-like look).** The game follows genre conventions: angled 3D camera, warm sunlit palette, parchment panels, a bottom tool tray, ribbon objectives and demand cards with portraits. All art, icons, portraits, models and UI are original code; no Tropico assets, text, icons or layouts were copied. The panels use Nigerian identity cues (indigo adire-style binder spine, green-white accents).
- [2026-10-11] **No displacement by default.** New projects use vacant plots only. The developer-offer event is the one path to displacement, and it carries explicit consequences.
- [2026-10-11] **Performance.** DPR capped at 1.5, shadow maps at 1024–2048, vegetation chunked into ~190-unit tiles with shadows only near the district, and ambient occlusion only on High quality at half resolution. The physical-sky environment map is kept at low intensity, otherwise it fills every cast shadow.
