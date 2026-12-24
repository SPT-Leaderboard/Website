//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ /
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/

// #region Stand-ins for live features
window.heartbeatMonitor = {
    getPlayerStatus: () => ({ isOnline: false, raidDetails: null, lastUpdate: 0 }),
    isOnline: () => false,
    getOnlineCount: () => 0,
    getLastOnlineTime: (time) => time ? new Date(time * 1000).toLocaleDateString('en-GB') : '—'
};
window.AutoUpdater = { setAutoUpdateEnabled() {}, getStatus: () => false, getUpdateMode: () => 'normal', pause() {}, resume() {} };
window.SettingsHelper = { get: () => false };

// app-utils.js starts an online presence ping as soon as it loads
window.keepAliveService?.stop();
window.keepAliveService = null;

// Season files keep none of this, today's data would be wrong for an old season
window.initLastRaids = () => {};
window.getPlayerSeasonalPerks = async () => [];
window.startStatusUpdater = () => ({ stop() {} });
CommentsManager = class { init() {} destroy() {} };
FriendManager = class { async init() {} destroy() {} };
PlayerEquipmentDisplay = class { async createViewModelOverlay() { return null; } };

// Profile customization comes from the season file instead of the API
window.getCustomProfileSettings = async (profileId) => {
    const player = findPlayer(profileId) || {};
    return {
        settings: {
            profileTheme: player.profileTheme ?? 'default',
            usePrestigeStyling: player.usePrestigeStyling,
            prestigeBackground: player.prestigeBackground,
            backgroundReward: player.bp_cardbg,
            mainBackgroundReward: player.bp_mainbg,
            catReward: player.bp_cat,
            pfpStyle: player.bp_pfpstyle,
            pfpBorder: player.bp_pfpbordercolor,
            decal: player.bp_decal,
            about_me: player.profileAboutMe
        },
        showcase: player.showcase || null
    };
};

// The main page clears the #id with replaceState(' '), which <base> would turn into a jump to the root
const nativeReplaceState = history.replaceState.bind(history);
history.replaceState = (data, title, url) =>
    nativeReplaceState(data, title, url === ' ' ? location.pathname + location.search : url);
// #endregion

