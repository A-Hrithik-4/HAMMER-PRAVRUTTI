/* Level 2 — System Diagnostics & URL Query Route Handling */

// Retain native browser Ctrl+A / Cmd+A functionality without calling preventDefault()
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
    const hint = document.getElementById("reveal-hint");
    if (hint) {
      hint.style.opacity = "0.3";
    }
  }
});

/**
 * URL Route Submission Engine
 * Evaluates answer parameters directly passed in the browser URL bar.
 * Examples:
 *   /level2?answer=9JS0...
 *   /level2?candidate=9JS0...
 */
(function handleUrlSubmission() {
  const urlParams = new URLSearchParams(window.location.search);
  const submittedKey = urlParams.get("answer") || urlParams.get("candidate") || urlParams.get("key");

  if (submittedKey && typeof IPL !== "undefined" && IPL.submitAnswer) {
    IPL.submitAnswer(window.location.pathname, submittedKey.trim());
  }
})();

if (typeof IPL !== "undefined" && IPL.startStatusPolling) {
  IPL.startStatusPolling();
}
