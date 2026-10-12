/* Level 5 — The Shifting Grid JavaScript Logic (Flip Mechanics & Memory Verification) */

document.addEventListener("DOMContentLoaded", () => {
  // Deterministic 50-cell grid mapping: 25 at IH27, 19 at IH12, 0 at IH26, 15 at IH44
  const GRID_MAPPING = [
    14, 3, 17, 41, 12, 50, 7, 20, 31, 16,
    2, 19, 9, 28, 38, 1, 45, 44, 4, 33,
    48, 11, 23, 6, 36, 0, 25, 10, 30, 5,
    27, 49, 18, 34, 21, 8, 43, 13, 26, 40,
    37, 22, 47, 15, 39, 32, 24, 42, 35, 46
  ];

  const gridContainer = document.getElementById("blocks-grid");
  const checkBtn = document.getElementById("btn-check-sequence");
  const clearBtn = document.getElementById("btn-reset-selection");

  let selectedTokens = []; // [{ idx, num, code }]
  let isFlipping = false;

  // Render 50 Cells with Unique IH Codes (IH1..IH50)
  if (gridContainer) {
    gridContainer.innerHTML = "";
    GRID_MAPPING.forEach((num, idx) => {
      const code = `IH${idx + 1}`;
      const cell = document.createElement("div");
      cell.className = "grid-cell";
      cell.dataset.idx = idx;
      cell.dataset.num = num;
      cell.dataset.code = code;
      cell.innerHTML = `<span class="cell-label">${code}</span>`;

      cell.addEventListener("click", () => handleCellClick(cell, idx, num, code));
      gridContainer.appendChild(cell);
    });
  }

  function handleCellClick(cell, idx, num, code) {
    if (isFlipping) return;

    // 1. Check if already selected
    const existingIndex = selectedTokens.findIndex(item => item.idx === idx);
    if (existingIndex !== -1) {
      // Deselect card and flip back
      selectedTokens.splice(existingIndex, 1);
      cell.classList.remove("selected", "revealed");
      cell.innerHTML = `<span class="cell-label">${code}</span>`;
      updateOrderBadges();
      updateButtonsUI();
      return;
    }

    // 2. Strict Lock: NEVER allow selecting or revealing more than 4 cards
    if (selectedTokens.length >= 4) {
      return;
    }

    // 3. Select Card and reveal number
    selectedTokens.push({ idx, num, code });
    cell.classList.add("revealed", "selected");
    cell.innerHTML = `
      <span class="cell-num-val">${num}</span>
      <span class="cell-sub-idx">${code}</span>
      <span class="cell-order-badge">${selectedTokens.length}</span>
    `;

    updateButtonsUI();

    // 4. The moment the fourth card is selected: flip ALL cards back after a brief moment
    if (selectedTokens.length === 4) {
      isFlipping = true;
      setTimeout(() => {
        flipAllSelectedBack();
        isFlipping = false;
        updateButtonsUI();
      }, 600);
    }
  }

  function flipAllSelectedBack() {
    // For selected cells: hide numbers, keep .selected highlight and order badge
    selectedTokens.forEach((token, orderIdx) => {
      const cell = gridContainer.children[token.idx];
      if (cell) {
        cell.classList.remove("revealed");
        cell.innerHTML = `
          <span class="cell-label">${token.code}</span>
          <span class="cell-order-badge">${orderIdx + 1}</span>
        `;
      }
    });

    // Ensure all other cells remain strictly concealed
    const allCells = gridContainer.querySelectorAll(".grid-cell");
    allCells.forEach((c, idx) => {
      if (!selectedTokens.some(t => t.idx === idx)) {
        c.classList.remove("revealed", "selected");
        c.innerHTML = `<span class="cell-label">IH${idx + 1}</span>`;
      }
    });
  }

  function updateOrderBadges() {
    selectedTokens.forEach((token, orderIdx) => {
      const cell = gridContainer.children[token.idx];
      if (cell) {
        let badge = cell.querySelector(".cell-order-badge");
        if (badge) {
          badge.textContent = orderIdx + 1;
        }
      }
    });
  }

  function updateButtonsUI() {
    if (checkBtn) {
      checkBtn.disabled = selectedTokens.length !== 4;
    }
  }

  function resetAllCells() {
    selectedTokens = [];
    isFlipping = false;
    if (!gridContainer) return;

    const cells = gridContainer.querySelectorAll(".grid-cell");
    cells.forEach((cell, idx) => {
      const code = `IH${idx + 1}`;
      cell.classList.remove("revealed", "selected");
      cell.innerHTML = `<span class="cell-label">${code}</span>`;
    });

    updateButtonsUI();
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", resetAllCells);
  }

  // Check Sequence Submission (Target: 25 -> 19 -> 0 -> 15)
  if (checkBtn) {
    checkBtn.addEventListener("click", async () => {
      if (selectedTokens.length !== 4) return;

      const sequence = selectedTokens.map(item => item.num);

      if (typeof IPL !== "undefined" && IPL.showLoading) {
        await IPL.showLoading("VALIDATING SEQUENCE...", 600);
      }

      try {
        const res = await fetch("/level/5/verify-sequence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sequence })
        });
        const data = await res.json();

        if (data.ok && data.redirect) {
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
          // Flip back / reset on failure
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