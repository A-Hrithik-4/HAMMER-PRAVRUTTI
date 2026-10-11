/* Level 2 Submission Handler */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("level-submit-form");
  const input = document.getElementById("answer-input");

  if (form && input) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const answer = input.value.trim();
      if (!answer) return;

      // Submit via level answer route /level/2/<answer>
      window.location.href = `/level/2/${encodeURIComponent(answer)}`;
    });
  }

  if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
    IPL.startStatusPolling();
  }
});
