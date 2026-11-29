// One fighter: its body, its state machine and its moves. No drawing and no match
// rules here — the world decides hits, the renderer draws the pose this state
// machine reports. A fighter is always in exactly one state:
//
//   idle, walk, jump, crouch, attack, hit, block, ko, win
//
// An attack runs on its move's frame data (startup, active, recovery) from config;
// the world asks isAttackActive() during the active window and resolves the hit.
import { FIGHTER, MOVES } from './config.js';
import { PRESS_HEAVY, PRESS_JUMP, PRESS_KICK, PRESS_LIGHT, PRESS_SPECIAL } from './input.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_CROUCH = 'crouch';
export const STATE_ATTACK = 'attack';
export const STATE_HIT = 'hit';
export const STATE_BLOCK = 'block';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/** The two original fighters of Ember Clash. */
export const FIGHTER_DEFS = [
  {
    id: 'ember',
    name: 'EMBER',
    title: 'Flame of the Dawn Dojo',
    specialName: 'Ember Bolt',
    specialKey: 'ember',
    color: '#ff5a3c',
    dark: '#c22e1a',
    skin: '#f2b28c',
    cloth: '#ff8c42',
    belt: '#ffd23f',
    hair: '#ffcf3f',
  },
  {
    id: 'glacier',
    name: 'GLACIER',
    title: 'Blade of the Frozen Peak',
    specialName: 'Frost Lance',
    specialKey: 'glacier',
    color: '#37c8ff',
    dark: '#1565c0',
    skin: '#e8c39a',
    cloth: '#7dd8ff',
    belt: '#e8f6ff',
    hair: '#bfeaff',
  },
];

export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: 0, // feet; set by reset()
    vx: 0,
    vy: 0,
    facing,
    onGround: true,
    state: STATE_IDLE,
    stateT: 0,
    attackKey: null,
    attackT: 0,
    attackHitDone: false,
    hp: FIGHTER.maxHp,
    meter: 0,
    blocking: false,
    crouching: false,
    combo: 0,
    comboTimer: 0,
    hitsLanded: 0,
    damageDealt: 0,
    wins: 0,
    // Animation clock, always advancing, so idle and walk poses breathe.
    animT: Math.random() * 10,
  };
}

export function resetFighter(fighter, x, facing) {
  fighter.x = x;
  fighter.y = 0;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.onGround = true;
  fighter.state = STATE_IDLE;
  fighter.stateT = 0;
  fighter.attackKey = null;
  fighter.attackT = 0;
  fighter.attackHitDone = false;
  fighter.hp = FIGHTER.maxHp;
  fighter.meter = 0;
  fighter.blocking = false;
  fighter.crouching = false;
  fighter.combo = 0;
  fighter.comboTimer = 0;
  fighter.hitsLanded = 0;
  fighter.damageDealt = 0;
}

function startAttack(fighter, key) {
  fighter.state = STATE_ATTACK;
  fighter.stateT = 0;
  fighter.attackKey = key;
  fighter.attackT = 0;
  fighter.attackHitDone = false;
  fighter.vx = 0;
}

function startJump(fighter) {
  fighter.vy = -FIGHTER.jumpSpeed;
  fighter.onGround = false;
  fighter.state = STATE_JUMP;
  fighter.stateT = 0;
}

/**
 * One fixed step of one fighter. `input` is { dir, down, presses } for this
 * fighter; `canAct` is false during the round intro, the KO slow-motion and the
 * winner screen. Returns nothing; the world watches the fighter's state.
 */
