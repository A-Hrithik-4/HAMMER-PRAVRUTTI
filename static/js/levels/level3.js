/* Level 3 — The Selection Cipher JavaScript Logic */

document.addEventListener("DOMContentLoaded", () => {
  const q14Form = document.getElementById("q14-form");
  const q14Input = document.getElementById("q14-input");
  const shiftBox = document.getElementById("shift-reveal-box");

  const matrixChars = document.querySelectorAll(".matrix-char.target");
  const seqBox = document.getElementById("exposed-sequence-box");

  const navForm = document.getElementById("l3-nav-form");
  const passkeyInput = document.getElementById("l3-passkey-input");

  // Step 1: Verify Q14 answer
  if (q14Form && q14Input) {
    q14Form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const val = q14Input.value.trim();
      if (!val) return;

      try {
        const res = await fetch("/level/3/verify-step", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ step_id: "q14", answer: val })
        });
        const data = await res.json();

        if (data.ok) {
          shiftBox.style.display = "block";
          if (typeof IPL !== "undefined" && IPL.showToast) {
            IPL.showToast("CORRECT: Caesar shift calibration unsealed!", "success");
          }
        } else {
          if (typeof IPL !== "undefined" && IPL.showToast) {
            IPL.showToast("INCORRECT: Double-digit batsmen count incorrect.", "error");
          }
        }
      } catch (err) {
        if (typeof IPL !== "undefined" && IPL.showToast) {
          IPL.showToast("Communication error. Please retry.", "error");
        }
      }
    });
  }

  // Step 2: Detect Select-All Shortcut (Ctrl+A or Cmd+A)
  function illuminateCipherStream() {
    matrixChars.forEach((el) => {
      el.classList.add("illuminated");
    });
    if (seqBox) {
      seqBox.style.display = "flex";
    }
  }

  document.addEventListener("keydown", (e) => {
    const isCtrlOrCmd = e.ctrlKey || e.metaKey;
    const isA = e.key === "a" || e.key === "A" || e.code === "KeyA";

    // If typing inside an input field, let normal input selection happen
    if (document.activeElement && (document.activeElement.tagName === "INPUT" || document.activeElement.tagName === "TEXTAREA")) {
      return;
    }

    if (isCtrlOrCmd && isA) {
      illuminateCipherStream();
    }
  });

  // Also illuminate if user selects text anywhere in the letter matrix
  document.addEventListener("selectionchange", () => {
    const selection = window.getSelection();
    if (selection && selection.toString().length > 10) {
      illuminateCipherStream();
    }
  });

  // Step 3: Plaintext passkey submission to URL /level/3/<passkey>
  if (navForm && passkeyInput) {
    navForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const pass = passkeyInput.value.trim();
      if (!pass) return;
      window.location.href = `/level/3/${encodeURIComponent(pass)}`;
    });
  }

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
