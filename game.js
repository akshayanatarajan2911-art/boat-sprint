const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// UI elements
const homeScreen = document.getElementById("homeScreen");
const hud = document.getElementById("hud");
const playBtn = document.getElementById("playBtn");
const boatsBtn = document.getElementById("boatsBtn");
const boatModal = document.getElementById("boatModal");
const boatPreviewCanvas = document.getElementById("boatPreviewCanvas");
const boatPreviewCtx = boatPreviewCanvas ? boatPreviewCanvas.getContext("2d") : null;
const boatPreviewLabel = document.getElementById("boatPreviewLabel");
const designBtns = document.querySelectorAll(".design-btn");
const colorSwatches = document.querySelectorAll(".color-swatch");
const instructionsBtn = document.getElementById("instructionsBtn");

const BOAT_COLORS = {
  crimson: { name: "Crimson", primary: "#ef476f", trim: "#ffd166" },
  ocean: { name: "Ocean Blue", primary: "#38bdf8", trim: "#e0f2fe" },
  gold: { name: "Solar Gold", primary: "#f59e0b", trim: "#fef08a" },
  emerald: { name: "Emerald", primary: "#10b981", trim: "#a7f3d0" },
  purple: { name: "Royal Purple", primary: "#a855f7", trim: "#f5d0fe" },
};

const BOAT_NAMES = {
  racer: "Racer",
  catamaran: "Catamaran",
  hydrofoil: "Hydrofoil",
};

let selectedBoatDesign = localStorage.getItem("boatsprint_boat_design") || "racer";
let selectedBoatColor = localStorage.getItem("boatsprint_boat_color") || "crimson";
if (!BOAT_NAMES[selectedBoatDesign]) selectedBoatDesign = "racer";
if (!BOAT_COLORS[selectedBoatColor]) selectedBoatColor = "crimson";
const settingsBtn = document.getElementById("settingsBtn");
const menuBtn = document.getElementById("menuBtn");
const pauseBtn = document.getElementById("pauseBtn");
const pauseModal = document.getElementById("pauseModal");
const resumeBtn = document.getElementById("resumeBtn");
const pauseRestartBtn = document.getElementById("pauseRestartBtn");
const pauseMenuBtn = document.getElementById("pauseMenuBtn");
const instructionsModal = document.getElementById("instructionsModal");
const settingsModal = document.getElementById("settingsModal");
const levelModal = document.getElementById("levelModal");
const completeModal = document.getElementById("completeModal");
const victoryModal = document.getElementById("victoryModal");
const summaryEasyEl = document.getElementById("summaryEasy");
const summaryMediumEl = document.getElementById("summaryMedium");
const summaryHardEl = document.getElementById("summaryHard");
const summaryRankEl = document.getElementById("summaryRank");
const summaryTotalEl = document.getElementById("summaryTotal");
const victoryMenuBtn = document.getElementById("victoryMenuBtn");
const playAgainBtn = document.getElementById("playAgainBtn");
const completeSubtitle = document.getElementById("completeSubtitle");
const finalTimeEl = document.getElementById("finalTime");
const finalGatesEl = document.getElementById("finalGates");
const finalScoreEl = document.getElementById("finalScore");
const finalBonusesEl = document.getElementById("finalBonuses");
const finalBestScoreEl = document.getElementById("finalBestScore");
const finalRankEl = document.getElementById("finalRank");
const finalStarsEl = document.getElementById("finalStars");
const restartBtn = document.getElementById("restartBtn");
const nextLevelBtn = document.getElementById("nextLevelBtn");
const startLevelBtn = document.getElementById("startLevelBtn");
const levelCards = document.querySelectorAll(".level-card");
const closeModalButtons = document.querySelectorAll(".close-modal");
const soundToggle = document.getElementById("soundToggle");
const muteBtn = document.getElementById("muteBtn");
const difficultySelect = document.getElementById("difficultySelect");

// Procedural Web Audio system (water flow, boat engine, collisions, background music)
const audio = {
  ctx: null,
  masterGain: null,
  waterFilter: null,
  waterGain: null,
  engineOsc: null,
  engineGain: null,
  musicInterval: null,
  initialized: false,
  noteIndex: 0,
};

function initAudio() {
  if (audio.initialized) {
    if (audio.ctx && audio.ctx.state === "suspended") audio.ctx.resume();
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  audio.ctx = new AudioCtx();
  audio.masterGain = audio.ctx.createGain();
  audio.masterGain.gain.value = settings.sound ? 0.45 : 0;
  audio.masterGain.connect(audio.ctx.destination);

  // Water flowing noise loop
  const bufferSize = audio.ctx.sampleRate * 2;
  const noiseBuffer = audio.ctx.createBuffer(1, bufferSize, audio.ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    data[i] = (lastOut + 0.04 * white) / 1.04;
    lastOut = data[i];
    data[i] *= 2.8;
  }
  const waterSource = audio.ctx.createBufferSource();
  waterSource.buffer = noiseBuffer;
  waterSource.loop = true;

  audio.waterFilter = audio.ctx.createBiquadFilter();
  audio.waterFilter.type = "bandpass";
  audio.waterFilter.frequency.value = 380;
  audio.waterFilter.Q.value = 0.7;

  audio.waterGain = audio.ctx.createGain();
  audio.waterGain.gain.value = 0.12;

  waterSource.connect(audio.waterFilter);
  audio.waterFilter.connect(audio.waterGain);
  audio.waterGain.connect(audio.masterGain);
  waterSource.start();

  // Boat engine hum
  audio.engineOsc = audio.ctx.createOscillator();
  audio.engineOsc.type = "sawtooth";
  audio.engineOsc.frequency.value = 58;

  const engineFilter = audio.ctx.createBiquadFilter();
  engineFilter.type = "lowpass";
  engineFilter.frequency.value = 180;

  audio.engineGain = audio.ctx.createGain();
  audio.engineGain.gain.value = 0;

  audio.engineOsc.connect(engineFilter);
  engineFilter.connect(audio.engineGain);
  audio.engineGain.connect(audio.masterGain);
  audio.engineOsc.start();

  // Soft rhythmic background music loop
  const notes = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23];
  audio.musicInterval = setInterval(() => {
    if (!audio.ctx || !settings.sound || audio.ctx.state !== "running") return;
    if (gameState !== "playing") return;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = notes[audio.noteIndex % notes.length];
    audio.noteIndex += 1;

    const now = audio.ctx.currentTime;
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.06, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(g);
    g.connect(audio.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }, 420);

  audio.initialized = true;
}

function updateAudio() {
  if (!audio.initialized || !audio.ctx) return;
  const now = audio.ctx.currentTime;
  const masterTarget = settings.sound ? 0.45 : 0;
  audio.masterGain.gain.setTargetAtTime(masterTarget, now, 0.08);

  if (gameState === "playing") {
    const speedRatio = Math.max(0, Math.min(1.6, player.speed / 300));
    audio.engineOsc.frequency.setTargetAtTime(52 + speedRatio * 58, now, 0.08);
    audio.engineGain.gain.setTargetAtTime(0.11, now, 0.1);
    audio.waterFilter.frequency.setTargetAtTime(280 + speedRatio * 480, now, 0.1);
    audio.waterGain.gain.setTargetAtTime(0.16 + speedRatio * 0.12, now, 0.1);
  } else {
    audio.engineGain.gain.setTargetAtTime(0, now, 0.12);
    audio.waterGain.gain.setTargetAtTime(0.06, now, 0.15);
  }
}

function playCollisionSound() {
  if (!audio.initialized || !settings.sound || !audio.ctx) return;
  const now = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
  g.gain.setValueAtTime(0.32, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  osc.connect(g);
  g.connect(audio.masterGain);
  osc.start(now);
  osc.stop(now + 0.24);
}

function syncMuteUI() {
  if (soundToggle) soundToggle.checked = settings.sound;
  if (muteBtn) muteBtn.textContent = settings.sound ? "🔊 Sound" : "🔇 Muted";
}

const LEVELS = {
  easy: {
    name: "Calm River",
    baseSpeed: 220,
    maxSpeed: 360,
    minSpeed: 120,
    bankRatio: 0.12,
    swayScale: 0.55,
    waveAlpha: 0.12,
    targetDistance: 500,
    targetGates: 5,
    timeLimit: 55,
    colors: ["#0d6e8a", "#179bb8", "#2ec4d6"],
    bandColor: "rgba(167, 243, 208, 0.18)",
  },
  normal: {
    name: "Wide River (Medium)",
    baseSpeed: 300,
    maxSpeed: 470,
    minSpeed: 160,
    bankRatio: 0.065,
    swayScale: 1.3,
    waveAlpha: 0.16,
    targetDistance: 800,
    targetGates: 8,
    timeLimit: 60,
    colors: ["#074b73", "#0d7db8", "#19a1d4"],
    bandColor: "rgba(56, 189, 248, 0.18)",
  },
  hard: {
    name: "Stormy River",
    baseSpeed: 380,
    maxSpeed: 560,
    minSpeed: 200,
    bankRatio: 0.085,
    swayScale: 1.55,
    waveAlpha: 0.24,
    targetDistance: 1200,
    targetGates: 12,
    timeLimit: 70,
    colors: ["#031525", "#072840", "#0d3e5e"],
    bandColor: "rgba(148, 163, 184, 0.16)",
  },
};

const unlockedLevels = {
  easy: true,
  normal: localStorage.getItem("boatsprint_unlocked_normal") === "true",
  hard: localStorage.getItem("boatsprint_unlocked_hard") === "true",
};

function updateLevelLocksUI() {
  levelCards.forEach((card) => {
    const lvl = card.getAttribute("data-level");
    const isUnlocked = Boolean(unlockedLevels[lvl]);
    card.classList.toggle("locked", !isUnlocked);
    card.disabled = !isUnlocked;
    const lock = card.querySelector(".lock-icon");
    if (lock) lock.style.display = isUnlocked ? "none" : "inline";
  });
}

let currentLevel = LEVELS.easy;
let distanceTraveled = 0;

let width = 0;
let height = 0;
let lastTime = 0;
let elapsed = 0;
let gameState = "menu"; // "menu" | "playing" | "paused"

const settings = {
  sound: true,
  difficulty: "normal",
};

// Keyboard state
const keys = {
  left: false,
  right: false,
  up: false,
  down: false,
  boost: false,
};

// Home screen animated boat state
const menuBoat = {
  x: -140,
  y: 0,
  speed: 145,
  angle: 0,
};

// Player boat state (top-down river view)
const player = {
  x: 0,
  y: 0,
  vx: 0,
  speed: 260,
  baseSpeed: 260,
  minSpeed: 140,
  maxSpeed: 420,
  boostBonus: 200,
  boostEnergy: 100,
  isBoosting: false,
  tilt: 0, // visual yaw/bank angle
  width: 44,
  height: 92,
  waterScroll: 0,
};

// Ambient water sparkles & menu wake
const sparkles = [];
const menuWake = [];

// Playing state water effects
const flowLines = [];
const ripples = [];
const playerWake = [];
const bankDetails = [];
const currents = [];
const whirlpools = [];
const waterfalls = [];
const blockedRoutes = [];
const obstacles = [];
const gates = [];
const powerups = [];
const hitParticles = [];
const floatingTexts = [];
const pickupRings = [];
const rainDrops = [];
let lightningFlash = 0;
let lightningTimer = 3.5;
let currentSpawnTimer = 1.5;
let whirlpoolSpawnTimer = 5.5;
let waterfallSpawnTimer = 7.5;
let blockedSpawnTimer = 6.5;
let obstacleSpawnTimer = 1.1;
let gateSpawnTimer = 2.6;
let powerupSpawnTimer = 4.2;
let speedBoostTimer = 0;
let shieldTimer = 0;
let slowmoTimer = 0;
let boostCharges = 3;
let hasShield = false;
let gatesPassed = 0;
let bonusesCollected = 0;
let score = 0;
let levelTime = 0;
let timeRemaining = 55;
let gameOverReason = "HULL DAMAGED!";
let finishLineY = null;
let finalRaceTriggered = false;
let activeCurrentLabel = "";
let hullHealth = 3;
let maxHullHealth = 3;
let hitCooldown = 0;
let screenShake = 0;

function getRiverBounds() {
  const ratio = currentLevel ? currentLevel.bankRatio : 0.11;
  const bankWidth = Math.max(36, Math.min(140, width * ratio));
  return {
    left: bankWidth,
    right: width - bankWidth,
    bankWidth,
  };
}

// Organic winding river boundary at a given screen Y, with occasional narrow passages
function getRiverAtY(y) {
  const bounds = getRiverBounds();
  const swayAmp = Math.min(42, bounds.bankWidth * 0.42) * currentLevel.swayScale;
  const offset =
    Math.sin((y - player.waterScroll) * 0.0028) * swayAmp +
    Math.cos((y - player.waterScroll) * 0.0014) * (swayAmp * 0.45);

  // Smoothly pinch the river inward periodically to create narrow passages
  const pinchWave = Math.max(0, Math.sin((y - player.waterScroll) * 0.0011 - 0.8));
  const maxPinch = settings.difficulty === "easy" ? 22 : Math.min(72, width * 0.075);
  const pinch = Math.pow(pinchWave, 2) * maxPinch;

  return {
    left: bounds.left + offset + pinch,
    right: bounds.right + offset - pinch,
    bankWidth: bounds.bankWidth,
  };
}

function createSparkles() {
  sparkles.length = 0;
  const count = Math.max(24, Math.floor((width * height) / 36000));
  for (let i = 0; i < count; i++) {
    sparkles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.5 + Math.random() * 2.5,
      phase: Math.random() * Math.PI * 2,
      speed: 18 + Math.random() * 24,
    });
  }
}

