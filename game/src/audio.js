// Sound effects, synthesised with WebAudio — no audio files, no network. The
// context is created on the first user gesture (a key press or a click), so the
// game never tries to play sound before the browser allows it.

export function createAudio() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      noiseBuffer = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freqFrom, freqTo, duration, type, gain) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noise(duration, gain, filterFreq) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null || noiseBuffer === null) return;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  return {
    /** Call from any key or pointer handler: unlocks audio on first gesture. */
    unlock() {
      const ctx = ensure();
      if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    punch(light) {
      if (light) {
        tone(190, 70, 0.09, 'square', 0.16);
        noise(0.07, 0.14, 1800);
      } else {
        tone(130, 45, 0.16, 'square', 0.24);
        noise(0.14, 0.22, 1100);
      }
    },
    block() {
      tone(820, 760, 0.07, 'triangle', 0.14);
      tone(1240, 1180, 0.05, 'triangle', 0.08);
      noise(0.05, 0.08, 4000);
    },
    jump() {
      tone(280, 620, 0.14, 'sine', 0.10);
    },
    special() {
      tone(220, 980, 0.28, 'sawtooth', 0.12);
      noise(0.25, 0.12, 2600);
    },
    clash() {
      tone(660, 440, 0.12, 'square', 0.12);
      noise(0.1, 0.16, 3200);
    },
    bell() {
      tone(880, 880, 0.5, 'sine', 0.18);
      tone(1318, 1318, 0.5, 'sine', 0.10);
    },
    ko() {
      tone(90, 28, 0.7, 'sine', 0.34);
      noise(0.6, 0.3, 700);
      tone(55, 30, 0.9, 'square', 0.16);
    },
    click() {
      tone(660, 660, 0.05, 'square', 0.08);
    },
  };
}
