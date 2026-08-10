/*
 * admin.js
 *
 * Admin dashboard controller.
 *
 * Features:
 * - Start / Pause / Resume / End / Reset event
 * - Live event timer
 * - Live team monitoring
 * - Freeze / Unfreeze team
 * - Reset individual team
 * - Force team to a specific level
 * - Remove team
 */

const tbody = document.getElementById("teams-tbody");
const noTeamsMsg = document.getElementById("no-teams-msg");

const statusBadge = document.getElementById("event-status-badge");
const controlStatus = document.getElementById("control-status");
const timerEl = document.getElementById("event-timer");

const statTotal = document.getElementById("stat-total");
const statActive = document.getElementById("stat-active");
const statFrozen = document.getElementById("stat-frozen");
const statCompleted = document.getElementById("stat-completed");


/* =========================================================
   HELPERS
========================================================= */

function formatTime(totalSeconds) {

  totalSeconds = Math.max(0, Number(totalSeconds) || 0);

  const s = Math.floor(totalSeconds % 60);
  const m = Math.floor((totalSeconds / 60) % 60);
  const h = Math.floor(totalSeconds / 3600);

  return [h, m, s]
    .map(n => String(n).padStart(2, "0"))
    .join(":");
}


const STATUS_LABEL = {
  not_started: "NOT STARTED",
  running: "RUNNING",
  paused: "PAUSED",
  ended: "EVENT ENDED"
};


function escapeHtml(value) {

  if (value === null || value === undefined) {
    return "";
  }

  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}


/* =========================================================
   STATUS
========================================================= */

function updateEventStatus(status) {

  const label = STATUS_LABEL[status] || status;

  statusBadge.innerHTML = `
    <i data-lucide="activity"></i>
    ${escapeHtml(label)}
  `;

  controlStatus.textContent = label;

  if (status === "running") {
    controlStatus.className = "status-indicator success";
  }
  else if (status === "paused") {
    controlStatus.className = "status-indicator";
  }
  else if (status === "ended") {
    controlStatus.className = "status-indicator danger";
  }
  else {
    controlStatus.className = "status-indicator";
  }

  if (window.lucide) {
    window.lucide.createIcons();
  }
}


/* =========================================================
   TEAM STATUS
========================================================= */

function getTeamStatusClass(team) {

  if (team.frozen) {
    return "frozen";
  }

  if (team.status === "completed") {
    return "completed";
  }

  if (team.status === "playing") {
    return "playing";
  }

  return "";
}


function getTeamStatusLabel(team) {

  if (team.frozen) {
    return "FROZEN";
  }

  if (team.status === "completed") {
    return "COMPLETED";
  }

  if (team.status === "playing") {
    return "PLAYING";
  }

  if (team.status === "registered") {
    return "REGISTERED";
  }

  return String(team.status || "").toUpperCase();
}


/* =========================================================
   TEAM ROW
========================================================= */

function rowHtml(team) {

  const level =
    Number(team.current_level) >= 8
      ? "Finished"
      : `Level ${team.current_level}`;

  const statusClass = getTeamStatusClass(team);
  const statusLabel = getTeamStatusLabel(team);

  const freezeButton = team.frozen

    ? `
      <button
        class="btn btn-secondary team-action-btn"
        data-action="unfreeze"
        data-id="${team.team_id}">
        <i data-lucide="unlock"></i>
        Unfreeze
      </button>
    `

    : `
      <button
        class="btn btn-secondary team-action-btn"
        data-action="freeze"
        data-id="${team.team_id}">
        <i data-lucide="snowflake"></i>
        Freeze
      </button>
    `;


  return `
    <tr>

      <td style="color:var(--text-white); font-weight:600;">
        ${escapeHtml(team.team_name)}
      </td>

      <td>
        ${escapeHtml(level)}
      </td>

      <td>
        <span class="badge ${statusClass}">
          ${escapeHtml(statusLabel)}
        </span>
      </td>

      <td style="
        color:var(--text-secondary);
        font-size:12px;
      ">
        ${escapeHtml(team.completion_time || "—")}
      </td>

      <td>

        <div class="team-actions">

          ${freezeButton}

          <button
            class="btn btn-secondary team-action-btn"
            data-action="force-level"
            data-id="${team.team_id}">
            <i data-lucide="target"></i>
            Force Level
          </button>

          <button
            class="btn btn-secondary team-action-btn"
            data-action="reset-team"
            data-id="${team.team_id}">
            <i data-lucide="rotate-ccw"></i>
            Reset
          </button>

          <button
            class="btn btn-danger team-action-btn"
            data-action="delete"
            data-id="${team.team_id}">
            <i data-lucide="trash-2"></i>
            Remove
          </button>

        </div>

      </td>

    </tr>
  `;
}


/* =========================================================
   STATISTICS
========================================================= */

function updateStatistics(teams) {

  const total = teams.length;

  const completed = teams.filter(
    team => team.status === "completed"
  ).length;

  const frozen = teams.filter(
    team => Boolean(team.frozen)
  ).length;

  const active = teams.filter(
    team =>
      team.status === "playing" &&
      !team.frozen
  ).length;

  statTotal.textContent = total;
  statActive.textContent = active;
  statFrozen.textContent = frozen;
  statCompleted.textContent = completed;
}


/* =========================================================
   REFRESH DASHBOARD
========================================================= */

