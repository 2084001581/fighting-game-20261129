// The match: its rules and state, with no drawing and no browser in it. Two
// fighters, a 60-second round, a timer, projectiles, and the KO slow-motion.
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can play sounds and spawn particles without the world knowing about them.
import { BLOCK, FIELD, FIGHTER, METER, MOVES, PROJECTILES, ROUND_TIME, STEP } from './config.js';
import { FIGHTER_DEFS, applyHit, attackIsActive, createFighter, resetFighter, setWinner, stepFighter } from './fighter.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_KO = 'ko';
export const PHASE_OVER = 'over';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_SPECIAL = 8;
export const EVENT_TIMEOUT = 16;
export const EVENT_PROJECTILE_CLASH = 32;

const INTRO_SECONDS = 1.5;
const KO_SECONDS = 2.4;
/** The KO slow-motion: the world runs at this fraction of real time. */
const KO_TIME_SCALE = 0.3;
/** How far apart two bodies stand, centre to centre. */
const BODY_GAP = FIGHTER.halfWidth * 2 + 6;
const ARENA_LEFT = 70;
const ARENA_RIGHT = FIELD.width - 70;

function spawnProjectile(list, owner, def) {
  const spec = PROJECTILES[def.specialKey];
  list.push({
    x: owner.x + owner.facing * 62,
    y: FIELD.groundY - 128,
    vx: owner.facing * spec.speed,
    owner,
    def: spec,
    radius: spec.radius,
    damage: spec.damage,
    hitstun: spec.hitstun,
    life: 3,
    dead: false,
  });
}