function createRiverEffects() {
  flowLines.length = 0;
  ripples.length = 0;
  bankDetails.length = 0;

  const bounds = getRiverBounds();
  const riverW = Math.max(200, bounds.right - bounds.left);

  for (let i = 0; i < 42; i++) {
    flowLines.push({
      x: bounds.left + Math.random() * riverW,
      y: Math.random() * height,
      len: 28 + Math.random() * 64,
      alpha: 0.08 + Math.random() * 0.16,
      speedScale: 0.7 + Math.random() * 0.6,
    });
  }

  rainDrops.length = 0;
  for (let i = 0; i < 95; i++) {
    rainDrops.push({
      x: Math.random() * width,
      y: Math.random() * height,
      len: 14 + Math.random() * 18,
      speed: 560 + Math.random() * 240,
    });
  }

  for (let i = 0; i < 18; i++) {
    ripples.push({
      x: bounds.left + 20 + Math.random() * Math.max(40, riverW - 40),
      y: Math.random() * height,
      rx: 10 + Math.random() * 22,
      alpha: 0.12 + Math.random() * 0.16,
    });
  }

  for (let i = 0; i < 28; i++) {
    bankDetails.push({
      side: i % 2 === 0 ? "left" : "right",
      offset: 12 + Math.random() * Math.max(16, bounds.bankWidth - 28),
      y: Math.random() * height,
      r: 8 + Math.random() * 14,
      kind: Math.random() < 0.7 ? "bush" : "rock",
    });
  }
}

function spawnWhirlpool() {
  const y = -120;
  const r = getRiverAtY(y);
  const radius = 58 + Math.random() * 26;
  const minX = r.left + radius + 16;
  const maxX = Math.max(minX, r.right - radius - 16);
  whirlpools.push({
    x: minX + Math.random() * (maxX - minX),
    y,
    radius,
    dir: Math.random() < 0.5 ? 1 : -1,
    strength: settings.difficulty === "hard" ? 260 : 175,
    angle: Math.random() * Math.PI * 2,
  });
}

function spawnCurrent() {
  const y = -220;
  const r = getRiverAtY(y);
  const riverW = Math.max(160, r.right - r.left);
  const types =
    settings.difficulty === "easy"
      ? ["boost", "left", "right"]
      : ["boost", "left", "right", "reverse", "left", "right"];
  const type = types[Math.floor(Math.random() * types.length)];
  const zoneW = Math.min(riverW * 0.42, 95 + Math.random() * 55);
  const zoneH = 180 + Math.random() * 120;
  const minX = r.left + 16;
  const maxX = Math.max(minX, r.right - zoneW - 16);
  const x = minX + Math.random() * (maxX - minX);

  const strengthScale =
    settings.difficulty === "easy" ? 0.7 : settings.difficulty === "hard" ? 1.85 : 1.3;
  const canShift = settings.difficulty !== "easy" && Math.random() < (settings.difficulty === "hard" ? 0.75 : 0.55);

  currents.push({
    x,
    y,
    w: zoneW,
    h: zoneH,
    type, // "boost" | "reverse" | "left" | "right"
    force: (type === "boost" || type === "reverse" ? 185 : 175) * strengthScale,
    phase: Math.random() * Math.PI * 2,
    canShift,
    shiftTimer: canShift ? 1.0 + Math.random() * 1.2 : 99,
    shiftFlash: 0,
  });
}

function spawnObstacle(forcedType, customX, customY) {
  const y = customY !== undefined ? customY : -90;
  const r = getRiverAtY(y);
  const roll = Math.random();
  let type = forcedType || "rock";
  let radius = 20;
  let w = 40;
  let h = 40;
  let vx = 0;

  if (!forcedType) {
    if (roll < 0.16) type = "log";
    else if (roll < 0.28) type = "largeLog";
    else if (roll < 0.42) type = "rock";
    else if (roll < 0.56) type = "barrel";
    else if (roll < 0.69) type = "tire";
    else if (roll < 0.84) type = "movingRock";
    else type = "barrier";
  }

  if (type === "log") {
    w = 78 + Math.random() * 26;
    h = 24;
    radius = 24;
  } else if (type === "largeLog") {
    w = 132 + Math.random() * 34;
    h = 34;
    radius = 34;
  } else if (type === "rock") {
    radius = 18 + Math.random() * 10;
    w = radius * 2;
    h = radius * 2;
  } else if (type === "barrel") {
    radius = 18;
    w = 34;
    h = 40;
    vx = (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 45);
  } else if (type === "tire") {
    radius = 21;
    w = 42;
    h = 42;
    vx = (Math.random() - 0.5) * 30;
  } else if (type === "movingRock") {
    radius = 20 + Math.random() * 6;
    w = radius * 2;
    h = radius * 2;
    vx = (Math.random() < 0.5 ? -1 : 1) * (settings.difficulty === "hard" ? 165 : 90);
  } else if (type === "barrier") {
    w = 104 + Math.random() * 24;
    h = 18;
    radius = w * 0.48;
  }

  const pad = Math.max(radius, w * 0.5) + 18;
  const minX = r.left + pad;
  const maxX = Math.max(minX, r.right - pad);
  const x = customX !== undefined ? Math.max(minX, Math.min(maxX, customX)) : minX + Math.random() * (maxX - minX);

  obstacles.push({
    x,
    y,
    w,
    h,
    vx,
    radius,
    type,
    angle: (Math.random() - 0.5) * 0.5,
    spin:
      type === "barrier"
        ? (Math.random() < 0.5 ? 1 : -1) * (settings.difficulty === "hard" ? 2.4 : 1.55)
        : type === "barrel"
        ? (Math.random() - 0.5) * 0.9
        : type === "tire"
        ? (Math.random() - 0.5) * 0.5
        : (Math.random() - 0.5) * 0.12,
    phase: Math.random() * Math.PI * 2,
    hit: false,
  });
}

function spawnHitSplash(x, y) {
  playCollisionSound();
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.25;
    const spd = 70 + Math.random() * 150;
    hitParticles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: 3 + Math.random() * 5,
      life: 1,
      color: i % 3 === 0 ? "#ffd166" : "#e0f7ff",
    });
  }
}

function spawnGate(customY, forcedKind, syncPhase, syncDir) {
  const y = customY !== undefined ? customY : -110;
  const r = getRiverAtY(y);
  const riverW = Math.max(200, r.right - r.left);
  const baseGapW =
    settings.difficulty === "easy"
      ? Math.min(185, riverW * 0.44)
      : settings.difficulty === "hard"
      ? Math.min(130, riverW * 0.3)
      : Math.min(155, riverW * 0.36);

  const types =
    settings.difficulty === "easy"
      ? ["horizontal", "changingGap"]
      : ["horizontal", "fastHorizontal", "vertical", "rotating", "changingGap", "timed"];
  const kind = forcedKind || types[Math.floor(Math.random() * types.length)];

  const minCenter = r.left + baseGapW / 2 + 28;
  const maxCenter = Math.max(minCenter, r.right - baseGapW / 2 - 28);
  const gapX =
    syncPhase !== undefined
      ? (minCenter + maxCenter) / 2
      : minCenter + Math.random() * (maxCenter - minCenter);
  const baseMoveSpeed =
    settings.difficulty === "easy" ? 55 : settings.difficulty === "hard" ? 130 : 90;
  const speedMult = kind === "fastHorizontal" ? 1.85 : 1;
  const dir = syncDir !== undefined ? syncDir : Math.random() < 0.5 ? 1 : -1;

  gates.push({
    y,
    gapX,
    gapW: baseGapW,
    baseGapW,
    vx: baseMoveSpeed * speedMult * dir,
    kind, // "horizontal" | "fastHorizontal" | "vertical" | "rotating" | "changingGap" | "timed"
    phase: syncPhase !== undefined ? syncPhase : Math.random() * Math.PI * 2,
    angle: 0,
    isOpen: true,
    timer: 0,
    state: "active", // "active" | "passed" | "hit"
  });
}

function spawnPowerup() {
  const y = -60;
  const r = getRiverAtY(y);
  const minX = r.left + 38;
  const maxX = Math.max(minX, r.right - 38);
  const types = ["speed", "shield", "bonus", "slow"];
  const type = types[Math.floor(Math.random() * types.length)];
  powerups.push({
    x: minX + Math.random() * (maxX - minX),
    y,
    radius: 18,
    type,
    phase: Math.random() * Math.PI * 2,
  });
}

function spawnPickupEffect(x, y, color) {
  pickupRings.push({ x, y, r: 16, maxR: 72, color, life: 1 });
  for (let i = 0; i < 14; i++) {
    const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.2;
    const spd = 80 + Math.random() * 140;
    hitParticles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      r: 3 + Math.random() * 4,
      life: 1,
      color,
    });
  }
}

function resetPlayer() {
  currentLevel = LEVELS[settings.difficulty] || LEVELS.easy;
  const bounds = getRiverBounds();
  player.x = (bounds.left + bounds.right) / 2;
  player.y = height * 0.74;
  player.vx = 0;
  player.baseSpeed = currentLevel.baseSpeed;
  player.minSpeed = currentLevel.minSpeed;
  player.maxSpeed = currentLevel.maxSpeed;
  player.speed = player.baseSpeed;
  player.boostEnergy = 100;
  player.isBoosting = false;
  player.tilt = 0;
  distanceTraveled = 0;
  playerWake.length = 0;
  currents.length = 0;
  whirlpools.length = 0;
  waterfalls.length = 0;
  blockedRoutes.length = 0;
  obstacles.length = 0;
  gates.length = 0;
  powerups.length = 0;
  hitParticles.length = 0;
  floatingTexts.length = 0;
  pickupRings.length = 0;
  currentSpawnTimer = 1.4;
  whirlpoolSpawnTimer = 4.5;
  waterfallSpawnTimer = 7.0;
  blockedSpawnTimer = 6.0;
  obstacleSpawnTimer = 1.2;
  gateSpawnTimer = 2.4;
  powerupSpawnTimer = 4.2;
  speedBoostTimer = 0;
  shieldTimer = 0;
  slowmoTimer = 0;
  boostCharges = 3;
  hasShield = false;
  gatesPassed = 0;
  bonusesCollected = 0;
  score = 0;
  levelTime = 0;
  timeRemaining = currentLevel.timeLimit || 60;
  gameOverReason = "HULL DAMAGED!";
  finishLineY = null;
  finalRaceTriggered = false;
  activeCurrentLabel = "";
  hullHealth = maxHullHealth;
  hitCooldown = 0;
  screenShake = 0;
  completeModal.classList.add("hidden");
  createRiverEffects();
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  width = window.innerWidth;
  height = window.innerHeight;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  createSparkles();
  createRiverEffects();

  // Keep player inside river after resize
  const bounds = getRiverBounds();
  if (player.x === 0) {
    player.x = (bounds.left + bounds.right) / 2;
  } else {
    player.x = Math.max(bounds.left + 32, Math.min(bounds.right - 32, player.x));
  }
  player.y = height * 0.74;
}

function getWaveY(x, baseY, amplitude, wavelength, speed, time) {
  return baseY + Math.sin(x / wavelength + time * speed) * amplitude;
}

