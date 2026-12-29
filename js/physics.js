// 2D physics simulation for Glacier Bobbin (Phase 3: Explorer Character + Interactive Objects)
window.GlacierPhysics = (function () {
  const GRAVITY = 900;
  const AIR_DRAG = 0.996;
  const MAX_SPEED = 1150;
  const MIN_ROPE_LENGTH = 44;
  const WINCH_SPEED = 245;
  const SWING_FORCE = 650;
  const WALK_ACCEL_SNOW = 1650;
  const WALK_ACCEL_ICE = 720;
  const WALK_ACCEL_ROCK = 1500;
  const AIR_ACCEL = 780;
  const MAX_RUN_SPEED = 290;
  const JUMP_VELOCITY = -455;
  const COYOTE_TIME = 0.11;
  const JUMP_BUFFER = 0.12;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function closestPointOnSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-6) return { x: ax, y: ay, t: 0 };
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
    return { x: ax + abx * t, y: ay + aby * t, t };
  }

  function surfaceProps(type) {
    switch (type) {
      case "ice":
        return { friction: 0.985, restitution: 0.12, accel: WALK_ACCEL_ICE };
      case "snow":
        return { friction: 0.84, restitution: 0.05, accel: WALK_ACCEL_SNOW };
      case "rock":
        return { friction: 0.88, restitution: 0.1, accel: WALK_ACCEL_ROCK };
      default:
        return { friction: 0.88, restitution: 0.08, accel: WALK_ACCEL_SNOW };
    }
  }

  function crateRect(c) {
    return { x: c.x - c.w / 2, y: c.y - c.h / 2, w: c.w, h: c.h };
  }

  function gateCurrentRect(g) {
    const slide = g.openAmount * (g.h - 10);
    return {
      x: g.x,
      y: g.y - slide,
      w: g.w,
      h: g.h,
    };
  }

  function stepBobbin(state, input, dt, callbacks) {
    const b = state.bobbin;
    const level = state.level;

    // 1. Update jump coyote & buffer timers
    if (b.grounded) b.coyoteTimer = COYOTE_TIME;
    else b.coyoteTimer = Math.max(0, b.coyoteTimer - dt);

    if (input.jumpPressed) {
      b.jumpBuffer = JUMP_BUFFER;
      input.jumpPressed = false;
    } else {
      b.jumpBuffer = Math.max(0, b.jumpBuffer - dt);
    }

    // 2. Gravity + dynamic alpine wind push (strongest while airborne or swinging!)
    b.vy += GRAVITY * dt;
    if (state.wind) {
      const airFactor = b.grounded ? 0.14 : 1.0;
      b.vx += state.wind.force * 155 * airFactor * dt;
    }

    // 3. Horizontal movement / swing / winch
    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveX !== 0) b.facing = moveX;

    if (b.tether) {
      const anchor = level.anchors[b.tether.anchorIndex];
      const dx = b.x - anchor.x;
      const dy = b.y - anchor.y;
      const d = Math.hypot(dx, dy) || 1;
      const tx = dy / d;
      const ty = -dx / d;
      const sign = dy >= 0 ? 1 : -1;
      if (moveX !== 0) {
        b.vx += tx * sign * moveX * SWING_FORCE * dt;
        b.vy += ty * sign * moveX * SWING_FORCE * dt;
      }

      // Wind / Unwind cord on the bobbin
      const reelDir = (input.up ? -1 : 0) + (input.down ? 1 : 0);
      if (reelDir !== 0) {
        const prevLen = b.tether.length;
        const maxLen = Math.min(anchor.range, state.maxCordLength);
        b.tether.length = clamp(
          b.tether.length + reelDir * WINCH_SPEED * dt,
          MIN_ROPE_LENGTH,
          maxLen
        );
        const delta = b.tether.length - prevLen;
        if (Math.abs(delta) > 0.05) {
          b.angle += (delta / b.radius) * -1.4;
          if (delta < 0) {
            b.vx += (-dx / d) * Math.abs(delta) * 5.2;
            b.vy += (-dy / d) * Math.abs(delta) * 5.2;
          }
          if (callbacks && callbacks.onWinch) callbacks.onWinch(delta < 0);
        }
      }
    } else {
      // Responsive platformer walking & icy momentum sliding
      if (b.grounded) {
        const props = surfaceProps(b.groundSurface);
        if (moveX !== 0) {
          const target = moveX * MAX_RUN_SPEED;
          if (Math.abs(b.vx) < MAX_RUN_SPEED || Math.sign(b.vx) !== moveX) {
            b.vx += moveX * props.accel * dt;
            if (Math.sign(b.vx) === moveX && Math.abs(b.vx) > Math.abs(target) && b.groundSurface !== "ice") {
              b.vx = target;
            }
          }
        } else {
          // Decelerate crisply on snow/rock, glide gracefully on ice
          b.vx *= Math.pow(props.friction, dt * 60);
          if (Math.abs(b.vx) < 4) b.vx = 0;
        }
      } else if (moveX !== 0) {
        b.vx += moveX * AIR_ACCEL * dt;
        b.vx = clamp(b.vx, -Math.max(MAX_RUN_SPEED, Math.abs(b.vx)), Math.max(MAX_RUN_SPEED, Math.abs(b.vx)));
      }

      // Crisp jump when grounded (or within coyote time)
      if (b.jumpBuffer > 0 && b.coyoteTimer > 0) {
        b.vy = JUMP_VELOCITY;
        b.grounded = false;
        b.coyoteTimer = 0;
        b.jumpBuffer = 0;
        if (callbacks && callbacks.onJump) callbacks.onJump(b.x, b.y + b.radius);
      }
    }

    // 4. Air drag and speed clamp
    b.vx *= AIR_DRAG;
    b.vy *= AIR_DRAG;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > MAX_SPEED) {
      const s = MAX_SPEED / speed;
      b.vx *= s;
      b.vy *= s;
    }

    // 5. Integrate player position
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // 6. Enforce tether constraint
    b.tension = 0;
    if (b.tether) {
      const anchor = level.anchors[b.tether.anchorIndex];
      const dx = b.x - anchor.x;
      const dy = b.y - anchor.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > b.tether.length) {
        const nx = dx / d;
        const ny = dy / d;
        b.x = anchor.x + nx * b.tether.length;
        b.y = anchor.y + ny * b.tether.length;
        const radialVel = b.vx * nx + b.vy * ny;
        if (radialVel > 0) {
          b.vx -= radialVel * nx;
          b.vy -= radialVel * ny;
          b.tension = clamp(radialVel / 420 + 0.35, 0.2, 1.0);
        } else {
          b.tension = 0.25;
        }
      }
    }

    // 7. Reset grounded flag before collision passes
    b.grounded = false;
    b.groundSurface = null;

    // 8. Collide player with terrain platforms
    for (let i = 0; i < level.platforms.length; i++) {
      resolvePolygonCollision(b, level.platforms[i], callbacks);
    }

    // 8b. Walkable thread bridges spanning dangerous crevasses!
    if (state.bridges && window.GlacierBridges) {
      const bs = state.bridges;
      const footY = b.y + b.radius;
      for (let i = 0; i < bs.spans.length; i++) {
        const sp = bs.spans[i];
        if (!sp.opposite) continue; // Same-polarity cables repel and cannot support weight!
        const by = window.GlacierBridges.bridgeYAtX(bs, sp, b.x);
        if (by === null) continue;
        // One-way walkable surface: land gently when falling onto or walking along bridge
        if (b.vy >= -40 && footY >= by - 12 && footY <= by + 22) {
          b.y = by - b.radius;
          if (b.vy > 130 && callbacks && callbacks.onBump) {
            callbacks.onBump(b.vy, "snow", b.x, by);
          }
          b.vy = 0;
          b.grounded = true;
          b.groundSurface = sp.tension >= 0.58 ? "snow" : "ice";
          // Apply subtle live weight sag (more noticeable when bridge is slack!)
          sp.loadTargetSag = Math.max(sp.loadTargetSag || 0, (1 - sp.tension) * 18 + 5);
        }
      }
    }

    // 8c. Collide player with Polarity Bridge Blocks (standable & solid 26x26 anchors)
    if (state.bridges && state.bridges.blocks) {
      for (let i = 0; i < state.bridges.blocks.length; i++) {
        const blk = state.bridges.blocks[i];
        resolveAABBCollision(b, blk.x - 13, blk.y - 13, 26, 26, "rock", callbacks);
      }
    }

    // 8d. Player touching woven pattern threads plucks & vibrates them physically
    if (state.patterns) {
      for (let i = 0; i < state.patterns.length; i++) {
        const pat = state.patterns[i];
        for (let j = 0; j < pat.threads.length; j++) {
          const th = pat.threads[j];
          const na = pat.nodes[th.a];
          const nb = pat.nodes[th.b];
          const cp = closestPointOnSegment(b.x, b.y, na.x, na.y, nb.x, nb.y);
          if (dist(b.x, b.y, cp.x, cp.y) < b.radius + 4) {
            if (th.vibrate < 0.25 && Math.hypot(b.vx, b.vy) > 40) {
              th.vibrate = 0.95;
              if (callbacks && callbacks.onThreadPluck) callbacks.onThreadPluck(th.tension);
            }
          }
        }
      }
    }

    // 9. Collide player with closed/sliding Ice Gates
    for (let i = 0; i < state.gates.length; i++) {
      const g = state.gates[i];
      if (g.openAmount < 0.92) {
        const r = gateCurrentRect(g);
        resolveAABBCollision(b, r.x, r.y, r.w, r.h, "ice", callbacks);
      }
    }

    // 10. Step pushable Ice Crates & resolve player <-> crate interaction
    for (let i = 0; i < state.crates.length; i++) {
      const c = state.crates[i];
      c.vy += GRAVITY * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.grounded = false;
      c.surface = "snow";

      // Crate vs terrain platforms (axis-aligned top/side support)
      for (let j = 0; j < level.platforms.length; j++) {
        resolveCrateVsPlatform(c, level.platforms[j]);
      }

      // Crate can also ride & roll smoothly across strung thread bridges!
      if (state.bridges && window.GlacierBridges) {
        const bs = state.bridges;
        const bottomY = c.y + c.h / 2;
        for (let j = 0; j < bs.spans.length; j++) {
          const sp = bs.spans[j];
          if (!sp.opposite) continue; // Same-polarity cables cannot support crates!
          const by = window.GlacierBridges.bridgeYAtX(bs, sp, c.x);
          if (by === null) continue;
          if (c.vy >= -20 && bottomY >= by - 10 && bottomY <= by + 20) {
            c.y = by - c.h / 2;
            c.vy = 0;
            c.grounded = true;
            c.surface = sp.tension >= 0.58 ? "snow" : "ice";
            sp.loadTargetSag = Math.max(sp.loadTargetSag || 0, (1 - sp.tension) * 24 + 8);
          }
        }
      }

      // Crate vs closed gates
      for (let j = 0; j < state.gates.length; j++) {
        const g = state.gates[j];
        if (g.openAmount < 0.92) {
          const gr = gateCurrentRect(g);
          resolveCrateVsRect(c, gr.x, gr.y, gr.w, gr.h);
        }
      }

      // Crate friction
      if (c.grounded) {
        const fric = c.surface === "ice" ? 0.975 : 0.82;
        c.vx *= Math.pow(fric, dt * 60);
        if (Math.abs(c.vx) < 2) c.vx = 0;
      } else {
        c.vx *= 0.992;
      }

      // Keep crate inside world bounds
      if (c.x < c.w / 2) {
        c.x = c.w / 2;
        c.vx = 0;
      } else if (c.x > level.world.width - c.w / 2) {
        c.x = level.world.width - c.w / 2;
        c.vx = 0;
      }

      // Respawn crate if pushed into a deep crevasse
      if (c.y > level.world.height + 160) {
        c.x = c.spawnX;
        c.y = c.spawnY;
        c.vx = 0;
        c.vy = 0;
      }

      // Player vs Crate (stand on top OR push horizontally!)
      const cr = crateRect(c);
      const hit = resolveAABBCollision(b, cr.x, cr.y, cr.w, cr.h, "ice", null);
      if (hit && Math.abs(hit.nx) > 0.7 && Math.abs(b.y - c.y) < c.h * 0.58) {
        const pushDir = -Math.sign(hit.nx);
        const pushSpeed = c.surface === "ice" ? 195 : 135;
        if (moveX === pushDir) {
          c.vx = pushDir * pushSpeed;
          b.vx = pushDir * Math.min(Math.abs(b.vx), pushSpeed * 0.92);
          if (callbacks && callbacks.onCratePush) callbacks.onCratePush(c);
        }
      }
    }

    // 10b. Operate Glacier Bobbin cord when tethered to a pushable Ice Crate!
    if (b.crateTether) {
      const c = state.crates[b.crateTether.crateIndex];
      if (!c) {
        b.crateTether = null;
      } else {
        const reelDir = (input.up ? -1 : 0) + (input.down ? 1 : 0);
        if (reelDir !== 0) {
          const prevLen = b.crateTether.length;
          b.crateTether.length = clamp(
            b.crateTether.length + reelDir * (WINCH_SPEED * 0.85) * dt,
            48,
            Math.min(340, state.maxCordLength)
          );
          const delta = b.crateTether.length - prevLen;
          if (Math.abs(delta) > 0.05) {
            b.angle += (delta / b.radius) * -1.4;
            if (callbacks && callbacks.onWinch) callbacks.onWinch(delta < 0);
          }
        }

        const dx = c.x - b.x;
        const dy = c.y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        b.cordRemaining = clamp(1 - b.crateTether.length / state.maxCordLength, 0, 1);

        if (d > b.crateTether.length) {
          const nx = dx / d;
          const ny = dy / d;
          const stretch = d - b.crateTether.length;
          // Pull crate toward explorer smoothly like a sled on snow/ice
          c.vx -= nx * Math.min(stretch * 14 + 60, 260) * dt * 16;
          if (c.surface === "ice") {
            c.vx = clamp(c.vx, -260, 260);
          } else {
            c.vx = clamp(c.vx, -185, 185);
          }
          if (stretch > 28) {
            // Pull cord slightly if explorer drags it taut
            c.x -= nx * (stretch - 28) * 0.5;
          }
          b.tension = clamp(stretch / 45 + 0.3, 0.25, 1.0);
        } else {
          b.tension = 0.15;
        }
      }
    }

    // 11. Update Pressure Plates & linked Ice Gates
    for (let i = 0; i < state.plates.length; i++) {
      const pl = state.plates[i];
      const wasPressed = pl.pressed;
      let active = false;

      // Check player standing on plate
      if (
        b.x > pl.x - pl.w / 2 - 8 &&
        b.x < pl.x + pl.w / 2 + 8 &&
        Math.abs(b.y + b.radius - pl.y) < 18
      ) {
        active = true;
      }

      // Check any crate resting on plate
      if (!active) {
        for (let j = 0; j < state.crates.length; j++) {
          const c = state.crates[j];
          if (
            c.x + c.w * 0.42 > pl.x - pl.w / 2 &&
            c.x - c.w * 0.42 < pl.x + pl.w / 2 &&
            Math.abs(c.y + c.h / 2 - pl.y) < 16
          ) {
            active = true;
            break;
          }
        }
      }

      pl.pressed = active;
      if (pl.pressed && !wasPressed && callbacks && callbacks.onPlate) {
        callbacks.onPlate(pl);
      }
    }

    // Update Gate opening animations from linked plates or levers
    for (let i = 0; i < state.gates.length; i++) {
      const g = state.gates[i];
      let shouldOpen = false;
      for (let j = 0; j < state.plates.length; j++) {
        if (state.plates[j].gateId === g.id && state.plates[j].pressed) shouldOpen = true;
      }
      for (let j = 0; j < state.levers.length; j++) {
        if (state.levers[j].gateId === g.id && state.levers[j].on) shouldOpen = true;
      }
      if (state.patterns) {
        for (let j = 0; j < state.patterns.length; j++) {
          if (state.patterns[j].complete && state.patterns[j].gateId === g.id) {
            shouldOpen = true;
          }
        }
      } else if (state.pattern && state.pattern.complete && state.pattern.gateId === g.id) {
        shouldOpen = true;
      }
      const target = shouldOpen ? 1 : 0;
      const prev = g.openAmount;
      g.openAmount += (target - g.openAmount) * Math.min(1, dt * 4.5);
      if (Math.abs(g.openAmount - target) < 0.01) g.openAmount = target;
      if (prev < 0.15 && g.openAmount >= 0.15 && callbacks && callbacks.onGate) {
        callbacks.onGate(g, true);
      }
    }

    // 12. Softly re-enforce tether after terrain resolve
    if (b.tether) {
      const anchor = level.anchors[b.tether.anchorIndex];
      const dx = b.x - anchor.x;
      const dy = b.y - anchor.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > b.tether.length + 1.5) {
        const nx = dx / d;
        const ny = dy / d;
        b.x = anchor.x + nx * b.tether.length;
        b.y = anchor.y + ny * b.tether.length;
      }
      b.cordRemaining = clamp(1 - b.tether.length / state.maxCordLength, 0, 1);
    } else if (!b.crateTether) {
      b.cordRemaining += (1 - b.cordRemaining) * Math.min(1, dt * 8);
    }

    // 13. Update character walk cycle & scarf trail
    if (b.grounded && Math.abs(b.vx) > 12) {
      b.walkCycle += (Math.abs(b.vx) / 38) * dt * 4.2;
    } else if (!b.grounded) {
      b.walkCycle += dt * 1.5;
    }
    b.angle += b.angularVel * dt;
    b.angularVel *= 0.92;

    // 14. World bounds
    if (b.x < b.radius) {
      b.x = b.radius;
      b.vx = Math.max(0, b.vx);
    } else if (b.x > level.world.width - b.radius) {
      b.x = level.world.width - b.radius;
      b.vx = Math.min(0, b.vx);
    }

    // 15. Update motion trail & scarf physics
    b.trailTimer += dt;
    if (b.trailTimer >= 0.025) {
      b.trailTimer = 0;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 18) b.trail.shift();
    }

    // Simple 4-node flowing scarf attached behind explorer neck
    if (!b.scarf) {
      b.scarf = [
        { x: b.x, y: b.y - 4 },
        { x: b.x - b.facing * 9, y: b.y - 4 },
        { x: b.x - b.facing * 18, y: b.y - 2 },
        { x: b.x - b.facing * 26, y: b.y },
      ];
    } else {
      b.scarf[0].x = b.x - b.facing * 4;
      b.scarf[0].y = b.y - 3;
      for (let i = 1; i < b.scarf.length; i++) {
        const prev = b.scarf[i - 1];
        const curr = b.scarf[i];
        // Gentle alpine breeze + slight droop on explorer scarf
        const windPush = state.wind ? state.wind.force * 130 : -b.facing * 26;
        curr.x += windPush * dt;
        curr.y += 20 * dt;
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        const segLen = 8;
        if (d > segLen) {
          curr.x = prev.x + (dx / d) * segLen;
          curr.y = prev.y + (dy / d) * segLen;
        }
      }
    }

    // 16. Crystals
    for (let i = 0; i < state.crystals.length; i++) {
      const c = state.crystals[i];
      if (c.collected) continue;
      if (dist(b.x, b.y, c.x, c.y) <= b.radius + 20) {
        c.collected = true;
        if (callbacks && callbacks.onCrystal) callbacks.onCrystal(c, i);
      }
    }

    // 17. Spikes
    for (let i = 0; i < level.spikes.length; i++) {
      const s = level.spikes[i];
      if (circleHitsSpikeTriangle(b.x, b.y, b.radius * 0.72, s)) {
        if (callbacks && callbacks.onHazard) callbacks.onHazard();
        return;
      }
    }

    // 17b. Moving Frost Sentinel Obstacles (Phase 15)
    if (state.obstacles) {
      for (let i = 0; i < state.obstacles.length; i++) {
        const ob = state.obstacles[i];
        ob.t = (ob.t || 0) + dt * (ob.speed || 1.2);
        const wave = 0.5 - 0.5 * Math.cos(ob.t);
        ob.x = ob.ax + (ob.bx - ob.ax) * wave;
        ob.y = ob.ay + (ob.by - ob.ay) * wave;
        if (dist(b.x, b.y, ob.x, ob.y) < b.radius * 0.8 + (ob.radius || 18)) {
          if (callbacks && callbacks.onHazard) callbacks.onHazard();
          return;
        }
      }
    }

    // 18. Deep crevasse fall
    if (b.y > level.world.height + 140) {
      if (callbacks && callbacks.onHazard) callbacks.onHazard();
      return;
    }

    // 19. Goal beacon
    const goal = level.goal;
    if (dist(b.x, b.y, goal.x, goal.y) <= b.radius + goal.radius) {
      if (callbacks && callbacks.onGoal) callbacks.onGoal();
    }
  }

  function resolvePolygonCollision(b, plat, callbacks) {
    const pts = plat.points;
    let bestPen = 0;
    let bestNx = 0;
    let bestNy = 0;
    let collided = false;

    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const c = pts[(i + 1) % pts.length];
      const cp = closestPointOnSegment(b.x, b.y, a.x, a.y, c.x, c.y);
      const dx = b.x - cp.x;
      const dy = b.y - cp.y;
      const dSq = dx * dx + dy * dy;

      if (dSq < b.radius * b.radius) {
        const d = Math.sqrt(dSq);
        let nx = 0;
        let ny = -1;
        if (d > 1e-4) {
          nx = dx / d;
          ny = dy / d;
        }
        const pen = b.radius - d;
        if (pen > bestPen) {
          bestPen = pen;
          bestNx = nx;
          bestNy = ny;
          collided = true;
        }
      }
    }

    if (!collided) return;
    b.x += bestNx * bestPen;
    b.y += bestNy * bestPen;

    const props = surfaceProps(plat.surface);
    const vn = b.vx * bestNx + b.vy * bestNy;
    if (vn < 0) {
      const impact = -vn;
      if (impact > 125 && callbacks && callbacks.onBump) {
        callbacks.onBump(impact, plat.surface, b.x - bestNx * b.radius, b.y - bestNy * b.radius);
      }
      const bounce = impact > 110 ? props.restitution : 0;
      b.vx -= (1 + bounce) * vn * bestNx;
      b.vy -= (1 + bounce) * vn * bestNy;
    }

    if (bestNy < -0.52) {
      b.grounded = true;
      b.groundSurface = plat.surface;
    }
  }

  function resolveAABBCollision(b, rx, ry, rw, rh, surface, callbacks) {
    const cx = clamp(b.x, rx, rx + rw);
    const cy = clamp(b.y, ry, ry + rh);
    const dx = b.x - cx;
    const dy = b.y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq >= b.radius * b.radius) return null;

    let nx = 0;
    let ny = -1;
    let pen = 0;
    if (dSq > 1e-6) {
      const d = Math.sqrt(dSq);
      nx = dx / d;
      ny = dy / d;
      pen = b.radius - d;
    } else {
      const left = b.x - rx;
      const right = rx + rw - b.x;
      const top = b.y - ry;
      const bottom = ry + rh - b.y;
      const m = Math.min(left, right, top, bottom);
      if (m === top) {
        nx = 0;
        ny = -1;
        pen = top + b.radius;
      } else if (m === bottom) {
        nx = 0;
        ny = 1;
        pen = bottom + b.radius;
      } else if (m === left) {
        nx = -1;
        ny = 0;
        pen = left + b.radius;
      } else {
        nx = 1;
        ny = 0;
        pen = right + b.radius;
      }
    }

    b.x += nx * pen;
    b.y += ny * pen;

    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      if (-vn > 140 && callbacks && callbacks.onBump) {
        callbacks.onBump(-vn, surface, cx, cy);
      }
      b.vx -= vn * nx;
      b.vy -= vn * ny;
    }

    if (ny < -0.55) {
      b.grounded = true;
      b.groundSurface = surface;
    }

    return { nx, ny, pen };
  }

  function resolveCrateVsPlatform(c, plat) {
    // Simple bounding box extraction for rectangular platforms (works cleanly for crate surfaces)
    const pts = plat.points;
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
    const hit = resolveCrateVsRect(c, minX, minY, maxX - minX, maxY - minY);
    if (hit && hit.onTop) {
      c.grounded = true;
      c.surface = plat.surface;
    }
  }

  function resolveCrateVsRect(c, rx, ry, rw, rh) {
    const cx = c.x;
    const cy = c.y;
    const halfW = c.w / 2;
    const halfH = c.h / 2;
    const boxCenterX = rx + rw / 2;
    const boxCenterY = ry + rh / 2;
    const dx = cx - boxCenterX;
    const dy = cy - boxCenterY;
    const overlapX = halfW + rw / 2 - Math.abs(dx);
    const overlapY = halfH + rh / 2 - Math.abs(dy);
    if (overlapX <= 0 || overlapY <= 0) return null;

    if (overlapY < overlapX) {
      if (dy < 0) {
        c.y -= overlapY;
        if (c.vy > 0) c.vy = 0;
        return { onTop: true };
      } else {
        c.y += overlapY;
        if (c.vy < 0) c.vy = 0;
        return { onTop: false };
      }
    } else {
      if (dx < 0) {
        c.x -= overlapX;
        if (c.vx > 0) c.vx = 0;
      } else {
        c.x += overlapX;
        if (c.vx < 0) c.vx = 0;
      }
      return { onTop: false };
    }
  }

  function circleHitsSpikeTriangle(cx, cy, r, spike) {
    const half = spike.width / 2;
    let tipX, tipY, baseAX, baseAY, baseBX, baseBY;
    if (spike.dir === "down") {
      baseAX = spike.x - half;
      baseAY = spike.y;
      baseBX = spike.x + half;
      baseBY = spike.y;
      tipX = spike.x;
      tipY = spike.y + spike.height;
    } else {
      baseAX = spike.x - half;
      baseAY = spike.y;
      baseBX = spike.x + half;
      baseBY = spike.y;
      tipX = spike.x;
      tipY = spike.y - spike.height;
    }

    const edges = [
      [baseAX, baseAY, tipX, tipY],
      [baseBX, baseBY, tipX, tipY],
      [baseAX, baseAY, baseBX, baseBY],
    ];
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const cp = closestPointOnSegment(cx, cy, e[0], e[1], e[2], e[3]);
      if (dist(cx, cy, cp.x, cp.y) < r) return true;
    }
    return false;
  }

  function findBestAnchor(state, targetX, targetY, usePointer) {
    const b = state.bobbin;
    const anchors = state.level.anchors;
    let bestIdx = -1;
    let bestScore = Infinity;

    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const dBobbin = dist(b.x, b.y, a.x, a.y);
      if (dBobbin > a.range) continue;

      if (usePointer) {
        const dPtr = dist(targetX, targetY, a.x, a.y);
        if (dPtr <= 72 && dPtr < bestScore) {
          bestScore = dPtr;
          bestIdx = i;
        }
      } else {
        if (dBobbin < bestScore) {
          bestScore = dBobbin;
          bestIdx = i;
        }
      }
    }
    return bestIdx;
  }

  function findNearbyLever(state) {
    const b = state.bobbin;
    let bestIdx = -1;
    let bestDist = 56;
    for (let i = 0; i < state.levers.length; i++) {
      const lv = state.levers[i];
      const d = dist(b.x, b.y, lv.x, lv.y - 16);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function getSelectableObjects(state) {
    const b = state.bobbin;
    const list = [];

    for (let i = 0; i < state.level.anchors.length; i++) {
      const a = state.level.anchors[i];
      const d = dist(b.x, b.y, a.x, a.y);
      list.push({
        type: "anchor",
        index: i,
        x: a.x,
        y: a.y,
        label: `Iron Piton ${i + 1}`,
        actionHint: b.tether && b.tether.anchorIndex === i ? "E / Click: Release" : "E / Click: Latch",
        inRange: d <= a.range,
        radius: 26,
      });
    }

    for (let i = 0; i < state.levers.length; i++) {
      const lv = state.levers[i];
      const d = dist(b.x, b.y, lv.x, lv.y - 16);
      list.push({
        type: "lever",
        index: i,
        x: lv.x,
        y: lv.y - 16,
        label: "Brass Lever",
        actionHint: lv.on ? "E / Click: Close Gate" : "E / Click: Open Gate",
        inRange: d <= 95,
        radius: 26,
      });
    }

    for (let i = 0; i < state.crates.length; i++) {
      const c = state.crates[i];
      const d = dist(b.x, b.y, c.x, c.y);
      list.push({
        type: "crate",
        index: i,
        x: c.x,
        y: c.y,
        label: "Ice Crate",
        actionHint:
          b.crateTether && b.crateTether.crateIndex === i
            ? "W/S: Reel • E: Release"
            : "E / Click: Tether Bobbin",
        inRange: d <= 340,
        radius: 28,
      });
    }

    return list;
  }

  function findObjectAtPoint(state, wx, wy) {
    const objs = getSelectableObjects(state);
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < objs.length; i++) {
      const o = objs[i];
      const d = dist(wx, wy, o.x, o.y);
      const pickRadius = o.type === "anchor" ? 64 : 40;
      if (d <= pickRadius && d < bestDist) {
        bestDist = d;
        best = o;
      }
    }
    return best;
  }

  return {
    stepBobbin,
    findBestAnchor,
    findNearbyLever,
    getSelectableObjects,
    findObjectAtPoint,
    dist,
    clamp,
    MIN_ROPE_LENGTH,
  };
})();
