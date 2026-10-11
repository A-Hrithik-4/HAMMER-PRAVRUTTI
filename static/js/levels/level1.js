/* Level 1 — Draggable Layer & Pointer Events */

document.addEventListener("DOMContentLoaded", () => {
  const overlay = document.getElementById("drag-overlay");
  const stage = document.querySelector(".level1-stage");

  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let currentTranslateX = 0;
  let currentTranslateY = 0;

  if (overlay && stage) {
    overlay.addEventListener("pointerdown", (e) => {
      isDragging = true;
      overlay.classList.add("dragging");
      overlay.setPointerCapture(e.pointerId);

      startX = e.clientX - currentTranslateX;
      startY = e.clientY - currentTranslateY;
    });

    overlay.addEventListener("pointermove", (e) => {
      if (!isDragging) return;

      currentTranslateX = e.clientX - startX;
      currentTranslateY = e.clientY - startY;

      overlay.style.transform = `translate3d(${currentTranslateX}px, ${currentTranslateY}px, 0)`;
    });

    const endDrag = (e) => {
      if (!isDragging) return;
      isDragging = false;
      overlay.classList.remove("dragging");
      try {
        overlay.releasePointerCapture(e.pointerId);
      } catch (err) {
        /* ignore */
      }
    };

    overlay.addEventListener("pointerup", endDrag);
    overlay.addEventListener("pointercancel", endDrag);
  }

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
