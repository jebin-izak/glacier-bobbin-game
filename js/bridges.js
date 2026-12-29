// Walkable Thread Bridge System — Phase 9: Locked Stable Bridges Over Crevasses
window.GlacierBridges = (function () {
  const MAX_SPAN = 640;
  const STABLE_TENSION = 0.58;

  function initBridgeState(level) {
    const blocks = (level.bridgeBlocks || []).map((b, i) => {
      // Auto-orient left-ish blocks right (0) and right-ish blocks left (PI) if unspecified
      const defaultAngle = b.x < level.world.width * 0.5 ? 0 : Math.PI;
      return {
        id: i,
        x: b.x,
        y: b.y,
        polarity: b.polarity === "-" ? "-" : "+",
        angle: typeof b.angle === "number" ? b.angle : defaultAngle,
      };
    });
    return {
      blocks,
      spans: [], // { a, b, opposite, tension (0.2..1), loadSag, loadTargetSag, vibrate }
      activeBlock: -1,
      selectedBlock: -1,
      selectedSpan: -1,
    };
  }

  function moveBlock(bs, idx, wx, wy, world) {
    if (!bs || idx < 0 || idx >= bs.blocks.length) return false;
    const b = bs.blocks[idx];
    const maxW = world ? world.width - 24 : 2000;
    const maxH = world ? world.height - 24 : 1200;
    b.x = Math.max(24, Math.min(maxW, wx));
    b.y = Math.max(24, Math.min(maxH, wy));
    return true;
  }

  function rotateBlock(bs, idx, deltaRad) {
    if (!bs || idx < 0 || idx >= bs.blocks.length) return false;
    const b = bs.blocks[idx];
    b.angle = (b.angle + deltaRad) % (Math.PI * 2);
    if (b.angle < 0) b.angle += Math.PI * 2;
    return true;
  }

  function angleDiff(a, b) {
    let d = Math.abs(a - b) % (Math.PI * 2);
    if (d > Math.PI) d = Math.PI * 2 - d;
    return d;
  }

  function isSpanAligned(bs, sp) {
    const ba = bs.blocks[sp.a];
    const bb = bs.blocks[sp.b];
    if (!ba || !bb || !sp.opposite) return false;
    const dirAB = Math.atan2(bb.y - ba.y, bb.x - ba.x);
    const dirBA = dirAB + Math.PI;
    return angleDiff(ba.angle, dirAB) < 1.15 && angleDiff(bb.angle, dirBA) < 1.15;
  }

  function sameSpan(s, a, b) {
    return (s.a === a && s.b === b) || (s.a === b && s.b === a);
  }

  function areOpposite(ba, bb) {
    return ba && bb && ba.polarity !== bb.polarity;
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
    // Repelling same-polarity cables refuse to hold tension and sag deeply
    const effectiveTension = span.opposite ? span.tension : Math.min(0.28, span.tension);
    const slackSag = Math.max(2, (1 - effectiveTension) * 74);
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
    bs.selectedBlock = idx;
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

    // Check limited thread spool budget before building bridge!
    if (callbacks && callbacks.canSpend && !callbacks.canSpend(d)) {
      if (callbacks.onOutOfThread) callbacks.onOutOfThread(bb);
      return false;
    }

    const opposite = areOpposite(ba, bb);
    // Opposite polarity (+ / -) snaps into a stable firm bridge;
    // Same polarity (+ / + or - / -) creates a repelling unstable spark-cable!
    const span = {
      a,
      b,
      opposite,
      tension: opposite ? 0.76 : 0.25,
      length: d,
      loadSag: 0,
      loadTargetSag: 0,
      vibrate: 1.0,
    };
    bs.spans.push(span);
    bs.selectedSpan = bs.spans.length - 1;
    bs.activeBlock = -1;
    if (callbacks && callbacks.onSpend) callbacks.onSpend(d);

    if (opposite) {
      if (callbacks && callbacks.onBuilt) callbacks.onBuilt(span, ba, bb);
    } else {
      if (callbacks && callbacks.onRepel) callbacks.onRepel(span, ba, bb);
    }
    return true;
  }

  function adjustSpanTension(bs, delta, callbacks) {
    if (!bs || bs.spans.length === 0) return false;
    if (bs.selectedSpan < 0 || bs.selectedSpan >= bs.spans.length) {
      bs.selectedSpan = bs.spans.length - 1;
    }
    const sp = bs.spans[bs.selectedSpan];
    const prev = sp.tension;
    const maxAllowed = sp.opposite ? 1.0 : 0.3;
    sp.tension = Math.max(0.2, Math.min(maxAllowed, sp.tension + delta));
    if (Math.abs(sp.tension - prev) < 0.002) return false;
    sp.vibrate = 0.7;
    if (callbacks && callbacks.onTune) callbacks.onTune(sp.tension, sp.opposite);
    return true;
  }

  function removeSpan(bs, idx, callbacks) {
    if (!bs || bs.spans.length === 0) return false;
    const target = idx !== undefined && idx >= 0 ? idx : bs.spans.length - 1;
    if (target < 0 || target >= bs.spans.length) return false;
    const removed = bs.spans.splice(target, 1)[0];
    bs.selectedSpan = bs.spans.length - 1;
    if (callbacks && callbacks.onRefund && removed && removed.length) {
      callbacks.onRefund(removed.length);
    }
    if (callbacks && callbacks.onRemove) callbacks.onRemove();
    return true;
  }

  function getBridgeIntegrity(bs, sp) {
    if (!bs || !sp) {
      return { opposite: false, aligned: false, tensioned: false, locked: false, label: "INVALID" };
    }
    const opposite = !!sp.opposite;
    const aligned = opposite ? isSpanAligned(bs, sp) : false;
    const tensioned = sp.tension >= STABLE_TENSION;
    const locked = opposite && aligned && tensioned;
    let label = "⚠ REPELLING (PAIR + WITH −)";
    if (locked) label = "✦ LOCKED BRIDGE";
    else if (opposite && !aligned) label = "↻ ROTATE BLOCKS [ ] TO LOCK";
    else if (opposite && !tensioned) label = `SLACK +/− ${Math.round(sp.tension * 100)}%`;
    return { opposite, aligned, tensioned, locked, label };
  }

  function isSpanStable(sp, bs) {
    if (!sp || !sp.opposite) return false;
    if (bs) return getBridgeIntegrity(bs, sp).locked;
    return sp.tension >= STABLE_TENSION;
  }

  function getCrevasseBridgeStatus(bs, crevasses) {
    const list = crevasses || [];
    if (!bs || list.length === 0) return { bridged: 0, total: 0 };
    let bridged = 0;
    for (let i = 0; i < list.length; i++) {
      const cr = list[i];
      const crLeft = cr.x + 28;
      const crRight = cr.x + cr.w - 28;
      const hasBridge = bs.spans.some((sp) => {
        if (!getBridgeIntegrity(bs, sp).locked) return false;
        const ep = getSpanEndpoints(bs, sp);
        if (!ep) return false;
        return ep.left.x <= crLeft && ep.right.x >= crRight;
      });
      if (hasBridge) bridged += 1;
    }
    return { bridged, total: list.length };
  }

  function update(bs, dt, callbacks) {
    if (!bs) return;
    for (let i = 0; i < bs.spans.length; i++) {
      const sp = bs.spans[i];
      const integrity = getBridgeIntegrity(bs, sp);
      const wasLocked = sp.wasLocked || false;
      sp.locked = integrity.locked;
      sp.wasLocked = integrity.locked;
      sp.lockProgress = sp.lockProgress || 0;
      const targetLock = integrity.locked ? 1 : 0;
      sp.lockProgress += (targetLock - sp.lockProgress) * Math.min(1, dt * 6);

      if (integrity.locked && !wasLocked && callbacks && callbacks.onLock) {
        callbacks.onLock(sp, bs.blocks[sp.a], bs.blocks[sp.b]);
      }

      sp.loadSag += (sp.loadTargetSag - sp.loadSag) * Math.min(1, dt * 10);
      sp.loadTargetSag = 0;
      sp.vibrate = Math.max(0, sp.vibrate - dt * 2.5);
    }
  }

  function drawBridges(ctx, bs, pointerWorld, time) {
    if (!bs || bs.blocks.length === 0) return;
    ctx.save();

    // 1. Draw constructed thread bridges (locked crystal bridge vs unaligned/slack vs repelling)
    for (let i = 0; i < bs.spans.length; i++) {
      const sp = bs.spans[i];
      const ep = getSpanEndpoints(bs, sp);
      if (!ep) continue;
      const { left, right } = ep;
      const integrity = getBridgeIntegrity(bs, sp);
      const locked = integrity.locked;
      const stable = integrity.tensioned && integrity.opposite;
      const repelling = !sp.opposite;
      const isSelected = i === bs.selectedSpan;
      const dist = Math.hypot(right.x - left.x, right.y - left.y);
      const slats = Math.max(6, Math.floor(dist / 22));
      const jitter = repelling ? Math.sin(time * 38 + i) * 3.5 : 0;

      // Reinforced under-bridge arch truss when LOCKED over a crevasse!
      if (locked && !repelling) {
        ctx.save();
        ctx.strokeStyle = "rgba(186, 230, 253, 0.42)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        const midX = (left.x + right.x) / 2;
        const archDip = Math.min(44, dist * 0.09);
        ctx.moveTo(left.x, left.y + 4);
        ctx.quadraticCurveTo(midX, Math.max(left.y, right.y) + archDip, right.x, right.y + 4);
        ctx.stroke();
        ctx.restore();
      }

      // Halo glow under bridge
      ctx.strokeStyle = repelling
        ? "rgba(244, 63, 94, 0.34)"
        : locked
          ? "rgba(251, 191, 36, 0.34)"
          : isSelected
            ? "rgba(56, 189, 248, 0.36)"
            : stable
              ? "rgba(251, 191, 36, 0.2)"
              : "rgba(56, 189, 248, 0.18)";
      ctx.lineWidth = locked ? 16 : 14;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let s = 0; s <= slats; s++) {
        const x = left.x + ((right.x - left.x) * s) / slats;
        const y = bridgeYAtX(bs, sp, x) + (repelling ? Math.sin(time * 42 + s) * 2.8 : 0);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Secondary upper handrail cord
      ctx.strokeStyle = repelling
        ? "rgba(251, 113, 133, 0.65)"
        : stable
          ? "rgba(251, 191, 36, 0.56)"
          : "rgba(125, 211, 252, 0.45)";
      ctx.lineWidth = 1.6;
      if (repelling) ctx.setLineDash([6, 6]);
      ctx.beginPath();
      for (let s = 0; s <= slats; s++) {
        const x = left.x + ((right.x - left.x) * s) / slats;
        const y = bridgeYAtX(bs, sp, x) - 10 + jitter;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Primary load-bearing braided cable
      ctx.strokeStyle = repelling ? "#f43f5e" : stable ? "#fbbf24" : "#38bdf8";
      ctx.lineWidth = isSelected ? 5.2 : 4.2;
      ctx.lineCap = "round";
      if (repelling) ctx.setLineDash([9, 5]);
      ctx.beginPath();
      for (let s = 0; s <= slats; s++) {
        const x = left.x + ((right.x - left.x) * s) / slats;
        const y = bridgeYAtX(bs, sp, x) + (repelling ? Math.sin(time * 40 + s * 1.4) * 3.2 : 0);
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Timber / frosted slat treads on opposite-polarity bridges only (mismatched stays broken!)
      if (!repelling) {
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
      }

      // Status pill (shown when repelling, unaligned, or selected)
      if (repelling || !locked || isSelected) {
        const midX = (left.x + right.x) / 2;
        const midY = bridgeYAtX(bs, sp, midX) - 28;
        const label = integrity.label;
        ctx.font = "700 10px Segoe UI, sans-serif";
        const tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = "rgba(7, 20, 38, 0.9)";
        ctx.strokeStyle = repelling ? "#f43f5e" : locked ? "#fbbf24" : "#38bdf8";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(midX - tw / 2, midY - 9, tw, 18, 999);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = repelling ? "#fda4af" : locked ? "#fde68a" : "#bae6fd";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, midX, midY);
      }
    }

    // 2. Live elastic preview cable from activeBlock to cursor
    if (bs.activeBlock !== -1 && pointerWorld) {
      const ba = bs.blocks[bs.activeBlock];
      ctx.strokeStyle = ba.polarity === "+" ? "rgba(251, 191, 36, 0.78)" : "rgba(56, 189, 248, 0.78)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(ba.x, ba.y);
      ctx.lineTo(pointerWorld.x, pointerWorld.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Draw Polarity Mooring Blocks (+ Warm Amber / − Frost Cyan)
    const activeBlk = bs.activeBlock !== -1 ? bs.blocks[bs.activeBlock] : null;
    for (let i = 0; i < bs.blocks.length; i++) {
      const b = bs.blocks[i];
      const isPos = b.polarity === "+";
      const isActive = i === bs.activeBlock;
      const isCompatible = activeBlk && !isActive && activeBlk.polarity !== b.polarity;
      const isMismatch = activeBlk && !isActive && activeBlk.polarity === b.polarity;
      const pulse = 0.8 + Math.sin(time * 4.5 + i) * 0.2;

      // Highlight compatible opposite-polarity blocks brightly while connecting!
      const glowRadius = isActive || isCompatible ? 30 : 20 * pulse;
      const glow = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, glowRadius);
      if (isMismatch) {
        glow.addColorStop(0, "rgba(244, 63, 94, 0.45)");
        glow.addColorStop(1, "rgba(244, 63, 94, 0)");
      } else if (isPos) {
        glow.addColorStop(0, isCompatible ? "rgba(251, 191, 36, 0.88)" : "rgba(251, 191, 36, 0.56)");
        glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      } else {
        glow.addColorStop(0, isCompatible ? "rgba(56, 189, 248, 0.88)" : "rgba(56, 189, 248, 0.56)");
        glow.addColorStop(1, "rgba(56, 189, 248, 0)");
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(b.x, b.y, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Dashed attraction ring around opposite-polarity targets
      if (isCompatible) {
        ctx.strokeStyle = isPos ? "#fbbf24" : "#38bdf8";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(b.x, b.y, 20 + Math.sin(time * 7) * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Mooring block body rotated cleanly around its center
      const isSelectedBlk = i === bs.selectedBlock;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle || 0);

      // Directional brass connector nozzle pointing along block's facing angle
      ctx.fillStyle = isPos ? "#fbbf24" : "#38bdf8";
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(12, -5);
      ctx.lineTo(20, 0);
      ctx.lineTo(12, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Main block body colored by polarity
      ctx.fillStyle = isPos ? "#78350f" : "#0c4a6e";
      ctx.strokeStyle = isMismatch
        ? "#f43f5e"
        : isSelectedBlk
          ? "#ffffff"
          : isPos
            ? "#fbbf24"
            : "#7dd3fc";
      ctx.lineWidth = isActive || isCompatible || isSelectedBlk ? 3 : 2.3;
      ctx.beginPath();
      ctx.roundRect(-13, -13, 26, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // Crisp upright + or − polarity symbol
      ctx.fillStyle = isPos ? "#fef08a" : "#e0f2fe";
      ctx.font = "900 17px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isPos ? "+" : "−", b.x, b.y + 1);

      // Subtle floating transform tooltip under selected block
      if (isSelectedBlk) {
        const deg = Math.round(((b.angle || 0) * 180) / Math.PI);
        const tip = `BLOCK ${b.polarity} (${deg}°) • DRAG: MOVE • [ ]: ROTATE`;
        ctx.font = "700 10px Segoe UI, sans-serif";
        const tw = ctx.measureText(tip).width + 16;
        const ty = b.y + 30;
        ctx.fillStyle = "rgba(7, 20, 38, 0.88)";
        ctx.strokeStyle = isPos ? "rgba(251, 191, 36, 0.7)" : "rgba(125, 211, 252, 0.7)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.roundRect(b.x - tw / 2, ty - 9, tw, 18, 999);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#f0f9ff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tip, b.x, ty);
      }
    }

    ctx.restore();
  }

  return {
    initBridgeState,
    moveBlock,
    rotateBlock,
    isSpanAligned,
    getBridgeIntegrity,
    getCrevasseBridgeStatus,
    bridgeYAtX,
    areOpposite,
    isSpanStable,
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
