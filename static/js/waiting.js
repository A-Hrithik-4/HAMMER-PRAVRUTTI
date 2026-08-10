/* Waiting Room — polls until host starts the event */

async function pollStart() {
  try {
    const res = await fetch("/api/waiting-status");
    const data = await res.json();
    if (data.started) {
      document.getElementById("status-text").textContent = "Mission authorized. Entering Level 0…";
      await IPL.showLoading("AUTHENTICATING...", 900);
      window.location.href = "/level/0";
    }
  } catch (e) { /* ignore */ }
}
pollStart();
setInterval(pollStart, 2000);
