export const JAVA_API_BASE = "http://localhost:8080/api";

export const DEFAULT_BIKES = [
  {
    id: "apex-r1000",
    name: "Apex R1000",
    category: "Superbike",
    primaryColor: "#ff2e4c",
    accentColor: "#ffd166",
    topSpeedKmh: 312,
    acceleration: 0.86,
    handling: 0.84,
    braking: 0.85,
    nitroCapacity: 100,
    description: "Balanced factory superbike with crisp cornering stability and strong midrange pull."
  },
  {
    id: "vortex-zxr",
    name: "Vortex ZX-R",
    category: "Hyper Interceptor",
    primaryColor: "#00e5ff",
    accentColor: "#7c4dff",
    topSpeedKmh: 338,
    acceleration: 0.82,
    handling: 0.76,
    braking: 0.80,
    nitroCapacity: 115,
    description: "Aerodynamic straight-line interceptor engineered for maximum highway top speed."
  },
  {
    id: "phantom-675",
    name: "Phantom 675",
    category: "Agile Streetfighter",
    primaryColor: "#aaff00",
    accentColor: "#18ffff",
    topSpeedKmh: 292,
    acceleration: 0.92,
    handling: 0.96,
    braking: 0.93,
    nitroCapacity: 95,
    description: "Featherweight agile chassis tuned for razor-sharp lane weaving and near-miss combos."
  },
  {
    id: "inferno-v4",
    name: "Inferno V4",
    category: "Nitro Muscle",
    primaryColor: "#ff9100",
    accentColor: "#ff1744",
    topSpeedKmh: 326,
    acceleration: 0.94,
    handling: 0.78,
    braking: 0.82,
    nitroCapacity: 135,
    description: "High-torque V4 powerhouse featuring oversized twin nitro reservoirs."
  }
];

export const DIFFICULTIES = {
  Rookie: {
    id: "Rookie",
    label: "Rookie",
    subtitle: "Light traffic • Forgiving chassis • 1.0x Score",
    raceDistanceKm: 3.5,
    trafficCount: 11,
    trafficMinSpeed: 72,
    trafficMaxSpeed: 108,
    cpuSkill: 0.76,
    maxIntegrity: 100,
    collisionDamage: 28,
    scoreMultiplier: 1.0
  },
  Pro: {
    id: "Pro",
    label: "Pro",
    subtitle: "Dense traffic • Competitive rivals • 1.35x Score",
    raceDistanceKm: 4.5,
    trafficCount: 16,
    trafficMinSpeed: 84,
    trafficMaxSpeed: 130,
    cpuSkill: 0.90,
    maxIntegrity: 100,
    collisionDamage: 42,
    scoreMultiplier: 1.35
  },
  Apex: {
    id: "Apex",
    label: "Apex",
    subtitle: "Extreme highway rush • Ruthless AI • 1.75x Score",
    raceDistanceKm: 5.5,
    trafficCount: 21,
    trafficMinSpeed: 96,
    trafficMaxSpeed: 152,
    cpuSkill: 1.02,
    maxIntegrity: 100,
    collisionDamage: 55,
    scoreMultiplier: 1.75
  }
};

export const CPU_ROSTER = [
  { id: "cpu-kairo", name: "Kairo Vance", bikeId: "vortex-zxr", primaryColor: "#00e5ff", accentColor: "#ffffff" },
  { id: "cpu-elena", name: "Elena Frost", bikeId: "phantom-675", primaryColor: "#aaff00", accentColor: "#18ffff" },
  { id: "cpu-blaze", name: "Blaze Tanaka", bikeId: "inferno-v4", primaryColor: "#ff9100", accentColor: "#ffd166" }
];

export const DEFAULT_SETTINGS = {
  playerName: "Rider One",
  masterVolume: 0.7,
  engineAudio: true,
  graphicsQuality: "high",
  cameraMode: "chase",
  speedUnit: "kmh",
  steerSensitivity: 1.0,
  javaApiUrl: JAVA_API_BASE,
  useJavaBackend: true
};

export const LOCAL_GRAPH_FALLBACK = {
  nodes: [
    { id: "start-gate", name: "Coastal Tollgate", biome: "coastal", x: 10, y: 50 },
    { id: "sunset-viaduct", name: "Sunset Viaduct", biome: "sunset", x: 32, y: 22 },
    { id: "pine-ridge", name: "Pine Ridge Pass", biome: "forest", x: 34, y: 78 },
    { id: "canyon-tunnel", name: "Redrock Canyon", biome: "canyon", x: 58, y: 42 },
    { id: "alpine-overpass", name: "Alpine Overpass", biome: "mountain", x: 62, y: 82 },
    { id: "metro-express", name: "Metro Expressway", biome: "city", x: 80, y: 26 },
    { id: "neon-finish", name: "Apex Finish Plaza", biome: "circuit", x: 94, y: 52 }
  ],
  edges: [
    { fromId: "start-gate", toId: "sunset-viaduct", distanceKm: 1.2, speedLimitKmh: 270, trafficDensity: 0.25, estimatedMinutes: 0.28, segmentLabel: "Coastal Bridge" },
    { fromId: "start-gate", toId: "pine-ridge", distanceKm: 1.5, speedLimitKmh: 240, trafficDensity: 0.15, estimatedMinutes: 0.39, segmentLabel: "Forest Bypass" },
    { fromId: "sunset-viaduct", toId: "canyon-tunnel", distanceKm: 1.4, speedLimitKmh: 290, trafficDensity: 0.35, estimatedMinutes: 0.32, segmentLabel: "Viaduct Descent" },
    { fromId: "sunset-viaduct", toId: "metro-express", distanceKm: 2.3, speedLimitKmh: 310, trafficDensity: 0.55, estimatedMinutes: 0.52, segmentLabel: "Bayfront Straight" },
    { fromId: "pine-ridge", toId: "canyon-tunnel", distanceKm: 1.1, speedLimitKmh: 250, trafficDensity: 0.20, estimatedMinutes: 0.28, segmentLabel: "Timber Cut" },
    { fromId: "pine-ridge", toId: "alpine-overpass", distanceKm: 1.6, speedLimitKmh: 260, trafficDensity: 0.18, estimatedMinutes: 0.39, segmentLabel: "Summit Climb" },
    { fromId: "canyon-tunnel", toId: "metro-express", distanceKm: 1.3, speedLimitKmh: 285, trafficDensity: 0.40, estimatedMinutes: 0.30, segmentLabel: "Tunnel Exit" },
    { fromId: "canyon-tunnel", toId: "neon-finish", distanceKm: 2.1, speedLimitKmh: 300, trafficDensity: 0.45, estimatedMinutes: 0.47, segmentLabel: "Canyon Sprint" },
    { fromId: "alpine-overpass", toId: "neon-finish", distanceKm: 1.7, speedLimitKmh: 295, trafficDensity: 0.22, estimatedMinutes: 0.37, segmentLabel: "Downhill Sweep" },
    { fromId: "metro-express", toId: "neon-finish", distanceKm: 1.0, speedLimitKmh: 320, trafficDensity: 0.50, estimatedMinutes: 0.21, segmentLabel: "Neon Final Mile" }
  ]
};
