document.addEventListener("DOMContentLoaded", () => {
  const ctxNode = document.getElementById("ctx-sys-node");
  const stageRotated = document.getElementById("stage-rotated");
  const stageBrief = document.getElementById("stage-brief");
  const sysTrigger = document.querySelector('[data-sys-trg="0x01"]');

  const terminalOutput = document.getElementById("terminal-output");
  const challengeBlock = document.getElementById("challenge-block");

  const morseChartBtn = document.getElementById("m-chart-btn");
  const morseChartModal = document.getElementById("morse-chart-modal");
  const morseCloseBtn = document.getElementById("morse-close-btn");

  if (morseChartBtn && morseChartModal) {
    morseChartBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      morseChartModal.style.display = morseChartModal.style.display === "flex" ? "none" : "flex";
    });
  }

  if (morseCloseBtn && morseChartModal) {
    morseCloseBtn.addEventListener("click", () => {
      morseChartModal.style.display = "none";
    });
  }

  if (sysTrigger && ctxNode) {
    sysTrigger.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      e.stopPropagation();

      // Show menu temporarily to measure dimensions
      ctxNode.style.display = "flex";
      ctxNode.classList.add("active");

      const menuWidth = ctxNode.offsetWidth || 260;
      const menuHeight = ctxNode.offsetHeight || 180;
      const padding = 12;

      let posX = e.clientX;
      let posY = e.clientY;

      // Handle viewport overflow bounds
      if (posX + menuWidth > window.innerWidth - padding) {
        posX = window.innerWidth - menuWidth - padding;
      }
      if (posX < padding) posX = padding;

      if (posY + menuHeight > window.innerHeight - padding) {
        posY = posY - menuHeight;
      }
      if (posY < padding) posY = padding;

      ctxNode.style.left = `${posX}px`;
      ctxNode.style.top = `${posY}px`;
    });

    sysTrigger.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      alert("OVERRIDE REJECTED\n\nAuthorization payload pending server verification.");
    });
  }

  document.addEventListener("click", (e) => {
    if (ctxNode && !ctxNode.contains(e.target)) {
      ctxNode.classList.remove("active");
      ctxNode.style.display = "";
    }
  });

    if (ctxNode) {
    const menuItems = ctxNode.querySelectorAll(".sys-item");
    menuItems.forEach((item) => {
      item.addEventListener("click", () => {
        const action = item.getAttribute("data-act");
        ctxNode.classList.remove("active");
        ctxNode.style.display = "";

        switch (action) {
          case "del":
            alert("Action rejected by host protocol.");
            stageRotated.classList.add("shake-btn");
            setTimeout(() => stageRotated.classList.remove("shake-btn"), 400);
            break;
          case "call":
            alert("Signal interrupted.");
            break;
          case "quit":
            alert("Session lock active.");
            break;
          case "exec":
            // Trigger the stage unlock and viewport restoration
            unlockStage();
            break;
        }
      });
    });
  }


  window.unlockStage = function () {
    if (!stageRotated || !stageBrief) return;
    stageRotated.classList.add("glitching");
    setTimeout(() => {
      stageRotated.style.display = "none";
      stageBrief.style.display = "block";
      startTerminalSequence();
    }, 500);
  };

  function startTerminalSequence() {
    const lines = [
      "> OVERRIDE_SIGNAL: RECEIVED",
      "> ROTATION_MATRIX: DISBALANCED",
      "> RESTORING_UPRIGHT_VIEWPORT...",
      "> WELCOME ANALYST. PREPARE FOR TRAINING PROTOCOL."
    ];
    let lineIdx = 0;

    function typeLine() {
      if (lineIdx < lines.length) {
        const p = document.createElement("p");
        p.textContent = lines[lineIdx];
        p.style.color = "#00ff66";
        p.style.fontFamily = "monospace";
        p.style.fontSize = "13px";
        p.style.margin = "4px 0";
        terminalOutput.appendChild(p);
        lineIdx++;
        setTimeout(typeLine, 350);
      } else {
        setTimeout(() => {
          challengeBlock.style.display = "block";
        }, 300);
      }
    }
    typeLine();
  }
});
