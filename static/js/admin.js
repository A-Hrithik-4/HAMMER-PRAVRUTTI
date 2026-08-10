/*
 * admin.js
 * Drives the locked Admin Dashboard: Start / Pause / Resume / Reset,
 * per-team Freeze / Unfreeze, and the live team table.
 * All decisions are made server-side — this file only calls the API
 * and renders whatever Flask returns.
 */

const tbody = document.getElementById("teams-tbody");
const noTeamsMsg = document.getElementById("no-teams-msg");
const statusBadge = document.getElementById("event-status-badge");
const timerEl = document.getElementById("event-timer");

function formatTime(totalSeconds) {
  const s = Math.floor(totalSeconds % 60);
  const m = Math.floor((totalSeconds / 60) % 60);
  const h = Math.floor(totalSeconds / 3600);
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

const STATUS_LABEL = {
  not_started: "NOT STARTED",
  running: "RUNNING",
  paused: "PAUSED",
};

async function refreshTeams() {
  try {
    const res = await fetch("/admin/api/teams");
    if (!res.ok) return;
    const data = await res.json();

    statusBadge.innerHTML = `<i data-lucide="activity"></i> ${STATUS_LABEL[data.event_status] || data.event_status}`;
    timerEl.textContent = formatTime(data.elapsed_seconds);

    if (data.teams.length === 0) {
      tbody.innerHTML = "";
      noTeamsMsg.style.display = "block";
    } else {
      noTeamsMsg.style.display = "none";
      tbody.innerHTML = data.teams.map(rowHtml).join("");
    }

    if (window.lucide) window.lucide.createIcons();
    wireRowButtons();
  } catch (err) { /* silent */ }
}

function rowHtml(team) {
  const levelLabel = team.current_level > 7 ? "Finished" : `Level ${team.current_level}`;
  const statusClass = team.frozen ? "frozen" : (team.status === "completed" ? "completed" : "playing");
  const freezeBtn = team.frozen
    ? `<button class="btn btn-secondary" style="height:36px; padding:0 14px;" data-action="unfreeze" data-id="${team.team_id}"><i data-lucide="unlock"></i> Unfreeze</button>`
    : `<button class="btn btn-secondary" style="height:36px; padding:0 14px;" data-action="freeze" data-id="${team.team_id}"><i data-lucide="snowflake"></i> Freeze</button>`;
  const deleteBtn = `<button class="btn btn-danger" style="height:36px; padding:0 14px; margin-left:6px;" data-action="delete" data-id="${team.team_id}"><i data-lucide="trash-2"></i> Remove</button>`;

  return `
    <tr>
      <td style="padding: 10px 12px; border-bottom:1px solid var(--border); color: var(--text-white);">${team.team_name}</td>
      <td style="padding: 10px 12px; border-bottom:1px solid var(--border);">${levelLabel}</td>
      <td style="padding: 10px 12px; border-bottom:1px solid var(--border);"><span class="badge ${statusClass}">${team.status}</span></td>
      <td style="padding: 10px 12px; border-bottom:1px solid var(--border); color: var(--text-secondary); font-size:12px;">${team.completion_time || "—"}</td>
      <td style="padding: 10px 12px; border-bottom:1px solid var(--border);">${freezeBtn}${deleteBtn}</td>
    </tr>
  `;
}

function wireRowButtons() {
  tbody.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      if (action === "delete") {
        if (!confirm("Are you sure you want to remove this team?")) return;
      }
      await fetch(`/admin/team/${id}/${action}`, { method: "POST" });
      refreshTeams();
    });
  });
}

document.getElementById("btn-start").addEventListener("click", async () => {
  await fetch("/admin/start", { method: "POST" });
  refreshTeams();
});
document.getElementById("btn-pause").addEventListener("click", async () => {
  await fetch("/admin/pause", { method: "POST" });
  refreshTeams();
});
document.getElementById("btn-resume").addEventListener("click", async () => {
  await fetch("/admin/resume", { method: "POST" });
  refreshTeams();
});
document.getElementById("btn-reset").addEventListener("click", async () => {
  IPL.showPopup({
    type: "warning",
    title: "Reset Event?",
    body: "This deletes all registered teams and clears the leaderboard. This cannot be undone.",
    actionLabel: "Confirm Reset",
    onAction: async () => {
      await fetch("/admin/reset", { method: "POST" });
      refreshTeams();
    },
  });
});

refreshTeams();
setInterval(refreshTeams, 2000);
