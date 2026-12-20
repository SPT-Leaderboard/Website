//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ /
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/

let leaderboardData = []; // DYNAMIC: Main leaderboard data for the current season
let oldLeaderboardData = []; // DYNAMIC: Previous leaderboard data for the current season
let managedTeams = []; // Managed teams loaded from the backend (teams.json)
let managedTeamsByMemberId = new Map();
let managedTeamsByTag = new Map();
let managedTeamsLoaded = false;
let CURRENT_SEASON = 12;
let SEASON_END_TIMESTAMP = 0;
let seasonConfigPromise = null;

async function loadSeasonConfig() {
    if (!seasonConfigPromise) {
        seasonConfigPromise = (async () => {
            try {
                const data = await apiFetch('/api/network/functions/get_season_config.php', {
                    cacheBust: true,
                    showErrorToast: false,
                    timeout: 8000
                });
                if (data) {
                    const season = Number(data.season);
                    if (Number.isFinite(season) && season > 0) {
                        CURRENT_SEASON = season;
                        ApiPaths.currentSeason = `/api/data/seasons/season${CURRENT_SEASON}.json`;
                        if (isLocalhost) {
                            ApiPaths.currentSeason = `../fallbacks/season${CURRENT_SEASON}.json`;
                            ApiPaths.seasonPath = `../fallbacks/season`;
                        }
                    }
                    const seasonEnd = Number(data.season_end);
                    if (Number.isFinite(seasonEnd) && seasonEnd > 0) {
                        SEASON_END_TIMESTAMP = seasonEnd;
                    }
                }
            } catch (error) {
                console.warn('[SeasonConfig] Failed to load season config:', error);
            }
        })();
    }
    return seasonConfigPromise;
}

let ANNOUNCEMENT_CONFIG = null;
let announcementConfigPromise = null;

async function loadAnnouncementConfig() {
    const container = document.getElementById('announcementContainer');
    if (!container) return;
    if (!announcementConfigPromise) {
        announcementConfigPromise = (async () => {
            try {
                const data = await apiFetch('/api/network/functions/get_announcement.php', {
                    cacheBust: true,
                    showErrorToast: false,
                    timeout: 8000
                });
                if (data && typeof data === 'object') {
                    ANNOUNCEMENT_CONFIG = data;
                }
            } catch (error) {
                console.warn('[Announcement] Failed to load announcement config:', error);
            }
            renderAnnouncement(ANNOUNCEMENT_CONFIG);
        })();
    }
    return announcementConfigPromise;
}

function renderAnnouncement(config) {
    const container = document.getElementById('announcementContainer');
    if (!container) return;

    if (!config || !config.enabled || !String(config.title || '').trim()) {
        container.style.display = 'none';
        return;
    }

    const titleEl = document.getElementById('announcementTitle');
    const textEl = document.getElementById('announcementText');
    const signatureEl = document.getElementById('announcementSignature');
    const signatureNameEl = document.getElementById('announcementSignatureName');
    const signatureTitleEl = document.getElementById('announcementSignatureTitle');

    if (titleEl) titleEl.textContent = String(config.title);

    const appendText = (parent, value) => {
        String(value).split('\n').forEach((part, index) => {
            if (index > 0) parent.appendChild(document.createElement('br'));
            if (part !== '') parent.appendChild(document.createTextNode(part));
        });
    };

    const makeLink = (label, url) => {
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.className = 'announcement-link';
        link.textContent = label;
        return link;
    };

    if (textEl) {
        textEl.textContent = '';
        const text = String(config.text || '');
        const linkText = String(config.link_text || '');
        const linkUrl = String(config.link_url || '');
        const linkIndex = linkUrl && linkText ? text.indexOf(linkText) : -1;

        if (linkIndex !== -1) {
            appendText(textEl, text.slice(0, linkIndex));
            textEl.appendChild(makeLink(linkText, linkUrl));
            appendText(textEl, text.slice(linkIndex + linkText.length));
        } else {
            appendText(textEl, text);
            if (linkUrl) {
                textEl.appendChild(document.createElement('br'));
                textEl.appendChild(document.createElement('br'));
                textEl.appendChild(makeLink(linkText || linkUrl, linkUrl));
            }
        }
    }

    const sigName = String(config.signature_name || '').trim();
    const sigTitle = String(config.signature_title || '').trim();
    if (signatureEl) {
        signatureEl.style.display = (sigName || sigTitle) ? '' : 'none';
        if (signatureNameEl) {
            signatureNameEl.textContent = sigName;
            signatureNameEl.style.display = sigName ? '' : 'none';
        }
        if (signatureTitleEl) {
            signatureTitleEl.textContent = sigTitle;
            signatureTitleEl.style.display = sigTitle ? '' : 'none';
        }
    }

    container.style.display = '';
}

// DYNAMIC: Indicates when user is logged in Network or not
let isLoggedIn = false;

/**
 * Main dynamic state of the leaderboard engine, which can easily be checked from any space utilizing app-core.js.
 * For this, you must emit initEngine() first, which will set the states properly.
 * @param {boolean} isDataReady - Tells whenever the live update was finished and data is ready. Better to use in pair with waitForDataReady(() => myFunction()); - automatic callback upon data load
 * @param {boolean} isOnMainPage - Tells whenever engine is running on the main page, or not.
 * @param {boolean} isRenderingLeaderboard - Whenever engine is in leaderboard rendering state.
 * @param {boolean} onDOMRanOnce - Tells whenever DOMContentLoaded has fired to counter run-once functions
 */
const EngineState = {
    isDataReady: false,
    isOnMainPage: false,
    isRenderingLeaderboard: false,
    onDOMRanOnce: false
};

// For debugging purposes
// Will use local paths for some files/fallbacks
const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";

// For dynamic stats counters
const PrevStats = {
    raids: 0,
    kills: 0,
    deaths: 0,
    damage: 0,
    kdr: 0,
    survival: 0,
    validPlayers: 0,
    totalPlayers: 0,
    onlinePlayers: 0,
    playTime: 0
};

// Paths
const ApiPaths = {
    seasonPath: '../api/data/seasons/season',
    seasonLocalPath: '../fallbacks/',
    currentSeason: '/api/data/seasons/season11.json',
    seasonPathEnd: '.json',
    lastRaidsPath: '/api/data/player_raids/',
    profileAppearencePath: '/api/network/functions/get_player_customization.php',
    weaponStatsPath: `/api/data/shared/weapon_counters.json?t=${Date.now()}`,
    profileComments: '/api/data/user-comments/player_',
    profileCommentsEnd: '.json',
    profileUrlPath: 'https://sptlb.katrinfoxvr.com/#id=',
    heartbeatsPath: '/api/main/heartbeat/status.php',
    achievementsPath: '/api/data/shared/achievement_counters.json',
    pmcPfpsPath: '/api/data/pmc_avatars/',
    globalCounters: '/api/data/shared/global_counters.json',
    achievementsDataPath: `achievements/js/compiledAchData.json`,
    achievementsCustomDataPath: `achievements/js/compiledAchSEData.json`,
    equipmentBlobStatsPath: `../api/data/pmc_equipment_blob/equipment_history_blob.json`,
    teamsPath: '/api/network/functions/teams/public_teams.php'
};

