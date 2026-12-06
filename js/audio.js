/*
 * Garsai sintezuojami Web Audio API pagalba – jokių atsisiųstų garso failų,
 * todėl nėra autorių teisių problemų.
 */
window.G = window.G || {};

G.audio = (function () {
  let ctx = null, master = null, musicGain = null;
  let muted = false, musicOn = false, musicTimer = null, beat = 0;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.45;
        master.connect(ctx.destination);
        musicGain = ctx.createGain();
        musicGain.gain.value = 0.35;
        musicGain.connect(master);
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return !!ctx;
  }

  function tone(freq, dur, opts) {
    if (!ensure()) return;
    const o = opts || {};
    const t0 = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
    const vol = o.vol == null ? 0.2 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(o.music ? musicGain : master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, opts) {
    if (!ensure()) return;
    const o = opts || {};
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = o.filter || 'lowpass';
    f.frequency.value = o.freq || 800;
    const g = ctx.createGain();
    g.gain.value = o.vol || 0.3;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(ctx.currentTime + (o.delay || 0));
  }

  // Varpelių melodija (originali, pentatoninė)
  const NOTES = [659, 784, 880, 988, 1175, 1319];
  const PATTERN = [0, 2, 4, 2, 3, 1, 2, -1, 0, 2, 5, 4, 3, 2, 1, -1];
  const BASS = [220, 220, 196, 196, 174.6, 174.6, 196, 196];

  function musicTick() {
    const n = PATTERN[beat % PATTERN.length];
    if (n >= 0) tone(NOTES[n], 0.9, { type: 'triangle', vol: 0.12, music: true });
    if (beat % 2 === 0) tone(BASS[(beat / 2) % BASS.length], 1.2, { type: 'sine', vol: 0.10, music: true });
    beat++;
  }

  return {
    unlock: ensure,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.45;
      return muted;
    },
    setMuted(m) {
      muted = !!m;
      if (master) master.gain.value = muted ? 0 : 0.45;
    },
    musicEnabled: true,
    setMusic(on) {
      this.musicEnabled = !!on;
      if (!on) this.stopMusic(); else this.startMusic();
    },
    startMusic() {
      if (musicOn || !this.musicEnabled) return;
      musicOn = true;
      ensure();
      musicTimer = setInterval(musicTick, 320);
    },
    stopMusic() {
      musicOn = false;
      clearInterval(musicTimer);
    },
    tone, noise,
    sfx: {
      step() { tone(180 + Math.random() * 40, 0.06, { type: 'triangle', vol: 0.05 }); },
      // žingsniai pagal paviršių
      snowStep() { noise(0.09, { filter: 'bandpass', freq: 900 + Math.random() * 500, vol: 0.12 }); },
      iceStep() { tone(1600 + Math.random() * 300, 0.04, { type: 'sine', vol: 0.04 }); noise(0.05, { filter: 'highpass', freq: 4000, vol: 0.05 }); },
      woodStep() { tone(140 + Math.random() * 30, 0.08, { type: 'square', vol: 0.05 }); noise(0.05, { filter: 'lowpass', freq: 600, vol: 0.08 }); },
      stoneStep() { noise(0.06, { filter: 'lowpass', freq: 1200, vol: 0.09 }); },
      bump() { tone(90, 0.12, { type: 'sine', slideTo: 60, vol: 0.18 }); noise(0.08, { freq: 400, vol: 0.12 }); },
      turn() { noise(0.07, { filter: 'highpass', freq: 2500, vol: 0.035 }); },
      slide() { noise(0.12, { filter: 'highpass', freq: 3000, vol: 0.05 }); },
      shard() { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.18, delay: i * 0.07 })); },
      crack() { noise(0.15, { filter: 'bandpass', freq: 1500, vol: 0.25 }); },
      splash() { noise(0.6, { freq: 600, vol: 0.4 }); tone(300, 0.4, { slideTo: 80, vol: 0.15 }); },
      caught() { tone(220, 0.5, { type: 'sawtooth', slideTo: 70, vol: 0.12 }); },
      locked() { tone(140, 0.12, { type: 'square', vol: 0.08 }); tone(110, 0.15, { type: 'square', vol: 0.08, delay: 0.1 }); },
      open() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, { type: 'sine', vol: 0.15, delay: i * 0.09 })); },
      portal() { tone(300, 0.6, { slideTo: 1200, vol: 0.15 }); },
      talk() { tone(500 + Math.random() * 200, 0.05, { type: 'square', vol: 0.03 }); },
      win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.18, delay: i * 0.15 })); },
      lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.6, { type: 'triangle', vol: 0.15, delay: i * 0.25 })); },
      tick() { tone(1800, 0.03, { type: 'square', vol: 0.03 }); },
    },
  };
})();
