document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('lb-container');
  
  const TOTAL_LEVELS = parseInt(container?.dataset?.totalLevels, 10) || 7; 
  const QUALIFICATION_LIMIT = parseInt(container?.dataset?.qualLimit, 10) || 8;

  function renderLeaderboard(teams) {
    const tbody = document.getElementById('lb-tbody');
    if (!tbody) return;
    
    tbody.innerHTML = '';

    if (!teams || teams.length === 0) {
      tbody.innerHTML = `
        <div style="text-align: center; color: #475569; padding: 32px; font-size: 12px;">
          NO TEAMS REGISTERED YET
        </div>`;
      return;
    }

    teams.forEach((team, index) => {
      const rank = index + 1;
      const isTop8 = rank <= QUALIFICATION_LIMIT;

      // Extract level value handling both numeric values and string indicators like "Finished"
      const isFinishedString = typeof team.current_level === 'string' && team.current_level.toLowerCase() === 'finished';
      const currentLevel = parseInt(team.current_level, 10) || (isFinishedString ? TOTAL_LEVELS : 0);
      const teamStatus = String(team.status || '').toLowerCase();
      
      // Explicitly check for completion flags sent by backend or level condition
      const hasCompletedAll = 
        teamStatus === 'completed' || 
        team.is_completed === true || 
        isFinishedString || 
        currentLevel > TOTAL_LEVELS;

      const isQualified = isTop8 && hasCompletedAll;

      const row = document.createElement('div');
      row.className = `lb-grid lb-row ${isQualified ? 'row-qualified' : ''}`;

      row.innerHTML = `
        <div class="col-rank">${rank}</div>
        <div class="col-team">${team.team_name || team.name}</div>
        <div class="col-level"><strong>${Math.min(currentLevel, TOTAL_LEVELS)}</strong> / ${TOTAL_LEVELS}</div>
        <div class="col-time">${team.time_formatted || "00:00:00"}</div>
        <div class="col-status">
          <span class="badge-status ${hasCompletedAll ? 'completed' : 'playing'}">
            ${hasCompletedAll ? 'COMPLETED' : 'IN PROGRESS'}
          </span>
        </div>
        <div class="col-qual">
          ${
            isQualified
              ? `<span class="badge-qual"><i data-lucide="check-circle-2" style="width: 12px; height: 12px;"></i> QUALIFIED</span>`
              : `<span class="badge-pending">—</span>`
          }
        </div>
      `;

      tbody.appendChild(row);
    });

    if (window.lucide) {
      lucide.createIcons();
    }
  }

  // --- Fullscreen Toggle Logic ---
  const fsBtn = document.getElementById('btn-fullscreen');
  const fsIcon = document.getElementById('fs-icon');
  const fsText = document.getElementById('fs-text');

  function isFullscreen() {
    return !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  function toggleFullscreen() {
    if (!isFullscreen()) {
      const el = document.documentElement;
      if (el.requestFullscreen) {
        el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      } else if (el.mozRequestFullScreen) {
        el.mozRequestFullScreen();
      } else if (el.msRequestFullscreen) {
        el.msRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      }
    }
  }

  function updateFullscreenUI() {
    const active = isFullscreen();
    document.body.classList.toggle('fullscreen-active', active);
    document.documentElement.classList.toggle('fullscreen-active', active);
    if (fsBtn) {
      if (active) {
        if (fsText) fsText.textContent = 'EXIT FULL SCREEN';
        fsBtn.classList.add('active');
        if (fsIcon) {
          fsIcon.setAttribute('data-lucide', 'minimize');
        }
      } else {
        if (fsText) fsText.textContent = 'FULL SCREEN';
        fsBtn.classList.remove('active');
        if (fsIcon) {
          fsIcon.setAttribute('data-lucide', 'maximize');
        }
      }
      if (window.lucide) {
        lucide.createIcons();
      }
    }
  }

  if (fsBtn) {
    fsBtn.addEventListener('click', toggleFullscreen);
  }

  document.addEventListener('fullscreenchange', updateFullscreenUI);
  document.addEventListener('webkitfullscreenchange', updateFullscreenUI);
  document.addEventListener('mozfullscreenchange', updateFullscreenUI);
  document.addEventListener('MSFullscreenChange', updateFullscreenUI);

  function updateTimer(seconds) {
    const s = Math.floor(Math.max(0, seconds || 0));
    const h = String(Math.floor(s / 3600)).padStart(2, '0');
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
    const sec = String(s % 60).padStart(2, '0');
    const formatted = `${h}:${m}:${sec}`;

    const timerEls = document.querySelectorAll('.lb-timer-display');
    timerEls.forEach((el) => {
      el.textContent = formatted;
    });
  }

  function fetchLeaderboard() {
    fetch('/api/leaderboard')
      .then(res => res.json())
      .then(data => {
        renderLeaderboard(data.teams || data);
        if (data.elapsed_seconds !== undefined) {
          updateTimer(data.elapsed_seconds);
        }
      })
      .catch(err => console.error('Leaderboard fetch error:', err));
  }

  fetchLeaderboard();
  setInterval(fetchLeaderboard, 3000);
});