// Paths for local files if testing locally
if (isLocalhost) {
    ApiPaths.equipmentBlobStatsPath = `../fallbacks/equipment_history_blob.json`;
    ApiPaths.pmcPfpsPath = `/fallbacks/pmc_avatars/`;
    ApiPaths.currentSeason = `../fallbacks/season${CURRENT_SEASON}.json`;
    ApiPaths.seasonPath = `../fallbacks/season`;
    ApiPaths.weaponStatsPath = `../fallbacks/shared/weapon_counters.json?t=${Date.now()}`;
    ApiPaths.profileUrlPath = `${window.location.origin}/#id=`;
    ApiPaths.achievementsPath = `../fallbacks/shared/achievement_counters.json`;
    ApiPaths.lastRaidsPath = `../fallbacks/player_raids/`;
    ApiPaths.globalCounters = `../fallbacks/shared/global_counters.json`;
}

// Call main init on DOM load
async function initEngine() {
    const { pathname, search, hash } = window.location;

    const mainPagePaths = ['/', '/index.html', '/index.htm', '/index.php'];

    const isMainPage =
        pathname === '/' ||
        mainPagePaths.includes(pathname) &&
        search === '' &&
        hash === '';

    if (isMainPage) {
        console.warn('[Engine] Running on the main page, all tasks remain default config...');
        EngineState.isOnMainPage = true;
    } else {
        if (isLocalhost)
            console.warn('[Engine] Running out of the main page, using alternative approach...');
        EngineState.isOnMainPage = false;
    }

    await loadSeasonConfig();
    await loadAnnouncementConfig();
    await prepareSeasonData();

    // Load previous global stats from localStorage if can
    if (EngineState.isOnMainPage) {
        if (isLocalhost)
            console.warn('[Engine] Loading previous global stats from localStorage (main page)')

        const savedStats = localStorage.getItem('leaderboardStats');
        if (savedStats) {
            try {
                const stats = JSON.parse(savedStats);
                PrevStats.raids = stats.raids || 0;
                PrevStats.kills = stats.kills || 0;
                PrevStats.deaths = stats.deaths || 0;
                PrevStats.damage = stats.damage || 0;
                PrevStats.kdr = stats.kdr || 0;
                PrevStats.survival = stats.survival || 0;
                PrevStats.validPlayers = stats.players || 0;
            } catch (e) {
                console.error('Failed to parse saved stats', e);
            }
        }

        // app-utils.js
        await loadAchievementsData();
    }
}

/**
 * Loads the latest season's leaderboard data and performs one-time initialization tasks.
 * Called after {@link initSeasonList} has populated the seasons array.
 * @returns {Promise<void>}
 */
async function prepareSeasonData() {
    // Load data if we found any seasons
    await loadSeasonData(CURRENT_SEASON);

    // Load previous winners and run it only once
    if (!EngineState.onDOMRanOnce && EngineState.isOnMainPage) {
        EngineState.onDOMRanOnce = true;
        await loadPreviousSeasonWinners();
    } else {
        saveCurrentStats();
    }
}

/**
 * Loads and displays winners from the previous season (if available)
 * @description
 * Fetches data for the previous season if there are more than 2 available seasons
 * @returns {Promise<void>} Doesn't return any value
 */
async function loadPreviousSeasonWinners() {

    const previousSeason = CURRENT_SEASON - 1;

    // Try server first, fall back to local
    let data = await apiFetch(`${ApiPaths.seasonPath}${previousSeason}${ApiPaths.seasonPathEnd}`, { showErrorToast: false });
    if (!data) {
        data = await apiFetch(`${ApiPaths.seasonLocalPath}${previousSeason}.json`, { showErrorToast: false });
    }
    if (!data) return;

    const previousSeasonData = data.leaderboard || [];
    calculatePlaces(previousSeasonData);
    displayWinners(previousSeasonData);
}

let leaderboardRetryTimer = null;
let leaderboardRetryAttempt = 0;
let leaderboardRetrySeason = null;
let leaderboardNeedsRetry = false;

function clearLeaderboardRetry() {
    if (leaderboardRetryTimer) {
        clearTimeout(leaderboardRetryTimer);
        leaderboardRetryTimer = null;
    }
}

function setLeaderboardNotification(state, message = '') {
    const notification = document.getElementById('emptyLeaderboardNotification');
    if (!notification) return;

    if (!state || state === 'hidden') {
        notification.style.display = 'none';
        return;
    }

    notification.classList.remove('state-loading', 'state-offline', 'state-error', 'state-empty');
    notification.classList.add(`state-${state}`);

    const text = document.getElementById('emptyLeaderboardText') || notification.querySelector('.el-notification-text');
    if (text) text.textContent = message;

    const spinner = notification.querySelector('.loading-spinner');
    if (spinner) spinner.style.display = state === 'empty' ? 'none' : '';

    notification.style.display = 'block';
}

function scheduleLeaderboardRetry(season) {
    if (leaderboardRetryTimer) return;

    leaderboardRetrySeason = season;
    leaderboardNeedsRetry = true;

    const delays = [3000, 6000, 12000, 30000];
    const delay = delays[Math.min(leaderboardRetryAttempt, delays.length - 1)];
    leaderboardRetryAttempt++;

    leaderboardRetryTimer = setTimeout(() => {
        leaderboardRetryTimer = null;
        if (navigator.onLine === false) {
            scheduleLeaderboardRetry(leaderboardRetrySeason);
            return;
        }
        loadSeasonData(leaderboardRetrySeason);
    }, delay);
}

window.addEventListener('online', () => {
    if (leaderboardNeedsRetry && leaderboardRetrySeason) {
        clearLeaderboardRetry();
        loadSeasonData(leaderboardRetrySeason);
    }
});

/**
 * Fetches leaderboard data for a given season from the server, processes it, and renders it.
 * Calculates player rankings via {@link calculatePlaces}
 * Delegates rendering to either {@link displaySimpleLeaderboard} or {@link displayLeaderboard}
 * based on the user's toggle setting. Sets the global {@link EngineState.isDataReady} flag when complete.
 * @param {number} season - The season number to load
 * @returns {Promise<void>}
 * @throws {Error} When the fetch request or data processing fails unexpectedly
 */
