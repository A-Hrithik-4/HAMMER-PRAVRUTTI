/* Level 0 — Stay Alert (Onboarding) */

const RESPONSES = {
  a: {
    type: "info",
    title: "Seriously",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/pmmodi.webp" alt="PM Narendra Modi" style="width: 100%; max-width: 280px; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p>Namaskar Mitron</p>
        <p>Give me some rest — 3 terms in a row and you want a 4th?</p>
      </div>
    `,
  },
  b: {
    type: "info",
    title: "TVK!",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/thalapathy.png" alt="Thalapathy Vijay" style="width: 100%; max-width: 280px; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p>🔥🔥🔥🔥🔥🔥🔥🔥</p>
      </div>
    `,
  },
  c: {
    type: "info",
    title: "Wrong Pitch",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/kohli.jpg" alt="Virat Kohli" style="width: 100%; max-width: 280px; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p>Prime Minister of India, not the United Kingdom.</p>
      </div>
    `,
  },
  d: {
    type: "success",
    title: "Correct Instinct",
    body: "Glad you remembered my name, Hrithik. 😂😂\n\nPay attention.\nSometimes the obvious-looking thing is just a distraction.\nAnd sometimes, the ordinary-looking thing is exactly what you're looking for.\n\nStay alert.",
  },
};

let tvkAudio = null;

function playTVKAudio() {
  if (!tvkAudio) {
    tvkAudio = new Audio("/static/audio/apdi_podu.mp3");
  }
  tvkAudio.currentTime = 0;
  tvkAudio.play().catch((err) => {
    console.log("Audio play deferred or prevented by browser policy:", err);
  });
}

function stopTVKAudio() {
  if (tvkAudio) {
    tvkAudio.pause();
    tvkAudio.currentTime = 0;
  }
}

document.querySelectorAll("[data-choice]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const choice = btn.dataset.choice;
    const r = RESPONSES[choice];

    if (choice === "b") {
      playTVKAudio();
    } else {
      stopTVKAudio();
    }

    if (choice === "d") {
      IPL.showPopup({
        type: r.type,
        title: r.title,
        body: r.body,
        actionLabel: "BEGIN MISSION",
        onAction: handleBeginMission,
        showCloseBtn: true,
      });
    } else {
      IPL.showPopup({
        type: r.type,
        title: r.title,
        body: r.body,
        showCloseBtn: true,
      });
    }

    // Attach listeners to stop audio when popup closes
    setTimeout(() => {
      const closeX = document.getElementById("popup-close-x");
      if (closeX) closeX.addEventListener("click", stopTVKAudio);

      const backdrop = document.querySelector(".popup-backdrop");
      if (backdrop) backdrop.addEventListener("click", stopTVKAudio);
    }, 50);
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    stopTVKAudio();
  }
});

async function handleBeginMission() {
  stopTVKAudio();
  await IPL.showLoading("AUTHENTICATING...", 800);

  try {
    const res = await fetch("/level/0/begin", {
      method: "POST",
    });

    const data = await res.json();

    if (data.ok && data.next) {
      window.location.href = data.next;
    }
  } catch (err) {
    IPL.showToast("Failed to begin mission. Please try again.", "error");
  }
}

if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
  IPL.startStatusPolling();
}
