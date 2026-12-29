// Helper to build rectangular platforms concisely
function rectPlat(x, y, w, h, surface) {
  return {
    surface: surface || "ice",
    points: [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ],
  };
}

// Phase 1 introductory stages teaching the bobbin tether, winch, and swing mechanics
window.GlacierLevels = [
  {
    id: 1,
    title: "First Tether",
    subtitle: "Latch to the overhead piton and swing across the crevasse.",
    hint: "Click the iron piton or press Space to latch • Hold A / D to swing • Space to release",
    world: { width: 1280, height: 760 },
    maxCordLength: 480,
    spawn: { x: 240, y: 474 },
    goal: { x: 1030, y: 462, radius: 34 },
    platforms: [
      rectPlat(40, 500, 320, 290, "snow"),
      rectPlat(820, 500, 400, 290, "snow"),
      // Decorative lower glacier walls flanking the crevasse
      rectPlat(0, 560, 50, 230, "rock"),
      rectPlat(1210, 440, 70, 350, "rock"),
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
    subtitle: "Unwind your cord below the ice arch, then reel up to the beacon.",
    hint: "Hold S to unwind cord beneath the arch • Hold W to wind in and climb",
    world: { width: 1360, height: 820 },
    maxCordLength: 500,
    spawn: { x: 250, y: 254 },
    goal: { x: 1170, y: 382, radius: 34 },
    platforms: [
      // Upper left launch ledge
      rectPlat(30, 280, 320, 130, "snow"),
      // Central hanging glacier arch / rock wall
      rectPlat(560, -40, 200, 460, "rock"),
      // Lower cavern ice floor (safety floor)
      rectPlat(280, 670, 720, 190, "ice"),
      // Right goal cliff
      rectPlat(1000, 420, 330, 440, "snow"),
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
    subtitle: "Chain two overhead swings across a wide alpine chasm.",
    hint: "Release with Space near the apex of swing 1, then latch piton 2 mid-air",
    world: { width: 1520, height: 820 },
    maxCordLength: 480,
    spawn: { x: 190, y: 454 },
    goal: { x: 1330, y: 422, radius: 34 },
    platforms: [
      rectPlat(30, 480, 260, 360, "snow"),
      // Middle snow spire island
      rectPlat(650, 560, 130, 280, "ice"),
      // Summit goal cliff
      rectPlat(1140, 460, 350, 380, "snow"),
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
      // Starting flat lip
      rectPlat(20, 240, 140, 660, "snow"),
      // Slick glacier ramp sloping down-right
      {
        surface: "ice",
        points: [
          { x: 160, y: 240 },
          { x: 460, y: 455 },
          { x: 460, y: 900 },
          { x: 160, y: 900 },
        ],
      },
      // Central sentinel rock pillar
      rectPlat(820, 450, 100, 450, "rock"),
      // Summit goal ledge
      rectPlat(1250, 350, 350, 550, "snow"),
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
