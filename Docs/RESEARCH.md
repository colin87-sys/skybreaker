# SKYBREAKER — Reference Visual & Gameplay Research

All 14 reference screenshots below were fetched directly from official Steam media and gameplay captures and inspected frame-by-frame before writing a single line of simulation or rendering code. Zero copyrighted assets are copied into the repository; every observation is distilled into original game-feel, camera, HUD, and world-building rules for **SKYBREAKER**.

---

## 1. Riders Republic (`riders_republic_01.jpg` – `04.jpg`, Steam App `2290180`)

### Visual & HUD Observations
- **`riders_republic_01.jpg` (Bryce Canyon — Red-Rock Chasm Sprint, 62 KM/H)**:
  - Tight low chase camera offset slightly to the rider's left hip, pitching downward through towering sunlit terracotta canyon walls toward a hazy sunlit valley floor hundreds of meters below.
  - Directional radial motion blur / speed streaks stay restricted to the outer 20% periphery of the screen, keeping the rider and landing chute razor-sharp.
  - **HUD layout**: Top-left frameless white condensed score (`SCORE 1000 PTS` with subtle teal shadow); top-center thin compass bar (`BRYCE CANYON - PEAK-A-BOO CANYON`); bottom-right italicized bold speedometer (`62 KM/H`) stacked directly over a horizontal amber `SPRINT` boost bar.
- **`riders_republic_02.jpg` (Grand Teton — Deep Snow Carve, 72 KM/H)**:
  - Rider leans aggressively (~42° roll) into a high-speed carve; camera rolls ~12° with the turn rather than locking flat to the horizon, amplifying G-force sensation without inducing disorientation.
  - Deep blue-grey carved trench trails behind the board/skis while snow streaks radiate outward from the center focal point.
- **`riders_republic_03.jpg` (The Deck — Rail Combo Feed)**:
  - Mid-right trick stack uses clean, high-legibility horizontal gold/amber pills (`NEW! CROOKED (3m) / 5000 PTS`, `NEW! 5-0 (2m) / 3750 PTS`) with circular white `NEW!` badges, stacked above the live pending combo total (`9750 PTS`) and a `B O N U S +500 PTS` letter-chip badge.
  - Immediate visual payoff for **trick freshness** (doing distinct tricks instead of repeating one move).
- **`riders_republic_04.jpg` (Sequoia — 64-Rider Mass Race Chaos, 90 KM/H)**:
  - Multiple brightly colored riders fill the wide track simultaneously (`POSITION 09/64`), creating moving slalom gates, slipstream lines, and chaotic near-misses under warm dappled forest sunbeams and yellow course flags.

### Design Takeaways for SKYBREAKER
1. **Frameless Broadcast HUD + Stacking `NEW!` Trick Pills**: Keep the sky open; stack recent tricks in amber/cyan pills with `NEW!` freshness tags (+35% score bonus on fresh tricks, decay on repeats).
2. **Festival Pack Rivals (Mass Race Energy)**: Populate the mountain with 8 colorful rival shredders carving, jumping, and throwing tricks alongside the player—enabling **Slipstream Drafting** behind rivals and **Board-Bump / Near-Miss** adrenaline boosts.
3. **Instant Gear Transformation ("Aether-Wings")**: Capture *Riders Republic*'s signature mid-run sport-switch by letting players flare out solar **Aether-Wings** on colossal chasm launches to thread upper sky-rings onto elevated rail viaducts, then slam-stomp back onto their board.

---

## 2. Steep (`steep_01.jpg` – `04.jpg`, Steam App `460920`)

### Visual & Atmosphere Observations
- **`steep_01.jpg` (Inverted Grab Against Blinding Alpine Sun)**:
  - Low-angle camera frames an inverted grab in crisp high-contrast red jacket silhouette directly against a pale azure sky and blazing solar flare.
- **`steep_02.jpg` (Golden-Hour Canopy Glide Over Jagged Peaks)**:
  - Warm amber/gold low-angle sunlight rakes across jagged mountain ridges while cool slate-blue shadows fill the leeward faces and soft golden mist pools in the valleys below—instantly communicating monumental altitude.
- **`steep_03.jpg` (Backlit Powder Rooster-Tail Through Pines)**:
  - Deep carved snow trench with crisp shadow edges and sparkling backlit snow crystals kicking up around the edges; peripheral speed blur on passing snow-laden pines conveys raw velocity.
- **`steep_04.jpg` (Multi-Altitude Shared Mountain Airspace)**:
  - Three vertical layers in one frame: a snowboarder carving a steep couloir on the left kicking up powder spray, a wingsuiter diving overhead in the center sun-glare, and a glider sweeping wide on the right.

