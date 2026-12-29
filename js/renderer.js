// Procedural 2D alpine renderer for Glacier Bobbin
window.GlacierRenderer = (function () {
  const snowflakes = [];
  for (let i = 0; i < 95; i++) {
    snowflakes.push({
      x: Math.random(),
      y: Math.random(),
      r: 1.1 + Math.random() * 2.4,
      speedY: 0.025 + Math.random() * 0.06,
      driftX: -0.015 - Math.random() * 0.02,
      alpha: 0.25 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function drawBackground(ctx, w, h, camX, time) {
    // Crisp twilight alpine sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#071426");
    sky.addColorStop(0.38, "#102a49");
    sky.addColorStop(0.72, "#1f537a");
    sky.addColorStop(1, "#488db4");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle aurora ribbons drifting high above the peaks
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const grad = ctx.createLinearGradient(0, h * 0.08, 0, h * 0.36);
      grad.addColorStop(0, "rgba(56, 189, 248, 0)");
      grad.addColorStop(0.5, i === 0 ? "rgba(56, 189, 248, 0.10)" : "rgba(45, 212, 191, 0.07)");
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, h * (0.18 + i * 0.06));
      for (let x = 0; x <= w; x += 60) {
        const wave = Math.sin(x * 0.004 + time * (0.35 + i * 0.18) + i * 2) * 26;
        ctx.lineTo(x, h * (0.16 + i * 0.06) + wave);
      }
      ctx.lineTo(w, h * 0.42);
      ctx.lineTo(0, h * 0.42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Pale winter moon / alpine glow
    const moonX = w * 0.78 - camX * 0.02;
    const moonY = h * 0.16;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 130);
    moonGlow.addColorStop(0, "rgba(240, 249, 255, 0.92)");
    moonGlow.addColorStop(0.2, "rgba(186, 230, 253, 0.32)");
    moonGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 130, 0, Math.PI * 2);
    ctx.fill();

    // Parallax mountain ridge 1 (distant)
    drawRidge(ctx, w, h, camX * 0.08, h * 0.62, 140, "#15324e", "#2b5b84", 0.7);
    // Parallax mountain ridge 2 (mid)
    drawRidge(ctx, w, h, camX * 0.16, h * 0.73, 115, "#0f2740", "#224a6e", 1.9);
    // Atmospheric mist band
    const mist = ctx.createLinearGradient(0, h * 0.68, 0, h);
    mist.addColorStop(0, "rgba(186, 230, 253, 0)");
    mist.addColorStop(1, "rgba(186, 230, 253, 0.22)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
  }

  function drawRidge(ctx, w, h, offset, baseY, amp, bodyColor, snowEdge, seed) {
    ctx.save();
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(0, h);
    const step = 120;
    const startIdx = Math.floor(offset / step) - 1;
    const count = Math.ceil(w / step) + 3;
    const peaks = [];
    for (let i = 0; i < count; i++) {
      const idx = startIdx + i;
      const px = idx * step - offset;
      const py =
        baseY -
        Math.abs(Math.sin(idx * 0.85 + seed)) * amp -
        Math.abs(Math.cos(idx * 1.9 + seed * 2)) * (amp * 0.35);
      peaks.push({ x: px, y: py });
      ctx.lineTo(px, py);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Soft sunlit snow rim on peaks
    ctx.strokeStyle = snowEdge;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < peaks.length; i++) {
      if (i === 0) ctx.moveTo(peaks[i].x, peaks[i].y);
      else ctx.lineTo(peaks[i].x, peaks[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawSnowfall(ctx, w, h, time, dt) {
    ctx.save();
    ctx.fillStyle = "#f0f9ff";
    for (let i = 0; i < snowflakes.length; i++) {
      const s = snowflakes[i];
      s.y += s.speedY * dt;
      s.x += (s.driftX + Math.sin(time * 0.8 + s.phase) * 0.008) * dt;
      if (s.y > 1.03) {
        s.y = -0.02;
        s.x = Math.random();
      }
      if (s.x < -0.02) s.x = 1.02;
      if (s.x > 1.02) s.x = -0.02;

      ctx.globalAlpha = s.alpha;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlatform(ctx, plat) {
    const pts = plat.points;
    ctx.save();

    // Build polygon path
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();

    // Compute bounding box for gradient
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].y < minY) minY = pts[i].y;
      if (pts[i].y > maxY) maxY = pts[i].y;
    }

    const grad = ctx.createLinearGradient(0, minY, 0, maxY);
    if (plat.surface === "rock") {
      grad.addColorStop(0, "#334155");
      grad.addColorStop(0.35, "#1e293b");
      grad.addColorStop(1, "#0f172a");
    } else if (plat.surface === "ice") {
      grad.addColorStop(0, "#7dd3fc");
      grad.addColorStop(0.28, "#38bdf8");
      grad.addColorStop(0.75, "#0c4a6e");
      grad.addColorStop(1, "#082f49");
    } else {
      // snow-capped glacier cliff
      grad.addColorStop(0, "#e0f2fe");
      grad.addColorStop(0.18, "#7dd3fc");
      grad.addColorStop(0.55, "#0369a1");
      grad.addColorStop(1, "#0c2d48");
    }
    ctx.fillStyle = grad;
    ctx.fill();

    // Crisp rim outline
    ctx.strokeStyle =
      plat.surface === "rock" ? "rgba(148, 163, 184, 0.35)" : "rgba(224, 242, 254, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Thick bright snow/ice cap along top edge(s)
    ctx.save();
    ctx.clip();
    if (plat.surface === "snow") {
      ctx.fillStyle = "#f0f9ff";
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[1].x, pts[1].y + 18);
      ctx.lineTo(pts[0].x, pts[0].y + 18);
      ctx.closePath();
      ctx.fill();
    } else if (plat.surface === "ice") {
      // Specular glossy highlight band along sloped or flat ice
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + 2);
      ctx.lineTo(pts[1].x, pts[1].y + 2);
      ctx.stroke();
    }

    // Internal crystalline glacier facets
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    for (let i = 0; i < 4; i++) {
      const fx = pts[0].x + i * 95;
      ctx.beginPath();
      ctx.moveTo(fx, minY + 18);
      ctx.lineTo(fx + 50, minY + 18);
      ctx.lineTo(fx + 10, maxY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawSpike(ctx, spike) {
    const half = spike.width / 2;
    const tipY = spike.dir === "down" ? spike.y + spike.height : spike.y - spike.height;

    ctx.save();
    const grad = ctx.createLinearGradient(spike.x - half, spike.y, spike.x + half, tipY);
    grad.addColorStop(0, "#e0f2fe");
    grad.addColorStop(0.5, "#38bdf8");
    grad.addColorStop(1, "#0284c7");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(spike.x - half, spike.y);
    ctx.lineTo(spike.x + half, spike.y);
    ctx.lineTo(spike.x, tipY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(240, 249, 255, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawGoalBeacon(ctx, goal, time) {
    const pulse = Math.sin(time * 3.5) * 0.14 + 0.86;
    ctx.save();

    // Warm outer ambient glow
    const glow = ctx.createRadialGradient(goal.x, goal.y, 6, goal.x, goal.y, 92 * pulse);
    glow.addColorStop(0, "rgba(254, 240, 138, 0.9)");
    glow.addColorStop(0.32, "rgba(251, 191, 36, 0.42)");
    glow.addColorStop(0.7, "rgba(234, 88, 12, 0.12)");
    glow.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(goal.x, goal.y, 92 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Wooden / iron alpine stand
    ctx.fillStyle = "#475569";
    ctx.fillRect(goal.x - 16, goal.y + 24, 32, 12);
    ctx.fillStyle = "#64748b";
    ctx.fillRect(goal.x - 6, goal.y + 10, 12, 16);

    // Lantern glass chamber
    ctx.fillStyle = "#fef08a";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(goal.x - 15, goal.y - 18, 30, 32, 6);
    ctx.fill();
    ctx.stroke();

    // Inner flame
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(goal.x, goal.y - 12 - Math.sin(time * 9) * 2);
    ctx.quadraticCurveTo(goal.x + 10, goal.y, goal.x, goal.y + 8);
    ctx.quadraticCurveTo(goal.x - 10, goal.y, goal.x, goal.y - 12 - Math.sin(time * 9) * 2);
    ctx.fill();

    // Lantern roof cap
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(goal.x - 22, goal.y - 16);
    ctx.lineTo(goal.x, goal.y - 31);
    ctx.lineTo(goal.x + 22, goal.y - 16);
    ctx.closePath();
    ctx.fill();

    // Top ring
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(goal.x, goal.y - 35, 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawCrystal(ctx, c, time) {
    if (c.collected) return;
    const bob = Math.sin(time * 3.2 + c.x * 0.02) * 5;
    const y = c.y + bob;
    ctx.save();
    ctx.translate(c.x, y);

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
    glow.addColorStop(0, "rgba(165, 243, 252, 0.85)");
    glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();

    // Faceted diamond crystal
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fillStyle = "#67e8f9";
    ctx.fill();
    ctx.strokeStyle = "#ecfeff";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Inner bright facet
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(5, -2);
    ctx.lineTo(0, 4);
    ctx.lineTo(-5, -2);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.fill();

    ctx.restore();
  }

  function drawAnchor(ctx, anchor, idx, state, hoveredIdx, time) {
    const b = state.bobbin;
    const d = Math.hypot(b.x - anchor.x, b.y - anchor.y);
    const inRange = d <= anchor.range;
    const isTethered = b.tether && b.tether.anchorIndex === idx;
    const isHovered = hoveredIdx === idx;

    ctx.save();

    // Subtle dashed latch-range ring when player is in reach or hovering
    if (isTethered || isHovered) {
      ctx.strokeStyle = isTethered
        ? "rgba(251, 191, 36, 0.25)"
        : "rgba(125, 211, 252, 0.42)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 34 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Preview line when hovering an in-range anchor
    if (!isTethered && isHovered && inRange) {
      ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(anchor.x, anchor.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Glow halo when in range
    if (inRange) {
      const pulse = 0.78 + Math.sin(time * 4 + idx) * 0.22;
      const halo = ctx.createRadialGradient(anchor.x, anchor.y, 4, anchor.x, anchor.y, 28 * pulse);
      halo.addColorStop(
        0,
        isTethered ? "rgba(251, 191, 36, 0.65)" : "rgba(56, 189, 248, 0.55)"
      );
      halo.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 28 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iron mounting bracket
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = isTethered ? "#fbbf24" : inRange ? "#7dd3fc" : "#64748b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner piton rivet
    ctx.fillStyle = isTethered ? "#fde68a" : inRange ? "#e0f2fe" : "#94a3b8";
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawTether(ctx, state, time) {
    const b = state.bobbin;
    if (!b.tether) return;
    const anchor = state.level.anchors[b.tether.anchorIndex];
    const tension = b.tension || 0;

    ctx.save();
    // Braided alpine cord shadow
    ctx.strokeStyle = "rgba(2, 12, 27, 0.4)";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y + 2);
    ctx.lineTo(b.x, b.y + 2);
    ctx.stroke();

    // Taut cord core shifts slightly brighter amber/red under tension
    const cordColor = tension > 0.65 ? "#fbbf24" : "#f43f5e";
    ctx.strokeStyle = cordColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    if (tension < 0.22) {
      // Subtle natural sag when slack
      const midX = (anchor.x + b.x) / 2;
      const midY = (anchor.y + b.y) / 2 + 12 * (1 - tension * 3) + Math.sin(time * 8) * 1.5;
      ctx.quadraticCurveTo(midX, midY, b.x, b.y);
    } else {
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    // Diagonal hemp/gold weave highlight
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();
  }

  function drawBobbin(ctx, b) {
    // Motion trail
    if (b.trail.length > 1) {
      ctx.save();
      for (let i = 1; i < b.trail.length; i++) {
        const p0 = b.trail[i - 1];
        const p1 = b.trail[i];
        const alpha = (i / b.trail.length) * 0.28;
        ctx.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
        ctx.lineWidth = (i / b.trail.length) * 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);

    const r = b.radius;

    // Outer brass-rimmed wooden flange
    const rimGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
    rimGrad.addColorStop(0, "#fde68a");
    rimGrad.addColorStop(0.55, "#b45309");
    rimGrad.addColorStop(1, "#78350f");
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner wound crimson cord thickness reflects remaining cord!
    const spoolRadius = r * (0.4 + 0.38 * b.cordRemaining);
    ctx.fillStyle = "#e11d48";
    ctx.beginPath();
    ctx.arc(0, 0, spoolRadius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle concentric cord ridges
    ctx.strokeStyle = "rgba(255, 228, 230, 0.35)";
    ctx.lineWidth = 1.2;
    for (let cr = 9; cr < spoolRadius; cr += 3.5) {
      ctx.beginPath();
      ctx.arc(0, 0, cr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rotating wooden spokes so players feel every spin of the bobbin
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
      ctx.stroke();
    }

    // Brass axle hub
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.restore();
  }

  function drawParticles(ctx, particles) {
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function render(ctx, width, height, state, view, time, dt) {
    ctx.clearRect(0, 0, width, height);

    drawBackground(ctx, width, height, view.camX, time);
    drawSnowfall(ctx, width, height, time, dt);

    ctx.save();
    ctx.translate(view.offsetX, view.offsetY);
    ctx.scale(view.scale, view.scale);
    ctx.translate(-view.camX, -view.camY);

    // Terrain
    for (let i = 0; i < state.level.platforms.length; i++) {
      drawPlatform(ctx, state.level.platforms[i]);
    }

    // Spikes
    for (let i = 0; i < state.level.spikes.length; i++) {
      drawSpike(ctx, state.level.spikes[i]);
    }

    // Goal beacon
    drawGoalBeacon(ctx, state.level.goal, time);

    // Crystals
    for (let i = 0; i < state.crystals.length; i++) {
      drawCrystal(ctx, state.crystals[i], time);
    }

    // Tether drawn behind bobbin and on top of terrain
    drawTether(ctx, state, time);

    // Anchors
    for (let i = 0; i < state.level.anchors.length; i++) {
      drawAnchor(ctx, state.level.anchors[i], i, state, view.hoveredAnchor, time);
    }

    // Bobbin player
    drawBobbin(ctx, state.bobbin);

    // Particles
    drawParticles(ctx, state.particles);

    ctx.restore();
  }

  return { render };
})();
