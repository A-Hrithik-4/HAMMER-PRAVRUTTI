/* Level 6 — Distress Frequency */

document.getElementById("answer-submit").addEventListener("click", submitAnswerNow);
document.getElementById("answer-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") submitAnswerNow();
});

function submitAnswerNow() {
  const val = document.getElementById("answer-input").value;
  IPL.submitAnswer(window.location.pathname, val);
}

IPL.startStatusPolling();
