//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____ 
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /  
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ /
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/  

let currentTeamData = [];
let allTeamData = [];
let currentTeamInfo = null;
let requestedTeamTag = '';

function initTeamModal() {
    const modal = document.getElementById('teamModal');
    if (!modal) return;

    const closeBtn = modal.querySelector('.team-modal-close');
    const overlay = modal.querySelector('.team-modal-overlay');

    if (closeBtn) closeBtn.addEventListener('click', closeTeamModal);
    if (overlay) overlay.addEventListener('click', closeTeamModal);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('active')) {
            closeTeamModal();
        }
    });
}

function formatTeamNumber(value) {
    return Number(value || 0).toLocaleString();
}

function formatTeamDate(timestamp) {
    if (!timestamp) return '—';
    return new Date(Number(timestamp) * 1000).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function setTeamDetails(team, tag) {
    const tagKey = String(tag || '').toUpperCase();

    currentTeamInfo = team || null;

    setTeamStat('teamName', team?.tag ? `[${team.tag}]` : (tagKey ? `[${tagKey}]` : 'Team'));
    setTeamStat('teamFullName', team?.name || (team ? 'Team Overview' : 'Team not found'));
    setTeamStat('teamDescription', team?.description || (team ? 'No description yet.' : 'This team no longer exists.'));

    setTeamStat('teamLeader', team?.leaderName || '—');
    setTeamStat('teamCreated', team ? formatTeamDate(team.createdAt) : '—');
    setTeamStat('teamRequirement', team?.requirementsText || '—');

    const bonus = team?.bonus || {};
    const bonusParts = [];
    if (Number(bonus.lcPercent || 0) > 0) bonusParts.push(`+${Number(bonus.lcPercent)}% LC`);
    if (Number(bonus.bpPercent || 0) > 0) bonusParts.push(`+${Number(bonus.bpPercent)}% BP EXP`);

    setTeamStat('teamBonus', bonusParts.length ? bonusParts.join(' · ') : 'No active bonus');
    const teamCreditsEl = document.getElementById('teamCredits');
    if (teamCreditsEl) {
        teamCreditsEl.innerHTML = team
            ? `<i class="fa-solid fa-coins"></i> ${formatTeamNumber(team.totalCreditsEarned)} TC earned`
            : '—';
    }
}

function buildTeamMembers(team) {
    if (!team) return [];

    const lbPlayers = Array.isArray(leaderboardData) ? leaderboardData : [];
    const lbById = new Map();
    const lbByPerma = new Map();

    lbPlayers.forEach(player => {
        if (player.id) lbById.set(String(player.id), player);
        if (player.permaLink) lbByPerma.set(String(player.permaLink), player);
    });

    return (team.members || [])
        .map(member => {
            const lb = lbById.get(String(member.id)) || lbByPerma.get(String(member.id)) || null;

            return {
                ...(lb || {}),
                id: member.id,
                name: lb?.name || member.name || 'Unknown Player',
                teamTag: team.tag,
                rating: lb?.networkRaids || 0,
                isLeader: !!member.isLeader,
                joinedAt: member.joinedAt || 0,
                contribution: member.contribution || 0
            };
        })
        .sort((a, b) => {
            if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
            return b.rating - a.rating || (b.pmcLevel || 0) - (a.pmcLevel || 0);
        });
}

async function openTeam(tag) {
    const modal = document.getElementById('teamModal');
    if (!modal) return;

    requestedTeamTag = String(tag || '').toUpperCase();

    let team = typeof findManagedTeamByTag === 'function' ? findManagedTeamByTag(requestedTeamTag) : null;

    if (!team && typeof loadManagedTeams === 'function') {
        await loadManagedTeams();
        team = findManagedTeamByTag(requestedTeamTag);
    }

    setTeamDetails(team, requestedTeamTag);
    allTeamData = buildTeamMembers(team);
    currentTeamData = getVisibleTeamMembers(allTeamData);

    renderTeamStats();
    renderTeamPlayers();

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function getVisibleTeamMembers(members) {
    if (!Array.isArray(members) || members.length === 0) return [];

    const leader = members.find(member => member.isLeader) || members[0];
    const others = members
        .filter(member => member !== leader)
        .sort((a, b) => b.rating - a.rating || (b.pmcLevel || 0) - (a.pmcLevel || 0))
        .slice(0, 3);

    return [leader, ...others];
}

function renderTeamStats() {
    const statsData = allTeamData.length > 0 ? allTeamData : currentTeamData;
    const playerCount = statsData.length;

    if (playerCount === 0) {
        setTeamStat('teamPlayersCount', 0);
        setTeamStat('teamAvgLevel', 0);
        setTeamStat('teamTotalRaids', 0);
        setTeamStat('teamTotalKills', 0);
        setTeamStat('teamAvgSurvival', '0%');
        setTeamStat('teamMembersCount', 0);
        return;
    }

    const totalLevel = statsData.reduce((sum, p) => sum + (p.pmcLevel || 0), 0);
    const totalRaids = statsData.reduce((sum, p) => sum + (p.pmcRaids || 0), 0);
    const totalKills = statsData.reduce((sum, p) => sum + (p.pmcKills || 0), 0);
    const avgSurvival = Math.round(
        statsData.reduce((sum, p) => sum + (p.survivalRate || 0), 0) / playerCount
    );

    setTeamStat('teamPlayersCount', playerCount.toLocaleString());
    setTeamStat('teamAvgLevel', Math.round(totalLevel / playerCount));
    setTeamStat('teamTotalRaids', totalRaids.toLocaleString());
    setTeamStat('teamTotalKills', totalKills.toLocaleString());
    setTeamStat('teamAvgSurvival', `${avgSurvival}%`);
    setTeamStat('teamMembersCount', playerCount);
}

function setTeamStat(id, value) {
    const element = document.getElementById(id);
    if (element) {
        element.textContent = value;
    }
}

function renderTeamPlayers() {
    const container = document.getElementById('teamPlayersContainer');
    if (!container) return;
    container.innerHTML = '';

    if (currentTeamData.length === 0) {
        container.innerHTML = `
            <div class="team-modal-empty">
                <i class="fa-solid fa-users-slash"></i>
                <p>${currentTeamInfo ? 'No members found for this team.' : 'This team is not managed anymore.'}</p>
            </div>
        `;
        renderTeamMoreMembers();
        return;
    }

    const fragment = document.createDocumentFragment();

    currentTeamData.forEach((player, index) => {
        const imagePath = `${ApiPaths.pmcPfpsPath}${player.permaLink || player.id}_full.png`;
        const rank = player.rating > 0 ? getRank(player.rating) : null;

        const stats = [
            { label: 'PMC Raids', value: (player.pmcRaids || 0).toLocaleString() },
            { label: 'KDR', value: Number(player.killToDeathRatio || 0).toFixed(2) },
            { label: 'Survival', value: `${player.survivalRate || 0}%` },
            { label: 'Lifetime', value: formatSeconds(player.averageLifeTime || 0) }
        ];

        const card = document.createElement('div');
        card.className = 'player-card-team';
        card.style.animationDelay = `${Math.min(index * 0.04, 0.3)}s`;
        card.dataset.playerId = player.id || '';

        card.innerHTML = `
            <div class="player-card-image-wrap">
                <img src="${imagePath}"
                     alt="${escapeHtml(player.name || 'Player')}"
                     class="player-image-team"
                     loading="lazy"
                     onerror="this.onerror=null; this.src='media/default_full_pmc_avatar.png';">
                <div class="player-card-level-badge">
                    ${rank ? `<img src="${rank.image}" alt="">` : ''}
                    LVL ${player.pmcLevel || 0}
                </div>
                ${player.isLeader ? `<span class="player-team-leader-badge"><i class="fa-solid fa-crown"></i> Leader</span>` : ''}
            </div>
            <div class="player-card-team-body">
                <div class="player-name-team">${player.name ? renderUsernameHTML(player) : escapeHtml('Unknown Player')}</div>
                <div class="player-card-team-stats">
                    ${stats.map(stat => `
                        <div class="player-stat-team">
                            <span class="player-stat-team-label">${stat.label}</span>
                            <span class="player-stat-team-value">${stat.value}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        const imgElement = card.querySelector(`.player-card-image-wrap .player-image-team`);
        loadAndCropPlayerImageUtil(player, imgElement);

        card.addEventListener('click', () => {
            if (card.dataset.playerId) {
                openProfile(card.dataset.playerId);
            }
        });

        fragment.appendChild(card);
    });

    container.appendChild(fragment);
    renderTeamMoreMembers();
}

function renderTeamMoreMembers() {
    const moreBar = document.getElementById('teamMoreMembers');
    if (!moreBar) return;

    const hiddenCount = Math.max(0, allTeamData.length - currentTeamData.length);

    if (hiddenCount === 0) {
        moreBar.hidden = true;
        moreBar.textContent = '';
        return;
    }

    moreBar.hidden = false;
    moreBar.textContent = `and ${hiddenCount} more player${hiddenCount === 1 ? '' : 's'}`;
}

function closeTeamModal() {
    const modal = document.getElementById('teamModal');
    if (!modal) return;
    modal.classList.remove('active');
    document.body.style.overflow = '';
}

document.addEventListener('DOMContentLoaded', initTeamModal);