export function createWorld() {
  const fighters = [
    createFighter(FIGHTER_DEFS[0], FIELD.width * 0.32, 1),
    createFighter(FIGHTER_DEFS[1], FIELD.width * 0.68, -1),
  ];
  fighters[0].y = FIELD.groundY;
  fighters[1].y = FIELD.groundY;
  const state = {
    fighters,
    projectiles: [],
    phase: PHASE_INTRO,
    phaseT: 0,
    timer: ROUND_TIME,
    hitstop: 0,
    timeScale: 1,
    winner: null,
    winReason: null,
    round: 1,
  };

  function reset() {
    resetFighter(fighters[0], FIELD.width * 0.32, 1);
    resetFighter(fighters[1], FIELD.width * 0.68, -1);
    fighters[0].y = FIELD.groundY;
    fighters[1].y = FIELD.groundY;
    state.projectiles.length = 0;
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.timer = ROUND_TIME;
    state.hitstop = 0;
    state.timeScale = 1;
    state.winner = null;
    state.winReason = null;
  }

  function faceEachOther() {
    const [a, b] = fighters;
    for (const [me, other] of [[a, b], [b, a]]) {
      if (me.onGround && (me.state === 'idle' || me.state === 'walk' || me.state === 'crouch')) {
        me.facing = other.x >= me.x ? 1 : -1;
      }
    }
  }

  function separateBodies() {
    const [a, b] = fighters;
    const dx = b.x - a.x;
    const overlap = BODY_GAP - Math.abs(dx);
    if (overlap > 0 && a.onGround && b.onGround) {
      const push = overlap / 2;
      const dir = dx >= 0 ? 1 : -1;
      a.x = Math.max(ARENA_LEFT, a.x - push * dir);
      b.x = Math.min(ARENA_RIGHT, b.x + push * dir);
    }
    for (const f of fighters) f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x));
  }

  /** Resolve one attacker's active window against the other fighter. */
  function resolveAttack(attacker, target) {
    const move = attackIsActive(attacker);
    if (move === null || attacker.attackHitDone) return 0;
    const dx = target.x - attacker.x;
    const inFront = Math.sign(dx) === attacker.facing || dx === 0;
    if (!inFront) return 0;
    const reach = move.range + FIGHTER.halfWidth;
    if (Math.abs(dx) > reach) return 0;
    // A ground move cannot catch a high jumper; an uppercut can.
    const dy = Math.abs(attacker.y - target.y);
    const airMove = attacker.attackKey === 'airKick' || attacker.attackKey === 'uppercut';
    if (!target.onGround && !airMove) return 0;
    if (!attacker.onGround && attacker.attackKey !== 'airKick') return 0;
    if (dy > 170) return 0;

    attacker.attackHitDone = true;
    const pushDir = attacker.facing;
    const blocked = target.blocking && target.onGround && target.facing === -attacker.facing;
    if (blocked) {
      applyHit(target, { damage: BLOCK.chip, push: BLOCK.push, pushDir, stun: BLOCK.stun, launch: 0, blocked: true });
      attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + METER.onBlock);
      state.hitstop = 0.03;
      return EVENT_BLOCK;
    }
    applyHit(target, { damage: move.damage, push: move.push, pushDir, stun: move.hitstun, launch: move.launch, blocked: false });
    attacker.combo += 1;
    attacker.comboTimer = 1.2;
    attacker.hitsLanded += 1;
    attacker.damageDealt += move.damage;
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + METER.onHitDealt);
    target.meter = Math.min(FIGHTER.maxMeter, target.meter + METER.onHitTaken);
    state.hitstop = move.hitstop;
    return EVENT_HIT;
  }

  function resolveProjectileHit(proj, target) {
    if (proj.dead) return 0;
    const dx = Math.abs(target.x - proj.x);
    if (dx > proj.radius + FIGHTER.halfWidth) return 0;
    const chestY = target.y - 128;
    if (Math.abs(proj.y - chestY) > 95) return 0;
    proj.dead = true;
    const pushDir = Math.sign(proj.vx);
    const blocked = target.blocking && target.onGround && target.facing === -pushDir;
    if (blocked) {
      applyHit(target, { damage: BLOCK.chip, push: BLOCK.push, pushDir, stun: BLOCK.stun, launch: 0, blocked: true });
      return EVENT_BLOCK;
    }
    applyHit(target, { damage: proj.damage, push: 200, pushDir, stun: proj.hitstun, launch: 0, blocked: false });
    proj.owner.combo += 1;
    proj.owner.comboTimer = 1.2;
    proj.owner.hitsLanded += 1;
    proj.owner.damageDealt += proj.damage;
    proj.owner.meter = Math.min(FIGHTER.maxMeter, proj.owner.meter + METER.onHitDealt);
    target.meter = Math.min(FIGHTER.maxMeter, target.meter + METER.onHitTaken);
    state.hitstop = 0.06;
    return EVENT_HIT;
  }

  function endRoundByKo(loserIndex) {
    const winner = fighters[1 - loserIndex];
    state.winner = winner;
    state.winReason = 'ko';
    state.phase = PHASE_KO;
    state.phaseT = 0;
    state.timeScale = KO_TIME_SCALE;
    winner.wins += 1;
    return EVENT_KO;
  }

  function endRoundByTime() {
    const [a, b] = fighters;
    state.phase = PHASE_OVER;
    state.phaseT = 0;
    state.winReason = 'time';
    if (a.hp === b.hp) {
      state.winner = null;
    } else {
      state.winner = a.hp > b.hp ? a : b;
      state.winner.wins += 1;
      setWinner(state.winner);
    }
    return EVENT_TIMEOUT;
  }

  /**
   * One fixed step. `in1`/`in2` are { dir, down, presses } for each fighter.
   * During hitstop the world freezes and returns no events.
   */
  function step(dt, in1, in2) {
    let events = 0;
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return events;
    }
    const scaled = dt * state.timeScale;
    state.phaseT += dt;

    if (state.phase === PHASE_INTRO) {
      stepFighter(fighters[0], in1, false, scaled, FIELD.groundY);
      stepFighter(fighters[1], in2, false, scaled, FIELD.groundY);
      if (state.phaseT >= INTRO_SECONDS) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
      }
      return events;
    }

    if (state.phase === PHASE_KO) {
      // The loser keeps falling in slow motion; the winner holds the pose.
      stepFighter(fighters[0], in1, false, scaled, FIELD.groundY);
      stepFighter(fighters[1], in2, false, scaled, FIELD.groundY);
      if (state.phaseT >= KO_SECONDS) {
        state.phase = PHASE_OVER;
        state.phaseT = 0;
        state.timeScale = 1;
        if (state.winner) setWinner(state.winner);
      }
      return events;
    }

    if (state.phase === PHASE_OVER) return events;

    // PHASE_FIGHT
    state.timer -= scaled;
    faceEachOther();
    stepFighter(fighters[0], in1, true, scaled, FIELD.groundY);
    stepFighter(fighters[1], in2, true, scaled, FIELD.groundY);
    // A special throws its projectile the moment its startup finishes.
    for (let i = 0; i < 2; i += 1) {
      const f = fighters[i];
      if (f.state === 'attack' && f.attackKey === 'special' && !f.attackHitDone && f.attackT >= MOVES.special.startup) {
        f.attackHitDone = true;
        spawnProjectile(state.projectiles, f, FIGHTER_DEFS[i]);
        events |= EVENT_SPECIAL;
      }
    }
    separateBodies();

    events |= resolveAttack(fighters[0], fighters[1]);
    events |= resolveAttack(fighters[1], fighters[0]);

    for (const proj of state.projectiles) {
      if (proj.dead) continue;
      proj.x += proj.vx * scaled;
      proj.life -= scaled;
      if (proj.x < 20 || proj.x > FIELD.width - 20 || proj.life <= 0) {
        proj.dead = true;
        continue;
      }
      const target = proj.owner === fighters[0] ? fighters[1] : fighters[0];
      events |= resolveProjectileHit(proj, target);
    }
    // Two projectiles meeting in the air cancel each other out.
    const alive = state.projectiles.filter((p) => !p.dead);
    for (let i = 0; i < alive.length; i += 1) {
      for (let j = i + 1; j < alive.length; j += 1) {
        if (alive[i].owner !== alive[j].owner && Math.abs(alive[i].x - alive[j].x) < 36) {
          alive[i].dead = true;
          alive[j].dead = true;
          events |= EVENT_PROJECTILE_CLASH;
        }
      }
    }
    state.projectiles = state.projectiles.filter((p) => !p.dead);

    if (fighters[0].hp <= 0) events |= endRoundByKo(0);
    else if (fighters[1].hp <= 0) events |= endRoundByKo(1);
    else if (state.timer <= 0) {
      state.timer = 0;
      events |= endRoundByTime();
    }
    return events;
  }

  reset();
  return { state, reset, step };
}

// Re-exported for the main loop's convenience.
export { STEP };
