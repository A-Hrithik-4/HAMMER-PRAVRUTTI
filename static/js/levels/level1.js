/* Level 1 — Program Output Verification, Binary Conversion & Decision Tree Revealer */

// Step 1: Code Output Verification
document.getElementById("output-btn").addEventListener("click", verifyCodeOutput);
document.getElementById("output-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") verifyCodeOutput();
});

// Step 2: Binary Conversion Gate Verification
document.getElementById("binary-btn").addEventListener("click", verifyBinaryOutput);
document.getElementById("binary-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") verifyBinaryOutput();
});

async function verifyCodeOutput() {
  const input = document.getElementById("output-input");
  const val = input.value.trim();

  try {
    const res = await fetch("/level/1/verify-step", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step_id: "output", answer: val }),
    });
    const data = await res.json();

    if (data.ok) {
      input.disabled = true;
      const btn = document.getElementById("output-btn");
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="check-circle"></i> EXECUTED`;

      const status = document.getElementById("prog-status");
      status.textContent = "VERIFIED";
      status.classList.add("success");

      if (window.IPL && typeof IPL.showLoading === "function") {
        await IPL.showLoading("EXECUTING ALGORITHM & ANALYZING OUTPUT...", 700);
        if (typeof IPL.showToast === "function") {
          IPL.showToast("Binary sequence output detected.", "warning");
        }
      }

      // Reveal Step 2: Binary Conversion Gate
      const binaryCard = document.getElementById("binary-card");
      binaryCard.style.display = "block";
      binaryCard.scrollIntoView({ behavior: "smooth", block: "start" });

      if (window.lucide) lucide.createIcons();
    } else {
      triggerError(input, "EXECUTION FAILURE: Incorrect algorithm output");
    }
  } catch (err) {
    triggerError(input, "SYSTEM ERROR: Failed to reach verification service");
  }
}

async function verifyBinaryOutput() {
  const input = document.getElementById("binary-input");
  const val = input.value.trim();

  try {
    const res = await fetch("/level/1/verify-step", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step_id: "binary", answer: val }),
    });
    const data = await res.json();

    if (data.ok) {
      input.disabled = true;
      const btn = document.getElementById("binary-btn");
      btn.disabled = true;
      btn.innerHTML = `<i data-lucide="check-circle"></i> CIPHER OVERRIDDEN`;

      const status = document.getElementById("binary-status");
      status.textContent = "OVERRIDDEN";
      status.classList.remove("warning");
      status.classList.add("success");

      if (window.IPL && typeof IPL.showLoading === "function") {
        await IPL.showLoading("DECRYPTING NEURAL MATRIX...", 800);
        if (typeof IPL.showToast === "function") {
          IPL.showToast("Binary cipher overridden. Decision Tree revealed.", "success");
        }
      }

      // Reveal Step 3: Decision Tree Matrix
      const treeCard = document.getElementById("tree-card");
      treeCard.style.display = "block";
      treeCard.scrollIntoView({ behavior: "smooth", block: "start" });

      if (window.lucide) lucide.createIcons();
    } else {
      triggerError(input, "CIPHER DENIED: Incorrect Base-10 value");
    }
  } catch (err) {
    triggerError(input, "SYSTEM ERROR: Failed to reach verification service");
  }
}

function triggerError(input, msg) {
  input.classList.add("error");
  if (window.IPL && typeof IPL.showToast === "function") {
    IPL.showToast(msg, "error");
  }
  setTimeout(() => input.classList.remove("error"), 350);
}

if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
  IPL.startStatusPolling();
}
