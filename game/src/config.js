// Every tuning number and colour in one place. The arena is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.

export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One round, 60 seconds on the clock, decides the match. */
export const ROUND_TIME = 60;

export const FIGHTER = {
  /** Height of a standing fighter, feet to head. */
  height: 196,
  /** Half-width used for body collision and for keeping fighters apart. */
  halfWidth: 34,
  walkSpeed: 270,
  jumpSpeed: 860,
  gravity: 2500,
  maxHp: 100,
  maxMeter: 100,
  specialCost: 50,
};

/**
 * Frame data for every move. Times are seconds; range is the horizontal reach in
 * pixels from the attacker's centre; push is the knockback in pixels per second.
 * Distinct reach and recovery per move is what makes the match-up learnable.
 */
export const MOVES = {
  jab:       { name: 'Jab',        startup: 0.07, active: 0.06, recovery: 0.13, range: 108, damage: 4,  push: 90,  hitstun: 0.26, hitstop: 0.05, air: false, launch: 0 },
  cross:     { name: 'Cross',      startup: 0.15, active: 0.08, recovery: 0.24, range: 128, damage: 8,  push: 190, hitstun: 0.38, hitstop: 0.07, air: false, launch: 0 },
  kick:      { name: 'Roundhouse', startup: 0.19, active: 0.10, recovery: 0.30, range: 158, damage: 10, push: 260, hitstun: 0.44, hitstop: 0.08, air: false, launch: 0 },
  uppercut:  { name: 'Uppercut',   startup: 0.13, active: 0.10, recovery: 0.34, range: 112, damage: 12, push: 150, hitstun: 0.50, hitstop: 0.09, air: false, launch: 640 },
  airKick:   { name: 'Dive Kick',  startup: 0.05, active: 0.40, recovery: 0.10, range: 118, damage: 8,  push: 200, hitstun: 0.36, hitstop: 0.07, air: true,  launch: 0 },
  special:   { name: 'Special',    startup: 0.24, active: 0.06, recovery: 0.30, range: 0,   damage: 0,  push: 0,   hitstun: 0,    hitstop: 0,    air: false, launch: 0 },
};

/** The projectile each fighter's special throws. */
export const PROJECTILES = {
  ember:   { speed: 540, damage: 14, radius: 20, hitstun: 0.5, color: '#ff7a2f', core: '#ffd23f' },
  glacier: { speed: 720, damage: 9,  radius: 15, hitstun: 0.4, color: '#4fd8ff', core: '#dff6ff' },
};

/** Meter gained per event. */
export const METER = { onHitDealt: 9, onHitTaken: 6, onBlock: 5, onWhiff: 0 };

/** Chip damage and stun when a blow lands on a guard. */
export const BLOCK = { chip: 1, stun: 0.20, push: 120 };

export const PALETTE = {
  backdrop: '#0d0716',
  skyTop: '#1c0f38',
  skyMid: '#4a1e52',
  skyLow: '#a83c2e',
  sun: '#ffb347',
  sunCore: '#ffe9a8',
  mountainFar: '#2a1745',
  mountainNear: '#1d0f33',
  floorTop: '#3a2b4d',
  floor: '#241a33',
  floorLine: '#ff7a2f',
  panel: '#160d24',
  panelEdge: '#ff7a2f',
  text: '#f5eefc',
  muted: '#b9a8cc',
  gold: '#ffd23f',
  timer: '#f5eefc',
  p1: '#ff5a3c',
  p1Dark: '#c22e1a',
  p1Skin: '#f2b28c',
  p1Cloth: '#ff8c42',
  p2: '#37c8ff',
  p2Dark: '#1565c0',
  p2Skin: '#e8c39a',
  p2Cloth: '#7dd8ff',
  spark: '#ffe066',
  hpFull: '#ffd23f',
  hpLow: '#ff3b30',
  meter: '#37c8ff',
  ko: '#ff3b30',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
