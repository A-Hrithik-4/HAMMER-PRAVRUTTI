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
    document.getElementById("archive-alert").classList.add("active");
    inputs.forEach((el) => { el.value = ""; });
    IPL.showToast("Archive reset. All fields cleared.", "error");
  }
});

IPL.startStatusPolling();
