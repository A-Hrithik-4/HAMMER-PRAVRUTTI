/*
 * leaderboard.js
 * Polls /api/leaderboard every 2 seconds and renders standings.
 * Ranking itself is decided entirely server-side.
 */

const lbBody = document.getElementById("lb-tbody");
const lbTimer = document.getElementById("lb-timer");

function formatTime(totalSeconds) {
  const s = Math.floor(totalSeconds % 60);
  const m = Math.floor((totalSeconds / 60) % 60);
  const h = Math.floor(totalSeconds / 3600);
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

function statusClass(status) {
  if (status === "completed") return "completed";
  if (status === "frozen") return "frozen";
  return "playing";
}

function levelLabel(level) {
  return level >= window.TOTAL_LEVELS && level > 0 ? "Finished" : `Level ${level}`;
}

async function refreshLeaderboard() {
  try {
    const res = await fetch("/api/leaderboard");
    if (!res.ok) return;
    const data = await res.json();

    lbTimer.textContent = formatTime(data.elapsed_seconds);

    lbBody.innerHTML = data.teams.map((t) => `
      <tr>
        <td style="padding: 12px 14px; border-bottom:1px solid var(--border); font-family: var(--font-code); color: var(--primary);">#${t.rank}</td>
        <td style="padding: 12px 14px; border-bottom:1px solid var(--border); color: var(--text-white); font-weight:600;">${t.team_name}</td>
        <td style="padding: 12px 14px; border-bottom:1px solid var(--border);">
          <div class="progress-track" style="width:140px;">
            <div class="progress-fill" style="width:${Math.min(100, (t.current_level / window.TOTAL_LEVELS) * 100)}%;"></div>
          </div>
          <span class="text-secondary" style="font-size:12px;">${levelLabel(t.current_level)}</span>
        </td>
        <td style="padding: 12px 14px; border-bottom:1px solid var(--border);"><span class="badge ${statusClass(t.status)}">${t.status}</span></td>
      </tr>
    `).join("");
  } catch (err) { /* silent */ }
}

refreshLeaderboard();
setInterval(refreshLeaderboard, 2000);
