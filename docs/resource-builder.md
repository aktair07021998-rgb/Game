# Resource Builder
Run python tools/build_resources.py --max-zoom 2 (requires Pillow).
Outputs local original DEM tiles and assets/terrain/manifest.json. This version
prepares DEM, not pre-rendered shaded textures. The game checks the manifest,
then uses external DEM as fallback. No asset pack has been built or deployed.
Maximum global level is deliberately capped at 4 (336 tiles from Z2–Z4).
Do not generate or commit a large global high-detail pack without a storage budget.
