/* Level 0 — The Common Sense Protocol Script */

const RESPONSES = {
  a: {
    type: "info",
    title: "Seriously",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/pmmodi.webp" alt="PM Narendra Modi" style="width: 100%; max-width: 280px; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p style="font-weight: 600; color: #fff; margin-bottom: 4px;">Namaskar Mitron</p>
        <p style="color: #94a3b8; font-size: 13px;">Give me some rest — 3 terms in a row and you want a 4th?</p>
      </div>
    `,
  },
  b: {
    type: "info",
    title: "TVK!",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/thalapathy.png" alt="Thalapathy Vijay" style="width: 100%; max-width: 280px; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p style="color: #facc15; font-size: 20px;">🔥🔥🔥🔥🔥🔥🔥🔥</p>
      </div>
    `,
  },
  c: {
    type: "info",
    title: "Wrong Pitch",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/kohli.jpg" alt="Virat Kohli" style="width: 100%; max-width: 280px; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p style="color: #94a3b8; font-size: 13px;">Prime Minister of India, not the United Kingdom.</p>
      </div>
    `,
  },
  d: {
  type: "info",
  title: "Prime Minister 🫡",
  body: `
    <div style="text-align:center;line-height:1.7;color:#cbd5e1;font-size:14px;">
      Your vote is recorded. Your cabinet position is under review. 💀

      <p>Unfortunately, the Election Commission has left the chat.</p>
      <p>Rule #1: Not everything deserves your attention.</p>
      <p>Rule #2: Sometimes, the obvious is a distraction.</p>
      <p style="color:#00ff66;font-weight:800;">
        Stay alert, future analyst. Your PM has important business to attend to. 🫡
      </p>
    </div>
  `,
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

document.addEventListener("DOMContentLoaded", () => {
  // Option buttons interaction
  document.querySelectorAll("[data-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const choice = btn.dataset.choice;
      const r = RESPONSES[choice];

      if (choice === "b") {
        playTVKAudio();
      } else {
        stopTVKAudio();
      }

      if (r && typeof IPL !== "undefined" && IPL.showPopup) {
        IPL.showPopup({
          type: r.type,
          title: r.title,
          body: r.body,
          showCloseBtn: true,
        });
      }

      // Stop audio if popup is closed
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

  // Keyboard shortcut listener:
  // Common Sense Kids -> CSK -> Chennai Super Kings -> Ctrl + Shift + K (or Cmd + Shift + K on Mac)
  let unlocked = false;

  async function triggerCSKUnlock() {
    if (unlocked) return;
    unlocked = true;
    stopTVKAudio();

    if (typeof IPL !== "undefined" && IPL.showLoading) {
      await IPL.showLoading("COMMON SENSE PROTOCOL VERIFIED... REDIRECTING", 800);
    }

    try {
      const res = await fetch("/level/0/begin", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      const data = await res.json();
      if (data.ok && data.next) {
        window.location.href = data.next;
      } else {
        window.location.href = "/level/1";
      }
    } catch (err) {
      window.location.href = "/level/1";
    }
  }

  document.addEventListener("keydown", (e) => {
    const isCtrlOrCmd = e.ctrlKey || e.metaKey;
    const isShift = e.shiftKey;
    const isK = e.key === "k" || e.key === "K" || e.code === "KeyK";

    if (isCtrlOrCmd && isShift && isK) {
      e.preventDefault();
      triggerCSKUnlock();
    }
  });

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
