/* Level 4 — The Vision Aid Protocol JavaScript Logic */

document.addEventListener("DOMContentLoaded", () => {
  const openModalBtn = document.getElementById("btn-open-braille-chart");
  const closeModalBtn = document.getElementById("btn-close-braille-modal");
  const modal = document.getElementById("braille-modal");

  const riddleInput = document.getElementById("riddle-input");
  const riddleBtn = document.getElementById("riddle-btn");
  const brailleCard = document.getElementById("braille-card");

  const form = document.getElementById("l4-nav-form");
  const passkeyInput = document.getElementById("l4-passkey-input");
  const submitBtn = document.getElementById("l4-submit-btn");

  // Explicitly ensure right-click is enabled for inspecting source code
  window.addEventListener("contextmenu", (e) => {
    // Allow default context menu so inspect element works seamlessly
    return true;
  }, true);

  // 1. Riddle Verification
  if (riddleBtn) {
    riddleBtn.addEventListener("click", verifyRiddle);
  }

  if (riddleInput) {
    riddleInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        verifyRiddle();
      }
    });
  }

  async function verifyRiddle() {
    if (!riddleInput || !riddleBtn || riddleInput.disabled) return;
    const val = riddleInput.value.trim();

    if (!val) {
      triggerError(riddleInput);
      return;
    }

    riddleBtn.disabled = true;

    try {
      const res = await fetch("/level/4/verify-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step_id: "riddle", answer: val }),
      });
      const data = await res.json();

      if (data.ok) {
        markRiddleVerified(riddleInput, riddleBtn);
        unlockBrailleCard();

        if (window.IPL && typeof IPL.showToast === "function") {
          IPL.showToast("Link verified! Optical transmission buffer unlocked.", "success");
        }
      } else {
        riddleBtn.disabled = false;
        triggerError(riddleInput);
      }
    } catch (err) {
      riddleBtn.disabled = false;
      triggerError(riddleInput);
    }
  }

  function markRiddleVerified(input, btn) {
    input.disabled = true;
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="check-circle"></i> LINK VERIFIED // UNLOCKED`;
    if (window.lucide) lucide.createIcons();
  }

  function unlockBrailleCard() {
    if (brailleCard) {
      brailleCard.classList.remove("locked-card");
      brailleCard.classList.add("unlocked-card");
    }
    const chartWrapper = document.getElementById("braille-chart-wrapper");
    if (chartWrapper) {
      chartWrapper.style.display = "flex";
      if (window.lucide) lucide.createIcons();
    }
    if (passkeyInput) passkeyInput.focus();
  }

  function triggerError(input) {
    if (!input) return;
    input.classList.remove("error");
    void input.offsetWidth; // trigger reflow
    input.classList.add("error");
    setTimeout(() => input.classList.remove("error"), 400);
  }

  // 2. Final Passkey Submission
  if (form) {
    form.addEventListener("submit", handlePasskeySubmit);
  }

  async function handlePasskeySubmit(e) {
    if (e) e.preventDefault();
    if (!passkeyInput) return;
    const val = passkeyInput.value.trim();
    if (!val) {
      triggerError(passkeyInput);
      return;
    }

    if (submitBtn) submitBtn.disabled = true;

    try {
      const res = await fetch("/level/4/verify-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step_id: "final", answer: val }),
      });
      const data = await res.json();

      if (data.ok && data.redirect) {
        window.location.href = data.redirect;
      } else {
        // Fallback: navigate directly via URL format /level/4/<passkey>
        window.location.href = `/level/4/${encodeURIComponent(val.toLowerCase().replace(/\s+/g, "_"))}`;
      }
    } catch (err) {
      window.location.href = `/level/4/${encodeURIComponent(val.toLowerCase().replace(/\s+/g, "_"))}`;
    }
  }

  // 3. Modal open/close handlers
  if (openModalBtn && modal) {
    openModalBtn.addEventListener("click", () => {
      modal.style.display = "flex";
    });
  }

  if (closeModalBtn && modal) {
    closeModalBtn.addEventListener("click", () => {
      modal.style.display = "none";
    });
  }

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        modal.style.display = "none";
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && modal.style.display === "flex") {
      modal.style.display = "none";
    }
  });

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