async function loadSeasonData(season) {
    if (!season) {
        console.warn('loadSeasonData called without a valid season');
        return;
    }

    clearLeaderboardRetry();
    setLeaderboardNotification('hidden');

    EngineState.isDataReady = false;

    let newLeaderboardData = null;

    try {
        const data = await apiFetch(`${ApiPaths.seasonPath}${season}${ApiPaths.seasonPathEnd}`);

        if (!data) {
            setLeaderboardNotification('offline', 'Connection lost. Trying to reconnect...');
            scheduleLeaderboardRetry(season);
            await resetStats();

            return;
        }

        newLeaderboardData = data.leaderboard || [];

        await loadManagedTeams();
        applyManagedTeamTags(newLeaderboardData);

        if (newLeaderboardData.length === 0 || (newLeaderboardData.length === 1 && Object.keys(newLeaderboardData[0]).length === 0)) {
            leaderboardNeedsRetry = false;
            leaderboardRetryAttempt = 0;
            setLeaderboardNotification('empty', `No players in Season ${season} yet.`);
            await resetStats();
            return;
        }

        leaderboardNeedsRetry = false;
        leaderboardRetryAttempt = 0;
        setLeaderboardNotification('hidden');

        // Update everything
        leaderboardData = newLeaderboardData;
        calculatePlaces(leaderboardData);

        if (EngineState.isOnMainPage) {
            addColorIndicators(leaderboardData);
            calculateOverallStats(leaderboardData);

            // raid-notifications.js
            checkRecentPlayers(leaderboardData);
        }
    } catch (error) {
        console.error('Error loading season data:', error);
        setLeaderboardNotification('error', 'Could not load the leaderboard. Retrying...');
        scheduleLeaderboardRetry(season);

        return;
    } finally {
        if (!newLeaderboardData || newLeaderboardData.length === 0) {
            return;
        }

        if (EngineState.isOnMainPage) {
            const updateMode = AutoUpdater.getUpdateMode();
            const isAutoUpdateEnabled = AutoUpdater.getStatus();

            const shouldSkipUpdate =
                areLeaderboardsEqual(oldLeaderboardData, newLeaderboardData) &&
                isAutoUpdateEnabled &&
                updateMode === 'normal';

            if (shouldSkipUpdate) {
                console.log(`[loadSeasonData] Skipping update - normal mode, data unchanged`);
            } else {
                if (!areLeaderboardsEqual(oldLeaderboardData, newLeaderboardData)) {
                    console.log(`[loadSeasonData] Data changed, updating...`);
                } else if (updateMode === 'force') {
                    console.log(`[loadSeasonData] Force mode enabled, updating even without changes...`);
                } else if (!isAutoUpdateEnabled) {
                    console.log(`[loadSeasonData] Auto-update disabled.`);
                }

                if (SettingsHelper.get('lbToggle')) {
                    await displaySimpleLeaderboard(leaderboardData);
                } else {
                    await displayLeaderboard(leaderboardData);
                }
                oldLeaderboardData = [...leaderboardData];
            }
        }

        EngineState.isDataReady = true;
    }
}

function areLeaderboardsEqual(oldData, newData) {
    if (!oldData || !newData) return false;
    if (oldData.length !== newData.length) return false;

    const oldHash = oldData.map(p => `${p.name}_${p.absoluteLastTime}_${p.pmcKills}_${p.teamTag || ''}`).join('|');
    const newHash = newData.map(p => `${p.name}_${p.absoluteLastTime}_${p.pmcKills}_${p.teamTag || ''}`).join('|');

    return oldHash === newHash;
}

/**
 * Loads managed teams from the backend and indexes them by tag and member id.
 * Keeps the previous data if the request fails.
 */
async function loadManagedTeams() {
    const data = await apiFetch(ApiPaths.teamsPath, {
        showErrorToast: false,
        timeout: 8000
    });

    if (!data || !data.success || !Array.isArray(data.teams)) {
        return false;
    }

    const nextTeams = data.teams;
    const nextMembers = new Map();
    const nextTags = new Map();

    nextTeams.forEach(team => {
        const tagKey = String(team.tag || '').toUpperCase();
        if (tagKey) nextTags.set(tagKey, team);

        (team.members || []).forEach(member => {
            if (member && member.id) {
                nextMembers.set(String(member.id), team);
            }
        });
    });

    managedTeams = nextTeams;
    managedTeamsByMemberId = nextMembers;
    managedTeamsByTag = nextTags;
    managedTeamsLoaded = true;
    return true;
}

/**
 * Replaces player team tags with the managed team tag (or clears them).
 * Team membership is authoritative, so legacy season tags are ignored.
 */
function applyManagedTeamTags(players) {
    if (!managedTeamsLoaded || !Array.isArray(players)) return;

    players.forEach(player => {
        const team = managedTeamsByMemberId.get(String(player.id || '')) || null;
        player.teamTag = team ? team.tag : '';
    });
}

function findManagedTeamByTag(tag) {
    return managedTeamsByTag.get(String(tag || '').toUpperCase()) || null;
}

function getManagedTeamForPlayer(playerId) {
    return managedTeamsByMemberId.get(String(playerId || '')) || null;
}

/**
 * Renders the full leaderboard table with batched processing
 * @param {Array<Object>} data - Array of player objects for the current season (aka leaderboardData)
 * @returns {Promise<void>}
 */
async function displayLeaderboard(data) {
    // Pre-filter
    const validPlayers = data.filter(player => {
        if (player.isCasual && SettingsHelper.get('casualToggle')) return false;
        // TODO: Make the selection tool to filter players instead of single toggles
        //if (player.isHardcore && SettingsHelper.get('casualToggle')) return false;
        if (player.permBanned) return false;
        return true;
    });

    EngineState.isRenderingLeaderboard = true;
    const BATCH_SIZE = 50;
    let currentIndex = 0;

    const tempTableBody = document.createElement('tbody');
    tempTableBody.style.display = 'none';

    // Batching
    const processBatches = () => {
        return new Promise((resolve) => {
            const processNextBatch = () => {
                const startTime = performance.now();
                const endIndex = Math.min(currentIndex + BATCH_SIZE, validPlayers.length);

                for (let i = currentIndex; i < endIndex; i++) {
                    const player = validPlayers[i];
                    const row = createPlayerRow(player);
                    tempTableBody.appendChild(row);
                }

                currentIndex = endIndex;

                // Check if we should yield to event loop
                const elapsed = performance.now() - startTime;

                if (currentIndex < validPlayers.length) {
                    if (elapsed > 16) { // Took longer than 1 frame, yield
                        setTimeout(processNextBatch, 0);
                    } else {
                        processNextBatch();
                    }
                } else {
                    resolve();
                }
            };

            processNextBatch();
        });
    };

    // Wait for all batches to complete
    await processBatches();

    // render
    const mainTable = document.querySelector('#leaderboardTable');
    const currentTableBody = mainTable.querySelector('tbody');
    mainTable.replaceChild(tempTableBody, currentTableBody);
    tempTableBody.style.display = '';

    mainTable.removeEventListener('click', handleLeaderboardRowClick);
    mainTable.addEventListener('click', handleLeaderboardRowClick);

    if (typeof window.refreshPlayerSearch === 'function') {
        window.refreshPlayerSearch();
    }

    applyLeaderboardSort();

    EngineState.isRenderingLeaderboard = false;
}

