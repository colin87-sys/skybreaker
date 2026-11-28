# SKYBREAKER

An original high-octane fantasy endless arcade boarding & sky-glide game built from the ground up as a standalone branch-off (`antigravity/skybreaker`), distilling reference research from **SSX Tricky**, **Riders Republic**, **Steep**, and **Shredders**.

Status: implemented and agent-verified (6/6 deterministic sim tests, automated WebGL screenshot staging across desktop & phone portrait, independent fresh-context visual review); pending owner review.

## Quick Play & Builds

### 1. Local Static Server (Zero Build Step Needed)
```bash
npx http-server ./skybreaker -p 8085
```
Open `http://localhost:8085` on desktop or phone. Zero external CDN dependencies—Three.js r160 (`vendor/three.module.min.js`, MIT) is vendored locally and all textures, meshes, and audio are generated procedurally.

### 2. Self-Contained Single-File HTML Build
```bash
node skybreaker/tools/build_standalone.mjs
```
Produces `skybreaker/dist/skybreaker_standalone.html` (~750 KB, 100% offline, zero network requests).

## Automated Checks
```bash
node --test skybreaker/tests/sim.test.mjs
python3 skybreaker/tools/stage_shots.py
```

## Controls

| Move | Desktop Keyboard | Mobile / Touch |
|---|---|---|
| **Carve & Bank** | `A / D` or `← / →` | Linear thumb drag anywhere |
| **Charge Pop / Ollie** | Hold `Space` (or `S/↓`), release on glowing lip | Flick UP (or tap on lip) |
| **Snow Butter (Extend Combo)** | Hold `W / ↑` on snow (+ spin) | Drag UP & hold on snow |
| **Spins, Flips & Corks** | `←/→` Spin, `↑/↓` Flip, Diagonal = Cork; release early to **STOMP!** | Drag in air; release before landing |
| **Grabs & Tweaks** | `J` Method, `K` Indy, `L` Stalefish, `I` Tail (hold >0.45s = `TWEAKED!`) | Hold screen quadrant or `GRAB` pad |
| **★ BREAKER Signature Stunt** | `F` in big air (≥45% Thruster or Frenzy) | Tap golden `BREAKER` pad |
| **Solar Aether-Wings** | Hold `E` in high air over chasms to thread Sky-Hoops | Hold `WINGS` pad in high air |
| **Solar Thrusters Boost** | Hold `Shift` | 2nd finger anywhere or `BOOST` pad |
| **Rail Grind & Gap Transfer** | `←/→ + Space` to transfer rails; `J/K` switch grind | Flick sideways on rail; tap to switch |
| **Reshred Snap Recovery** | Tap `Space` during wipeout | Tap screen during wipeout |

## Licences & Third-Party Code
- **Three.js r160** (`vendor/three.module.min.js`): MIT Licence (`vendor/THREE_LICENSE.txt`).
- **Paid Generation Calls**: $0.00 (all 3D geometry, procedural textures, and 168 BPM WebAudio synthesis are 100% code-built).
