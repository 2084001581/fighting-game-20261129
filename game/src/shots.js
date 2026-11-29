// The screenshot scenes behind ?shot=start|play|ko|win. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot that makes
// both fighters walk in, trade blows, block and throw specials — so the frame
// is what a real match looks like, and the same seed always gives the same
// frame. Hit sparks are spawned where the blows land, as the live game does.
import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_HIT, EVENT_KO, PHASE_KO, PHASE_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** One autopilot brain: re-decides what its fighter does a few times a second. */
export function createAutopilot(random) {
  return {
    timer: 0,
    dir: 0,
    down: false,
    press: 0,
    decide(me, other) {
      this.timer -= STEP;
      if (this.timer > 0) {
        const press = this.press;
        this.press = 0;
        return { dir: this.dir, down: this.down, presses: press };
      }
      this.timer = 0.12 + random() * 0.16;
      this.press = 0;
      this.down = false;
      const dx = other.x - me.x;
      const dist = Math.abs(dx);
      const toward = dx >= 0 ? 1 : -1;
      const away = -toward;
      const busy = me.state === 'attack' || me.state === 'hit' || me.state === 'block' || me.state === 'ko';
      if (busy || me.state === 'win') {
        this.dir = 0;
        return { dir: 0, down: false, presses: 0 };
      }
      // Guard when the rival is winding up a blow.
      if (other.state === 'attack' && dist < 220 && random() < 0.4) {
        this.dir = away;
        return { dir: away, down: false, presses: 0 };
      }
      if (dist > 240) {
        this.dir = toward;
        if (random() < 0.12) this.press = 1; // jump in (PRESS_JUMP)
        else if (random() < 0.1) this.down = true;
        return { dir: this.dir, down: this.down, presses: this.press };
      }
      if (dist > 165) {
        this.dir = toward;
        if (random() < 0.2) this.press = 1;
        return { dir: this.dir, down: false, presses: this.press };
      }
      // In range: pick a move. Uppercut (crouch + heavy) if the rival is airborne.
      this.dir = 0;
      const roll = random();
      if (!other.onGround && roll < 0.4) { this.down = true; this.press = 4; }
      else if (me.meter >= 50 && roll < 0.22) this.press = 16; // special
      else if (roll < 0.38) this.press = 2; // light
      else if (roll < 0.62) this.press = 4; // heavy
      else if (roll < 0.82) this.press = 8; // kick
      else if (roll < 0.9) { this.dir = away; } // step back and guard
      else this.down = true; // duck
      return { dir: this.dir, down: this.down, presses: this.press };
    },
  };
}

/** Run the world forward with two autopilots, spawning sparks where blows land. */
function simulate(world, particles, ai1, ai2, seconds, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  let lastHitStep = -1;
  for (let i = 0; i < steps; i += 1) {
    const in1 = ai1.decide(world.state.fighters[0], world.state.fighters[1]);
    const in2 = ai2.decide(world.state.fighters[1], world.state.fighters[0]);
    const events = world.step(STEP, in1, in2);
    if (events & EVENT_HIT) {
      lastHitStep = i;
      const [a, b] = world.state.fighters;
      particles.spark((a.x + b.x) / 2, FIELD.groundY - 130, '#ffe066', 12);
    }
    if (events & EVENT_KO) {
      const loser = world.state.fighters.find((f) => f.hp <= 0);
      if (loser) particles.explosion(loser.x, FIELD.groundY - 120, loser.def.color);
    }
    if (stopWhen && stopWhen(world.state, i)) return { stopped: true, step: i, lastHitStep };
    particles.update(STEP);
  }
  return { stopped: false, step: steps, lastHitStep };
}

/**
 * Set `world` (and `particles`) to the named scene and return the screen to
 * draw over it. Any other name stages the title scene. Every pass replays
 * from the same seed, so a staged frame is reproducible.
 */
export function stageShot(name, world, particles, seed) {
  const fresh = () => {
    const random = createRandom(seed);
    world.reset();
    particles.clear();
    return [createAutopilot(random), createAutopilot(random)];
  };
  if (name === 'play') {
    // First pass: find a step where a blow lands late in the bout; second pass:
    // replay exactly to just after it, so the frame shows the hit itself.
    let [ai1, ai2] = fresh();
    const first = simulate(world, particles, ai1, ai2, 24, (s) => s.fighters[0].hp < 78 && s.fighters[1].hp < 82);
    let targetStep = first.lastHitStep;
    if (targetStep < 0) targetStep = first.step;
    [ai1, ai2] = fresh();
    const second = simulate(world, particles, ai1, ai2, (targetStep + 5) * STEP, null);
    void second;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'ko') {
    const [ai1, ai2] = fresh();
    // Soften Glacier up first so the bout ends in a KO inside the window.
    world.state.fighters[1].hp = 14;
    simulate(world, particles, ai1, ai2, 30, (s) => s.phase === PHASE_KO && s.phaseT > 0.55);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'win') {
    const [ai1, ai2] = fresh();
    world.state.fighters[1].hp = 14;
    simulate(world, particles, ai1, ai2, 40, (s) => s.phase === PHASE_OVER);
    return { screen: SCREEN_OVER };
  }
  // start: the title screen, with a demo bout sparring behind the panel.
  const [ai1, ai2] = fresh();
  simulate(world, particles, ai1, ai2, 7, null);
  return { screen: SCREEN_TITLE };
}