function updateMenu(dt) {
  // Update sparkles drifting left
  for (const s of sparkles) {
    s.x -= s.speed * dt;
    if (s.x < -10) {
      s.x = width + 10;
      s.y = Math.random() * height;
    }
  }

  // Update home screen boat gliding across the middle wave
  const baseY = height * 0.56;
  menuBoat.x += menuBoat.speed * dt;
  if (menuBoat.x > width + 160) {
    menuBoat.x = -160;
    menuWake.length = 0;
  }

  const waveY = getWaveY(menuBoat.x, baseY, 12, 135, 2.2, elapsed);
  const aheadY = getWaveY(menuBoat.x + 28, baseY, 12, 135, 2.2, elapsed);
  menuBoat.y = waveY - 12;
  menuBoat.angle = Math.atan2(aheadY - waveY, 28) * 0.85;

  if (Math.random() < 0.75) {
    menuWake.push({
      x: menuBoat.x - 56,
      y: menuBoat.y + 18 + (Math.random() - 0.5) * 6,
      vx: -40 - Math.random() * 55,
      vy: (Math.random() - 0.7) * 28,
      r: 3 + Math.random() * 5,
      life: 1,
    });
  }

  for (let i = menuWake.length - 1; i >= 0; i--) {
    const p = menuWake[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += 9 * dt;
    p.life -= dt * 1.15;
    if (p.life <= 0) menuWake.splice(i, 1);
  }
}

function updatePlaying(dt) {
  const bounds = getRiverBounds();
  const riverW = Math.max(200, bounds.right - bounds.left);

  // Speed & boost handling
  if (keys.boost && player.boostEnergy > 5) {
    player.isBoosting = true;
    player.boostEnergy = Math.max(0, player.boostEnergy - 38 * dt);
  } else {
    player.isBoosting = false;
    player.boostEnergy = Math.min(100, player.boostEnergy + 16 * dt);
  }

  // Temporary speed boost, shield & emergency slowdown timers
  if (speedBoostTimer > 0) speedBoostTimer = Math.max(0, speedBoostTimer - dt);
  if (shieldTimer > 0) {
    shieldTimer = Math.max(0, shieldTimer - dt);
    if (shieldTimer <= 0) hasShield = false;
  }
  if (slowmoTimer > 0) slowmoTimer = Math.max(0, slowmoTimer - dt);

  // Gradual difficulty ramp as the player progresses toward the finish line
  const progress = Math.min(1, distanceTraveled / Math.max(1, currentLevel.targetDistance));
  const rampSpeed = progress * 55;

  let targetSpeed = player.baseSpeed + rampSpeed;
  if (keys.up) targetSpeed = player.maxSpeed + rampSpeed;
  else if (keys.down) targetSpeed = player.minSpeed;
  if (player.isBoosting || speedBoostTimer > 0) targetSpeed += player.boostBonus;
  if (slowmoTimer > 0) targetSpeed *= 0.55;

  // Spawn and update water currents
  currentSpawnTimer -= dt;
  if (currentSpawnTimer <= 0) {
    spawnCurrent();
    const minInterval = settings.difficulty === "hard" ? 2.1 : settings.difficulty === "normal" ? 2.8 : 3.6;
    currentSpawnTimer = minInterval + Math.random() * 1.4;
  }

  let currentPushX = 0;
  let currentBoost = 0;
  activeCurrentLabel = "";

  for (let i = currents.length - 1; i >= 0; i--) {
    const c = currents[i];
    c.y += player.speed * 0.92 * dt;

    // Unpredictable sudden current direction changes
    if (c.shiftFlash > 0) c.shiftFlash = Math.max(0, c.shiftFlash - dt * 2.5);
    if (c.canShift && c.y > 0 && c.y < height) {
      c.shiftTimer -= dt;
      if (c.shiftTimer <= 0) {
        const allTypes = ["left", "right", "boost", "reverse"].filter((t) => t !== c.type);
        c.type = allTypes[Math.floor(Math.random() * allTypes.length)];

        c.shiftFlash = 1;
        c.shiftTimer = settings.difficulty === "hard" ? 1.1 + Math.random() * 1.0 : 1.5 + Math.random() * 1.3;
        floatingTexts.push({
          x: c.x + c.w / 2,
          y: Math.max(80, c.y + c.h / 2),
          text: "CURRENT SHIFT!",
          color: "#fde047",
          life: 0.9,
        });
      }
    }

    // Check if player boat is inside this current zone
    const insideX = player.x > c.x - 10 && player.x < c.x + c.w + 10;
    const insideY = player.y > c.y - 20 && player.y < c.y + c.h + 20;
    if (insideX && insideY) {
      if (c.type === "left") {
        currentPushX -= c.force;
        activeCurrentLabel = "CURRENT: FAST LEFT ◄";
      } else if (c.type === "right") {
        currentPushX += c.force;
        activeCurrentLabel = "CURRENT: FAST RIGHT ►";
      } else if (c.type === "reverse") {
        currentBoost -= c.force * 0.85;
        activeCurrentLabel = "CURRENT: OPPOSITE ▼";
      } else {
        currentBoost += c.force;
        activeCurrentLabel = "CURRENT: FAST BOOST ▲";
      }
    }

    if (c.y > height + 80) {
      currents.splice(i, 1);
    }
  }

  // Whirlpool zones (pull & swirl the boat)
  if (settings.difficulty !== "easy") {
    whirlpoolSpawnTimer -= dt;
    if (whirlpoolSpawnTimer <= 0) {
      spawnWhirlpool();
      whirlpoolSpawnTimer = settings.difficulty === "hard" ? 4.2 + Math.random() * 2.5 : 6.5 + Math.random() * 3.0;
    }
  }

  for (let i = whirlpools.length - 1; i >= 0; i--) {
    const wp = whirlpools[i];
    wp.y += player.speed * 0.85 * dt;
    wp.angle += wp.dir * 3.6 * dt;

    const dx = wp.x - player.x;
    const dy = wp.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < wp.radius + 26 && dist > 1) {
      const pull = (1 - dist / (wp.radius + 26)) * wp.strength;
      // Pull inward toward vortex center + tangential swirl
      currentPushX += (dx / dist) * pull + (-dy / dist) * wp.dir * pull * 0.65;
      currentBoost -= 45;
      activeCurrentLabel = "WHIRLPOOL! STEER OUT!";
    }

    if (wp.y > height + wp.radius + 40) whirlpools.splice(i, 1);
  }

  // Waterfall drop sections (high-speed white-water surge)
  waterfallSpawnTimer -= dt;
  if (waterfallSpawnTimer <= 0) {
    waterfalls.push({ y: -150, h: 115 + Math.random() * 45 });
    waterfallSpawnTimer = settings.difficulty === "hard" ? 8.5 + Math.random() * 4 : 11 + Math.random() * 5;
  }
  for (let i = waterfalls.length - 1; i >= 0; i--) {
    const wf = waterfalls[i];
    wf.y += player.speed * 0.95 * dt;
    if (player.y > wf.y && player.y < wf.y + wf.h) {
      currentBoost += 140;
      activeCurrentLabel = "WATERFALL DROP! ▼";
    }
    if (wf.y > height + 100) waterfalls.splice(i, 1);
  }

  // Temporary blocked routes (blocks left or right side of river briefly)
  if (settings.difficulty !== "easy") {
    blockedSpawnTimer -= dt;
    if (blockedSpawnTimer <= 0) {
      blockedRoutes.push({
        y: -80,
        side: Math.random() < 0.5 ? "left" : "right",
        timeLeft: 4.0 + Math.random() * 1.8,
        hit: false,
      });
      blockedSpawnTimer = settings.difficulty === "hard" ? 6.5 + Math.random() * 3 : 9 + Math.random() * 3;
    }
  }
  for (let i = blockedRoutes.length - 1; i >= 0; i--) {
    const br = blockedRoutes[i];
    br.y += player.speed * 0.88 * dt;
    br.timeLeft -= dt;
    if (br.timeLeft <= 0 || br.y > height + 90) {
      blockedRoutes.splice(i, 1);
      continue;
    }
    if (!br.hit && hitCooldown <= 0 && Math.abs(player.y - br.y) < 26) {
      const r = getRiverAtY(br.y);
      const mid = (r.left + r.right) / 2;
      const inBlocked = br.side === "left" ? player.x < mid : player.x > mid;
      if (inBlocked) {
        br.hit = true;
        if (hasShield) {
          hasShield = false;
          hitCooldown = 0.8;
          spawnPickupEffect(player.x, player.y, "#38bdf8");
          floatingTexts.push({ x: player.x, y: player.y - 46, text: "SHIELD SAVED!", color: "#7dd3fc", life: 1 });
        } else {
          hullHealth = Math.max(0, hullHealth - 1);
          hitCooldown = 1.25;
          screenShake = 10;
          player.speed = Math.max(player.minSpeed, player.speed * 0.55);
          spawnHitSplash(player.x, br.y);
          floatingTexts.push({ x: player.x, y: player.y - 46, text: "BLOCKED ROUTE!", color: "#ff8fa3", life: 1 });
          if (hullHealth <= 0) gameState = "gameover";
        }
      }
    }
  }

  player.speed += (targetSpeed + currentBoost - player.speed) * Math.min(1, dt * 6);
  player.waterScroll += player.speed * dt;
  distanceTraveled += (player.speed * dt) / 14;
  levelTime += dt;
  timeRemaining = Math.max(0, timeRemaining - dt);

  if (timeRemaining <= 0 && finishLineY === null) {
    gameOverReason = "TIME'S UP!";
    gameState = "gameover";
    return;
  }

  // Spawn finish line once target distance is reached
  if (finishLineY === null && distanceTraveled >= currentLevel.targetDistance) {
    finishLineY = -90;
  }

  if (finishLineY !== null) {
    finishLineY += player.speed * dt;
    if (finishLineY >= player.y - 10) {
      finishLevel();
      return;
    }
  }

  // Horizontal steering + current push (more water inertia/drift on Hard)
  const steerInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const maxLateral = 320 + (player.isBoosting ? 80 : 0);
  const targetVx = steerInput * maxLateral + currentPushX;
  const steerResponsiveness = settings.difficulty === "hard" ? 5.2 : settings.difficulty === "normal" ? 8.2 : 10.5;
  player.vx += (targetVx - player.vx) * Math.min(1, dt * steerResponsiveness);
  player.x += player.vx * dt;

  // Keep player within curving river banks
  const riverAtPlayer = getRiverAtY(player.y);
  const margin = player.width * 0.65;
  if (player.x < riverAtPlayer.left + margin) {
    player.x = riverAtPlayer.left + margin;
    player.vx = Math.max(0, player.vx);
  } else if (player.x > riverAtPlayer.right - margin) {
    player.x = riverAtPlayer.right - margin;
    player.vx = Math.min(0, player.vx);
  }

  // Smooth tilt angle based on horizontal velocity
  const targetTilt = (player.vx / maxLateral) * 0.24;
  player.tilt += (targetTilt - player.tilt) * Math.min(1, dt * 12);

  // Scroll water flow lines
  for (const line of flowLines) {
    line.y += player.speed * line.speedScale * dt;
    if (line.y - line.len > height) {
      line.y = -line.len - Math.random() * 40;
      line.x = bounds.left + Math.random() * riverW;
    }
  }

  // Scroll water ripples
  for (const rip of ripples) {
    rip.y += player.speed * 0.65 * dt;
    if (rip.y > height + 30) {
      rip.y = -30 - Math.random() * 50;
      rip.x = bounds.left + 20 + Math.random() * Math.max(40, riverW - 40);
    }
  }

  // Scroll bank scenery
  for (const item of bankDetails) {
    item.y += player.speed * dt;
    if (item.y > height + 30) {
      item.y = -30 - Math.random() * 40;
      item.offset = 12 + Math.random() * Math.max(16, bounds.bankWidth - 28);
    }
  }

  // Spawn V-shaped foamy wake particles behind player boat
  const cos = Math.cos(player.tilt);
  const sin = Math.sin(player.tilt);
  const sternX = player.x - sin * 40;
  const sternY = player.y + cos * 40;

  if (Math.random() < (player.isBoosting ? 1 : 0.85)) {
    // Left and right wake trails
    for (const side of [-1, 1]) {
      playerWake.push({
        x: sternX + side * 12 + (Math.random() - 0.5) * 4,
        y: sternY + (Math.random() - 0.5) * 4,
        vx: side * (36 + (player.isBoosting ? 24 : 0)) - player.vx * 0.12,
        vy: player.speed * 0.45 + Math.random() * 35,
        r: player.isBoosting ? 6 + Math.random() * 5 : 4 + Math.random() * 4,
        life: 1,
        boost: player.isBoosting,
      });
    }
  }

  // Cooldowns & screen shake decay
  if (hitCooldown > 0) hitCooldown = Math.max(0, hitCooldown - dt);
  if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);

  // Final race stretch climax on Hard level
  if (settings.difficulty === "hard" && !finalRaceTriggered && progress >= 0.75) {
    finalRaceTriggered = true;
    floatingTexts.push({
      x: width / 2,
      y: height * 0.32,
      text: "⚡ FINAL SPRINT! ⚡",
      color: "#fde047",
      life: 1.5,
    });
    pickupRings.push({ x: player.x, y: player.y, r: 20, maxR: 120, color: "#fde047", life: 1 });
  }

  // Spawn & update obstacles (multiple obstacle combinations, dual rotating barriers, sudden pop-ups)
  obstacleSpawnTimer -= dt;
  if (obstacleSpawnTimer <= 0) {
    const comboRoll = Math.random();
    if (finalRaceTriggered && comboRoll < 0.38) {
      // Final race mixed obstacle combo
      const r = getRiverAtY(-90);
      const mid = (r.left + r.right) / 2;
      spawnObstacle("largeLog", mid - 85, -90);
      spawnObstacle("movingRock", mid + 80, -145);
      spawnObstacle("barrel", mid, -210);
    } else if (settings.difficulty === "hard" && comboRoll < 0.22) {
      // Multiple rotating barriers side-by-side
      const r = getRiverAtY(-90);
      const mid = (r.left + r.right) / 2;
      spawnObstacle("barrier", mid - 95, -90);
      spawnObstacle("barrier", mid + 95, -130);
    } else if (settings.difficulty !== "easy" && comboRoll < 0.4) {
      // Sudden obstacle appearance mid-river
      const popY = height * 0.24 + Math.random() * (height * 0.14);
      const r = getRiverAtY(popY);
      const popX = r.left + 60 + Math.random() * Math.max(40, r.right - r.left - 120);
      spawnObstacle(Math.random() < 0.5 ? "rock" : "barrel", popX, popY);
      pickupRings.push({ x: popX, y: popY, r: 10, maxR: 54, color: "#ff8fa3", life: 0.9 });
      floatingTexts.push({ x: popX, y: popY - 26, text: "WATCH OUT!", color: "#ff8fa3", life: 0.85 });
    } else {
      spawnObstacle();
      if (progress > 0.3 && Math.random() < (settings.difficulty === "easy" ? 0.25 : 0.55)) {
        spawnObstacle();
      }
    }
    const baseMinObs =
      settings.difficulty === "hard" ? 0.82 : settings.difficulty === "normal" ? 1.2 : 1.75;
    const minObs = Math.max(0.52, baseMinObs - progress * 0.35);
    obstacleSpawnTimer = minObs + Math.random() * 0.5;
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    o.y += player.speed * (o.type === "rock" || o.type === "barrier" ? 1 : 0.94) * dt;
    if (o.type !== "rock" && o.type !== "movingRock") {
      o.angle += o.spin * dt;
    }

    // Horizontal movement for drifting barrels, floating tires, and moving rocks
    if (o.vx) {
      o.x += o.vx * dt;
      const r = getRiverAtY(o.y);
      const pad = o.radius + 14;
      if (o.x < r.left + pad) {
        o.x = r.left + pad;
        o.vx = Math.abs(o.vx);
      } else if (o.x > r.right - pad) {
        o.x = r.right - pad;
        o.vx = -Math.abs(o.vx);
      }
    }

    // Collision detection against player boat
    if (!o.hit && hitCooldown <= 0) {
      let collided = false;
      if (o.type === "log" || o.type === "largeLog") {
        const dx = Math.abs(player.x - o.x);
        const dy = Math.abs(player.y - o.y);
        collided = dx < o.w * 0.44 + 16 && dy < o.h * 0.5 + 32;
      } else if (o.type === "barrier") {
        // Transform player center into the rotating barrier's local space
        const dx = player.x - o.x;
        const dy = player.y - o.y;
        const cos = Math.cos(-o.angle);
        const sin = Math.sin(-o.angle);
        const localX = dx * cos - dy * sin;
        const localY = dx * sin + dy * cos;
        collided = Math.abs(localX) < o.w * 0.5 + 14 && Math.abs(localY) < o.h * 0.5 + 18;
      } else {
        const dx = player.x - o.x;
        const dy = player.y - o.y;
        const dist = Math.hypot(dx, dy);
        collided = dist < o.radius + 20;
      }

      if (collided) {
        o.hit = true;
        if (hasShield) {
          hasShield = false;
          hitCooldown = 0.8;
          spawnPickupEffect(player.x, player.y, "#38bdf8");
          floatingTexts.push({
            x: player.x,
            y: player.y - 46,
            text: "SHIELD SAVED!",
            color: "#7dd3fc",
            life: 1,
          });
        } else {
          hullHealth = Math.max(0, hullHealth - 1);
          hitCooldown = 1.25;
          screenShake = 10;
          player.speed = Math.max(player.minSpeed, player.speed * 0.55);
          spawnHitSplash((player.x + o.x) / 2, (player.y + o.y) / 2);

          if (hullHealth <= 0) {
            gameState = "gameover";
          }
        }
      }
    }

    if (o.y > height + 90) {
      obstacles.splice(i, 1);
    }
  }

  // Spawn & update moving gates (including synchronized multiple gates)
  gateSpawnTimer -= dt;
  if (gateSpawnTimer <= 0) {
    if (settings.difficulty !== "easy" && Math.random() < 0.38) {
      const syncPhase = Math.random() * Math.PI * 2;
      const syncDir = Math.random() < 0.5 ? 1 : -1;
      const comboKind = Math.random() < 0.5 ? "fastHorizontal" : "horizontal";
      spawnGate(-110, comboKind, syncPhase, syncDir);
      spawnGate(-265, comboKind, syncPhase, -syncDir);
    } else {
      spawnGate();
    }
    const minGate =
      settings.difficulty === "hard" ? 2.5 : settings.difficulty === "normal" ? 3.1 : 3.9;
    gateSpawnTimer = minGate + Math.random() * 1.1;
  }

  for (let i = gates.length - 1; i >= 0; i--) {
    const g = gates[i];
    g.timer += dt;

    // Vertical speed (vertical gates pulse forward & back as they scroll)
    const verticalPulse = g.kind === "vertical" ? Math.sin(g.timer * 3.2 + g.phase) * 95 : 0;
    g.y += (player.speed + verticalPulse) * dt;

    // Rotating gate angle
    if (g.kind === "rotating") {
      g.angle = Math.sin(g.timer * 1.8 + g.phase) * 0.24;
    }

    // Changing gap width
    if (g.kind === "changingGap") {
      const pulse = 0.68 + 0.32 * Math.sin(g.timer * 2.4 + g.phase);
      g.gapW = Math.max(88, g.baseGapW * (0.72 + pulse * 0.55));
    }

    // Timed gate opening (open 2.2s, closed 1.4s)
    if (g.kind === "timed") {
      const cycle = (g.timer + g.phase) % 3.6;
      g.isOpen = cycle < 2.2;
    } else {
      g.isOpen = true;
    }

    // Move opening horizontally inside the curving river
    const r = getRiverAtY(g.y);
    if (g.kind !== "timed") {
      g.gapX += g.vx * dt;
    }
    const minCenter = r.left + g.gapW / 2 + 24;
    const maxCenter = Math.max(minCenter, r.right - g.gapW / 2 - 24);
    if (g.gapX < minCenter) {
      g.gapX = minCenter;
      g.vx = Math.abs(g.vx);
    } else if (g.gapX > maxCenter) {
      g.gapX = maxCenter;
      g.vx = -Math.abs(g.vx);
    }

    // Gate collision & pass detection when crossing the boat's Y line
    if (g.state === "active" && Math.abs(g.y - player.y) < 28) {
      const gapLeft = g.gapX - g.gapW / 2;
      const gapRight = g.gapX + g.gapW / 2;
      const boatHalfW = 16;

      const insideOpening =
        g.isOpen && player.x - boatHalfW > gapLeft && player.x + boatHalfW < gapRight;

      if (insideOpening) {
        g.state = "passed";
        gatesPassed += 1;
        score += 100;
        floatingTexts.push({
          x: player.x,
          y: player.y - 46,
          text: g.kind === "timed" ? "+150 TIMED!" : "+100 GATE!",
          color: "#ffe08a",
          life: 1,
        });
        if (g.kind === "timed") score += 50;
      } else if (hitCooldown <= 0) {
        g.state = "hit";
        if (hasShield) {
          hasShield = false;
          hitCooldown = 0.8;
          spawnPickupEffect(player.x, player.y, "#38bdf8");
          floatingTexts.push({
            x: player.x,
            y: player.y - 46,
            text: "SHIELD SAVED!",
            color: "#7dd3fc",
            life: 1,
          });
        } else {
          hullHealth = Math.max(0, hullHealth - 1);
          hitCooldown = 1.25;
          screenShake = 10;
          player.speed = Math.max(player.minSpeed, player.speed * 0.6);
          spawnHitSplash(player.x, g.y);
          floatingTexts.push({
            x: player.x,
            y: player.y - 46,
            text: g.isOpen ? "GATE HIT!" : "GATE CLOSED!",
            color: "#ff8fa3",
            life: 1,
          });
          if (hullHealth <= 0) {
            gameState = "gameover";
          }
        }
      }
    }

    if (g.y > height + 90) {
      gates.splice(i, 1);
    }
  }

  // Spawn & update power-ups (speed boost, protective shield, score bonus)
  powerupSpawnTimer -= dt;
  if (powerupSpawnTimer <= 0) {
    spawnPowerup();
    powerupSpawnTimer = 5.5 + Math.random() * 3.5;
  }

  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    p.y += player.speed * 0.9 * dt;
    const dx = player.x - p.x;
    const dy = player.y - p.y;
    if (Math.hypot(dx, dy) < p.radius + 26) {
      if (p.type === "speed") {
        speedBoostTimer = 4;
        boostCharges = Math.min(5, boostCharges + 1);
        player.boostEnergy = 100;
        spawnPickupEffect(p.x, p.y, "#34d399");
        floatingTexts.push({ x: p.x, y: p.y - 24, text: "SPEED +1!", color: "#6ee7b7", life: 1 });
      } else if (p.type === "shield") {
        hasShield = true;
        shieldTimer = 6.5;
        spawnPickupEffect(p.x, p.y, "#38bdf8");
        floatingTexts.push({ x: p.x, y: p.y - 24, text: "SHIELD 6.5s!", color: "#7dd3fc", life: 1 });
      } else if (p.type === "slow") {
        slowmoTimer = 3.5;
        spawnPickupEffect(p.x, p.y, "#a78bfa");
        floatingTexts.push({ x: p.x, y: p.y - 24, text: "SLOWDOWN!", color: "#c4b5fd", life: 1 });
      } else {
        score += 250;
        bonusesCollected += 1;
        spawnPickupEffect(p.x, p.y, "#ffd166");
        floatingTexts.push({ x: p.x, y: p.y - 24, text: "+250 BONUS!", color: "#ffe08a", life: 1 });
      }
      powerups.splice(i, 1);
      continue;
    }
    if (p.y > height + 60) powerups.splice(i, 1);
  }

  // Update expanding pickup rings
  for (let i = pickupRings.length - 1; i >= 0; i--) {
    const ring = pickupRings[i];
    ring.r += (ring.maxR - ring.r) * Math.min(1, dt * 8);
    ring.life -= dt * 2.2;
    if (ring.life <= 0) pickupRings.splice(i, 1);
  }

  // Stormy weather updates for Hard level
  if (settings.difficulty === "hard") {
    for (const drop of rainDrops) {
      drop.x -= 110 * dt;
      drop.y += drop.speed * dt;
      if (drop.y > height + 20) {
        drop.y = -20;
        drop.x = Math.random() * (width + 120);
      }
      if (drop.x < -20) drop.x = width + 20;
    }

    if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 3.5);
    lightningTimer -= dt;
    if (lightningTimer <= 0) {
      lightningFlash = 0.75;
      lightningTimer = 3.2 + Math.random() * 4.5;
    }
  } else {
    lightningFlash = 0;
  }

  // Update floating feedback texts
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const t = floatingTexts[i];
    t.y -= 42 * dt;
    t.life -= dt * 1.1;
    if (t.life <= 0) floatingTexts.splice(i, 1);
  }

  // Update hit splash particles
  for (let i = hitParticles.length - 1; i >= 0; i--) {
    const p = hitParticles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 2.1;
    if (p.life <= 0) hitParticles.splice(i, 1);
  }

  for (let i = playerWake.length - 1; i >= 0; i--) {
    const p = playerWake[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += 16 * dt;
    p.life -= dt * 1.45;
    if (p.life <= 0) playerWake.splice(i, 1);
  }
}

