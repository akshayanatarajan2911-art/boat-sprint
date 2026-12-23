const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// UI elements
const homeScreen = document.getElementById("homeScreen");
const hud = document.getElementById("hud");
const playBtn = document.getElementById("playBtn");
const instructionsBtn = document.getElementById("instructionsBtn");
const settingsBtn = document.getElementById("settingsBtn");
const menuBtn = document.getElementById("menuBtn");
const instructionsModal = document.getElementById("instructionsModal");
const settingsModal = document.getElementById("settingsModal");
const closeModalButtons = document.querySelectorAll(".close-modal");
const soundToggle = document.getElementById("soundToggle");
const difficultySelect = document.getElementById("difficultySelect");

let width = 0;
let height = 0;
let lastTime = 0;
let elapsed = 0;
let gameState = "menu"; // "menu" | "playing"

const settings = {
  sound: true,
  difficulty: "normal",
};

// Home screen animated boat state
const boat = {
  x: -140,
  y: 0,
  speed: 145,
  angle: 0,
};

// Ambient water sparkles & wake particles
const sparkles = [];
const wakeParticles = [];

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
}

function getWaveY(x, baseY, amplitude, wavelength, speed, time) {
  return baseY + Math.sin(x / wavelength + time * speed) * amplitude;
}

function update(dt) {
  elapsed += dt;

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
  boat.x += boat.speed * dt;
  if (boat.x > width + 160) {
    boat.x = -160;
    wakeParticles.length = 0;
  }

  const waveY = getWaveY(boat.x, baseY, 12, 135, 2.2, elapsed);
  const aheadY = getWaveY(boat.x + 28, baseY, 12, 135, 2.2, elapsed);
  boat.y = waveY - 12;
  boat.angle = Math.atan2(aheadY - waveY, 28) * 0.85;

  // Spawn wake foam & droplets behind the boat
  if (Math.random() < 0.75) {
    wakeParticles.push({
      x: boat.x - 56,
      y: boat.y + 18 + (Math.random() - 0.5) * 6,
      vx: -40 - Math.random() * 55,
      vy: (Math.random() - 0.7) * 28,
      r: 3 + Math.random() * 5,
      life: 1,
    });
  }

  for (let i = wakeParticles.length - 1; i >= 0; i--) {
    const p = wakeParticles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += 9 * dt;
    p.life -= dt * 1.15;
    if (p.life <= 0) {
      wakeParticles.splice(i, 1);
    }
  }
}

function drawWaterBackground() {
  // Deep ocean gradient
  const skyOcean = ctx.createLinearGradient(0, 0, 0, height);
  skyOcean.addColorStop(0, "#0b5e94");
  skyOcean.addColorStop(0.32, "#0d7db8");
  skyOcean.addColorStop(0.58, "#0c5a8a");
  skyOcean.addColorStop(1, "#052645");
  ctx.fillStyle = skyOcean;
  ctx.fillRect(0, 0, width, height);

  // Soft sunlit glow from top center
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

  // Shimmering sparkles on water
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

function drawWake() {
  for (const p of wakeParticles) {
    ctx.fillStyle = `rgba(230, 249, 255, ${(p.life * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoat(x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Hull shadow in water
  ctx.fillStyle = "rgba(2, 24, 46, 0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 22, 62, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main hull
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

  // Racing stripe
  ctx.fillStyle = "#ef476f";
  ctx.beginPath();
  ctx.moveTo(-54, 9);
  ctx.lineTo(56, 9);
  ctx.lineTo(52, 15);
  ctx.lineTo(-52, 15);
  ctx.closePath();
  ctx.fill();

  // Cockpit cabin
  ctx.fillStyle = "#1d3557";
  ctx.beginPath();
  ctx.moveTo(-26, 4);
  ctx.lineTo(-10, -18);
  ctx.lineTo(24, -18);
  ctx.lineTo(40, 4);
  ctx.closePath();
  ctx.fill();

  // Windshield
  ctx.fillStyle = "#90e0ef";
  ctx.beginPath();
  ctx.moveTo(4, -14);
  ctx.lineTo(21, -14);
  ctx.lineTo(32, 1);
  ctx.lineTo(4, 1);
  ctx.closePath();
  ctx.fill();

  // Gold flag / spoiler accent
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

function draw() {
  ctx.clearRect(0, 0, width, height);

  drawWaterBackground();

  // Back waves
  drawWaveLayer(height * 0.48, 10, 170, 1.4, "rgba(11, 102, 154, 0.55)", "rgba(224, 247, 255, 0.25)");
  drawWaveLayer(height * 0.56, 12, 135, 2.2, "rgba(9, 86, 135, 0.72)", "rgba(224, 247, 255, 0.4)");

  // Animated boat & wake
  if (gameState === "menu") {
    drawWake();
    drawBoat(boat.x, boat.y, boat.angle);
  }

  // Foreground waves for depth
  drawWaveLayer(height * 0.65, 14, 150, 2.8, "rgba(7, 62, 102, 0.86)", "rgba(224, 247, 255, 0.35)");
  drawWaveLayer(height * 0.77, 16, 190, 3.2, "rgba(5, 42, 74, 0.92)", "rgba(186, 230, 253, 0.22)");

  if (gameState === "playing") {
    ctx.fillStyle = "#eef4ed";
    ctx.font = "bold 28px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Game Starting Soon...", width / 2, height * 0.42);
  }
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  update(dt);
  draw();

  requestAnimationFrame(gameLoop);
}

function setupUI() {
  playBtn.addEventListener("click", () => {
    gameState = "playing";
    homeScreen.classList.add("hidden");
    hud.classList.remove("hidden");
  });

  menuBtn.addEventListener("click", () => {
    gameState = "menu";
    hud.classList.add("hidden");
    homeScreen.classList.remove("hidden");
  });

  instructionsBtn.addEventListener("click", () => {
    instructionsModal.classList.remove("hidden");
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

  [instructionsModal, settingsModal].forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.add("hidden");
    });
  });

  soundToggle.addEventListener("change", (e) => {
    settings.sound = e.target.checked;
  });

  difficultySelect.addEventListener("change", (e) => {
    settings.difficulty = e.target.value;
  });
}

function init() {
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  setupUI();
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
}

init();
