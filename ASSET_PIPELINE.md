# Asset Pipeline and Licensing

## 1. Asset policy
Use original models/textures or assets with a verified license compatible with the intended distribution. Never rip models, textures, sounds, UI or maps from Tropico 6 or another commercial game.

## 2. Prototype asset order
1. Primitive meshes for terrain, roads, blocks and buildings.
2. Distinct low-poly building silhouettes.
3. Original palette/material system.
4. Simple vehicle and pedestrian representations.
5. Contextual props and vegetation.
6. Refined meshes, textures, animation and audio.

## 3. Asset manifest
Maintain a manifest with:
- asset ID
- filename
- asset type
- author/source
- license
- attribution requirement
- intended use
- polygon/texture budget
- replacement status

## 4. Performance
- Reuse geometry and materials.
- Instance repeated props.
- Avoid huge textures and unnecessary transparency.
- Use low-cost shadows and limit dynamic lights.
- Use level of detail or simplified representations at distance.
- Keep an eye on draw calls and memory.

## 5. Geographic data and references
Record source URLs, access dates, license, attribution and any transformations for open map/geographic data. Do not assume that publicly viewable data is free to redistribute.
