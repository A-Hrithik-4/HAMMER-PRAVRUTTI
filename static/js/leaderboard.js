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

  function fetchLeaderboard() {
    fetch('/api/leaderboard')
      .then(res => res.json())
      .then(data => renderLeaderboard(data.teams || data))
      .catch(err => console.error('Leaderboard fetch error:', err));
  }

  fetchLeaderboard();
  setInterval(fetchLeaderboard, 3000);
});
