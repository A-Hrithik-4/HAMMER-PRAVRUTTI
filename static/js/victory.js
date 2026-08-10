/* ==========================================================================
   IPL Mega Auction — Golden Celebration Sparkles
   ========================================================================== */

const canvas = document.getElementById("confetti-canvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

// Premium Gold, Champagne, and White Palette
const particleColors = [
  "#eab308", // Gold
  "#fef08a", // Light Champagne
  "#ffffff", // Diamond White
  "#ca8a04", // Amber Gold
];

const particles = Array.from({ length: 65 }, () => ({
  x: Math.random() * canvas.width,
  y: Math.random() * canvas.height,
  size: 2 + Math.random() * 3,
  speedY: 0.8 + Math.random() * 1.5,
  speedX: (Math.random() - 0.5) * 0.8,
  opacity: Math.random(),
  fadeSpeed: 0.005 + Math.random() * 0.01,
  color: particleColors[Math.floor(Math.random() * particleColors.length)],
}));

function renderParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  particles.forEach((p) => {
    p.y -= p.speedY; // Floating upward effect
    p.x += p.speedX;
    p.opacity -= p.fadeSpeed;

    if (p.opacity <= 0 || p.y < 0) {
      p.y = canvas.height + 10;
      p.x = Math.random() * canvas.width;
      p.opacity = 1;
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, p.opacity);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  requestAnimationFrame(renderParticles);
}

renderParticles();