export function stepFighter(fighter, input, canAct, dt, groundY) {
  fighter.animT += dt;
  fighter.stateT += dt;
  if (fighter.attackKey !== null) fighter.attackT += dt;
  if (fighter.comboTimer > 0) {
    fighter.comboTimer -= dt;
    if (fighter.comboTimer <= 0) fighter.combo = 0;
  }

  const busy = fighter.state === STATE_ATTACK || fighter.state === STATE_HIT
    || fighter.state === STATE_BLOCK || fighter.state === STATE_KO || fighter.state === STATE_WIN;

  // --- airborne: gravity, landing, and the air kick -------------------------
  if (!fighter.onGround) {
    fighter.vy += FIGHTER.gravity * dt;
    fighter.y += fighter.vy * dt;
    fighter.x += fighter.vx * dt;
    if (fighter.y >= groundY) {
      fighter.y = groundY;
      fighter.vy = 0;
      fighter.onGround = true;
      fighter.vx = 0;
      if (fighter.state === STATE_ATTACK && fighter.attackKey === 'airKick') {
        // Landing out of a dive kick: a short recovery on the ground.
        fighter.state = STATE_ATTACK;
        fighter.attackKey = 'airKick';
        fighter.attackT = MOVES.airKick.startup + MOVES.airKick.active;
      } else if (fighter.state === STATE_JUMP) {
        fighter.state = STATE_IDLE;
        fighter.stateT = 0;
      }
    } else if (canAct && !busy && (input.presses & PRESS_KICK)) {
      startAttack(fighter, 'airKick');
    }
    return null;
  }

  // --- grounded states that run their course on their own -------------------
  if (fighter.state === STATE_ATTACK) {
    const move = MOVES[fighter.attackKey];
    if (fighter.attackT >= move.startup + move.active + move.recovery) {
      fighter.state = STATE_IDLE;
      fighter.stateT = 0;
      fighter.attackKey = null;
    }
    return null;
  }
  if (fighter.state === STATE_HIT || fighter.state === STATE_BLOCK) {
    // The world sets stateT back to 0 and the stun length in stateLen.
    if (fighter.stateT >= (fighter.stateLen ?? 0.2)) {
      fighter.state = STATE_IDLE;
      fighter.stateT = 0;
    }
    fighter.x += fighter.vx * dt;
    fighter.vx *= Math.max(0, 1 - 8 * dt);
    return null;
  }
  if (fighter.state === STATE_KO || fighter.state === STATE_WIN) return null;

  // --- neutral: the fighter answers its player ------------------------------
  fighter.crouching = input.down;
  // Holding Away from the opponent guards; the world sets fighter.facing first.
  fighter.blocking = input.dir === -fighter.facing && !input.down;
  const guardCrouch = input.dir === -fighter.facing && input.down;
  fighter.blocking = fighter.blocking || guardCrouch;

  if (!canAct) {
    fighter.state = fighter.crouching ? STATE_CROUCH : STATE_IDLE;
    fighter.vx = 0;
    return null;
  }

  if (input.presses & PRESS_JUMP) {
    startJump(fighter);
    return null;
  }
  if (input.presses & PRESS_SPECIAL) {
    if (fighter.meter >= FIGHTER.specialCost) {
      fighter.meter -= FIGHTER.specialCost;
      startAttack(fighter, 'special');
      // The world spawns the projectile when the startup finishes.
    }
    // Not enough meter: a small shake of the head — nothing happens.
    return null;
  }
  if (input.presses & PRESS_LIGHT) { startAttack(fighter, 'jab'); return null; }
  if (input.presses & PRESS_HEAVY) { startAttack(fighter, input.down ? 'uppercut' : 'cross'); return null; }
  if (input.presses & PRESS_KICK) { startAttack(fighter, 'kick'); return null; }

  if (fighter.crouching) {
    fighter.state = STATE_CROUCH;
    fighter.vx = 0;
  } else if (input.dir !== 0) {
    fighter.state = STATE_WALK;
    fighter.vx = input.dir * FIGHTER.walkSpeed;
    fighter.x += fighter.vx * dt;
  } else {
    fighter.state = STATE_IDLE;
    fighter.vx = 0;
  }
  return null;
}

/** Is this fighter in the active window of an attack right now? */
export function attackIsActive(fighter) {
  if (fighter.state !== STATE_ATTACK || fighter.attackKey === null) return null;
  const move = MOVES[fighter.attackKey];
  if (fighter.attackKey === 'special') return null; // the projectile does the hitting
  if (fighter.attackT >= move.startup && fighter.attackT < move.startup + move.active) return move;
  return null;
}

/** The attack's progress 0..1 through startup+active+recovery, for the pose. */
export function attackProgress(fighter) {
  if (fighter.attackKey === null) return 0;
  const move = MOVES[fighter.attackKey];
  return Math.min(1, fighter.attackT / (move.startup + move.active + move.recovery));
}

/** Apply a landed blow. `opts` carries damage, push, pushDir (+1/-1, away from the
 *  attacker), hitstun, launch and blocked. */
export function applyHit(fighter, opts) {
  const blocked = opts.blocked === true;
  fighter.hp = Math.max(0, fighter.hp - opts.damage);
  fighter.attackKey = null;
  fighter.attackT = 0;
  fighter.attackHitDone = false;
  fighter.vx = opts.push * opts.pushDir;
  if (blocked) {
    fighter.state = STATE_BLOCK;
    fighter.stateLen = opts.stun;
  } else {
    fighter.state = STATE_HIT;
    fighter.stateLen = opts.stun;
  }
  fighter.stateT = 0;
  if (opts.launch > 0 && !blocked) {
    fighter.vy = -opts.launch;
    fighter.onGround = false;
    fighter.state = STATE_HIT;
  }
  if (fighter.hp <= 0) {
    fighter.state = STATE_KO;
    fighter.stateT = 0;
    fighter.vy = -260;
    fighter.onGround = false;
  }
}

/** The fighter won the round: strike a victory pose. */
export function setWinner(fighter) {
  fighter.state = STATE_WIN;
  fighter.stateT = 0;
  fighter.attackKey = null;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.onGround = true;
}
