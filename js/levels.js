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

// Phase 1 & 2 stages set in a richly layered snowy mountain environment
window.GlacierLevels = [
  {
    id: 1,
    title: "First Tether",
    subtitle: "Latch to the overhead piton and swing across the deep glacier crevasse.",
    hint: "Click the iron piton or press Space to latch • Hold A / D to swing • Space to release",
    world: { width: 1280, height: 760 },
    maxCordLength: 480,
    spawn: { x: 240, y: 474 },
    goal: { x: 1030, y: 462, radius: 34 },
    platforms: [
      rectPlat(40, 500, 320, 360, "snow"),
      rectPlat(820, 500, 400, 360, "snow"),
      // Decorative lower glacier walls flanking the crevasse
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
      { type: "sign", x: 318, y: 500, dir: 1 },
      { type: "cairn", x: 878, y: 500, scale: 1.0 },
      { type: "pine", x: 1135, y: 500, scale: 1.12 },
      { type: "pine", x: 1178, y: 500, scale: 0.8 },
    ],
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
    id: 2,
    title: "The Winch Drop",
    subtitle: "Unwind your cord below the frozen arch, then reel up to the beacon.",
    hint: "Hold S to unwind cord beneath the arch • Hold W to wind in and climb",
    world: { width: 1360, height: 820 },
    maxCordLength: 500,
    spawn: { x: 250, y: 254 },
    goal: { x: 1170, y: 382, radius: 34 },
    platforms: [
      // Upper left snow-covered launch shelf
      rectPlat(30, 280, 320, 130, "snow", { overhangIcicles: true }),
      // Central hanging glacier arch / rock wall
      rectPlat(560, -40, 200, 460, "rock", { overhangIcicles: true }),
      // Lower cavern ice platform floor
      rectPlat(280, 670, 720, 260, "ice"),
      // Right snow-covered goal cliff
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
      { type: "cairn", x: 1055, y: 420, scale: 0.95 },
      { type: "pine", x: 1265, y: 420, scale: 1.05 },
    ],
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
    id: 3,
    title: "Twin Pitons",
    subtitle: "Chain two overhead swings across a wide, mist-filled alpine chasm.",
    hint: "Release with Space near the apex of swing 1, then latch piton 2 mid-air",
    world: { width: 1520, height: 820 },
    maxCordLength: 480,
    spawn: { x: 190, y: 454 },
    goal: { x: 1330, y: 422, radius: 34 },
    platforms: [
      rectPlat(30, 480, 260, 420, "snow"),
      // Middle carved glacier ice spire
      rectPlat(650, 560, 130, 340, "ice", { iceShelf: true }),
      // Summit snow-covered cliff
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
      { type: "pine", x: 1410, y: 460, scale: 1.15 },
      { type: "pine", x: 1455, y: 460, scale: 0.78 },
    ],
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
    id: 4,
    title: "Alpine Pendulum",
    subtitle: "Ride the slick glacier chute and whip cleanly over the sentinel pillar.",
    hint: "Let momentum build on the ice slope • Latch, pump with A/D, and reel onto the summit",
    world: { width: 1620, height: 860 },
    maxCordLength: 490,
    spawn: { x: 120, y: 205 },
    goal: { x: 1440, y: 312, radius: 34 },
    platforms: [
      // Starting flat snow-covered ridge
      rectPlat(20, 240, 140, 720, "snow"),
      // Slick glacier ramp sloping down-right
      {
        surface: "ice",
        points: [
          { x: 160, y: 240 },
          { x: 460, y: 455 },
          { x: 460, y: 960 },
          { x: 160, y: 960 },
        ],
      },
      // Central sentinel rock pillar
      rectPlat(820, 450, 100, 510, "rock"),
      // Summit snow-covered goal ledge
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
      { type: "cairn", x: 1365, y: 350, scale: 1.05 },
      { type: "pine", x: 1515, y: 350, scale: 1.18 },
      { type: "pine", x: 1565, y: 350, scale: 0.85 },
    ],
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
];
