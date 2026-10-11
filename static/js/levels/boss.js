/* Final Boss — Batch Verification Logic */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("boss-batch-form");
  const q1Input = document.getElementById("boss-q1");
  const q2Input = document.getElementById("boss-q2");
  const q3Input = document.getElementById("boss-q3");
  const q4Input = document.getElementById("boss-q4");

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const payload = {
        q1: q1Input.value.trim(),
        q2: q2Input.value.trim(),
        q3: q3Input.value.trim(),
        q4: q4Input.value.trim(),
      };

      if (!payload.q1 || !payload.q2 || !payload.q3 || !payload.q4) {
        if (typeof IPL !== "undefined" && IPL.showToast) {
          IPL.showToast("All 4 credentials must be provided before submission.", "warning");
        }
        return;
      }

      if (typeof IPL !== "undefined" && IPL.showLoading) {
        await IPL.showLoading("VERIFYING MAINFRAME PAYLOAD...", 800);
      }

      try {
        const res = await fetch("/level/boss/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (data.redirect) {
          window.location.href = data.redirect;
        } else {
          window.location.href = "/fake-victory";
        }
      } catch (err) {
        if (typeof IPL !== "undefined" && IPL.showToast) {
          IPL.showToast("Connection to central mainframe timed out.", "error");
        }
      }
    });
  }

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