/**
 * One click handler for both the full and the simple leaderboard rows.
 */
function handleLeaderboardRowClick(e) {
    const playerCell = e.target.closest('.player-name-wrapper, .player-name[data-player-id]');
    if (playerCell && playerCell.dataset.playerId) {
        openProfile(playerCell.dataset.playerId);
    }
    const teamCell = e.target.closest('.teamtag');
    if (teamCell && teamCell.dataset.team) {
        openTeam(teamCell.dataset.team);
    }
}

// Rank cell with a medal style for the top three places
function getRankCellHTML(player) {
    const rankNumber = Number(player.rank);
    const topClass = Number.isInteger(rankNumber) && rankNumber >= 1 && rankNumber <= 3
        ? ` rank-${rankNumber}`
        : '';
    return `<td class="rank${topClass}"><span class="rank-chip">${escapeHtml(String(player.rank ?? '-'))}</span></td>`;
}

// #region Leaderboard sorting
const LEADERBOARD_SORT_STORAGE_KEY = 'sptlbLeaderboardSort';
const LEADERBOARD_SORT_DEFAULT_DIRECTIONS = {
    rank: 'asc',
    team: 'asc',
    name: 'asc',
    lastPlayed: 'desc',
    totalRaids: 'desc',
    survivedToDiedRatio: 'desc',
    killToDeathRatio: 'desc',
    averageLifeTime: 'desc',
    totalScore: 'desc'
};

const LeaderboardSort = {
    key: 'totalScore',
    direction: 'desc',
    initialized: false
};

function loadLeaderboardSortPreference() {
    try {
        const saved = JSON.parse(localStorage.getItem(LEADERBOARD_SORT_STORAGE_KEY) || 'null');
        if (saved && Object.prototype.hasOwnProperty.call(LEADERBOARD_SORT_DEFAULT_DIRECTIONS, saved.key) &&
            (saved.direction === 'asc' || saved.direction === 'desc')) {
            LeaderboardSort.key = saved.key;
            LeaderboardSort.direction = saved.direction;
        }
    } catch (error) {
        // Ignore unreadable storage and keep the default order
    }
}

function saveLeaderboardSortPreference() {
    try {
        localStorage.setItem(LEADERBOARD_SORT_STORAGE_KEY, JSON.stringify({
            key: LeaderboardSort.key,
            direction: LeaderboardSort.direction
        }));
    } catch (error) {
        // Storage can be full or blocked; sorting still works for this page view
    }
}

function getLeaderboardSortValue(player, key) {
    if (!player) return null;
    const numeric = (value) => {
        const number = Number(value);
        return Number.isFinite(number) ? number : null;
    };

    switch (key) {
        case 'rank': {
            const rank = Number(player.rank);
            return Number.isFinite(rank) ? rank : null;
        }
        case 'team':
            return player.teamTag ? String(player.teamTag).trim() : null;
        case 'name':
            return player.name ? String(player.name) : null;
        case 'lastPlayed': {
            const value = numeric(player.lastPlayed) ?? numeric(player.absoluteLastTime);
            return value && value > 0 ? value : null;
        }
        case 'totalRaids': {
            const raids = (numeric(player.pmcRaids) || 0) + (numeric(player.scavRaids) || 0);
            return Number.isFinite(raids) ? raids : null;
        }
        case 'survivedToDiedRatio':
            return numeric(player.survivalRate);
        case 'killToDeathRatio':
            return numeric(player.killToDeathRatio);
        case 'averageLifeTime':
            return numeric(player.averageLifeTime);
        case 'totalScore': {
            const score = numeric(player.totalScore);
            return score !== null && score > 0 ? score : null;
        }
        default:
            return null;
    }
}

function compareLeaderboardValues(a, b, direction) {
    const aMissing = a === null || a === undefined || a === '';
    const bMissing = b === null || b === undefined || b === '';
    if (aMissing && bMissing) return 0;
    if (aMissing) return 1;
    if (bMissing) return -1;

    if (typeof a === 'number' && typeof b === 'number') {
        return direction === 'asc' ? a - b : b - a;
    }

    const result = String(a).localeCompare(String(b), undefined, { sensitivity: 'base', numeric: true });
    return direction === 'asc' ? result : -result;
}

function applyLeaderboardSort() {
    const tbody = document.querySelector('#leaderboardTable tbody');
    if (!tbody) return;

    const allRows = Array.from(tbody.children).filter(child => child.tagName === 'TR');
    const dataRows = allRows.filter(row => !row.classList.contains('search-empty-row'));
    const extraRows = allRows.filter(row => row.classList.contains('search-empty-row'));

    const lookup = new Map();
    if (typeof leaderboardData !== 'undefined' && Array.isArray(leaderboardData)) {
        leaderboardData.forEach(player => {
            if (player && player.id) lookup.set(String(player.id), player);
        });
    }

    const entries = dataRows.map((row, index) => {
        const id = row.querySelector('[data-player-id]')?.getAttribute('data-player-id');
        return {
            row,
            index,
            player: id ? lookup.get(String(id)) : null
        };
    });

    entries.sort((a, b) => {
        const aValue = getLeaderboardSortValue(a.player, LeaderboardSort.key);
        const bValue = getLeaderboardSortValue(b.player, LeaderboardSort.key);
        const result = compareLeaderboardValues(aValue, bValue, LeaderboardSort.direction);
        return result !== 0 ? result : a.index - b.index;
    });

    const fragment = document.createDocumentFragment();
    entries.forEach(entry => fragment.appendChild(entry.row));
    extraRows.forEach(row => fragment.appendChild(row));
    tbody.appendChild(fragment);

    updateLeaderboardSortHeaders();
}

function updateLeaderboardSortHeaders() {
    document.querySelectorAll('#leaderboardTable thead th[data-sort]').forEach(th => {
        const isActive = th.dataset.sort === LeaderboardSort.key;
        const sortValue = isActive
            ? (LeaderboardSort.direction === 'asc' ? 'ascending' : 'descending')
            : 'none';
        th.setAttribute('aria-sort', sortValue);
    });
}