(() => {
    'use strict';

    const SEASON_URL = isLocalhost ? 'fallbacks/season' : '/api/data/seasons/season';
    const CONFIG_URL = '/api/network/functions/get_season_config.php';
    const DEFAULT_AVATAR = 'media/default_avatar.png';

    // #region Reading messy values
    // Season files changed shape many times: numbers can be strings, fields can be missing or null
    const NUMBER_FIELDS = [
        'pmcLevel', 'scavLevel', 'prestige', 'pmcRaids', 'scavRaids', 'totalRaids', 'survived', 'scavSurvived',
        'pmcKills', 'pmcDeaths', 'scavKills', 'scavDeaths', 'survivalRate', 'scavSurvivalRate',
        'killToDeathRatio', 'scavKillToDeathRatio', 'averageLifeTime', 'scavAverageLifeTime', 'totalScore',
        'damage', 'longestShot', 'longestHeadshot', 'currentWinstreak', 'scavsKilled', 'bossesKilled',
        'pmcPlayTime', 'scavPlayTime', 'totalPlayTime', 'health', 'hydration', 'energy', 'max_hydration',
        'max_energy', 'networkRaids', 'boostPerc', 'premiumUntil', 'banTime', 'banExpires', 'seasonsPlayed',
        'registrationDate', 'registeredOnLeaderboard', 'absoluteLastTime', 'firstSeen'
    ];
    // These are escaped by the profile itself, so they keep their punctuation
    const FREE_TEXT = new Set(['profileAboutMe', 'banReason', 'suspicious_reason']);

    const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
    const hasKeys = (value) => isObject(value) && Object.keys(value).length > 0;
    const flag = (value) => value === true || value === 'true' || value === 1;

    // Parts of the main page put strings into HTML unescaped, so strip what could break out of it
    function clean(value, key) {
        if (typeof value === 'string') return FREE_TEXT.has(key) ? value : value.replace(/[<>"`]/g, '');
        if (Array.isArray(value)) return value.map((item) => clean(item, key));
        if (!isObject(value)) return value;
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [clean(k), clean(v, k)]));
    }

    // Seconds, or "mm:ss" in the first seasons
    function duration(value) {
        if (typeof value === 'string' && value.includes(':')) {
            return value.split(':').reduce((total, part) => total * 60 + Number(part), 0);
        }
        return value;
    }

    // Unix seconds, or "dd.mm.yyyy" in the first seasons
    function timestamp(value) {
        const match = typeof value === 'string' && value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
        if (match) return Date.UTC(match[3], match[2] - 1, match[1]) / 1000;
        return Number(value) > 0 ? Number(value) : undefined;
    }

    // Weapons were stored as {bestWeapon: {name, stats}} or {profileId: {weaponName: {stats}}}
    function readWeapons(player) {
        for (const source of [player.stattrack_weapons, player.weapons, player.modWeaponStats]) {
            if (!isObject(source)) continue;

            const entries = isObject(source.bestWeapon)
                ? [[source.bestWeapon.name, source.bestWeapon]]
                : Object.values(source).filter(isObject).flatMap(Object.entries);

            const weapons = entries
                .filter(([name, weapon]) => name && isObject(weapon?.stats))
                .map(([name, weapon]) => {
                    const stats = {};
                    for (const stat of ['kills', 'headshots', 'totalShots', 'timesLost']) {
                        stats[stat] = Number(weapon.stats[stat]) || 0;
                    }
                    return [name, { ...weapon, stats }];
                });

            if (weapons.length) return Object.fromEntries(weapons);
        }
        return null;
    }

    function pictureUrl(value) {
        let url = typeof value === 'string' ? value : '';
        if (isLocalhost) url = url.replace('/api/data/pmc_avatars/', '/fallbacks/pmc_avatars/');
        // Only web addresses and paths on this site
        return /^(https?:\/\/|\/(?!\/)|media\/)[^'\s]+$/i.test(url) ? url : DEFAULT_AVATAR;
    }

    // Turns a raw row into the shape the main page's code expects
    function normalizePlayer(raw, index) {
        const player = clean(raw);

        player.pmcRaids ??= player.totalRaids;
        player.survivalRate ??= player.survivedToDiedRatio;
        player.averageLifeTime = duration(player.averageLifeTime);
        player.lastPlayed = timestamp(player.lastPlayed) ?? timestamp(player.absoluteLastTime);

        // A missing number stays missing, so it can be shown as missing
        for (const field of NUMBER_FIELDS) {
            const value = player[field];
            const usable = (typeof value === 'number' || typeof value === 'string') && String(value).trim() !== '';
            if (usable && Number.isFinite(Number(value))) player[field] = Number(value);
            else delete player[field];
        }

        for (const field of ['traderInfo', 'hideout', 'completed_quests', 'allAchievements', 'bestStats', 'showcase']) {
            if (!hasKeys(player[field])) delete player[field];
        }

        for (const field of ['banned', 'permBanned', 'isCasual', 'isHardcore', 'suspicious', 'trusted', 'dev', 'isWinner']) {
            player[field] = flag(player[field]);
        }

        player.id = String(player.id || '').replace(/[^\w-]/g, '') || `row-${index}`;
        player.permaLink = String(player.permaLink || '').replace(/[^\w-]/g, '');
        player.name = String(player.name || '').trim() || 'Unnamed player';
        player.teamTag = String(player.teamTag || '').trim();
        player.sptVer = String(player.sptVer || '');
        player.absoluteLastTime ??= player.lastPlayed;
        player.profilePicture = pictureUrl(player.profilePicture);

        // On localhost the profile swaps in a sample showcase, so remember whether the season had one
        player.hasShowcase = hasKeys(player.showcase);

        const weapons = readWeapons(player);
        delete player.stattrack_weapons;
        if (weapons) {
            player.permaLink ||= player.id;
            player.stattrack_weapons = { [player.permaLink]: weapons };
        }

        return player;
    }
    // #endregion

    // #region Loading seasons
    const state = { season: null, request: 0, rendering: Promise.resolve() };
    const byId = (id) => document.getElementById(id);

    function showStatus(message) {
        const status = byId('archiveStatus');
        status.textContent = message;
        status.hidden = !message;
    }

    async function seasonExists(season) {
        try {
            const response = await fetch(`${SEASON_URL}${season}.json`, { method: 'HEAD', cache: 'no-cache' });
            // Some servers answer a missing file with an HTML page and status 200
            return response.ok && !(response.headers.get('content-type') || '').includes('text/html');
        } catch {
            return false;
        }
    }

    async function getCurrentSeason() {
        try {
            const response = await fetch(CONFIG_URL, { cache: 'no-cache' });
            const season = Number((await response.json()).season);
            return Number.isInteger(season) && season > 0 ? season : 0;
        } catch {
            return 0;
        }
    }

    // Every season up to the current one, plus any newer files. Stops after 3 missing files in a row.
    async function findSeasons() {
        const current = await getCurrentSeason();
        const found = [];
        let misses = 0;

        for (let season = 1; season <= 200 && (season <= current || misses < 3); season++) {
            if (await seasonExists(season)) {
                found.push(season);
                misses = 0;
            } else {
                misses++;
            }
        }

        return found;
    }

    function extractRows(data) {
        const list = Array.isArray(data) ? data : data?.leaderboard;
        const rows = Array.isArray(list) ? list : isObject(list) ? Object.values(list) : [];
        return rows.filter(hasKeys);
    }

    async function loadSeason(season, profileId = null) {
        const request = ++state.request;

        state.season = season;
        CURRENT_SEASON = season;
        byId('seasonSelect').value = String(season);
        byId('seasonLabel').textContent = `Season ${season} archive`;
        byId('leaderboardTableWrap').hidden = true;
        leaderboardData = [];
        renderTotals([]);
        showStatus(`Loading Season ${season}...`);
        history.replaceState(null, '', `${location.pathname}?season=${season}`);

        let players;
        try {
            const response = await fetch(`${SEASON_URL}${season}.json`, { cache: 'no-cache' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const body = (await response.text()).replace(/^\uFEFF/, '').trim();
            players = (body ? extractRows(JSON.parse(body)) : []).map(normalizePlayer);
        } catch (error) {
            console.error(`[Archive] Season ${season} failed to load:`, error);
            if (request === state.request) showStatus(`Season ${season} could not be loaded. Its file is missing or damaged.`);
            return;
        }

        // Renders are queued, so a slow older season can't overwrite a newer selection
        state.rendering = state.rendering.then(() => request === state.request && renderSeason(players, profileId))
            .catch((error) => {
                console.error(`[Archive] Season ${season} failed to render:`, error);
                showStatus(`Season ${season} could not be displayed.`);
            });
    }

    async function renderSeason(players, profileId) {
        const visible = players.filter((p) => !p.permBanned);
        if (!visible.length) {
            showStatus(`No player data was recorded for Season ${state.season}.`);
            return;
        }

        // What the file really holds, before ranking fills banned profiles with zeros
        const recorded = new Map(visible.map((p) => [p.id, { ...p }]));
        const eligible = visible.filter((p) => !p.banned && !p.isCasual);
        // Early seasons have no (or very few) stored scores, ranking them would be made up
        const ranked = eligible.length > 0 && eligible.filter((p) => p.totalScore > 0).length >= eligible.length / 2;

        visible.forEach((p) => { p.totalScore ??= 0; });
        await calculatePlaces(visible);
        addColorIndicators(visible);
        if (!ranked) visible.forEach((p) => { if (typeof p.rank === 'number') p.rank = undefined; });

        leaderboardData = visible;
        LeaderboardSort.key = ranked ? 'totalScore' : 'totalRaids';
        LeaderboardSort.direction = 'desc';

        await displayLeaderboard(visible);
        markMissingCells(recorded);
        renderTotals(visible);

        byId('leaderboardTableWrap').hidden = false;
        showStatus(ranked ? '' : 'No skill scores were stored for this season, so players are not ranked.');

        if (profileId) openProfile(profileId);
    }

    // The main page assumes every value exists. Show a dash where the season has none.
    function markMissingCells(recorded) {
        document.querySelectorAll('#leaderboardTable tbody tr').forEach((row) => {
            const id = row.querySelector('[data-player-id]')?.dataset.playerId;
            const player = recorded.get(id);
            if (!player) return;

            const cells = row.cells;
            const set = (column, value) => {
                cells[column].textContent = value;
                cells[column].className = '';
            };

            if (!player.banned) {
                const { pmcRaids: pmc, scavRaids: scav } = player;
                set(6, pmc === undefined && scav === undefined ? '—' : `${pmc ?? '—'} / ${scav ?? '—'} (${(pmc || 0) + (scav || 0)})`);
                if (player.survivalRate === undefined) set(7, '—');
                if (player.killToDeathRatio === undefined) set(8, '—');
                if (player.averageLifeTime === undefined) set(9, '—');
            }
            if (!(player.totalScore > 0)) set(10, '—');
            if (!player.sptVer) set(11, '—');
            if (player.networkRaids === undefined) row.querySelector('.player-rank-leaderboard')?.remove();
        });
    }

    function renderTotals(players) {
        const active = players.filter((p) => !p.banned);
        const sum = (...fields) => active.reduce((total, p) => total + fields.reduce((n, f) => n + (p[f] || 0), 0), 0);
        const show = (id, value) => { byId(id).textContent = players.length ? value.toLocaleString('en-US') : '—'; };

        show('totalKills', sum('pmcKills', 'scavKills'));
        show('totalDeaths', sum('pmcDeaths', 'scavDeaths'));
        show('totalRaids', sum('pmcRaids', 'scavRaids'));
        show('totalDamage', sum('damage'));
        show('totalPlayers', players.length);
    }
    // #endregion

    // #region Profile
    // The profile is the main page's one. Afterwards, drop whatever this season has no data for.
    function pruneProfile(container, player) {
        const find = (selector) => container.querySelector(selector);
        const drop = (selector) => container.querySelectorAll(selector).forEach((node) => node.remove());
        const dropSection = (selector) => find(selector)?.closest('.profile-section')?.remove();
        const has = (...fields) => fields.some((field) => player[field] !== undefined);

        // Live or not stored per season
        drop('.friend-button-container, #friend-list, #raids-stats-container, #recent-raids-stats, .avg-headshots');
        dropSection('#maps-container');
        dropSection('#comment-text');

        if (!has('networkRaids')) drop('.battlepass-level');
        if (!player.allAchievements) { drop('.user-achievements'); dropSection('#achievements-container'); }
        if (!player.hideout) dropSection('#hideout-container');
        if (!player.completed_quests) dropSection('#quests-container');
        if (!player.traderInfo) drop('.standing-stats');
        if (!player.stattrack_weapons) drop('#weapon-meta-section');
        if (!player.hasShowcase) find('.showcase-items-mini')?.closest('.player-showcase').remove();
        if (!has('health', 'hydration', 'energy')) drop('.playermodel-stats');

        // Values are listed in the order the profile draws them
        const fill = (nodes, fields, block) => {
            if (player.banned || !has(...fields)) { block?.remove(); return; }
            fields.forEach((field, i) => { if (!has(field) && nodes[i]) nodes[i].textContent = '—'; });
        };
        for (const [side, fields] of [
            ['pmc', ['killToDeathRatio', 'survivalRate', 'pmcRaids', 'pmcPlayTime']],
            ['scav', ['scavKillToDeathRatio', 'scavSurvivalRate', 'scavRaids', 'scavPlayTime']]
        ]) {
            const block = find(`.player-overview-${side}`)?.parentElement;
            if (block) fill(block.querySelectorAll('.stat-value'), fields, block);
        }
        fill(container.querySelectorAll('#tab-summary .stat-value'),
            ['pmcKills', 'scavsKilled', 'damage', 'currentWinstreak', 'longestShot', 'bossesKilled'], find('.raid-block'));
        if (!player.bestStats) drop('.raid-tab[data-tab="records"]');

        renderBodyHits(container, player);

        const status = find('.player-status-badge');
        if (status && !player.banned) status.textContent = `Season ${state.season}`;

        container.querySelectorAll('.registration-dropdown .info-item').forEach((item) => {
            const label = item.querySelector('.info-label')?.textContent || '';
            const value = item.querySelector('.info-value')?.textContent.trim() || '';
            if (value.startsWith('Unknown (') || (!player.accountType && label.includes('Edition'))) item.remove();
        });
        if (!player.registrationDate) find('#registrationTrigger span').textContent = 'Join date not recorded';

        if (!find('.battlepass-level, .raid-block, .standing-stats, #hideout-container, #weapon-meta-section, .player-overview')) {
            const note = document.createElement('p');
            note.className = 'archive-note';
            note.textContent = player.banned
                ? 'This profile was banned, so its stats are not shown.'
                : `Season ${state.season} recorded no further details for this player.`;
            find('#main-profile-card').appendChild(note);
        }
    }

    function renderBodyHits(container, player) {
        const history = Array.isArray(player.raidHitsHistory) ? player.raidHitsHistory : [];
        const raids = history.map((hits) => ({ lastRaidBodyPartHits: hits }));
        const section = container.querySelector('.hits-past-raids');

        if (player.banned || !collectHitsFromRaidHistory(raids, raids.length).collectedCount) {
            section?.remove();
            return;
        }

        updateBodyHitsFromRaidHistory(raids, 10);
        section.querySelector('.hits-raid-count-selector').addEventListener('click', (event) => {
            const button = event.target.closest('.count-btn');
            if (!button) return;
            section.querySelectorAll('.count-btn').forEach((b) => b.classList.toggle('active', b === button));
            updateBodyHitsFromRaidHistory(raids, button.dataset.count === 'all' ? raids.length : Number(button.dataset.count));
        });
    }

    const nativeShowProfile = window.showPublicProfile;
    window.showPublicProfile = async (container, player) => {
        const loader = window.profileLoader;
        try {
            await nativeShowProfile(container, player);
        } catch (error) {
            console.error('[Archive] Profile failed to render fully:', error);
            showToast('Parts of this profile could not be displayed', 'error');
            loader?.hide();
        }
        // Skip if the profile was closed or swapped while it was loading
        if (ProfileState.currentPlayer === player && container.querySelector('#main-profile-card')) {
            pruneProfile(container, player);
        }
    };

    const nativeOpenProfile = window.openProfile;
    window.openProfile = (playerId, reopen) => {
        if (findPlayer(playerId)?.publicProfile === false) {
            showToast('This profile is private', 'info');
            return;
        }
        nativeOpenProfile(playerId, reopen);
    };
    // #endregion

    // #region Page wiring
    // Clicking a team tag searches for that team
    window.openTeam = (tag) => {
        byId('playerSearch').value = tag;
        searchPlayers();
    };

    window.copyProfile = async (playerId) => {
        const link = `${location.origin}${location.pathname}?season=${state.season}#id=${encodeURIComponent(playerId)}`;
        try {
            await navigator.clipboard.writeText(link);
            showToast('Archive profile link copied', 'success');
        } catch {
            showToast('Could not copy the link', 'error');
        }
    };

    const linkedProfile = () => new URLSearchParams(location.hash.slice(1)).get('id');

    async function init() {
        const requested = Number(new URLSearchParams(location.search).get('season'));
        const profileId = linkedProfile();
        const select = byId('seasonSelect');

        select.addEventListener('change', () => loadSeason(Number(select.value)));
        window.addEventListener('hashchange', () => { if (!linkedProfile()) window.closeProfile?.(); });

        initSearch();
        checkAuth();
        loadAchievementsData();

        const seasons = await findSeasons();
        if (!seasons.length) {
            select.replaceChildren(new Option('No seasons'));
            showStatus('No season files could be found. Please try again later.');
            return;
        }

        const newest = seasons[seasons.length - 1];
        select.replaceChildren(...[...seasons].reverse().map((season) =>
            new Option(`Season ${season}${season === newest ? ' (newest)' : ''}`, season)));
        select.disabled = false;

        await loadSeason(seasons.includes(requested) ? requested : newest, profileId);
    }

    document.addEventListener('DOMContentLoaded', init);
    // #endregion
})();
