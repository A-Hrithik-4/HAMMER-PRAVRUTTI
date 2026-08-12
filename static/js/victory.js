/* ==========================================================================
   IPL Mega Auction — Dynamic Gold Ambient & High-Impact Celebration Burst
   ========================================================================== */

const canvas = document.getElementById("confetti-canvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);
document.querySelectorAll('.summary-value.white-text').forEach((el) => {
  const text = el.textContent.trim();
  // Checks if text starts with YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    const [datePart, timePart] = text.split('•').map(s => s.trim());
    const [year, month, day] = datePart.split('-');
    const cleanTime = timePart ? timePart.split(' ')[0] : '';
    
    el.textContent = `${day}/${month}/${year} • ${cleanTime} IST`;
  }
});

const palette = [
  { r: 234, g: 179, b: 8 },   // Gold
  { r: 254, g: 240, b: 138 }, // Light Champagne
  { r: 251, g: 191, b: 36 },  // Amber
  { r: 255, g: 255, b: 255 }  // Diamond White
];

// 1. Full-Screen Floating Ambient Particles
const particleCount = 100;
const particles = Array.from({ length: particleCount }, () => createParticle(false));

function createParticle(spawnAtBottom = true) {
  const color = palette[Math.floor(Math.random() * palette.length)];
  return {
    x: Math.random() * canvas.width,
    y: spawnAtBottom ? canvas.height + 20 : Math.random() * canvas.height,
    radius: Math.random() * 2.2 + 0.8,
    vx: (Math.random() - 0.5) * 1.1,
    vy: -(Math.random() * 1.8 + 0.8),
    alpha: Math.random() * 0.6 + 0.1,
    maxAlpha: Math.random() * 0.8 + 0.2,
    fadingIn: true,
    color: color
  };
}

// 2. Expanded High-Volume Center Confetti Burst
const confettiCount = 160; // Increased volume significantly

function createBurstConfetti() {
  const color = palette[Math.floor(Math.random() * palette.length)];
  
  // Wider spawn circle (Radius up to 250px around screen center)
  const spawnRadius = Math.random() * 250;
  const spawnAngle = Math.random() * Math.PI * 2;
  
  return {
    x: (canvas.width / 2) + Math.cos(spawnAngle) * spawnRadius,
    y: (canvas.height / 2) + Math.sin(spawnAngle) * spawnRadius,
    w: Math.random() * 8 + 4,
    h: Math.random() * 14 + 6,
    vx: (Math.random() - 0.5) * 18,        // High explosion velocity
    vy: (Math.random() - 0.5) * 18 - 5,
    rotation: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.25,
    gravity: 0.12,
    drag: 0.96,
    color: `rgb(${color.r}, ${color.g}, ${color.b})`,
    opacity: 1
  };
}

let confetti = Array.from({ length: confettiCount }, () => createBurstConfetti());

// Main Animation Loop
function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Expanded Radial Ambient Backdrop Glow
  const centerGlow = ctx.createRadialGradient(
    canvas.width / 2, canvas.height / 2, 80,
    canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height) * 0.75
  );
  centerGlow.addColorStop(0, "rgba(234, 179, 8, 0.15)");
  centerGlow.addColorStop(1, "rgba(3, 7, 18, 0)");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Render Full-Screen Ambient Particles
  particles.forEach((p, index) => {
    p.x += p.vx;
    p.y += p.vy;

    if (p.fadingIn) {
      p.alpha += 0.015;
      if (p.alpha >= p.maxAlpha) p.fadingIn = false;
    } else {
      p.alpha -= 0.008;
    }

    if (p.alpha <= 0 || p.y < -10) {
      particles[index] = createParticle(true);
    }

    ctx.save();
    ctx.beginPath();
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 3.5);
    glow.addColorStop(0, `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, ${p.alpha})`);
    glow.addColorStop(1, `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, 0)`);
    
    ctx.fillStyle = glow;
    ctx.arc(p.x, p.y, p.radius * 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Render High-Volume Center Burst
  confetti.forEach((c) => {
    if (c.opacity <= 0) return;

    c.vx *= c.drag;
    c.vy *= c.drag;
    c.vy += c.gravity;
    c.x += c.vx;
    c.y += c.vy;
    c.rotation += c.vRot;
    c.opacity -= 0.006; // Slower fade for longer celebratory duration

    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rotation);
    ctx.globalAlpha = Math.max(0, c.opacity);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  });

  requestAnimationFrame(render);
}

render();