function setLeaderboardSort(key) {
    if (!Object.prototype.hasOwnProperty.call(LEADERBOARD_SORT_DEFAULT_DIRECTIONS, key)) return;

    if (LeaderboardSort.key === key) {
        LeaderboardSort.direction = LeaderboardSort.direction === 'asc' ? 'desc' : 'asc';
    } else {
        LeaderboardSort.key = key;
        LeaderboardSort.direction = LEADERBOARD_SORT_DEFAULT_DIRECTIONS[key];
    }

    saveLeaderboardSortPreference();
    applyLeaderboardSort();
}

function initLeaderboardSorting() {
    const table = document.getElementById('leaderboardTable');
    if (!table) return;

    loadLeaderboardSortPreference();

    table.querySelectorAll('thead th[data-sort] .sort-button').forEach(button => {
        button.addEventListener('click', () => {
            const th = button.closest('th[data-sort]');
            if (th) setLeaderboardSort(th.dataset.sort);
        });
    });

    updateLeaderboardSortHeaders();
    applyLeaderboardSort();
    LeaderboardSort.initialized = true;
}

document.addEventListener('DOMContentLoaded', initLeaderboardSorting);
// #endregion

// Extracted row rendering
function createPlayerRow(player) {
    const row = document.createElement('tr');
    let lastGame;

    // Check HeartbeatMonitor
    const playerStatus = window.heartbeatMonitor.getPlayerStatus(player.id);

    if (!player.banned) {
        const lastOnlineTime = heartbeatMonitor.isOnline(player.id)
            ? '<span class="player-status-lb-online">Online</span>'
            : window.heartbeatMonitor.getLastOnlineTime(playerStatus.lastUpdate || player.absoluteLastTime);

        if (heartbeatMonitor.isOnline(player.id)) {
            const isInRaid = playerStatus.status === 'in_raid' || playerStatus.status === 'in_transit';

            if (isInRaid) {
                lastGame = `<span class="player-status-lb ${playerStatus.statusClass}">
            ${playerStatus.statusText} 
            <span class="raid-dots">
                <span class="r-dot"></span>
                <span class="r-dot"></span>
                <span class="r-dot"></span>
            </span>
        </span>`;
            } else {
                lastGame = `<span class="player-status-lb ${playerStatus.statusClass}">
            ${playerStatus.statusText} 
            <span id="blink"></span>
        </span>`;
            }
        } else {
            lastGame = `<span class="last-online-time">${lastOnlineTime}</span>`;
        }
    } else {
        lastGame = `<span class="last-online-time">Banned</span>`;
    }

    // Add profile standing
    let badge;
    if (player.banned) {
        badge = `
        <div class="badge-lb tooltip">
            <em class="fa-solid fa-triangle-exclamation" style="color:rgba(255, 110, 100, 1);"></em>
            <span class="tooltiptext">Profile is banned</span>
        </div>`;
    } else if (player?.suspicious && !player.isCasual && !player.isHardcore) {
        badge = `
        <div class="badge-lb tooltip">
            <em class="fa-solid fa-triangle-exclamation" style="color:rgb(255, 214, 100);"></em>
            <span class="tooltiptext">Marked as suspicious by SkillIssueDetector™ (Beta)</span>
        </div>`;
    } else if (player.isHardcore) {
        badge = `     
        <div class="badge-lb tooltip">
            <img src="../media/legacy/icon_kia.png" width="30" height="30">
            <span class="tooltiptext">Player is in Hardcore Mode</span>
        </div>`;
    } else {
        const boostValue = player.boostPerc || 0;
        const boostColor = boostValue >= 1 && boostValue <= 3 ? 'rgba(142, 255, 189, 1)' :
            boostValue > 3 ? 'rgba(100, 200, 255, 1)' :
                boostValue < 0 ? 'rgba(255, 110, 100, 1)' : 'rgba(255, 255, 255, 1)';

        const boostIcon = boostValue > 0 ? 'fa-arrow-up' : boostValue < 0 ? 'fa-arrow-down' : 'fa-arrows-to-dot';

        badge = `
        ${isPremium(player) ? `
        <div class="badge-lb tooltip" style="display: inline !important;">
            <em class='fa-solid fa-shield' style="color:rgb(100, 255, 165);"></em>
            <span class="tooltiptext" style="bottom: 170%;">Profile in good standing</span>
        </div>
        <div class="badge-lb tooltip badge-premium" style="display: inline !important;">
            <em class="fa-solid fa-bolt"></em>
            <span class="tooltiptext" style="bottom: 170%;">Premium BattlePass Owner</span>
        </div>
        <div class="boost-container tooltip">
            <span class="boost-value">${boostValue.toFixed(1)}%</span>
            <em class='fa-solid ${boostIcon}' style="color:${boostColor}; font-size:0.8em"></em>
            <span class="tooltiptext">
                ${getBoostDescription(boostValue)}
            </span>
        </div>
        ` : `
        <div class="badge-lb tooltip">
            <em class='fa-solid fa-shield' style="color:rgb(100, 255, 165);"></em>
            <span class="tooltiptext">Profile in good standing</span>
        </div>
        <div class="boost-container tooltip">
            <span class="boost-value">${boostValue.toFixed(1)}%</span>
            <em class='fa-solid ${boostIcon}' style="color:${boostColor}; font-size:0.8em"></em>
            <span class="tooltiptext">
                ${getBoostDescription(boostValue)}
            </span>
        </div> `}
        `
    }

    // Account type handling
    const name = renderUsernameHTML(player);

    // Get Rank
    const playerRating = player.networkRaids ?? 0;
    const rank = getRank(playerRating);
    const rankHTML = `
        <div class="badge-lb tooltip player-rank-leaderboard">
            <img loading="lazy" src="${rank.image}" height="20" alt="Rank Image"> 
            <span class="tooltiptext">${rank.fullName}</span>
        </div>
    `

    // Prestige icon
    const prestigeImg = [1, 2, 3, 4, 5, 6].includes(player.prestige)
        ? `<img loading="lazy" src="media/leaderboard_icons/Prestige_Icon${player.prestige}.png" style="width: 25px; height: 25px" class="prestige-icon" alt="Prestige ${player.prestige}">`
        : '';

    // Skill rank label
    const rankLabel = player.isCasual ? 'Casual' : getRankLabel(player.totalScore);

    row.innerHTML = `
        ${getRankCellHTML(player)}
        <td class="teamtag" data-team="${escapeHtml(player.teamTag ? player.teamTag : ``)}">${player.teamTag ? `[${escapeHtml(player.teamTag)}]` : ``}</td>
        <td class="player-name-wrapper" data-player-id="${player.id || '0'}">
                ${`<img loading="lazy" class="lb-profile-picture" src="${player.profilePicture || `/api/data/pmc_avatars/${player.permaLink}` || 'media/default_avatar.png'}" onerror="this.src='media/default_avatar.png';"  alt="Avatar"/>`}
                ${name} ${prestigeImg} ${rankHTML}
        </td>
        <td>${lastGame || 'N/A'}</td>
        <td><button class="main-button" onclick="copyProfile('${player.id}')"> Share <i class="fa-solid fa-share-from-square"></i> </button></td>
        <td>${badge}</td>
        <td>${player.pmcRaids} / ${player.scavRaids ?? 0} (${player.pmcRaids + player.scavRaids ?? 0})</td>
        <td class="${player.survivedToDiedRatioClass}">${player.survivalRate}%</td>
        <td class="${player.killToDeathRatioClass}">${player.killToDeathRatio}</td>
        <td class="${player.averageLifeTimeClass}">${formatSeconds(player.averageLifeTime)}</td>
        <td>${!player.totalScore || player.totalScore <= 0 ? 'Calibrating...' : player.totalScore.toFixed(3)} ${!player.totalScore || player.totalScore <= 0 ? '' : `(${rankLabel})`}</td>
        <td class="${player.versionStatus}">${escapeHtml(player.sptVer)}</td>
    `;

    return row;
}