async function refreshTeams() {

  try {

    const res = await fetch(
      "/admin/api/teams",
      {
        cache: "no-store"
      }
    );

    if (!res.ok) {
      return;
    }

    const data = await res.json();

    updateEventStatus(data.event_status);

    timerEl.textContent =
      formatTime(data.elapsed_seconds);


    const teams = Array.isArray(data.teams)
      ? data.teams
      : [];


    updateStatistics(teams);


    if (teams.length === 0) {

      tbody.innerHTML = "";

      noTeamsMsg.style.display = "block";

    }
    else {

      noTeamsMsg.style.display = "none";

      tbody.innerHTML =
        teams.map(rowHtml).join("");

    }


    if (window.lucide) {
      window.lucide.createIcons();
    }

    wireRowButtons();

  }
  catch (err) {

    console.error(
      "Admin dashboard refresh failed:",
      err
    );

  }
}


/* =========================================================
   TEAM ACTIONS
========================================================= */

function wireRowButtons() {

  tbody
    .querySelectorAll("[data-action]")
    .forEach(button => {

      button.addEventListener(
        "click",
        async () => {

          const action =
            button.dataset.action;

          const teamId =
            button.dataset.id;


          /* -------------------------
             DELETE TEAM
          ------------------------- */

          if (action === "delete") {

            const confirmed = confirm(
              "Remove this team permanently?\n\n" +
              "This will delete the team and its progress."
            );

            if (!confirmed) {
              return;
            }

            await postTeamAction(
              teamId,
              "delete"
            );

            return;
          }


          /* -------------------------
             RESET TEAM
          ------------------------- */

          if (action === "reset-team") {

            const confirmed = confirm(
              "Reset this team's progress?\n\n" +
              "The team will return to Level 0."
            );

            if (!confirmed) {
              return;
            }

            await postTeamAction(
              teamId,
              "reset"
            );

            return;
          }


          /* -------------------------
             FORCE LEVEL
          ------------------------- */

          if (action === "force-level") {

            const input = prompt(
              "Enter the level to force this team to.\n\n" +
              "Allowed levels: 0 - 7"
            );

            if (input === null) {
              return;
            }

            const level =
              Number(input.trim());


            if (
              !Number.isInteger(level) ||
              level < 0 ||
              level > 7
            ) {

              alert(
                "Invalid level.\n\n" +
                "Enter a whole number from 0 to 7."
              );

              return;
            }


            const confirmed = confirm(
              `Force this team to Level ${level}?`
            );

            if (!confirmed) {
              return;
            }


            await postTeamAction(
              teamId,
              "force-level",
              {
                level: level
              }
            );

            return;
          }


          /* -------------------------
             FREEZE / UNFREEZE
          ------------------------- */

          if (
            action === "freeze" ||
            action === "unfreeze"
          ) {

            await postTeamAction(
              teamId,
              action
            );

          }

        }
      );

    });
}


/* =========================================================
   POST TEAM ACTION
========================================================= */

async function postTeamAction(
  teamId,
  action,
  body = null
) {

  try {

    const options = {
      method: "POST",
      headers: {}
    };


    if (body) {

      options.headers["Content-Type"] =
        "application/json";

      options.body =
        JSON.stringify(body);

    }


    const res = await fetch(
      `/admin/team/${teamId}/${action}`,
      options
    );


    if (!res.ok) {

      const data =
        await res.json()
          .catch(() => ({}));

      alert(
        data.error ||
        "The requested action could not be completed."
      );

      return;

    }


    await refreshTeams();

  }
  catch (err) {

    console.error(err);

    alert(
      "Unable to contact the server."
    );

  }
}


/* =========================================================
   EVENT CONTROLS
========================================================= */


/* START */

document
  .getElementById("btn-start")
  .addEventListener(
    "click",
    async () => {

      const confirmed = confirm(
        "Start the event now?"
      );

      if (!confirmed) {
        return;
      }

      await fetch(
        "/admin/start",
        {
          method: "POST"
        }
      );

      refreshTeams();

    }
  );


/* PAUSE */

document
  .getElementById("btn-pause")
  .addEventListener(
    "click",
    async () => {

      await fetch(
        "/admin/pause",
        {
          method: "POST"
        }
      );

      refreshTeams();

    }
  );


/* RESUME */

document
  .getElementById("btn-resume")
  .addEventListener(
    "click",
    async () => {

      await fetch(
        "/admin/resume",
        {
          method: "POST"
        }
      );

      refreshTeams();

    }
  );


/* END EVENT */

document
  .getElementById("btn-end")
  .addEventListener(
    "click",
    async () => {

      const confirmed = confirm(
        "END THE EVENT?\n\n" +
        "All player terminals will be locked " +
        "and no further progression will be allowed."
      );

      if (!confirmed) {
        return;
      }


      await fetch(
        "/admin/end",
        {
          method: "POST"
        }
      );

      refreshTeams();

    }
  );


/* RESET EVENT */

document
  .getElementById("btn-reset")
  .addEventListener(
    "click",
    async () => {

      const confirmed = confirm(
        "RESET THE ENTIRE EVENT?\n\n" +
        "This will delete ALL registered teams " +
        "and reset the event clock.\n\n" +
        "This cannot be undone."
      );

      if (!confirmed) {
        return;
      }


      await fetch(
        "/admin/reset",
        {
          method: "POST"
        }
      );

      refreshTeams();

    }
  );


/* =========================================================
   INITIAL LOAD + LIVE REFRESH
========================================================= */

refreshTeams();

setInterval(
  refreshTeams,
  2000
);