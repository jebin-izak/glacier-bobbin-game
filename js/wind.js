// Dynamic Alpine Wind System — Phase 10: Influences thread tension, bridges & movement
window.GlacierWind = (function () {
  const ribbons = [];
  for (let i = 0; i < 14; i++) {
    ribbons.push({
      x: Math.random(),
      y: 0.08 + Math.random() * 0.84,
      len: 0.08 + Math.random() * 0.16,
      speed: 0.18 + Math.random() * 0.24,
      alpha: 0.08 + Math.random() * 0.14,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function initWindState(level) {
    const cfg = level.wind || { baseDir: -1, maxForce: 0.4, gustPeriod: 8 };
    return {
      baseDir: cfg.baseDir || -1,
      maxForce: cfg.maxForce || 0.4,
      gustPeriod: cfg.gustPeriod || 8,
      phase: 0,
      force: 0, // signed force: negative = blowing left, positive = blowing right (-1..1)
      intensity: 0, // abs(force) normalized 0..1
      label: "CALM",
    };
  }

  function update(wind, dt) {
    if (!wind) return;
    wind.phase += dt;
    // Smooth periodic gust wave with calm lulls so players can time actions
    const cycle = (wind.phase / wind.gustPeriod) * Math.PI * 2;
    const raw = Math.sin(cycle) * 0.55 + Math.sin(cycle * 0.5 + 1.1) * 0.45;
    const gust = Math.max(0.08, (raw + 1) * 0.5); // 0.08 .. 1.0
    const dirWave = wind.baseDir === 0 ? Math.sign(Math.sin(cycle * 0.35)) || 1 : wind.baseDir;
    wind.force = dirWave * wind.maxForce * gust;
    wind.intensity = Math.min(1, Math.abs(wind.force));

    if (wind.intensity < 0.22) wind.label = "CALM";
    else if (wind.intensity < 0.48) wind.label = "BREEZE";
    else if (wind.intensity < 0.72) wind.label = "GUST";
    else wind.label = "GALE";
  }

  // Gently tug on woven pattern threads (slack threads sway more than taut ones!)
  function applyToPattern(wind, pat, dt) {
    if (!wind || !pat || pat.complete) return;
    const gustPull = wind.intensity;
    for (let i = 0; i < pat.threads.length; i++) {
      const th = pat.threads[i];
      // Strong gusts subtly drain tension on loose threads so players must tune & lock patterns
      if (gustPull > 0.38) {
        const resistance = th.tension > 0.65 ? 0.35 : 0.85;
        th.tension = Math.max(0.08, th.tension - (gustPull - 0.38) * 0.06 * resistance * dt);
        th.vibrate = Math.max(th.vibrate, gustPull * 0.48);
      }
    }
  }

  // Tug on unlocked/slack bridges during strong gusts (locked reinforced bridges resist!)
  function applyToBridges(wind, bs, dt) {
    if (!wind || !bs) return;
    const gustPull = wind.intensity;
    for (let i = 0; i < bs.spans.length; i++) {
      const sp = bs.spans[i];
      if (!sp.opposite) continue;
      if (sp.locked) {
        // Locked crystal bridges hold firm with only tiny harmonic vibration
        sp.vibrate = Math.max(sp.vibrate, gustPull * 0.14);
      } else if (gustPull > 0.35) {
        // Unaligned or slack bridges sway and slowly lose tension under crosswinds
        sp.loadTargetSag = Math.max(sp.loadTargetSag || 0, gustPull * 11);
        sp.tension = Math.max(0.22, sp.tension - (gustPull - 0.35) * 0.05 * dt);
        sp.vibrate = Math.max(sp.vibrate, gustPull * 0.42);
      }
    }
  }

  // Draw crisp translucent wind ribbon streaks sweeping dynamically across the viewport
  function drawWindStreaks(ctx, w, h, wind, time, dt) {
    if (!wind || wind.intensity < 0.12) return;
    const dir = Math.sign(wind.force) || -1;
    const speedScale = 0.6 + wind.intensity * 2.1;

    ctx.save();
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      r.x += dir * r.speed * speedScale * dt;
      if (dir < 0 && r.x + r.len < -0.05) {
        r.x = 1.05;
        r.y = 0.08 + Math.random() * 0.84;
      } else if (dir > 0 && r.x - r.len > 1.05) {
        r.x = -0.05;
        r.y = 0.08 + Math.random() * 0.84;
      }

      const x0 = r.x * w;
      const x1 = (r.x + dir * r.len) * w;
      const y = r.y * h + Math.sin(time * 3 + r.phase) * 8;
      const grad = ctx.createLinearGradient(x0, y, x1, y);
      const alpha = r.alpha * (0.4 + wind.intensity * 0.95);
      grad.addColorStop(0, "rgba(224, 242, 254, 0)");
      grad.addColorStop(0.5, `rgba(224, 242, 254, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, "rgba(224, 242, 254, 0)");

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.2 + wind.intensity * 1.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.quadraticCurveTo((x0 + x1) / 2, y + Math.sin(time * 6 + r.phase) * 5, x1, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  return {
    initWindState,
    update,
    applyToPattern,
    applyToBridges,
    drawWindStreaks,
  };
})();