/**
 * Renders a simplified leaderboard table without profile pictures, account type icons,
 * prestige badges, or rank decorations.
 * @param {Array<Object>} data - Array of player objects for the current season
 * @returns {Promise<void>}
 */
async function displaySimpleLeaderboard(data) {
    const tempTableBody = document.createElement('tbody');
    tempTableBody.style.display = 'none';

    // Process players sequentially for proper ordering
    const fragment = document.createDocumentFragment();
    data.forEach(player => {
        const row = document.createElement('tr');

        const nowInSeconds = Math.floor(Date.now() / 1000);
        const fifteenDaysInSeconds = 15 * 24 * 60 * 60;

        // Player was online for more 15 days, skip to render less jank
        // Top 50 will always be shown
        // Will not work when autoUpdater is off
        if (player.rank > 50 && player.absoluteLastTime < nowInSeconds - fifteenDaysInSeconds && AutoUpdater.getStatus()) {
            return;
        }

        if (player.isCasual && SettingsHelper.get('casualToggle')) {
            return;
        }

        if (player.permBanned) return;

        // Check HeartbeatMonitor
        const playerStatus = window.heartbeatMonitor.getPlayerStatus(player.id);

        let lastGame;
        if (!player.banned) {
            // For lastGame
            if (window.heartbeatMonitor.isOnline(player.id)) {
                const isInRaid = playerStatus.status === 'in_raid' || playerStatus.status === 'in_transit';

                if (isInRaid) {
                    lastGame = `<span class="player-status-lb ${playerStatus.statusClass}">
            ${playerStatus.statusText}
            <span class="raid-dots">
                <span class="r-dot"></span>
                <span class="r-dot"></span>
                <span class="r-dot"></span>
            </span>
        </span>`;
                } else {
                    lastGame = `<span class="player-status-lb ${playerStatus.statusClass}">
            ${playerStatus.statusText}
            <span id="blink"></span>
        </span>`;
                }
            } else {
                const lastOnlineTime = window.heartbeatMonitor.getLastOnlineTime(playerStatus.lastUpdate || player.absoluteLastTime);

                lastGame = `<span class="last-online-time">${lastOnlineTime}</span>`;
            }
        } else {
            lastGame = `<span class="last-online-time">Banned</span>`;
        }

        // Add profile standing
        let badge;
        if (player.banned) {
            badge = `
            <div class="badge-lb tooltip">
                <em class="fa-solid fa-triangle-exclamation" style="color:rgba(255, 110, 100, 1);"></em>
                <span class="tooltiptext">Profile is banned</span>
            </div>`;
        } else if (player?.suspicious && !player.isCasual && !player.isHardcore) {
            badge = `
            <div class="badge-lb tooltip">
                <em class="fa-solid fa-triangle-exclamation" style="color:rgb(255, 214, 100);"></em>
                <span class="tooltiptext">Marked as suspicious by SkillIssueDetector™ (Beta)</span>
            </div>`;
        } else if (player.isHardcore) {
            badge = `
            <div class="badge-lb tooltip">
                <img src="../media/legacy/icon_kia.png" width="30" height="30">
                <span class="tooltiptext">Player is in Hardcore Mode</span>
            </div>`;
        } else {
            const boostValue = player.boostPerc || 0;
            const boostColor = boostValue >= 1 && boostValue <= 3 ? 'rgba(142, 255, 189, 1)' :
                boostValue > 3 ? 'rgba(100, 200, 255, 1)' :
                    boostValue < 0 ? 'rgba(255, 110, 100, 1)' : 'rgba(255, 255, 255, 1)';

            const boostIcon = boostValue > 0 ? 'fa-arrow-up' : boostValue < 0 ? 'fa-arrow-down' : 'fa-arrows-to-dot';

            badge = `
            ${isPremium(player) ? `
            <div class="badge-lb tooltip" style="display: inline !important;">
                <em class='fa-solid fa-shield' style="color:rgb(100, 255, 165);"></em>
                <span class="tooltiptext" style="bottom: 170%;">Profile in good standing</span>
            </div>
            <div class="badge-lb tooltip badge-premium" style="display: inline !important;">
                <em class="fa-solid fa-bolt"></em>
                <span class="tooltiptext" style="bottom: 170%;">Premium BattlePass Owner</span>
            </div>
            <div class="boost-container tooltip">
                <span class="boost-value">${boostValue.toFixed(1)}%</span>
                <em class='fa-solid ${boostIcon}' style="color:${boostColor}; font-size:0.8em"></em>
                <span class="tooltiptext">
                    ${getBoostDescription(boostValue)}
                </span>
            </div>
            ` : `
            <div class="badge-lb tooltip">
                <em class='fa-solid fa-shield' style="color:rgb(100, 255, 165);"></em>
                <span class="tooltiptext">Profile in good standing</span>
            </div>
            <div class="boost-container tooltip">
                <span class="boost-value">${boostValue.toFixed(1)}%</span>
                <em class='fa-solid ${boostIcon}' style="color:${boostColor}; font-size:0.8em"></em>
                <span class="tooltiptext">
                    ${getBoostDescription(boostValue)}
                </span>
            </div> `}
            `
        }

        // Skill rank label
        const rankLabel = player.isCasual ? 'Casual' : getRankLabel(player.totalScore);

        row.innerHTML = `
            ${getRankCellHTML(player)}
            <td class="teamtag" data-team="${escapeHtml(player.teamTag ? player.teamTag : ``)}">${player.teamTag ? `[${escapeHtml(player.teamTag)}]` : ``}</td>
            <td class="player-name" style="height: 33px;" data-player-id="${player.id || '0'}">
                <span>${escapeHtml(player.name)}</span>
            </td>
            <td>${lastGame || 'N/A'}</td>
            <td><button class="main-button" onclick="copyProfile('${player.id}')"> Share <i class="fa-solid fa-share-from-square"></i> </button></td>
            <td>${badge}</td>
            <td>${player.pmcRaids} / ${player.scavRaids ?? 0} (${player.pmcRaids + player.scavRaids ?? 0})</td>
            <td class="${player.survivedToDiedRatioClass}">${player.survivalRate}%</td>
            <td class="${player.killToDeathRatioClass}">${player.killToDeathRatio}</td>
            <td class="${player.averageLifeTimeClass}">${formatSeconds(player.averageLifeTime)}</td>
            <td>${!player.totalScore || player.totalScore <= 0 ? 'Calibrating...' : player.totalScore.toFixed(3)} ${!player.totalScore || player.totalScore <= 0 ? '' : `(${rankLabel})`}</td>
            <td>${escapeHtml(player.sptVer)}</td>
        `

        fragment.appendChild(row)
    });

    tempTableBody.appendChild(fragment);

    const mainTable = document.querySelector('#leaderboardTable');
    const currentTableBody = mainTable.querySelector('tbody');
    mainTable.replaceChild(tempTableBody, currentTableBody);
    tempTableBody.style.display = '';

    // One shared click handler, so repeated renders do not stack handlers
    mainTable.removeEventListener('click', handleLeaderboardRowClick);
    mainTable.addEventListener('click', handleLeaderboardRowClick);

    if (typeof window.refreshPlayerSearch === 'function') {
        window.refreshPlayerSearch();
    }

    applyLeaderboardSort();

    EngineState.isDataReady = true;
}

