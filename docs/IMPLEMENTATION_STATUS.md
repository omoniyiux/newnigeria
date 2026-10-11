# Implementation Status

_Last updated: 2026-10-11._

## Current milestone
Milestones 0–6 are complete, and Milestone 7 (Larger Lagos) is in progress. Real geography, transport landmarks, road building, private development, residents and interiors are done.

## How to run
```
npm install
npm run dev        # http://localhost:5199  (add ?play to skip the title screen)
npm test           # Vitest unit tests (simulation, events, demands, save/load)
npm run smoke      # Playwright browser smoke tests (uses your installed Chrome)
npm run build      # typecheck + production bundle in dist/
```

## Completed and playable
- [x] **Repository audit, foundation** (Vite + React 19 + TypeScript strict, three.js via React Three Fiber, Zustand, Vitest, Playwright).
- [x] **World.** One compact, fictionalised map built from real Lagos areas: **Surulere, Yaba, Lekki Phase 1, Apapa, Oshodi and Makoko**. Across the lagoon sits the Lagos Island / Ikoyi / Victoria Island skyline, reached by a long lagoon bridge in the style of Third Mainland Bridge. Ikorodu Road heads out towards Maryland and Ikeja. Real street names include Herbert Macaulay Way, Bode Thomas Street, Admiralty Way and Wharf Road. Geography is compressed into one playable map; see DECISIONS.
- [x] **About 940 inherited buildings across 33 original procedural model types.** Face-me-I-face-you rooms, bungalows, duplexes with tanks, walk-ups, shops with flats above, estate houses, towers, stilt houses with canoes, shop rows with signboards, kiosks, filling stations, Oshodi market, warehouses, factory, container terminal, schools, clinics, health posts, church, mosque, LCDA secretariat, police division, transformers, substation, solar mini-grid, bus stops, motor park with danfos, water towers, affordable housing and vacant plots.
- [x] **Rendering.**
  - Texture-splatted terrain (grass, rock, sand, laterite), escarpments, lagoon and ocean water shader with depth colour and shore foam, and a physical sky.
  - Soft shadows with sun from the back-left, distance haze, and a colour grade with tilt-shift.
  - Smooth-shaded trees and palms, mangroves, tufts and flowers. Vegetation is chunked so off-screen trees are culled.
  - Peri-urban houses and farm plots on the outskirts.
  - Power poles with sagging wires, street lights (only where funded), parked cars, billboards, ships and canoes.
- [x] **Ambient life driven by simulation.**
  - Traffic (cars, yellow danfos, BRT buses, kekes, okadas, trucks) drives on the right and queues at junctions. Vehicle count follows simulated road demand, speed follows district congestion, and okadas disappear under the okada ban.
  - Pedestrians walk on pavements and crowd the market, bus stops and motor park.
- [x] **Camera.** Pan (WASD, arrows, left-drag), rotate (Q/E, right-drag), tilt, zoom to cursor and focus-on-building.
- [x] **Selection and inspection.** Hover tooltips, building and street inspector with condition, facts, diagnosed problems, responsible tier, interventions, and a one-year trend.
- [x] **Simulation kernel.** Deterministic, seeded, weekly ticks independent of frame rate. It models:
  - Budget ledger with credit line, debt service and fiscal crisis.
  - Power supply, demand and network condition.
  - BPR congestion and transit share.
  - Housing crowding, rent and the rent burden.
  - Jobs and incomes.
  - Clinic and school access.
  - Flood risk, business health, trust by district × income group, induced demand and infrastructure decay versus maintenance.
- [x] **Nigerian everyday-governance systems.**
  - Agbero extortion and police checkpoint harassment are tracked per district. They raise fares, hurt business and erode trust and safety.
  - Estimated electricity billing applies until prepaid meters are installed.
  - Two-years-upfront rent applies unless the tenancy law is enforced.
  - The okada ban improves high-income trust and safety but lengthens low-income commutes and costs jobs.
