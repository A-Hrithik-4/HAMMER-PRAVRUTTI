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

/* --------------------------------------------------------------------------
   ANTI-INSPECTION & DEVTOOLS GUARD
   Protects all levels from inspection except Level 4 (where inspection is required).
   -------------------------------------------------------------------------- */
(function initAntiInspection() {
  const currentPath = window.location.pathname.replace(/\/+$/, "").toLowerCase();

  // Exemption: Level 2 and Level 4 allow inspecting source code / DevTools (Level 3 is strictly blocked)
  if (
    currentPath === "/level/2" ||
    currentPath.startsWith("/level/2/") ||
    currentPath === "/level/4" ||
    currentPath.startsWith("/level/4/")
  ) {
    return;
  }

  // Prevent Right-Click Context Menu
  document.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    return false;
  }, false);

  // Block DevTools & Source Inspection Keyboard Shortcuts
  document.addEventListener("keydown", (e) => {
    const isMac = navigator.platform.toUpperCase().indexOf("MAC") >= 0;
    const ctrlOrCmd = isMac ? e.metaKey : e.ctrlKey;
    const altOrOpt = e.altKey;
    const shift = e.shiftKey;
    const key = e.key ? e.key.toLowerCase() : "";
    const code = e.keyCode || e.which;

    // F12 Key
    if (key === "f12" || code === 123) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }

    // Ctrl+Shift+I / Cmd+Option+I (Inspect Element / DevTools)
    if ((ctrlOrCmd && shift && key === "i") || (ctrlOrCmd && altOrOpt && key === "i") || (ctrlOrCmd && shift && code === 73)) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }

    // Ctrl+Shift+J / Cmd+Option+J (Console Terminal)
    if ((ctrlOrCmd && shift && key === "j") || (ctrlOrCmd && altOrOpt && key === "j") || (ctrlOrCmd && shift && code === 74)) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }

    // Ctrl+Shift+C / Cmd+Option+C (Inspect Element Selector)
    if ((ctrlOrCmd && shift && key === "c") || (ctrlOrCmd && altOrOpt && key === "c") || (ctrlOrCmd && shift && code === 67)) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }

    // Ctrl+U / Cmd+Option+U (View Page Source)
    if ((ctrlOrCmd && key === "u") || (ctrlOrCmd && altOrOpt && key === "u") || (ctrlOrCmd && code === 85)) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }

    // Ctrl+S / Cmd+S (Save Page HTML)
    if ((ctrlOrCmd && key === "s") || (ctrlOrCmd && code === 83)) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
  }, true);

  // Periodically clear console logs on protected pages
  setInterval(() => {
    if (window.console && typeof window.console.clear === "function") {
      try { window.console.clear(); } catch(err) {}
    }
  }, 2000);
})();

