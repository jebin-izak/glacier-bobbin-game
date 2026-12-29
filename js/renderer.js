// Procedural 2D snowy mountain & glacier renderer for Glacier Bobbin (Phase 2)
window.GlacierRenderer = (function () {
  const snowflakes = [];
  for (let i = 0; i < 120; i++) {
    snowflakes.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.9 + Math.random() * 2.5,
      speedY: 0.02 + Math.random() * 0.065,
      driftX: -0.022 - Math.random() * 0.028,
      alpha: 0.2 + Math.random() * 0.58,
      phase: Math.random() * Math.PI * 2,
    });
  }

  const stars = [];
  for (let i = 0; i < 55; i++) {
    stars.push({
      x: Math.random(),
      y: Math.random() * 0.42,
      r: 0.6 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 1.1 + Math.random() * 2.2,
    });
  }

  const spindrift = [];
  for (let i = 0; i < 9; i++) {
    spindrift.push({
      x: Math.random(),
      y: 0.35 + Math.random() * 0.58,
      w: 0.14 + Math.random() * 0.22,
      speed: 0.045 + Math.random() * 0.06,
      alpha: 0.04 + Math.random() * 0.07,
    });
  }

  // Deterministic pseudo-random helper for crisp procedural terrain details
  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  function drawBackground(ctx, w, h, camX, time) {
    // Crisp high-altitude twilight sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#051020");
    sky.addColorStop(0.28, "#0c2340");
    sky.addColorStop(0.6, "#1b4a70");
    sky.addColorStop(0.84, "#3b7ea3");
    sky.addColorStop(1, "#7cb5d6");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle twinkling stars near the zenith
    ctx.save();
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * st.speed + st.phase));
      ctx.globalAlpha = twinkle * 0.72;
      ctx.fillStyle = "#f0f9ff";
      ctx.beginPath();
      ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Subtle aurora ribbons drifting above the snowy peaks
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const grad = ctx.createLinearGradient(0, h * 0.07, 0, h * 0.36);
      grad.addColorStop(0, "rgba(56, 189, 248, 0)");
      grad.addColorStop(0.5, i === 0 ? "rgba(56, 189, 248, 0.11)" : "rgba(45, 212, 191, 0.08)");
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, h * (0.18 + i * 0.06));
      for (let x = 0; x <= w; x += 60) {
        const wave = Math.sin(x * 0.004 + time * (0.35 + i * 0.18) + i * 2) * 24;
        ctx.lineTo(x, h * (0.15 + i * 0.06) + wave);
      }
      ctx.lineTo(w, h * 0.44);
      ctx.lineTo(0, h * 0.44);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Pale winter moon casting crisp moonlight over the snow
    const moonX = w * 0.79 - camX * 0.015;
    const moonY = h * 0.15;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 150);
    moonGlow.addColorStop(0, "rgba(248, 250, 252, 0.96)");
    moonGlow.addColorStop(0.18, "rgba(186, 230, 253, 0.34)");
    moonGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 150, 0, Math.PI * 2);
    ctx.fill();

    // Layer 1: Far jagged snowy alpine massif (sunlit right faces + shadowed left faces)
    drawAlpineRange(ctx, w, h, camX * 0.05, h * 0.56, 175, 130, "#15324e", "#3a6e98", "#cbe8fa", 0.7);
    // Layer 2: Mid-distance rugged peaks with glacial snow caps
    drawAlpineRange(ctx, w, h, camX * 0.12, h * 0.67, 135, 105, "#102841", "#28587e", "#e0f2fe", 2.1);

    // Distant valley haze between mid peaks and foreground foothills
    const valleyMist = ctx.createLinearGradient(0, h * 0.56, 0, h * 0.88);
    valleyMist.addColorStop(0, "rgba(186, 230, 253, 0)");
    valleyMist.addColorStop(0.6, "rgba(186, 230, 253, 0.16)");
    valleyMist.addColorStop(1, "rgba(14, 42, 71, 0.24)");
    ctx.fillStyle = valleyMist;
    ctx.fillRect(0, h * 0.56, w, h * 0.34);

    // Layer 3: Closer glacier foothills with frosted evergreen silhouette
    drawAlpineRange(ctx, w, h, camX * 0.21, h * 0.78, 92, 90, "#0b1f35", "#1c4364", "#bae6fd", 4.3);
    drawDistantTreeline(ctx, w, h, camX * 0.26, h * 0.82);

    // Ambient bottom chasm mist
    const mist = ctx.createLinearGradient(0, h * 0.72, 0, h);
    mist.addColorStop(0, "rgba(186, 230, 253, 0)");
    mist.addColorStop(1, "rgba(186, 230, 253, 0.22)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  }

  function drawAlpineRange(ctx, w, h, offset, baseY, amp, step, shadowCol, midCol, snowCol, seed) {
    const startIdx = Math.floor(offset / step) - 2;
    const count = Math.ceil(w / step) + 5;
    const pts = [];

    for (let i = 0; i < count; i++) {
      const idx = startIdx + i;
      const px = idx * step - offset + (hash(idx + seed) - 0.5) * step * 0.32;
      const peakFactor = Math.abs(Math.sin(idx * 0.92 + seed));
      const secondary = Math.abs(Math.cos(idx * 1.87 + seed * 1.7));
      const py = baseY - peakFactor * amp - secondary * amp * 0.38;
      pts.push({ x: px, y: py, isPeak: i % 2 === 0 });
    }

    ctx.save();
    // Base shadowed silhouette
    ctx.fillStyle = shadowCol;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, h);
    for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[pts.length - 1].x, h);
    ctx.closePath();
    ctx.fill();

    // Faceted sunlit right-facing snow slopes for dramatic mountain volume
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (b.y > a.y) {
        // Right descending face catches moonlight
        const ridgeMidX = a.x + (b.x - a.x) * 0.22;
        ctx.fillStyle = midCol;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(b.x, h);
        ctx.lineTo(ridgeMidX, h);
        ctx.closePath();
        ctx.fill();

        // Crisp upper snow cap triangle on tall ridges
        const drop = (b.y - a.y) * 0.55;
        ctx.fillStyle = snowCol;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + (b.x - a.x) * 0.72, a.y + drop);
        ctx.lineTo(a.x + (b.x - a.x) * 0.28, a.y + drop * 0.78);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // Fine sunlit ridge rim highlight
    ctx.strokeStyle = snowCol;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawDistantTreeline(ctx, w, h, offset, baseY) {
    ctx.save();
    const spacing = 26;
    const startIdx = Math.floor(offset / spacing) - 1;
    const count = Math.ceil(w / spacing) + 3;
    ctx.fillStyle = "rgba(9, 27, 46, 0.72)";
    for (let i = 0; i < count; i++) {
      const idx = startIdx + i;
      const r = hash(idx * 3.7);
      if (r < 0.28) continue;
      const x = idx * spacing - offset;
      const th = 20 + r * 30;
      const tw = 9 + r * 7;
      ctx.beginPath();
      ctx.moveTo(x, baseY - th);
      ctx.lineTo(x + tw, baseY + 12);
      ctx.lineTo(x - tw, baseY + 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSnowfall(ctx, w, h, time, dt, wind) {
    const windForce = wind ? wind.force : -0.15;
    const windInt = wind ? wind.intensity : 0.15;

    // Soft horizontal wind-blown spindrift streaks
    ctx.save();
    for (let i = 0; i < spindrift.length; i++) {
      const sd = spindrift[i];
      sd.x += (windForce * 0.22 - sd.speed * 0.5) * dt;
      if (sd.x + sd.w < -0.05) {
        sd.x = 1.05;
        sd.y = 0.35 + Math.random() * 0.58;
      } else if (sd.x > 1.05) {
        sd.x = -sd.w - 0.05;
        sd.y = 0.35 + Math.random() * 0.58;
      }
      const grad = ctx.createLinearGradient(sd.x * w, 0, (sd.x + sd.w) * w, 0);
      const a = sd.alpha * (0.8 + windInt * 1.4);
      grad.addColorStop(0, "rgba(224, 242, 254, 0)");
      grad.addColorStop(0.5, `rgba(224, 242, 254, ${Math.min(0.22, a).toFixed(3)})`);
      grad.addColorStop(1, "rgba(224, 242, 254, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(sd.x * w, sd.y * h, sd.w * w, 18 + windInt * 14);
    }

    // Crisp parallax snowflakes angled dynamically by live alpine wind
    ctx.fillStyle = "#f0f9ff";
    for (let i = 0; i < snowflakes.length; i++) {
      const s = snowflakes[i];
      s.y += s.speedY * (1 + windInt * 0.65) * dt;
      s.x += (windForce * 0.16 + s.driftX * 0.4 + Math.sin(time * 0.8 + s.phase) * 0.009) * dt;
      if (s.y > 1.03) {
        s.y = -0.02;
        s.x = Math.random();
      }
      if (s.x < -0.02) s.x = 1.02;
      if (s.x > 1.02) s.x = -0.02;

      ctx.globalAlpha = Math.min(0.95, s.alpha * (0.85 + windInt * 0.5));
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moving blizzard squall veil during intense gusts (subtle visibility challenge!)
    if (windInt > 0.52) {
      const veilAlpha = Math.min(0.22, (windInt - 0.52) * 0.46);
      const veil = ctx.createLinearGradient(0, 0, w, h);
      veil.addColorStop(0, `rgba(224, 242, 254, ${(veilAlpha * 0.7).toFixed(3)})`);
      veil.addColorStop(0.5, `rgba(186, 230, 253, ${veilAlpha.toFixed(3)})`);
      veil.addColorStop(1, `rgba(224, 242, 254, ${(veilAlpha * 0.6).toFixed(3)})`);
      ctx.globalAlpha = 1;
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  // Deep glacier crevasse abyss behind gaps between cliffs
  function drawCrevasse(ctx, crv, time) {
    ctx.save();
    const { x, w, topY, bottomY } = crv;

    // Deep vertical glacial void gradient
    const depthGrad = ctx.createLinearGradient(0, topY, 0, bottomY);
    depthGrad.addColorStop(0, "rgba(6, 26, 46, 0.25)");
    depthGrad.addColorStop(0.32, "rgba(3, 19, 36, 0.72)");
    depthGrad.addColorStop(0.72, "rgba(2, 10, 22, 0.94)");
    depthGrad.addColorStop(1, "rgba(1, 6, 14, 0.99)");
    ctx.fillStyle = depthGrad;
    ctx.fillRect(x - 10, topY, w + 20, bottomY - topY);

    // Receding jagged ice walls flanking inside the crevasse
    ctx.fillStyle = "rgba(12, 74, 110, 0.26)";
    ctx.beginPath();
    ctx.moveTo(x - 10, topY);
    ctx.lineTo(x + w * 0.24, topY + 75);
    ctx.lineTo(x + w * 0.14, topY + 190);
    ctx.lineTo(x + w * 0.3, bottomY);
    ctx.lineTo(x - 10, bottomY);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x + w + 10, topY);
    ctx.lineTo(x + w * 0.76, topY + 90);
    ctx.lineTo(x + w * 0.86, topY + 210);
    ctx.lineTo(x + w * 0.68, bottomY);
    ctx.lineTo(x + w + 10, bottomY);
    ctx.closePath();
    ctx.fill();

    // Rising cold frost mist drifting inside the crevasse
    const mistY = topY + 140 + Math.sin(time * 0.8 + x * 0.01) * 14;
    const mistGrad = ctx.createLinearGradient(0, mistY - 90, 0, bottomY);
    mistGrad.addColorStop(0, "rgba(125, 211, 252, 0)");
    mistGrad.addColorStop(0.45, "rgba(125, 211, 252, 0.14)");
    mistGrad.addColorStop(1, "rgba(186, 230, 253, 0.22)");
    ctx.fillStyle = mistGrad;
    ctx.fillRect(x - 10, mistY - 90, w + 20, bottomY - (mistY - 90));
    ctx.restore();
  }

  // Frozen alpine waterfalls & translucent glacier ice veins
  function drawWaterfall(ctx, wf, time) {
    ctx.save();
    const grad = ctx.createLinearGradient(wf.x, wf.y, wf.x + wf.w, wf.y + wf.h);
    grad.addColorStop(0, "rgba(224, 242, 254, 0.58)");
    grad.addColorStop(0.35, "rgba(56, 189, 248, 0.36)");
    grad.addColorStop(1, "rgba(14, 116, 144, 0.1)");
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(wf.x, wf.y);
    ctx.lineTo(wf.x + wf.w, wf.y);
    ctx.lineTo(wf.x + wf.w * 1.12, wf.y + wf.h);
    ctx.lineTo(wf.x - wf.w * 0.12, wf.y + wf.h);
    ctx.closePath();
    ctx.fill();

    // Vertical crystalline ice streaks
    ctx.strokeStyle = "rgba(240, 249, 255, 0.42)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const lx = wf.x + ((i + 0.5) / 3) * wf.w;
      const shimmer = 0.25 + 0.4 * Math.abs(Math.sin(time * 2 + i * 1.7 + wf.x));
      ctx.globalAlpha = shimmer;
      ctx.beginPath();
      ctx.moveTo(lx, wf.y + 6);
      ctx.lineTo(lx + (i - 1) * 3, wf.y + wf.h - 20);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlatform(ctx, plat, time) {
    const pts = plat.points;
    ctx.save();

    // Compute bounding box
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i].x < minX) minX = pts[i].x;
      if (pts[i].x > maxX) maxX = pts[i].x;
      if (pts[i].y < minY) minY = pts[i].y;
      if (pts[i].y > maxY) maxY = pts[i].y;
    }

    // Build main polygon path
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, minY, 0, maxY);
    if (plat.surface === "rock") {
      grad.addColorStop(0, "#3f4f63");
      grad.addColorStop(0.28, "#1e293b");
      grad.addColorStop(1, "#0b1220");
    } else if (plat.surface === "ice") {
      grad.addColorStop(0, "#bae6fd");
      grad.addColorStop(0.18, "#38bdf8");
      grad.addColorStop(0.62, "#0369a1");
      grad.addColorStop(1, "#082f49");
    } else {
      // Snow-capped glacier cliff
      grad.addColorStop(0, "#f0f9ff");
      grad.addColorStop(0.12, "#7dd3fc");
      grad.addColorStop(0.42, "#0284c7");
      grad.addColorStop(0.85, "#0c3559");
      grad.addColorStop(1, "#071f36");
    }
    ctx.fillStyle = grad;
    ctx.fill();

    // Clip interior details
    ctx.save();
    ctx.clip();

    // Internal crystalline glacier facets & diagonal refraction bands
    const facetCount = Math.max(3, Math.floor((maxX - minX) / 85));
    for (let i = 0; i < facetCount; i++) {
      const fx = minX + i * 88;
      ctx.fillStyle =
        plat.surface === "rock"
          ? "rgba(148, 163, 184, 0.05)"
          : "rgba(224, 242, 254, 0.09)";
      ctx.beginPath();
      ctx.moveTo(fx, minY);
      ctx.lineTo(fx + 46, minY);
      ctx.lineTo(fx - 18, maxY);
      ctx.lineTo(fx - 56, maxY);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle rock strata cracks or ice refraction fractures
    ctx.strokeStyle =
      plat.surface === "rock"
        ? "rgba(15, 23, 42, 0.48)"
        : "rgba(224, 242, 254, 0.25)";
    ctx.lineWidth = 1.4;
    const crackCount = Math.max(2, Math.floor((maxX - minX) / 140));
    for (let i = 0; i < crackCount; i++) {
      const cx = minX + 40 + i * 130;
      const cy = minY + 34 + hash(cx + i) * Math.min(120, maxY - minY - 40);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 18, cy + 28);
      ctx.lineTo(cx + 6, cy + 52);
      ctx.stroke();
    }

    // Snow-covered path cap OR glossy ice top sheen
    if (plat.surface === "snow") {
      // Soft overhang shadow beneath snow drift
      ctx.fillStyle = "rgba(3, 105, 161, 0.28)";
      ctx.beginPath();
      ctx.moveTo(pts[0].x - 2, pts[0].y + 18);
      ctx.lineTo(pts[1].x + 2, pts[1].y + 18);
      ctx.lineTo(pts[1].x + 2, pts[1].y + 30);
      ctx.lineTo(pts[0].x - 2, pts[0].y + 30);
      ctx.closePath();
      ctx.fill();

      // Thick sculpted snow drift cap with undulating bottom lobes
      ctx.fillStyle = "#f0f9ff";
      ctx.beginPath();
      ctx.moveTo(pts[0].x - 2, pts[0].y - 2);
      ctx.lineTo(pts[1].x + 2, pts[1].y - 2);
      const topLen = pts[1].x - pts[0].x;
      const lobes = Math.max(4, Math.floor(topLen / 38));
      for (let i = lobes; i >= 0; i--) {
        const t = i / lobes;
        const lx = pts[0].x + topLen * t;
        const ly = pts[0].y + (pts[1].y - pts[0].y) * t + 16 + Math.sin(i * 1.9 + minX * 0.05) * 6;
        ctx.lineTo(lx, ly);
      }
      ctx.closePath();
      ctx.fill();

      // Subtle sparkling frost crystals glinting along the snow path
      for (let i = 0; i < Math.floor(topLen / 46); i++) {
        const sx = pts[0].x + 18 + i * 44;
        const sy = pts[0].y + 6 + hash(sx) * 7;
        const glint = Math.max(0, Math.sin(time * 2.6 + sx * 0.1));
        if (glint > 0.72) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(sx, sy, 1.8 * glint, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (plat.surface === "ice") {
      // Bright glossy specular rim along flat or sloped ice platforms
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + 2);
      ctx.lineTo(pts[1].x, pts[1].y + 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(186, 230, 253, 0.5)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + 10);
      ctx.lineTo(pts[1].x, pts[1].y + 10);
      ctx.stroke();
    }

    ctx.restore();

    // Crisp rim outline
    ctx.strokeStyle =
      plat.surface === "rock" ? "rgba(148, 163, 184, 0.36)" : "rgba(224, 242, 254, 0.62)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Decorative natural icicles hanging beneath overhangs
    if (plat.overhangIcicles) {
      drawHangingIcicles(ctx, minX + 12, maxX - 12, maxY);
    }

    ctx.restore();
  }

  function drawHangingIcicles(ctx, xStart, xEnd, yBase) {
    ctx.save();
    for (let x = xStart; x < xEnd; x += 22) {
      const r = hash(x * 0.73);
      if (r < 0.22) continue;
      const len = 10 + r * 26;
      const halfW = 3 + r * 4;
      const g = ctx.createLinearGradient(x, yBase, x, yBase + len);
      g.addColorStop(0, "rgba(224, 242, 254, 0.88)");
      g.addColorStop(1, "rgba(56, 189, 248, 0.45)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - halfW, yBase);
      ctx.lineTo(x + halfW, yBase);
      ctx.lineTo(x, yBase + len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Snow-laden pines, alpine signposts, expedition flags & stone cairns
  function drawProp(ctx, prop, time) {
    ctx.save();
    ctx.translate(prop.x, prop.y);
    const sc = prop.scale || 1;
    ctx.scale(sc, sc);

    if (prop.type === "pine") {
      // Trunk
      ctx.fillStyle = "#3e2723";
      ctx.fillRect(-4, -18, 8, 18);

      // Layered evergreen boughs dusted with thick snow
      const tiers = [
        { y: -18, w: 26, h: 24 },
        { y: -36, w: 22, h: 22 },
        { y: -52, w: 17, h: 20 },
      ];
      tiers.forEach((t) => {
        ctx.fillStyle = "#0f3d3e";
        ctx.beginPath();
        ctx.moveTo(0, t.y - t.h);
        ctx.lineTo(t.w, t.y + 4);
        ctx.lineTo(-t.w, t.y + 4);
        ctx.closePath();
        ctx.fill();

        // Crisp snow blanket on top half of each bough
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.moveTo(0, t.y - t.h);
        ctx.lineTo(t.w * 0.72, t.y - t.h * 0.2);
        ctx.lineTo(t.w * 0.24, t.y - t.h * 0.32);
        ctx.lineTo(0, t.y - t.h * 0.14);
        ctx.lineTo(-t.w * 0.26, t.y - t.h * 0.32);
        ctx.lineTo(-t.w * 0.72, t.y - t.h * 0.2);
        ctx.closePath();
        ctx.fill();
      });
    } else if (prop.type === "sign") {
      // Wooden alpine trail marker post
      ctx.fillStyle = "#5c4033";
      ctx.fillRect(-3.5, -44, 7, 44);
      const dir = prop.dir || 1;
      ctx.fillStyle = "#78533d";
      ctx.beginPath();
      ctx.moveTo(-12 * dir, -38);
      ctx.lineTo(18 * dir, -38);
      ctx.lineTo(26 * dir, -31);
      ctx.lineTo(18 * dir, -24);
      ctx.lineTo(-12 * dir, -24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#d6c1ae";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Tiny snow cap on signpost
      ctx.fillStyle = "#f0f9ff";
      ctx.fillRect(-10 * dir, -41, 26 * dir, 4);
    } else if (prop.type === "flag") {
      // Expedition pennant fluttering in the mountain breeze
      ctx.fillStyle = "#475569";
      ctx.fillRect(-2, -52, 4, 52);
      const flutter = Math.sin(time * 6.5 + prop.x * 0.05) * 4;
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(2, -50);
      ctx.quadraticCurveTo(18, -48 + flutter, 30, -42 - flutter * 0.5);
      ctx.quadraticCurveTo(16, -36 + flutter * 0.4, 2, -32);
      ctx.closePath();
      ctx.fill();
    } else if (prop.type === "cairn") {
      // Stacked alpine trail stones dusted with snow
      const stones = [
        { y: -6, w: 14, h: 6 },
        { y: -16, w: 10.5, h: 5 },
        { y: -24, w: 7, h: 4 },
      ];
      stones.forEach((s) => {
        ctx.fillStyle = "#475569";
        ctx.beginPath();
        ctx.ellipse(0, s.y, s.w, s.h, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(240, 249, 255, 0.72)";
        ctx.beginPath();
        ctx.ellipse(0, s.y - s.h * 0.45, s.w * 0.72, s.h * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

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

  function drawObstacle(ctx, ob, time) {
    const r = ob.radius || 18;
    ctx.save();
    ctx.translate(ob.x, ob.y);

    // Cold frost aura
    const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.65);
    glow.addColorStop(0, "rgba(244, 63, 94, 0.32)");
    glow.addColorStop(0.55, "rgba(56, 189, 248, 0.25)");
    glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Rotating jagged frost-crystal obstacle
    ctx.rotate(time * 2.2);
    ctx.fillStyle = "#0284c7";
    ctx.strokeStyle = "#f0f9ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i * Math.PI) / spikes;
      const rad = i % 2 === 0 ? r + 4 : r * 0.68;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing warning core
    ctx.fillStyle = "#fb7185";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawGoalBeacon(ctx, goal, time) {
    const pulse = Math.sin(time * 3.5) * 0.14 + 0.86;
    ctx.save();

    // Warm outer ambient glow contrasting sharply with the frozen peaks
    const glow = ctx.createRadialGradient(goal.x, goal.y, 6, goal.x, goal.y, 102 * pulse);
    glow.addColorStop(0, "rgba(254, 240, 138, 0.92)");
    glow.addColorStop(0.32, "rgba(251, 191, 36, 0.42)");
    glow.addColorStop(0.7, "rgba(234, 88, 12, 0.12)");
    glow.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(goal.x, goal.y, 102 * pulse, 0, Math.PI * 2);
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

    // Lantern roof cap with dusting of snow
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(goal.x - 22, goal.y - 16);
    ctx.lineTo(goal.x, goal.y - 31);
    ctx.lineTo(goal.x + 22, goal.y - 16);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#f0f9ff";
    ctx.beginPath();
    ctx.moveTo(goal.x - 16, goal.y - 20);
    ctx.lineTo(goal.x, goal.y - 31);
    ctx.lineTo(goal.x + 16, goal.y - 20);
    ctx.lineTo(goal.x + 9, goal.y - 19);
    ctx.lineTo(goal.x, goal.y - 24);
    ctx.lineTo(goal.x - 9, goal.y - 19);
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

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    glow.addColorStop(0, "rgba(165, 243, 252, 0.88)");
    glow.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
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

    if (isTethered || isHovered) {
      ctx.strokeStyle = isTethered
        ? "rgba(251, 191, 36, 0.28)"
        : "rgba(125, 211, 252, 0.44)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 34 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (!isTethered && isHovered && inRange) {
      ctx.strokeStyle = "rgba(125, 211, 252, 0.48)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(anchor.x, anchor.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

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
    let targetX = null;
    let targetY = null;
    if (b.tether) {
      const anchor = state.level.anchors[b.tether.anchorIndex];
      targetX = anchor.x;
      targetY = anchor.y;
    } else if (b.crateTether && state.crates[b.crateTether.crateIndex]) {
      const crate = state.crates[b.crateTether.crateIndex];
      targetX = crate.x;
      targetY = crate.y;
    } else {
      return;
    }
    const tension = b.tension || 0;

    ctx.save();
    ctx.strokeStyle = "rgba(2, 12, 27, 0.42)";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(targetX, targetY + 2);
    ctx.lineTo(b.x, b.y + 2);
    ctx.stroke();

    const cordColor = tension > 0.65 ? "#fbbf24" : b.crateTether ? "#38bdf8" : "#f43f5e";
    ctx.strokeStyle = cordColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(targetX, targetY);
    if (tension < 0.22) {
      const midX = (targetX + b.x) / 2;
      const midY = (targetY + b.y) / 2 + 12 * (1 - tension * 3) + Math.sin(time * 8) * 1.5;
      ctx.quadraticCurveTo(midX, midY, b.x, b.y);
    } else {
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(targetX, targetY);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();
  }

  function drawSelectionReticle(ctx, obj, time) {
    if (!obj) return;
    const pulse = Math.sin(time * 6) * 3;
    const r = obj.radius + 7 + pulse;

    ctx.save();
    ctx.translate(obj.x, obj.y);

    // Subtle preview line from explorer to selectable crate or piton when in range
    const strokeCol = obj.inRange ? "#38bdf8" : "rgba(148, 163, 184, 0.6)";

    // Animated corner reticle arcs
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI / 2) + time * 0.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0 - 0.35, a0 + 0.35);
      ctx.stroke();
    }

    // Crisp compact floating tooltip pill above selected object
    const label = obj.inRange ? `${obj.label} • ${obj.actionHint}` : `${obj.label} (Out of range)`;
    ctx.font = "700 11px Segoe UI, sans-serif";
    const tw = ctx.measureText(label).width + 18;
    const ty = -r - 22;

    ctx.fillStyle = "rgba(7, 20, 38, 0.88)";
    ctx.strokeStyle = obj.inRange ? "rgba(125, 211, 252, 0.65)" : "rgba(148, 163, 184, 0.4)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-tw / 2, ty - 11, tw, 22, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = obj.inRange ? "#f0f9ff" : "#cbd5e1";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, ty);

    ctx.restore();
  }

  function drawCrate(ctx, c) {
    ctx.save();
    ctx.translate(c.x, c.y);
    const hw = c.w / 2;
    const hh = c.h / 2;

    // Frosted wooden expedition crate
    const g = ctx.createLinearGradient(-hw, -hh, hw, hh);
    g.addColorStop(0, "#b45309");
    g.addColorStop(0.55, "#78350f");
    g.addColorStop(1, "#451a03");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, c.w, c.h, 5);
    ctx.fill();

    // Diagonal brace slats
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-hw + 5, -hh + 5);
    ctx.lineTo(hw - 5, hh - 5);
    ctx.moveTo(hw - 5, -hh + 5);
    ctx.lineTo(-hw + 5, hh - 5);
    ctx.stroke();

    // Outer icy iron frame
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, c.w, c.h, 5);
    ctx.stroke();

    // Thin dusting of snow on top edge
    ctx.fillStyle = "rgba(240, 249, 255, 0.85)";
    ctx.beginPath();
    ctx.roundRect(-hw + 2, -hh - 1, c.w - 4, 6, 3);
    ctx.fill();
    ctx.restore();
  }

  function drawPlate(ctx, pl) {
    ctx.save();
    const h = pl.pressed ? 5 : 10;
    const y = pl.y - h;

    // Base recessed socket
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(pl.x - pl.w / 2 - 4, pl.y - 4, pl.w + 8, 6);

    // Glowing brass / frost pad
    ctx.fillStyle = pl.pressed ? "#fbbf24" : "#38bdf8";
    ctx.strokeStyle = pl.pressed ? "#fef3c7" : "#e0f2fe";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(pl.x - pl.w / 2, y, pl.w, h, 3);
    ctx.fill();
    ctx.stroke();

    if (pl.pressed) {
      const glow = ctx.createRadialGradient(pl.x, pl.y - 4, 4, pl.x, pl.y - 4, 34);
      glow.addColorStop(0, "rgba(251, 191, 36, 0.5)");
      glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(pl.x, pl.y - 4, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLever(ctx, lv, player, time) {
    const near = Math.hypot(player.x - lv.x, player.y - (lv.y - 16)) < 56;
    ctx.save();
    ctx.translate(lv.x, lv.y);

    // Iron base pedestal
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = lv.on ? "#fbbf24" : "#7dd3fc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, -10, 24, 10, 3);
    ctx.fill();
    ctx.stroke();

    // Tilting handle arm
    const angle = lv.on ? 0.55 : -0.55;
    ctx.save();
    ctx.translate(0, -8);
    ctx.rotate(angle);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -26);
    ctx.stroke();

    ctx.fillStyle = lv.on ? "#fbbf24" : "#e11d48";
    ctx.beginPath();
    ctx.arc(0, -27, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Contextual [E] interact badge when explorer stands beside lever
    if (near) {
      const bob = Math.sin(time * 6) * 2.5;
      ctx.fillStyle = "rgba(11, 25, 44, 0.88)";
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-12, -62 + bob, 24, 20, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f0f9ff";
      ctx.font = "700 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("E", 0, -52 + bob);
    }

    ctx.restore();
  }

  function drawGate(ctx, g) {
    ctx.save();
    // Guide rails anchored in ice
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    ctx.fillRect(g.x - 2, g.y - 6, 4, g.h + 6);
    ctx.fillRect(g.x + g.w - 2, g.y - 6, 4, g.h + 6);

    const slide = g.openAmount * (g.h - 10);
    const curY = g.y - slide;

    // Translucent glacier ice barrier slab
    const grad = ctx.createLinearGradient(g.x, curY, g.x + g.w, curY + g.h);
    grad.addColorStop(0, "rgba(224, 242, 254, 0.92)");
    grad.addColorStop(0.5, "rgba(56, 189, 248, 0.78)");
    grad.addColorStop(1, "rgba(14, 116, 144, 0.88)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(g.x, curY, g.w, g.h, 4);
    ctx.fill();

    ctx.strokeStyle = "#f0f9ff";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Brass lock band across center
    ctx.fillStyle = g.openAmount > 0.35 ? "#fbbf24" : "#64748b";
    ctx.fillRect(g.x - 2, curY + g.h * 0.46, g.w + 4, 8);
    ctx.restore();
  }

  function drawBobbin(ctx, b, time) {
    // Subtle movement trail when swinging or sliding fast
    if (b.trail.length > 1 && Math.hypot(b.vx, b.vy) > 150) {
      ctx.save();
      for (let i = 1; i < b.trail.length; i++) {
        const p0 = b.trail[i - 1];
        const p1 = b.trail[i];
        const alpha = (i / b.trail.length) * 0.22;
        ctx.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
        ctx.lineWidth = (i / b.trail.length) * 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Flowing amber wool scarf trailing behind the explorer
    if (b.scarf && b.scarf.length > 1) {
      ctx.save();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 6.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(b.scarf[0].x, b.scarf[0].y);
      for (let i = 1; i < b.scarf.length; i++) {
        ctx.lineTo(b.scarf[i].x, b.scarf[i].y);
      }
      ctx.stroke();

      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.scarf[0].x, b.scarf[0].y - 1);
      for (let i = 1; i < b.scarf.length; i++) {
        ctx.lineTo(b.scarf[i].x, b.scarf[i].y - 1);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(b.x, b.y);

    // Subtle body tilt based on horizontal speed / swing
    const lean = Math.max(-0.22, Math.min(0.22, b.vx * 0.00045));
    ctx.rotate(lean);

    const f = b.facing || 1;
    const isMoving = b.grounded && Math.abs(b.vx) > 15;
    const stride = isMoving ? Math.sin(b.walkCycle) * 6 : b.grounded ? 0 : 4;

    // Snow boots (animated walk / jump)
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.ellipse(-5 + stride * 0.6, 17, 6, 4.2, 0, 0, Math.PI * 2);
    ctx.ellipse(5 - stride * 0.6, 17, 6, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm crimson alpine parka torso
    const coat = ctx.createLinearGradient(-12, -2, 12, 16);
    coat.addColorStop(0, "#f43f5e");
    coat.addColorStop(1, "#be123c");
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.roundRect(-12, -2, 24, 18, 8);
    ctx.fill();
    ctx.strokeStyle = "#ffe4e6";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Cream fur coat trim along bottom hem
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.roundRect(-13, 12, 26, 5, 3);
    ctx.fill();

    // Head & cream fur-trimmed parka hood
    ctx.fillStyle = "#e11d48";
    ctx.beginPath();
    ctx.arc(0, -10, 12.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.ellipse(f * 3.5, -10, 9.5, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Explorer face
    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.ellipse(f * 4.5, -9.5, 6.8, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Reflective cyan alpine goggles
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.roundRect(f * 1.5 - 3, -14.5, 11, 6.5, 3);
    ctx.fill();
    ctx.fillStyle = "#67e8f9";
    ctx.beginPath();
    ctx.roundRect(f * 1.5 - 1.5, -13.2, 8, 4, 2);
    ctx.fill();

    // Brass Glacier Bobbin carried in explorer's front mitten
    const bobX = f * 13;
    const bobY = b.tether ? -4 + Math.sin(time * 8) * 1.5 : 5;
    ctx.fillStyle = "#f59e0b";
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bobX, bobY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e11d48";
    ctx.beginPath();
    ctx.arc(bobX, bobY, 2.5 + 1.6 * b.cordRemaining, 0, Math.PI * 2);
    ctx.fill();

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
    drawSnowfall(ctx, width, height, time, dt, state.wind);
    if (state.wind && window.GlacierWind) {
      window.GlacierWind.drawWindStreaks(ctx, width, height, state.wind, time, dt);
    }

    ctx.save();
    ctx.translate(view.offsetX, view.offsetY);
    ctx.scale(view.scale, view.scale);
    ctx.translate(-view.camX, -view.camY);

    // Deep crevasses behind gaps
    if (state.level.crevasses) {
      for (let i = 0; i < state.level.crevasses.length; i++) {
        drawCrevasse(ctx, state.level.crevasses[i], time);
      }
    }

    // Background props (pines, signposts, flags, cairns) behind cliff lips
    if (state.level.props) {
      for (let i = 0; i < state.level.props.length; i++) {
        drawProp(ctx, state.level.props[i], time);
      }
    }

    // Phase 5 & 18: Main Glacier Bobbin tensioned thread puzzle assemblies
    if (state.patterns && window.GlacierBobbinSystem) {
      for (let i = 0; i < state.patterns.length; i++) {
        window.GlacierBobbinSystem.drawPattern(ctx, state.patterns[i], view.pointerWorld, time);
      }
    } else if (state.pattern && window.GlacierBobbinSystem) {
      window.GlacierBobbinSystem.drawPattern(ctx, state.pattern, view.pointerWorld, time);
    }

    // Ice platforms & snow-covered cliffs
    for (let i = 0; i < state.level.platforms.length; i++) {
      drawPlatform(ctx, state.level.platforms[i], time);
    }

    // Phase 6: Walkable thread bridges spanning dangerous crevasses
    if (state.bridges && window.GlacierBridges) {
      window.GlacierBridges.drawBridges(ctx, state.bridges, view.pointerWorld, time);
    }

    // Frozen waterfalls / glacier ice veins over cliff faces
    if (state.level.waterfalls) {
      for (let i = 0; i < state.level.waterfalls.length; i++) {
        drawWaterfall(ctx, state.level.waterfalls[i], time);
      }
    }

    // Ice gates & pressure plates & pull levers
    if (state.plates) {
      for (let i = 0; i < state.plates.length; i++) {
        drawPlate(ctx, state.plates[i]);
      }
    }
    if (state.gates) {
      for (let i = 0; i < state.gates.length; i++) {
        drawGate(ctx, state.gates[i]);
      }
    }
    if (state.levers) {
      for (let i = 0; i < state.levers.length; i++) {
        drawLever(ctx, state.levers[i], state.bobbin, time);
      }
    }

    // Pushable ice crates
    if (state.crates) {
      for (let i = 0; i < state.crates.length; i++) {
        drawCrate(ctx, state.crates[i]);
      }
    }

    // Spikes
    for (let i = 0; i < state.level.spikes.length; i++) {
      drawSpike(ctx, state.level.spikes[i]);
    }

    // Moving Frost Sentinel Obstacles
    if (state.obstacles) {
      for (let i = 0; i < state.obstacles.length; i++) {
        drawObstacle(ctx, state.obstacles[i], time);
      }
    }

    // Goal beacon
    drawGoalBeacon(ctx, state.level.goal, time);

    // Crystals
    for (let i = 0; i < state.crystals.length; i++) {
      drawCrystal(ctx, state.crystals[i], time);
    }

    // Tether
    drawTether(ctx, state, time);

    // Anchors
    for (let i = 0; i < state.level.anchors.length; i++) {
      drawAnchor(ctx, state.level.anchors[i], i, state, view.hoveredAnchor, time);
    }

    // Explorer player character holding the Glacier Bobbin
    drawBobbin(ctx, state.bobbin, time);

    // Active keyboard/mouse selection reticle & floating hint
    if (view.selectedObject) {
      drawSelectionReticle(ctx, view.selectedObject, time);
    }

    // Particles
    drawParticles(ctx, state.particles);

    ctx.restore();
  }

  return { render };
})();
