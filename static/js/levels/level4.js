/* Level 4 — The Distortion Protocol JavaScript Logic */

document.addEventListener("DOMContentLoaded", () => {
  const openModalBtn = document.getElementById("btn-open-braille-chart");
  const closeModalBtn = document.getElementById("btn-close-braille-modal");
  const modal = document.getElementById("braille-modal");

  const form = document.getElementById("l4-nav-form");
  const passkeyInput = document.getElementById("l4-passkey-input");

  // Modal open/close handlers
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

  // Passkey submission to URL /level/4/<passkey>
  if (form && passkeyInput) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = passkeyInput.value.trim();
      if (!val) return;
      window.location.href = `/level/4/${encodeURIComponent(val)}`;
    });
  }

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
