// Tumbleworks audio: every sound is synthesized with WebAudio — no files.
// Short blips for placing parts, a low thud for hard impacts, a little
// arpeggio when a challenge is completed. Created lazily on first gesture.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    lastThud: 0,
  };

  function ensure() {
    if (audio.ctx) return audio.ctx;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      audio.ctx = new Ctor();
    } catch {
      return null;
    }
    return audio.ctx;
  }

  function tone(freq, duration, type, volume, when = 0, slideTo = 0) {
    const ctx = ensure();
    if (!ctx || audio.muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  audio.unlock = () => { ensure(); };
  audio.place = () => tone(520, 0.09, 'triangle', 0.12, 0, 760);
  audio.delete = () => tone(300, 0.12, 'triangle', 0.1, 0, 160);
  audio.tie = () => tone(660, 0.07, 'sine', 0.1);
  audio.thud = (strength) => {
    const now = performance.now();
    if (now - audio.lastThud < 120) return;
    audio.lastThud = now;
    tone(90 + Math.min(60, strength / 40), 0.16, 'sine', Math.min(0.22, 0.05 + strength / 6000));
  };
  audio.fanfare = () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.09));
  };
  audio.click = () => tone(880, 0.05, 'sine', 0.07);
  return audio;
}
