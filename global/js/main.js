//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ /
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/

const API = {
    players: '/api/network/functions/global-lb/players.php',
    sorts: '/api/network/functions/global-lb/sort_options.php',
};

const state = {
    sort: 'richest',
    limit: 25,
    q: '',
    requestId: 0,
};

const COLUMN_CONFIG = {
    richest: { col6: 'Balance', col7: 'Raids / Survived' },
    total_balance: { col6: 'Total Balance', col7: 'Raids / Survived' },
    inventory_value: { col6: 'Inventory Value', col7: 'Items Held' },
    showcase_value: { col6: 'Showcase Value', col7: 'Raids / Survived' },
    most_kills: { col6: 'Total Kills', col7: 'PMC / SCAV' },
    pmc_kills: { col6: 'PMC Kills', col7: 'SCAV / Boss' },
    scav_kills: { col6: 'SCAV Kills', col7: 'PMC / Boss' },
    boss_kills: { col6: 'Boss Kills', col7: 'PMC / SCAV' },
    most_damage: { col6: 'Total Damage', col7: 'Raids / Survived' },
    most_raids: { col6: 'Total Raids', col7: 'Survived / Died' },
    survived: { col6: 'Raids Survived', col7: 'Total Raids' },
    max_streak: { col6: 'Best Streak', col7: 'Raids / Survived' },
    raid_time: { col6: 'Time in Raid', col7: 'Raids / Survived' },
    battlepass_exp: { col6: 'BP EXP', col7: 'Raids / Survived' },
    seasons: { col6: 'Seasons Played', col7: 'Raids / Survived' },
    net_worth: { col6: 'Net Worth', col7: 'Wallet / Inventory' },
};

const el = {
    tbody: document.querySelector('#leaderboardTable tbody'),
    sortSel: document.getElementById('sortSelect'),
    limitSel: document.getElementById('limitSelect'),
    search: document.getElementById('playerSearch'),
    clear: document.getElementById('clearSearch'),
    container: document.getElementById('playerSearchContainer'),
    detectPill: document.getElementById('searchDetectPill'),
    detectText: document.getElementById('searchDetectText'),
    status: document.getElementById('searchStatus'),
    hint: document.getElementById('searchStatusHint'),
    count: document.getElementById('searchStatusCount'),
};

const SEARCH_MIN_ID_LENGTH = 6;

const fmtNum = n => Number(n || 0).toLocaleString('en-US');

function normalizeSearchText(text) {
    const value = String(text ?? '').normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
    try {
        return value.replace(/[^\p{L}\p{N}\s]/gu, '');
    } catch {
        return value.replace(/[^\w\s]/g, '');
    }
}

