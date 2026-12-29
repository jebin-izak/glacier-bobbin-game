// Procedural Web Audio synthesizer for Glacier Bobbin
// Zero external asset dependencies; unlocked safely on first user gesture.
window.GlacierAudio = (function () {
  let ctx = null;
  let muted = false;
  let lastWindTick = 0;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function setMuted(value) {
    muted = !!value;
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  // Crisp metallic piton latch sound
  function playLatch() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  // Soft cord snap/release
  function playRelease() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // Subtle wooden ratchet click while winding or unwinding the bobbin
  function playWinchTick(windingIn) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    if (now - lastWindTick < 0.075) return;
    lastWindTick = now;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(windingIn ? 260 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(windingIn ? 380 : 130, now + 0.025);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  // Ice / rock impact thud scaled by impact speed
  function playBump(intensity, surface) {
    const c = ensureContext();
    if (!c) return;
    const vol = Math.min(0.16, Math.max(0.02, intensity * 0.00055));
    const now = c.currentTime;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = surface === "ice" ? "triangle" : "sine";
    const base = surface === "ice" ? 210 : surface === "rock" ? 130 : 95;
    osc.frequency.setValueAtTime(base + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // Shimmering frost crystal pickup chime
  function playCrystal(index) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const freqs = [880, 1108.7, 1318.5, 1760];
    const f = freqs[index % freqs.length];

    [f, f * 1.5].forEach((freq, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.045);

      gain.gain.setValueAtTime(0.001, now + i * 0.045);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.14 : 0.07, now + i * 0.045 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.42);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.45);
    });
  }

  // Warm alpine beacon chord on level clear
  function playBeacon() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "triangle";
      const t = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.95);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }

  // Quick muted frost shatter on hazard / fall reset
  function playReset() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.22);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  // Plucked string tone scaled by thread tension (0 slack -> 1 tight)
  function playThreadPluck(tension) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const t = Math.max(0, Math.min(1, tension || 0.5));
    const freq = 220 + t * 440; // rises crisply as thread winds taut

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.24);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  // Shimmering arpeggio when a bobbin thread pattern is completed!
  function playPatternComplete() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((f, i) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      const start = now + i * 0.065;
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  }

  return {
    unlock: ensureContext,
    setMuted,
    isMuted,
    toggleMute,
    playLatch,
    playRelease,
    playWinchTick,
    playBump,
    playCrystal,
    playBeacon,
    playReset,
    playThreadPluck,
    playPatternComplete,
  };
})();
