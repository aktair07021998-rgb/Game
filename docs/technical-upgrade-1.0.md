# Technical Upgrade 1.0 — Map Infrastructure
Status: experimental branch only. Stable develop 0.0.32 remains unchanged.

## Architecture
Resource Builder (offline, optional manifest) → Asset Core → Scheduler → Storage/Cache → Worker → decoded memory cache → LOD/Streaming/Preload → existing Canvas map and WebGL tile renderer.
Performance Core reports measured queue depth, cache hits, loaded bytes, timings, and failure counts to GameMonitor. No fabricated FPS or system CPU/GPU metrics.

| Component | Contract |
|---|---|
| Asset Core | versioned resource keys, manifest lookup, single-flight loading |
| Storage Core | IndexedDB, bounded by actual blob bytes and count, failure fallback |
| Cache Core 2.0 | disk LRU plus decoded RAM LRU, no stale palette mixing |
| Scheduler Core | one queue, visible before base/prefetch, maximum four concurrent tasks |
| Memory Core | byte budgets, eviction of least recently used assets, no disposal while drawing |
| LOD Core | viewport tile selection, parent fallback, prefetch one level ahead |
| Streaming Core | incremental completion, no full-map blocking |
| Preload Core | bounded neighbor and next-zoom predictions, lower priority |
| Worker Core | fetch/decode optional worker, CPU fallback when unavailable |
| Performance Core | actual load/cache timings and counts |
| Resource Builder | prepare local DEM shaded raster packs and manifest offline, bounded zooms; separate from deployment |

## Compatibility
Keep world.js camera/projection/country selection/administrative layers intact. Browser fallback stays usable if WebGL, IndexedDB, worker or external assets fail. No synchronous whole-world high-resolution generation. Browser storage may be evicted by the OS. Geographic sources and cache revision are part of the asset identity. Region overlays are not migrated until base terrain is stable.

## Stages and acceptance
0. Backup + inventory (complete).
1. Shared resource contracts, scheduler, disk/RAM budgets (implemented in this commit).
2. Integration of terrain, LOD and preloading (next commit).
3. Worker and offline builder (next commit).
4. Verification: cold/warm runs, offline cached region, quick pan/zoom, cache eviction, storage denied, WebGL context loss, phone Safari and desktop; compare measured times against 0.0.32. Do not merge before manual acceptance. No claim of zero latency for uncached areas.
