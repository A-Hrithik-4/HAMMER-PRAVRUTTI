/*
 * leaderboard.js
 *
 * Live leaderboard.
 *
 * Ranking is determined entirely by the Flask backend.
 * Only the first 8 ranked teams qualify.
 */

const lbBody = document.getElementById("lb-tbody");
const lbTimer = document.getElementById("lb-timer");

const QUALIFICATION_LIMIT = window.QUALIFICATION_LIMIT || 8;

function formatTime(totalSeconds) {
  const s = Math.floor(totalSeconds % 60);
  const m = Math.floor((totalSeconds / 60) % 60);
  const h = Math.floor(totalSeconds / 3600);

  return [h, m, s]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

function statusClass(status) {
  if (status === "completed") return "completed";
  if (status === "frozen") return "frozen";
  return "playing";
}

function levelLabel(level) {
  return level >= window.TOTAL_LEVELS && level > 0
    ? "Finished"
    : `Level ${level}`;
}

function qualificationLabel(rank) {
  if (rank <= QUALIFICATION_LIMIT) {
    return `
      <span class="badge completed">
        <i data-lucide="check-circle"></i>
        QUALIFIED
      </span>
    `;
  }

  return `
    <span class="badge frozen">
      NOT QUALIFIED
    </span>
  `;
}

function rankClass(rank) {
  if (rank === 1) return "color: #ffd700;";
  if (rank === 2) return "color: #c0c0c0;";
  if (rank === 3) return "color: #cd7f32;";
  if (rank <= QUALIFICATION_LIMIT) return "color: var(--primary);";

  return "color: var(--text-secondary);";
}

async function refreshLeaderboard() {
  try {
    const res = await fetch("/api/leaderboard");

    if (!res.ok) return;

    const data = await res.json();

    lbTimer.textContent = formatTime(data.elapsed_seconds);

    lbBody.innerHTML = data.teams.map((team) => {
      const qualified = team.rank <= QUALIFICATION_LIMIT;

      return `
        <tr
          style="
            background:${qualified
              ? "rgba(0,255,102,0.025)"
              : "transparent"};
          "
        >

          <td
            style="
              padding:12px 14px;
              border-bottom:1px solid var(--border);
              font-family:var(--font-code);
              font-weight:700;
              ${rankClass(team.rank)}
            "
          >
            #${team.rank}
          </td>

          <td
            style="
              padding:12px 14px;
              border-bottom:1px solid var(--border);
              color:var(--text-white);
              font-weight:600;
            "
          >
            ${team.team_name}
          </td>

          <td
            style="
              padding:12px 14px;
              border-bottom:1px solid var(--border);
            "
          >
            <div
              class="progress-track"
              style="width:140px;"
            >
              <div
                class="progress-fill"
                style="
                  width:${Math.min(
                    100,
                    (team.current_level / window.TOTAL_LEVELS) * 100
                  )}%;
                "
              ></div>
            </div>

            <span
              class="text-secondary"
              style="font-size:12px;"
            >
              ${levelLabel(team.current_level)}
            </span>
          </td>

          <td
            style="
              padding:12px 14px;
              border-bottom:1px solid var(--border);
            "
          >
            <span class="badge ${statusClass(team.status)}">
              ${team.status}
            </span>
          </td>

          <td
            style="
              padding:12px 14px;
              border-bottom:1px solid var(--border);
            "
          >
            ${qualificationLabel(team.rank)}
          </td>

        </tr>
      `;
    }).join("");

    if (window.lucide) {
      window.lucide.createIcons();
    }

  } catch (err) {
    // Keep the existing leaderboard visible if polling fails.
  }
}

refreshLeaderboard();

setInterval(refreshLeaderboard, 2000);