/**
 * Re-renders the leaderboard with the current display settings.
 * Used after a settings toggle changes the rendering mode or the casual filter.
 */
async function rerenderLeaderboard() {
    if (typeof EngineState === 'undefined' || !EngineState.isOnMainPage) return;
    if (typeof leaderboardData === 'undefined' || !Array.isArray(leaderboardData) || leaderboardData.length === 0) return;
    if (EngineState.isRenderingLeaderboard) return;

    if (SettingsHelper.get('lbToggle')) {
        await displaySimpleLeaderboard(leaderboardData);
    } else {
        await displayLeaderboard(leaderboardData);
    }
}

window.rerenderLeaderboard = rerenderLeaderboard;

/**
 * Returns an array of text (date) depending on when was Unix timestamp set to
 * @param {Array<Object>} unixTimestamp - Unix timestamp
 * @returns Array of text (date)
 * @example In game <div id="blink"></div> | 1d ago | 1m 2d ago
 *
 */
function formatLastPlayed(unixTimestamp) {
    if (typeof unixTimestamp !== 'number' || unixTimestamp <= 0) {
        return 'Unknown';
    }

    const date = new Date(unixTimestamp * 1000);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    const diffInMinutes = Math.floor(diffInSeconds / 60);

    if (diffInMinutes < 30) {
        return '<span class="player-status-lb player-status-lb-finished">Finished Raid <div id="blink"></div></span>';
    }

    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) {
        return `${diffInHours}h ago`;
    }

    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays === 1) {
        return '1d ago';
    }
    if (diffInDays < 30) {
        return `${diffInDays}d ago`;
    }

    const diffInMonths = Math.floor(diffInDays / 30);
    const remainingDays = diffInDays % 30;
    if (diffInMonths < 12) {
        return `${diffInMonths}mo${remainingDays > 0 ? ` ${remainingDays}d` : ''} ago`;
    }

    const diffInYears = Math.floor(diffInMonths / 12);
    const remainingMonths = diffInMonths % 12;
    return `${diffInYears}y${remainingMonths > 0 ? ` ${remainingMonths}mo` : ''} ago`;
}

// Add color indicators to player stats
function addColorIndicators(data) {
    data.forEach(player => {
        // SPT Version
        if (player.sptVer) {
            const playerParts = player.sptVer.split('.').map(Number);

            if (playerParts[0] === 4 && playerParts[1] === 1) {
                // 4.1.x
                player.versionStatus = 'good';
            } else {
                player.versionStatus = 'lts';
            }
        }

        // Survived/Died Ratio
        if (player.survivalRate < 30) {
            player.survivedToDiedRatioClass = 'bad'
        } else if (player.survivalRate < 55) {
            player.survivedToDiedRatioClass = 'average'
        } else if (player.survivalRate < 70) {
            player.survivedToDiedRatioClass = 'good'
        } else {
            player.survivedToDiedRatioClass = 'impressive'
        }

        // Kill/Death Ratio
        if (player.killToDeathRatio < 3) {
            player.killToDeathRatioClass = 'bad'
        } else if (player.killToDeathRatio < 5) {
            player.killToDeathRatioClass = 'average'
        } else if (player.killToDeathRatio < 15) {
            player.killToDeathRatioClass = 'good'
        } else {
            player.killToDeathRatioClass = 'impressive'
        }

        if (player.averageLifeTime < 550) {
            player.averageLifeTimeClass = 'bad';
        } else if (player.averageLifeTime < 600) {
            player.averageLifeTimeClass = 'average'
        } else if (player.averageLifeTime < 950) {
            player.averageLifeTimeClass = 'good'
        } else {
            player.averageLifeTimeClass = 'impressive'
        }
    })
}

// Convert time string to seconds
function convertTimeToSeconds(time) {
    if (!time) return 0
    const [minutes, seconds] = time.split(':').map(Number)
    return minutes * 60 + seconds
}

/**
 * Sorts leaderboard data by totalScore (descending) and assigns rank numbers and medal emojis.
 * Banned players have their stats zeroed out, are pushed to the bottom of the sort order.
 * @param {Array<Object>} data - Array of player objects to rank. Each object is mutated with
 *   updated rank (number|string), medal (string), and for banned players, zeroed stat fields
 * @returns {Promise<void>}
 */
