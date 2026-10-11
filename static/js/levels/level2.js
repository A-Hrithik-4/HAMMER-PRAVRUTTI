/* Level 2 — clues-are-not-here.html Logic */

document.addEventListener("DOMContentLoaded", () => {
  const triggerBtn = document.getElementById("decoy-trigger-btn");
  const alertBox = document.getElementById("decoy-alert-box");

  if (triggerBtn && alertBox) {
    triggerBtn.addEventListener("click", () => {
      alertBox.style.display = "flex";
      triggerBtn.classList.add("shake-btn");
      setTimeout(() => triggerBtn.classList.remove("shake-btn"), 400);
    });
  }

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
