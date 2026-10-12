/* Level 0 — The Common Sense Protocol Script */

const RESPONSES = {
  a: {
    type: "info",
    title: "Salman Khan 🦌",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/salman_khan.jpeg" alt="Salman Khan" style="width: 100%; max-width: 280px; max-height: 220px; object-fit: cover; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p style="font-weight: 700; color: #facc15; font-size: 15px; line-height: 1.5; margin: 0 0 4px;">“Dear HOD , dont make BHAI treat you like a deer ” 💀</p>
      </div>
    `,
  },
  b: {
    type: "info",
    title: "Darshan 🔒",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/darshan.jpeg" alt="Darshan" style="width: 100%; max-width: 280px; max-height: 220px; object-fit: cover; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p style="font-weight: 700; color: #facc15; font-size: 15px; line-height: 1.5; margin: 0 0 4px;">“Bunking was a small crime… bro brought jail-level experience to the meeting!” 😭</p>
      </div>
    `,
  },
  c: {
    type: "info",
    title: "Vijay Thalapathy 😎",
    audio: "/static/audio/thalapathy.mp3",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/thalapathy.jpg" alt="Vijay Thalapathy" style="width: 100%; max-width: 280px; max-height: 220px; object-fit: cover; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p style="font-weight: 700; color: #facc15; font-size: 16px; line-height: 1.5; margin: 0 0 4px;">“Vaathi Coming 🔥🔥”</p>
      </div>
    `,
  },
  d: {
    type: "info",
    title: "Mohanlal 😂",
    audio: "/static/audio/mohan_lal.mp3",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/mohan_lal.jpeg" alt="Mohanlal" style="width: 100%; max-width: 280px; max-height: 220px; object-fit: cover; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p style="font-weight: 700; color: #facc15; font-size: 16px; line-height: 1.5; margin: 0 0 4px;">“Eda mone, attendance thadaa!”</p>
      </div>
    `,
  },
};

let activeAudio = null;

function stopActiveAudio() {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
}

function playTrack(audioSrc) {
  stopActiveAudio();
  if (!audioSrc) return;
  activeAudio = new Audio(audioSrc);
  activeAudio.play().catch((err) => {
    console.log("Audio play deferred or prevented by browser policy:", err);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  // Option buttons interaction
  document.querySelectorAll("[data-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const choice = btn.dataset.choice;
      const r = RESPONSES[choice];

      // Audio only for Thalapathy (c) and Mohanlal (d)
      if (r && r.audio) {
        playTrack(r.audio);
      } else {
        stopActiveAudio();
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
        if (closeX) closeX.addEventListener("click", stopActiveAudio);

        const backdrop = document.querySelector(".popup-backdrop");
        if (backdrop) backdrop.addEventListener("click", stopActiveAudio);
      }, 50);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      stopActiveAudio();
    }
  });

  // Keyboard shortcut listener:
  // Common Sense Kids -> CSK -> Chennai Super Kings -> Ctrl + Shift + K (or Cmd + Shift + K on Mac)
  let unlocked = false;

  async function triggerCSKUnlock() {
    if (unlocked) return;
    unlocked = true;
    stopActiveAudio();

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
