/* Level 3 — Passcode Authentication & Dynamic Dossier Reveal Logic */

document.getElementById("unlock-btn").addEventListener("click", handleUnlock);
document.getElementById("passcode-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleUnlock();
});

const DOSSIER_HTML = `
  <div class="card-title text-center">Dossier #185</div>
  <h2 class="dossier-name">Virat Kohli</h2>
  <p class="mt-8 dossier-stat"><strong>113 (50)</strong> — 12 Fours · 8 Sixes</p>
  <p class="text-secondary mt-8">Rain-shortened match.</p>

  <div class="mt-24 dossier-question-box">
    <p class="question-header">FINAL QUESTION</p>
    <p class="question-body mt-8">How many overs per side was this match reduced to?</p>
  </div>
`;

async function handleUnlock() {
  const input = document.getElementById("passcode-input");
  const val = input.value.trim();

  try {
    const res = await fetch("/level/3/verify-step", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step_id: "passcode", answer: val }),
    });
    const data = await res.json();

    if (data.ok) {
      if (window.IPL && typeof IPL.showLoading === "function") {
        await IPL.showLoading("DECRYPTING DOSSIER...", 1200);
        IPL.showPopup({ 
          type: "success", 
          title: "ACCESS GRANTED", 
          body: "Identity verified. Dossier decrypted.", 
          autoDismissMs: 1400 
        });
      }

      // Populate and unblur the dossier card on the right
      const dossierContent = document.getElementById("dossier-content");
      if (dossierContent) {
        dossierContent.innerHTML = DOSSIER_HTML;
      }

      const dossierCard = document.getElementById("dossier-card");
      if (dossierCard) {
        dossierCard.classList.remove("locked-card");
        dossierCard.classList.add("unlocked-card");
      }

      // Lock and disable passcode input once unlocked
      input.disabled = true;
      const unlockBtn = document.getElementById("unlock-btn");
      if (unlockBtn) {
        unlockBtn.disabled = true;
        unlockBtn.innerHTML = `<i data-lucide="check-circle"></i> AUTHENTICATED`;
      }
      
      if (window.lucide) lucide.createIcons();

    } else {
      input.classList.add("error");
      if (window.IPL && typeof IPL.showToast === "function") {
        IPL.showToast("Access Denied: Invalid Passcode", "error");
      } else {
        alert("Access Denied: Incorrect Passcode");
      }
      setTimeout(() => input.classList.remove("error"), 400);
    }
  } catch (err) {
    if (window.IPL && typeof IPL.showToast === "function") {
      IPL.showToast("System Error: Failed to reach verification service", "error");
    }
  }
}

if (window.IPL && typeof IPL.startStatusPolling === "function") {
  IPL.startStatusPolling();
}
