// Helper to build rectangular platforms concisely
function rectPlat(x, y, w, h, surface, opts) {
  return Object.assign(
    {
      surface: surface || "ice",
      points: [
        { x, y },
        { x: x + w, y },
        { x: x + w, y: y + h },
        { x, y: y + h },
      ],
    },
    opts || {}
  );
}

// Phase 1-13 stages: Tutorial + Snowy mountain environment + Explorer + Bobbin Puzzles
window.GlacierLevels = [
  {
    id: 1,
    isTutorial: true,
    title: "Bobbin Basics (Tutorial)",
    subtitle: "Learn to align polarity blocks, connect a bridge, and tune a bobbin thread.",
    hint: "1) Click + block & press [ or ] to aim right  2) Click + then − to build bridge  3) Weave pegs & tune with W/S",
    world: { width: 1240, height: 740 },
    maxCordLength: 460,
    spoolBudget: 950,
    wind: { baseDir: -1, maxForce: 0.14, gustPeriod: 12 },
    spawn: { x: 150, y: 454 },
    goal: { x: 1100, y: 442, radius: 34 },
    platforms: [
      rectPlat(60, 480, 360, 340, "snow"),
      rectPlat(760, 480, 420, 340, "snow"),
    ],
    crevasses: [
      { x: 420, w: 340, topY: 495, bottomY: 880 },
    ],
    waterfalls: [
      { x: 115, y: 520, w: 22, h: 280 },
      { x: 1120, y: 515, w: 22, h: 280 },
    ],
    props: [
      { type: "pine", x: 105, y: 480, scale: 0.95 },
      { type: "sign", x: 350, y: 480, dir: 1 },
      { type: "cairn", x: 810, y: 480, scale: 0.9 },
      { type: "pine", x: 1145, y: 480, scale: 1.0 },
    ],
    crates: [],
    plates: [],
    levers: [],
    gates: [
      { id: "g0", x: 1020, y: 376, w: 20, h: 104 },
    ],
    bridgeBlocks: [
      { x: 400, y: 472, polarity: "+", angle: Math.PI },
      { x: 780, y: 472, polarity: "-", angle: Math.PI },
    ],
    pattern: {
      name: "Tutorial Thread",
      gateId: "g0",
      nodes: [
        { x: 855, y: 370 },
        { x: 965, y: 370 },
      ],
      edges: [
        [0, 1],
      ],
    },
    anchors: [],
    crystals: [
      { x: 520, y: 445 },
      { x: 590, y: 445 },
      { x: 660, y: 445 },
    ],
    spikes: [],
  },
  {
    id: 2,
    title: "First Tether",
    subtitle: "Push the ice crate onto the plate to unseal the beacon, then swing across.",
    hint: "A/D move • Space jump • Push crate onto plate • E or Click piton to latch bobbin",
    world: { width: 1280, height: 760 },
    maxCordLength: 480,
    spoolBudget: 1140,
    wind: { baseDir: -1, maxForce: 0.36, gustPeriod: 9.5 },
    spawn: { x: 120, y: 474 },
    goal: { x: 1090, y: 462, radius: 34 },
    platforms: [
      rectPlat(40, 500, 320, 360, "snow"),
      rectPlat(820, 500, 400, 360, "snow"),
      rectPlat(0, 560, 50, 300, "rock"),
      rectPlat(1210, 440, 70, 420, "rock"),
    ],
    crevasses: [
      { x: 360, w: 460, topY: 515, bottomY: 920 },
    ],
    waterfalls: [
      { x: 96, y: 540, w: 28, h: 320 },
      { x: 1125, y: 520, w: 22, h: 340 },
    ],
    props: [
      { type: "pine", x: 102, y: 500, scale: 1.05 },
      { type: "pine", x: 150, y: 500, scale: 0.78 },
      { type: "sign", x: 326, y: 500, dir: 1 },
      { type: "cairn", x: 865, y: 500, scale: 1.0 },
      { type: "pine", x: 1148, y: 500, scale: 1.12 },
      { type: "pine", x: 1188, y: 500, scale: 0.8 },
    ],
    crates: [
      { x: 910, y: 482, w: 36, h: 36 },
    ],
    plates: [
      { x: 970, y: 500, w: 48, gateId: "g1" },
    ],
    levers: [],
    gates: [
      { id: "g1", x: 1018, y: 396, w: 20, h: 104 },
    ],
    bridgeBlocks: [
      { x: 342, y: 492, polarity: "+" },
      { x: 838, y: 492, polarity: "-" },
    ],
    pattern: {
      name: "Alpine Triangle",
      gateId: "g1",
      nodes: [
        { x: 140, y: 380 },
        { x: 280, y: 380 },
        { x: 210, y: 295 },
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 0],
      ],
    },
    anchors: [
      { x: 590, y: 210, range: 470, label: "Piton" },
    ],
    crystals: [
      { x: 430, y: 455 },
      { x: 590, y: 500 },
      { x: 760, y: 440 },
    ],
    spikes: [],
  },
  {
    id: 3,
    title: "The Winch Drop",
    subtitle: "Slide the crate onto the floor plate, unwind beneath the arch, and climb.",
    hint: "Push crate onto plate (or flip lever with E) • W/S wind bobbin cord under the arch",
    world: { width: 1360, height: 820 },
    maxCordLength: 500,
    spoolBudget: 1870,
    wind: { baseDir: 0, maxForce: 0.52, gustPeriod: 8.2 },
    spawn: { x: 145, y: 254 },
    goal: { x: 1190, y: 382, radius: 34 },
    platforms: [
      rectPlat(30, 280, 320, 130, "snow", { overhangIcicles: true }),
      rectPlat(560, -40, 200, 460, "rock", { overhangIcicles: true }),
      rectPlat(280, 670, 720, 260, "ice"),
      rectPlat(1000, 420, 330, 500, "snow"),
    ],
    crevasses: [
      { x: 0, w: 280, topY: 420, bottomY: 960 },
      { x: 1000, w: 360, topY: 670, bottomY: 960 },
    ],
    waterfalls: [
      { x: 642, y: 420, w: 34, h: 250, frozen: true },
    ],
    props: [
      { type: "pine", x: 90, y: 280, scale: 0.95 },
      { type: "pine", x: 140, y: 280, scale: 0.72 },
      { type: "flag", x: 315, y: 280 },
      { type: "cairn", x: 1045, y: 420, scale: 0.95 },
      { type: "pine", x: 1265, y: 420, scale: 1.05 },
    ],
    crates: [
      { x: 520, y: 652, w: 38, h: 38 },
    ],
    plates: [
      { x: 760, y: 670, w: 54, gateId: "g2" },
    ],
    levers: [
      { x: 1090, y: 420, gateId: "g2", on: false },
    ],
    gates: [
      { id: "g2", x: 1126, y: 316, w: 20, h: 104 },
    ],
    bridgeBlocks: [
      { x: 325, y: 402, polarity: "+" },
      { x: 968, y: 662, polarity: "-" },
      { x: 1022, y: 412, polarity: "+" },
    ],
    pattern: {
      name: "Frost Diamond",
      gateId: "g2",
      nodes: [
        { x: 660, y: 470 },
        { x: 750, y: 545 },
        { x: 660, y: 615 },
        { x: 570, y: 545 },
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
      ],
    },
    anchors: [
      { x: 465, y: 185, range: 440 },
      { x: 890, y: 250, range: 480 },
    ],
    crystals: [
      { x: 465, y: 495 },
      { x: 660, y: 585 },
      { x: 890, y: 455 },
    ],
    spikes: [
      { x: 345, y: 670, width: 34, height: 42, dir: "up" },
      { x: 382, y: 670, width: 34, height: 42, dir: "up" },
      { x: 620, y: 420, width: 32, height: 44, dir: "down" },
      { x: 700, y: 420, width: 32, height: 44, dir: "down" },
    ],
  },
  {
    id: 4,
    title: "Twin Pitons",
    subtitle: "Chain two overhead swings, then flip the brass lever to unseal the beacon.",
    hint: "Press E near piton to swing • Space to jump/release • Press E at the summit lever",
    world: { width: 1520, height: 820 },
    maxCordLength: 480,
    spoolBudget: 1690,
    wind: { baseDir: -1, maxForce: 0.68, gustPeriod: 7.5 },
    spawn: { x: 130, y: 454 },
    goal: { x: 1355, y: 422, radius: 34 },
    platforms: [
      rectPlat(30, 480, 260, 420, "snow"),
      rectPlat(650, 560, 130, 340, "ice", { iceShelf: true }),
      rectPlat(1140, 460, 350, 440, "snow"),
    ],
    crevasses: [
      { x: 290, w: 360, topY: 500, bottomY: 960 },
      { x: 780, w: 360, topY: 500, bottomY: 960 },
    ],
    waterfalls: [
      { x: 1210, y: 495, w: 26, h: 360 },
    ],
    props: [
      { type: "pine", x: 85, y: 480, scale: 1.0 },
      { type: "sign", x: 255, y: 480, dir: 1 },
      { type: "flag", x: 1185, y: 460 },
      { type: "cairn", x: 1255, y: 460, scale: 0.9 },
      { type: "pine", x: 1418, y: 460, scale: 1.15 },
      { type: "pine", x: 1460, y: 460, scale: 0.78 },
    ],
    crates: [],
    plates: [],
    levers: [
      { x: 1228, y: 460, gateId: "g3", on: false },
    ],
    gates: [
      { id: "g3", x: 1286, y: 356, w: 20, h: 104 },
    ],
    bridgeBlocks: [
      { x: 270, y: 472, polarity: "+" },
      { x: 668, y: 552, polarity: "-" },
      { x: 762, y: 552, polarity: "+" },
      { x: 1164, y: 452, polarity: "-" },
    ],
    pattern: {
      name: "Summit Peak",
      gateId: "g3",
      nodes: [
        { x: 1165, y: 390 },
        { x: 1225, y: 295 },
        { x: 1295, y: 390 },
      ],
      edges: [
        [0, 1],
        [1, 2],
        [0, 2],
      ],
    },
    anchors: [
      { x: 460, y: 205, range: 450 },
      { x: 955, y: 195, range: 450 },
    ],
    crystals: [
      { x: 460, y: 455 },
      { x: 715, y: 375 },
      { x: 970, y: 430 },
    ],
    spikes: [
      { x: 695, y: 560, width: 30, height: 38, dir: "up" },
      { x: 735, y: 560, width: 30, height: 38, dir: "up" },
    ],
  },
  {
    id: 5,
    title: "Alpine Pendulum",
    subtitle: "Slide the glacier chute, whip past the sentinel pillar, and unseal the summit.",
    hint: "Glide down the ice ramp • E/Click pitons to swing • Push crate onto plate or pull lever",
    world: { width: 1620, height: 860 },
    maxCordLength: 490,
    spoolBudget: 1740,
    wind: { baseDir: 1, maxForce: 0.86, gustPeriod: 6.8 },
    spawn: { x: 95, y: 205 },
    goal: { x: 1470, y: 312, radius: 34 },
    platforms: [
      rectPlat(20, 240, 140, 720, "snow"),
      {
        surface: "ice",
        points: [
          { x: 160, y: 240 },
          { x: 460, y: 455 },
          { x: 460, y: 960 },
          { x: 160, y: 960 },
        ],
      },
      rectPlat(820, 450, 100, 510, "rock"),
      rectPlat(1250, 350, 350, 610, "snow"),
    ],
    crevasses: [
      { x: 460, w: 360, topY: 470, bottomY: 1000 },
      { x: 920, w: 330, topY: 470, bottomY: 1000 },
    ],
    waterfalls: [
      { x: 86, y: 340, w: 24, h: 420 },
      { x: 1320, y: 400, w: 30, h: 460 },
    ],
    props: [
      { type: "pine", x: 58, y: 240, scale: 0.92 },
      { type: "sign", x: 142, y: 240, dir: 1 },
      { type: "flag", x: 1295, y: 350 },
      { type: "pine", x: 1525, y: 350, scale: 1.18 },
      { type: "pine", x: 1568, y: 350, scale: 0.85 },
    ],
    crates: [
      { x: 1312, y: 332, w: 36, h: 36 },
    ],
    plates: [
      { x: 1368, y: 350, w: 46, gateId: "g4" },
    ],
    levers: [
      { x: 1338, y: 350, gateId: "g4", on: false },
    ],
    gates: [
      { id: "g4", x: 1408, y: 246, w: 20, h: 104 },
    ],
    bridgeBlocks: [
      { x: 438, y: 447, polarity: "+" },
      { x: 836, y: 442, polarity: "-" },
      { x: 904, y: 442, polarity: "+" },
      { x: 1274, y: 342, polarity: "-" },
    ],
    pattern: {
      name: "Glacier Hourglass",
      gateId: "g4",
      nodes: [
        { x: 1280, y: 215 },
        { x: 1380, y: 215 },
        { x: 1280, y: 300 },
        { x: 1380, y: 300 },
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
      ],
    },
    anchors: [
      { x: 645, y: 210, range: 460 },
      { x: 1085, y: 165, range: 470 },
    ],
    crystals: [
      { x: 325, y: 325 },
      { x: 745, y: 335 },
      { x: 1120, y: 350 },
    ],
    spikes: [
      { x: 850, y: 450, width: 30, height: 36, dir: "up" },
      { x: 890, y: 450, width: 30, height: 36, dir: "up" },
    ],
  },
  {
    id: 6,
    title: "Frostbound Gauntlet",
    subtitle: "Dodge patrolling frost sentinels and solve both bridges within a strict spool limit.",
    hint: "Rotate misaligned blocks [ ] • Time crossings past sentinels • Strict spool capacity!",
    world: { width: 1580, height: 840 },
    maxCordLength: 480,
    spoolBudget: 1260,
    wind: { baseDir: -1, maxForce: 0.78, gustPeriod: 7.0 },
    spawn: { x: 115, y: 454 },
    goal: { x: 1470, y: 442, radius: 34 },
    platforms: [
      rectPlat(30, 480, 300, 380, "snow"),
      rectPlat(670, 480, 150, 380, "ice"),
      rectPlat(1160, 480, 390, 380, "snow"),
    ],
    crevasses: [
      { x: 330, w: 340, topY: 500, bottomY: 940 },
      { x: 820, w: 340, topY: 500, bottomY: 940 },
    ],
    waterfalls: [
      { x: 90, y: 520, w: 24, h: 320 },
      { x: 1230, y: 520, w: 26, h: 320 },
    ],
    props: [
      { type: "pine", x: 75, y: 480, scale: 1.0 },
      { type: "sign", x: 265, y: 480, dir: 1 },
      { type: "flag", x: 1205, y: 480 },
      { type: "pine", x: 1510, y: 480, scale: 1.1 },
    ],
    crates: [],
    plates: [],
    levers: [],
    gates: [
      { id: "g5", x: 1405, y: 376, w: 20, h: 104 },
    ],
    bridgeBlocks: [
      { x: 310, y: 472, polarity: "+", angle: Math.PI },
      { x: 690, y: 472, polarity: "-", angle: Math.PI },
      { x: 800, y: 472, polarity: "+", angle: Math.PI },
      { x: 1180, y: 472, polarity: "-", angle: Math.PI },
    ],
    pattern: {
      name: "Glacier Spire",
      gateId: "g5",
      nodes: [
        { x: 1245, y: 380 },
        { x: 1315, y: 290 },
        { x: 1385, y: 380 },
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 0],
      ],
    },
    anchors: [
      { x: 500, y: 220, range: 440 },
      { x: 990, y: 220, range: 440 },
    ],
    obstacles: [
      { ax: 500, ay: 340, bx: 500, by: 468, radius: 19, speed: 1.85, phase: 0 },
      { ax: 990, ay: 465, bx: 990, by: 340, radius: 19, speed: 2.05, phase: 1.5 },
    ],
    crystals: [
      { x: 500, y: 425 },
      { x: 745, y: 440 },
      { x: 990, y: 425 },
    ],
    spikes: [
      { x: 745, y: 480, width: 28, height: 34, dir: "up" },
    ],
  },
  {
    id: 7,
    title: "Twin-Lane Summit",
    subtitle: "Master split alpine lanes, 6 polarity blocks, and dual ice gates under fierce summit gusts.",
    hint: "Upper lane: weave Crown Seam (unseals Gate 1) • Lower lane: flip Lever (unseals Gate 2) • Pair + with −!",
    world: { width: 1720, height: 900 },
    maxCordLength: 480,
    spoolBudget: 1880,
    wind: { baseDir: 0, maxForce: 0.85, gustPeriod: 6.4 },
    spawn: { x: 110, y: 454 },
    goal: { x: 1610, y: 442, radius: 34 },
    platforms: [
      // Left launch cliff
      rectPlat(30, 480, 250, 420, "snow"),
      // Upper lane ice shelf
      rectPlat(560, 270, 320, 48, "ice", { overhangIcicles: true }),
      // Lower lane snow cavern shelf
      rectPlat(560, 620, 320, 280, "snow"),
      // Right summit cliff (holds dual gates & beacon)
      rectPlat(1200, 480, 490, 420, "snow"),
    ],
    crevasses: [
      { x: 280, w: 280, topY: 500, bottomY: 980 },
      { x: 880, w: 320, topY: 500, bottomY: 980 },
    ],
    waterfalls: [
      { x: 82, y: 520, w: 24, h: 360 },
      { x: 1270, y: 520, w: 28, h: 360 },
    ],
    props: [
      { type: "pine", x: 74, y: 480, scale: 1.0 },
      { type: "sign", x: 235, y: 480, dir: 1 },
      { type: "flag", x: 605, y: 270 },
      { type: "cairn", x: 615, y: 620, scale: 0.95 },
      { type: "pine", x: 1645, y: 480, scale: 1.15 },
    ],
    crates: [
      { x: 675, y: 602, w: 36, h: 36 },
    ],
    plates: [
      { x: 775, y: 620, w: 48, gateId: "g6b" },
    ],
    levers: [
      { x: 830, y: 620, gateId: "g6b", on: false },
    ],
    gates: [
      { id: "g6a", x: 1470, y: 376, w: 20, h: 104 },
      { id: "g6b", x: 1525, y: 376, w: 20, h: 104 },
    ],
    bridgeBlocks: [
      // Left cliff (+) -> can bridge to Upper (−) or Lower (−)
      { x: 262, y: 472, polarity: "+", angle: Math.PI },
      // Upper lane (− on left, + on right)
      { x: 578, y: 262, polarity: "-", angle: Math.PI },
      { x: 862, y: 262, polarity: "+", angle: Math.PI },
      // Lower lane (− on left, + on right)
      { x: 578, y: 612, polarity: "-", angle: Math.PI },
      { x: 862, y: 612, polarity: "+", angle: Math.PI },
      // Right summit cliff (−)
      { x: 1218, y: 472, polarity: "-", angle: Math.PI },
    ],
    patterns: [
      {
        name: "Crown Seam",
        gateId: "g6a",
        nodes: [
          { x: 660, y: 185 },
          { x: 720, y: 115 },
          { x: 780, y: 185 },
        ],
        edges: [
          [0, 1],
          [1, 2],
          [2, 0],
        ],
      },
      {
        name: "Cavern Cross",
        gateId: "g6b",
        nodes: [
          { x: 675, y: 500 },
          { x: 765, y: 500 },
          { x: 720, y: 445 },
          { x: 720, y: 555 },
        ],
        edges: [
          [0, 1],
          [2, 3],
        ],
      },
    ],
    anchors: [
      { x: 420, y: 165, range: 430 },
      { x: 1040, y: 185, range: 440 },
    ],
    obstacles: [
      { ax: 420, ay: 310, bx: 420, by: 465, radius: 19, speed: 1.9, phase: 0 },
      { ax: 1040, ay: 465, bx: 1040, by: 310, radius: 19, speed: 2.1, phase: 1.4 },
    ],
    crystals: [
      { x: 720, y: 230 },
      { x: 720, y: 575 },
      { x: 1040, y: 390 },
    ],
    spikes: [
      { x: 720, y: 620, width: 28, height: 32, dir: "up" },
    ],
  },
];