- [x] **Build and policy loop.**
  - 20 projects with cost, cost share, jurisdiction (local, state, DisCo partnership, federal), procurement and construction time, running costs, disruption, uncertainty, leakage and benefit factor. Placement validation covers roads, water, occupied homes (no displacement), road access and the main-road rule for bus stops.
  - 9 policies with projected weekly fiscal impact: levy rate, service budget, maintenance, procurement reform, fare support, police accountability, cashless park levies, tenancy law and okada ban.
- [x] **Construction visuals.** Hoarding, scaffolding and rotating tower cranes; new buildings rise as works progress; district works zones with cones and excavators; works overlay.
- [x] **Events.** 15 data-driven events with choices, costs and delayed effects: heavy rain and flood relief, bus operators, procurement audit and leaked audit, fuel scarcity, transformer failure, waterfront developer offer, service strike, market women, town hall, agbero clash, viral checkpoint video, omo onile land grabbers, and landlord backlash.
- [x] **Faction demands, Tropico-style.** Ten requests from fictional Lagos figures (Iyaloja of Oshodi, Baálẹ̀ of Makoko, truck owners, tenants, residents, youth hub, drivers' union, DPO, fish smokers). Each has an original portrait, an acceptance window, a deadline, a choice of reward, and penalties for discarding or failing. Faction standing is tracked across eight groups.
- [x] **Overlays.** Power, traffic, housing, services, income, flood, trust and works. Each has a legend and district value labels, so colour is never the only cue.
- [x] **UI.** Parchment administration-file panels, gold medal buttons, resource pill, stat strip, ribbon goals, round time controls, bottom tile toolbar, and 11 panels: Overview, Build, Policies, Budget, People, Services, Mobility, Utilities, Projects, Demands and news, Audit.
- [x] **Scenario.** "Lagos Transformation" (208-week term, 6 objectives) and Sandbox. Includes an 8-step tutorial, the alternate-history disclosure on the title screen, and an end-of-term scorecard with a narrative recap built from actual game events.
- [x] **Save and load.** Versioned JSON (schema 2), 3 slots plus autosave every 13 weeks, export and import, validation, a v1→v2 migration, and clear errors for corrupt or newer saves.

## Added in Milestone 7 (so far)
- **Real Lagos geography (compressed).** Mainland districts sit next to their real neighbours: Surulere, Yaba, Akoka (UNILAG), Apapa, Ebute Metta (Oyingbo Market, Iddo Motor Park) and Makoko on the lagoon shore.
  - Lagos Island lies south-east across the harbour, with Ikoyi east of it, Victoria Island south (with Bar Beach and Eko Atlantic) and the Lekki peninsula running east.
  - Third Mainland Bridge runs from Oworonshoki down the lagoon past Makoko to Lagos Island, with a Yaba ramp. Eko Bridge and the Lekki–Ikoyi Link Bridge (cable-stayed) are in place. Third Mainland north, Third Mainland south and Eko Bridge carry traffic.
  - Labels name Ikeja, Maryland, Oshodi, Mushin, Ikorodu (across the lagoon) and Murtala Muhammed Airport.
- **Transport.** BRT median stations with pedestrian footbridges on Herbert Macaulay Way. An elevated rail viaduct over Murtala Muhammed Way, with Yaba and Ebute Metta Junction stations and two trains shuttling to Lagos Island. An airport at Ikeja with a runway, terminal, control tower and planes taking off.
- **Go-slow.** Car-following queues, congestion-driven junction holds, about twice as many vehicles, and larger danfos, kekes and okadas.
- **Police checkpoints and agberos on the roads.** Their number per district follows simulated harassment and extortion, so policies visibly clear them. Vehicles stop at checkpoints.
- **Realistic people.** A smooth human figure kit with heads, hair, arms, hands and shoes, at real proportions. Outfits include shirt and trousers, agbada, buba with wrapper and gele, jeans with braids, school uniform, police uniform and agbero singlet. Figures have walking and idle animation.
- **Build roads.** Drag from a street across empty land or vacant plots, priced per segment and delivered through the normal works process.
- **Build homes and businesses.** Bungalows, duplexes, blocks of flats, bukas, bars and lounges, company offices, hotels, shopping malls and factories. New homes attract households.
- **Lagosians.** Ten fictional residents whose weeks come from their district's simulated conditions: NEPA outages and generator fuel, estimated billing, agbero levies, checkpoint "roger", go-slow hours, two-years-upfront rent, floods, owambes, phone snatching, clinic queues, fuel queues, jobs won and lost, and okada impoundment. They appear in the People panel and as street-news alerts.
- **Look inside.** An interior 3D view for homes, clinics, schools, shops and bars, offices and police stations. Light, fans, generators, queues, class sizes, customers and staff all follow the simulation.
- **Illustrated icons** on the toolbar.
- **Tropico-style visual pass:**
  - Lighting and colour: soft shadows, gentle bloom, warm grade with aerial haze, sun-faded roof colours, warm dusty roads and pavements.
  - Coast and terrain: rocky sea cliffs with strata and boulders along the outer coast, wider white beaches, brighter shallow water.
  - Vista opening camera, more street trees, and grass and flowers in lots.
- **Roads no longer look cut:** dead-end stubs are pruned, outer roads are draped densely over the hills, and bridge decks are continuous. Bridges, rail and island streets keep a clear corridor, so nothing is built on them.
- **Farmland and farmers.** 17 farms on the outskirts, with maize, cassava, yam mounds, plantain and tilled fields, thatched farmsteads with produce stores, and farmers hoeing and walking the rows.
- **Food price index.** Driven by checkpoint extortion on produce trucks, road condition and fuel scarcity, it feeds every household's essentials. Includes a farmers' cooperative request and a farmers faction. Save migration now fills in new factions.
- **Save schema 3**, with v1→v2→v3 migrations.

## Tests (actual results on 2026-10-11)
- `npx tsc -p tsconfig.json --noEmit` passes with no errors.
- `npm test` passes **44/44** unit tests (now also residents, schema 2→3 migration, road building and new homes), covering budget identity and invariants, power and mobility monotonicity, project lifecycle and prerequisites, events, demands, extortion policies, save round-trip, schema migration, corrupt and newer saves, and a full 208-week run with no NaNs.
- `npm run smoke` passes **6/6** Playwright tests in Chrome: boot and render, time controls, inspector, build and placement, save/load, events and demands.
- `npm run build` succeeds (about 1.5 MB JS, 431 kB gzipped).

## Performance (measured, not guessed)
- Apple M1, Claude desktop browser pane (about 673×814 CSS px, DPR 1.5), Medium quality: about 30–45 fps depending on zoom.
- Headless Chrome at 1440×900: about 25–36 fps.
- The first load takes 8–18 s, mostly shader compilation on ANGLE/Metal. A loading screen covers it.

## Known limitations and bugs
- **Visual fidelity.** All models are procedural low/mid-poly geometry made in code. There are no artist-made meshes or photographic textures, so close-ups look stylised compared with commercial games that use hand-modelled assets.
- The map is a grid city. Roads are axis-aligned inside the district; only the bridge and outer roads curve.
- Pedestrians and vehicles do not avoid each other; they only queue at junctions.
- Draw calls are high (about 800). Merging static meshes per district would help.
- Weather shows rain and floods but no day/night cycle.
- Faction standing is mostly informational. Only police standing feeds back into harassment.
- The okada ban effect applies to whole districts, not specific roads.

## Next steps
- Curved road network and player-built roads.
- More districts (Ikeja, Maryland, Ikorodu, Lagos Island) with inter-district commuting.
- Mesh merging and LODs for 60 fps.
- Day/night with street lights that matter.
- Richer citizen agents.
