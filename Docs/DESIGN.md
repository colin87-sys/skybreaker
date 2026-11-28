# SKYBREAKER — Game Design & Architecture Specification

**Genre**: High-Octane Fantasy Endless Arcade Boarding & Sky-Glide Runner  
**References Distilled**: *SSX Tricky* (segmented boost spine, board-off Über stunts, stadium spectacle) × *Riders Republic* (festival pack chaos, `NEW!` trick pills, mid-air wing switch) × *Steep* (golden-hour alpine scale, backlit snow spray) × *Shredders* (tweaked grab silhouettes, tangent landings, snow butters, Reshred recovery).  
**Branch-Off Rule**: Standalone codebase under `skybreaker/` on branch `antigravity/skybreaker`—completely independent from Dragon Drift and existing root files.

---

## 1. Core Loop: Style Fuels Speed, Speed Outruns the Eclipse

1. **The Shattered Sunpeaks & The Eclipse Surge**:
   - You shred endlessly down a colossal celestial mountain range fracturing behind you in a towering **Eclipse Surge** storm-wall (`gap` in meters = tension gauge).
   - **8 Rival Festival Shredders** carve, hit kickers, and race alongside you (`1st / 9` live pack rank). Drafting in a rival's slipstream (`< 14 m` behind, `< 2.2 m` lateral) grants **Slipstream Rush** (+speed & Adrenaline trickle); shoulder-bumping past a rival awards **`RIVAL CHECK! +1,500`**.
2. **Adrenaline Spine & `B-R-E-A-K-E-R` Overdrive**:
   - **Tricks -> Adrenaline**: Spins, flips, corks, tweaked grabs, butters, rail grinds, and sky-hoops charge a **12-coil vertical Adrenaline Spine** (Gold -> Amber -> Solar Blaze).
   - **Adrenaline -> Thruster Boost**: Holding Boost fires twin board thrusters (+38% top speed, FOV punch, peripheral speed streaks) to widen your lead on the Eclipse Surge and launch higher off kickers.
   - **Overdrive & `B-R-E-A-K-E-R` Letters**: Reaching 100% Adrenaline (or ≥75% charge) unlocks **Board-Off `BREAKER` Signature Stunts** in big air. Landing a Breaker stunt lights one letter of **`B-R-E-A-K-E-R`**. Lighting all 7 letters triggers **20 seconds of SOLAR SKYBREAKER FRENZY** (unlimited thruster boost, double combo multiplier, golden comet ribbons, high-energy synth lead).
3. **Forgiving Arcade Flow ("Reshred Snap")**:
   - Landing mid-flip or sideways triggers a 1.15s tumble rather than ending the run. Tapping Jump/Touch during the tumble triggers an instant **`RESHRED SNAP!`** spring-back onto the board at 75% speed so momentum and fun never stall.

---

## 2. Seamless Dual-Form Fantasy Gameplay (88% Board / 12% Aether-Wings)

- **Rune-Board Form (Default)**:
  - Responsive edge-carving with deep snow trenches, crouch-pop windups on glowing lips, nose/tail butter presses on flat snow to hold combo chains, magnetic sky-rail grinds with sideways `RAIL GAP!` transfers, and banked canyon wallrides.
- **Solar Aether-Wings (Big-Air / Chasm Option)**:
  - When airborne ≥ 3.5 m above the slope (especially over **Colossal Chasm Mega-Ramps**), holding **Wings (`E` / `Hold Space in High Air` / Touch `WINGS` pad)** flares out translucent golden-cyan solar wings—trading rapid board flips for high-speed forward glide, lift control, and steering through floating **Celestial Boost Hoops** (`RING BURST! +2,500` + instant +25% Adrenaline + upward thermal kick) to reach elevated **High-Line Sky Bridges**!
  - Releasing Wings (or pressing Crouch/Stomp) folds the wings with a **`SKY SLAM!`** dive back onto the rune-board.

---

## 3. Controls (Desktop Keyboard & Mobile One-Thumb + Quick Pads)

