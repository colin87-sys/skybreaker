// Core simulation constants, palette rules, realms, grabs, Breaker stunts, and rider loadouts.

export const DT = 1 / 60;
export const GRAVITY = 24.5;

export const PHYSICS = {
  baseMinSpeed: 24.0,
  cruiseSpeed: 36.8,
  tuckBonusSpeed: 6.8,
  boostBonusSpeed: 17.5,
  frenzyBonusSpeed: 21.5,
  maxSpeed: 62.0,
  kmhScale: 2.7,

  lateralSpeed: 25.0,
  lateralAccel: 8.5,
  airLateralControl: 9.5,

  baseOllieVel: 10.2,
  chargedPopVel: 14.2,
  lipPopBonus: 4.8,
  knucklePopBonus: 2.6,

  // Rotations (rad/s)
  spinRate: 6.8,      // ~390 deg/s base, scales up to ~560 deg/s with windup/cork
  spinChargedRate: 9.1,
  flipRate: 6.2,      // ~355 deg/s -> clean single/double/triple flips on big kickers
  corkRollRate: 5.4,
  autoLevelRate: 7.5, // Smooth auto-level assist when spin/flip released

  // Landing tolerances
  stompAngleRad: 0.34,   // ~19.5 deg from straight for STOMPED!
  cleanAngleRad: 0.88,   // ~50 deg forgiving arcade clean landing!
  stompEarlySec: 0.11,   // Released trick at least 0.11s before touchdown
  minScoreAirSec: 0.36,

  // Butter / snow press
  butterSpeedCost: 1.5,
  butterSpinRate: 5.8,

  // Rails
  railSnapDist: 2.35,
  railSnapHeight: 2.5,
  railMinSpeed: 34.0,
  railSpeedBoost: 3.5,
  railHopLateralVel: 15.5,
  railHopUpVel: 10.8,

  // Solar Aether-Wings
  wingMinAirHeight: 3.2,
  wingGravityScale: 0.27,
  wingLiftAccel: 9.5,
  wingForwardBoost: 6.5,
  wingMaxSecPerAir: 4.2,
  wingSlamVel: -22.0,

  // Adrenaline & Breaker Overdrive
  coilCount: 12,
  boostDrainPerSec: 0.22,
  trickMeterDivisor: 6200,
  maxMeterPerCombo: 0.62,
  shardMeterGain: 0.055,
  draftMeterPerSec: 0.085,
  breakerMinMeter: 0.45, // Can pull Signature Breaker tricks above 45% meter (or free in Frenzy)
  breakerHoldSec: 0.95,
  frenzyDurationSec: 18.0,

  // Combo timer
  comboTimeoutSec: 3.1,
  butterComboExtendSec: 3.1,

  // Bail & Reshred recovery
  bailDurationSec: 1.25,
  reshredMinSec: 0.22,
  reshredSpeedKeep: 0.78,
  bailSpeedKeep: 0.52,

  // Eclipse Surge (chaser)
  eclipseStartGap: 76.0,
  eclipseMaxGap: 140.0,
  eclipseBaseSpeed: 36.4,
  eclipseRampDist: 1200.0,
  eclipseRampGain: 8.8,
  eclipseLinearSlope: 0.0011,
};

export const BREAKER_WORD = ['B', 'R', 'E', 'A', 'K', 'E', 'R'];

export const GRABS = [
  { id: 'method', name: 'Method', basePts: 450, tweakName: 'Tweaked Method', hand: 'left', boardTilt: 0.65 },
  { id: 'indy', name: 'Indy', basePts: 400, tweakName: 'Stiffy Indy', hand: 'right', boardTilt: -0.35 },
  { id: 'stalefish', name: 'Stalefish', basePts: 440, tweakName: 'Boned Stalefish', hand: 'right', boardTilt: 0.45 },
  { id: 'tail', name: 'Tail Grab', basePts: 420, tweakName: 'Poked Tail', hand: 'right', boardTilt: -0.58 },
  { id: 'nose', name: 'Nose Grab', basePts: 420, tweakName: 'Rocket Nose', hand: 'left', boardTilt: 0.58 },
  { id: 'japan', name: 'Japan Air', basePts: 500, tweakName: 'Tweaked Japan', hand: 'left', boardTilt: 0.72 },
  { id: 'melon', name: 'Melon', basePts: 410, tweakName: 'Method Melon', hand: 'left', boardTilt: -0.42 },
  { id: 'crail', name: 'Crail', basePts: 480, tweakName: 'Crossed Crail', hand: 'right', boardTilt: 0.52 },
];

export const BREAKER_TRICKS = [
  { id: 'solar_halo', name: 'SOLAR HALO', pts: 3200, color: '#ffb703' },
  { id: 'valkyrie_spear', name: 'VALKYRIE SPEAR', pts: 3500, color: '#38bdf8' },
  { id: 'supernova_flip', name: 'SUPERNOVA FLIP', pts: 3800, color: '#fb8500' },
  { id: 'starfall_spin', name: 'STARFALL BREAKDANCE', pts: 3400, color: '#7dd3fc' },
  { id: 'comet_cross', name: 'COMET CHRIST AIR', pts: 3300, color: '#ffd166' },
  { id: 'astral_tornado', name: 'ASTRAL TORNADO', pts: 3700, color: '#06d6a0' },
];

