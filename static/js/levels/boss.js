/* Final Boss Encounter Submission Handler */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("boss-form");
  const input = document.getElementById("boss-answer-input");

  if (form && input) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const answer = input.value.trim();
      if (!answer) return;

      if (typeof IPL !== "undefined" && IPL.showLoading) {
        await IPL.showLoading("VERIFYING CORE OVERRIDE...", 700);
      }

      try {
        const res = await fetch("/level/boss/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answer })
        });

        const data = await res.json();
        if (data.ok && data.redirect) {
          window.location.href = data.redirect;
        } else {
          if (typeof IPL !== "undefined" && IPL.showToast) {
            IPL.showToast("OVERRIDE REJECTED: Invalid override key.", "error");
          } else {
            alert("OVERRIDE REJECTED: Invalid override key.");
          }
        }
      } catch (err) {
        if (typeof IPL !== "undefined" && IPL.showToast) {
          IPL.showToast("Connection to mainframe failed. Retrying...", "error");
        }
      }
    });
  }

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