async function calculatePlaces(data) {
    data.forEach((player) => {
        if (player.banned) {
            player.totalScore = 0;
            player.damage = 0;
            player.killToDeathRatio = 0;
            player.averageLifeTime = 0;
            player.pmcRaids = 0;
            player.scavRaids = 0;
            player.survivalRate = 0;
            player.rank = "BANNED";
            player.profilePicture = "media/default_banned.png";
            player.survivedToDiedRatio = 0;
            return;
        }

        if (player.forbidNameChange) {
            player.profilePicture = "media/default_banned.png";
        }

        if (player.isCasual) {
            player.rank = "Casual";
        }
    });

    // Sorting only non banned players
    data.sort((a, b) => {
        if (a.banned && !b.banned) return 1;
        if (!a.banned && b.banned) return -1;

        return b.totalScore - a.totalScore;
    });

    let rankCounter = 1;

    data.forEach((player) => {
        if (player.banned || player.isCasual) {
            return;
        }

        player.rank = rankCounter;

        rankCounter++;
    });
}

// Get skill rank label
function getRankLabel(totalScore) {
    const thresholds = [
        { value: 15, label: 'L-' },
        { value: 25, label: 'L' },
        { value: 35, label: 'L+' },
        { value: 45, label: 'M-' },
        { value: 55, label: 'M' },
        { value: 65, label: 'M+' },
        { value: 72, label: 'H-' },
        { value: 78, label: 'H' },
        { value: 84, label: 'H+' },
        { value: 90, label: 'P-' },
        { value: 94, label: 'P' },
        { value: 97, label: 'P+' }
    ];

    const result = thresholds.find(t => totalScore < t.value);
    return result ? result.label : 'G';
}

// Calculate all stats + dynamic update support
function calculateOverallStats(data) {
    // Save old values before calculating new ones
    const previousStats = {
        raids: PrevStats.raids,
        kills: PrevStats.kills,
        deaths: PrevStats.deaths,
        damage: PrevStats.damage,
        kdr: PrevStats.kdr,
        survival: PrevStats.survival,
        players: PrevStats.validPlayers,
        totalPlayers: PrevStats.totalPlayers,
        onlinePlayers: PrevStats.onlinePlayers,
        totalPlayTime: PrevStats.playTime
    };

    // Reset counters
    let totalRaids = 0;
    let totalKills = 0;
    let totalDeaths = 0;
    let totalDamage = 0;
    let totalKDR = 0;
    let totalSurvival = 0;
    let validPlayers = 0;
    let onlinePlayers = window.heartbeatMonitor.getOnlineCount();
    let totalPlayTime = 0;

    data.forEach(player => {
        if (!player.banned && !player.isCasual) {
            const pmcRaids = player.pmcRaids || 0;
            const survivalRate = Math.min(100, Math.max(0, parseFloat(player.survivalRate) || 0));
            const rawKills = parseFloat(player.pmcKills) || 0;
            const rawKDR = parseFloat(player.killToDeathRatio);
            const kdr = isFinite(rawKDR) && rawKDR >= 0 ? rawKDR : 0;

            if (pmcRaids > 0 && rawKills >= 0) {
                const deaths = kdr > 0 ? rawKills / kdr : pmcRaids;

                totalRaids += pmcRaids;
                totalKills += rawKills;
                totalDeaths += deaths;
                totalDamage += parseFloat(player.damage) || 0;

                totalKDR += kdr;
                totalSurvival += survivalRate;
                validPlayers++;
            }
        }

        if (player.totalPlayTime) {
            totalPlayTime += Math.floor(player.totalPlayTime / 60);
        }
    });

    // Calculate averages
    const averageKDR = totalDeaths > 0 ? totalKills / totalDeaths : 0;
    const averageSurvival = validPlayers > 0 ? totalSurvival / validPlayers : 0;
    const totalPlayers = data.length;

    // Update old values for next animation
    PrevStats.raids = totalRaids;
    PrevStats.kills = totalKills;
    PrevStats.deaths = totalDeaths;
    PrevStats.damage = totalDamage;
    PrevStats.kdr = averageKDR;
    PrevStats.survival = averageSurvival;
    PrevStats.validPlayers = validPlayers;
    PrevStats.totalPlayers = totalPlayers;
    PrevStats.onlinePlayers = onlinePlayers;
    PrevStats.playTime = totalPlayTime;

    // Animate from previous values
    animateNumber('totalRaids', totalRaids, 0, previousStats.raids);
    animateNumber('totalKills', Math.round(totalKills), 0, previousStats.kills);
    animateNumber('totalDeaths', Math.round(totalDeaths), 0, previousStats.deaths);
    animateNumber('totalDamage', totalDamage, 0, previousStats.damage);
    animateNumber('averageKDR', averageKDR, 2, previousStats.kdr);
    animateNumber('averageSurvival', averageSurvival, 2, previousStats.survival);
    animateNumber('totalPlayers', totalPlayers, 0, previousStats.totalPlayers);
    animateNumber('onlinePlayers', onlinePlayers, 0, previousStats.onlinePlayers);
    animateNumber('totalPlayTime', totalPlayTime, 0, previousStats.totalPlayTime);

    // Welcome screen yes
    if (localStorage.getItem('welcomeClosed') !== 'true') {
        animateNumber('Raids', totalRaids, 0, previousStats.raids);
        animateNumber('Kills', Math.round(totalKills), 0, previousStats.kills);
        animateNumber('Players', totalPlayers, 0, previousStats.totalPlayers);
        animateNumber('Deaths', Math.round(totalDeaths), 0, previousStats.deaths);
    }
}

/**
 * Resets global statistic counters when called
 * @returns {Promise<void>}
 */
function resetStats() {
    animateNumber('totalDeaths', 0);
    animateNumber('totalRaids', 0);
    animateNumber('totalKills', 0);
    animateNumber('totalDamage', 0);
    animateNumber('averageKDR', 0, 2);
    animateNumber('averageSurvival', 0, 2);
}

/**
 * Animates the number(s) if called using odometer.js
 * 
 * @returns {Promise<void>}
 */
function animateNumber(elementId, targetValue, decimals = 0, startValue = null) {
    const element = document.getElementById(elementId);
    if (!element) return;

    const suffix = elementId === 'averageSurvival' ? '%' : '';
    const formatValue = value => {
        return (decimals > 0 ? value.toFixed(decimals) : Math.round(value)) + suffix;
    };

    element.innerHTML = formatValue(startValue);
    element.innerHTML = formatValue(targetValue);
}

// Save current stats to localStorage
function saveCurrentStats() {
    const stats = {
        raids: PrevStats.raids,
        kills: PrevStats.kills,
        deaths: PrevStats.deaths,
        damage: PrevStats.damage,
        kdr: PrevStats.kdr,
        survival: PrevStats.survival,
        players: PrevStats.validPlayers,
        totalPlayers: PrevStats.totalPlayers,
        onlinePlayers: PrevStats.onlinePlayers,
        totalPlayTime: PrevStats.playTime
    };

    localStorage.setItem('leaderboardStats', JSON.stringify(stats));
}