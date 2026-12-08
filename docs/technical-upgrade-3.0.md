# Technical Upgrade 3.0 — Seamless World
Baseline 0.0.49-tu2.1: code 3ea699e0251f8d0c3353856c228f45b13efccc28; published preview and 80 verified WebP tiles c2465382b40b948a35698ba73da0c74a3b936b45. Separate backups for both. Stable root 0.0.32 stays unchanged.
## Stages
0 Backup and baseline.
1 World Asset Builder: deterministic bounded shards, WebP payload with offset/length/SHA-256 index, actual renderer palette, completeness checks. Trial: 16 LOD4 tiles, not a global pack. Legacy TU2.1 builder unchanged.
2 Offline Storage Core / Cache Core 4.0: quota checks, persistent storage request, OPFS where supported, IndexedDB fallback; installed packs separate from eviction cache; atomic staged installation and verification.
3 Texture Atlas Core / Resource Pack Manager 3.0: indexed local shard reads, versioned catalog, manifest integrity, resumable downloads, explicit coverage, uninstall/recovery; no unbounded in-memory archive.
4 Loading Core 2.0 / Offline Mode: verify installed coverage before claiming offline readiness; strict no network terrain mode, fallback to available parent, clear incomplete coverage.
5 Streaming Core 3.0 / LOD Core 3.0: local-first, visible-first, bounded decode and request lifetime; load neighboring/parent/child LOD, avoid churn.
6 GPU Texture Core / Zoom Transition Core 2.0: prototype separate GPU rendering path, bounded decoded cache, preserve parent until child ready, reverse transition; Canvas fallback.
7 Benchmark Core 3.0: tile-ready latency, local/network bytes, visible coverage, missed frames, zoom transition stability, quota and pack metrics.
8 Integration: build global LOD2–4 first; expand to 5–6 only after measured cost/coverage. Test actual offline via blocked requests, fresh/warm, mobile/desktop, zoom 1–256x, partial/corrupt pack, quota failures, root unchanged. Scale to higher LOD via regional shards, avoid promising full world LOD11 in browser.
## Constraints
Full square tile pyramid LOD2–11: 5,592,400 tiles; ~59 GiB if 11,354 bytes per tile, uncertain at high zoom; decoded RGBA ~1.33 TiB. Ocean exclusion requires reliable geographic coverage and explicit ocean fallback; no exclusion in stage 1. Browser storage quota/persistence, upstream data licensing and bulk-fetch capacity need verification before mass generation. Shards production side 16 (max 256 tiles); trial side 4. Catalog must fix side per level; shard ID alone not interchangeable across side values. GPU path and offline installer not implemented yet. No promise of zero decode latency or guaranteed persistence. Strict offline completion must be verified, not inferred from cache hit rates.
