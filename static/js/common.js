/*
 * common.js
 * Shared UI plumbing used on every page: popups, toasts, loading overlay,
 * and the pause/freeze status poller.
 */

const IPL = (() => {
  const popupContainer = () => document.getElementById("popup-container");
  const toastContainer = () => document.getElementById("toast-container");
  const loadingOverlay = () => document.getElementById("loading-overlay");

  const ICONS = {
    success: "check-circle",
    error: "x-circle",
    warning: "alert-triangle",
    info: "info",
  };

  /* ------------------------------- Popup ------------------------------- */
  function showPopup({
    type = "info",
    title = "",
    body = "",
    actionLabel = null,
    onAction = null,
    showCloseBtn = true,
    autoDismissMs = null
  }) {
    const container = popupContainer();
    if (!container) return;

    container.innerHTML = `
      <div class="popup-backdrop"></div>
      <div class="popup ${type}" role="dialog" aria-modal="true">
        ${
          showCloseBtn
            ? `<button class="popup-close-btn" id="popup-close-x" aria-label="Close">&times;</button>`
            : ""
        }
        <div class="popup-icon"><i data-lucide="${ICONS[type] || "info"}"></i></div>
        <div class="popup-title">${title}</div>
        <div class="popup-body">${body}</div>
        <div class="popup-actions">
          ${
            actionLabel
              ? `<button class="btn btn-primary" id="popup-action-btn">${actionLabel}</button>`
              : ""
          }
        </div>
      </div>
    `;
    container.classList.add("active");

    if (window.lucide) window.lucide.createIcons();

    // Close button (X) click listener
    if (showCloseBtn) {
      const closeBtn = document.getElementById("popup-close-x");
      if (closeBtn) closeBtn.addEventListener("click", closePopup);
    }

    // Modal Action Button Listener
    if (actionLabel) {
      const actionBtn = document.getElementById("popup-action-btn");
      if (actionBtn) {
        actionBtn.addEventListener("click", () => {
          closePopup();
          if (onAction) onAction();
        });
      }
    }

    // Keyboard ESC closes popup
    document.addEventListener("keydown", escCloseHandler);

    if (autoDismissMs) {
      setTimeout(() => closePopup(), autoDismissMs);
    }
  }

  function escCloseHandler(e) {
    if (e.key === "Escape") {
      closePopup();
    }
  }

  function closePopup() {
    const container = popupContainer();
    if (!container) return;
    const popup = container.querySelector(".popup");
    const backdrop = container.querySelector(".popup-backdrop");
    if (popup) popup.classList.add("fade-out");
    if (backdrop) backdrop.classList.add("fade-out");
    document.removeEventListener("keydown", escCloseHandler);
    setTimeout(() => {
      container.classList.remove("active");
      container.innerHTML = "";
    }, 200);
  }

  /* ------------------------------- Toast -------------------------------- */
  function showToast(message, type = "info", duration = 3000) {
    const container = toastContainer();
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add("fade-out");
      setTimeout(() => toast.remove(), 200);
    }, duration);
  }

  /* --------------------------- Loading overlay --------------------------- */
  function showLoading(label = "AUTHENTICATING...", duration = 800) {
    return new Promise((resolve) => {
      const overlay = loadingOverlay();
      if (!overlay) {
        resolve();
        return;
      }
      overlay.innerHTML = `
        <div class="loading-label">${label}</div>
        <div class="loading-bar"><div class="loading-bar-fill" id="loading-fill"></div></div>
      `;
      overlay.classList.add("active");
      requestAnimationFrame(() => {
        const fill = document.getElementById("loading-fill");
        if (fill) fill.style.width = "100%";
      });
      setTimeout(() => {
        overlay.classList.remove("active");
        resolve();
      }, duration);
    });
  }

  /* ----------------------- Pause / Freeze polling ------------------------- */
  function startStatusPolling({ intervalMs = 3000 } = {}) {
    const pauseOverlay = document.getElementById("pause-overlay");
    const frozenOverlay = document.getElementById("frozen-overlay");

    async function poll() {
      try {
        const res = await fetch("/api/team-status");
        if (!res.ok) return;
        const data = await res.json();

        if (pauseOverlay)
          pauseOverlay.classList.toggle("active", data.paused && !data.frozen);
        if (frozenOverlay) frozenOverlay.classList.toggle("active", data.frozen);

        if (data.completed && !window.location.pathname.startsWith("/victory")) {
          window.location.href = "/victory";
        }
      } catch (err) {
        /* silent network poll */
      }
    }

    poll();
    setInterval(poll, intervalMs);
  }

  /* --------------------------- URL bar helper ----------------------------- */
  function submitAnswer(currentPath, rawAnswer) {
    const clean = rawAnswer.trim();
    if (!clean) return;
    const base = currentPath.replace(/\/+$/, "");
    window.location.href = `${base}/${encodeURIComponent(clean)}`;
  }

  return {
    showPopup,
    closePopup,
    showToast,
    showLoading,
    startStatusPolling,
    submitAnswer,
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  if (window.lucide) window.lucide.createIcons();
});
