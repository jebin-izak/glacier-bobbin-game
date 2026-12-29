// Walkable Thread Bridge System — Phase 6: Connect blocks across dangerous crevasses
window.GlacierBridges = (function () {
  const MAX_SPAN = 640;
  const STABLE_TENSION = 0.58;

  function initBridgeState(level) {
    const blocks = (level.bridgeBlocks || []).map((b, i) => ({
      id: i,
      x: b.x,
      y: b.y,
    }));
    return {
      blocks,
      spans: [], // { a, b, tension (0.25..1), loadSag, loadTargetSag, vibrate }
      activeBlock: -1,
      selectedSpan: -1,
    };
  }

  function sameSpan(s, a, b) {
    return (s.a === a && s.b === b) || (s.a === b && s.b === a);
  }

  function getSpanEndpoints(bs, span) {
    const p1 = bs.blocks[span.a];
    const p2 = bs.blocks[span.b];
    if (!p1 || !p2) return null;
    return p1.x <= p2.x ? { left: p1, right: p2 } : { left: p2, right: p1 };
  }

  // Exact quadratic Bezier y(x) for smooth walkable catenary bridge surface
  function bridgeYAtX(bs, span, x) {
    const ep = getSpanEndpoints(bs, span);
    if (!ep) return null;
    const { left, right } = ep;
    if (x < left.x - 4 || x > right.x + 4) return null;
    const dx = Math.max(1, right.x - left.x);
    const t = Math.max(0, Math.min(1, (x - left.x) / dx));
    const baseY = left.y + (right.y - left.y) * t;
    // Sag peaks at t = 0.5; tightening tension flattens the bridge dramatically
    const slackSag = Math.max(2, (1 - span.tension) * 74);
    const totalSag = slackSag + (span.loadSag || 0);
    return baseY + 4 * totalSag * t * (1 - t);
  }

  function findBlockAtPoint(bs, wx, wy, radius) {
    if (!bs) return -1;
    const r = radius || 30;
    let best = -1;
    let bestD = r;
    for (let i = 0; i < bs.blocks.length; i++) {
      const b = bs.blocks[i];
      const d = Math.hypot(wx - b.x, wy - b.y);
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function findSpanAtPoint(bs, wx, wy, threshold) {
    if (!bs) return -1;
    const maxD = threshold || 20;
    let best = -1;
    let bestD = maxD;
    for (let i = 0; i < bs.spans.length; i++) {
      const sp = bs.spans[i];
      const by = bridgeYAtX(bs, sp, wx);
      if (by === null) continue;
      const d = Math.abs(wy - by);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function clickBlock(bs, idx, callbacks) {
    if (!bs || idx < 0 || idx >= bs.blocks.length) return false;
    if (bs.activeBlock === -1) {
      bs.activeBlock = idx;
      bs.selectedSpan = -1;
      if (callbacks && callbacks.onStart) callbacks.onStart(bs.blocks[idx]);
      return true;
    }

    if (bs.activeBlock === idx) {
      bs.activeBlock = -1;
      return true;
    }

    const a = bs.activeBlock;
    const b = idx;
    const ba = bs.blocks[a];
    const bb = bs.blocks[b];
    const d = Math.hypot(bb.x - ba.x, bb.y - ba.y);
    if (d > MAX_SPAN) {
      bs.activeBlock = idx;
      return true;
    }

    const existing = bs.spans.findIndex((sp) => sameSpan(sp, a, b));
    if (existing !== -1) {
      bs.selectedSpan = existing;
      bs.activeBlock = -1;
      if (callbacks && callbacks.onSelect) callbacks.onSelect(bs.spans[existing]);
      return true;
    }

    // Create a walkable thread bridge starting comfortably firm (0.72) so players can walk immediately
    // or loosen/tighten with W/S or Mouse Wheel!
    const span = {
      a,
      b,
      tension: 0.72,
      loadSag: 0,
      loadTargetSag: 0,
      vibrate: 1.0,
    };
    bs.spans.push(span);
    bs.selectedSpan = bs.spans.length - 1;
    bs.activeBlock = -1;

    if (callbacks && callbacks.onBuilt) callbacks.onBuilt(span, ba, bb);
    return true;
  }

  function adjustSpanTension(bs, delta, callbacks) {
    if (!bs || bs.spans.length === 0) return false;
    if (bs.selectedSpan < 0 || bs.selectedSpan >= bs.spans.length) {
      bs.selectedSpan = bs.spans.length - 1;
    }
    const sp = bs.spans[bs.selectedSpan];
    const prev = sp.tension;
    sp.tension = Math.max(0.2, Math.min(1.0, sp.tension + delta));
    if (Math.abs(sp.tension - prev) < 0.002) return false;
    sp.vibrate = 0.7;
    if (callbacks && callbacks.onTune) callbacks.onTune(sp.tension);
    return true;
  }

  function removeSpan(bs, idx, callbacks) {
    if (!bs || bs.spans.length === 0) return false;
    const target = idx !== undefined && idx >= 0 ? idx : bs.spans.length - 1;
    if (target < 0 || target >= bs.spans.length) return false;
    bs.spans.splice(target, 1);
    bs.selectedSpan = bs.spans.length - 1;
    if (callbacks && callbacks.onRemove) callbacks.onRemove();
    return true;
  }

  function update(bs, dt) {
    if (!bs) return;
    for (let i = 0; i < bs.spans.length; i++) {
      const sp = bs.spans[i];
      sp.loadSag += (sp.loadTargetSag - sp.loadSag) * Math.min(1, dt * 10);
      sp.loadTargetSag = 0;
      sp.vibrate = Math.max(0, sp.vibrate - dt * 2.5);
    }
  }

  function drawBridges(ctx, bs, pointerWorld, time) {
    if (!bs || bs.blocks.length === 0) return;
    ctx.save();

    // 1. Draw constructed thread bridges (twin braided cables + frost/wood slat treads)
    for (let i = 0; i < bs.spans.length; i++) {
      const sp = bs.spans[i];
      const ep = getSpanEndpoints(bs, sp);
      if (!ep) continue;
      const { left, right } = ep;
      const stable = sp.tension >= STABLE_TENSION;
      const isSelected = i === bs.selectedSpan;
      const dist = Math.hypot(right.x - left.x, right.y - left.y);
      const slats = Math.max(6, Math.floor(dist / 22));

      // Subtle glowing guide halo under stable or selected bridge
      if (stable || isSelected) {
        ctx.strokeStyle = isSelected
          ? "rgba(56, 189, 248, 0.36)"
          : "rgba(251, 191, 36, 0.22)";
        ctx.lineWidth = 14;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let s = 0; s <= slats; s++) {
          const x = left.x + ((right.x - left.x) * s) / slats;
          const y = bridgeYAtX(bs, sp, x);
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Secondary upper handrail cord for alpine suspension bridge silhouette
      ctx.strokeStyle = stable ? "rgba(251, 191, 36, 0.52)" : "rgba(125, 211, 252, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let s = 0; s <= slats; s++) {
        const x = left.x + ((right.x - left.x) * s) / slats;
        const y = bridgeYAtX(bs, sp, x) - 10;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Primary braided load-bearing bridge cable
      ctx.strokeStyle = stable ? "#fbbf24" : "#38bdf8";
      ctx.lineWidth = isSelected ? 5.2 : 4.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let s = 0; s <= slats; s++) {
        const x = left.x + ((right.x - left.x) * s) / slats;
        const y = bridgeYAtX(bs, sp, x);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Individual alpine timber / frosted slat treads + vertical cord ties
      for (let s = 1; s < slats; s++) {
        const x = left.x + ((right.x - left.x) * s) / slats;
        const y = bridgeYAtX(bs, sp, x);
        if (s % 2 === 0) {
          ctx.strokeStyle = "rgba(240, 249, 255, 0.35)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, y - 10);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        ctx.fillStyle = stable ? "#92400e" : "#1e3a5f";
        ctx.strokeStyle = stable ? "#fde68a" : "#bae6fd";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(x - 7, y - 2, 14, 6, 2);
        ctx.fill();
        ctx.stroke();
      }

      // Small compact stability readout when bridge is selected
      if (isSelected) {
        const midX = (left.x + right.x) / 2;
        const midY = bridgeYAtX(bs, sp, midX) - 28;
        const pct = Math.round(sp.tension * 100);
        const label = stable ? `BRIDGE STABLE ${pct}%` : `BRIDGE SLACK ${pct}%`;
        ctx.font = "700 10px Segoe UI, sans-serif";
        const tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = "rgba(7, 20, 38, 0.88)";
        ctx.strokeStyle = stable ? "#fbbf24" : "#38bdf8";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(midX - tw / 2, midY - 9, tw, 18, 999);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = stable ? "#fde68a" : "#bae6fd";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, midX, midY);
      }
    }

    // 2. Live elastic preview bridge cable from activeBlock to cursor
    if (bs.activeBlock !== -1 && pointerWorld) {
      const ba = bs.blocks[bs.activeBlock];
      ctx.strokeStyle = "rgba(251, 191, 36, 0.72)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(ba.x, ba.y);
      ctx.lineTo(pointerWorld.x, pointerWorld.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Draw frosted timber & brass mooring blocks on cliff edges
    for (let i = 0; i < bs.blocks.length; i++) {
      const b = bs.blocks[i];
      const isActive = i === bs.activeBlock;
      const pulse = 0.8 + Math.sin(time * 4.5 + i) * 0.2;

      const glow = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, isActive ? 28 : 19 * pulse);
      glow.addColorStop(0, isActive ? "rgba(251, 191, 36, 0.75)" : "rgba(56, 189, 248, 0.48)");
      glow.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(b.x, b.y, isActive ? 28 : 19 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Sturdy bollard block body
      ctx.fillStyle = "#451a03";
      ctx.strokeStyle = isActive ? "#fbbf24" : "#bae6fd";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(b.x - 11, b.y - 11, 22, 22, 5);
      ctx.fill();
      ctx.stroke();

      // Snow dusting cap
      ctx.fillStyle = "#f0f9ff";
      ctx.beginPath();
      ctx.roundRect(b.x - 10, b.y - 12, 20, 5, 2.5);
      ctx.fill();

      // Brass tie ring center
      ctx.fillStyle = isActive ? "#fef08a" : "#f59e0b";
      ctx.beginPath();
      ctx.arc(b.x, b.y + 1, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.restore();
  }

  return {
    initBridgeState,
    bridgeYAtX,
    findBlockAtPoint,
    findSpanAtPoint,
    clickBlock,
    adjustSpanTension,
    removeSpan,
    update,
    drawBridges,
    STABLE_TENSION,
    MAX_SPAN,
  };
})();
