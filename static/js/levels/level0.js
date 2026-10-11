/* Level 0 — Analyst Verification & Intake */

document.addEventListener("DOMContentLoaded", () => {
  const beginBtn = document.getElementById("btn-begin-mission");

  if (beginBtn) {
    beginBtn.addEventListener("click", async () => {
      if (typeof IPL !== "undefined" && IPL.showLoading) {
        await IPL.showLoading("INITIALIZING ACCESS PROTOCOLS...", 700);
      }

      try {
        const res = await fetch("/level/0/begin", {
          method: "POST",
          headers: { "Content-Type": "application/json" }
        });

        const data = await res.json();
        if (data.ok && data.next) {
          window.location.href = data.next;
        } else if (typeof IPL !== "undefined" && IPL.showToast) {
          IPL.showToast("Event not running or terminal frozen.", "error");
        }
      } catch (err) {
        if (typeof IPL !== "undefined" && IPL.showToast) {
          IPL.showToast("Connection failure. Retrying...", "error");
        }
      }
    });
  }

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
