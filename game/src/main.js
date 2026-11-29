// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over. On the title screen the two fighters spar on their own
// behind the panel — an attract mode that shows the game before a key is pressed.
//
// ?seed=N fixes the demo and screenshot scenes. ?shot=start|play|ko|win (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_PROJECTILE_CLASH, EVENT_SPECIAL, EVENT_TIMEOUT, PHASE_FIGHT } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createParticles } from './particles.js';
import { createAudio } from './audio.js';
import { createAutopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const particles = createParticles();
const audio = createAudio();

/** The screen the game is on; the getter below exposes it to tests and screenshots. */
let screen = SCREEN_TITLE;

/** Handle on window for tests and screenshots: the live game state, read-only. */
window.__game = { world, get screen() { return screen; } };

function runShot(name) {
  const scene = stageShot(name, world, particles, seed);
  screen = scene.screen;
  let painted = 0;
  const meta = { time: 6, shakeX: 0, shakeY: 0, muted: false };
  function paint() {
    renderer.draw(world.state, particles, scene.screen, meta);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const demoRandom = createRandom(seed);
  const demo1 = createAutopilot(demoRandom);
  const demo2 = createAutopilot(demoRandom);
  let accumulator = 0;
  let last = performance.now();
  let clock = 0;
  let shake = 0;
  let shakeX = 0;
  let shakeY = 0;
  let emberTimer = 0;
  let lastPhase = world.state.phase;
  let muted = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each KO.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    lastPhase = world.state.phase;
    screen = SCREEN_PLAY;
    announce('Round 1. Ember versus Glacier. Fight!');
  }

  function liveInputs() {
    return [
      { dir: input.p1.direction(), down: input.p1.down, presses: input.p1.takePresses() },
      { dir: input.p2.direction(), down: input.p2.down, presses: input.p2.takePresses() },
    ];
  }

  function demoInputs() {
    return [
      demo1.decide(world.state.fighters[0], world.state.fighters[1]),
      demo2.decide(world.state.fighters[1], world.state.fighters[0]),
    ];
  }

  function hitPoint() {
    const [a, b] = world.state.fighters;
    return { x: (a.x + b.x) / 2, y: FIELD.groundY - 128 };
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) {
      const at = hitPoint();
      particles.spark(at.x, at.y, '#ffe066', 14);
      audio.punch(false);
      shake = Math.max(shake, 5);
    }
    if (events & EVENT_BLOCK) {
      const at = hitPoint();
      particles.spark(at.x, at.y, '#9fd8ff', 8);
      audio.block();
      shake = Math.max(shake, 2);
    }
    if (events & EVENT_SPECIAL) {
      audio.special();
      const [a, b] = world.state.fighters;
      const thrower = world.state.projectiles.length > 0 ? world.state.projectiles[world.state.projectiles.length - 1].owner : a;
      void b;
      particles.dust(thrower.x + thrower.facing * 60, FIELD.groundY, 6);
    }
    if (events & EVENT_PROJECTILE_CLASH) {
      const at = hitPoint();
      particles.spark(at.x, FIELD.groundY - 128, '#dff6ff', 16);
      audio.clash();
    }
    if (events & EVENT_KO) {
      const loser = world.state.fighters.find((f) => f.hp <= 0);
      if (loser) particles.explosion(loser.x, FIELD.groundY - 120, loser.def.color);
      audio.ko();
      shake = 16;
      announce(`${world.state.winner ? world.state.winner.def.name : 'Nobody'} wins the round.`);
    }
    if (events & EVENT_TIMEOUT) {
      audio.bell();
      announce(world.state.winner ? `${world.state.winner.def.name} wins on time.` : 'Draw. Neither fighter ahead.');
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        audio.click();
        startMatch();
      }
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    const [in1, in2] = screen === SCREEN_TITLE ? demoInputs() : liveInputs();
    if (screen === SCREEN_TITLE) {
      // The attract mode never ends: when a demo bout ends, start a fresh one.
      const events = world.step(STEP, in1, in2);
      handleEvents(events);
      if (world.state.phase === 'over') world.reset();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, in1, in2);
    handleEvents(events);
    if (world.state.phase === PHASE_FIGHT && lastPhase !== PHASE_FIGHT) audio.bell();
    if (world.state.phase === 'over') screen = SCREEN_OVER;
    lastPhase = world.state.phase;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    clock += dt;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // Ambient embers drift up through the arena, and shake decays.
    emberTimer -= dt;
    if (emberTimer <= 0) {
      emberTimer = 0.12;
      particles.ember(40 + Math.random() * (FIELD.width - 80), FIELD.groundY - 10);
    }
    shake = Math.max(0, shake - dt * 26);
    shakeX = (Math.random() - 0.5) * shake;
    shakeY = (Math.random() - 0.5) * shake;
    particles.update(dt);
    for (const p of world.state.projectiles) particles.trail(p.x, p.y, p.def.color);
    renderer.draw(world.state, particles, screen, { time: clock, shakeX, shakeY, muted });
  }

  // Leaving the tab pauses a running game rather than letting the round run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Two players, one keyboard. Press Space or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
