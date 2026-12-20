//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____ 
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /  
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ / 
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/  

const PLAYER_SEARCH_MIN_ID_LENGTH = 6;

const PlayerSearchState = {
    active: false,
    parsed: { raw: '', query: '', candidate: '', normalized: '', tokens: [], kind: 'empty', fromLink: false, allowId: false, exact: false },
    debounceTimer: null,
    initialized: false
};

const PlayerSearchUI = {
    input: null,
    clearButton: null,
    container: null,
    detectPill: null,
    detectText: null,
    status: null,
    hint: null,
    count: null
};

/**
 * Lowercase + strip punctuation
 */
function normalizeText(text) {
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

/**
 * Understands free-form search text, raw profile IDs, permalinks and pasted profile links.
 * @param {string} rawValue
 * @returns {{raw:string, query:string, candidate:string, normalized:string, tokens:string[], kind:string, fromLink:boolean, allowId:boolean, exact:boolean}}
 */
function parsePlayerSearch(rawValue) {
    const raw = String(rawValue ?? '').trim();
    if (!raw) {
        return { raw: '', query: '', candidate: '', normalized: '', tokens: [], kind: 'empty', fromLink: false, allowId: false, exact: false };
    }

    let candidate = raw.replace(/^["']|["']$/g, '').trim();
    let fromLink = false;

    // Profile links use #id=profileId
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
            // normal text?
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
    } else if (isHex && lowerCandidate.length >= PLAYER_SEARCH_MIN_ID_LENGTH) {
        kind = 'id-prefix';
    }

    if (fromLink && kind === 'text') {
        candidate = raw;
        fromLink = false;
    }

    const query = candidate.toLowerCase();
    const normalized = normalizeText(candidate);

    return {
        raw,
        candidate,
        query,
        normalized,
        tokens: normalized.split(' ').filter(Boolean),
        kind,
        fromLink,
        allowId: kind === 'id' || kind === 'permalink' || kind === 'id-prefix',
        exact: kind === 'id' || kind === 'permalink'
    };
}

function getPlayerSearchRows() {
    const tbody = document.querySelector('#leaderboardTable tbody');
    if (!tbody) return [];
    return Array.from(tbody.querySelectorAll('tr')).filter((row) => {
        if (row.classList.contains('search-empty-row')) return false;
        return Boolean(row.querySelector('[data-player-id]'));
    });
}

function buildPlayerLookup() {
    const lookup = new Map();
    if (typeof leaderboardData === 'undefined' || !Array.isArray(leaderboardData)) {
        return lookup;
    }
    leaderboardData.forEach((player) => {
        if (player && player.id) {
            lookup.set(String(player.id), player);
        }
    });
    return lookup;
}

function getRowSearchInfo(row, lookup) {
    const idCell = row.querySelector('[data-player-id]');
    const id = String(idCell?.getAttribute('data-player-id') || '').trim();
    const player = lookup?.get(id) || null;

    const nameAttr = row.querySelector('[data-text]')?.getAttribute('data-text');
    const nameFallback = row.querySelector('.player-name > span, .player-name-wrapper-main, .player-name-wrapper > span:last-child')?.textContent || '';
    const name = player?.name || nameAttr || nameFallback.trim();

    const teamCell = row.querySelector('.teamtag');
    const team = player?.teamTag || teamCell?.getAttribute('data-team') || teamCell?.textContent?.trim() || '';

    return {
        id,
        name: String(name || ''),
        team: String(team || '').replace(/^\[|\]$/g, ''),
        permaLink: String(player?.permaLink || '')
    };
}

/**
 * Matches a player against the parsed query
 * @returns {{matched:boolean, matchType:'id'|'name'|'team'|null}}
 */
function matchPlayerSearch(info, parsed) {
    if (parsed.kind === 'empty') return { matched: true, matchType: null };

    const idLower = info.id.toLowerCase();
    const permaLower = info.permaLink.toLowerCase();
    const nameLower = info.name.toLowerCase();
    const teamLower = info.team.toLowerCase();
    const nameNorm = normalizeText(info.name);
    const teamNorm = normalizeText(info.team);

    const idMatches = parsed.allowId && (
        idLower.includes(parsed.query) ||
        (permaLower && permaLower.includes(parsed.query))
    );

    if (idMatches) {
        return { matched: true, matchType: 'id' };
    }

    const tokens = parsed.tokens.length ? parsed.tokens : [parsed.query];

    if (!parsed.normalized) {
        const matched = nameLower.includes(parsed.query) || teamLower.includes(parsed.query);
        return {
            matched,
            matchType: matched ? (teamLower.includes(parsed.query) ? 'team' : 'name') : null
        };
    }

    const matched = tokens.every((token) => (
        nameNorm.includes(token) ||
        teamNorm.includes(token) ||
        (parsed.allowId && idLower.includes(token))
    ));

    if (!matched) return { matched: false, matchType: null };

    const teamOnly = teamNorm && tokens.every((token) => teamNorm.includes(token) && !nameNorm.includes(token));
    return { matched: true, matchType: teamOnly ? 'team' : 'name' };
}

function updateSearchDetectPill(parsed) {
    if (!PlayerSearchUI.detectPill) return;

    let label = '';
    if (parsed.kind === 'id' || parsed.kind === 'permalink') {
        label = parsed.fromLink ? 'Profile link' : 'Profile ID';
    } else if (parsed.kind === 'id-prefix') {
        label = 'Profile ID prefix';
    }

    PlayerSearchUI.detectPill.hidden = !label;
    if (!label) {
        delete PlayerSearchUI.detectPill.dataset.kind;
        return;
    }

    PlayerSearchUI.detectPill.dataset.kind = parsed.fromLink ? 'link' : parsed.kind;
    if (PlayerSearchUI.detectText) {
        PlayerSearchUI.detectText.textContent = label;
    }
}

function updateSearchChrome(parsed) {
    const hasQuery = parsed.kind !== 'empty';

    PlayerSearchUI.container?.classList.toggle('search-active', hasQuery);
    if (PlayerSearchUI.clearButton) {
        PlayerSearchUI.clearButton.hidden = !hasQuery;
    }

    updateSearchDetectPill(parsed);
}

function setSearchStatus(parsed, visibleCount, totalCount, isEmptyResult = false) {
    if (!PlayerSearchUI.status || !PlayerSearchUI.hint || !PlayerSearchUI.count) return;

    const hasQuery = parsed.kind !== 'empty';
    PlayerSearchUI.status.classList.toggle('is-empty', Boolean(isEmptyResult));

    if (!hasQuery) {
        PlayerSearchUI.hint.innerHTML = '<kbd>Ctrl</kbd><kbd>K</kbd> to search · name, team, profile ID, or profile link';
        PlayerSearchUI.count.hidden = true;
        PlayerSearchUI.count.textContent = '';
        return;
    }

    PlayerSearchUI.count.hidden = false;

    if (isEmptyResult || visibleCount === 0) {
        PlayerSearchUI.status.classList.add('is-empty');
        PlayerSearchUI.hint.innerHTML = 'No results - try a different name, team tag, or profile ID · <kbd>Esc</kbd> clears';
        PlayerSearchUI.count.textContent = totalCount > 0 ? 'No matching players' : 'No players loaded';
        return;
    }

    PlayerSearchUI.hint.innerHTML = '<kbd>Enter</kbd> opens top result · <kbd>Esc</kbd> clears';
    PlayerSearchUI.count.innerHTML = `Showing <strong>${visibleCount}</strong> of ${totalCount} player${totalCount === 1 ? '' : 's'}`;
}

function removeSearchEmptyRow(tbody) {
    if (!tbody) return;
    tbody.querySelectorAll('.search-empty-row').forEach((row) => row.remove());
}

function createSearchEmptyRow(parsed) {
    const row = document.createElement('tr');
    row.className = 'search-empty-row';

    const cell = document.createElement('td');
    const headerCount = document.querySelectorAll('#leaderboardTable thead th').length;
    cell.colSpan = headerCount || 12;

    const wrapper = document.createElement('div');
    wrapper.className = 'player-search-empty';

    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-user-slash';
    icon.setAttribute('aria-hidden', 'true');

    const text = document.createElement('span');
    text.append('No players match “');
    const strong = document.createElement('strong');
    strong.textContent = parsed.candidate || parsed.raw;
    text.append(strong, '”');

    wrapper.append(icon, text);
    cell.appendChild(wrapper);
    row.appendChild(cell);
    return row;
}

function immediatePlayerSearch() {
    if (!PlayerSearchUI.input) return;

    const parsed = parsePlayerSearch(PlayerSearchUI.input.value);
    PlayerSearchUI.input.value = parsed.kind === 'empty' ? '' : parsed.candidate;
    PlayerSearchState.parsed = parsed;

    const tbody = document.querySelector('#leaderboardTable tbody');
    const rows = getPlayerSearchRows();
    const totalCount = rows.length;
    const hasQuery = parsed.kind !== 'empty';

    updateSearchChrome(parsed);
    removeSearchEmptyRow(tbody);

    if (!hasQuery) {
        rows.forEach((row) => {
            row.classList.remove('search-hidden', 'search-highlight', 'search-match-id', 'search-match-team');
            row.style.display = '';
            row.style.opacity = '';
            row.style.transform = '';
        });
        PlayerSearchUI.container?.classList.remove('search-has-results', 'search-no-results');
        setSearchStatus(parsed, totalCount, totalCount);
        setSearchActive(false);
        return;
    }

    const lookup = parsed.allowId ? buildPlayerLookup() : null;
    let visibleCount = 0;

    rows.forEach((row) => {
        const info = getRowSearchInfo(row, lookup);
        const { matched, matchType } = matchPlayerSearch(info, parsed);

        row.classList.toggle('search-hidden', !matched);
        row.classList.toggle('search-highlight', matched);
        row.classList.toggle('search-match-id', matched && matchType === 'id');
        row.classList.toggle('search-match-team', matched && matchType === 'team');
        row.style.display = matched ? '' : 'none';
        row.style.opacity = matched ? '1' : '';
        row.style.transform = matched ? 'translateY(0)' : '';

        if (matched) visibleCount++;
    });

    if (visibleCount === 0 && tbody && totalCount > 0) {
        tbody.appendChild(createSearchEmptyRow(parsed));
    }

    PlayerSearchUI.container?.classList.toggle('search-has-results', visibleCount > 0);
    PlayerSearchUI.container?.classList.toggle('search-no-results', visibleCount === 0);
    setSearchStatus(parsed, visibleCount, totalCount, visibleCount === 0);
    setSearchActive(true);
}

function searchPlayers() {
    immediatePlayerSearch();
}

function setSearchActive(active) {
    if (PlayerSearchState.active === active) return;
    PlayerSearchState.active = active;

    if (typeof AutoUpdater === 'undefined') return;

    if (active) {
        if (typeof AutoUpdater.pause === 'function') {
            AutoUpdater.pause();
        }
    } else if (typeof AutoUpdater.resume === 'function') {
        AutoUpdater.resume();
    }
}

function openTopSearchResult() {
    const parsed = parsePlayerSearch(PlayerSearchUI.input?.value || '');
    if (parsed.kind === 'empty') return;

    const rows = getPlayerSearchRows();
    const topResult = rows.find((row) => !row.classList.contains('search-hidden'));
    if (!topResult) return;

    const id = topResult.querySelector('[data-player-id]')?.getAttribute('data-player-id');
    if (!id || id === '0') return;

    if (typeof openProfile === 'function') {
        openProfile(id);
    } else {
        topResult.querySelector('[data-player-id]')?.click();
    }
}

function clearPlayerSearch(options = {}) {
    if (!PlayerSearchUI.input) return;
    PlayerSearchUI.input.value = '';
    setCookie('playerSearch', '');
    immediatePlayerSearch();
    if (options.keepFocus !== false) {
        PlayerSearchUI.input.focus();
    }
}

function focusPlayerSearch() {
    if (!PlayerSearchUI.input) return;
    PlayerSearchUI.input.focus();
    PlayerSearchUI.input.select();
}

function isEditableTarget(target) {
    if (!(target instanceof HTMLElement)) return false;
    return target.matches('input, textarea, select') || target.isContentEditable;
}

function isAnyModalOpen() {
    return Boolean(document.querySelector('#universalModal.active')) ||
        document.getElementById('playerProfileModal')?.classList.contains('active') ||
        document.getElementById('teamModal')?.classList.contains('active');
}

function initSearch() {
    const searchInput = document.getElementById('playerSearch');
    if (!searchInput) return;

    PlayerSearchUI.input = searchInput;
    PlayerSearchUI.clearButton = document.getElementById('clearSearch');
    PlayerSearchUI.container = document.getElementById('playerSearchContainer') || searchInput.closest('.search-container');
    PlayerSearchUI.detectPill = document.getElementById('searchDetectPill');
    PlayerSearchUI.detectText = document.getElementById('searchDetectText');
    PlayerSearchUI.status = document.getElementById('searchStatus');
    PlayerSearchUI.hint = document.getElementById('searchStatusHint');
    PlayerSearchUI.count = document.getElementById('searchStatusCount');

    if (!PlayerSearchState.initialized) {
        PlayerSearchState.initialized = true;

        if (PlayerSearchUI.clearButton) {
            PlayerSearchUI.clearButton.addEventListener('click', () => clearPlayerSearch());
        }

        searchInput.addEventListener('input', () => {
            const parsed = parsePlayerSearch(searchInput.value);
            if (parsed.fromLink && parsed.kind !== 'text' && searchInput.value.trim() !== parsed.candidate) {
                searchInput.value = parsed.candidate;
            }

            updateSearchChrome(parsed);
            clearTimeout(PlayerSearchState.debounceTimer);
            PlayerSearchState.debounceTimer = setTimeout(() => {
                const currentParsed = parsePlayerSearch(searchInput.value);
                setCookie('playerSearch', currentParsed.kind === 'empty' ? '' : currentParsed.candidate);
                immediatePlayerSearch();
            }, 140);
        });

        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                openTopSearchResult();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                if (searchInput.value.trim() !== '') {
                    clearPlayerSearch({ keepFocus: true });
                } else {
                    searchInput.blur();
                }
            }
        });

        document.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();

            if ((e.ctrlKey || e.metaKey) && key === 'k' && !e.altKey) {
                if (isAnyModalOpen()) return;
                e.preventDefault();
                focusPlayerSearch();
                return;
            }

            if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isEditableTarget(e.target) && !isAnyModalOpen()) {
                e.preventDefault();
                focusPlayerSearch();
            }
        });
    }

    // Restore the last query and re-apply it after data renders
    const savedSearch = getCookie('playerSearch');
    if (savedSearch) {
        searchInput.value = savedSearch;
    }

    immediatePlayerSearch();
    setTimeout(() => {
        if (PlayerSearchUI.input) {
            immediatePlayerSearch();
        }
    }, 300);
}

// Called after leaderboard re-renders so we survive 
window.refreshPlayerSearch = function () {
    if (PlayerSearchUI.input) {
        immediatePlayerSearch();
    }
};

// ughhhhh
const AppState = {
    isSearchActive: () => PlayerSearchState.active,
    setSearchActive,
    getSearchType: () => 'smart',
    setSearchType: () => {},
    updateSearchUI: () => immediatePlayerSearch()
};
