/* ==========================================================================
   Fake Victory Screen — Emoji Confetti (😂 😭) & Card-Wide Repel Button Trap
   HAMMER Theme Edition
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  // ------------------------------------------------------------------------
  // 1. Emoji Confetti Canvas Animation (😂 and 😭)
  // ------------------------------------------------------------------------
  const canvas = document.getElementById("confetti-canvas");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    const emojis = ["😂", "😭"];

    function resizeCanvas() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    // Initial Celebration Burst (Center outwards)
    const confettiCount = 130;

    function createParticle(isCenter = true) {
      const emoji = emojis[Math.floor(Math.random() * emojis.length)];
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const spawnRadius = isCenter ? Math.random() * 220 : 0;
      const spawnAngle = Math.random() * Math.PI * 2;

      return {
        x: isCenter ? cx + Math.cos(spawnAngle) * spawnRadius : Math.random() * canvas.width,
        y: isCenter ? cy + Math.sin(spawnAngle) * spawnRadius : -30 - Math.random() * 40,
        size: Math.floor(Math.random() * 16) + 26, // 26px to 42px
        vx: isCenter ? (Math.random() - 0.5) * 22 : (Math.random() - 0.5) * 3,
        vy: isCenter ? (Math.random() - 0.5) * 22 - 6 : Math.random() * 2.5 + 2,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16,
        gravity: 0.13,
        drag: isCenter ? 0.97 : 0.99,
        emoji: emoji,
        opacity: 1
      };
    }

    let confetti = Array.from({ length: confettiCount }, () => createParticle(true));

    // Clicking anywhere on page bursts extra laughing & crying emojis
    window.addEventListener("click", (e) => {
      if (e.target.closest("#btn-return-l0")) return;
      for (let i = 0; i < 16; i++) {
        const emoji = emojis[Math.floor(Math.random() * emojis.length)];
        confetti.push({
          x: e.clientX,
          y: e.clientY,
          size: Math.floor(Math.random() * 14) + 24,
          vx: (Math.random() - 0.5) * 16,
          vy: (Math.random() - 0.5) * 16 - 4,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.2,
          gravity: 0.14,
          drag: 0.96,
          emoji: emoji,
          opacity: 1
        });
      }
    });

    function render() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      confetti.forEach((c) => {
        c.vx *= c.drag;
        c.vy *= c.drag;
        c.vy += c.gravity;
        c.x += c.vx;
        c.y += c.vy;
        c.rotation += c.vRot;

        // Reset particle as continuous raining stream when falling below screen
        if (c.y > canvas.height + 60 || c.x < -80 || c.x > canvas.width + 80) {
          c.x = Math.random() * canvas.width;
          c.y = -40;
          c.vx = (Math.random() - 0.5) * 3.5;
          c.vy = Math.random() * 2.5 + 2;
          c.drag = 0.99;
          c.gravity = 0.08;
          c.opacity = 1;
          c.size = Math.floor(Math.random() * 16) + 26;
          c.emoji = emojis[Math.floor(Math.random() * emojis.length)];
        }

        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rotation);
        ctx.globalAlpha = Math.max(0, Math.min(1, c.opacity));
        ctx.font = `${c.size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(c.emoji, 0, 0);
        ctx.restore();
      });

      requestAnimationFrame(render);
    }

    render();
  }

  // ------------------------------------------------------------------------
  // 2. Repel Button Roaming Across the Entire Congratulations Card Block
  //    - Free-roams the ENTIRE .fake-victory-card block (top, center, bottom, sides)
  //    - ONLY repels when cursor moves CLOSER (distance < 75px)
  //    - Strictly bounded inside the card: NEVER leaves the card or the page
  // ------------------------------------------------------------------------
  const card = document.getElementById("fake-victory-card") || document.querySelector(".fake-victory-card");
  const repelBtn = document.getElementById("btn-repelling-prev");
  const returnBtn = document.getElementById("btn-return-l0");

  if (card && repelBtn) {
    const triggerDistance = 75; // Proximity threshold: only dodge when within 75px
    const padding = 20; // Safe distance from card edges
    let isDetached = false;

    function dodge(pointerX, pointerY) {
      const cardRect = card.getBoundingClientRect();
      const btnRect = repelBtn.getBoundingClientRect();

      // Current position relative to the congratulations card block
      let currentLeft = btnRect.left - cardRect.left;
      let currentTop = btnRect.top - cardRect.top;

      if (!isDetached) {
        repelBtn.style.position = "absolute";
        repelBtn.style.margin = "0";
        repelBtn.style.zIndex = "50";
        isDetached = true;
      }

      const btnCenterX = btnRect.left + btnRect.width / 2;
      const btnCenterY = btnRect.top + btnRect.height / 2;

      const deltaX = btnCenterX - pointerX;
      const deltaY = btnCenterY - pointerY;
      const dist = Math.hypot(deltaX, deltaY);

      let angle = Math.atan2(deltaY, deltaX);
      if (dist < 4) {
        angle = Math.random() * Math.PI * 2;
      }

      // Large evasive hops across the entire congratulations card
      const wobble = (Math.random() - 0.5) * 0.5;
      const hopDist = 180 + Math.random() * 90;

      let targetLeft = currentLeft + Math.cos(angle + wobble) * hopDist;
      let targetTop = currentTop + Math.sin(angle + wobble) * hopDist;

      const minLeft = padding;
      const maxLeft = Math.max(minLeft, cardRect.width - btnRect.width - padding);
      const minTop = padding;
      const maxTop = Math.max(minTop, cardRect.height - btnRect.height - padding);

      // Slingshot across the card if pushed past boundaries
      if (targetLeft < minLeft || targetLeft > maxLeft) {
        targetLeft = targetLeft < minLeft
          ? minLeft + (maxLeft - minLeft) * (0.45 + Math.random() * 0.5)
          : minLeft + (maxLeft - minLeft) * (0.05 + Math.random() * 0.45);
      }

      if (targetTop < minTop || targetTop > maxTop) {
        targetTop = targetTop < minTop
          ? minTop + (maxTop - minTop) * (0.45 + Math.random() * 0.5)
          : minTop + (maxTop - minTop) * (0.05 + Math.random() * 0.45);
      }

      // Avoid directly covering the Return to Level 0 button
      if (returnBtn) {
        const retRect = returnBtn.getBoundingClientRect();
        const retLeft = retRect.left - cardRect.left;
        const retTop = retRect.top - cardRect.top;
        if (
          Math.abs(targetLeft - retLeft) < btnRect.width &&
          Math.abs(targetTop - retTop) < btnRect.height + 15
        ) {
          targetTop = targetTop > (cardRect.height / 2) ? targetTop - 90 : targetTop + 90;
        }
      }

      // Strict clamping ensures it stays 100% inside the congratulations card block
      targetLeft = Math.max(minLeft, Math.min(maxLeft, targetLeft));
      targetTop = Math.max(minTop, Math.min(maxTop, targetTop));

      repelBtn.style.left = `${targetLeft}px`;
      repelBtn.style.top = `${targetTop}px`;
    }

    // Proximity listener: ignore mouse moves that are NOT close to the button
    document.addEventListener("mousemove", (e) => {
      const btnRect = repelBtn.getBoundingClientRect();
      const btnCenterX = btnRect.left + btnRect.width / 2;
      const btnCenterY = btnRect.top + btnRect.height / 2;

      const dist = Math.hypot(btnCenterX - e.clientX, btnCenterY - e.clientY);

      // If cursor is not close, DO NOT REPEL
      if (dist >= triggerDistance) {
        return;
      }

      // Cursor moved closer (< 75px) -> dodge across the congratulations card!
      dodge(e.clientX, e.clientY);
    });

    // Touch support (mobile / trackpad taps)
    document.addEventListener("touchmove", (e) => {
      if (e.touches && e.touches[0]) {
        const touch = e.touches[0];
        const btnRect = repelBtn.getBoundingClientRect();
        const btnCenterX = btnRect.left + btnRect.width / 2;
        const btnCenterY = btnRect.top + btnRect.height / 2;
        const dist = Math.hypot(btnCenterX - touch.clientX, btnCenterY - touch.clientY);

        if (dist < triggerDistance) {
          dodge(touch.clientX, touch.clientY);
        }
      }
    }, { passive: true });

    // Immediate dodge if cursor enters the button directly
    repelBtn.addEventListener("mouseenter", (e) => {
      dodge(e.clientX, e.clientY);
    });

    // Fallback if somehow clicked
    repelBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      dodge(e.clientX, e.clientY);
      alert("NICE REFLEXES!\n\nHowever, mainframe access denied. Return to Level 0.");
    });
  }

  // Render Lucide icons
  if (typeof lucide !== "undefined" && lucide.createIcons) {
    lucide.createIcons();
  }
});
