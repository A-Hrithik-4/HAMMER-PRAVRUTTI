/* Level 4 — Intercept Verification & Frequency Selector Logic */

// Question 1 Handler
document.getElementById("q1-btn").addEventListener("click", () => verifyQ1());
document.getElementById("q1-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") verifyQ1();
});

// Question 2 Handler
document.getElementById("q2-btn").addEventListener("click", () => verifyQ2());
document.getElementById("q2-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") verifyQ2();
});

async function verifyQ1() {
  const input = document.getElementById("q1-input");
  const val = input.value.trim();

  try {
    const res = await fetch("/level/4/verify-step", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step_id: "q1", answer: val }),
    });
    const data = await res.json();

    if (data.ok) {
      input.disabled = true;
      const btn = document.getElementById("q1-btn");
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="check-circle"></i> VERIFIED`;

      // Unlock Block 2 Card
      const cipherCard1 = document.getElementById("cipher-card-1");
      cipherCard1.classList.remove("locked-card");
      cipherCard1.classList.add("unlocked-card");

      if (window.IPL && typeof IPL.showToast === "function") {
        IPL.showToast("Question 1 Verified. Generating frequency shift...", "success");
      }

      runFrequencySelector(1, "+4", "SD-3OPHA");
    } else if (data.reason === "q1_penalty") {
      handleQ1Penalty(input, data.redirect || "/level/1");
    } else {
      triggerError(input);
    }
  } catch (err) {
    triggerError(input);
  }
}

// Q1 is a plain numeric answer, so without a penalty a team could just keep
// guessing numbers until one lands. A wrong answer demotes the team to
// Level 1 server-side (see verify_level_step in app.py); this just reflects
// that in the UI and sends them to wherever the server says to go.
function handleQ1Penalty(input, redirectTo) {
  input.disabled = true;
  const btn = document.getElementById("q1-btn");
  if (btn) btn.disabled = true;

  if (window.IPL && typeof IPL.showPopup === "function") {
    IPL.showPopup({
      type: "error",
      title: "INTERCEPT COMPROMISED",
      body: "Incorrect answer. Your terminal has been flagged and reset to Level 1.",
      autoDismissMs: 2200,
    });
  }

  setTimeout(() => {
    window.location.href = redirectTo;
  }, 2200);
}

async function verifyQ2() {
  const input = document.getElementById("q2-input");
  const val = input.value.trim();

  try {
    const res = await fetch("/level/4/verify-step", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step_id: "q2", answer: val }),
    });
    const data = await res.json();

    if (data.ok) {
      input.disabled = true;
      const btn = document.getElementById("q2-btn");
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="check-circle"></i> VERIFIED`;

      // Unlock Block 4 Card
      const cipherCard2 = document.getElementById("cipher-card-2");
      cipherCard2.classList.remove("locked-card");
      cipherCard2.classList.add("unlocked-card");

      if (window.IPL && typeof IPL.showToast === "function") {
        IPL.showToast("Question 2 Verified. Generating frequency shift...", "success");
      }

      runFrequencySelector(2, "-8", "BPI(15)I");
    } else {
      triggerError(input);
    }
  } catch (err) {
    triggerError(input);
  }
}

function runFrequencySelector(blockNum, finalFreq, transmissionWord) {
  const display = document.getElementById(`freq-display-${blockNum}`);
  const values = ["+5", "-2", "+7", "-3", "+11", "-8", "+2", "-5", "-1"];
  let step = 0;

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
        transText.textContent = transmissionWord;
        transWrap.style.display = "block";
      }, 350);
    }
  }, 120);
}

function triggerError(input) {
  input.classList.add("error");
  if (window.IPL && typeof IPL.showToast === "function") {
    IPL.showToast("Verification Failed: Incorrect Answer", "error");
  } else if (window.IPL && typeof IPL.showPopup === "function") {
    IPL.showPopup({ 
      type: "error", 
      title: "VERIFICATION FAILED", 
      body: "Incorrect answer. Access denied.", 
      autoDismissMs: 1500 
    });
  }
  setTimeout(() => input.classList.remove("error"), 350);
}

if (window.IPL && typeof IPL.startStatusPolling === "function") {
  IPL.startStatusPolling();
}