### Design Takeaways for SKYBREAKER
1. **Raking Golden-Hour / Dual-Tone Snow Lighting**: Never light snow flat white. Pair warm sunlit highlights (`#fff3dc` / `#ffd28a`) with crisp glacier-blue shadows (`#6b8fb8` / `#355070`) and layered distance mist so every ridge and landing ramp reads effortlessly at 130 KM/H.
2. **Verticality & Shared Sky**: Huge cliff drops reveal sunken valleys and floating sky-bridges far below, with updraft geysers and aerial rings occupying the upper airspace.

---

## 3. Shredders (`shredders_01.jpg` – `04.jpg`, Steam App `1874170`)

### Flow, Readability & Trick Style Observations
- **`shredders_01.jpg` & `02.jpg` (Monolithic Gap Transfers & Tweaked Grabs)**:
  - Clean architectural Brutalist/industrial ramps and gap structures frame the jump line; the rider's tucked knees, counter-rotated shoulders, and grabbed board edge read unmistakably from 20 meters back.
- **`shredders_03.jpg` (Step-Down Wooden Kickers Over Misty Valley)**:
  - Underside of the board + dark rider silhouette pop starkly against bright valley mist; step-down landing ramps match the parabolic jump arc so landings preserve forward momentum instead of slamming flat.
- **`shredders_04.jpg` (High Method Air Framed by Golden Foliage + Crisp Ground Shadow)**:
  - Bright golden-amber tree canopies against deep blue sky give natural height reference; a **sharp, dark projected shadow of the rider and board on the snow slope below** acts as an intuitive, zero-UI landing depth and alignment indicator.
- **Community & Review Research**:
  - Players praise *Shredders* for momentum conservation (tangent landings), **butters / knuckle-hucks** that chain lines smoothly, and **Reshred** (instant frustration-free recovery from a missed trick).

### Design Takeaways for SKYBREAKER
1. **Tangent Parabolic Landings**: Every kicker, step-down, and mega-ramp builds its landing slope tangent to the nominal launch arc so stomping a trick *accelerates* you rather than killing speed.
2. **Projected Ground Shadow + Stomp Ring**: Always project a crisp, high-contrast shadow + subtle landing target ring directly onto the snow beneath the airborne rider so height and touchdown timing feel tactile.
3. **Snow Presses / Butters & Instant "Reshred" Snap**: Nose/tail presses and 360 snow butters bridge combos across flat stretches, and bailing allows an instant **Reshred Tap** to snap back onto the board without ending the run.

---

## 4. SSX Tricky (`ssx_opentricky_07`, `11`, `14`, `ssx_tricky_yt_01`, `02`, `04`, `05`)

### Arcade Spectacle & Meter Loop Observations
- **`ssx_tricky_yt_01.jpg`, `04.jpg`, `05.jpg` (The Segmented Boost Spine & `TRICKY` Arc)**:
  - Right edge features a vertical rod stacked with 13 beveled hex-coils graded **Yellow (bottom) -> Orange (middle) -> Fiery Red (top)**, crowned by a glowing jewel and the arced letters `t-r-i-c-k-y`.
  - Above the airborne or grinding rider sits a bold slanted floating score pill (`16990` with giant yellow `X2` in `yt_01`; bright green `710` pill while rail-grinding in `yt_05`)—keeping combo feedback dead-center in peripheral vision.
- **`ssx_opentricky_07.jpg`, `11.jpg`, `yt_05.jpg` (In-World Wayfinding & Over-the-Top Stadiums)**:
  - Octagonal neon-cyan chevron signs (`>>`), stadium grandstands perched impossibly on alpine cliffs (`yt_05`), candy-striped boundary tubes (`11.jpg`), and long glowing board trails (`yt_01`, `yt_05`) turn a snowy mountain into an arcade pinball roller-coaster.
- **Core Loop Insight**:
  - Tricks = Boost = Survival & Speed. Filling the meter unlocks absurd **board-off Über tricks**; landing 6+ Über tricks spells the header word and ignites **unlimited boost frenzy** with adaptive breakbeat music!

### Design Takeaways for SKYBREAKER
1. **12-Coil Solar Adrenaline Spine + `B-R-E-A-K-E-R` Frenzy**: Tricks charge the 12-coil vertical spine; full charge unlocks **Signature Board-Off `BREAKER` Stunts** (`Solar Halo`, `Valkyrie Spear`, `Supernova Flip`, `Starfall Spin`, `Comet Cross`, `Astral Tornado`). Each landed Breaker stunt lights a letter of **`B-R-E-A-K-E-R`**—completing all 7 triggers **SOLAR SKYBREAKER FRENZY** (infinite boost, ×2 multiplier, golden comet trail, opened synth-breakbeat filter!).
2. **Every 8–12 Seconds a Signature Set Piece**: Never leave dead snow—alternate Mega Sun-Kickers, Triple Astral Rails, Dual High/Low Canyon Forks, Halfpipe Bowls, Geyser Chasm Wing-Glides, and Citadel Stadium Arches.
