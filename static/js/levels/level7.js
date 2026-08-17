/* Level 7 — Champions Archive (Final Level) */

document.getElementById("verify-btn").addEventListener("click", async () => {
  const inputs = document.querySelectorAll(".archive-input");
  const payload = {};
  inputs.forEach((el) => { payload[el.dataset.year] = el.value; });

  await IPL.showLoading("VERIFYING ARCHIVE...", 1200);

  const res = await fetch("/level/7/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();

  if (data.ok) {
    window.location.href = data.redirect;
  } else {
    IPL.showToast("Data integrity check failed. Resetting clearance to Level 1...", "error", 2000);
    setTimeout(() => {
      window.location.href = data.redirect || "/level/1";
    }, 600);
  }
});

IPL.startStatusPolling();
