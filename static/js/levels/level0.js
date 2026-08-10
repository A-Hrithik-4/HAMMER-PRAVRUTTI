/* Level 0 — Stay Alert (Onboarding) */

const RESPONSES = {
  a: {
    type: "info",
    title: "😮‍💨 Seriously",
    body: "Give the man some rest — 3 terms in a row and you want a 4th?",
  },
  b: {
    type: "info",
    title: "TVK!",
    body: `
      <div style="text-align: center;">
        <img src="/static/images/thalapathy.png" alt="Thalapathy Vijay" style="width: 100%; max-width: 280px; border-radius: 8px; margin-bottom: 12px; border: 1px solid var(--border);">
        <p>Ohhhh Ohhhhhh ! Thalapathy Fan........but not the PM yet 😂</p>
      </div>
    `,
  },
  c: {
    type: "info",
    title: "Wrong Pitch",
    body: "Prime Minister of India, not the United Kingdom.",
  },
  d: {
    type: "success",
    title: "Correct Instinct",
    body: "Yes. Obviously. Remember my name, Hrithik. 😂\n\nOkay, okay… I'm kidding. 😂\nBut remember the name.\n\nMore importantly — pay attention.\nThe answer was sitting in plain sight.\nSometimes the obvious-looking thing is just a distraction.\nAnd sometimes, the ordinary-looking thing is exactly what you're looking for.\n\nStay alert, Analyst.",
  },
};

document.querySelectorAll("[data-choice]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const choice = btn.dataset.choice;
    const r = RESPONSES[choice];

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
  });
});

async function handleBeginMission() {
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