function decodeSearchValue(value) {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

function parseGlobalSearchQuery(rawValue) {
    const raw = String(rawValue ?? '').trim();
    if (!raw) {
        return { raw: '', query: '', candidate: '', normalized: '', tokens: [], kind: 'empty', fromLink: false, allowId: false };
    }

    let candidate = raw.replace(/^["']|["']$/g, '').trim();
    let fromLink = false;

    const idParamMatch = candidate.match(/(?:[#?&]|\b)id=([^&#\s]+)/i);
    if (idParamMatch) {
        candidate = decodeSearchValue(idParamMatch[1]).trim();
        fromLink = true;
    } else if (/^(?:https?:\/\/|www\.)/i.test(candidate)) {
        try {
            const url = new URL(candidate.startsWith('www.') ? `https://${candidate}` : candidate);
            const idParam = url.searchParams.get('id');
            if (idParam) {
                candidate = idParam.trim();
                fromLink = true;
            } else {
                const segments = url.pathname.split('/').filter(Boolean);
                const last = segments[segments.length - 1] || '';
                if (/^[a-f0-9]{24,64}$/i.test(last)) {
                    candidate = last;
                    fromLink = true;
                }
            }
        } catch {
            // Not a URL
        }
    }

    const prefixed = candidate.match(/^(?:id|profile|player)\s*[:=]\s*(.+)$/i);
    if (prefixed) {
        candidate = prefixed[1].trim();
    }

    if (/^[#@][a-f0-9]{6,64}$/i.test(candidate)) {
        candidate = candidate.slice(1);
    }

    const lowerCandidate = candidate.toLowerCase();
    const isHex = /^[a-f0-9]+$/.test(lowerCandidate);
    let kind = 'text';

    if (isHex && lowerCandidate.length === 24) {
        kind = 'id';
    } else if (isHex && lowerCandidate.length === 64) {
        kind = 'permalink';
    } else if (isHex && lowerCandidate.length >= SEARCH_MIN_ID_LENGTH) {
        kind = 'id-prefix';
    }

    if (fromLink && kind === 'text') {
        candidate = raw;
        fromLink = false;
    }

    const normalized = normalizeSearchText(candidate);
    return {
        raw,
        candidate,
        query: candidate.toLowerCase(),
        normalized,
        tokens: normalized.split(' ').filter(Boolean),
        kind,
        fromLink,
        allowId: kind === 'id' || kind === 'permalink' || kind === 'id-prefix',
    };
}

function matchesGlobalSearch(player, parsed) {
    if (parsed.kind === 'empty') return true;

    const idLower = String(player.id || '').toLowerCase();
    const nameLower = String(player.name || '').toLowerCase();
    const teamLower = String(player.teamTag || '').toLowerCase();
    const nameNorm = normalizeSearchText(player.name);
    const teamNorm = normalizeSearchText(player.teamTag);

    if (parsed.allowId && idLower.includes(parsed.query)) {
        return true;
    }

    if (!parsed.normalized) {
        return nameLower.includes(parsed.query) || teamLower.includes(parsed.query);
    }

    const tokens = parsed.tokens.length ? parsed.tokens : [parsed.query];
    return tokens.every((token) => (
        nameNorm.includes(token) ||
        teamNorm.includes(token) ||
        (parsed.allowId && idLower.includes(token))
    ));
}

function getDetectLabel(parsed) {
    if (parsed.kind === 'id' || parsed.kind === 'permalink') {
        return parsed.fromLink ? 'Profile link detected' : 'Profile ID detected';
    }
    if (parsed.kind === 'id-prefix') {
        return 'Profile ID prefix';
    }
    return '';
}

function syncSearchChrome(parsed) {
    const hasQuery = parsed.kind !== 'empty';
    if (el.container) {
        el.container.classList.toggle('search-active', hasQuery);
    }
    if (el.clear) {
        el.clear.hidden = !hasQuery;
    }
    if (el.detectPill) {
        const label = getDetectLabel(parsed);
        el.detectPill.hidden = !label;
        if (label) {
            el.detectPill.dataset.kind = parsed.fromLink ? 'link' : parsed.kind;
            if (el.detectText) el.detectText.textContent = label;
        }
    }
}

function setSearchStatus(parsed, visibleCount, totalCount, options = {}) {
    if (!el.status || !el.hint || !el.count) return;

    const hasQuery = parsed.kind !== 'empty';
    el.status.classList.toggle('is-empty', hasQuery && !options.error && visibleCount === 0);

    if (!hasQuery) {
        el.hint.innerHTML = '<kbd>Ctrl</kbd><kbd>K</kbd> to search · name, team, profile ID, or profile link';
        el.count.hidden = true;
        el.count.textContent = '';
        return;
    }

    el.count.hidden = false;

    if (options.error) {
        el.count.textContent = 'Failed to load';
        return;
    }

    if (visibleCount === 0) {
        el.hint.innerHTML = 'No results - try a different name, team tag, or profile ID · <kbd>Esc</kbd> clears';
        el.count.textContent = 'No matching players';
        return;
    }

    el.hint.innerHTML = '<kbd>Esc</kbd> clears search';
    if (options.idSearch && totalCount > visibleCount) {
        el.count.innerHTML = `Showing <strong>${visibleCount}</strong> of ${totalCount} players`;
    } else {
        el.count.innerHTML = `<strong>${visibleCount}</strong> player${visibleCount === 1 ? '' : 's'} found`;
    }
}

function timeAgo(ts) {
    if (!ts) return '—';
    const s = Math.floor(Date.now() / 1000) - ts;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    if (s < 2592000) return `${Math.floor(s / 86400)}d ago`;
    if (s < 31536000) return `${Math.floor(s / 2592000)}mo ago`;
    return `${Math.floor(s / 31536000)}y ago`;
}

async function loadSortOptions() {
    const res = await fetch(API.sorts);
    const opts = await res.json();
    el.sortSel.innerHTML = opts
        .map(o => `<option value="${o.key}">${o.label}</option>`)
        .join('');
}

async function loadLeaderboard() {
    const requestId = ++state.requestId;
    const parsed = parseGlobalSearchQuery(state.q);
    const idSearch = Boolean(parsed.allowId);

    const params = new URLSearchParams({
        sort: state.sort,
        limit: idSearch ? 0 : state.limit,
        q: idSearch ? '' : state.q,
    });

    el.tbody.innerHTML = `<tr><td colspan="7" class="loading">Loading…</td></tr>`;

    try {
        const res = await fetch(`${API.players}?${params}`);
        const data = await res.json();
        
        if (requestId !== state.requestId) return;
        if (!data.ok) throw new Error('API error');

        let players = Array.isArray(data.players) ? data.players : [];
        let totalCount = players.length;

        if (idSearch) {
            players = players.filter((player) => matchesGlobalSearch(player, parsed));
            totalCount = players.length;
            if (state.limit > 0) {
                players = players.slice(0, state.limit);
            }
        }

        renderRows(players);
        setSearchStatus(parsed, players.length, totalCount, { idSearch });
    } catch (err) {
        if (requestId !== state.requestId) return;
        console.error(err);
        el.tbody.innerHTML = `<tr><td colspan="7" class="error">Failed to load leaderboard.</td></tr>`;
        setSearchStatus(parsed, 0, 0, { idSearch, error: true });
    }
}

function renderRows(players) {
    if (!players.length) {
        el.tbody.innerHTML = `<tr><td colspan="7">No players found.</td></tr>`;
        return;
    }

    el.tbody.innerHTML = players.map(p => {
        const pfp = `<img class="lb-profile-picture" src="${p.pfp}" alt="" onerror="this.src='/media/default_avatar.png';"  alt="Avatar"/>`;

        return `
            <tr>
                <td class="rank">#${p.standing}</td>
                <td class="team" data-team="${escapeHtml(p.teamTag || '')}">${p.teamTag ? `[${escapeHtml(p.teamTag)}]` : ''}</td>
                <td class="player-name-wrapper" data-player-id="${escapeHtml(p.id || '')}">
                    ${pfp}
                    <span class="player-name-wrapper-main">
                        <span data-text="${escapeHtml(p.name || '')}">
                            ${escapeHtml(p.name)}
                        </span>
                    </span>
                </td>
                <td class="last-seen">${timeAgo(p.lastActive)}</td>
                <td class="net-worth">${fmtNum(p.netWorth)} LC</td>
                <td class="standing">${valueForCol6(p)}</td>
                <td class="raids">${valueForCol7(p)}</td>
            </tr>
        `;
    }).join('');
}

function updateHeaders() {
    const cfg = COLUMN_CONFIG[state.sort] ?? COLUMN_CONFIG.richest;
    const ths = document.querySelectorAll('#leaderboardTable thead th');
    if (ths.length < 7) return;
    ths[5].textContent = cfg.col6;
    ths[6].textContent = cfg.col7;
}

function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function valueForCol6(p) {
    switch (state.sort) {
        case 'richest': return fmtNum(p.balance) + ' LC';
        case 'net_worth': return fmtNum((p.totalBalance ?? p.balance) + (p.inventoryValue ?? 0)) + ' LC';
        case 'total_balance': return fmtNum(p.totalBalance ?? p.balance) + ' LC';
        case 'inventory_value': return fmtNum(p.inventoryValue) + ' LC';
        case 'showcase_value': return fmtNum(p.showcaseValue) + '  LC';
        case 'most_kills': return fmtNum(p.totalKills) + ' kills';
        case 'pmc_kills': return fmtNum(p.pmcKills) + ' PMCs';
        case 'scav_kills': return fmtNum(p.scavKills) + ' SCAVs';
        case 'boss_kills': return fmtNum(p.bossKills) + ' bosses';
        case 'most_damage': return fmtNum(p.totalDamage);
        case 'most_raids': return fmtNum(p.raids) + ' raids';
        case 'survived': return fmtNum(p.survived) + ' raids';
        case 'max_streak': return fmtNum(p.maxStreak);
        case 'raid_time': return Math.floor(p.raidTime / 3600) + 'h';
        case 'battlepass_exp': return fmtNum(p.bpExp);
        case 'seasons': return fmtNum(p.seasonsPlayed);
        default: return fmtNum(p.balance) + ' LC';
    }
}

function valueForCol7(p) {
    switch (state.sort) {
        case 'inventory_value':
        case 'net_worth': return `${fmtNum(p.totalBalance ?? p.balance)} / ${fmtNum(p.inventoryValue)}`;
        case 'most_kills': return `${fmtNum(p.pmcKills)} / ${fmtNum(p.scavKills)}`;
        case 'pmc_kills': return `${fmtNum(p.scavKills)} / ${fmtNum(p.bossKills)}`;
        case 'scav_kills': return `${fmtNum(p.pmcKills)} / ${fmtNum(p.bossKills)}`;
        case 'boss_kills': return `${fmtNum(p.pmcKills)} / ${fmtNum(p.scavKills)}`;
        case 'most_raids': return `${fmtNum(p.survived)} / ${fmtNum(p.died)}`;
        case 'survived': return fmtNum(p.raids);
        default: return `${fmtNum(p.raids)} / ${fmtNum(p.survived)}`;
    }
}

el.sortSel.addEventListener('change', e => {
    state.sort = e.target.value;
    updateHeaders();
    loadLeaderboard();
});

el.limitSel.addEventListener('change', e => {
    state.limit = parseInt(e.target.value, 10);
    loadLeaderboard();
});

let searchTimer;
el.search.addEventListener('input', () => {
    const parsed = parseGlobalSearchQuery(el.search.value);
    if (parsed.fromLink && parsed.kind !== 'text' && el.search.value.trim() !== parsed.candidate) {
        el.search.value = parsed.candidate;
    }

    syncSearchChrome(parseGlobalSearchQuery(el.search.value));
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        state.q = el.search.value.trim();
        loadLeaderboard();
    }, 220);
});

function clearGlobalSearch(options = {}) {
    clearTimeout(searchTimer);
    el.search.value = '';
    state.q = '';
    syncSearchChrome(parseGlobalSearchQuery(''));
    setSearchStatus(parseGlobalSearchQuery(''), 0, 0);
    if (options.keepFocus !== false) el.search.focus();
    loadLeaderboard();
}

el.clear.addEventListener('click', () => clearGlobalSearch());

el.search.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        e.preventDefault();
        if (el.search.value.trim() !== '') {
            clearGlobalSearch({ keepFocus: true });
        } else {
            el.search.blur();
        }
    }
});

function isEditableTarget(target) {
    if (!(target instanceof HTMLElement)) return false;
    return target.matches('input, textarea, select') || target.isContentEditable;
}

document.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    const modalOpen = Boolean(document.querySelector('#universalModal.active'));

    if ((e.ctrlKey || e.metaKey) && key === 'k' && !e.altKey) {
        if (modalOpen) return;
        e.preventDefault();
        el.search.focus();
        el.search.select();
        return;
    }

    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isEditableTarget(e.target) && !modalOpen) {
        e.preventDefault();
        el.search.focus();
        el.search.select();
    }
});

updateHeaders();
syncSearchChrome(parseGlobalSearchQuery(''));

(async function init() {
    await loadSortOptions();
    el.sortSel.value = state.sort;
    el.limitSel.value = String(state.limit);
    loadLeaderboard();
})();