| Context | Desktop Keyboard | Mobile / Touch |
|---|---|---|
| **Carve Left / Right** | `A` / `D` or `←` / `→` | Drag thumb horizontally anywhere on screen (linear, zero deadzone) |
| **Crouch / Charge Pop** | Hold `Space` or `S` / `↓`, release at lip | Flick UP to pop/jump; drag DOWN to tuck |
| **Butter / Snow Press** | Hold `W` / `↑` on snow (+ `←`/`→` for Butter Spin) | Drag UP & hold on snow |
| **Air Spins / Flips / Corks** | `←`/`→` Spin, `↑`/`↓` Flip, Diagonal = Cork/Rodeo | Drag in air (horizontal = spin, vertical = flip, diagonal = cork) |
| **Grabs & Tweaks (8 Grabs)** | `J` (Method), `K` (Indy), `L` (Stalefish), `I` (Tail) — or `1`–`4` / `Q`,`Z`,`C`,`V` (hold >0.45s = `TWEAKED!`) | Tap/hold screen quadrants in air or tap `GRAB` pad |
| **Signature `BREAKER` Stunt** | `F` or `B` (or `Shift + Grab`) when Adrenaline ≥ 50% | Tap glowing `BREAKER` pad in air |
| **Aether-Wings Glide** | Hold `E` (or re-hold `Space` at apex) | Hold `WINGS` pad in high air |
| **Thruster Boost** | Hold `Shift` | Hold 2nd finger anywhere or `BOOST` thumb pad |
| **Rail Transfers & Grind Switch** | `←`/`→` + `Space` to transfer rails; `J`/`K` to switch grind (`50-50`, `Crooked`, `Boardslide`, `Nosegrind`) | Flick left/right on rail to transfer; tap to switch grind |

---

## 4. Four Endless Fantasy Realms (Cycling Every 900 m with Smooth Atmospheric Blend)

1. **Sunforge Summit (`0 – 900 m`)**: Blazing golden-hour alpine snow, turquoise glacier crevasses, golden spirit-birches, monolithic sun-gates, wide rolling kickers.
2. **Cinder Canyon (`900 – 1,800 m`)**: Towering terracotta & obsidian mesa walls, glowing magma geyser vents (thermal updrafts!), narrow speed chutes, dual high/low mesa forks.
3. **Starlight Citadel (`1,800 – 2,700 m`)**: Sweeping celestial marble viaducts, cheering lantern grandstands, triple parallel astral rails, firework lip launches, octagonal `>>` portals.
4. **Aurora Abyss (`2,700 – 3,600 m`, then loops at higher intensity)**: Shattered floating glacier islands over an emerald-gold sea of clouds, massive 5-second cliff drops, sky-hoop chains, crystal hazard spires.

---

## 5. Palette & 60 FPS Performance Discipline

- **Strict Palette**:
  - **Solar Gold / Amber (`#ffb703`, `#fb8500`)**: Overdrive, `NEW!` trick pills, jump lips, Breaker letters.
  - **Glacier Cyan / Sky (`#38bdf8`, `#7dd3fc`)**: Clean flow, speed gates, rail energy, Aether-Wings.
  - **Deep Obsidian Slate (`#0b1320`, `#132238`)**: Crisp HUD shadows & night/abyss contrast (zero purple-on-dark tropes).
  - **Danger Crimson-Magenta (`#ff2b6a` — Hue 340°)**: Reserved **exclusively** for hazard rocks/spires, Eclipse Surge warnings, and bail alerts.
- **60 FPS Budget**:
  - Deterministic 60 Hz `src/sim/` with zero Three.js/DOM imports.
  - Chunked terrain geometry (pooled vertex buffers), `InstancedMesh` for trees/monoliths/posts/grandstands, pre-allocated ring buffers for particles and board trails (zero per-frame allocations in `render()`), and a live **Quality Preset** (`Ultra` / `Balanced` / `60 FPS Fast`) + optional FPS & draw-call HUD readout.
