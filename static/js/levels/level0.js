/* Level 0 — The Common Sense Protocol Script */

const RESPONSES = {
  a: {
    type: "info",
    title: "Namaskar Mitron",
    body: `
      <div style="text-align: center;">
        <img class="meme-image-placeholder" src="" alt="PM Narendra Modi Image Placeholder">
        <p style="margin-top: 10px; font-weight: 600; color: #fff;">Namaskar Mitron!</p>
        <p style="color: #94a3b8; font-size: 13px;">Give me some rest — 3 terms in a row and you already want a 4th?</p>
      </div>
    `,
  },
  b: {
    type: "info",
    title: "TVK Protocol!",
    body: `
      <div style="text-align: center;">
        <img class="meme-image-placeholder" src="" alt="Thalapathy Vijay Image Placeholder">
        <p style="margin-top: 10px; font-weight: 600; color: #fff;">Nanba... Wait for 2026 assembly elections first!</p>
        <p style="color: #facc15; font-size: 18px;">🔥🔥🔥🔥🔥🔥🔥🔥</p>
      </div>
    `,
  },
  c: {
    type: "info",
    title: "Wrong Pitch",
    body: `
      <div style="text-align: center;">
        <img class="meme-image-placeholder" src="" alt="Virat Kohli Image Placeholder">
        <p style="margin-top: 10px; font-weight: 600; color: #fff;">Ben Stokes!</p>
        <p style="color: #94a3b8; font-size: 13px;">Prime Minister of India, not King of the London tube station!</p>
      </div>
    `,
  },
  d: {
    type: "warning",
    title: "Nice Try",
    body: `
      <div style="text-align: center;">
        <img class="meme-image-placeholder" src="" alt="Hrithik Meme Placeholder">
        <p style="margin-top: 10px; font-weight: 600; color: #fff;">Appreciate the love, but no.</p>
        <p style="color: #94a3b8; font-size: 13px;">Listen closely to the mentor's speech. The answer isn't in clicking buttons.</p>
      </div>
    `,
  },
};

document.addEventListener("DOMContentLoaded", () => {
  // Option buttons interaction
  document.querySelectorAll("[data-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const choice = btn.dataset.choice;
      const r = RESPONSES[choice];
      if (r && typeof IPL !== "undefined" && IPL.showPopup) {
        IPL.showPopup({
          type: r.type,
          title: r.title,
          body: r.body,
          showCloseBtn: true,
        });
      }
    });
  });

  // Keyboard shortcut listener:
  // Common Sense Kids -> CSK -> Chennai Super Kings -> Ctrl + Shift + K (or Cmd + Shift + K on Mac)
  let unlocked = false;

  async function triggerCSKUnlock() {
    if (unlocked) return;
    unlocked = true;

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