export const GRIND_TYPES = [
  { id: '50-50', name: '50-50 Grind', ratePts: 520, yawOffset: 0.30, pitchOffset: 0 },
  { id: 'boardslide', name: 'Boardslide', ratePts: 680, yawOffset: Math.PI * 0.5, pitchOffset: 0 },
  { id: 'crooked', name: 'Crooked Grind', ratePts: 760, yawOffset: 0.42, pitchOffset: -0.22 },
  { id: 'nosegrind', name: 'Nosegrind', ratePts: 720, yawOffset: 0.22, pitchOffset: 0.28 },
];

// Four fantasy realms cycling every 900m (strictly zero purple-on-dark tropes!)
export const REALMS = [
  {
    id: 'sunforge',
    name: 'SUNFORGE SUMMIT',
    subtitle: 'Golden-Hour Glacier & Sun Monoliths',
    length: 900,
    skyTop: 0x0e4d8a,
    skyHorizon: 0x9bd6f4,
    fogColor: 0xcce8f8,
    sunColor: 0xfff5db,
    hemiSky: 0x90dbf4,
    hemiGround: 0x456990,
    snowLit: [0.99, 0.98, 0.96],
    snowShade: [0.55, 0.72, 0.90],
    rockColor: [0.27, 0.31, 0.38],
    accentHex: '#ffb703',
    treeStyle: 'golden_birch',
  },
  {
    id: 'cinder',
    name: 'CINDER CANYON',
    subtitle: 'Red-Rock Chasms & Thermal Geysers',
    length: 900,
    skyTop: 0x163c66,
    skyHorizon: 0xf6b47c,
    fogColor: 0xf2be91,
    sunColor: 0xffd699,
    hemiSky: 0xf4a261,
    hemiGround: 0x6b3220,
    snowLit: [0.99, 0.92, 0.84],
    snowShade: [0.68, 0.44, 0.34],
    rockColor: [0.72, 0.32, 0.16],
    accentHex: '#fb8500',
    treeStyle: 'canyon_pine',
  },
  {
    id: 'citadel',
    name: 'STARLIGHT CITADEL',
    subtitle: 'Sky Viaducts & Astral Grandstands',
    length: 900,
    skyTop: 0x071930,
    skyHorizon: 0x1f6fb2,
    fogColor: 0x1b5a91,
    sunColor: 0xdbf4ff,
    hemiSky: 0x56cfe1,
    hemiGround: 0x16324f,
    snowLit: [0.90, 0.96, 1.0],
    snowShade: [0.28, 0.50, 0.74],
    rockColor: [0.16, 0.25, 0.38],
    accentHex: '#38bdf8',
    treeStyle: 'crystal_obelisk',
  },
  {
    id: 'aurora',
    name: 'AURORA ABYSS',
    subtitle: 'Floating Glaciers & Emerald Sky-Sea',
    length: 900,
    skyTop: 0x062130,
    skyHorizon: 0x229ebc,
    fogColor: 0x1a758a,
    sunColor: 0xd8f3dc,
    hemiSky: 0x06d6a0,
    hemiGround: 0x103742,
    snowLit: [0.92, 0.99, 0.97],
    snowShade: [0.26, 0.58, 0.64],
    rockColor: [0.14, 0.26, 0.31],
    accentHex: '#06d6a0',
    treeStyle: 'glacier_spire',
  },
];

export const RIDER_LOADOUTS = [
  {
    id: 'sol_valkyrie',
    name: 'SOLAR VALKYRIE',
    boardName: 'Helios Twin-Tip',
    perk: '+8% Pop & Breaker Charge',
    jacket: 0xe63946, // Crisp alpine rescue red-orange (hue ~355°? Wait: keep danger 327-357 strictly obstacles! Use fiery vermilion-tangerine 0xf45d01, hue 22°!)
    jacketHex: 0xf35b04,
    pantsHex: 0xf1f5f9,
    scarfHex: 0xffb703,
    boardTopHex: 0xffb703,
    boardGlowHex: 0x38bdf8,
    popBonus: 1.06,
    spinBonus: 1.0,
    boostBonus: 1.0,
  },
  {
    id: 'glacier_ghost',
    name: 'GLACIER PHANTOM',
    boardName: 'Zero-Kelvin Blade',
    perk: '+8% Spin & Carve Bite',
    jacketHex: 0x0284c7,
    pantsHex: 0x0f172a,
    scarfHex: 0x7dd3fc,
    boardTopHex: 0x38bdf8,
    boardGlowHex: 0xffd166,
    popBonus: 1.0,
    spinBonus: 1.08,
    boostBonus: 1.0,
  },
  {
    id: 'cinder_ronin',
    name: 'CINDER DRIFTER',
    boardName: 'Magma Forge Deck',
    perk: '+8% Thruster Top Speed',
    jacketHex: 0xf59e0b,
    pantsHex: 0x1e293b,
    scarfHex: 0xfef08a,
    boardTopHex: 0xf97316,
    boardGlowHex: 0x06d6a0,
    popBonus: 1.0,
    spinBonus: 1.0,
    boostBonus: 1.07,
  },
  {
    id: 'emerald_storm',
    name: 'AURORA STRIKER',
    boardName: 'Borealis Wing-Deck',
    perk: '+15% Aether-Wing Lift',
    jacketHex: 0x059669,
    pantsHex: 0xf8fafc,
    scarfHex: 0x34d399,
    boardTopHex: 0x10b981,
    boardGlowHex: 0xffb703,
    popBonus: 1.03,
    spinBonus: 1.03,
    boostBonus: 1.03,
  },
];
