// Keyboard and pointer input for two players on one keyboard, plus the mouse for
// menus. Held keys give each fighter a steering direction; one-shot presses (an
// attack, a jump, start, pause) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.
//
// Player 1: A/D move, W jump, S crouch, F light punch, G heavy punch, H kick,
//          T special (needs half a meter bar).
// Player 2: Arrow keys move/jump/crouch, . light punch, / heavy punch,
//          , kick, ' special (needs half a meter bar).
// Both: hold Away from the opponent to block; P or Esc pauses; M mutes.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

/** Bit flags for one fighter's one-shot presses, taken once per step. */
export const PRESS_JUMP = 1;
export const PRESS_LIGHT = 2;
export const PRESS_HEAVY = 4;
export const PRESS_KICK = 8;
export const PRESS_SPECIAL = 16;

const P1_KEYS = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  down: new Set(['KeyS']),
  jump: new Set(['KeyW']),
  light: new Set(['KeyF']),
  heavy: new Set(['KeyG']),
  kick: new Set(['KeyH']),
  special: new Set(['KeyT']),
};

const P2_KEYS = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  down: new Set(['ArrowDown']),
  jump: new Set(['ArrowUp']),
  light: new Set(['Period']),
  heavy: new Set(['Slash']),
  kick: new Set(['Comma']),
  special: new Set(['Quote']),
};

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

function createPlayerKeys(map) {
  return {
    left: false,
    right: false,
    down: false,
    pressed: 0,
    keydown(event) {
      if (map.left.has(event.code)) this.left = true;
      else if (map.right.has(event.code)) this.right = true;
      else if (map.down.has(event.code)) this.down = true;
      else if (map.jump.has(event.code)) { if (!event.repeat) this.pressed |= PRESS_JUMP; }
      else if (map.light.has(event.code)) { if (!event.repeat) this.pressed |= PRESS_LIGHT; }
      else if (map.heavy.has(event.code)) { if (!event.repeat) this.pressed |= PRESS_HEAVY; }
      else if (map.kick.has(event.code)) { if (!event.repeat) this.pressed |= PRESS_KICK; }
      else if (map.special.has(event.code)) { if (!event.repeat) this.pressed |= PRESS_SPECIAL; }
      else return false;
      return true;
    },
    keyup(event) {
      if (map.left.has(event.code)) this.left = false;
      else if (map.right.has(event.code)) this.right = false;
      else if (map.down.has(event.code)) this.down = false;
      else return false;
      return true;
    },
    clear() {
      this.left = false;
      this.right = false;
      this.down = false;
    },
    /** -1 left, 1 right, 0 neither or both. */
    direction() {
      return (this.right ? 1 : 0) - (this.left ? 1 : 0);
    },
    /** The one-shot presses since the last call. */
    takePresses() {
      const taken = this.pressed;
      this.pressed = 0;
      return taken;
    },
  };
}

export function createInput(target) {
  const p1 = createPlayerKeys(P1_KEYS);
  const p2 = createPlayerKeys(P2_KEYS);
  let actions = 0;
  let lastPointer = { x: 0, y: 0 };

  window.addEventListener('keydown', (event) => {
    if (p1.keydown(event) || p2.keydown(event)) {
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    }
  });
  window.addEventListener('keyup', (event) => {
    p1.keyup(event);
    p2.keyup(event);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything.
  window.addEventListener('blur', () => {
    p1.clear();
    p2.clear();
  });
  target.addEventListener('pointerdown', (event) => {
    lastPointer = { x: event.clientX, y: event.clientY };
    actions |= ACTION_CONFIRM;
  });

  return {
    p1,
    p2,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Where the last click landed, in CSS pixels. */
    lastPointer() {
      return lastPointer;
    },
  };
}
