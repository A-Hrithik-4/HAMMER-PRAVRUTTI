/* Level 5 — The Shifting Grid JavaScript Logic */

document.addEventListener("DOMContentLoaded", () => {
  // Deterministic 50-cell grid mapping (numbers 1 to 50, fixed across attempts)
  const GRID_MAPPING = [
    14, 3, 29, 41, 12, 50, 7, 20, 31, 16,
    2, 45, 9, 28, 38, 1, 19, 25, 4, 33,
    48, 11, 23, 6, 36, 17, 44, 10, 30, 5,
    27, 49, 15, 34, 21, 8, 43, 13, 26, 40,
    37, 22, 47, 18, 39, 32, 24, 42, 35, 46
  ];

  const gridContainer = document.getElementById("blocks-grid");
  const checkBtn = document.getElementById("btn-check-sequence");
  const clearBtn = document.getElementById("btn-reset-selection");
  const progressBar = document.getElementById("verification-progress");

  let selectedTokens = []; // [{ idx, num }]

  // Render 50 Cells
  if (gridContainer) {
    gridContainer.innerHTML = "";
    GRID_MAPPING.forEach((num, idx) => {
      const cell = document.createElement("div");
      cell.className = "grid-cell";
      cell.dataset.idx = idx;
      cell.dataset.num = num;
      cell.innerHTML = `<span class="cell-label">#${String(idx + 1).padStart(2, "0")}</span>`;

      cell.addEventListener("click", () => handleCellClick(cell, idx, num));
      gridContainer.appendChild(cell);
    });
  }

  function handleCellClick(cell, idx, num) {
    // Reveal the number on click
    cell.classList.add("revealed");
    cell.innerHTML = `
      <span class="cell-num-val">${num}</span>
      <span class="cell-sub-idx">#${String(idx + 1).padStart(2, "0")}</span>
    `;

    // Check if already selected
    const existingIndex = selectedTokens.findIndex(item => item.idx === idx);
    if (existingIndex !== -1) {
      // Deselect
      selectedTokens.splice(existingIndex, 1);
      cell.classList.remove("selected");
      const badge = cell.querySelector(".cell-order-badge");
      if (badge) badge.remove();
    } else {
      // Select if under 4 tokens
      if (selectedTokens.length < 4) {
        selectedTokens.push({ idx, num });
        cell.classList.add("selected");
        const orderBadge = document.createElement("span");
        orderBadge.className = "cell-order-badge";
        orderBadge.textContent = selectedTokens.length;
        cell.appendChild(orderBadge);
      } else {
        if (typeof IPL !== "undefined" && IPL.showToast) {
          IPL.showToast("Maximum 4 sequence blocks can be chosen. Clear to change.", "warning");
        }
      }
    }

    updateSlotsUI();
  }

  function updateSlotsUI() {
    for (let i = 0; i < 4; i++) {
      const slot = document.getElementById(`slot-${i}`);
      if (slot) {
        if (selectedTokens[i]) {
          slot.textContent = selectedTokens[i].num;
          slot.classList.remove("empty");
        } else {
          slot.textContent = "—";
          slot.classList.add("empty");
        }
      }
    }

    if (checkBtn) {
      checkBtn.disabled = selectedTokens.length !== 4;
    }
  }

  function resetAllCells() {
    selectedTokens = [];
    const cells = document.querySelectorAll(".grid-cell");
    cells.forEach((cell, idx) => {
      cell.classList.remove("revealed", "selected");
      cell.innerHTML = `<span class="cell-label">#${String(idx + 1).padStart(2, "0")}</span>`;
    });
    updateSlotsUI();
    if (progressBar) progressBar.style.width = "0%";
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", resetAllCells);
  }

  // Check Sequence Submission
  if (checkBtn) {
    checkBtn.addEventListener("click", async () => {
      if (selectedTokens.length !== 4) return;

      const sequence = selectedTokens.map(item => item.num);

      if (typeof IPL !== "undefined" && IPL.showLoading) {
        await IPL.showLoading("VALIDATING MEMORY SEQUENCE...", 600);
      }

      try {
        const res = await fetch("/level/5/verify-sequence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sequence })
        });
        const data = await res.json();

        if (data.ok && data.redirect) {
          if (progressBar) progressBar.style.width = "100%";
          if (typeof IPL !== "undefined" && IPL.showToast) {
            IPL.showToast("SEQUENCE VERIFIED: Core mainframe unsealed!", "success");
          }
          setTimeout(() => {
            window.location.href = data.redirect;
          }, 600);
        } else {
          if (typeof IPL !== "undefined" && IPL.showToast) {
            IPL.showToast("SEQUENCE REJECTED: Sequence mismatch. Grid reset.", "error");
          }
          // Conceal cells again but keep same positions
          setTimeout(resetAllCells, 500);
        }
      } catch (err) {
        if (typeof IPL !== "undefined" && IPL.showToast) {
          IPL.showToast("Server communication fault. Retrying...", "error");
        }
      }
    });
  }

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});