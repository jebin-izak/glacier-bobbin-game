// Main Glacier Bobbin System — Phase 5: Wind & Control Tensioned Threads for Puzzle Patterns
window.GlacierBobbinSystem = (function () {
  const SWEET_MIN = 0.6;
  const SWEET_MAX = 0.92;

  function initPatternState(level) {
    if (!level.pattern) return null;
    return createSinglePattern(level.pattern);
  }

  function createSinglePattern(p) {
    return {
      name: p.name,
      gateId: p.gateId,
      nodes: p.nodes.map((n) => ({ x: n.x, y: n.y })),
      targetEdges: p.edges.map((e) => [e[0], e[1]]),
      threads: [], // { a, b, tension (0..1), vibrate, length }
      activePeg: -1,
      selectedThread: -1,
      complete: false,
    };
  }

  function initPatternsState(level) {
    if (Array.isArray(level.patterns) && level.patterns.length > 0) {
      return level.patterns.map(createSinglePattern);
    }
    if (level.pattern) {
      return [createSinglePattern(level.pattern)];
    }
    return [];
  }

  function findPegAcrossPatterns(patterns, wx, wy, radius) {
    if (!patterns) return { patIdx: -1, pegIdx: -1 };
    for (let i = 0; i < patterns.length; i++) {
      const pegIdx = findPegAtPoint(patterns[i], wx, wy, radius);
      if (pegIdx !== -1) return { patIdx: i, pegIdx };
    }
    return { patIdx: -1, pegIdx: -1 };
  }

  function findThreadAcrossPatterns(patterns, wx, wy, threshold) {
    if (!patterns) return { patIdx: -1, threadIdx: -1 };
    for (let i = 0; i < patterns.length; i++) {
      const threadIdx = findThreadAtPoint(patterns[i], wx, wy, threshold);
      if (threadIdx !== -1) return { patIdx: i, threadIdx };
    }
    return { patIdx: -1, threadIdx: -1 };
  }

  function sameEdge(a1, b1, a2, b2) {
    return (a1 === a2 && b1 === b2) || (a1 === b2 && b1 === a2);
  }

  function isTargetEdge(pat, a, b) {
    return pat.targetEdges.some((e) => sameEdge(e[0], e[1], a, b));
  }

  function findPegAtPoint(pat, wx, wy, radius) {
    if (!pat) return -1;
    const r = radius || 28;
    let best = -1;
    let bestDist = r;
    for (let i = 0; i < pat.nodes.length; i++) {
      const n = pat.nodes[i];
      const d = Math.hypot(wx - n.x, wy - n.y);
      if (d <= bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  function findThreadAtPoint(pat, wx, wy, threshold) {
    if (!pat) return -1;
    const maxD = threshold || 18;
    let best = -1;
    let bestD = maxD;
    for (let i = 0; i < pat.threads.length; i++) {
      const th = pat.threads[i];
      const na = pat.nodes[th.a];
      const nb = pat.nodes[th.b];
      const abx = nb.x - na.x;
      const aby = nb.y - na.y;
      const lenSq = abx * abx + aby * aby || 1;
      const t = Math.max(0, Math.min(1, ((wx - na.x) * abx + (wy - na.y) * aby) / lenSq));
      const cx = na.x + abx * t;
      const cy = na.y + aby * t;
      const d = Math.hypot(wx - cx, wy - cy);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function isInSweetSpot(tension) {
    return tension >= SWEET_MIN && tension <= SWEET_MAX;
  }

  function evaluatePattern(pat) {
    if (!pat) return { matched: 0, tensioned: 0, total: 0, complete: false };
    let matched = 0;
    let tensioned = 0;
    for (let i = 0; i < pat.targetEdges.length; i++) {
      const [ea, eb] = pat.targetEdges[i];
      const found = pat.threads.find((th) => sameEdge(th.a, th.b, ea, eb));
      if (found) {
        matched += 1;
        if (isInSweetSpot(found.tension)) tensioned += 1;
      }
    }
    const total = pat.targetEdges.length;
    const complete = total > 0 && tensioned === total;
    pat.complete = complete;
    return { matched, tensioned, total, complete };
  }

  function clickPeg(pat, pegIdx, callbacks) {
    if (!pat || pegIdx < 0 || pegIdx >= pat.nodes.length) return false;
    if (pat.activePeg === -1) {
      pat.activePeg = pegIdx;
      pat.selectedThread = -1;
      if (callbacks && callbacks.onPegStart) callbacks.onPegStart(pat.nodes[pegIdx]);
      return true;
    }

    if (pat.activePeg === pegIdx) {
      pat.activePeg = -1;
      return true;
    }

    // Connect activePeg -> pegIdx if not already woven
    const a = pat.activePeg;
    const b = pegIdx;
    const existingIdx = pat.threads.findIndex((th) => sameEdge(th.a, th.b, a, b));
    if (existingIdx !== -1) {
      // Select existing thread for tension tuning
      pat.selectedThread = existingIdx;
      pat.activePeg = -1;
      if (callbacks && callbacks.onPluck) callbacks.onPluck(pat.threads[existingIdx].tension);
      return true;
    }

    // Check limited thread spool budget before weaving!
    const segLen = Math.hypot(pat.nodes[b].x - pat.nodes[a].x, pat.nodes[b].y - pat.nodes[a].y);
    if (callbacks && callbacks.canSpend && !callbacks.canSpend(segLen)) {
      if (callbacks.onOutOfThread) callbacks.onOutOfThread(pat.nodes[b]);
      return false;
    }

    // Create new braided thread starting slightly slack (player winds it taut!)
    const newThread = { a, b, tension: 0.36, vibrate: 1.0, length: segLen };
    pat.threads.push(newThread);
    pat.selectedThread = pat.threads.length - 1;
    // Chain seamlessly from b so weaving triangles/diamonds feels effortless!
    pat.activePeg = pegIdx;
    if (callbacks && callbacks.onSpend) callbacks.onSpend(segLen);

    if (callbacks && callbacks.onThreadAdded) callbacks.onThreadAdded(newThread, pat.nodes[a], pat.nodes[b]);
    const wasComplete = pat.complete;
    const status = evaluatePattern(pat);
    if (status.complete && !wasComplete && callbacks && callbacks.onComplete) {
      callbacks.onComplete(pat);
    }
    return true;
  }

  function adjustTension(pat, delta, callbacks) {
    if (!pat || pat.threads.length === 0) return false;
    if (pat.selectedThread < 0 || pat.selectedThread >= pat.threads.length) {
      pat.selectedThread = pat.threads.length - 1;
    }
    const th = pat.threads[pat.selectedThread];
    const prev = th.tension;
    th.tension = Math.max(0.05, Math.min(1.0, th.tension + delta));
    if (Math.abs(th.tension - prev) < 0.002) return false;

    th.vibrate = 0.85;
    if (callbacks && callbacks.onPluck) callbacks.onPluck(th.tension);

    const wasComplete = pat.complete;
    const status = evaluatePattern(pat);
    if (status.complete && !wasComplete && callbacks && callbacks.onComplete) {
      callbacks.onComplete(pat);
    }
    return true;
  }

  function undoLastThread(pat, callbacks) {
    if (!pat) return false;
    if (pat.activePeg !== -1 && pat.threads.length === 0) {
      pat.activePeg = -1;
      return true;
    }
    if (pat.threads.length === 0) return false;
    const removed = pat.threads.pop();
    pat.selectedThread = pat.threads.length - 1;
    pat.activePeg = -1;
    if (callbacks && callbacks.onRefund && removed && removed.length) {
      callbacks.onRefund(removed.length);
    }
    evaluatePattern(pat);
    if (callbacks && callbacks.onUndo) callbacks.onUndo();
    return true;
  }

  function update(pat, dt) {
    if (!pat) return;
    for (let i = 0; i < pat.threads.length; i++) {
      pat.threads[i].vibrate = Math.max(0, pat.threads[i].vibrate - dt * 2.8);
    }
  }

  function drawPattern(ctx, pat, pointerWorld, time) {
    if (!pat) return;
    ctx.save();

    // 1. Soft background halo & target dashed guide pattern
    for (let i = 0; i < pat.targetEdges.length; i++) {
      const [ea, eb] = pat.targetEdges[i];
      const na = pat.nodes[ea];
      const nb = pat.nodes[eb];
      const woven = pat.threads.find((th) => sameEdge(th.a, th.b, ea, eb));
      if (woven && isInSweetSpot(woven.tension)) continue;

      ctx.strokeStyle = pat.complete
        ? "rgba(251, 191, 36, 0.55)"
        : "rgba(125, 211, 252, 0.32)";
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.lineTo(nb.x, nb.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 2. Woven tensioned threads (sag when slack, golden hum in sweet spot, coral when over-taut)
    for (let i = 0; i < pat.threads.length; i++) {
      const th = pat.threads[i];
      const na = pat.nodes[th.a];
      const nb = pat.nodes[th.b];
      const isSelected = i === pat.selectedThread && !pat.complete;
      const inSweet = isInSweetSpot(th.tension);
      const overTight = th.tension > SWEET_MAX;
      const targetMatch = isTargetEdge(pat, th.a, th.b);

      const midX = (na.x + nb.x) / 2;
      const sag = Math.max(0, (SWEET_MIN - th.tension) * 44);
      const vibAmp = (overTight ? 3.5 : th.vibrate * 5) * Math.sin(time * 48 + i);
      const midY = (na.y + nb.y) / 2 + sag + vibAmp;

      // Subtle glow for golden resonance or selected thread
      if ((inSweet && targetMatch) || isSelected) {
        ctx.strokeStyle = inSweet
          ? "rgba(251, 191, 36, 0.36)"
          : "rgba(56, 189, 248, 0.32)";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(na.x, na.y);
        ctx.quadraticCurveTo(midX, midY, nb.x, nb.y);
        ctx.stroke();
      }

      // Thread core color reflects live tension
      let coreCol = "#f43f5e";
      if (overTight) coreCol = "#fb7185";
      else if (inSweet && targetMatch) coreCol = "#fbbf24";
      else if (th.tension < SWEET_MIN) coreCol = "#7dd3fc";

      ctx.strokeStyle = coreCol;
      ctx.lineWidth = isSelected ? 4.4 : 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.quadraticCurveTo(midX, midY, nb.x, nb.y);
      ctx.stroke();

      // Tiny tension knob indicator on the selected thread
      if (isSelected) {
        ctx.fillStyle = "rgba(7, 20, 38, 0.9)";
        ctx.strokeStyle = inSweet ? "#fbbf24" : "#7dd3fc";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(midX - 28, midY - 22, 56, 18, 999);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = inSweet ? "#fde68a" : "#e0f2fe";
        ctx.font = "700 10px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const pct = Math.round(th.tension * 100);
        ctx.fillText(inSweet ? `✓ ${pct}%` : `⚡ ${pct}%`, midX, midY - 13);
      }
    }

    // 3. Live elastic preview thread from activePeg to mouse cursor
    if (pat.activePeg !== -1 && pointerWorld) {
      const na = pat.nodes[pat.activePeg];
      ctx.strokeStyle = "rgba(251, 191, 36, 0.65)";
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.lineTo(pointerWorld.x, pointerWorld.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 4. Spool Pegs (brass & crystal pins)
    for (let i = 0; i < pat.nodes.length; i++) {
      const n = pat.nodes[i];
      const isActive = i === pat.activePeg;
      const pulse = 0.8 + Math.sin(time * 4 + i) * 0.2;

      const glow = ctx.createRadialGradient(n.x, n.y, 2, n.x, n.y, isActive ? 24 : 16 * pulse);
      glow.addColorStop(
        0,
        pat.complete || isActive ? "rgba(251, 191, 36, 0.65)" : "rgba(125, 211, 252, 0.42)"
      );
      glow.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(n.x, n.y, isActive ? 24 : 16 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = pat.complete || isActive ? "#fbbf24" : "#7dd3fc";
      ctx.lineWidth = isActive ? 3 : 2.2;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pat.complete || isActive ? "#fef08a" : "#e0f2fe";
      ctx.beginPath();
      ctx.arc(n.x, n.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Compact pattern badge above the peg constellation
    if (pat.nodes.length > 0) {
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity;
      for (let i = 0; i < pat.nodes.length; i++) {
        minX = Math.min(minX, pat.nodes[i].x);
        maxX = Math.max(maxX, pat.nodes[i].x);
        minY = Math.min(minY, pat.nodes[i].y);
      }
      const status = evaluatePattern(pat);
      const cx = (minX + maxX) / 2;
      const cy = minY - 28;
      const text = pat.complete
        ? `✦ ${pat.name} SEAL OPEN`
        : `${pat.name}: ${status.tensioned}/${status.total} TENSIONED`;

      ctx.font = "700 10.5px Segoe UI, sans-serif";
      const tw = ctx.measureText(text).width + 18;
      ctx.fillStyle = "rgba(7, 20, 38, 0.78)";
      ctx.strokeStyle = pat.complete ? "rgba(251, 191, 36, 0.75)" : "rgba(125, 211, 252, 0.42)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2, cy - 10, tw, 20, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pat.complete ? "#fde68a" : "#bae6fd";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, cx, cy);
    }

    ctx.restore();
  }

  return {
    initPatternState,
    initPatternsState,
    findPegAtPoint,
    findThreadAtPoint,
    findPegAcrossPatterns,
    findThreadAcrossPatterns,
    clickPeg,
    adjustTension,
    undoLastThread,
    evaluatePattern,
    update,
    drawPattern,
    SWEET_MIN,
    SWEET_MAX,
  };
})();
