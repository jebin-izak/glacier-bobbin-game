// 2D physics simulation tailored for the Glacier Bobbin tether & winch mechanism
window.GlacierPhysics = (function () {
  const GRAVITY = 880;
  const AIR_DRAG = 0.9965;
  const MAX_SPEED = 1150;
  const MIN_ROPE_LENGTH = 44;
  const WINCH_SPEED = 240; // px/sec winding or unwinding
  const SWING_FORCE = 640; // tangential force when tethered
  const ROLL_FORCE = 520;  // horizontal rolling force when grounded

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  // Closest point on segment AB to point P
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
        return { friction: 0.992, restitution: 0.28 };
      case "snow":
        return { friction: 0.94, restitution: 0.14 };
      case "rock":
        return { friction: 0.96, restitution: 0.34 };
      default:
        return { friction: 0.97, restitution: 0.24 };
    }
  }

  function stepBobbin(state, input, dt, callbacks) {
    const b = state.bobbin;
    const level = state.level;

    // 1. Apply gravity
    b.vy += GRAVITY * dt;

    // 2. Apply player swing / roll forces
    const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (b.tether) {
      const anchor = level.anchors[b.tether.anchorIndex];
      const dx = b.x - anchor.x;
      const dy = b.y - anchor.y;
      const d = Math.hypot(dx, dy) || 1;
      // Tangent vector pointing roughly "right" around the anchor when below it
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
          // Rotate bobbin visibly as cord winds/unwinds
          b.angle += (delta / b.radius) * -1.4;
          // Give gentle pull velocity when reeling in
          if (delta < 0) {
            b.vx += (-dx / d) * Math.abs(delta) * 5.2;
            b.vy += (-dy / d) * Math.abs(delta) * 5.2;
          }
          if (callbacks && callbacks.onWinch) callbacks.onWinch(delta < 0);
        }
      }
    } else if (moveX !== 0) {
      const force = b.grounded ? ROLL_FORCE : ROLL_FORCE * 0.34;
      b.vx += moveX * force * dt;
    }

    // 3. Air drag and speed clamp
    b.vx *= AIR_DRAG;
    b.vy *= AIR_DRAG;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > MAX_SPEED) {
      const s = MAX_SPEED / speed;
      b.vx *= s;
      b.vy *= s;
    }

    // 4. Integrate position
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // 5. Enforce tether constraint (inextensible cord under tension)
    b.tension = 0;
    if (b.tether) {
      const anchor = level.anchors[b.tether.anchorIndex];
      const dx = b.x - anchor.x;
      const dy = b.y - anchor.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > b.tether.length) {
        const nx = dx / d;
        const ny = dy / d;
        // Pull bobbin back onto rope circle
        b.x = anchor.x + nx * b.tether.length;
        b.y = anchor.y + ny * b.tether.length;
        // Remove outward radial velocity so momentum converts cleanly to pendulum swing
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

    // 6. Collide bobbin circle against terrain platforms (rectangles + sloped polygons)
    b.grounded = false;
    b.groundSurface = null;
    for (let i = 0; i < level.platforms.length; i++) {
      resolvePolygonCollision(b, level.platforms[i], callbacks);
    }

    // 7. Re-enforce tether softly after terrain resolve to prevent cord stretching through walls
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
    } else {
      // Gently retract remaining cord indicator back to 100% when detached
      b.cordRemaining += (1 - b.cordRemaining) * Math.min(1, dt * 8);
    }

    // 8. Spin bobbin naturally when rolling on ground or moving through air
    if (b.grounded) {
      b.angularVel = b.vx / b.radius;
    } else if (!b.tether) {
      b.angularVel *= 0.992;
    } else {
      b.angularVel *= 0.94;
    }
    b.angle += b.angularVel * dt;

    // 9. Keep softly inside horizontal world boundaries
    if (b.x < b.radius) {
      b.x = b.radius;
      b.vx = Math.abs(b.vx) * 0.4;
    } else if (b.x > level.world.width - b.radius) {
      b.x = level.world.width - b.radius;
      b.vx = -Math.abs(b.vx) * 0.4;
    }

    // 10. Record motion trail
    b.trailTimer += dt;
    if (b.trailTimer >= 0.025) {
      b.trailTimer = 0;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 22) b.trail.shift();
    }

    // 11. Check frost crystals
    for (let i = 0; i < state.crystals.length; i++) {
      const c = state.crystals[i];
      if (c.collected) continue;
      if (dist(b.x, b.y, c.x, c.y) <= b.radius + 18) {
        c.collected = true;
        if (callbacks && callbacks.onCrystal) callbacks.onCrystal(c, i);
      }
    }

    // 12. Check hazards (icicle spikes)
    for (let i = 0; i < level.spikes.length; i++) {
      const s = level.spikes[i];
      if (circleHitsSpikeTriangle(b.x, b.y, b.radius * 0.78, s)) {
        if (callbacks && callbacks.onHazard) callbacks.onHazard();
        return;
      }
    }

    // 13. Check falling into glacial crevasse
    if (b.y > level.world.height + 140) {
      if (callbacks && callbacks.onHazard) callbacks.onHazard();
      return;
    }

    // 14. Check goal beacon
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

    // Push out of surface
    b.x += bestNx * bestPen;
    b.y += bestNy * bestPen;

    const props = surfaceProps(plat.surface);
    const vn = b.vx * bestNx + b.vy * bestNy;
    if (vn < 0) {
      const impact = -vn;
      if (impact > 95 && callbacks && callbacks.onBump) {
        callbacks.onBump(impact, plat.surface, b.x - bestNx * b.radius, b.y - bestNy * b.radius);
      }
      const bounce = impact > 65 ? props.restitution : 0;
      b.vx -= (1 + bounce) * vn * bestNx;
      b.vy -= (1 + bounce) * vn * bestNy;

      // Apply tangential surface friction
      const tx = -bestNy;
      const ty = bestNx;
      const vt = b.vx * tx + b.vy * ty;
      const dampedVt = vt * props.friction;
      b.vx += (dampedVt - vt) * tx;
      b.vy += (dampedVt - vt) * ty;
    }

    if (bestNy < -0.52) {
      b.grounded = true;
      b.groundSurface = plat.surface;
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

    // Distance to any edge of triangle (generous hitbox shrunk slightly for fairness)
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
        if (dPtr <= 68 && dPtr < bestScore) {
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

  return {
    stepBobbin,
    findBestAnchor,
    dist,
    clamp,
    MIN_ROPE_LENGTH,
  };
})();
