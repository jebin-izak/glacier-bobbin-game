// Main game controller for Glacier Bobbin (Phase 1)
(function () {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  // UI elements
  const hud = document.getElementById("hud");
  const hudLevel = document.getElementById("hud-level");
  const hudTitle = document.getElementById("hud-title");
  const hudCrystals = document.getElementById("hud-crystals");
  const hudSpoolFill = document.getElementById("hud-spool-fill");
  const hudSpoolText = document.getElementById("hud-spool-text");
  const hudProgressFill = document.getElementById("hud-progress-fill");
  const hudProgressText = document.getElementById("hud-progress-text");
  const hudStatusDot = document.getElementById("hud-status-dot");
  const hudStatus = document.getElementById("hud-status");
  const hudSelected = document.getElementById("hud-selected");
  const hudBridges = document.getElementById("hud-bridges");
  const hudWind = document.getElementById("hud-wind");
  const hintBar = document.getElementById("hint-bar");
  const hintText = document.getElementById("hint-text");
  const successBanner = document.getElementById("success-banner");
  const successBannerText = document.getElementById("success-banner-text");
  const tutorialCard = document.getElementById("tutorial-card");
  const tutStep1 = document.getElementById("tut-step-1");
  const tutStep2 = document.getElementById("tut-step-2");
  const tutStep3 = document.getElementById("tut-step-3");
  const tutStep4 = document.getElementById("tut-step-4");

  const overlayTitle = document.getElementById("overlay-title");
  const overlayHelp = document.getElementById("overlay-help");
  const overlayLevels = document.getElementById("overlay-levels");
  const overlayComplete = document.getElementById("overlay-complete");
  const overlayLose = document.getElementById("overlay-lose");
  const overlayAllComplete = document.getElementById("overlay-all-complete");
  const levelGrid = document.getElementById("level-grid");

  const btnPlay = document.getElementById("btn-play");
  const btnLevels = document.getElementById("btn-levels");
  const btnTitleHelp = document.getElementById("btn-title-help");
  const btnCloseHelp = document.getElementById("btn-close-help");
  const btnBackTitle = document.getElementById("btn-back-title");
  const btnHelp = document.getElementById("btn-help");
  const btnMute = document.getElementById("btn-mute");
  const btnRestart = document.getElementById("btn-restart");
  const btnMenu = document.getElementById("btn-menu");
  const btnReplayLevel = document.getElementById("btn-replay-level");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnLoseRetry = document.getElementById("btn-lose-retry");
  const btnLoseStages = document.getElementById("btn-lose-stages");
  const btnAllStages = document.getElementById("btn-all-stages");
  const btnRestartAll = document.getElementById("btn-restart-all");

  const completeTitle = document.getElementById("complete-title");
  const completeCrystals = document.getElementById("complete-crystals");
  const completeTime = document.getElementById("complete-time");
  const completeLatches = document.getElementById("complete-latches");
  const totalCrystalsText = document.getElementById("total-crystals-text");

  const levels = window.GlacierLevels;
  const physics = window.GlacierPhysics;
  const bobbinSys = window.GlacierBobbinSystem;
  const bridgeSys = window.GlacierBridges;
  const windSys = window.GlacierWind;
  const renderer = window.GlacierRenderer;
  const audio = window.GlacierAudio;

  // Game state
  let mode = "title"; // title | help | levels | playing | complete | all_complete
  let modeBeforeHelp = "title";
  let currentLevelIdx = 0;
  let state = null;
  let bestCrystals = levels.map(() => 0);

  const view = {
    width: 1280,
    height: 720,
    dpr: 1,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    camX: 0,
    camY: 0,
    hoveredAnchor: -1,
    selectedObject: null,
    pointerWorld: null,
  };

  let selectedObjectKey = null; // e.g. "anchor:0", "lever:0", "crate:0"
  let draggingBlockIdx = -1;
  let dragStartScreenX = 0;
  let dragStartScreenY = 0;
  let dragMoved = false;

  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpPressed: false,
    pointerX: 0,
    pointerY: 0,
    pointerWorldX: 0,
    pointerWorldY: 0,
  };

  let lastTime = performance.now();
  let accumulator = 0;
  let globalTime = 0;
  const FIXED_DT = 1 / 120;

  function resize() {
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    canvas.width = Math.floor(view.width * view.dpr);
    canvas.height = Math.floor(view.height * view.dpr);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    if (state) updateCamera(1);
  }

  function buildState(levelIdx) {
    const level = levels[levelIdx];
    return {
      level,
      maxCordLength: level.maxCordLength,
      elapsed: 0,
      latches: 0,
      particles: [],
      spool: {
        budget: level.spoolBudget || 1200,
        remaining: level.spoolBudget || 1200,
      },
      spoolWarningTimer: 0,
      successBannerTimer: 0,
      patterns: bobbinSys.initPatternsState(level),
      activePatternIdx: 0,
      bridges: bridgeSys.initBridgeState(level),
      wind: windSys.initWindState(level),
      obstacles: (level.obstacles || []).map((ob) => ({
        ax: ob.ax,
        ay: ob.ay,
        bx: ob.bx,
        by: ob.by,
        x: ob.ax,
        y: ob.ay,
        radius: ob.radius || 18,
        speed: ob.speed || 1.4,
        t: ob.phase || 0,
      })),
      crystals: level.crystals.map((c) => ({ x: c.x, y: c.y, collected: false })),
      crates: (level.crates || []).map((c) => ({
        x: c.x,
        y: c.y,
        spawnX: c.x,
        spawnY: c.y,
        w: c.w || 36,
        h: c.h || 36,
        vx: 0,
        vy: 0,
        grounded: false,
        surface: "snow",
      })),
      plates: (level.plates || []).map((p) => ({
        x: p.x,
        y: p.y,
        w: p.w || 48,
        gateId: p.gateId,
        pressed: false,
      })),
      levers: (level.levers || []).map((l) => ({
        x: l.x,
        y: l.y,
        gateId: l.gateId,
        on: !!l.on,
      })),
      gates: (level.gates || []).map((g) => ({
        id: g.id,
        x: g.x,
        y: g.y,
        w: g.w,
        h: g.h,
        openAmount: 0,
      })),
      bobbin: {
        x: level.spawn.x,
        y: level.spawn.y,
        vx: 0,
        vy: 0,
        radius: 20,
        facing: 1,
        walkCycle: 0,
        coyoteTimer: 0,
        jumpBuffer: 0,
        scarf: null,
        angle: 0,
        angularVel: 0,
        grounded: false,
        groundSurface: null,
        tether: null,
        crateTether: null,
        tension: 0,
        cordRemaining: 1,
        trail: [],
        trailTimer: 0,
      },
    };
  }

  function spawnParticles(x, y, count, color, speedMin, speedMax, sizeMin, sizeMax) {
    if (!state) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speedMin + Math.random() * (speedMax - speedMin);
      const life = 0.28 + Math.random() * 0.42;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 35,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color,
        life,
        maxLife: life,
      });
    }
  }

  function updateParticles(dt) {
    if (!state) return;

    // Kick up soft snow spray on snow paths or sparkling frost chips on slick ice
    const b = state.bobbin;
    if (b.grounded && Math.abs(b.vx) > 95 && Math.random() < 0.45) {
      const col = b.groundSurface === "ice" ? "#bae6fd" : "#f0f9ff";
      const sp = Math.min(90, Math.abs(b.vx) * 0.28);
      state.particles.push({
        x: b.x - Math.sign(b.vx) * (b.radius * 0.55),
        y: b.y + b.radius - 2,
        vx: -Math.sign(b.vx) * (20 + Math.random() * sp),
        vy: -25 - Math.random() * 48,
        size: 1.6 + Math.random() * 2.4,
        color: col,
        life: 0.26 + Math.random() * 0.22,
        maxLife: 0.48,
      });
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function updateCamera(smooth) {
    if (!state) return;
    const world = state.level.world;
    // Scale so the whole stage fits generously while remaining crisp
    const scaleX = view.width / (world.width * 0.96);
    const scaleY = view.height / (world.height * 0.98);
    const targetScale = Math.min(Math.max(Math.min(scaleX, scaleY), 0.52), 1.15);
    view.scale += (targetScale - view.scale) * smooth;

    const visibleW = view.width / view.scale;
    const visibleH = view.height / view.scale;

    let targetCamX = state.bobbin.x - visibleW / 2;
    let targetCamY = state.bobbin.y - visibleH / 2;

    if (visibleW >= world.width) {
      targetCamX = (world.width - visibleW) / 2;
    } else {
      targetCamX = physics.clamp(targetCamX, 0, world.width - visibleW);
    }

    if (visibleH >= world.height) {
      targetCamY = (world.height - visibleH) / 2;
    } else {
      targetCamY = physics.clamp(targetCamY, -40, world.height - visibleH);
    }

    view.camX += (targetCamX - view.camX) * smooth;
    view.camY += (targetCamY - view.camY) * smooth;
    view.offsetX = 0;
    view.offsetY = 0;
  }

  function screenToWorld(sx, sy) {
    return {
      x: sx / view.scale + view.camX,
      y: sy / view.scale + view.camY,
    };
  }

  function syncOverlays() {
    overlayTitle.classList.toggle("hidden", mode !== "title");
    if (overlayHelp) overlayHelp.classList.toggle("hidden", mode !== "help");
    overlayLevels.classList.toggle("hidden", mode !== "levels");
    overlayComplete.classList.toggle("hidden", mode !== "complete");
    if (overlayLose) overlayLose.classList.toggle("hidden", mode !== "lose");
    overlayAllComplete.classList.toggle("hidden", mode !== "all_complete");
    hud.classList.toggle("hidden", mode !== "playing");
    hintBar.classList.toggle("hidden", mode !== "playing");
    if (tutorialCard) {
      const showTut = mode === "playing" && state && state.level && state.level.isTutorial;
      tutorialCard.classList.toggle("hidden", !showTut);
    }
    if (successBanner && mode !== "playing") {
      successBanner.classList.add("hidden");
    }
  }

  function updateHud() {
    if (!state) return;
    hudLevel.textContent = `${currentLevelIdx + 1} / ${levels.length}`;
    hudTitle.textContent = state.level.title;
    hintText.textContent = state.level.hint;

    const dots = hudCrystals.querySelectorAll(".crystal-dot");
    state.crystals.forEach((c, idx) => {
      if (dots[idx]) dots[idx].classList.toggle("collected", c.collected);
    });

    const spoolRem = state.spool ? Math.round(state.spool.remaining) : 0;
    const spoolPct = state.spool
      ? Math.max(0, Math.min(100, Math.round((state.spool.remaining / state.spool.budget) * 100)))
      : Math.round(state.bobbin.cordRemaining * 100);
    hudSpoolFill.style.width = `${spoolPct}%`;
    hudSpoolFill.style.background =
      spoolPct <= 22
        ? "linear-gradient(90deg, #e11d48, #fb7185)"
        : "linear-gradient(90deg, #f43f5e, #fbbf24)";
    hudSpoolText.textContent = state.spool ? `${spoolRem} (${spoolPct}%)` : `${spoolPct}%`;
    hudSpoolText.style.color =
      state.spoolWarningTimer > 0 || spoolPct <= 22 ? "#fda4af" : "#bae6fd";
    if (state.spoolWarningTimer > 0) {
      hintText.textContent = "⚠ Out of thread! Press Z (undo pattern) or X (remove bridge) to reclaim spool.";
    }

    // Unified Puzzle Progress (all bobbin assemblies + locked crevasse bridges)
    let patTensioned = 0;
    let patTotal = 0;
    let anyActivePeg = false;
    if (state.patterns) {
      for (let i = 0; i < state.patterns.length; i++) {
        const st = bobbinSys.evaluatePattern(state.patterns[i]);
        patTensioned += st.tensioned;
        patTotal += st.total;
        if (state.patterns[i].activePeg !== -1) anyActivePeg = true;
      }
    }
    const brStatus = state.bridges
      ? bridgeSys.getCrevasseBridgeStatus(state.bridges, state.level.crevasses)
      : { bridged: 0, total: 0 };
    const progDone = patTensioned + brStatus.bridged;
    const progTotal = patTotal + brStatus.total;
    const progPct = progTotal > 0 ? Math.min(100, Math.round((progDone / progTotal) * 100)) : 0;
    if (hudProgressFill) hudProgressFill.style.width = `${progPct}%`;
    if (hudProgressText) hudProgressText.textContent = `${progPct}%`;

    // Live Game Status badge
    let statusLabel = "PLAYING";
    let statusClass = "status-playing";
    if (mode === "levels") {
      statusLabel = "PAUSED";
      statusClass = "status-playing";
    } else if (mode === "complete" || mode === "all_complete") {
      statusLabel = "COMPLETE";
      statusClass = "status-ready";
    } else if (state.spoolWarningTimer > 0) {
      statusLabel = "OUT OF THREAD";
      statusClass = "status-warn";
    } else if (spoolPct <= 22) {
      statusLabel = "LOW THREAD";
      statusClass = "status-warn";
    } else if (
      anyActivePeg ||
      (state.bridges && state.bridges.activeBlock !== -1) ||
      state.bobbin.tether ||
      state.bobbin.crateTether
    ) {
      statusLabel = "WEAVING";
      statusClass = "status-weaving";
    } else if (progTotal > 0 && progDone >= progTotal) {
      statusLabel = "SEAL OPEN";
      statusClass = "status-ready";
    }
    if (hudStatus) hudStatus.textContent = statusLabel;
    if (hudStatusDot) hudStatusDot.className = `status-dot ${statusClass}`;

    // Live tutorial step completion checkmarks
    if (state.level.isTutorial && tutorialCard) {
      const b0 = state.bridges && state.bridges.blocks[0];
      const step1Done = !!(b0 && Math.cos(b0.angle || 0) > 0.5);
      const step2Done = brStatus.bridged >= 1;
      const step3Done = !!(state.patterns && state.patterns[0] && state.patterns[0].complete);
      const step4Done = mode === "complete";
      if (tutStep1) tutStep1.classList.toggle("done", step1Done);
      if (tutStep2) tutStep2.classList.toggle("done", step2Done);
      if (tutStep3) tutStep3.classList.toggle("done", step3Done);
      if (tutStep4) tutStep4.classList.toggle("done", step4Done);
    }

    // Refresh active selection object metadata for HUD & canvas reticle
    const objs = physics.getSelectableObjects(state);
    let activeObj = null;
    if (selectedObjectKey) {
      activeObj = objs.find((o) => `${o.type}:${o.index}` === selectedObjectKey) || null;
    }
    view.selectedObject = activeObj;
    if (hudSelected) {
      hudSelected.textContent = activeObj ? activeObj.label : "Auto";
    }
    if (hudBridges && state.bridges) {
      const status = bridgeSys.getCrevasseBridgeStatus(state.bridges, state.level.crevasses);
      hudBridges.textContent = `${status.bridged}/${status.total}`;
      hudBridges.style.color =
        status.total > 0 && status.bridged >= status.total ? "#fde68a" : "#bae6fd";
    }
    if (hudWind && state.wind) {
      const arrow = state.wind.force >= 0 ? "→" : "←";
      hudWind.textContent = `${arrow} ${state.wind.label}`;
      hudWind.style.color =
        state.wind.intensity > 0.65
          ? "#fda4af"
          : state.wind.intensity > 0.4
            ? "#fde68a"
            : "#bae6fd";
    }
  }

  function startLevel(idx) {
    currentLevelIdx = idx;
    selectedObjectKey = null;
    view.selectedObject = null;
    state = buildState(idx);
    mode = "playing";
    updateCamera(1);
    updateHud();
    syncOverlays();
  }

  function resetLevel(withEffect) {
    if (withEffect && state) {
      audio.playReset();
      spawnParticles(state.bobbin.x, state.bobbin.y, 18, "#bae6fd", 60, 260, 2, 5);
    }
    state = buildState(currentLevelIdx);
    updateHud();
  }

  function populateLevelGrid() {
    levelGrid.innerHTML = "";
    levels.forEach((lvl, idx) => {
      const tile = document.createElement("button");
      tile.className = "level-tile";
      const earned = bestCrystals[idx] || 0;
      let stars = "";
      for (let i = 0; i < 3; i++) {
        stars += `<span style="color:${
          i < earned ? "#67e8f9" : "rgba(186,230,253,0.22)"
        }">◆</span>`;
      }
      tile.innerHTML = `
        <div class="level-tile-top">
          <span class="level-num">STAGE ${lvl.id}</span>
          <span>${stars}</span>
        </div>
        <div class="level-tile-name">${lvl.title}</div>
        <div class="level-tile-desc">${lvl.subtitle}</div>
      `;
      tile.addEventListener("click", () => {
        audio.unlock();
        startLevel(idx);
      });
      levelGrid.appendChild(tile);
    });
  }

  function toggleLatch(usePointer) {
    if (mode !== "playing" || !state) return;
    audio.unlock();
    const b = state.bobbin;

    if (b.tether) {
      // If clicking directly on a DIFFERENT in-range anchor, swap seamlessly!
      if (usePointer) {
        const nextIdx = physics.findBestAnchor(state, input.pointerWorldX, input.pointerWorldY, true);
        if (nextIdx !== -1 && nextIdx !== b.tether.anchorIndex) {
          attachToAnchor(nextIdx);
          return;
        }
      }
      b.tether = null;
      audio.playRelease();
      spawnParticles(b.x, b.y, 6, "#fde68a", 30, 110, 2, 3.5);
      return;
    }

    const idx = physics.findBestAnchor(state, input.pointerWorldX, input.pointerWorldY, usePointer);
    if (idx !== -1) {
      attachToAnchor(idx);
    } else if (usePointer) {
      // Forgiving fallback: if click didn't land right on a piton, latch nearest in-range
      const fallbackIdx = physics.findBestAnchor(state, b.x, b.y, false);
      if (fallbackIdx !== -1) attachToAnchor(fallbackIdx);
    }
  }

  function attachToAnchor(anchorIdx) {
    const b = state.bobbin;
    const anchor = state.level.anchors[anchorIdx];
    const d = physics.dist(b.x, b.y, anchor.x, anchor.y);
    b.tether = {
      anchorIndex: anchorIdx,
      length: Math.max(physics.MIN_ROPE_LENGTH, Math.min(d, state.maxCordLength)),
    };
    state.latches += 1;
    audio.playLatch();
    spawnParticles(anchor.x, anchor.y, 12, "#fde68a", 50, 170, 2, 4);
  }

  function cycleSelectedObject() {
    if (!state) return;
    const objs = physics.getSelectableObjects(state);
    if (!objs.length) return;
    const idx = selectedObjectKey
      ? objs.findIndex((o) => `${o.type}:${o.index}` === selectedObjectKey)
      : -1;
    const next = objs[(idx + 1) % objs.length];
    selectedObjectKey = `${next.type}:${next.index}`;
    view.selectedObject = next;
    audio.playWinchTick(true);
    updateHud();
  }

  function releaseAllTethers() {
    if (!state) return;
    const b = state.bobbin;
    if (b.tether || b.crateTether) {
      b.tether = null;
      b.crateTether = null;
      audio.playRelease();
      spawnParticles(b.x, b.y, 6, "#fde68a", 30, 110, 2, 3.5);
    }
  }

  function operateObject(obj) {
    if (!state || !obj) return;
    const b = state.bobbin;
    if (obj.type === "lever") {
      if (!obj.inRange) return;
      const lv = state.levers[obj.index];
      lv.on = !lv.on;
      audio.playLatch();
      spawnParticles(lv.x, lv.y - 24, 10, "#fbbf24", 40, 140, 2, 4);
      return;
    }
    if (obj.type === "crate") {
      if (b.crateTether && b.crateTether.crateIndex === obj.index) {
        releaseAllTethers();
        return;
      }
      if (!obj.inRange) return;
      b.tether = null;
      const c = state.crates[obj.index];
      const d = physics.dist(b.x, b.y, c.x, c.y);
      b.crateTether = {
        crateIndex: obj.index,
        length: Math.max(48, Math.min(d, 340)),
      };
      audio.playLatch();
      spawnParticles(c.x, c.y, 10, "#38bdf8", 45, 140, 2, 4);
      return;
    }
    if (obj.type === "anchor") {
      if (b.tether && b.tether.anchorIndex === obj.index) {
        releaseAllTethers();
        return;
      }
      if (!obj.inRange) return;
      b.crateTether = null;
      attachToAnchor(obj.index);
    }
  }

  function canSpendSpool(amount) {
    if (!state || !state.spool) return true;
    return state.spool.remaining >= amount - 0.5;
  }

  function spendSpool(amount) {
    if (!state || !state.spool) return;
    state.spool.remaining = Math.max(0, state.spool.remaining - amount);
  }

  function refundSpool(amount) {
    if (!state || !state.spool) return;
    state.spool.remaining = Math.min(state.spool.budget, state.spool.remaining + amount);
  }

  function triggerOutOfThread(pos) {
    audio.playReset();
    if (state) state.spoolWarningTimer = 2.6;
    if (pos) spawnParticles(pos.x, pos.y, 14, "#f43f5e", 45, 160, 2, 4);
    updateHud();

    // Phase 22: If puzzle is incomplete and spool cannot afford the next connection, enter Lose state
    if (state && mode === "playing") {
      const patDone =
        !state.patterns ||
        state.patterns.every((p) => bobbinSys.evaluatePattern(p).complete);
      const brStatus = state.bridges
        ? bridgeSys.getCrevasseBridgeStatus(state.bridges, state.level.crevasses)
        : { bridged: 0, total: 0 };
      const brDone = brStatus.total === 0 || brStatus.bridged >= brStatus.total;
      if (!patDone || !brDone) {
        mode = "lose";
        syncOverlays();
      }
    }
  }

  function showSuccessMessage(msg) {
    if (!state || !successBanner || !successBannerText) return;
    successBannerText.textContent = msg;
    successBanner.classList.remove("hidden");
    state.successBannerTimer = 3.4;
  }

  function checkCombinedSuccess(kind) {
    if (!state) return;
    const patDone =
      !state.patterns ||
      state.patterns.length === 0 ||
      state.patterns.every((p) => bobbinSys.evaluatePattern(p).complete);
    const brStatus = state.bridges
      ? bridgeSys.getCrevasseBridgeStatus(state.bridges, state.level.crevasses)
      : { bridged: 0, total: 0 };
    const brDone = brStatus.total === 0 || brStatus.bridged >= brStatus.total;

    if (patDone && brDone) {
      showSuccessMessage("✦ SEAM & BRIDGE COMPLETE — HEAD TO THE HEARTH BEACON!");
    } else if (kind === "pattern") {
      showSuccessMessage("✦ SEAM PATTERN COMPLETE — ICE GATE UNSEALED!");
    } else {
      showSuccessMessage("✦ STABLE BRIDGE FORMED — SAFE TO CROSS!");
    }
  }

  const patternCallbacks = {
    canSpend: canSpendSpool,
    onSpend: spendSpool,
    onRefund: refundSpool,
    onOutOfThread: triggerOutOfThread,
    onPegStart(peg) {
      audio.playWinchTick(true);
      spawnParticles(peg.x, peg.y, 6, "#fde68a", 30, 90, 1.5, 3);
    },
    onThreadAdded(th, na, nb) {
      audio.playThreadPluck(th.tension);
      spawnParticles((na.x + nb.x) / 2, (na.y + nb.y) / 2, 8, "#7dd3fc", 30, 110, 1.5, 3);
    },
    onPluck(tension) {
      audio.playThreadPluck(tension);
    },
    onUndo() {
      audio.playRelease();
    },
    onComplete(pat) {
      audio.playPatternComplete();
      pat.nodes.forEach((n) => spawnParticles(n.x, n.y, 12, "#fde68a", 50, 180, 2, 4.5));
      checkCombinedSuccess("pattern");
    },
  };

  const bridgeCallbacks = {
    canSpend: canSpendSpool,
    onSpend: spendSpool,
    onRefund: refundSpool,
    onOutOfThread: triggerOutOfThread,
    onStart(blk) {
      audio.playWinchTick(true);
      spawnParticles(blk.x, blk.y, 7, "#fbbf24", 35, 100, 1.8, 3.2);
    },
    onSelect(sp) {
      audio.playThreadPluck(sp.tension);
    },
    onBuilt(sp, ba, bb) {
      audio.playThreadPluck(sp.tension);
      spawnParticles((ba.x + bb.x) / 2, (ba.y + bb.y) / 2, 14, "#fbbf24", 45, 150, 2, 4);
    },
    onLock(sp, ba, bb) {
      audio.playPatternComplete();
      for (let k = 1; k <= 5; k++) {
        const t = k / 6;
        spawnParticles(
          ba.x + (bb.x - ba.x) * t,
          ba.y + (bb.y - ba.y) * t,
          6,
          "#fde68a",
          35,
          120,
          2,
          4
        );
      }
      checkCombinedSuccess("bridge");
    },
    onRepel(sp, ba, bb) {
      audio.playIceBreak();
      spawnParticles((ba.x + bb.x) / 2, (ba.y + bb.y) / 2, 18, "#f43f5e", 60, 190, 2, 4.5);
    },
    onTune(t) {
      audio.playThreadPluck(t);
    },
    onRemove() {
      audio.playRelease();
    },
  };

  function interactOrLatch(usePointer) {
    if (mode !== "playing" || !state) return;
    audio.unlock();

    if (usePointer) {
      // Phase 6: Clicking a mooring block builds/connects a walkable thread bridge!
      if (state.bridges) {
        const blkIdx = bridgeSys.findBlockAtPoint(state.bridges, input.pointerWorldX, input.pointerWorldY, 30);
        if (blkIdx !== -1) {
          bridgeSys.clickBlock(state.bridges, blkIdx, bridgeCallbacks);
          if (state.pattern) state.pattern.activePeg = -1;
          updateHud();
          return;
        }
        const spIdx = bridgeSys.findSpanAtPoint(state.bridges, input.pointerWorldX, input.pointerWorldY, 18);
        if (spIdx !== -1) {
          state.bridges.selectedSpan = spIdx;
          if (state.pattern) state.pattern.selectedThread = -1;
          audio.playThreadPluck(state.bridges.spans[spIdx].tension);
          return;
        }
      }

      // Phase 5 & 18: Clicking any brass spool peg across assemblies weaves tensioned threads!
      if (state.patterns && state.patterns.length > 0) {
        const hitPeg = bobbinSys.findPegAcrossPatterns(
          state.patterns,
          input.pointerWorldX,
          input.pointerWorldY,
          28
        );
        if (hitPeg.patIdx !== -1) {
          state.activePatternIdx = hitPeg.patIdx;
          bobbinSys.clickPeg(state.patterns[hitPeg.patIdx], hitPeg.pegIdx, patternCallbacks);
          updateHud();
          return;
        }
        // Clicking an existing woven thread selects it for tension tuning
        const hitTh = bobbinSys.findThreadAcrossPatterns(
          state.patterns,
          input.pointerWorldX,
          input.pointerWorldY,
          18
        );
        if (hitTh.patIdx !== -1) {
          state.activePatternIdx = hitTh.patIdx;
          const pat = state.patterns[hitTh.patIdx];
          pat.selectedThread = hitTh.threadIdx;
          pat.activePeg = -1;
          audio.playThreadPluck(pat.threads[hitTh.threadIdx].tension);
          return;
        }
      }

      const picked = physics.findObjectAtPoint(state, input.pointerWorldX, input.pointerWorldY);
      if (picked) {
        selectedObjectKey = `${picked.type}:${picked.index}`;
        view.selectedObject = picked;
        operateObject(picked);
        updateHud();
        return;
      }
    } else if (view.selectedObject && view.selectedObject.inRange) {
      operateObject(view.selectedObject);
      return;
    }

    // Fallback: check nearby brass lever first when pressing E
    if (!usePointer) {
      const lvIdx = physics.findNearbyLever(state);
      if (lvIdx !== -1 && !state.bobbin.tether) {
        const lv = state.levers[lvIdx];
        lv.on = !lv.on;
        audio.playLatch();
        spawnParticles(lv.x, lv.y - 24, 10, "#fbbf24", 40, 140, 2, 4);
        return;
      }
    }

    if (state.bobbin.crateTether) {
      releaseAllTethers();
      return;
    }

    toggleLatch(usePointer);
  }

  const callbacks = {
    onJump(x, y) {
      audio.playRelease();
      spawnParticles(x, y, 7, "#e0f2fe", 35, 110, 1.8, 3.6);
    },
    onWinch(windingIn) {
      audio.playWinchTick(windingIn);
    },
    onThreadPluck(tension) {
      audio.playThreadPluck(tension);
    },
    onPlate(pl) {
      audio.playLatch();
      spawnParticles(pl.x, pl.y - 6, 8, "#fbbf24", 30, 100, 1.8, 3.5);
    },
    onGate(g) {
      spawnParticles(g.x + g.w / 2, g.y + g.h * 0.5, 12, "#bae6fd", 40, 150, 2, 4);
    },
    onBump(intensity, surface, x, y) {
      audio.playBump(intensity, surface);
      const color = surface === "snow" ? "#f0f9ff" : surface === "ice" ? "#7dd3fc" : "#94a3b8";
      spawnParticles(x, y, 5, color, 25, Math.min(180, intensity * 0.45), 1.8, 3.6);
    },
    onCrystal(c, index) {
      audio.playCrystal(index);
      spawnParticles(c.x, c.y, 16, "#67e8f9", 70, 230, 2, 5);
      updateHud();
    },
    onHazard() {
      audio.playIceBreak();
      resetLevel(true);
    },
    onGoal() {
      if (mode !== "playing") return;
      audio.playBeacon();
      const g = state.level.goal;
      spawnParticles(g.x, g.y, 34, "#fde68a", 90, 320, 2.5, 6);

      const collectedCount = state.crystals.filter((c) => c.collected).length;
      if (collectedCount > bestCrystals[currentLevelIdx]) {
        bestCrystals[currentLevelIdx] = collectedCount;
      }

      if (currentLevelIdx === levels.length - 1) {
        const total = bestCrystals.reduce((acc, v) => acc + v, 0);
        totalCrystalsText.textContent = `${total} / ${levels.length * 3}`;
        mode = "all_complete";
      } else {
        completeTitle.textContent = `${state.level.title} Cleared`;
        completeCrystals.innerHTML = [0, 1, 2]
          .map(
            (i) =>
              `<span style="color:${
                i < collectedCount ? "#67e8f9" : "rgba(186,230,253,0.22)"
              };text-shadow:${i < collectedCount ? "0 0 14px rgba(103,232,249,0.85)" : "none"}">◆</span>`
          )
          .join("");
        completeTime.textContent = `${state.elapsed.toFixed(1)}s`;
        completeLatches.textContent = `${state.latches}`;
        mode = "complete";
      }
      syncOverlays();
    },
  };

  // Event listeners
  window.addEventListener("resize", resize);

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
      e.preventDefault();
    }

    if (code === "KeyM") {
      const m = audio.toggleMute();
      btnMute.textContent = m ? "🔇" : "🔊";
      return;
    }

    if (code === "KeyH" && !e.repeat) {
      if (mode === "help") {
        mode = modeBeforeHelp;
        syncOverlays();
      } else if (mode === "playing" || mode === "title" || mode === "levels") {
        modeBeforeHelp = mode;
        mode = "help";
        syncOverlays();
      }
      return;
    }

    if (code === "Escape") {
      if (mode === "help") {
        mode = modeBeforeHelp;
        syncOverlays();
      } else if (mode === "playing") {
        populateLevelGrid();
        mode = "levels";
        syncOverlays();
      } else if (mode === "levels") {
        mode = "title";
        syncOverlays();
      }
      return;
    }

    if (mode !== "playing") {
      if (code === "Enter" && mode === "title") {
        audio.unlock();
        startLevel(0);
      } else if (code === "Enter" && mode === "complete") {
        startLevel(currentLevelIdx + 1);
      } else if ((code === "Enter" || code === "KeyR") && mode === "lose") {
        startLevel(currentLevelIdx);
      }
      return;
    }

    if (code === "KeyA" || code === "ArrowLeft") input.left = true;
    if (code === "KeyD" || code === "ArrowRight") input.right = true;
    if (code === "KeyW" || code === "ArrowUp") input.up = true;
    if (code === "KeyS" || code === "ArrowDown") input.down = true;

    if (code === "Space" && !e.repeat) {
      if (state && (state.bobbin.tether || state.bobbin.crateTether)) {
        releaseAllTethers();
      } else {
        input.jumpPressed = true;
      }
    }
    if ((code === "Tab" || code === "KeyQ") && !e.repeat) {
      cycleSelectedObject();
    }
    if (code.startsWith("Digit") && !e.repeat && state) {
      const n = parseInt(code.slice(5), 10) - 1;
      const objs = physics.getSelectableObjects(state);
      if (n >= 0 && n < objs.length) {
        selectedObjectKey = `${objs[n].type}:${objs[n].index}`;
        view.selectedObject = objs[n];
        updateHud();
      }
    }
    if (code === "KeyE" && !e.repeat) {
      interactOrLatch(false);
    }
    if (code === "BracketLeft" || code === "BracketRight") {
      if (state && state.bridges && state.bridges.selectedBlock !== -1) {
        const delta = code === "BracketLeft" ? -Math.PI / 4 : Math.PI / 4;
        bridgeSys.rotateBlock(state.bridges, state.bridges.selectedBlock, delta);
        audio.playWinchTick(code === "BracketRight");
        return;
      }
    }
    if (e.shiftKey && state && state.bridges && state.bridges.selectedBlock !== -1) {
      const idx = state.bridges.selectedBlock;
      const b = state.bridges.blocks[idx];
      const nudge = 12;
      if (code === "ArrowLeft") {
        bridgeSys.moveBlock(state.bridges, idx, b.x - nudge, b.y, state.level.world);
        return;
      }
      if (code === "ArrowRight") {
        bridgeSys.moveBlock(state.bridges, idx, b.x + nudge, b.y, state.level.world);
        return;
      }
      if (code === "ArrowUp") {
        bridgeSys.moveBlock(state.bridges, idx, b.x, b.y - nudge, state.level.world);
        return;
      }
      if (code === "ArrowDown") {
        bridgeSys.moveBlock(state.bridges, idx, b.x, b.y + nudge, state.level.world);
        return;
      }
    }
    if (code === "KeyX" && !e.repeat) {
      if (state && state.bridges && state.bridges.spans.length > 0) {
        bridgeSys.removeSpan(state.bridges, state.bridges.selectedSpan, bridgeCallbacks);
        return;
      }
    }
    if (code === "KeyZ" || code === "Backspace") {
      if (state && state.patterns && state.patterns.length > 0 && !e.repeat) {
        const pat = state.patterns[state.activePatternIdx] || state.patterns[0];
        bobbinSys.undoLastThread(pat, patternCallbacks);
        return;
      }
    }
    if (code === "KeyR" && !e.repeat) {
      resetLevel(false);
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "KeyA" || code === "ArrowLeft") input.left = false;
    if (code === "KeyD" || code === "ArrowRight") input.right = false;
    if (code === "KeyW" || code === "ArrowUp") input.up = false;
    if (code === "KeyS" || code === "ArrowDown") input.down = false;
  });

  canvas.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    input.pointerX = e.clientX - rect.left;
    input.pointerY = e.clientY - rect.top;
    const w = screenToWorld(input.pointerX, input.pointerY);
    input.pointerWorldX = w.x;
    input.pointerWorldY = w.y;
    view.pointerWorld = w;

    // Smoothly drag-move a polarity bridge block across the puzzle area
    if (draggingBlockIdx !== -1 && state && state.bridges) {
      const moveDist = Math.hypot(input.pointerX - dragStartScreenX, input.pointerY - dragStartScreenY);
      if (moveDist > 6) dragMoved = true;
      if (dragMoved) {
        bridgeSys.moveBlock(state.bridges, draggingBlockIdx, w.x, w.y, state.level.world);
        canvas.style.cursor = "grabbing";
        return;
      }
    }

    if (state && mode === "playing") {
      view.hoveredAnchor = physics.findBestAnchor(state, w.x, w.y, true);
      const blkHover = state.bridges
        ? bridgeSys.findBlockAtPoint(state.bridges, w.x, w.y, 28)
        : -1;
      const pegHover =
        blkHover === -1 && state.patterns
          ? bobbinSys.findPegAcrossPatterns(state.patterns, w.x, w.y, 26).pegIdx
          : -1;
      const hoveredObj =
        blkHover === -1 && pegHover === -1
          ? physics.findObjectAtPoint(state, w.x, w.y)
          : null;
      if (blkHover !== -1 || pegHover !== -1) {
        canvas.style.cursor = "pointer";
      } else if (hoveredObj) {
        selectedObjectKey = `${hoveredObj.type}:${hoveredObj.index}`;
        view.selectedObject = hoveredObj;
        canvas.style.cursor = hoveredObj.inRange ? "pointer" : "crosshair";
      } else {
        canvas.style.cursor = "crosshair";
      }
    } else {
      view.hoveredAnchor = -1;
    }
  });

  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    if (mode !== "playing" || !state) return;
    if (state.patterns) {
      const activePat = state.patterns.find((p) => p.activePeg !== -1);
      if (activePat) {
        activePat.activePeg = -1;
        return;
      }
    }
    if (state.bobbin.tether || state.bobbin.crateTether) {
      releaseAllTethers();
    } else if (state.patterns && state.patterns.length > 0) {
      const pat = state.patterns[state.activePatternIdx] || state.patterns[0];
      bobbinSys.undoLastThread(pat, patternCallbacks);
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (mode !== "playing") return;
    if (e.button === 2) {
      releaseAllTethers();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    input.pointerX = e.clientX - rect.left;
    input.pointerY = e.clientY - rect.top;
    const w = screenToWorld(input.pointerX, input.pointerY);
    input.pointerWorldX = w.x;
    input.pointerWorldY = w.y;

    // Check if pressing down on a polarity bridge block (allows drag-to-move OR click-to-connect!)
    if (state && state.bridges) {
      const blkIdx = bridgeSys.findBlockAtPoint(state.bridges, w.x, w.y, 28);
      if (blkIdx !== -1) {
        draggingBlockIdx = blkIdx;
        dragStartScreenX = input.pointerX;
        dragStartScreenY = input.pointerY;
        dragMoved = false;
        state.bridges.selectedBlock = blkIdx;
        audio.unlock();
        return;
      }
    }

    interactOrLatch(true);
  });

  window.addEventListener("pointerup", () => {
    if (draggingBlockIdx === -1) return;
    const idx = draggingBlockIdx;
    const wasDrag = dragMoved;
    draggingBlockIdx = -1;
    dragMoved = false;
    canvas.style.cursor = "crosshair";
    if (!wasDrag && state && state.bridges && mode === "playing") {
      bridgeSys.clickBlock(state.bridges, idx, bridgeCallbacks);
      if (state.pattern) state.pattern.activePeg = -1;
      updateHud();
    }
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (mode !== "playing" || !state) return;
      if (e.shiftKey && state.bridges && state.bridges.selectedBlock !== -1) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? Math.PI / 12 : -Math.PI / 12;
        bridgeSys.rotateBlock(state.bridges, state.bridges.selectedBlock, delta);
        audio.playWinchTick(e.deltaY < 0);
        return;
      }
      const b = state.bobbin;
      if (b.tether) {
        e.preventDefault();
        const anchor = state.level.anchors[b.tether.anchorIndex];
        const maxLen = Math.min(anchor.range, state.maxCordLength);
        const step = e.deltaY > 0 ? 22 : -22;
        b.tether.length = physics.clamp(
          b.tether.length + step,
          physics.MIN_ROPE_LENGTH,
          maxLen
        );
        audio.playWinchTick(step < 0);
      } else if (b.crateTether) {
        e.preventDefault();
        const step = e.deltaY > 0 ? 20 : -20;
        b.crateTether.length = physics.clamp(b.crateTether.length + step, 48, 340);
        audio.playWinchTick(step < 0);
      } else if (state.bridges && state.bridges.selectedSpan >= 0 && state.bridges.spans.length > 0) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.06 : 0.06;
        bridgeSys.adjustSpanTension(state.bridges, delta, bridgeCallbacks);
      } else if (state.patterns && state.patterns.length > 0) {
        const pat = state.patterns[state.activePatternIdx] || state.patterns[0];
        if (pat && pat.threads.length > 0) {
          e.preventDefault();
          const delta = e.deltaY > 0 ? -0.06 : 0.06;
          bobbinSys.adjustTension(pat, delta, patternCallbacks);
        }
      }
    },
    { passive: false }
  );

  // Buttons
  btnPlay.addEventListener("click", () => {
    audio.unlock();
    startLevel(0);
  });
  btnLevels.addEventListener("click", () => {
    audio.unlock();
    populateLevelGrid();
    mode = "levels";
    syncOverlays();
  });
  function openHelp() {
    audio.unlock();
    modeBeforeHelp = mode === "help" ? modeBeforeHelp : mode;
    mode = "help";
    syncOverlays();
  }
  if (btnTitleHelp) btnTitleHelp.addEventListener("click", openHelp);
  if (btnHelp) btnHelp.addEventListener("click", openHelp);
  if (btnCloseHelp) {
    btnCloseHelp.addEventListener("click", () => {
      mode = modeBeforeHelp || "title";
      syncOverlays();
    });
  }
  btnBackTitle.addEventListener("click", () => {
    mode = "title";
    syncOverlays();
  });
  btnMute.addEventListener("click", () => {
    const m = audio.toggleMute();
    btnMute.textContent = m ? "🔇" : "🔊";
  });
  btnRestart.addEventListener("click", () => resetLevel(false));
  btnMenu.addEventListener("click", () => {
    populateLevelGrid();
    mode = "levels";
    syncOverlays();
  });
  btnReplayLevel.addEventListener("click", () => startLevel(currentLevelIdx));
  btnNextLevel.addEventListener("click", () => startLevel(currentLevelIdx + 1));
  if (btnLoseRetry) btnLoseRetry.addEventListener("click", () => startLevel(currentLevelIdx));
  if (btnLoseStages) {
    btnLoseStages.addEventListener("click", () => {
      populateLevelGrid();
      mode = "levels";
      syncOverlays();
    });
  }
  btnAllStages.addEventListener("click", () => {
    populateLevelGrid();
    mode = "levels";
    syncOverlays();
  });
  btnRestartAll.addEventListener("click", () => startLevel(0));

  // Main animation loop
  function frame(now) {
    const rawDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    globalTime += rawDt;

    if (mode === "playing" && state) {
      accumulator += rawDt;
      while (accumulator >= FIXED_DT) {
        physics.stepBobbin(state, input, FIXED_DT, callbacks);
        state.elapsed += FIXED_DT;
        accumulator -= FIXED_DT;
      }
      // Keyboard W/S tunes active bridge or bobbin thread tension smoothly when not tethered
      if (!state.bobbin.tether && !state.bobbin.crateTether) {
        const tDir = (input.up ? 1 : 0) - (input.down ? 1 : 0);
        if (tDir !== 0) {
          if (state.bridges && state.bridges.selectedSpan >= 0 && state.bridges.spans.length > 0) {
            bridgeSys.adjustSpanTension(state.bridges, tDir * rawDt * 0.75, bridgeCallbacks);
          } else if (state.patterns && state.patterns.length > 0) {
            const pat = state.patterns[state.activePatternIdx] || state.patterns[0];
            if (pat && pat.threads.length > 0) {
              bobbinSys.adjustTension(pat, tDir * rawDt * 0.85, patternCallbacks);
            }
          }
        }
      }
      windSys.update(state.wind, rawDt);
      if (state.patterns) {
        for (let i = 0; i < state.patterns.length; i++) {
          windSys.applyToPattern(state.wind, state.patterns[i], rawDt);
          bobbinSys.update(state.patterns[i], rawDt);
        }
      }
      windSys.applyToBridges(state.wind, state.bridges, rawDt);
      bridgeSys.update(state.bridges, rawDt, bridgeCallbacks);
      if (state.spoolWarningTimer > 0) {
        state.spoolWarningTimer = Math.max(0, state.spoolWarningTimer - rawDt);
      }
      if (state.successBannerTimer > 0) {
        state.successBannerTimer = Math.max(0, state.successBannerTimer - rawDt);
        if (state.successBannerTimer === 0 && successBanner) {
          successBanner.classList.add("hidden");
        }
      }
      updateParticles(rawDt);
      updateCamera(Math.min(1, rawDt * 6));
      updateHud();
    } else if (state) {
      // Gentle idle animation behind overlays
      updateParticles(rawDt);
      updateCamera(Math.min(1, rawDt * 3));
    }

    if (state) {
      renderer.render(ctx, view.width, view.height, state, view, globalTime, rawDt);
    }

    requestAnimationFrame(frame);
  }

  // Boot with Stage 1 rendered atmospherically behind the Title Card
  state = buildState(0);
  resize();
  syncOverlays();
  requestAnimationFrame(frame);
})();
