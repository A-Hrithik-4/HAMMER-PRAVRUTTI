/* Level 4 — Intercept Verification & Frequency Selector Logic */

document.getElementById("q1-btn").addEventListener("click", verifyQ1);

document.getElementById("q1-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    verifyQ1();
  }
});

document.getElementById("q2-btn").addEventListener("click", verifyQ2);

document.getElementById("q2-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    verifyQ2();
  }
});

async function verifyQ1() {
  const input = document.getElementById("q1-input");
  const btn = document.getElementById("q1-btn");

  if (!input || !btn || input.disabled) return;

  const val = input.value.trim();

  if (!val) {
    triggerError(input);
    return;
  }

  btn.disabled = true;

  try {
    const res = await fetch("/level/5/verify-step", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        step_id: "q1",
        answer: val,
      }),
    });

    const data = await res.json();

    if (data.ok) {
  markVerified(input, btn);
  unlockCipherCard("cipher-card-1");

  if (window.IPL && typeof IPL.showToast === "function") {
    IPL.showToast(
      "Question 1 Verified. Generating frequency shift...",
      "success"
    );
  }

  runFrequencySelector(1, "+4", "SD-3OPHA");
  return;
}

    if (data.reason === "q1_penalty") {
      handlePenalty(input, btn, data.redirect || "/level/1");
      return;
    }

    btn.disabled = false;
    triggerError(input);
  } catch (err) {
    btn.disabled = false;
    triggerError(input);
  }
}

async function verifyQ2() {
  const input = document.getElementById("q2-input");
  const btn = document.getElementById("q2-btn");

  if (!input || !btn || input.disabled) return;

  const val = input.value.trim();

  if (!val) {
    triggerError(input);
    return;
  }

  btn.disabled = true;

  try {
    const res = await fetch("/level/5/verify-step", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        step_id: "q2",
        answer: val,
      }),
    });

    const data = await res.json();

    if (data.ok) {
  markVerified(input, btn);
  unlockCipherCard("cipher-card-2");

  if (window.IPL && typeof IPL.showToast === "function") {
    IPL.showToast(
      "Question 2 Verified. Generating frequency shift...",
      "success"
    );
  }

  runFrequencySelector(2, "-8", "BPI(15)I");
  return;
}

    if (data.reason === "q2_penalty") {
      handlePenalty(input, btn, data.redirect || "/level/1");
      return;
    }

    btn.disabled = false;
    triggerError(input);
  } catch (err) {
    btn.disabled = false;
    triggerError(input);
  }
}

function markVerified(input, btn) {
  input.disabled = true;
  btn.disabled = true;

  btn.innerHTML = `
    <i data-lucide="check-circle"></i>
    VERIFIED
  `;

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function unlockCipherCard(cardId) {
  const card = document.getElementById(cardId);

  if (!card) return;

  card.classList.remove("locked-card");
  card.classList.add("unlocked-card");
}

function handlePenalty(input, btn, redirectTo) {
  input.disabled = true;

  if (btn) {
    btn.disabled = true;
  }

  if (window.IPL && typeof IPL.showPopup === "function") {
    IPL.showPopup({
      type: "error",
      title: "INTERCEPT COMPROMISED",
      body: "Incorrect answer. Your terminal has been flagged and reset to Level 1.",
      autoDismissMs: 2200,
    });
  } else if (window.IPL && typeof IPL.showToast === "function") {
    IPL.showToast(
      "Incorrect answer. Terminal reset to Level 1.",
      "error"
    );
  }

  setTimeout(() => {
    window.location.href = redirectTo;
  }, 2200);
}

function runFrequencySelector(blockNum, finalFreq, transmissionWord) {
  const display = document.getElementById(`freq-display-${blockNum}`);

  if (!display) return;

  const values = [
    "+5",
    "-2",
    "+7",
    "-3",
    "+11",
    "-8",
    "+2",
    "-5",
    "-1",
  ];

  let step = 0;

  display.classList.remove("locked");

  const interval = setInterval(() => {
    display.textContent = values[step % values.length];
    step++;

    if (step > 11) {
      clearInterval(interval);

      display.textContent = finalFreq;
      display.classList.add("locked");

      setTimeout(() => {
        const transWrap = document.getElementById(`trans-wrap-${blockNum}`);
        const transText = document.getElementById(`trans-text-${blockNum}`);

        if (!transWrap || !transText) return;

        transText.textContent = transmissionWord;
        transWrap.style.display = "block";
      }, 350);
    }
  }, 120);
}

function triggerError(input) {
  if (!input) return;

  input.classList.remove("error");

  void input.offsetWidth;

  input.classList.add("error");

  if (window.IPL && typeof IPL.showToast === "function") {
    IPL.showToast(
      "Verification Failed: Incorrect Answer",
      "error"
    );
  } else if (window.IPL && typeof IPL.showPopup === "function") {
    IPL.showPopup({
      type: "error",
      title: "VERIFICATION FAILED",
      body: "Incorrect answer. Access denied.",
      autoDismissMs: 1500,
    });
  }

  setTimeout(() => {
    input.classList.remove("error");
  }, 350);
}

if (
  window.IPL &&
  typeof IPL.startStatusPolling === "function"
) {
  IPL.startStatusPolling();
}