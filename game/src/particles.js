// Particles: hit sparks, dust, embers and projectile trails. Pure data and
// update logic; the renderer draws them. Nothing here allocates after boot:
// the pool is fixed and dead particles are reused.
import { FIELD } from './config.js';

const POOL_SIZE = 220;

export function createParticles() {
  const pool = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    pool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#ffffff', gravity: 0, kind: 'dot' });
  }
  let cursor = 0;

  function spawn(kind, x, y, vx, vy, life, size, color, gravity) {
    const p = pool[cursor];
    cursor = (cursor + 1) % POOL_SIZE;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.color = color;
    p.gravity = gravity;
    return p;
  }

  return {
    pool,
    /** Switch every particle off (between two staging passes). */
    clear() {
      for (const p of pool) p.active = false;
    },
    /** A star-burst where a blow lands. */
    spark(x, y, color, count = 14) {
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
        const speed = 180 + Math.random() * 420;
        spawn('spark', x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 60, 0.22 + Math.random() * 0.18, 3 + Math.random() * 4, color, 500);
      }
      spawn('ring', x, y, 0, 0, 0.18, 10, color, 0);
    },
    /** Dust kicked up by a landing or a dash. */
    dust(x, y, count = 8) {
      for (let i = 0; i < count; i += 1) {
        spawn('dust', x + (Math.random() - 0.5) * 40, y - Math.random() * 6, (Math.random() - 0.5) * 160, -20 - Math.random() * 60, 0.4 + Math.random() * 0.3, 5 + Math.random() * 7, '#8d7ba8', -40);
      }
    },
    /** A trail puff behind a projectile. */
    trail(x, y, color) {
      spawn('dust', x, y, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40, 0.3, 6 + Math.random() * 5, color, 0);
    },
    /** The arena's floating embers: ambient, spawned by the main loop. */
    ember(x, y) {
      spawn('ember', x, y, (Math.random() - 0.5) * 14, -24 - Math.random() * 30, 2.5 + Math.random() * 2, 2 + Math.random() * 2.5, Math.random() < 0.5 ? '#ffb347' : '#ff7a2f', -12);
    },
    /** A big burst for the KO. */
    explosion(x, y, color) {
      for (let i = 0; i < 30; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 120 + Math.random() * 560;
        spawn('spark', x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, 0.4 + Math.random() * 0.4, 3 + Math.random() * 5, i % 3 === 0 ? '#ffffff' : color, 420);
      }
      spawn('ring', x, y, 0, 0, 0.35, 16, color, 0);
      spawn('ring', x, y, 0, 0, 0.5, 10, '#ffffff', 0);
    },
    update(dt) {
      for (const p of pool) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > FIELD.groundY + 4 && p.kind !== 'ember') p.active = false;
      }
    },
  };
}
