// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 arena is scaled to fit the window and centred. Fighters are drawn
// from procedural poses — two original silhouettes, Ember and Glacier — never
// copied art. Flat shapes, thick round limbs, canvas text for the HUD.
import { FIELD, FONT, PALETTE } from './config.js';
import { MOVES } from './config.js';
import { attackProgress } from './fighter.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_KO, PHASE_OVER } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const WHITE = { skin: '#ffffff', cloth: '#ffffff', dark: '#ffffff', hair: '#ffffff', belt: '#ffffff', accent: '#ffffff' };

function limb(ctx, x1, y1, x2, y2, x3, y3, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.stroke();
}

function ball(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function star(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function text(ctx, value, x, y, size, color, align, weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function outlinedText(ctx, value, x, y, size, color, outline, align, weight = '900') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(3, size / 12);
  ctx.strokeStyle = outline;
  ctx.lineJoin = 'round';
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  // ---- the stage: a dusk dojo under a low sun --------------------------------
  function drawStage(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);

    // Low sun with a halo.
    const glow = ctx.createRadialGradient(640, 330, 10, 640, 330, 260);
    glow.addColorStop(0, 'rgba(255, 233, 168, 0.85)');
    glow.addColorStop(0.35, 'rgba(255, 179, 71, 0.45)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(340, 30, 600, 600);
    ball(ctx, 640, 330, 74, PALETTE.sun);
    ball(ctx, 640, 330, 58, PALETTE.sunCore);

    // Mountain ridges.
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, 470);
    ctx.lineTo(180, 330); ctx.lineTo(330, 440); ctx.lineTo(520, 350);
    ctx.lineTo(700, 452); ctx.lineTo(880, 340); ctx.lineTo(1060, 448);
    ctx.lineTo(1220, 372); ctx.lineTo(1280, 420); ctx.lineTo(1280, 620);
    ctx.lineTo(0, 620);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, 540);
    ctx.lineTo(150, 470); ctx.lineTo(300, 530); ctx.lineTo(470, 462);
    ctx.lineTo(640, 540); ctx.lineTo(830, 470); ctx.lineTo(1000, 536);
    ctx.lineTo(1150, 480); ctx.lineTo(1280, 530); ctx.lineTo(1280, 620);
    ctx.lineTo(0, 620);
    ctx.closePath();
    ctx.fill();

    // The old gate at the back of the arena.
    ctx.fillStyle = '#160b26';
    ctx.fillRect(596, 396, 18, 150);
    ctx.fillRect(668, 396, 18, 150);
    ctx.fillRect(566, 372, 148, 16);
    ctx.fillRect(582, 348, 116, 14);
    ctx.fillRect(628, 318, 24, 32);
    ball(ctx, 640, 310, 12, '#160b26');
    // Paper lanterns hanging from the gate, warm and lit.
    for (const lx of [560, 720]) {
      const flicker = 0.85 + Math.sin(time * 5 + lx) * 0.15;
      const lg = ctx.createRadialGradient(lx, 430, 2, lx, 430, 26);
      lg.addColorStop(0, `rgba(255, 190, 90, ${0.55 * flicker})`);
      lg.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(lx - 26, 404, 52, 52);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.ellipse(lx, 430, 9, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#160b26';
      ctx.fillRect(lx - 9, 416, 18, 3);
      ctx.fillRect(lx - 9, 441, 18, 3);
    }

    // The stone floor.
    const floor = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
    floor.addColorStop(0, PALETTE.floorTop);
    floor.addColorStop(1, PALETTE.floor);
    ctx.fillStyle = floor;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 2;
    for (const vx of [320, 640, 960]) {
      ctx.beginPath();
      ctx.moveTo(vx, FIELD.groundY);
      ctx.lineTo(vx + (vx - 640) * 0.55, FIELD.height);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, 672);
    ctx.lineTo(FIELD.width, 672);
    ctx.stroke();
    // The glowing edge of the arena.
    ctx.fillStyle = PALETTE.floorLine;
    ctx.fillRect(0, FIELD.groundY - 2, FIELD.width, 4);
    ctx.fillStyle = 'rgba(255, 122, 47, 0.25)';
    ctx.fillRect(0, FIELD.groundY + 2, FIELD.width, 10);

    // Braziers at both ends, flames flickering.
    for (const bx of [86, 1194]) {
      ctx.fillStyle = '#160b26';
      ctx.fillRect(bx - 4, FIELD.groundY + 8, 8, 52);
      ctx.beginPath();
      ctx.moveTo(bx - 22, FIELD.groundY + 10);
      ctx.lineTo(bx + 22, FIELD.groundY + 10);
      ctx.lineTo(bx + 12, FIELD.groundY + 26);
      ctx.lineTo(bx - 12, FIELD.groundY + 26);
      ctx.closePath();
      ctx.fill();
      const fl = 1 + Math.sin(time * 9 + bx) * 0.18 + Math.sin(time * 23 + bx * 2) * 0.08;
      const fg = ctx.createRadialGradient(bx, FIELD.groundY - 8, 2, bx, FIELD.groundY - 8, 42);
      fg.addColorStop(0, 'rgba(255, 210, 63, 0.9)');
      fg.addColorStop(0.5, 'rgba(255, 122, 47, 0.45)');
      fg.addColorStop(1, 'rgba(255, 122, 47, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(bx - 42, FIELD.groundY - 50, 84, 84);
      ctx.fillStyle = '#ff7a2f';
      ctx.beginPath();
      ctx.moveTo(bx - 10, FIELD.groundY + 8);
      ctx.quadraticCurveTo(bx - 14 * fl, FIELD.groundY - 22 * fl, bx, FIELD.groundY - 30 * fl);
      ctx.quadraticCurveTo(bx + 14 * fl, FIELD.groundY - 22 * fl, bx + 10, FIELD.groundY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(bx - 5, FIELD.groundY + 8);
      ctx.quadraticCurveTo(bx - 7 * fl, FIELD.groundY - 10 * fl, bx, FIELD.groundY - 16 * fl);
      ctx.quadraticCurveTo(bx + 7 * fl, FIELD.groundY - 10 * fl, bx + 5, FIELD.groundY + 8);
      ctx.closePath();
      ctx.fill();
    }
  }

  // ---- one fighter, from its pose --------------------------------------------
  function drawFighter(f, time) {
    const def = f.def;
    const flash = f.state === 'hit' && f.stateT < 0.12;
    const c = flash ? WHITE : { skin: def.skin, cloth: def.cloth, dark: def.dark, hair: def.hair, belt: def.belt, accent: def.color };

    // Soft shadow on the floor.
    const airH = Math.max(0, FIELD.groundY - f.y);
    const shadowScale = Math.max(0.45, 1 - airH / 500);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(f.x, FIELD.groundY + 8, 58 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1);

    if (f.state === 'ko') {
      // Lying flat, dizzy stars circling the head.
      limb(ctx, -46, -14, -8, -12, 26, -10, 30, c.cloth);
      ball(ctx, -58, -14, 15, c.skin);
      limb(ctx, 22, -10, 44, -4, 62, -2, 12, c.dark);
      limb(ctx, 22, -12, 40, -18, 56, -14, 12, c.dark);
      ball(ctx, 62, -2, 7, c.dark);
      ball(ctx, 56, -14, 7, c.dark);
      limb(ctx, -30, -12, -14, -26, 2, -24, 10, c.skin);
      ball(ctx, 2, -24, 7, c.skin);
      for (let i = 0; i < 3; i += 1) {
        const a = time * 2.4 + (i * Math.PI * 2) / 3;
        star(ctx, -58 + Math.cos(a) * 26, -40 + Math.sin(a) * 8, 5, PALETTE.gold);
      }
      ctx.restore();
      return;
    }

    const crouch = f.state === 'crouch' ? 1 : 0;
    // Holding Away guards even before any blow lands: show the guard pose.
    const guarding = f.blocking && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch');
    const bob = f.state === 'idle' ? Math.sin(f.animT * 3.2) * 2.5 : 0;
    const hipY = -96 + bob * 0.3 - crouch * 24;
    const shoulderY = hipY - 52 + crouch * 10;
    const lean = f.state === 'hit' ? -0.20 : f.state === 'attack' && f.attackKey === 'kick' ? -0.16
      : f.state === 'attack' && f.attackKey === 'cross' ? 0.14
      : f.state === 'block' || guarding ? -0.08 : f.state === 'win' ? -0.06 : 0.04;
    const shoulderX = lean * 46;
    const headX = shoulderX + lean * 22;
    const headY = shoulderY - 22 + bob * 0.3;
    const phase = f.animT * 9;
    const walkSwing = f.state === 'walk' ? Math.sin(phase) * 26 : 0;

    // Attack extension 0..1: wind up, snap out, retract.
    let ext = 0;
    if (f.state === 'attack' && f.attackKey !== null) {
      const move = MOVES[f.attackKey];
      const p = attackProgress(f);
      const total = move.startup + move.active + move.recovery;
      const t = p * total;
      if (t < move.startup) ext = 0.3 * (t / move.startup);
      else if (t < move.startup + move.active) ext = 1;
      else ext = Math.max(0.25, 1 - ((t - move.startup - move.active) / move.recovery) * 0.75);
    }

    // ---- legs ----
    let frontFoot;
    let backFoot;
    let frontKnee;
    let backKnee;
    if (f.state === 'jump' || (!f.onGround && f.state !== 'attack')) {
      frontFoot = { x: 20, y: -36 };
      backFoot = { x: -16, y: -28 };
      frontKnee = { x: 26, y: -62 };
      backKnee = { x: -6, y: -58 };
    } else if (f.state === 'attack' && f.attackKey === 'kick') {
      frontFoot = { x: 26 + ext * 118, y: -58 - ext * 26 };
      backFoot = { x: -22, y: 0 };
      frontKnee = { x: 20 + ext * 62, y: -46 - ext * 10 };
      backKnee = { x: -16, y: -46 };
    } else if (f.state === 'attack' && f.attackKey === 'airKick') {
      frontFoot = { x: 30 + ext * 66, y: -26 - ext * 14 };
      backFoot = { x: -14, y: -34 };
      frontKnee = { x: 30 + ext * 34, y: -58 };
      backKnee = { x: -8, y: -60 };
    } else if (crouch) {
      frontFoot = { x: 34, y: 0 };
      backFoot = { x: -32, y: 0 };
      frontKnee = { x: 34, y: -34 };
      backKnee = { x: -30, y: -34 };
    } else {
      frontFoot = { x: 26 + walkSwing, y: f.state === 'walk' ? -Math.max(0, Math.cos(phase)) * 9 : 0 };
      backFoot = { x: -24 - walkSwing, y: f.state === 'walk' ? -Math.max(0, -Math.cos(phase)) * 9 : 0 };
      frontKnee = { x: 18 + walkSwing * 0.5, y: -48 };
      backKnee = { x: -14 - walkSwing * 0.5, y: -48 };
    }
    // Back leg first (darker), then the torso, then the front leg.
    limb(ctx, 0, hipY, backKnee.x, backKnee.y, backFoot.x, backFoot.y, 13, c.dark);
    ball(ctx, backFoot.x, backFoot.y - 2, 8, c.dark);

    // ---- torso ----
    limb(ctx, 0, hipY + 4, shoulderX * 0.5, (hipY + shoulderY) / 2, shoulderX, shoulderY, 36, c.cloth);
    // Belt.
    ctx.strokeStyle = c.belt;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-16, hipY + 2);
    ctx.lineTo(16, hipY + 2);
    ctx.stroke();
    // Chest emblem: a small flame for Ember, a snowflake dot for Glacier.
    if (def.id === 'ember') {
      ctx.fillStyle = c.belt;
      ctx.beginPath();
      ctx.moveTo(shoulderX + 8, shoulderY + 16);
      ctx.quadraticCurveTo(shoulderX - 2, shoulderY - 2, shoulderX + 8, shoulderY - 14);
      ctx.quadraticCurveTo(shoulderX + 16, shoulderY - 2, shoulderX + 8, shoulderY + 16);
      ctx.fill();
    } else {
      star(ctx, shoulderX + 8, shoulderY + 2, 7, c.belt);
    }

    // ---- front leg ----
    limb(ctx, 0, hipY, frontKnee.x, frontKnee.y, frontFoot.x, frontFoot.y, 14, c.cloth);
    ball(ctx, frontFoot.x, frontFoot.y - 2, 8, c.dark);

    // ---- arms ----
    const shX = shoulderX;
    const shY = shoulderY;
    let backElbow;
    let backFist;
    let frontElbow;
    let frontFist;
    if (f.state === 'block' || guarding) {
      backElbow = { x: 6, y: shY + 20 };
      backFist = { x: 26, y: shY - 12 };
      frontElbow = { x: 22, y: shY + 18 };
      frontFist = { x: 40, y: shY - 16 };
    } else if (f.state === 'attack' && f.attackKey === 'jab') {
      backElbow = { x: 2, y: shY + 20 };
      backFist = { x: 22, y: shY + 6 };
      frontElbow = { x: 30 + ext * 34, y: shY + 2 };
      frontFist = { x: 34 + ext * 62, y: shY - 2 };
    } else if (f.state === 'attack' && f.attackKey === 'cross') {
      backElbow = { x: 8 + ext * 40, y: shY };
      backFist = { x: 12 + ext * 96, y: shY - 4 };
      frontElbow = { x: 10, y: shY + 20 };
      frontFist = { x: 16, y: shY + 12 };
    } else if (f.state === 'attack' && f.attackKey === 'uppercut') {
      backElbow = { x: 14 + ext * 22, y: shY - 22 * ext };
      backFist = { x: 20 + ext * 34, y: shY - 18 - ext * 58 };
      frontElbow = { x: 8, y: shY + 20 };
      frontFist = { x: 18, y: shY + 10 };
    } else if (f.state === 'attack' && f.attackKey === 'special') {
      backElbow = { x: 16 + ext * 26, y: shY + 4 };
      backFist = { x: 26 + ext * 52, y: shY - 4 };
      frontElbow = { x: 20 + ext * 26, y: shY + 12 };
      frontFist = { x: 30 + ext * 52, y: shY + 4 };
    } else if (f.state === 'attack' && (f.attackKey === 'kick' || f.attackKey === 'airKick')) {
      backElbow = { x: -6, y: shY + 16 };
      backFist = { x: -26, y: shY + 26 };
      frontElbow = { x: -2, y: shY + 18 };
      frontFist = { x: -18, y: shY + 30 };
    } else if (f.state === 'hit') {
      backElbow = { x: -8, y: shY - 6 };
      backFist = { x: -24, y: shY - 30 };
      frontElbow = { x: 6, y: shY - 10 };
      frontFist = { x: 22, y: shY - 34 };
    } else if (f.state === 'win') {
      const bounce = Math.abs(Math.sin(f.animT * 4)) * 4;
      backElbow = { x: 2, y: shY + 18 };
      backFist = { x: 14, y: shY + 30 };
      frontElbow = { x: 16, y: shY - 26 - bounce };
      frontFist = { x: 12, y: shY - 52 - bounce };
    } else {
      const swing = f.state === 'walk' ? Math.sin(phase) * 5 : Math.sin(f.animT * 3.2) * 2;
      backElbow = { x: 0, y: shY + 20 };
      backFist = { x: 14, y: shY + 10 + swing };
      frontElbow = { x: 20, y: shY + 20 };
      frontFist = { x: 32, y: shY + 4 + swing };
    }
    limb(ctx, shX, shY, backElbow.x, backElbow.y, backFist.x, backFist.y, 11, c.dark);
    ball(ctx, backFist.x, backFist.y, 8, c.dark);
    limb(ctx, shX, shY, frontElbow.x, frontElbow.y, frontFist.x, frontFist.y, 12, c.cloth);
    ball(ctx, frontFist.x, frontFist.y, 9, c.skin);

    // Special charge glow at the hands.
    if (f.state === 'attack' && f.attackKey === 'special' && ext > 0.3) {
      const gg = ctx.createRadialGradient(frontFist.x, frontFist.y, 2, frontFist.x, frontFist.y, 34);
      gg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      gg.addColorStop(0.4, c.accent);
      gg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(frontFist.x, frontFist.y, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // ---- head ----
    ball(ctx, headX, headY, 16, c.skin);
    // Eyes, looking the way the fighter faces.
    ball(ctx, headX + 6, headY - 2, 2.5, '#1c1030');
    if (def.id === 'ember') {
      // Flame hair: three spikes sweeping back.
      ctx.fillStyle = c.hair;
      ctx.beginPath();
      ctx.moveTo(headX - 14, headY - 6);
      ctx.lineTo(headX - 4, headY - 30);
      ctx.lineTo(headX + 2, headY - 10);
      ctx.lineTo(headX + 10, headY - 28);
      ctx.lineTo(headX + 14, headY - 8);
      ctx.lineTo(headX + 16, headY + 2);
      ctx.lineTo(headX - 14, headY + 2);
      ctx.closePath();
      ctx.fill();
      // Headband tails fluttering behind.
      const wave = Math.sin(f.animT * 6) * 4;
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX - 14, headY - 8);
      ctx.quadraticCurveTo(headX - 30, headY - 6 + wave, headX - 44, headY - 2 + wave * 1.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(headX - 14, headY - 2);
      ctx.quadraticCurveTo(headX - 28, headY + 2 - wave, headX - 40, headY + 8 - wave);
      ctx.stroke();
    } else {
      // Hood and an ice crystal on the brow.
      ctx.fillStyle = c.cloth;
      ctx.beginPath();
      ctx.arc(headX, headY - 2, 18, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(headX + 14, headY + 8);
      ctx.lineTo(headX - 16, headY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dff6ff';
      ctx.beginPath();
      ctx.moveTo(headX + 8, headY - 20);
      ctx.lineTo(headX + 14, headY - 12);
      ctx.lineTo(headX + 8, headY - 4);
      ctx.lineTo(headX + 2, headY - 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- projectiles ------------------------------------------------------------
  function drawProjectile(p, time) {
    if (p.def === undefined) return;
    const flicker = 1 + Math.sin(time * 30 + p.x * 0.05) * 0.15;
    if (p.def.color === '#ff7a2f') {
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius * 2.1);
      g.addColorStop(0, '#fff6c9');
      g.addColorStop(0.35, p.def.core);
      g.addColorStop(0.7, p.def.color);
      g.addColorStop(1, 'rgba(255, 90, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 2.1 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ball(ctx, p.x, p.y, p.radius * 0.55, '#fff6c9');
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.vx > 0 ? 0 : Math.PI);
      const g = ctx.createLinearGradient(-p.radius * 1.8, 0, p.radius * 1.8, 0);
      g.addColorStop(0, 'rgba(79, 216, 255, 0)');
      g.addColorStop(0.6, p.def.color);
      g.addColorStop(1, p.def.core);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p.radius * 1.8, 0);
      ctx.lineTo(-p.radius * 0.6, -p.radius * 0.7);
      ctx.lineTo(-p.radius * 1.4, 0);
      ctx.lineTo(-p.radius * 0.6, p.radius * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      const g2 = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius * 1.6);
      g2.addColorStop(0, 'rgba(223, 246, 255, 0.9)');
      g2.addColorStop(1, 'rgba(79, 216, 255, 0)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- particles ---------------------------------------------------------------
  function drawParticles(particles) {
    for (const p of particles.pool) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'spark') {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(p.x - p.size, p.y);
        ctx.lineTo(p.x + p.size, p.y);
        ctx.moveTo(p.x, p.y - p.size);
        ctx.lineTo(p.x, p.y + p.size);
        ctx.stroke();
        ball(ctx, p.x, p.y, p.size * 0.4, '#ffffff');
        ctx.globalAlpha = 1;
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + (1 - alpha) * 46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (p.kind === 'ember') {
        ctx.globalAlpha = alpha * 0.8;
        ball(ctx, p.x, p.y, p.size, p.color);
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = alpha * 0.55;
        ball(ctx, p.x, p.y, p.size, p.color);
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---- HUD ----------------------------------------------------------------------
  function healthBar(x, y, w, h, hp, maxHp, alignLeft) {
    ctx.fillStyle = '#160b26';
    ctx.strokeStyle = 'rgba(245, 238, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (alignLeft) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w - 14, y + h);
      ctx.lineTo(x, y + h);
    } else {
      ctx.moveTo(x + 14, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const frac = Math.max(0, hp / maxHp);
    const fillW = (w - 8) * frac;
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    if (alignLeft) {
      grad.addColorStop(0, frac > 0.5 ? '#ffd23f' : frac > 0.25 ? '#ff8c42' : '#ff3b30');
      grad.addColorStop(1, frac > 0.5 ? '#ffe98a' : frac > 0.25 ? '#ffb347' : '#ff7a6b');
    } else {
      grad.addColorStop(0, frac > 0.5 ? '#ffe98a' : frac > 0.25 ? '#ffb347' : '#ff7a6b');
      grad.addColorStop(1, frac > 0.5 ? '#ffd23f' : frac > 0.25 ? '#ff8c42' : '#ff3b30');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (alignLeft) {
      ctx.rect(x + 4, y + 4, fillW, h - 8);
    } else {
      ctx.rect(x + w - 4 - fillW, y + 4, fillW, h - 8);
    }
    ctx.fill();
    // A white tick where the bar was just lost: skipped, the fill itself reads.
  }

  function meterBar(x, y, w, h, meter, maxMeter, alignLeft, ready) {
    ctx.fillStyle = '#160b26';
    ctx.fillRect(x, y, w, h);
    const frac = Math.max(0, meter / maxMeter);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, '#1565c0');
    grad.addColorStop(1, '#37c8ff');
    ctx.fillStyle = grad;
    if (alignLeft) ctx.fillRect(x + 2, y + 2, (w - 4) * frac, h - 4);
    else ctx.fillRect(x + w - 2 - (w - 4) * frac, y + 2, (w - 4) * frac, h - 4);
    if (ready) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    }
  }

  function drawHud(state, meta) {
    const [a, b] = state.fighters;
    // Health bars.
    healthBar(48, 26, 520, 26, a.hp, 100, true);
    healthBar(712, 26, 520, 26, b.hp, 100, false);
    text(ctx, a.def.name, 48, 20, 24, a.def.color, 'left');
    text(ctx, b.def.name, 1232, 20, 24, b.def.color, 'right');
    // Round-win pips.
    for (let i = 0; i < 2; i += 1) {
      ball(ctx, 48 + i * 22, 66, 7, i < a.wins ? PALETTE.gold : '#3a2b4d');
      ball(ctx, 1232 - i * 22, 66, 7, i < b.wins ? PALETTE.gold : '#3a2b4d');
    }
    // Meter bars.
    meterBar(48, 78, 300, 11, a.meter, 100, true, a.meter >= 50);
    meterBar(932, 78, 300, 11, b.meter, 100, false, b.meter >= 50);
    if (a.meter >= 50) text(ctx, 'SPECIAL READY  [T]', 48, 106, 14, PALETTE.gold, 'left');
    if (b.meter >= 50) text(ctx, "[']  SPECIAL READY", 1232, 106, 14, PALETTE.gold, 'right');
    // Timer.
    ctx.fillStyle = '#160b26';
    ctx.beginPath();
    ctx.arc(640, 46, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    const seconds = Math.max(0, Math.ceil(state.timer));
    text(ctx, String(seconds), 640, 58, 30, seconds <= 10 ? '#ff5a3c' : PALETTE.timer, 'center');
    // Combo counters, only while the round is being fought.
    if (state.phase === PHASE_FIGHT && a.combo >= 2) {
      const pop = 1 + Math.min(0.25, a.comboTimer * 0.2);
      ctx.save();
      ctx.translate(70, 168);
      ctx.scale(pop, pop);
      outlinedText(ctx, `${a.combo} HITS!`, 0, 0, 40, a.def.color, '#160b26', 'left');
      ctx.restore();
    }
    if (state.phase === PHASE_FIGHT && b.combo >= 2) {
      const pop = 1 + Math.min(0.25, b.comboTimer * 0.2);
      ctx.save();
      ctx.translate(1210, 168);
      ctx.scale(pop, pop);
      outlinedText(ctx, `${b.combo} HITS!`, 0, 0, 40, b.def.color, '#160b26', 'right');
      ctx.restore();
    }
    if (meta.muted) text(ctx, 'MUTED  [M]', 640, 700, 14, PALETTE.muted, 'center');
  }

  // ---- announcements ---------------------------------------------------------------
  function drawAnnouncements(state) {
    if (state.phase === PHASE_INTRO) {
      if (state.phaseT < 0.85) {
        const s = 1 + Math.max(0, 0.25 - state.phaseT) * 1.6;
        ctx.save();
        ctx.translate(640, 330);
        ctx.scale(s, s);
        outlinedText(ctx, `ROUND ${state.round}`, 0, 0, 84, PALETTE.text, '#160b26', 'center');
        ctx.restore();
      } else {
        const s = 1.25 - Math.min(0.25, state.phaseT - 0.85);
        ctx.save();
        ctx.translate(640, 330);
        ctx.scale(s, s);
        outlinedText(ctx, 'FIGHT!', 0, 0, 110, PALETTE.gold, '#160b26', 'center');
        ctx.restore();
      }
    } else if (state.phase === PHASE_KO) {
      const s = 1 + Math.max(0, 0.3 - state.phaseT) * 1.2;
      ctx.save();
      ctx.translate(640, 320);
      ctx.rotate(Math.sin(state.phaseT * 2) * 0.02);
      ctx.scale(s, s);
      outlinedText(ctx, 'K.O.!', 0, 0, 150, PALETTE.ko, '#ffffff', 'center');
      ctx.restore();
    } else if (state.phase === PHASE_OVER && state.winReason === 'time') {
      outlinedText(ctx, 'TIME UP', 640, 330, 96, PALETTE.gold, '#160b26', 'center');
    }
  }

  // ---- screens ---------------------------------------------------------------------
  function drawTitle(state, meta) {
    // A dim that is strong behind the logo and fades toward the floor, so the
    // demo bout sparring behind the panel stays visible.
    const dim = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    dim.addColorStop(0, 'rgba(13, 7, 22, 0.80)');
    dim.addColorStop(0.45, 'rgba(13, 7, 22, 0.58)');
    dim.addColorStop(1, 'rgba(13, 7, 22, 0.32)');
    ctx.fillStyle = dim;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Logo.
    const grad = ctx.createLinearGradient(0, 150, 0, 260);
    grad.addColorStop(0, '#ffe98a');
    grad.addColorStop(0.5, '#ff7a2f');
    grad.addColorStop(1, '#ff3b30');
    outlinedText(ctx, 'EMBER CLASH', 640, 236, 96, grad, '#160b26', 'center');
    text(ctx, 'A TWO-PLAYER FIGHTING GAME  ·  ONE ROUND DECIDES EVERYTHING', 640, 282, 21, PALETTE.text, 'center');
    // Versus line.
    text(ctx, 'EMBER', 470, 350, 34, PALETTE.p1, 'center');
    outlinedText(ctx, 'VS', 640, 352, 40, PALETTE.gold, '#160b26', 'center');
    text(ctx, 'GLACIER', 810, 350, 34, PALETTE.p2, 'center');
    text(ctx, 'Flame of the Dawn Dojo', 470, 378, 16, PALETTE.muted, 'center');
    text(ctx, 'Blade of the Frozen Peak', 810, 378, 16, PALETTE.muted, 'center');
    // Controls, two columns.
    ctx.fillStyle = 'rgba(22, 13, 36, 0.72)';
    ctx.fillRect(190, 410, 420, 168);
    ctx.fillRect(670, 410, 420, 168);
    ctx.strokeStyle = 'rgba(255, 122, 47, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(190, 410, 420, 168);
    ctx.strokeRect(670, 410, 420, 168);
    text(ctx, 'PLAYER 1 — EMBER', 400, 442, 20, PALETTE.p1, 'center');
    text(ctx, 'PLAYER 2 — GLACIER', 880, 442, 20, PALETTE.p2, 'center');
    const p1Lines = ['Move  A / D      Jump  W      Crouch  S', 'Light  F      Heavy  G      Kick  H', 'Special  T  (half a meter bar)'];
    const p2Lines = ['Move  ← / →      Jump  ↑      Crouch  ↓', 'Light  .      Heavy  /      Kick  ,', "Special  '  (half a meter bar)"];
    p1Lines.forEach((line, i) => text(ctx, line, 400, 476 + i * 30, 18, PALETTE.text, 'center', 'normal'));
    p2Lines.forEach((line, i) => text(ctx, line, 880, 476 + i * 30, 18, PALETTE.text, 'center', 'normal'));
    text(ctx, 'Hold AWAY from your rival to block  ·  P pauses  ·  M mutes', 640, 606, 17, PALETTE.muted, 'center');
    const pulse = 0.65 + Math.sin(meta.time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS SPACE OR CLICK TO FIGHT', 640, 652, 26, PALETTE.gold, 'center');
    ctx.globalAlpha = 1;
    text(ctx, 'Behind this panel Ember and Glacier are already sparring — watch and learn their reach.', 640, 690, 14, PALETTE.muted, 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(13, 7, 22, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    outlinedText(ctx, 'PAUSED', 640, 330, 84, PALETTE.text, '#160b26', 'center');
    text(ctx, 'Press P or Esc to resume', 640, 380, 22, PALETTE.muted, 'center');
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(13, 7, 22, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (state.winner) {
      const w = state.winner;
      outlinedText(ctx, `${w.def.name} WINS!`, 640, 300, 92, w.def.color, '#160b26', 'center');
      const loser = state.fighters.find((f) => f !== w);
      text(ctx, `${w.def.name} ${w.damageDealt} damage  ·  ${w.hitsLanded} hits landed  ·  ${loser.def.name} ${loser.damageDealt} damage`, 640, 348, 20, PALETTE.text, 'center');
    } else {
      outlinedText(ctx, 'DRAW!', 640, 300, 92, PALETTE.gold, '#160b26', 'center');
      text(ctx, 'Both fighters standing, neither ahead on health.', 640, 348, 20, PALETTE.text, 'center');
    }
    const pulse = 0.65 + Math.sin(Date.now() / 280) * 0.35;
    ctx.globalAlpha = pulse;
    text(ctx, 'PRESS SPACE OR CLICK FOR A REMATCH', 640, 668, 26, PALETTE.gold, 'center');
    ctx.globalAlpha = 1;
  }

  /** Paint one frame: stage, fighters, projectiles, particles, HUD, then the screen's panel. */
  function draw(state, particles, screen, meta) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + (meta.shakeX || 0) * view.scale, view.y + (meta.shakeY || 0) * view.scale);
    drawStage(meta.time);
    for (const f of state.fighters) drawFighter(f, meta.time);
    for (const p of state.projectiles) drawProjectile(p, meta.time);
    drawParticles(particles);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen !== SCREEN_TITLE) drawHud(state, meta);
    drawAnnouncements(state);
    if (screen === SCREEN_TITLE) drawTitle(state, meta);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