function update(dt) {
  elapsed += dt;
  if (gameState === "menu") {
    updateMenu(dt);
  } else if (gameState === "playing") {
    updatePlaying(dt);
  }
}

/* ---------- MENU DRAWING ---------- */

function drawWaterBackground() {
  const skyOcean = ctx.createLinearGradient(0, 0, 0, height);
  skyOcean.addColorStop(0, "#0b5e94");
  skyOcean.addColorStop(0.32, "#0d7db8");
  skyOcean.addColorStop(0.58, "#0c5a8a");
  skyOcean.addColorStop(1, "#052645");
  ctx.fillStyle = skyOcean;
  ctx.fillRect(0, 0, width, height);

  const sunGlow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.14,
    20,
    width * 0.5,
    height * 0.14,
    Math.max(width, height) * 0.55
  );
  sunGlow.addColorStop(0, "rgba(186, 240, 255, 0.35)");
  sunGlow.addColorStop(0.5, "rgba(56, 189, 248, 0.12)");
  sunGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, width, height);

  for (const s of sparkles) {
    const alpha = 0.25 + 0.45 * Math.sin(elapsed * 2.5 + s.phase);
    ctx.fillStyle = `rgba(224, 247, 255, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWaveLayer(baseY, amplitude, wavelength, speed, fillColor, foamColor) {
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width + 20; x += 20) {
    const y = getWaveY(x, baseY, amplitude, wavelength, speed, elapsed);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();

  if (foamColor) {
    ctx.beginPath();
    for (let x = 0; x <= width + 20; x += 20) {
      const y = getWaveY(x, baseY, amplitude, wavelength, speed, elapsed);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = foamColor;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function drawMenuWake() {
  for (const p of menuWake) {
    ctx.fillStyle = `rgba(230, 249, 255, ${(p.life * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMenuBoat(x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.fillStyle = "rgba(2, 24, 46, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 22, 62, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.moveTo(-58, 4);
  ctx.lineTo(36, 4);
  ctx.quadraticCurveTo(64, 4, 72, -10);
  ctx.lineTo(54, 18);
  ctx.quadraticCurveTo(38, 24, -48, 22);
  ctx.lineTo(-58, 12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ef476f";
  ctx.beginPath();
  ctx.moveTo(-54, 9);
  ctx.lineTo(56, 9);
  ctx.lineTo(52, 15);
  ctx.lineTo(-52, 15);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#1d3557";
  ctx.beginPath();
  ctx.moveTo(-26, 4);
  ctx.lineTo(-10, -18);
  ctx.lineTo(24, -18);
  ctx.lineTo(40, 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#90e0ef";
  ctx.beginPath();
  ctx.moveTo(4, -14);
  ctx.lineTo(21, -14);
  ctx.lineTo(32, 1);
  ctx.lineTo(4, 1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(-36, 4);
  ctx.lineTo(-48, -14);
  ctx.lineTo(-34, -10);
  ctx.lineTo(-24, 4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/* ---------- PLAYING DRAWING (TOP-DOWN RIVER & PLAYER BOAT) ---------- */

function drawRiver() {
  // Base river water gradient filling the whole background (varies by level)
  const [cEdge, cMid, cCenter] = currentLevel.colors;
  const waterGrad = ctx.createLinearGradient(0, 0, width, 0);
  waterGrad.addColorStop(0, cEdge);
  waterGrad.addColorStop(0.22, cMid);
  waterGrad.addColorStop(0.5, cCenter);
  waterGrad.addColorStop(0.78, cMid);
  waterGrad.addColorStop(1, cEdge);
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, 0, width, height);

  // Deep center current band following the curve
  ctx.beginPath();
  for (let y = -20; y <= height + 20; y += 24) {
    const r = getRiverAtY(y);
    const mid = (r.left + r.right) / 2;
    const half = (r.right - r.left) * 0.24;
    if (y === -20) ctx.moveTo(mid - half, y);
    else ctx.lineTo(mid - half, y);
  }
  for (let y = height + 20; y >= -20; y -= 24) {
    const r = getRiverAtY(y);
    const mid = (r.left + r.right) / 2;
    const half = (r.right - r.left) * 0.24;
    ctx.lineTo(mid + half, y);
  }
  ctx.closePath();
  ctx.fillStyle = currentLevel.bandColor;
  ctx.fill();

  // Animated wave bands scrolling down the river
  const bandSpacing = 96;
  const offsetY = player.waterScroll % bandSpacing;
  for (let y = offsetY - bandSpacing; y < height + bandSpacing; y += bandSpacing) {
    const r = getRiverAtY(y);
    ctx.strokeStyle = "rgba(224, 247, 255, 0.14)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = r.left; x <= r.right; x += 24) {
      const wave = Math.sin((x - r.left) / 48 + elapsed * 3.2 + y * 0.025) * 7;
      if (x === r.left) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();

    // Subtle sunlit crest highlight
    ctx.strokeStyle = "rgba(186, 242, 255, 0.22)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = r.left + 20; x <= r.right - 20; x += 32) {
      const wave = Math.sin((x - r.left) / 48 + elapsed * 3.2 + y * 0.025) * 7;
      if (x === r.left + 20) ctx.moveTo(x, y + wave - 3);
      else ctx.lineTo(x, y + wave - 3);
    }
    ctx.stroke();
  }

  // Flowing water streaks
  ctx.lineCap = "round";
  for (const line of flowLines) {
    const r = getRiverAtY(line.y);
    if (line.x < r.left + 10 || line.x > r.right - 10) continue;
    ctx.strokeStyle = `rgba(224, 247, 255, ${(line.alpha * 1.15).toFixed(2)})`;
    ctx.lineWidth = player.isBoosting ? 2.8 : 2;
    ctx.beginPath();
    ctx.moveTo(line.x, line.y);
    ctx.lineTo(line.x, line.y + line.len * (player.isBoosting ? 1.5 : 1.05));
    ctx.stroke();
  }

  // Flowing water ripples / eddies
  for (const rip of ripples) {
    const r = getRiverAtY(rip.y);
    if (rip.x < r.left + 18 || rip.x > r.right - 18) continue;
    ctx.strokeStyle = `rgba(224, 247, 255, ${rip.alpha.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(rip.x, rip.y, rip.rx, rip.rx * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Left & Right curving sandy shorelines + grassy banks
  const step = 20;
  const sandWidth = 18;

  // Left sand
  ctx.fillStyle = "#d9c28a";
  ctx.beginPath();
  ctx.moveTo(0, -step);
  for (let y = -step; y <= height + step; y += step) {
    ctx.lineTo(getRiverAtY(y).left, y);
  }
  ctx.lineTo(0, height + step);
  ctx.closePath();
  ctx.fill();

  // Left grass
  ctx.fillStyle = "#2d7d46";
  ctx.beginPath();
  ctx.moveTo(0, -step);
  for (let y = -step; y <= height + step; y += step) {
    ctx.lineTo(Math.max(0, getRiverAtY(y).left - sandWidth), y);
  }
  ctx.lineTo(0, height + step);
  ctx.closePath();
  ctx.fill();

  // Right sand
  ctx.fillStyle = "#d9c28a";
  ctx.beginPath();
  ctx.moveTo(width, -step);
  for (let y = -step; y <= height + step; y += step) {
    ctx.lineTo(getRiverAtY(y).right, y);
  }
  ctx.lineTo(width, height + step);
  ctx.closePath();
  ctx.fill();

  // Right grass
  ctx.fillStyle = "#2d7d46";
  ctx.beginPath();
  ctx.moveTo(width, -step);
  for (let y = -step; y <= height + step; y += step) {
    ctx.lineTo(Math.min(width, getRiverAtY(y).right + sandWidth), y);
  }
  ctx.lineTo(width, height + step);
  ctx.closePath();
  ctx.fill();

  // White shoreline foam boundary lines
  ctx.strokeStyle = "rgba(235, 250, 255, 0.72)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let y = -step; y <= height + step; y += step) {
    const x = getRiverAtY(y).left + 2 + Math.sin(elapsed * 4 + y * 0.06) * 1.5;
    if (y === -step) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.beginPath();
  for (let y = -step; y <= height + step; y += step) {
    const x = getRiverAtY(y).right - 2 + Math.cos(elapsed * 4 + y * 0.06) * 1.5;
    if (y === -step) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Scrolling bushes & rocks along the curving banks
  for (const item of bankDetails) {
    const r = getRiverAtY(item.y);
    const x =
      item.side === "left"
        ? r.left - sandWidth - item.offset
        : r.right + sandWidth + item.offset;
    if (item.kind === "bush") {
      ctx.fillStyle = "#1f5f34";
      ctx.beginPath();
      ctx.arc(x, item.y, item.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#349454";
      ctx.beginPath();
      ctx.arc(x - item.r * 0.25, item.y - item.r * 0.25, item.r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#6b7280";
      ctx.beginPath();
      ctx.ellipse(x, item.y, item.r * 0.9, item.r * 0.65, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#9ca3af";
      ctx.beginPath();
      ctx.ellipse(x - 2, item.y - 2, item.r * 0.55, item.r * 0.38, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWaterfallsAndBlocks() {
  // Waterfall sections
  for (const wf of waterfalls) {
    const r = getRiverAtY(wf.y);
    ctx.save();
    const g = ctx.createLinearGradient(0, wf.y, 0, wf.y + wf.h);
    g.addColorStop(0, "rgba(224, 247, 255, 0.72)");
    g.addColorStop(0.2, "rgba(186, 236, 255, 0.35)");
    g.addColorStop(0.85, "rgba(224, 247, 255, 0.18)");
    g.addColorStop(1, "rgba(255, 255, 255, 0.78)");
    ctx.fillStyle = g;
    ctx.fillRect(r.left, wf.y, r.right - r.left, wf.h);

    // Falling white-water streaks
    ctx.strokeStyle = "rgba(255, 255, 255, 0.58)";
    ctx.lineWidth = 3;
    for (let x = r.left + 16; x < r.right - 12; x += 28) {
      const shift = (elapsed * 180 + x * 3) % wf.h;
      ctx.beginPath();
      ctx.moveTo(x, wf.y + shift * 0.4);
      ctx.lineTo(x, wf.y + Math.min(wf.h, shift * 0.4 + 38));
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(5, 29, 51, 0.65)";
    ctx.beginPath();
    ctx.roundRect((r.left + r.right) / 2 - 52, wf.y + 8, 104, 18, 9);
    ctx.fill();
    ctx.fillStyle = "#e0f7ff";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("WATERFALL ▼", (r.left + r.right) / 2, wf.y + 17);
    ctx.restore();
  }

  // Temporary blocked route barriers
  for (const br of blockedRoutes) {
    const r = getRiverAtY(br.y);
    const mid = (r.left + r.right) / 2;
    const x1 = br.side === "left" ? r.left : mid;
    const x2 = br.side === "left" ? mid : r.right;
    const w = Math.max(0, x2 - x1);

    ctx.save();
    ctx.fillStyle = "rgba(239, 71, 111, 0.82)";
    ctx.fillRect(x1, br.y - 10, w, 20);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(x1, br.y - 10, w, 20);
    ctx.setLineDash([]);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`BLOCKED (${br.timeLeft.toFixed(1)}s)`, x1 + w / 2, br.y);
    ctx.restore();
  }
}

function drawWhirlpools() {
  for (const wp of whirlpools) {
    ctx.save();
    ctx.translate(wp.x, wp.y);

    // Outer swirling dark water gradient
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, wp.radius);
    g.addColorStop(0, "rgba(2, 12, 27, 0.92)");
    g.addColorStop(0.45, "rgba(12, 74, 110, 0.55)");
    g.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, wp.radius, 0, Math.PI * 2);
    ctx.fill();

    // Rotating spiral arms
    ctx.rotate(wp.angle);
    ctx.strokeStyle = "rgba(186, 236, 255, 0.65)";
    ctx.lineCap = "round";
    for (let arm = 0; arm < 3; arm++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let t = 0.25; t < 1; t += 0.08) {
        const a = t * Math.PI * 1.9 * wp.dir;
        const rad = t * wp.radius * 0.92;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (t === 0.25) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawCurrents() {
  for (const c of currents) {
    ctx.save();

    // Rounded glowing current lane
    ctx.beginPath();
    ctx.roundRect(c.x, c.y, c.w, c.h, 24);
    if (c.type === "boost") {
      ctx.fillStyle = "rgba(56, 242, 194, 0.22)";
      ctx.strokeStyle = "rgba(110, 255, 215, 0.72)";
    } else if (c.type === "reverse") {
      ctx.fillStyle = "rgba(249, 115, 22, 0.22)";
      ctx.strokeStyle = "rgba(253, 186, 116, 0.78)";
    } else {
      ctx.fillStyle = "rgba(125, 211, 252, 0.22)";
      ctx.strokeStyle = "rgba(186, 236, 255, 0.72)";
    }
    if (c.shiftFlash > 0) {
      ctx.strokeStyle = `rgba(254, 240, 138, ${Math.min(1, 0.6 + c.shiftFlash * 0.4).toFixed(2)})`;
    }
    ctx.fill();
    ctx.lineWidth = c.shiftFlash > 0 ? 4 : 2;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -elapsed * (c.canShift ? 62 : 42);
    ctx.stroke();
    ctx.setLineDash([]);

    // Clip animated chevron arrows inside the zone
    ctx.clip();
    const cx = c.x + c.w / 2;

    if (c.type === "boost" || c.type === "reverse") {
      const isUp = c.type === "boost";
      const spacing = 42;
      const shift = (elapsed * 105) % spacing;
      ctx.strokeStyle = isUp ? "rgba(209, 255, 240, 0.88)" : "rgba(254, 215, 170, 0.9)";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (isUp) {
        for (let y = c.y + c.h - shift; y > c.y - spacing; y -= spacing) {
          ctx.beginPath();
          ctx.moveTo(cx - 22, y + 12);
          ctx.lineTo(cx, y - 8);
          ctx.lineTo(cx + 22, y + 12);
          ctx.stroke();
        }
      } else {
        for (let y = c.y + shift; y < c.y + c.h + spacing; y += spacing) {
          ctx.beginPath();
          ctx.moveTo(cx - 22, y - 12);
          ctx.lineTo(cx, y + 8);
          ctx.lineTo(cx + 22, y - 12);
          ctx.stroke();
        }
      }
    } else {
      // Sideways animated chevrons pointing left or right
      const dir = c.type === "right" ? 1 : -1;
      const spacing = 36;
      const shift = (elapsed * 95) % spacing;
      ctx.strokeStyle = "rgba(224, 247, 255, 0.88)";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let row = c.y + 34; row < c.y + c.h - 14; row += 44) {
        for (let x = c.x - spacing; x < c.x + c.w + spacing; x += spacing) {
          const ax = x + dir * shift;
          ctx.beginPath();
          ctx.moveTo(ax - dir * 10, row - 11);
          ctx.lineTo(ax + dir * 6, row);
          ctx.lineTo(ax - dir * 10, row + 11);
          ctx.stroke();
        }
      }
    }

    // Small label badge for clarity
    ctx.fillStyle = "rgba(5, 29, 51, 0.72)";
    ctx.beginPath();
    ctx.roundRect(cx - 38, c.y + 10, 76, 18, 9);
    ctx.fill();
    ctx.fillStyle =
      c.type === "boost" ? "#6ee7b7" : c.type === "reverse" ? "#fdba74" : "#bae6fd";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const label =
      c.type === "boost"
        ? "FAST ▲"
        : c.type === "reverse"
        ? "AGAINST ▼"
        : c.type === "left"
        ? "◄ DRIFT"
        : "DRIFT ►";
    ctx.fillText(label, cx, c.y + 19);

    ctx.restore();
  }
}

function drawObstacles() {
  for (const o of obstacles) {
    ctx.save();
    ctx.translate(o.x, o.y);
    const bob = o.type === "rock" ? 0 : Math.sin(elapsed * 4 + o.phase) * 2;
    ctx.translate(0, bob);
    ctx.rotate(o.angle);

    if (o.type === "log" || o.type === "largeLog") {
      // Water ripple around log
      ctx.strokeStyle = "rgba(224, 247, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-o.w / 2 - 4, -o.h / 2 - 3, o.w + 8, o.h + 6, 12);
      ctx.stroke();

      // Shadow
      ctx.fillStyle = "rgba(3, 24, 46, 0.35)";
      ctx.beginPath();
      ctx.roundRect(-o.w / 2, -o.h / 2 + 5, o.w, o.h, 10);
      ctx.fill();

      // Wooden bark body
      ctx.fillStyle = "#6f4518";
      ctx.beginPath();
      ctx.roundRect(-o.w / 2, -o.h / 2, o.w, o.h, 10);
      ctx.fill();
      ctx.strokeStyle = "#4a2c0f";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bark grain lines
      ctx.strokeStyle = "#8b5a2b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-o.w * 0.32, -4);
      ctx.lineTo(o.w * 0.28, -4);
      ctx.moveTo(-o.w * 0.25, 4);
      ctx.lineTo(o.w * 0.3, 4);
      ctx.stroke();

      // Cut end rings
      ctx.fillStyle = "#d4a373";
      ctx.beginPath();
      ctx.ellipse(-o.w / 2 + 6, 0, 5, o.h * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8b5a2b";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (o.type === "rock" || o.type === "movingRock") {
      // Water foam ring (brighter cyan tint for moving rocks)
      ctx.strokeStyle =
        o.type === "movingRock"
          ? "rgba(186, 236, 255, 0.72)"
          : "rgba(224, 247, 255, 0.5)";
      ctx.lineWidth = o.type === "movingRock" ? 3 : 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, o.radius + 4 + Math.sin(elapsed * 4 + o.phase) * 1.2, 0, Math.PI * 2);
      ctx.stroke();

      // Shadow
      ctx.fillStyle = "rgba(3, 24, 46, 0.35)";
      ctx.beginPath();
      ctx.ellipse(2, 4, o.radius, o.radius * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // Jagged rock polygon
      ctx.fillStyle = o.type === "movingRock" ? "#475569" : "#64748b";
      ctx.beginPath();
      ctx.moveTo(-o.radius * 0.9, -o.radius * 0.2);
      ctx.lineTo(-o.radius * 0.45, -o.radius * 0.9);
      ctx.lineTo(o.radius * 0.45, -o.radius * 0.85);
      ctx.lineTo(o.radius * 0.95, -o.radius * 0.1);
      ctx.lineTo(o.radius * 0.7, o.radius * 0.8);
      ctx.lineTo(-o.radius * 0.3, o.radius * 0.9);
      ctx.lineTo(-o.radius * 0.85, o.radius * 0.5);
      ctx.closePath();
      ctx.fill();

      // Rock highlight facet
      ctx.fillStyle = o.type === "movingRock" ? "#94a3b8" : "#cbd5e1";
      ctx.beginPath();
      ctx.moveTo(-o.radius * 0.5, -o.radius * 0.2);
      ctx.lineTo(-o.radius * 0.2, -o.radius * 0.7);
      ctx.lineTo(o.radius * 0.4, -o.radius * 0.55);
      ctx.lineTo(o.radius * 0.2, 0);
      ctx.closePath();
      ctx.fill();
    } else if (o.type === "tire") {
      // Water ripple around floating tire
      ctx.strokeStyle = "rgba(224, 247, 255, 0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, o.radius + 4, 0, Math.PI * 2);
      ctx.stroke();

      // Dark rubber ring
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(0, 0, o.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner hollow water hole
      ctx.fillStyle = "#0b5e8f";
      ctx.beginPath();
      ctx.arc(0, 0, o.radius * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(224, 247, 255, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (o.type === "barrier") {
      // Rotating wooden barrier beam
      ctx.fillStyle = "rgba(3, 24, 46, 0.35)";
      ctx.beginPath();
      ctx.roundRect(-o.w / 2, -o.h / 2 + 5, o.w, o.h, 6);
      ctx.fill();

      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.roundRect(-o.w / 2, -o.h / 2, o.w, o.h, 6);
      ctx.fill();
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Yellow warning stripes on both ends
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(-o.w / 2 + 6, -o.h / 2 + 2, 12, o.h - 4);
      ctx.fillRect(o.w / 2 - 18, -o.h / 2 + 2, 12, o.h - 4);

      // Center pivot buoy
      ctx.fillStyle = "#ef476f";
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      // Drifting barrel
      ctx.strokeStyle = "rgba(224, 247, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, o.w * 0.62, o.h * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Barrel body
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.roundRect(-o.w / 2, -o.h / 2, o.w, o.h, 8);
      ctx.fill();
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Metal hoops
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(-o.w / 2 + 1, -o.h * 0.26, o.w - 2, 4);
      ctx.fillRect(-o.w / 2 + 1, o.h * 0.16, o.w - 2, 4);

      // Warning stripe / top band
      ctx.fillStyle = "#ef476f";
      ctx.fillRect(-o.w / 2 + 2, -4, o.w - 4, 8);
    }

    ctx.restore();
  }
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds * 10) % 10);
  return `${mins}:${secs.toString().padStart(2, "0")}.${tenths}`;
}

function spawnFinishCelebration(x, y) {
  const colors = ["#ffd166", "#34d399", "#38bdf8", "#ef476f", "#ffffff"];
  for (let i = 0; i < 36; i++) {
    const a = (Math.PI * 2 * i) / 36 + Math.random() * 0.25;
    const spd = 90 + Math.random() * 210;
    hitParticles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 40,
      r: 4 + Math.random() * 5,
      life: 1.4,
      color: colors[i % colors.length],
    });
  }
  pickupRings.push({ x, y, r: 20, maxR: 150, color: "#ffd166", life: 1.2 });
}

function finishLevel() {
  gameState = "complete";
  spawnFinishCelebration(player.x, player.y);

  const hullBonus = hullHealth * 150;
  const timeBonus = Math.max(0, Math.round(timeRemaining * 12));
  const totalScore = Math.round(score + currentLevel.targetDistance + hullBonus + timeBonus);

  // Performance grade & star rating
  const gateRatio = gatesPassed / Math.max(1, currentLevel.targetGates);
  const perfScore =
    (hullHealth / maxHullHealth) * 0.4 +
    Math.min(1, gateRatio) * 0.4 +
    Math.min(1, timeRemaining / Math.max(1, currentLevel.timeLimit)) * 0.2;

  let rank = "C";
  let stars = "★☆☆";
  if (perfScore >= 0.85) {
    rank = "S";
    stars = "★★★";
  } else if (perfScore >= 0.65) {
    rank = "A";
    stars = "★★★";
  } else if (perfScore >= 0.45) {
    rank = "B";
    stars = "★★☆";
  }

  completeSubtitle.textContent = `${currentLevel.name} cleared!`;
  finalTimeEl.textContent = formatTime(levelTime);
  finalGatesEl.textContent = `${gatesPassed} / ${currentLevel.targetGates}`;
  finalScoreEl.textContent = totalScore.toLocaleString();
  if (finalBonusesEl) finalBonusesEl.textContent = String(bonusesCollected);
  if (finalRankEl) finalRankEl.textContent = rank;
  if (finalStarsEl) finalStarsEl.textContent = stars;

  // Save and display best score per level using localStorage
  const bestKey = `boatsprint_best_${settings.difficulty}`;
  const prevBest = parseInt(localStorage.getItem(bestKey) || "0", 10);
  const newBest = Math.max(prevBest, totalScore);
  localStorage.setItem(bestKey, String(newBest));
  if (finalBestScoreEl) {
    finalBestScoreEl.textContent =
      totalScore > prevBest && prevBest > 0
        ? `${newBest.toLocaleString()} ★`
        : newBest.toLocaleString();
  }

  const order = ["easy", "normal", "hard"];
  const idx = order.indexOf(settings.difficulty);
  if (idx === 0 && !unlockedLevels.normal) {
    unlockedLevels.normal = true;
    localStorage.setItem("boatsprint_unlocked_normal", "true");
    completeSubtitle.textContent = "Easy cleared! Medium (Wide River) unlocked!";
    updateLevelLocksUI();
  } else if (idx === 1 && !unlockedLevels.hard) {
    unlockedLevels.hard = true;
    localStorage.setItem("boatsprint_unlocked_hard", "true");
    completeSubtitle.textContent = "Medium cleared! Hard (Stormy River) unlocked!";
    updateLevelLocksUI();
  } else if (idx === 2) {
    spawnFinishCelebration(player.x - 90, player.y - 40);
    spawnFinishCelebration(player.x + 90, player.y - 40);
    completeSubtitle.textContent = "CHAMPION! You conquered the Final Stormy Race!";

    const easyBest = parseInt(localStorage.getItem("boatsprint_best_easy") || "0", 10);
    const medBest = parseInt(localStorage.getItem("boatsprint_best_normal") || "0", 10);
    const hardBest = parseInt(localStorage.getItem("boatsprint_best_hard") || "0", 10);
    const combined = easyBest + medBest + hardBest;

    if (victoryModal) {
      if (summaryEasyEl) summaryEasyEl.textContent = easyBest.toLocaleString();
      if (summaryMediumEl) summaryMediumEl.textContent = medBest.toLocaleString();
      if (summaryHardEl) summaryHardEl.textContent = hardBest.toLocaleString();
      if (summaryTotalEl) summaryTotalEl.textContent = combined.toLocaleString();
      if (summaryRankEl) summaryRankEl.textContent = combined >= 4500 ? "S" : combined >= 3000 ? "A" : "B";
      victoryModal.classList.remove("hidden");
      return;
    }
  }
  nextLevelBtn.textContent = idx < order.length - 1 ? "Next Level" : "Play Again";

  completeModal.classList.remove("hidden");
}

function drawFinishLine() {
  if (finishLineY === null) return;
  const r = getRiverAtY(finishLineY);
  const widthSpan = r.right - r.left;
  const cols = Math.max(10, Math.floor(widthSpan / 24));
  const cellW = widthSpan / cols;
  const rows = 2;
  const cellH = 14;

  ctx.save();
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? "#ffffff" : "#0f172a";
      ctx.fillRect(r.left + col * cellW, finishLineY - cellH + row * cellH, cellW, cellH);
    }
  }

  // Gold finish banner label
  ctx.fillStyle = "#ffd166";
  ctx.font = "900 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("FINISH", (r.left + r.right) / 2, finishLineY - cellH - 6);
  ctx.restore();
}

function drawGates() {
  for (const g of gates) {
    const r = getRiverAtY(g.y);
    const gapLeft = Math.max(r.left, g.gapX - g.gapW / 2);
    const gapRight = Math.min(r.right, g.gapX + g.gapW / 2);

    ctx.save();
    if (g.angle) {
      ctx.translate(g.gapX, g.y);
      ctx.rotate(g.angle);
      ctx.translate(-g.gapX, -g.y);
    }

    // Dashed opening guide line (or solid red barrier when timed gate is CLOSED)
    if (!g.isOpen) {
      ctx.fillStyle = "rgba(239, 71, 111, 0.85)";
      ctx.fillRect(gapLeft, g.y - 6, gapRight - gapLeft, 12);
      ctx.strokeStyle = "#ffe4e6";
      ctx.lineWidth = 2;
      ctx.strokeRect(gapLeft, g.y - 6, gapRight - gapLeft, 12);
    } else {
      ctx.strokeStyle =
        g.state === "passed"
          ? "rgba(110, 231, 183, 0.75)"
          : g.state === "hit"
          ? "rgba(255, 143, 163, 0.75)"
          : "rgba(255, 224, 138, 0.75)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(gapLeft, g.y);
      ctx.lineTo(gapRight, g.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Left & right barrier arms (striped red/white)
    const armH = 12;
    ctx.fillStyle = g.kind === "timed" ? "#f97316" : "#ef476f";
    if (gapLeft > r.left) {
      ctx.fillRect(r.left, g.y - armH / 2, gapLeft - r.left, armH);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.strokeRect(r.left, g.y - armH / 2, gapLeft - r.left, armH);
    }
    if (r.right > gapRight) {
      ctx.fillRect(gapRight, g.y - armH / 2, r.right - gapRight, armH);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.strokeRect(gapRight, g.y - armH / 2, r.right - gapRight, armH);
    }

    // Glowing gate buoys on either side of the opening
    const buoyColor =
      g.state === "passed"
        ? "#34d399"
        : g.state === "hit" || !g.isOpen
        ? "#ef476f"
        : "#ffd166";
    for (const bx of [gapLeft, gapRight]) {
      ctx.fillStyle = !g.isOpen ? "rgba(239, 71, 111, 0.28)" : "rgba(255, 224, 138, 0.25)";
      ctx.beginPath();
      ctx.arc(bx, g.y, 18 + Math.sin(elapsed * 6) * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = buoyColor;
      ctx.beginPath();
      ctx.arc(bx, g.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#072642";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(bx - 3, g.y - 3, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Small tag above special gate openings
    if (g.kind !== "horizontal") {
      const tagText =
        g.kind === "timed"
          ? g.isOpen
            ? "OPEN"
            : "CLOSED"
          : g.kind === "fastHorizontal"
          ? "FAST ◄►"
          : g.kind === "vertical"
          ? "VERTICAL"
          : g.kind === "rotating"
          ? "ROTATING"
          : "GAP SHIFT";
      ctx.fillStyle = "rgba(5, 29, 51, 0.78)";
      ctx.beginPath();
      ctx.roundRect(g.gapX - 38, g.y - 30, 76, 16, 8);
      ctx.fill();
      ctx.fillStyle = g.kind === "timed" && !g.isOpen ? "#ff8fa3" : "#ffe08a";
      ctx.font = "bold 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tagText, g.gapX, g.y - 22);
    }

    ctx.restore();
  }
}

function drawPowerups() {
  for (const p of powerups) {
    ctx.save();
    ctx.translate(p.x, p.y + Math.sin(elapsed * 5 + p.phase) * 4);
    const pulse = 1 + Math.sin(elapsed * 7 + p.phase) * 0.08;
    ctx.scale(pulse, pulse);

    const glow =
      p.type === "speed"
        ? "rgba(52, 211, 153, 0.32)"
        : p.type === "shield"
        ? "rgba(56, 189, 248, 0.32)"
        : p.type === "slow"
        ? "rgba(167, 139, 250, 0.32)"
        : "rgba(255, 209, 102, 0.35)";
    const fill =
      p.type === "speed"
        ? "#10b981"
        : p.type === "shield"
        ? "#0ea5e9"
        : p.type === "slow"
        ? "#8b5cf6"
        : "#f59e0b";

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const icon =
      p.type === "speed" ? "⚡" : p.type === "shield" ? "🛡" : p.type === "slow" ? "⏳" : "★";
    ctx.fillText(icon, 0, 1);

    ctx.restore();
  }

  for (const ring of pickupRings) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ring.life);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawStormEffects() {
  if (settings.difficulty !== "hard") return;
  ctx.save();

  // Dark stormy vignette
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.25,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, "rgba(2, 12, 27, 0)");
  vig.addColorStop(1, "rgba(2, 12, 27, 0.52)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // Diagonal falling rain
  ctx.strokeStyle = "rgba(203, 213, 225, 0.42)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const drop of rainDrops) {
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - 4, drop.y + drop.len);
  }
  ctx.stroke();

  // Brief lightning flash
  if (lightningFlash > 0) {
    ctx.fillStyle = `rgba(226, 232, 240, ${(lightningFlash * 0.45).toFixed(2)})`;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}

function drawFloatingTexts() {
  ctx.save();
  ctx.font = "900 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const t of floatingTexts) {
    ctx.globalAlpha = Math.max(0, t.life);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawHitParticles() {
  for (const p of hitParticles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlayerWake() {
  for (const p of playerWake) {
    const color = p.boost
      ? `rgba(125, 249, 255, ${(p.life * 0.6).toFixed(2)})`
      : `rgba(235, 250, 255, ${(p.life * 0.55).toFixed(2)})`;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoatShape(c, design, palette) {
  if (design === "catamaran") {
    c.fillStyle = "rgba(3, 24, 46, 0.36)";
    c.beginPath();
    c.roundRect(-24, -42, 14, 88, 7);
    c.roundRect(10, -42, 14, 88, 7);
    c.fill();

    c.fillStyle = "#f8fafc";
    c.beginPath();
    c.roundRect(-24, -44, 14, 86, 7);
    c.roundRect(10, -44, 14, 86, 7);
    c.fill();
    c.strokeStyle = "#cbd5e1";
    c.lineWidth = 1.5;
    c.stroke();

    c.fillStyle = palette.primary;
    c.fillRect(-20, -34, 6, 68);
    c.fillRect(14, -34, 6, 68);

    c.fillStyle = "#1e293b";
    c.beginPath();
    c.roundRect(-14, -18, 28, 44, 6);
    c.fill();
    c.fillStyle = palette.trim;
    c.fillRect(-10, -14, 20, 6);

    c.fillStyle = "#7dd3fc";
    c.beginPath();
    c.roundRect(-10, -6, 20, 10, 4);
    c.fill();
    c.fillStyle = palette.primary;
    c.beginPath();
    c.arc(0, 12, 5.5, 0, Math.PI * 2);
    c.fill();
  } else if (design === "hydrofoil") {
    c.fillStyle = "rgba(3, 24, 46, 0.36)";
    c.beginPath();
    c.moveTo(0, -48);
    c.lineTo(30, 16);
    c.lineTo(14, 46);
    c.lineTo(-14, 46);
    c.lineTo(-30, 16);
    c.closePath();
    c.fill();

    c.fillStyle = palette.primary;
    c.beginPath();
    c.moveTo(-12, -4);
    c.lineTo(-32, 18);
    c.lineTo(-26, 26);
    c.lineTo(-10, 14);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(12, -4);
    c.lineTo(32, 18);
    c.lineTo(26, 26);
    c.lineTo(10, 14);
    c.closePath();
    c.fill();

    c.fillStyle = "#f8fafc";
    c.beginPath();
    c.moveTo(0, -48);
    c.lineTo(14, -6);
    c.lineTo(12, 42);
    c.lineTo(-12, 42);
    c.lineTo(-14, -6);
    c.closePath();
    c.fill();
    c.strokeStyle = palette.trim;
    c.lineWidth = 2;
    c.stroke();

    c.fillStyle = "#0f172a";
    c.beginPath();
    c.moveTo(0, -24);
    c.lineTo(9, 10);
    c.lineTo(-9, 10);
    c.closePath();
    c.fill();
    c.fillStyle = "#38bdf8";
    c.beginPath();
    c.moveTo(0, -18);
    c.lineTo(6, 2);
    c.lineTo(-6, 2);
    c.closePath();
    c.fill();
  } else {
    c.fillStyle = "rgba(3, 24, 46, 0.38)";
    c.beginPath();
    c.moveTo(0, -48);
    c.quadraticCurveTo(28, -14, 24, 40);
    c.lineTo(14, 50);
    c.lineTo(-14, 50);
    c.lineTo(-24, 40);
    c.quadraticCurveTo(-28, -14, 0, -48);
    c.fill();

    c.fillStyle = "#f8fafc";
    c.beginPath();
    c.moveTo(0, -46);
    c.quadraticCurveTo(24, -18, 21, 36);
    c.lineTo(15, 44);
    c.lineTo(-15, 44);
    c.lineTo(-21, 36);
    c.quadraticCurveTo(-24, -18, 0, -46);
    c.closePath();
    c.fill();
    c.strokeStyle = "#cbd5e1";
    c.lineWidth = 2;
    c.stroke();

    c.fillStyle = palette.primary;
    c.beginPath();
    c.moveTo(-4, -36);
    c.quadraticCurveTo(-15, -14, -14, 34);
    c.lineTo(-9, 34);
    c.quadraticCurveTo(-10, -12, -2, -32);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(4, -36);
    c.quadraticCurveTo(15, -14, 14, 34);
    c.lineTo(9, 34);
    c.quadraticCurveTo(10, -12, 2, -32);
    c.closePath();
    c.fill();

    c.fillStyle = palette.trim;
    c.beginPath();
    c.moveTo(0, -44);
    c.lineTo(6, -24);
    c.lineTo(-6, -24);
    c.closePath();
    c.fill();

    c.fillStyle = "#1d3557";
    c.beginPath();
    c.moveTo(0, -18);
    c.quadraticCurveTo(14, -6, 13, 24);
    c.lineTo(-13, 24);
    c.quadraticCurveTo(-14, -6, 0, -18);
    c.closePath();
    c.fill();

    c.fillStyle = "#7dd3fc";
    c.beginPath();
    c.moveTo(0, -16);
    c.quadraticCurveTo(12, -8, 12, 2);
    c.lineTo(6, 0);
    c.quadraticCurveTo(0, -8, -6, 0);
    c.lineTo(-12, 2);
    c.quadraticCurveTo(-12, -8, 0, -16);
    c.closePath();
    c.fill();

    c.fillStyle = "#e2e8f0";
    c.beginPath();
    c.roundRect(-8, 6, 16, 14, 4);
    c.fill();
    c.fillStyle = palette.primary;
    c.beginPath();
    c.arc(0, 12, 5.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#bae6fd";
    c.beginPath();
    c.arc(0, 9.5, 3.5, Math.PI, 0);
    c.fill();

    c.fillStyle = "#334155";
    c.fillRect(-13, 38, 8, 10);
    c.fillRect(5, 38, 8, 10);
    c.fillStyle = "#94a3b8";
    c.fillRect(-12, 40, 6, 3);
    c.fillRect(6, 40, 6, 3);
  }
}

function drawBoatPreview() {
  if (!boatPreviewCtx || boatModal.classList.contains("hidden")) return;
  const w = boatPreviewCanvas.width;
  const h = boatPreviewCanvas.height;
  boatPreviewCtx.clearRect(0, 0, w, h);

  boatPreviewCtx.strokeStyle = "rgba(224, 247, 255, 0.3)";
  boatPreviewCtx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const r = 28 + ((elapsed * 26 + i * 24) % 72);
    boatPreviewCtx.globalAlpha = Math.max(0, 1 - r / 100);
    boatPreviewCtx.beginPath();
    boatPreviewCtx.ellipse(w / 2, h / 2, r * 1.1, r * 0.72, 0, 0, Math.PI * 2);
    boatPreviewCtx.stroke();
  }
  boatPreviewCtx.globalAlpha = 1;

  boatPreviewCtx.save();
  boatPreviewCtx.translate(w / 2, h / 2 + Math.sin(elapsed * 4) * 4);
  boatPreviewCtx.rotate(Math.sin(elapsed * 1.8) * 0.14);
  boatPreviewCtx.scale(1.18, 1.18);
  drawBoatShape(boatPreviewCtx, selectedBoatDesign, BOAT_COLORS[selectedBoatColor]);
  boatPreviewCtx.restore();

  if (boatPreviewLabel) {
    boatPreviewLabel.textContent = `${BOAT_NAMES[selectedBoatDesign]} • ${BOAT_COLORS[selectedBoatColor].name}`;
  }
}

function drawPlayerBoat() {
  ctx.save();
  if (hitCooldown > 0 && Math.floor(elapsed * 16) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }
  ctx.translate(player.x, player.y);
  ctx.rotate(player.tilt);

  const bob = Math.sin(elapsed * 8) * 1.5;
  ctx.translate(0, bob);

  if (player.isBoosting || speedBoostTimer > 0) {
    const jetLen = 24 + Math.random() * 14;
    const jetGrad = ctx.createLinearGradient(0, 42, 0, 42 + jetLen);
    jetGrad.addColorStop(0, "rgba(186, 255, 255, 0.95)");
    jetGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.7)");
    jetGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = jetGrad;
    ctx.beginPath();
    ctx.moveTo(-12, 42);
    ctx.lineTo(0, 42 + jetLen);
    ctx.lineTo(12, 42);
    ctx.closePath();
    ctx.fill();
  }

  drawBoatShape(ctx, selectedBoatDesign, BOAT_COLORS[selectedBoatColor]);

  if (hasShield) {
    ctx.strokeStyle = "rgba(125, 211, 252, 0.9)";
    ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 56 + Math.sin(elapsed * 8) * 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawPlayingHUD() {
  // Level objective pill + progress indicator bar (top center)
  const dist = Math.min(currentLevel.targetDistance, Math.floor(distanceTraveled));
  const lvlPct = Math.min(1, distanceTraveled / Math.max(1, currentLevel.targetDistance));
  const pillW = 240;
  const pillX = (width - pillW) / 2;
  ctx.save();
  ctx.fillStyle = "rgba(5, 29, 51, 0.66)";
  ctx.beginPath();
  ctx.roundRect(pillX, 12, pillW, 52, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(186, 230, 253, 0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(currentLevel.name.toUpperCase(), width / 2, 27);

  ctx.fillStyle = "#e0f2fe";
  ctx.font = "600 11px system-ui, sans-serif";
  const timerColor = timeRemaining <= 10 ? "#ff8fa3" : "#6ee7b7";
  ctx.fillText(
    `${dist}m / ${currentLevel.targetDistance}m  •  Gates: ${gatesPassed}/${currentLevel.targetGates}`,
    width / 2,
    42
  );

  // Progress bar inside objective pill
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.beginPath();
  ctx.roundRect(pillX + 14, 51, pillW - 28, 6, 3);
  ctx.fill();
  const progGrad = ctx.createLinearGradient(pillX + 14, 0, pillX + pillW - 14, 0);
  progGrad.addColorStop(0, "#38bdf8");
  progGrad.addColorStop(1, "#ffd166");
  ctx.fillStyle = progGrad;
  ctx.beginPath();
  ctx.roundRect(pillX + 14, 51, Math.max(0, (pillW - 28) * lvlPct), 6, 3);
  ctx.fill();

  // Countdown timer pill right below the objective pill
  ctx.fillStyle = "rgba(5, 29, 51, 0.72)";
  ctx.beginPath();
  ctx.roundRect(width / 2 - 58, 68, 116, 22, 999);
  ctx.fill();
  ctx.fillStyle = timerColor;
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.fillText(`TIME: ${timeRemaining.toFixed(1)}s`, width / 2, 82);

  // Active current indicator badge when riding a current
  if (activeCurrentLabel) {
    ctx.fillStyle = "rgba(6, 78, 59, 0.85)";
    ctx.beginPath();
    ctx.roundRect(width / 2 - 105, 94, 210, 24, 999);
    ctx.fill();
    ctx.strokeStyle = "rgba(110, 231, 183, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#ecfdf5";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillText(activeCurrentLabel, width / 2, 109);
  }
  ctx.restore();

  // Compact speed & boost gauge in top-right corner
  const barW = 150;
  const barH = 12;
  const x = width - barW - 24;
  const y = 26;

  ctx.save();
  ctx.fillStyle = "rgba(5, 29, 51, 0.6)";
  ctx.beginPath();
  ctx.roundRect(x - 14, y - 14, barW + 28, 62, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(186, 230, 253, 0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const knots = Math.round(player.speed / 10);
  ctx.fillStyle = "#e0f2fe";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`SPEED: ${knots} KT`, x, y + 2);

  // Boost energy bar
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.beginPath();
  ctx.roundRect(x, y + 14, barW, barH, 6);
  ctx.fill();

  const pct = player.boostEnergy / 100;
  const boostGrad = ctx.createLinearGradient(x, 0, x + barW, 0);
  boostGrad.addColorStop(0, "#38bdf8");
  boostGrad.addColorStop(1, "#ffd166");
  ctx.fillStyle = boostGrad;
  ctx.beginPath();
  ctx.roundRect(x, y + 14, Math.max(0, barW * pct), barH, 6);
  ctx.fill();

  ctx.fillStyle = "rgba(224, 242, 254, 0.85)";
  ctx.font = "600 10px system-ui, sans-serif";
  ctx.fillText(`BOOST: ${boostCharges} (SHIFT) • SLOW (E)`, x, y + 39);

  // Hull health indicator below menu button
  ctx.fillStyle = "rgba(5, 29, 51, 0.6)";
  ctx.beginPath();
  ctx.roundRect(20, 62, 162, 66, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(186, 230, 253, 0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "#e0f2fe";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillText("HULL:", 32, 82);
  for (let i = 0; i < maxHullHealth; i++) {
    ctx.fillStyle = i < hullHealth ? "#ef476f" : "rgba(255,255,255,0.2)";
    ctx.beginPath();
    ctx.arc(84 + i * 20, 78, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Live score & collected bonuses
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillText(`SCORE: ${score.toLocaleString()}`, 32, 102);
  ctx.fillStyle = "#bae6fd";
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.fillText(`BONUSES: ${bonusesCollected} ★`, 32, 118);
  ctx.restore();

  if (gameState === "paused") {
    ctx.fillStyle = "rgba(3, 22, 40, 0.52)";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#ffd166";
    ctx.font = "900 44px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PAUSED", width / 2, height / 2 - 12);
    ctx.fillStyle = "#e0f2fe";
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText("Press P or Esc to resume", width / 2, height / 2 + 28);
  } else if (gameState === "gameover") {
    ctx.fillStyle = "rgba(3, 22, 40, 0.65)";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#ff8fa3";
    ctx.font = "900 46px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(gameOverReason, width / 2, height / 2 - 22);
    ctx.fillStyle = "#e0f2fe";
    ctx.font = "600 17px system-ui, sans-serif";
    ctx.fillText(
      `Distance: ${Math.floor(distanceTraveled)}m  •  Press Enter to Retry`,
      width / 2,
      height / 2 + 24
    );
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  if (gameState === "menu") {
    drawWaterBackground();
    drawWaveLayer(height * 0.48, 10, 170, 1.4, "rgba(11, 102, 154, 0.55)", "rgba(224, 247, 255, 0.25)");
    drawWaveLayer(height * 0.56, 12, 135, 2.2, "rgba(9, 86, 135, 0.72)", "rgba(224, 247, 255, 0.4)");
    drawMenuWake();
    drawMenuBoat(menuBoat.x, menuBoat.y, menuBoat.angle);
    drawWaveLayer(height * 0.65, 14, 150, 2.8, "rgba(7, 62, 102, 0.86)", "rgba(224, 247, 255, 0.35)");
    drawWaveLayer(height * 0.77, 16, 190, 3.2, "rgba(5, 42, 74, 0.92)", "rgba(186, 230, 253, 0.22)");
    drawBoatPreview();
  } else {
    ctx.save();
    if (screenShake > 0) {
      const sx = (Math.random() - 0.5) * screenShake;
      const sy = (Math.random() - 0.5) * screenShake;
      ctx.translate(sx, sy);
    }
    drawRiver();
    drawWaterfallsAndBlocks();
    drawCurrents();
    drawWhirlpools();
    drawFinishLine();
    drawGates();
    drawObstacles();
    drawPowerups();
    drawPlayerWake();
    drawPlayerBoat();
    drawHitParticles();
    drawStormEffects();
    drawFloatingTexts();
    ctx.restore();
    drawPlayingHUD();
  }
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  update(dt);
  updateAudio();
  draw();

  requestAnimationFrame(gameLoop);
}

function handleKeyDown(e) {
  const code = e.code;
  if (code === "ArrowLeft" || code === "KeyA") keys.left = true;
  if (code === "ArrowRight" || code === "KeyD") keys.right = true;
  if (code === "ArrowUp" || code === "KeyW") keys.up = true;
  if (code === "ArrowDown" || code === "KeyS") keys.down = true;
  if (code === "Space") {
    keys.boost = true;
    if (gameState === "playing") e.preventDefault();
  }
  if ((code === "ShiftLeft" || code === "ShiftRight") && gameState === "playing") {
    if (boostCharges > 0 && speedBoostTimer <= 0) {
      boostCharges -= 1;
      speedBoostTimer = 3.5;
      floatingTexts.push({ x: player.x, y: player.y - 46, text: "BOOST!", color: "#6ee7b7", life: 0.9 });
    }
  }
  if (code === "KeyE" && gameState === "playing") {
    if (slowmoTimer <= 0) {
      slowmoTimer = 3.0;
      floatingTexts.push({ x: player.x, y: player.y - 46, text: "SLOWDOWN!", color: "#c4b5fd", life: 0.9 });
    }
  }
  if (code === "KeyP" || code === "Escape") {
    if (gameState === "playing") {
      gameState = "paused";
      if (pauseModal) pauseModal.classList.remove("hidden");
    } else if (gameState === "paused") {
      gameState = "playing";
      if (pauseModal) pauseModal.classList.add("hidden");
    }
  }
  if (code === "Enter" && gameState === "gameover") {
    gameState = "playing";
    resetPlayer();
  }
}

function handleKeyUp(e) {
  const code = e.code;
  if (code === "ArrowLeft" || code === "KeyA") keys.left = false;
  if (code === "ArrowRight" || code === "KeyD") keys.right = false;
  if (code === "ArrowUp" || code === "KeyW") keys.up = false;
  if (code === "ArrowDown" || code === "KeyS") keys.down = false;
  if (code === "Space") keys.boost = false;
}

function setupUI() {
  // Default to Easy (Calm River)
  settings.difficulty = "easy";
  if (difficultySelect) difficultySelect.value = "easy";
  updateLevelLocksUI();

  playBtn.addEventListener("click", () => {
    updateLevelLocksUI();
    levelModal.classList.remove("hidden");
  });

  levelCards.forEach((card) => {
    card.addEventListener("click", () => {
      const level = card.getAttribute("data-level");
      if (!unlockedLevels[level]) return;
      levelCards.forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      if (level && LEVELS[level]) {
        settings.difficulty = level;
        if (difficultySelect) difficultySelect.value = level;
      }
    });
  });

  startLevelBtn.addEventListener("click", () => {
    initAudio();
    levelModal.classList.add("hidden");
    gameState = "playing";
    resetPlayer();
    homeScreen.classList.add("hidden");
    hud.classList.remove("hidden");
  });

  menuBtn.addEventListener("click", () => {
    gameState = "menu";
    completeModal.classList.add("hidden");
    if (pauseModal) pauseModal.classList.add("hidden");
    hud.classList.add("hidden");
    homeScreen.classList.remove("hidden");
  });

  if (pauseBtn) {
    pauseBtn.addEventListener("click", () => {
      if (gameState === "playing") {
        gameState = "paused";
        pauseModal.classList.remove("hidden");
      } else if (gameState === "paused") {
        gameState = "playing";
        pauseModal.classList.add("hidden");
      }
    });
  }

  if (resumeBtn) {
    resumeBtn.addEventListener("click", () => {
      gameState = "playing";
      pauseModal.classList.add("hidden");
    });
  }

  if (pauseRestartBtn) {
    pauseRestartBtn.addEventListener("click", () => {
      pauseModal.classList.add("hidden");
      gameState = "playing";
      resetPlayer();
    });
  }

  if (pauseMenuBtn) {
    pauseMenuBtn.addEventListener("click", () => {
      pauseModal.classList.add("hidden");
      gameState = "menu";
      hud.classList.add("hidden");
      homeScreen.classList.remove("hidden");
    });
  }

  restartBtn.addEventListener("click", () => {
    gameState = "playing";
    resetPlayer();
  });

  if (victoryMenuBtn) {
    victoryMenuBtn.addEventListener("click", () => {
      victoryModal.classList.add("hidden");
      gameState = "menu";
      hud.classList.add("hidden");
      homeScreen.classList.remove("hidden");
    });
  }

  if (playAgainBtn) {
    playAgainBtn.addEventListener("click", () => {
      victoryModal.classList.add("hidden");
      settings.difficulty = "easy";
      if (difficultySelect) difficultySelect.value = "easy";
      levelCards.forEach((card) => {
        card.classList.toggle("selected", card.getAttribute("data-level") === "easy");
      });
      gameState = "playing";
      resetPlayer();
    });
  }

  nextLevelBtn.addEventListener("click", () => {
    const order = ["easy", "normal", "hard"];
    const idx = order.indexOf(settings.difficulty);
    const next = order[(idx + 1) % order.length];
    settings.difficulty = next;
    if (difficultySelect) difficultySelect.value = next;
    levelCards.forEach((card) => {
      card.classList.toggle("selected", card.getAttribute("data-level") === next);
    });
    gameState = "playing";
    resetPlayer();
  });

  instructionsBtn.addEventListener("click", () => {
    instructionsModal.classList.remove("hidden");
  });

  if (boatsBtn) {
    boatsBtn.addEventListener("click", () => {
      designBtns.forEach((b) =>
        b.classList.toggle("selected", b.getAttribute("data-design") === selectedBoatDesign)
      );
      colorSwatches.forEach((s) =>
        s.classList.toggle("selected", s.getAttribute("data-color") === selectedBoatColor)
      );
      boatModal.classList.remove("hidden");
    });
  }

  designBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedBoatDesign = btn.getAttribute("data-design");
      localStorage.setItem("boatsprint_boat_design", selectedBoatDesign);
      designBtns.forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
    });
  });

  colorSwatches.forEach((swatch) => {
    swatch.addEventListener("click", () => {
      selectedBoatColor = swatch.getAttribute("data-color");
      localStorage.setItem("boatsprint_boat_color", selectedBoatColor);
      colorSwatches.forEach((s) => s.classList.remove("selected"));
      swatch.classList.add("selected");
    });
  });

  settingsBtn.addEventListener("click", () => {
    settingsModal.classList.remove("hidden");
  });

  closeModalButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      const target = document.getElementById(targetId);
      if (target) target.classList.add("hidden");
    });
  });

  [instructionsModal, settingsModal, levelModal, boatModal].forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.add("hidden");
    });
  });

  soundToggle.addEventListener("change", (e) => {
    settings.sound = e.target.checked;
    syncMuteUI();
  });

  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      initAudio();
      settings.sound = !settings.sound;
      syncMuteUI();
    });
  }

  difficultySelect.addEventListener("change", (e) => {
    settings.difficulty = e.target.value;
    levelCards.forEach((card) => {
      card.classList.toggle("selected", card.getAttribute("data-level") === settings.difficulty);
    });
  });
}

function init() {
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);

  // Mobile touch steering (touch left/right side of screen to steer)
  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (gameState !== "playing") return;
      const touchX = e.touches[0].clientX;
      keys.left = touchX < width / 2;
      keys.right = touchX >= width / 2;
    },
    { passive: true }
  );
  canvas.addEventListener(
    "touchmove",
    (e) => {
      if (gameState !== "playing") return;
      const touchX = e.touches[0].clientX;
      keys.left = touchX < width / 2;
      keys.right = touchX >= width / 2;
    },
    { passive: true }
  );
  canvas.addEventListener("touchend", () => {
    keys.left = false;
    keys.right = false;
  });

  setupUI();
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

init();
