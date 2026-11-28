# SKYBREAKER Decisions

Every architectural and design decision, newest last. IDs use prefix **SB-** to stay completely separate from Dragon Drift (`D-`) and Mythshred (`M-`).
Status words: implemented / agent-verified / pending owner review.

## SB-001 — Standalone Branch-Off Architecture (`antigravity/skybreaker`, `skybreaker/`)
- **Ask:** Research real screenshots from *Riders Republic*, *Steep*, *Shredders*, and *SSX Tricky*, and autonomously build our own arcade, high-octane fantasy endless runner with tricks and over-the-top jumps as a clean branch-off (not Dragon Drift).
- **Decision:** Isolated inside `skybreaker/` on branch `antigravity/skybreaker` from `main` so zero existing repository files are modified. Pure ES modules (`src/sim/`, `src/render/`, `src/ui/`), deterministic 60 Hz simulation without Three.js/DOM, and Three.js r160 vendored locally (`vendor/three.module.min.js`) so both modular serving and single-file standalone `.html` bundling work 100% offline with zero CSP/CDN issues.
- **Status:** implemented, agent-verified.

## SB-002 — Dual-Form Boarding + "Solar Aether-Wings" Chasm Glides
- **Why:** Combining *SSX Tricky* + *Shredders* with *Riders Republic* + *Steep* pointed to a clear differentiator: ~88% pure snow/canyon boarding (edge carving, snow butters, rail transfers, huge kicker corks & grabs) fused with *Riders Republic*'s thrilling mid-air gear transformation—letting players flare Solar Aether-Wings on colossal chasm drops to thread floating Celestial Sky-Hoops onto elevated Sky-Bridge viaducts.
- **Status:** implemented, agent-verified (`tests/sim.test.mjs` Test 2 & Test 4), pending owner review.

## SB-003 — 12-Coil Adrenaline Spine, `B-R-E-A-K-E-R` Frenzy, Freshness Pills & `MAX CHAIN ×20` Cash-In
- **Decision:** Tricks fill a 12-coil vertical Adrenaline Spine (*SSX Tricky*) while stacking `NEW!` freshness pills (*Riders Republic*). Above 45% charge, big airs unlock 6 detached-board Signature `BREAKER` Über stunts; each landed Breaker lights one letter of `B-R-E-A-K-E-R`, igniting 18s of **SOLAR SKYBREAKER FRENZY** (unlimited boost, ×2 score, opened 168 BPM breakbeat filter). Combos reaching `×20` (≥8 tricks) trigger an automatic `MAX CHAIN ×20 CASH-IN! (+2,500)` so long lines bank thrilling rewards mid-run.
- **Status:** implemented, agent-verified, pending owner review.

## SB-004 — 60 FPS Instanced Rendering & Fresh-Context Visual Review Overhaul (v2 -> v5)
- **Found (telemetry + independent fresh-context visual review):**
  1. Initial chunk prop meshes cost 426 WebGL draw calls; batching all boundary posts, caps, rail struts, tree trunks, birch crowns, canyon pines, and monoliths into 7 global `InstancedMesh` pools + 1 merged 2-layer snow-capped mountain ring cut in-run draw calls to **99–110 draws** (`3` textures total).
  2. Fresh-context reviewer graded v2 `3.6 / 10` due to `GL_POINTS` square particles, trail sky-curtain wraparound, distant high-up air camera, horizon chunk gap, `#000000` unlit back-faces, and portrait HUD collisions.
  3. Rebuilding soft radial particle sprites, break-safe (`>2.2m`) tapered RGBA twin edge ribbons, grounded snow carve tracks, 16-chunk (`672m`) mountain reach + Sea of Valley Clouds, camera-side rim/fill lighting, punchy low-angle big-air camera (`~4.9m`), soft radial ground shadow, connected pelvis grab poses, and stacked portrait HUD raised the independent fresh-context score to **`8.1 / 10`** in v4, followed by v5 fixes for live Breaker combo points, non-truncating mobile pill points, sideways rail stance, and hip-connected Method grabs.
- **Status:** implemented, agent-verified, pending owner review.
