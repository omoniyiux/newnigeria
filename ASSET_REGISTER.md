# Asset register

| Asset | Source | Author | Licence | Notes |
|---|---|---|---|---|
| All 3D building, vehicle, person, vegetation and prop models | Procedural code in `src/rendering/*` | Project (generated in code) | Project-owned | No external meshes |
| Ground textures (grass, rock, sand, laterite) | Canvas-painted at runtime, `src/rendering/textures.ts` | Project | Project-owned | Tileable, 512² |
| Sign and fabric atlas | Canvas-painted at runtime, `src/rendering/atlas.ts` | Project | Project-owned | Business names are generic composites |
| Character portraits | SVG in `src/ui/Portrait.tsx` | Project | Project-owned | Fictional characters |
| Icons | SVG paths in `src/ui/icons.tsx` | Project | Project-owned | |
| Sky | three.js `Sky` example (MIT) | three.js authors | MIT | |
| Font | Inter via Google Fonts | Rasmus Andersson | SIL OFL 1.1 | |
