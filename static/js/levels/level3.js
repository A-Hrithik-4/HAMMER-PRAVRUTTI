/* Level 3 — Dynamic Organic Scatter, Trap Penalty, & Selection Highlighting */

document.addEventListener("DOMContentLoaded", () => {
  const q1Input = document.getElementById("q1-input");
  const q1Btn = document.getElementById("q1-btn");
  const cipherTargets = document.querySelectorAll(".cipher-target");

  // Explicitly ensure right-click is enabled for inspecting
  window.addEventListener("contextmenu", (e) => {
    return true;
  }, true);

  // Initialize organic random scatter (zero straight lines, fills all gaps)
  initOrganicScatter();

  let resizeTimeout;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(initOrganicScatter, 150);
  });

  if (q1Btn) {
    q1Btn.addEventListener("click", verifyQ1);
  }

  if (q1Input) {
    q1Input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        verifyQ1();
      }
    });
  }

  async function verifyQ1() {
    if (!q1Input || !q1Btn || q1Input.disabled) return;
    const val = q1Input.value.trim();

    if (!val) {
      triggerError(q1Input);
      return;
    }

    q1Btn.disabled = true;

    try {
      const res = await fetch("/level/3/verify-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step_id: "q1", answer: val }),
      });
      const data = await res.json();

      if (data.ok) {
        markVerified(q1Input, q1Btn);
        unlockCipherCard("cipher-card-1");

        if (window.IPL && typeof IPL.showToast === "function") {
          IPL.showToast("Question Verified. Calibrating frequency shift...", "success");
        }

        // Run frequency shuffle selector to lock on -7
        runFrequencySelector(1, "-7");
      } else {
        if (data.redirect) {
          window.location.href = data.redirect;
          return;
        }
        q1Btn.disabled = false;
        triggerError(q1Input);
      }
    } catch (err) {
      q1Btn.disabled = false;
      triggerError(q1Input);
    }
  }

  function markVerified(input, btn) {
    input.disabled = true;
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="check-circle"></i> VERIFIED`;
    if (window.lucide) lucide.createIcons();
  }

  function unlockCipherCard(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    card.classList.remove("locked-card");
    card.classList.add("unlocked-card");
  }

  function runFrequencySelector(blockNum, finalFreq) {
    const display = document.getElementById(`freq-display-${blockNum}`);
    if (!display) return;

    const values = ["+3", "-5", "+11", "-8", "+2", "-4", "+14", "-1", "+6", "-9", "+13", "-2"];
    let step = 0;
    display.classList.remove("locked");

    const interval = setInterval(() => {
      display.textContent = values[step % values.length];
      step++;

      if (step > 12) {
        clearInterval(interval);
        display.textContent = finalFreq;
        display.classList.add("locked");
      }
    }, 110);
  }

  function triggerError(input) {
    if (!input) return;
    input.classList.remove("error");
    void input.offsetWidth; // trigger reflow
    input.classList.add("error");
    setTimeout(() => input.classList.remove("error"), 400);
  }

  function highlightAllTargets() {
    cipherTargets.forEach((el) => el.classList.add("highlighted"));
  }

  function clearTargetHighlights() {
    cipherTargets.forEach((el) => el.classList.remove("highlighted"));
  }

  // --- Cmd+A / Ctrl+A Universal Handler ---
  // --- Cmd+A / Ctrl+A Universal Handler ---
  window.addEventListener("keydown", (e) => {
    const isCmdA = (e.metaKey || e.ctrlKey) && (e.key === "a" || e.key === "A" || e.code === "KeyA");
    if (!isCmdA) return;

    if (q1Input) {
      q1Input.blur();
    }
    if (document.activeElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
    e.preventDefault();

    try {
      const sel = window.getSelection();
      sel.removeAllRanges();
      const range = document.createRange();
      const canvas = document.getElementById("scatter-canvas");
      if (canvas) {
        range.selectNodeContents(canvas);
        sel.addRange(range);
      }
    } catch (err) {}

    highlightAllTargets();
  });

  // Track mouse drag selection
  document.addEventListener("selectionchange", () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      clearTargetHighlights();
    } else {
      cipherTargets.forEach((el) => {
        if (sel.containsNode && sel.containsNode(el, true)) {
          el.classList.add("highlighted");
        }
      });
    }
  });

  // Clear highlight on click outside
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".cipher-target") && !e.target.closest("input") && !e.target.closest("button")) {
      try {
        const sel = window.getSelection();
        if (sel) sel.removeAllRanges();
      } catch (err) {}
      clearTargetHighlights();
    }
  });

  // --- Organic Jitter Scatter Algorithm ---
  // Completely eliminates visible rows / lines / spreadsheet patterns
  // Fills all empty spaces across all screens and aspect ratios
  function initOrganicScatter() {
    const canvas = document.getElementById("scatter-canvas");
    const panel = document.getElementById("tactical-panel");
    if (!canvas || !panel) return;

    const dummiesContainer = document.getElementById("scatter-dummies");
    if (dummiesContainer) dummiesContainer.innerHTML = "";

    const rect = canvas.getBoundingClientRect();
    const width = rect.width || window.innerWidth;
    const height = rect.height || (window.innerHeight - 60);

    const panelRect = panel.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();

    // Central panel bounding exclusion box with responsive safety margin
    const buffer = 18;
    const exLeft = (panelRect.left - canvasRect.left) - buffer;
    const exRight = (panelRect.right - canvasRect.left) + buffer;
    const exTop = (panelRect.top - canvasRect.top) - buffer;
    const exBottom = (panelRect.bottom - canvasRect.top) + buffer;

    // Fixed locations of the designated cipher characters to avoid overlapping
    const targetPoints = [];
    cipherTargets.forEach((el) => {
      const r = el.getBoundingClientRect();
      targetPoints.push({
        x: r.left - canvasRect.left,
        y: r.top - canvasRect.top,
      });
    });

    const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    // Universal screen density scaling: adapt cellSize to screen resolution
    const cellSize = Math.max(30, Math.min(42, Math.floor(width / Math.max(22, Math.floor(width / 36)))));
    const cols = Math.floor(width / cellSize);
    const rows = Math.floor(height / cellSize);

    const fragment = document.createDocumentFragment();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Pseudo-random jitter displacement inside cell
        const jitterX = (Math.random() - 0.5) * (cellSize * 0.72);
        const jitterY = (Math.random() - 0.5) * (cellSize * 0.72);
        const x = Math.floor(c * cellSize + cellSize / 2 + jitterX);
        const y = Math.floor(r * cellSize + cellSize / 2 + jitterY);

        // Screen bounds safety check
        if (x < 10 || x > width - 20 || y < 10 || y > height - 20) continue;

        // Skip anything overlapping the central panel
        if (x >= exLeft && x <= exRight && y >= exTop && y <= exBottom) continue;

        // Skip anything colliding with the cipher target letters
        let tooClose = false;
        for (const tp of targetPoints) {
          if (Math.hypot(x - tp.x, y - tp.y) < 26) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const span = document.createElement("span");
        span.className = "sc-char";
        span.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];

        // Random organic rotation (-30deg to +35deg, with rare 180deg flip)
        const rot = Math.random() < 0.08 ? 180 : Math.floor((Math.random() - 0.5) * 60);
        span.style.left = `${x}px`;
        span.style.top = `${y}px`;
        span.style.transform = `rotate(${rot}deg)`;

        fragment.appendChild(span);
      }
    }

    if (dummiesContainer) {
      dummiesContainer.appendChild(fragment);
    } else {
      canvas.appendChild(fragment);
    }
  }

  if (window.IPL && typeof IPL.startStatusPolling === "function") {
    IPL.startStatusPolling();
  }
});
