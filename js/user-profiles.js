//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ /
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/

const ProfileState = {
    isProfileOpened: false,
    savedScrollPosition: 0,
    targetPlayerElement: null,
    currentHighlightedPlayerId: null,
    statusUpdater: null,
    commentsManager: null,
    friendManager: null,
    tabManager: null,
    currentPlayer: null,
    playerHitDefaultRender: 10,
    renderToken: 0,
    closeTimeoutId: null,
    dropdownAbortController: null,
    bodyHitsAbortController: null
};

const PROFILE_THEME_CLASSES = [
    'theme-dark',
    'theme-light',
    'theme-gradient',
    'theme-default',
    'theme-redshade',
    'theme-steelshade',
    'theme-premium',
    'theme-winter',
    'theme-pastel'
];

const PROFILE_THEMES = new Set(
    PROFILE_THEME_CLASSES.map((className) => className.replace('theme-', ''))
);

const TRADER_DISPLAY = [
    { key: 'PRAPOR', name: 'Prapor', image: 'prapor.png', showMoney: true },
    { key: 'THERAPIST', name: 'Therapist', image: 'therapist.png', showMoney: true },
    { key: 'FENCE', name: 'Fence', image: 'fence.png', showMoney: true },
    { key: 'SKIER', name: 'Skier', image: 'skier.png', showMoney: true },
    { key: 'PEACEKEEPER', name: 'Peacekeeper', image: 'peacekeeper.png', showMoney: true },
    { key: 'MECHANIC', name: 'Mechanic', image: 'mechanic.png', showMoney: true },
    { key: 'RAGMAN', name: 'Ragman', image: 'ragman.png', showMoney: true },
    { key: 'JAEGER', name: 'Jaeger', image: 'jaeger.png', showMoney: true },
    { key: 'REF', name: 'Ref', image: 'ref.png', showMoney: true },
    { key: 'LIGHTKEEPER', name: 'Lightkeeper', image: 'lightkeeper.png', showMoney: true },
    { key: 'BTR_DRIVER', name: 'BTR Driver', image: 'btr.png', showMoney: false }
];

// Badges
let currentProfileBadgeState = null;
let allBadgesEscHandler = null;

// Icon base path
const BREACH_ICON_BASE = '/media/cord_breach/modifiers/';

// Catalog keyed by the value that actually appears in breachTraits.modifiers
const BREACH_MODIFIER_META = {
    // Positive
    'champion': {
        label: 'Champion',
        tone: 'positive',
        description: 'Your Skill Score will always be boosted by 3%',
        icon: 'champion.png'
    },
    'one_more_case': {
        label: 'Well-Crafted Connections',
        description: 'Always receive an extra daily case in your inventory each login.',
        tone: 'positive',
        icon: 'connections.png'
    },
    'kappa_path': {
        label: 'Kappa Path',
        description: 'Immediately receive Kappa secure container.',
        tone: 'positive',
        icon: 'kappa.png'
    },
    'loot_goblin': {
        label: 'Loot Goblin',
        description: 'Instantly receive 3 random rare loot items (value 35k-75k LC each).',
        tone: 'positive',
        icon: 'loot_goblin.png'
    },
    'weekly_drop_higher_pool': {
        label: 'Weekly Hero',
        description: 'Raise your weekly drops to a higher pool (by ~10-15k LC).',
        tone: 'positive',
        icon: 'weekly_hero.png'
    },
    'marathonist': {
        label: 'Marathonist',
        description: 'Nothing stops you. Map fatigue will be applied in less percentage than usual.',
        tone: 'positive',
        icon: 'marathonist.png'
    },


    // Negative
    'expensive_market_items_25': {
        label: 'Fail-Sales-Man',
        description: 'All Tarkov Market items will additionally cost 25% more LC.',
        tone: 'negative',
        icon: 'fail_salesman.png'
    },
    'unlucky_streak': {
        label: 'Unlucky Streak',
        description: 'With a certain chance you will receive 70% less LC for a raid.',
        tone: 'negative',
        icon: 'unlucky_streak.png'
    },
    'less_sell_30': {
        label: 'Trader Tax',
        description: 'All items sold on Tarkov Market will give 30% less LC.',
        tone: 'negative',
        icon: 'trader_tax.png'
    },
    'cant_sell_items': {
        label: '(Dis)respected',
        description: 'You will no longer be able to sell any Tarkov Market items, nor use Trading.',
        tone: 'negative',
        icon: 'disrespected.png'
    },
    'lower_bp_exp_35': {
        label: 'Hard Learner',
        description: 'You will immediately be set to 35 level of current BattlePass (disregarding higher or lower level), but permanently gain 30% less BP EXP.',
        tone: 'negative',
        icon: 'hard_learner.png'
    },
    'no_daily_cases': {
        label: 'Forgotten',
        description: 'You will no longer receive daily cases.',
        tone: 'negative',
        icon: 'no_daily.png'
    },
    'busy_hands': {
        label: 'Busy Hands',
        description: 'With a certain chance, you will spend a key use and the door still would not budge.',
        tone: 'negative',
        icon: 'busy_hands.png'
    },
    'the_dark_side': {
        label: 'Against All',
        description: 'Your positive mods will no longer contribute to skill score boost.',
        tone: 'negative',
        icon: 'the_dark_side.png'
    },

    'receieve_200k_bp_exp': {
        label: 'Expertise from Experts',
        description: 'Receive +200,000 BattlePass EXP immediately.',
        tone: 'positive',
        icon: 'expert.png'
    },
    'fifteen_k_immidiately': {
        label: 'Dealership',
        description: 'Receive 15,000 LC immediately.',
        tone: 'positive',
        icon: 'dealership.png'
    },
    'lucky_charm': {
        label: 'Lucky Charm',
        description: 'Receive 5 BattlePass boosts immediately.',
        tone: 'positive',
        icon: 'lucky_charm.png'
    },
};

const BREACH_FALLBACK_ICON = BREACH_ICON_BASE + '_unknown.png';

/**
 * Opens a player's profile modal by looking up the player in leaderboardData.
 * @param {string} playerId - The unique identifier of the player to display.
 * @param {boolean} [reOpenProfile=false] - If true, allows reopening a profile even if one is already open (from friend list or raid history).
 * @returns {void}
 */
function openProfile(playerId, reOpenProfile = false) {
    // Don't open profile again for whatever reason if profile is already open
    // Only let this happen if user opens a player from friend list or raid history
    if (ProfileState.isProfileOpened && !reOpenProfile) {
        return;
    }

    if (!playerId || playerId === "0") {
        showToast(`Couldn't open this profile`, 'error', 8000);
        return;
    }

    const player = findPlayer(playerId);

    if (!player) {
        showToast(`Couldn't find player`, 'error', 8000);
        return;
    }

    const modal = document.getElementById("playerProfileModal");
    const modalContent = document.getElementById("modalPlayerInfo");

    if (ProfileState.closeTimeoutId) {
        clearTimeout(ProfileState.closeTimeoutId);
        ProfileState.closeTimeoutId = null;
    }

    cleanupProfileManagers();
    modalContent.innerHTML = "";

    window.location.hash = `id=${encodeURIComponent(player.id)}`;
    modal.style.display = "flex";
    modal.classList.remove('hidden', 'closing');
    modal.classList.add('active');

    window.profileLoader = new ProfileLoader();
    window.profileLoader.show('Opening profile...');

    // Register Escape/close handling immediately so the profile can be closed while it loads
    setupModalCloseHandlers();

    showPublicProfile(modalContent, player);
}

/**
 * Stops any background work and listeners owned by the currently rendered profile.
 * Called before opening another profile and when the profile closes.
 */
function cleanupProfileManagers() {
    // Invalidate any in-flight render so it can't write into the next profile's DOM
    ProfileState.renderToken++;

    if (ProfileState.statusUpdater) {
        ProfileState.statusUpdater.stop();
        ProfileState.statusUpdater = null;
    }

    if (ProfileState.commentsManager) {
        ProfileState.commentsManager.destroy();
        ProfileState.commentsManager = null;
    }

    if (ProfileState.friendManager) {
        ProfileState.friendManager.destroy();
        ProfileState.friendManager = null;
    }

    ProfileState.tabManager = null;
    ProfileState.currentPlayer = null;
    currentProfileBadgeState = null;

    if (ProfileState.dropdownAbortController) {
        ProfileState.dropdownAbortController.abort();
        ProfileState.dropdownAbortController = null;
    }

    if (ProfileState.bodyHitsAbortController) {
        ProfileState.bodyHitsAbortController.abort();
        ProfileState.bodyHitsAbortController = null;
    }

    closeAllBadgesModal();
}

// #region Public Profile
/**
 * Renders the full public profile view and builds all profile sections.
 * @param {HTMLElement} container - The modal content element to render into.
 * @param {Object} player - The player data object from leaderboardData.
 * @returns {Promise<void>}
 */
async function showPublicProfile(container, player) {
    const renderToken = ++ProfileState.renderToken;
    const isStaleRender = () => renderToken !== ProfileState.renderToken;

    // Reuse the loader created in openProfile when available
    if (!window.profileLoader) {
        window.profileLoader = new ProfileLoader();
    }

    // Show loader
    window.profileLoader.setText('Opening profile...');
    container.innerHTML = `
        <div class="loader-dots" style="grid-column: 1 / -1;">
            <div class="shimmer-bg"></div>
            <div class="dots-container">
                <div class="dot"></div>
                <div class="dot"></div>
                <div class="dot"></div>
                <div class="dot"></div>
            </div>
        </div>
    `;

    ProfileState.isProfileOpened = true;
    ProfileState.currentPlayer = player;
    if (ProfileState.currentHighlightedPlayerId) {
        const prevPlayer = document.querySelector(`[data-player-id="${CSS.escape(ProfileState.currentHighlightedPlayerId)}"]`);
        if (prevPlayer) {
            prevPlayer.classList.remove('highlight-player');
        }
        ProfileState.currentHighlightedPlayerId = null;
    }

    ProfileState.savedScrollPosition = window.scrollY;
    ProfileState.targetPlayerElement = document.querySelector(`[data-player-id="${CSS.escape(player.id)}"]`);

    if (ProfileState.targetPlayerElement) {
        ProfileState.targetPlayerElement.classList.add('highlight-player');
        ProfileState.currentHighlightedPlayerId = player.id;
    }

    window.profileLoader.setText('Getting customization...');
    const playerDataResponse = await getCustomProfileSettings(player.id);

    if (isStaleRender()) {
        return;
    }

    const playerData = playerDataResponse?.settings || null;

    // Disable rendering of the leaderboard when profile is open
    const leaderboardTable = document.getElementById('leaderboardTable');
    leaderboardTable?.classList.add('hidden');

    if (playerData && !player.forbidNameChange) {
        player.profileTheme = playerData.profileTheme ?? 'dark';
        player.usePrestigeStyling = playerData.usePrestigeStyling ?? false;
        player.prestigeBackground = playerData.prestigeBackground ?? 'none';
        player.bp_cardbg = playerData.backgroundReward ?? 'default';
        player.bp_mainbg = playerData.mainBackgroundReward ?? 'default';
        player.catReward = playerData.catReward ?? false;

        player.bp_pfpstyle = playerData.pfpStyle ?? 'default';
        player.bp_pfpbordercolor = playerData.pfpBorder ?? 'default';
        player.bp_decal = playerData.decal ?? 'default';
        player.profileAboutMe = playerData.about_me ?? '';
        player.discordUser = playerData.discordUser ?? '';
        player.customPfp = playerData.profilePicture ?? '';
        player.customName = playerData.name ?? '';
    } else if (isLocalhost) {
        player.discordUser = 'mydiscord';
        player.customPfp = 'https://i.pinimg.com/736x/24/63/ce/2463ce365a48ee9293a4b9743bd67378.jpg';
    }

    if (player.forbidNameChange) {
        player.profilePicture = "media/default_banned.png";
    }

    // Assign a showcase we got from API
    if (isLocalhost) {
        player.showcase = {
            "1": {
                "item_id": "679b9819a2f2dd4da9023512",
                "name": "Labrys access keycard",
                "icon_path": "/../api/network/media/market/679b9819a2f2dd4da9023512.png",
                "rarity": "rare",
                "base_price": 19500,
                "slot": 1
            },
            "2": {
                "item_id": "678f84bb9e85556ca60f0362",
                "name": "Tagillas welding mask \"ZABEY\"",
                "icon_path": "/../api/network/media/market/678f84bb9e85556ca60f0362.webp",
                "rarity": "common",
                "base_price": 65000,
                "slot": 2
            },
            "3": {
                "item_id": "59faff1d86f7746c51718c9c",
                "name": "Physical Bitcoin",
                "icon_path": "/../api/network/media/market/59faff1d86f7746c51718c9c.webp",
                "rarity": "epic",
                "base_price": 72033,
                "slot": 3
            }
        };
    } else {
        player.showcase = playerDataResponse?.showcase || null;
    }

    window.profileLoader.setText('Processing...');

    // Disable auto updating on the background
    AutoUpdater.setAutoUpdateEnabled(false);

    // Convert registration date of a player
    const regDate = player.registrationDate
        ? new Date(player.registrationDate * 1000).toLocaleDateString()
        : "Unknown";
    const lbRegDate = player.registeredOnLeaderboard
        ? new Date(player.registeredOnLeaderboard * 1000).toLocaleDateString()
        : "Unknown";
    const firstSeenDate = player.firstSeen
        ? new Date(player.firstSeen * 1000).toLocaleDateString()
        : "Unknown";

    // Generate badges
    const badgesHTML = generateBadgesHTML(player);

    // Show fav weapon if is using Stattrack
    let bestWeapon = null;
    player.isUsingStattrack = false;

    // stattrack_weapons[player.permaLink] might not exist on a player at all
    try {
        const stattrackWeapons = player.stattrack_weapons?.[player.permaLink];
        if (player.permaLink && stattrackWeapons) {
            bestWeapon = await getBestWeapon(stattrackWeapons);
            if (bestWeapon) {
                player.isUsingStattrack = true;
            }
        }
    } catch (error) {
        player.isUsingStattrack = false;
    }

    if (isStaleRender()) {
        return;
    }

    // Profile Theme
    const profileModal = container.closest('.profile-modal-content') || document.querySelector(".profile-modal-content");
    profileModal?.classList.remove(...PROFILE_THEME_CLASSES);

    const requestedTheme = String(player.profileTheme || 'default').toLowerCase();
    const theme = PROFILE_THEMES.has(requestedTheme) ? requestedTheme : 'default';
    const resolvedTheme = theme === 'premium' && !isPremium(player) ? 'dark' : theme;
    profileModal?.classList.add(`theme-${resolvedTheme}`);

    // About me
    const aboutText = player.profileAboutMe ? escapeHtml(player.profileAboutMe) : '';

    // Safe number formatting helper
    const formatPercent = (value) => {
        const numeric = Number(value);
        return `${Number.isFinite(numeric) ? numeric : 0}%`;
    };
    const bestWeaponName = bestWeapon?.name || 'Unknown Weapon';
    const bestWeaponExp = bestWeapon?.currentExp || 0;
    const bestWeaponNextExp = bestWeapon?.nextLevelExp || 0;
    const bestWeaponProgress = bestWeaponNextExp > 0
        ? Math.max(0, Math.min((bestWeaponExp / bestWeaponNextExp) * 100, 100))
        : 0;

    // Is player online?
    const playerStatus = heartbeatMonitor.getPlayerStatus(player.id);
    const isOnline = playerStatus.isOnline;

    // If player is in raid - show details of the raid
    // Later on used automatically by RaidTimeAnimator
    // See user-community.js
    let raidInfo = '';
    if (isOnline && playerStatus.raidDetails !== null) {
        raidInfo = buildRaidDetailsHTML(playerStatus.raidDetails);
    }

    // Get HTML part of profile side
    const profileSideHTML = getPlayerSideImageHTML(player);

    // Get latest achievement
    const latestAchievement = await processPlayerAchievements(player);
    if (isStaleRender()) {
        return;
    }

    // Render name
    const name = renderUsernameHTML(player, true);

    // Get edition
    const edition = getPlayerEdition(player.accountType);

    // Get rank
    const playerRating = player.networkRaids ?? 0;
    const rank = getRank(playerRating, 2000, 512);

    // Built from the heartbeat state; startStatusUpdater keeps this badge fresh afterwards.
    const lastGame = buildProfileStatusHTML(player, playerStatus);

    window.profileLoader.setText('Rendering...');
    const html = String.raw;

    const template = html`
        <!-- left column -->
        <img src="media/rewards/other/cat.gif" class="kittyrew" id="catrew" alt="" />
        <button id="closeButton" type="button" class="main-button close-profile-button" aria-label="Close profile" title="Close profile">&times;</button>
        <div class="left-column">
            <div class="user-main-card profile-section" id="main-profile-card">
                <!-- pfp + PMC Level -->
                <div class="card-left">
                    <div class="pfp">
                        <img src="${escapeHtml(player.customPfp || player.profilePicture || 'media/default_avatar.png')}" class="player-avatar" id="profile-avatar" alt="${escapeHtml(player.name)}" onerror="this.src='media/default_avatar.png';" />
                        ${profileSideHTML ? `<div class="pmc-side-wrapper">${profileSideHTML}</div>` : ''}
                    </div>
                    <div class="level-badges">
                        ${player.pmcLevel ? `<div class="level-badge pmc">PMC Lvl. ${formatInt(player.pmcLevel)}</div>` : ''}
                        ${player.scavLevel ? `<div class="level-badge scav">SCAV Lvl. ${formatInt(player.scavLevel)}</div>` : ''}
                        ${escapeHtml(player.discordUser) ? `<div class="level-badge discord"><i class="fa-brands fa-discord"></i> ${escapeHtml(player.discordUser)}</div>` : ''}
                    </div>
                </div>
                <div class="card-right">
                    <!-- Name-->
                    <div class="profile-header">
                        <div class="name-wrapper">
                            <span class="name">${name}</span>
                        </div>
                        <div class="profile-raid-streak" id="profile-raid-streak" aria-live="polite"></div>
                    </div>
                    <!-- Status and info -->
                    <div class="meta-footer">
                        <div class="player-status-badge">
                            ${lastGame}
                        </div>
                        <div class="registration-info">
                            <div class="register-date-trigger" id="registrationTrigger" role="button" tabindex="0" aria-expanded="false" aria-controls="registrationDropdown">
                                <i class="fa-regular fa-calendar"></i>
                                <span>Joined: ${regDate}</span>
                                <i class="fa-solid fa-chevron-down info-chevron" id="chevronIcon"></i>
                            </div>
                            <!-- Info -->
                            <div class="registration-dropdown glass-dropdown" id="registrationDropdown">
                                <div class="dropdown-header">
                                    <span>Account Information</span>
                                </div>
                                <div class="dropdown-content">
                                    <div class="info-item">
                                        <div class="info-label">
                                            <i class="fa-regular fa-calendar-check"></i>
                                            <span>First Seen:</span>
                                        </div>
                                        <div class="info-value">${firstSeenDate} (${formatLastPlayedRaid(player.firstSeen)})</div>
                                    </div>
                                    <div class="info-item">
                                        <div class="info-label">
                                            <i class="fa-regular fa-calendar-check"></i>
                                            <span>Registered (SPT):</span>
                                        </div>
                                        <div class="info-value">${regDate} (${formatLastPlayedRaid(player.registrationDate)})</div>
                                    </div>
                                    <div class="info-item">
                                        <div class="info-label">
                                            <i class="fa-regular fa-clock"></i>
                                            <span>Registered (Season):</span>
                                        </div>
                                        <div class="info-value">${lbRegDate} (${formatLastPlayedRaid(player.registeredOnLeaderboard)})</div>
                                    </div>
                                    <div class="info-item">
                                        <div class="info-label">
                                            <i class="fa-regular fa-hourglass-half"></i>
                                            <span>Last Game:</span>
                                        </div>
                                        <div class="info-value">${formatLastPlayedRaid(player.lastPlayed)}</div>
                                    </div>
                                    <div class="info-item">
                                        <div class="info-label">
                                            <i class="fa-regular fa-id-card"></i>
                                            <span>Profile ID:</span>
                                        </div>
                                        <div class="info-value">${escapeHtml(player.id) || 'N/A'}</div>
                                    </div>
                                    <div class="info-item">
                                        <div class="info-label">
                                            <i class="fa-solid fa-link"></i>
                                            <span>PermaLink:</span>
                                        </div>
                                        <div class="info-value">${escapeHtml(player.permaLink || 'N/A')}</div>
                                    </div>
                                    <div class="info-item">
                                        <div class="info-label">
                                            <i class="fa-solid fa-computer"></i>
                                            <span>SPT Setup:</span>
                                        </div>
                                        <div class="info-value">${player.isUsingFika ? 'Project Fika' : 'Vanilla'} ${player.isUsingTP ? ' (Twitch Players)' : ''} </div>
                                    </div>
                                    <div class="info-item">
                                        <div class="info-label">
                                            <i class="fa-solid fa-box-open"></i>
                                            <span>EFT Edition:</span>
                                        </div>
                                        <div>${edition}</div>
                                    </div>
                                </div>
                                <div class="info-item status-section">
                                    <div class="info-label">
                                        <i class="fa-solid fa-user"></i>
                                        <span>Status:</span>
                                    </div>
                                    <div class="status-badge ${getStatusClass(player)}"> ${getStatusIcon(player)} <span>${getStatusText(player)}</span>
                                    </div>
                                </div>

                                ${renderDetailedStatus(player)}
                            </div>
                        </div>
                    </div>
                    ${raidInfo}
                </div>

                ${aboutText ? `<div class="aboutMe">${aboutText}</div>` : ``}

                <div class="friend-button-container"></div>

                ${player.breachTraits && Array.isArray(player.breachTraits.modifiers) && player.breachTraits.modifiers.length > 0 ?
            `<div class="player-overview player-breaches">
                        <div class="breaches-mini">
                            <div class="showcase-mini-header">
                                <span class="showcase-title">Kord Breach Perks</span>
                                <img class="breaches-banner" src="/media/cord_breach/banner.jpg" alt="" aria-hidden="true">
                            </div>
                            <div class="breaches-items-mini">
                                ${player.breachTraits.modifiers.map(key => {
                const meta = resolveBreachModifier(key);
                return `
                                    <div class="breach-item-mini" data-tone="${meta.tone}" data-modifier="${escapeHtml(key)}">
                                        <img src="${meta.iconUrl}" alt="" loading="lazy" decoding="async" onerror="this.src='${BREACH_FALLBACK_ICON}';this.classList.add('is-fallback')">
                                            <span class="breach-tooltip breach-tooltip--name">${escapeHtml(meta.label)}</span>
                                            <span class="breach-tooltip breach-tooltip--desc">${escapeHtml(meta.description || '')}</span>
                                    </div>`;
            }).join('')}
                            </div>
                        </div>
                    </div>`
            : ''}

                <!-- PMC Overview -->
                <div class="player-overview">
                    <div class="player-overview-side player-overview-pmc">PMC</div>
                    <div class="stat-item">
                        <div class="stat-value">${player.killToDeathRatio || '0.00'}</div>
                        <div class="stat-name">K/D</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${formatPercent(player.survivalRate)}</div>
                        <div class="stat-name">SR</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${formatInt(player.pmcRaids)}</div>
                        <div class="stat-name">Raids</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${formatOnlineTime(player.pmcPlayTime) || '0h'}</div>
                        <div class="stat-name">In-Raid Time</div>
                    </div>
                </div>
                <!-- SCAV Overview -->
                <div class="player-overview">
                    <div class="player-overview-side player-overview-scav">SCAV</div>
                    <div class="stat-item">
                        <div class="stat-value">${player.scavKillToDeathRatio || '0.00'}</div>
                        <div class="stat-name">K/D</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${formatPercent(player.scavSurvivalRate)}</div>
                        <div class="stat-name">SR</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${formatInt(player.scavRaids)}</div>
                        <div class="stat-name">Raids</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-value">${formatOnlineTime(player.scavPlayTime) || '0h'}</div>
                        <div class="stat-name">In-Raid Time</div>
                    </div>
                </div>

                <!-- Item Showcase -->
                ${player.showcase && Object.keys(player.showcase).length > 0 ?
            `<div class="player-overview player-showcase">
                            <div class="showcase-mini">
                                <div class="showcase-mini-header">
                                    <span class="showcase-title">Showcase</span>
                                </div>
                                <div class="showcase-items-mini">
                                    ${Object.values(player.showcase || {}).filter(item => item?.item_id).map(item => {
                                        const rarity = String(item.rarity || 'common').toLowerCase().replace(/[^a-z0-9_-]/g, '');
                                        const iconPath = String(item.icon_path || '').replace(/^\/\.\.\//, '/');
                                        return `
                                        <div class="showcase-item-mini" data-rarity="${rarity}" data-item-name="${escapeHtml(item.name)}">
                                            <div class="rarity-badge ${rarity}">
                                                <span class="rarity-text">${escapeHtml(rarity.toUpperCase())}</span>
                                            </div>
                                            <div class="item-mini-icon">
                                                <img src="${escapeHtml(iconPath)}" alt="${escapeHtml(item.name)}" loading="lazy" decoding="async">
                                                <div class="item-mini-glow"></div>
                                            </div>
                                            <div class="item-mini-tooltip">
                                                <span class="item-mini-name">${escapeHtml(item.name)}</span>
                                                <span class="item-mini-price">${formatInt(item.base_price)} LC</span>
                                            </div>
                                        </div>
                                    `;
                                    }).join('')}
                                </div>
                            </div>
                        </div>`
            : ''}

                <div class="badges">${badgesHTML}</div>
            </div>

            <div class="battlepass-level profile-section">
                <h3>Leaderboard Rank</h3>
                <div class="rank-display-wrapper${rank.isLegendary ? ' legendary' : ''}" id="playerRankDisplay">
                    <!-- Rank Display -->
                    <div class="rank-display-new">
                        <div class="rank-icon-container-new">
                            <div class="circular-progress-new" style="--progress: ${rank.progress}; --progress-color: ${rank.borderColor};">
                                <img src="${rank.image}" alt="${rank.fullName}" class="rank-icon-new">
                                <div class="rank-level-badge">${rank.level}</div>
                            </div>
                        </div>
                        <div class="rank-info-new">
                            <div class="rank-name-new" style="background: ${rank.gradient}; border-color: ${rank.borderColor}; color: ${rank.textColor};">
                                ${rank.name}
                            </div>
                            <div class="rank-progress-text">
                                <span class="rank-progress-label">Overall Progress</span>
                                <span class="rank-progress-value">${rank.progress}%</span>
                            </div>
                        </div>
                    </div>
                    <!-- Rank Details -->
                    <div class="rank-details-new">
                        <div class="rank-detail-item">
                            <span class="rank-detail-label">Level</span>
                            <span class="rank-detail-value" style="color: ${rank.textColor};">${rank.level} / 50</span>
                        </div>
                        <div class="rank-detail-item">
                            <span class="rank-detail-label">Tier</span>
                            <span class="rank-detail-value" style="color: ${rank.textColor};">${rank.levelGroup} / 5</span>
                        </div>
                        <div class="rank-detail-item">
                            <span class="rank-detail-label">Tier Rank</span>
                            <span class="rank-detail-value" style="color: ${rank.textColor};">${rank.rankInGroup} / 10</span>
                        </div>
                        <div class="rank-detail-item">
                            <span class="rank-detail-label">Rating</span>
                            <span class="rank-detail-value" style="color: ${rank.textColor};">${formatInt(playerRating)}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="hits-past-raids profile-section">
                <div class="hits-wrapper">
                    <div class="hits-avg-headshots">
                        <div class="avg-headshots"><span>Avg. Headshot % - Last 5 Games</span></div>
                    </div>
                    <div class="body-parts-main">
                        <div class="body-svg">
                            <svg viewBox="0 0 50 141">
                                <path class="body-legs" d="M23.184 73.862c.547.157.894.786.801 1.434l-.003.014c-.031.2-.073.45-.127.74-.037.194-.076.405-.124.628-.048.224-.099.465-.155.718-.047.22-.101.45-.155.688l-.124.53c-.138.572-.288 1.18-.451 1.808-.203.783-.375 1.06-.606 1.862-.14.484-.281.96-.428 1.428a50.077 50.077 0 0 1-.592 1.79 23.066 23.066 0 0 1-.885 2.21c-.482 1.01-.752 2.709-.916 3.811-.065.441-.116.879-.152 1.306-.057.642-.09 1.26-.121 1.83-.02.378-.043.736-.068 1.066-.054.658-.13 1.197-.285 1.556-.116.27-.22.45-.31.608a2.274 2.274 0 0 0-.192.389 2.07 2.07 0 0 0-.115.53c-.011.091-.017.19-.023.302-.003.112-.005.237-.005.375.002.836.104 2.202.335 4.626.617 6.469-1.846 6.827-3.078 14.375a57.044 57.044 0 0 0-.578 3.583 61.887 61.887 0 0 0-.281 2.661c-.048.58-.087 1.142-.116 1.685a44.885 44.885 0 0 0-.065 2.284c0 .233.003.456.008.674.014.651.051 1.224.107 1.695.076.628.096 1.168.068 1.628-.02.346-.07.645-.14.908-.122.434-.305.76-.533 1a1.707 1.707 0 0 1-.626.415c-.809.312-1.852.628-2.925 1.905a7.753 7.753 0 0 0-.463.608 6.688 6.688 0 0 1-.87 1.05 5.049 5.049 0 0 1-.785.612c-.498.312-.96.493-1.423.852 0 .003-.003.003-.003.003-.107.076-.202.145-.298.211l-.068.046c-.093.063-.18.125-.265.178l-.03.019a9.25 9.25 0 0 1-.269.161 2.653 2.653 0 0 1-.211.115c-.014.007-.026.01-.037.017-.056.026-.113.053-.166.076a2.842 2.842 0 0 1-.206.075l-.037.01a1.09 1.09 0 0 1-.135.03c-.006 0-.014.003-.023.003-.05.007-.096.01-.14.01h-.037c-.023 0-.048 0-.07-.004-.015 0-.029 0-.04-.003a.458.458 0 0 1-.073-.013c-.009-.003-.02-.003-.029-.007a.765.765 0 0 1-.098-.032l-.023-.01c-.025-.013-.05-.023-.076-.036l-.034-.02a.715.715 0 0 1-.061-.036l-.037-.023a1.4 1.4 0 0 1-.065-.043l-.031-.023a1.858 1.858 0 0 1-.087-.066c-.006 0-.009-.003-.012-.006-.03-.027-.067-.053-.101-.083l-.043-.036c-.025-.016-.047-.036-.07-.056-.034-.026-.065-.056-.099-.082l-.048-.04a3.838 3.838 0 0 0-.096-.079c-.011-.01-.02-.016-.03-.026-.046-.033-.09-.069-.136-.105a.442.442 0 0 0-.025-.02c-.037-.03-.076-.059-.116-.089-.017-.013-.034-.023-.05-.036-.034-.026-.068-.049-.105-.076l-.059-.039c-.037-.026-.079-.053-.118-.079-.017-.013-.034-.023-.054-.036-.062-.04-.124-.076-.188-.116-.463-.269-.708-.539-.77-.829a.817.817 0 0 1-.014-.144c0-.145.045-.3.13-.461.085-.161.211-.332.372-.51.163-.181.36-.368.592-.573.23-.203.462-.431.699-.681.237-.249.48-.523.735-.815.085-.096.172-.198.26-.3.262-.306.54-.632.84-.977a42.908 42.908 0 0 1 2.082-2.254c1.75-1.75 2.283-3.504 2.255-4.869a4.952 4.952 0 0 0-.101-.879 67.477 67.477 0 0 1-.181-1.556 91.59 91.59 0 0 1-.302-3.596 120.29 120.29 0 0 1-.186-3.866c-.171-5.281-.028-10.618.358-13.987.04-.628.093-1.191.155-1.697a23.028 23.028 0 0 1 .33-1.955c.082-.368.163-.704.245-1.017.04-.154.079-.306.118-.45.02-.076.037-.145.057-.217.09-.356.175-.688.24-1.027.014-.069.025-.135.037-.204.1-.612.137-1.25.05-2.06a5.281 5.281 0 0 1-.087-.457 6.711 6.711 0 0 1-.062-1.349c.011-.296.04-.592.076-.885.053-.44.126-.882.197-1.322.048-.296.093-.59.132-.888.1-.744.147-1.5.051-2.287-.476-6.127-.214-13.37.502-20.275.03-.306.364-.398.519-.152 2.788 4.466 8.416 5.931 11.071 6.72Zm14.704-6.721c.154-.246.487-.154.518.152.716 6.906.978 14.149.502 20.275-.096.786-.048 1.543.05 2.287.04.299.085.592.133.888.07.44.144.881.197 1.322.037.293.065.589.076.885a7.33 7.33 0 0 1-.011.895 6.26 6.26 0 0 1-.138.912 7.323 7.323 0 0 0 .087 2.263c.065.339.15.671.24 1.027.02.072.037.14.057.217.039.144.079.295.118.45.082.313.163.649.245 1.017a26.261 26.261 0 0 1 .175.902c.056.322.107.674.155 1.053.062.506.115 1.069.155 1.697.386 3.369.53 8.706.358 13.987a120.088 120.088 0 0 1-.186 3.866 90.034 90.034 0 0 1-.302 3.596 68.15 68.15 0 0 1-.18 1.556c-.057.27-.093.566-.102.879-.028 1.365.504 3.119 2.255 4.869.808.81 1.485 1.566 2.082 2.254.3.345.578.671.84.977.088.102.175.204.26.3.256.292.499.566.735.815.237.25.468.478.7.681.23.204.428.392.591.573.161.178.288.349.372.51.084.161.13.316.13.461a.817.817 0 0 1-.014.144c-.062.29-.307.56-.77.829-.064.04-.126.076-.188.116-.02.013-.037.023-.054.036-.04.026-.082.053-.118.079l-.06.039c-.036.027-.07.05-.103.076l-.051.036c-.04.03-.08.059-.116.089a.442.442 0 0 0-.025.02c-.045.036-.09.072-.135.105l-.031.026a3.879 3.879 0 0 0-.096.079l-.048.04c-.034.026-.065.056-.099.082a.522.522 0 0 1-.07.056l-.043.036c-.033.03-.07.056-.101.083-.003.003-.006.006-.011.006l-.088.066-.03.023a.605.605 0 0 1-.066.043l-.036.023a.713.713 0 0 1-.062.036l-.034.02c-.026.013-.051.023-.076.036l-.023.01a.77.77 0 0 1-.099.032c-.008.004-.02.004-.028.007a.465.465 0 0 1-.073.013.163.163 0 0 1-.04.003c-.022.004-.047.004-.07.004h-.036c-.046 0-.09-.004-.141-.01-.009 0-.017-.003-.023-.003a1.114 1.114 0 0 1-.135-.03l-.037-.01a2.209 2.209 0 0 1-.206-.075c-.053-.023-.11-.05-.166-.076-.012-.007-.023-.01-.037-.017a2.802 2.802 0 0 1-.211-.115l-.054-.029c-.068-.04-.14-.086-.214-.132l-.031-.019c-.085-.053-.172-.115-.265-.178l-.068-.046c-.096-.065-.191-.135-.298-.211 0 0-.003 0-.003-.003-.462-.359-.925-.54-1.423-.852a4.609 4.609 0 0 1-.384-.267 5.12 5.12 0 0 1-.4-.345 6.715 6.715 0 0 1-.871-1.05 7.552 7.552 0 0 0-.463-.608c-1.074-1.277-2.116-1.593-2.925-1.905a1.703 1.703 0 0 1-.626-.415c-.228-.24-.411-.566-.532-1a4.448 4.448 0 0 1-.141-.908c-.028-.46-.008-1 .068-1.628.056-.471.092-1.044.107-1.695.005-.217.008-.441.008-.674 0-.701-.023-1.468-.065-2.284a54.892 54.892 0 0 0-.116-1.685 62.523 62.523 0 0 0-.281-2.661 57.044 57.044 0 0 0-.412-2.698c-.054-.296-.107-.593-.167-.885-1.231-7.548-3.694-7.906-3.077-14.375.23-2.424.333-3.79.335-4.626 0-.138-.002-.263-.005-.375a4.473 4.473 0 0 0-.023-.303 2.491 2.491 0 0 0-.036-.243 2 2 0 0 0-.08-.286 2.274 2.274 0 0 0-.191-.389c-.09-.157-.194-.338-.31-.608-.155-.359-.231-.898-.285-1.556a42.558 42.558 0 0 1-.068-1.066 53.38 53.38 0 0 0-.12-1.83 21.712 21.712 0 0 0-.153-1.306c-.164-1.102-.434-2.8-.916-3.81a23.214 23.214 0 0 1-.885-2.211 49.54 49.54 0 0 1-.592-1.79 72.126 72.126 0 0 1-.428-1.428c-.231-.803-.403-1.079-.606-1.862a98.838 98.838 0 0 1-.45-1.809l-.125-.53c-.053-.236-.107-.467-.155-.687-.057-.254-.107-.493-.155-.718a26.105 26.105 0 0 1-.251-1.368l-.003-.014c-.093-.648.254-1.276.8-1.434 2.657-.79 8.285-2.256 11.073-6.72Z"></path>
                                <path class="body-stomach" d="M38.174 63.832a57.94 57.94 0 0 0-.246-1.23c-.313-1.485-.682-2.027-1.04-3.334l-.058-.214c-.266-.969-.526-1.884-.745-2.736a30.853 30.853 0 0 1-.39-1.672c-.05-.263-.097-.517-.135-.765a10.51 10.51 0 0 1-.113-1.035c-.006-.117-.012-.234-.012-.346-.006-.854.154-1.568.559-2.124a6.112 6.112 0 0 0 .428-.713 6.91 6.91 0 0 0 .133-.273 10.8 10.8 0 0 0 .248-.587c.15-.384.287-.797.41-1.218.013-.046.028-.09.04-.135.053-.181.102-.362.15-.546.012-.04.02-.081.032-.122a31.607 31.607 0 0 0 .523-2.476c.06-1.371-1.61-1.6-4.608-1.36a.451.451 0 0 1-.112.01 20.2 20.2 0 0 1-2.304.132h-.07l-.072-.008c-2.142-.224-3.35-.729-4.23-1.099-.682-.285-1.034-.423-1.536-.423-.503 0-.854.138-1.536.423-.88.37-2.088.874-4.23 1.099l-.071.008h-.071a20.18 20.18 0 0 1-2.304-.133.436.436 0 0 1-.112-.01c-2.999-.24-4.668-.01-4.609 1.361a31.667 31.667 0 0 0 .523 2.475c.013.042.021.082.033.123.048.184.098.365.15.546.012.046.027.089.039.135.124.42.26.834.41 1.218.08.204.163.4.249.587.044.094.086.183.133.273a5.949 5.949 0 0 0 .428.714c.405.555.565 1.269.559 2.123a10.431 10.431 0 0 1-.124 1.381 21.86 21.86 0 0 1-.314 1.578c-.065.28-.136.564-.212.86-.219.85-.48 1.766-.745 2.735-.02.071-.038.143-.059.214-.357 1.308-.726 1.85-1.04 3.335-.085.4-.165.81-.245 1.229-.136.726.11 1.473.68 2.021 3.355 3.872 8.73 6.517 12.466 6.522h.006c3.737-.005 9.111-2.65 12.466-6.522.568-.548.813-1.295.678-2.021Z"></path>
                                <path class="body-arms" d="M9.129 38.23c-.358-.899-.542-1.897-.542-2.983 0-.74.1-1.473.258-2.195.17-.77.407-1.523.688-2.26.29-.76.627-1.506.996-2.231.364-.72.76-1.42 1.178-2.11.393-.646.806-1.277 1.236-1.896.326-.47.671-.925 1.014-1.38.088-.117-.017-.285-.158-.25a10.872 10.872 0 0 0-1.632.508c-.21.086-.445.168-.636.289-.035.017-.07.032-.105.05a13.034 13.034 0 0 0-2.3 1.362 10.82 10.82 0 0 0-1.116.95 9.62 9.62 0 0 0-1.873 2.528 9.492 9.492 0 0 0-.794 2.195 10.81 10.81 0 0 0-.258 1.94c0 2.565 0 3.848-1.28 6.413-1.28 2.565-1.28 6.413-1.28 8.335 0 1.083-.305 2.064-.628 3.114l-.108.352a21.7 21.7 0 0 0-.211.728 13.513 13.513 0 0 0-.334 1.576c-.17 1.192-.34 3.651-.413 6.129-.009.29-.015.584-.023.871-.007.29-.012.579-.012.863-.003.285-.003.564-.003.84a34.648 34.648 0 0 0 .03 1.562c.008.243.02.475.031.695.021.332.044.637.074.907.04.36.064.722.079 1.08.006.18.008.358.011.537C1.021 69.07.6 71.32.6 73.141c0 .772.076 1.846.305 2.923.105.49.24.98.416 1.444.14.37.304.725.498 1.045.58.963 1.421 1.64 2.622 1.64.639 0 .639-.64 0-1.602-.639-.962-.639-2.565-.639-3.528 0-.36.044-.675.117-.93.097-.337.246-.567.402-.643a.25.25 0 0 1 .12-.03c.1 0 .199.156.319.391l.114.229c.041.082.082.17.13.261l.093.185c.065.123.138.25.214.376.038.061.08.123.123.184a2.374 2.374 0 0 0 .85.77l.053.032c.076.04.147.08.217.111l.023.01a2.4 2.4 0 0 0 .176.064l.04.011a.67.67 0 0 0 .162.024c.012 0 .023-.003.032-.003.026-.003.053-.006.076-.012l.036-.012a.208.208 0 0 0 .055-.035c.009-.009.018-.015.026-.024a.212.212 0 0 0 .041-.067c.003-.009.009-.015.015-.027a.425.425 0 0 0 .026-.129v-.038c.003-.041 0-.085-.003-.132a1.605 1.605 0 0 0-.055-.3 3.686 3.686 0 0 0-.083-.27c-.032-.097-.07-.2-.114-.314-.24-.601-.346-1.291-.466-1.972a10.35 10.35 0 0 0-.199-.933 5.125 5.125 0 0 0-.114-.382c-.211-.62-.542-1.162-1.143-1.52-.6-.358-.841-.992-.874-1.726-.02-.466.047-.977.156-1.482.011-.047.02-.097.032-.144.05-.209.105-.414.164-.62l.053-.178c.15-.476.316-.925.466-1.3.638-1.603 3.2-8.336 3.2-11.221 0-1.172-.054-1.87-.03-2.39a3.213 3.213 0 0 1 .068-.54l.026-.1c.017-.064.04-.129.064-.194.14-.355.39-.716.832-1.268.041-.05.08-.102.12-.158.08-.112.155-.235.232-.37.076-.132.149-.276.222-.425.073-.15.144-.309.214-.473.18-.423.346-.887.498-1.35.342-1.14.667-2.545-1.398-7.77Zm31.749 0c-.003 0-.003 0 0 0 .357-.899.542-1.897.542-2.983 0-.74-.1-1.473-.258-2.195-.17-.77-.407-1.523-.688-2.26-.29-.76-.628-1.506-.997-2.231-.363-.72-.758-1.42-1.177-2.11a36.931 36.931 0 0 0-1.237-1.896c-.325-.47-.67-.925-1.014-1.38-.087-.117.018-.285.159-.25a10.872 10.872 0 0 1 1.632.508c.21.086.445.168.635.289l.106.05a13.034 13.034 0 0 1 2.3 1.362c.384.285.759.601 1.116.95a9.621 9.621 0 0 1 1.873 2.528c.337.66.61 1.391.794 2.195.137.605.228 1.25.257 1.94 0 2.565 0 3.848 1.281 6.413 1.28 2.565 1.28 6.413 1.28 8.335 0 1.083.305 2.064.628 3.114l.108.352c.073.238.144.479.21.728a13.295 13.295 0 0 1 .334 1.576c.171 1.192.34 3.652.414 6.129.009.29.015.584.023.871.006.29.012.579.012.863.003.285.003.564.003.84 0 .138 0 .273-.003.408a34.605 34.605 0 0 1-.026 1.153 39.13 39.13 0 0 1-.033.696c-.02.332-.044.637-.073.907-.04.36-.064.722-.079 1.08-.006.18-.008.358-.011.537-.015 2.328.41 4.573.41 6.395 0 .772-.076 1.847-.305 2.924-.105.49-.24.98-.416 1.444a6.48 6.48 0 0 1-.498 1.044c-.58.963-1.421 1.641-2.622 1.641-.639 0-.639-.64 0-1.602.639-.963.639-2.565.639-3.528 0-.361-.044-.675-.117-.93-.097-.338-.246-.567-.401-.644a.25.25 0 0 0-.12-.029c-.1 0-.2.156-.32.39l-.114.23c-.041.082-.082.17-.13.26-.028.06-.06.12-.093.185a7.28 7.28 0 0 1-.214.376 3.293 3.293 0 0 1-.123.185 2.371 2.371 0 0 1-.85.77l-.053.031c-.076.041-.146.08-.216.112l-.024.009c-.061.026-.12.047-.176.064-.014.003-.026.009-.04.012a.672.672 0 0 1-.162.024c-.011 0-.023-.003-.032-.003-.026-.003-.053-.006-.076-.012-.012-.003-.023-.009-.035-.012a.208.208 0 0 1-.056-.035l-.026-.023a.216.216 0 0 1-.041-.068c-.003-.009-.009-.015-.015-.026a.424.424 0 0 1-.026-.13v-.038c-.003-.04 0-.085.003-.132l.009-.07a1.613 1.613 0 0 1 .047-.23 3.57 3.57 0 0 1 .082-.27c.032-.096.07-.199.114-.314.24-.601.346-1.29.466-1.972.056-.317.117-.63.2-.933.035-.13.07-.258.114-.382.21-.619.542-1.162 1.142-1.52.601-.358.841-.992.874-1.725.02-.467-.047-.978-.156-1.483-.011-.047-.02-.097-.032-.144a14.84 14.84 0 0 0-.164-.619l-.053-.18a18.89 18.89 0 0 0-.466-1.3c-.638-1.602-3.199-8.335-3.199-11.22 0-1.171.053-1.87.03-2.39a3.261 3.261 0 0 0-.068-.54 2.419 2.419 0 0 0-.09-.294c-.142-.354-.39-.715-.833-1.267a4.253 4.253 0 0 1-.352-.528 7.415 7.415 0 0 1-.222-.426c-.073-.15-.144-.308-.214-.473a17.634 17.634 0 0 1-.498-1.35c-.336-1.144-.66-2.55 1.407-7.774Z"></path>
                                <path class="body-chest" d="M39.636 33.375c-.196-.922-.504-1.82-.867-2.692a25.389 25.389 0 0 0-1.301-2.638 33.482 33.482 0 0 0-1.485-2.392 37.083 37.083 0 0 0-1.92-2.583c-.395-.458-1.236-1.183-3.044-.52a.234.234 0 0 1-.03.009c-.043.017-.087.038-.134.055-.99.39-1.998.743-3.03 1.019-.916.246-1.872.46-2.827.46-.955 0-1.91-.21-2.827-.46a29.12 29.12 0 0 1-3.03-1.019c-.044-.017-.087-.038-.134-.055a.252.252 0 0 0-.03-.009c-1.805-.663-2.649.062-3.044.52a35.494 35.494 0 0 0-1.92 2.583 33.482 33.482 0 0 0-1.484 2.392 24.98 24.98 0 0 0-1.301 2.638 15.14 15.14 0 0 0-.867 2.692 8.953 8.953 0 0 0-.214 1.872 7.509 7.509 0 0 0 .181 1.667c.12.514.296.987.522 1.421a5.726 5.726 0 0 0 1.078 1.438 6.534 6.534 0 0 0 1.158.892 8.028 8.028 0 0 0 1.38.67c.37.14.759.26 1.163.36.27.068.545.126.826.176.282.05.569.091.862.124.586.064 1.192.097 1.817.097 3.504-.423 4.101-1.761 5.86-1.761 1.758 0 2.355 1.338 5.86 1.76.624 0 1.23-.032 1.816-.096.293-.033.58-.074.862-.124.281-.05.556-.108.826-.176a10.146 10.146 0 0 0 1.527-.508 8.108 8.108 0 0 0 1.017-.522 6.552 6.552 0 0 0 1.158-.892 5.726 5.726 0 0 0 1.078-1.438c.225-.434.4-.907.52-1.42.06-.259.106-.526.135-.802a8.342 8.342 0 0 0-.157-2.738Z"></path>
                                <path class="body-head" d="M32.476 10.132v-.015a.78.78 0 0 0-.123-.35.072.072 0 0 1-.018-.02.479.479 0 0 0-.102-.1c-.006-.003-.009-.008-.015-.011a.586.586 0 0 0-.179-.077.694.694 0 0 0-.179-.023c-.011 0-.023 0-.035.003a.89.89 0 0 0-.152.015 1.275 1.275 0 0 1-.056.008 2.645 2.645 0 0 0-.214.056c.021-.059.039-.126.056-.194.035-.138.064-.293.09-.458.015-.082.027-.167.039-.253.023-.173.04-.352.055-.53.009-.089.015-.18.021-.268.012-.176.023-.35.03-.51.026-.564.026-.992.026-.992 0-.174-.01-.347-.021-.514-.106-1.7-.736-3.12-1.797-4.141a5.776 5.776 0 0 0-1.37-.972 6.7 6.7 0 0 0-.906-.373 7.499 7.499 0 0 0-.803-.223 8.543 8.543 0 0 0-1.31-.17 7.619 7.619 0 0 0-.509-.02 7.21 7.21 0 0 0-.512.02 8.543 8.543 0 0 0-1.31.17 7.407 7.407 0 0 0-.803.224 6.33 6.33 0 0 0-.905.373c-.516.264-.973.59-1.372.971-1.06 1.021-1.69 2.442-1.796 4.141-.012.17-.02.34-.02.514a23.947 23.947 0 0 0 .055 1.502l.02.268c.015.179.036.358.056.53.012.086.023.171.038.253.027.165.056.32.091.458.018.07.035.135.056.194a1.365 1.365 0 0 0-.214-.055l-.056-.009a.976.976 0 0 0-.152-.015c-.012 0-.023-.003-.035-.003a.679.679 0 0 0-.358.1c-.006.003-.009.009-.015.012a.537.537 0 0 0-.102.1c-.006.006-.012.011-.018.02a.688.688 0 0 0-.073.141c-.003.012-.009.023-.012.032a.82.82 0 0 0-.038.177v.014a1.401 1.401 0 0 0 0 .238c.006.073.018.147.032.226.003.014.006.032.012.046.018.083.04.168.07.256a2.1 2.1 0 0 1 .05.176c0 .006.003.009.003.012.015.062.03.126.044.194.003.008.003.018.006.023a4.274 4.274 0 0 1 .05.25c.014.073.029.146.04.223.015.082.033.164.047.246l.006.033c.015.079.033.161.05.243.003.009.003.018.006.03.018.082.038.163.059.246.003.006.003.014.006.02a4.244 4.244 0 0 0 .155.505v.003c.03.077.061.153.094.224l.008.017c.033.068.068.135.106.197l.014.023c.039.059.076.115.12.167l.018.024c.044.05.088.097.138.137l.023.018a.91.91 0 0 0 .158.103c.009.006.018.008.026.011.059.03.117.05.185.068.009.003.018.003.026.006a.993.993 0 0 0 .214.023h.02c.08 0 .162-.008.25-.026 0 .42 0 1.209.108 2.046.023.182.059.381.102.584.226 1.01.69 1.987 1.178 2.486 1.38 1.411 2.728 2.465 4.052 2.465 1.324 0 2.672-1.053 4.052-2.465.49-.502.956-1.48 1.178-2.486.04-.203.08-.402.102-.584.109-.837.109-1.623.109-2.046.088.018.17.026.249.026h.02a.99.99 0 0 0 .214-.023l.027-.006a.818.818 0 0 0 .184-.068l.026-.011c.056-.03.109-.065.159-.103l.023-.018c.05-.04.094-.088.137-.137.006-.01.012-.015.018-.024.044-.053.082-.108.12-.167l.015-.023a1.79 1.79 0 0 0 .105-.197l.009-.017c.032-.074.064-.147.094-.224V13.1c.029-.08.055-.164.082-.247 0-.002 0-.002.003-.005l.07-.253c.003-.006.003-.015.006-.02.02-.083.04-.165.058-.247.003-.009.003-.018.006-.03.018-.082.036-.161.05-.243l.006-.032c.018-.082.032-.167.047-.247.015-.076.03-.152.041-.223l.009-.04c.014-.071.026-.142.04-.21.003-.008.003-.017.006-.023l.044-.194c0-.006.003-.008.003-.011.018-.065.033-.123.05-.176.03-.088.053-.174.07-.256l.012-.047a2.27 2.27 0 0 0 .035-.266c-.002-.068-.002-.136-.008-.197Z"></path>
                            </svg>
                        </div>
                        <div class="stats-body-hits">
                            <div class="stats-list">
                                <div>
                                    <p class="hit-perc">0.0% of Hits - <span id="headHits">0</span> Hits</p>
                                </div>
                                <div>
                                    <p class="hit-perc">0.0% of Hits - <span id="chestHits">0</span> Hits</p>
                                </div>
                                <div>
                                    <p class="hit-perc">0.0% of Hits - <span id="stomachHits">0</span> Hits</p>
                                </div>
                                <div>
                                    <p class="hit-perc">0.0% of Hits - <span id="armsHits">0</span> Hits</p>
                                </div>
                                <div>
                                    <p class="hit-perc">0.0% of Hits - <span id="legsHits">0</span> Hits</p>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="body-hits-header">
                        <div class="hits-header-right">
                            <div class="hits-raid-count-selector">
                                <span class="selector-label">Show:</span>
                                <button class="count-btn active" data-count="10">10</button>
                                <button class="count-btn" data-count="25">25</button>
                                <button class="count-btn" data-count="50">50</button>
                                <button class="count-btn" data-count="100">100</button>
                                <button class="count-btn" data-count="500">500</button>
                                <button class="count-btn" data-count="all">All</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <!-- Map Stats -->
            <div class="weapon-stats profile-section">
                <h3>Stats by Map</h3>
                <div class="weapon-stats-container" id="maps-container">
                </div>
            </div>
            <div class="user-achievements profile-section"> ${await renderSingleAchievement(latestAchievement)} </div>
            <div class="weapon-stats profile-section">
                <h3>Achievements</h3>
                <div class="weapon-stats-container" id="achievements-container">
                </div>
            </div>
            <div class="profile-section">
                <h3>Hideout</h3>
                <div class="hideout-container" id="hideout-container">
                    <!-- JS -->
                </div>
            </div>
        </div>
        <!-- Central -->
        <div class="center-column">
            <!-- Raid History -->
            <div class="raid-block">
                <div class="raid-summary profile-section">
                    <div class="raid-tabs">
                        <button class="raid-tab active" data-tab="summary">
                            <i class="fas fa-chart-bar"></i>
                            <span>Summary</span>
                        </button>
                        <button class="raid-tab" data-tab="records">
                            <i class="fas fa-trophy"></i>
                            <span>Season Records</span>
                        </button>
                    </div>
                    <div class="tab-content-container">
                        <!-- Summary -->
                        <div class="tab-pane active" id="tab-summary">
                            <div class="stats-grid">
                                <div class="stat-card">
                                    <div class="stat-value-wrapper">
                                        <div class="stat-value">${formatInt(player.pmcKills)} <div class="stat-trend" id="trend-pmcKills"></div></div>
                                    </div>
                                    <div class="stat-label">PMC Kills</div>
                                    <div class="stat-comparison" id="compare-pmcKills"></div>
                                </div>
                                <div class="stat-card">
                                    <div class="stat-value-wrapper">
                                        <div class="stat-value">${formatInt(player.scavsKilled)} <div class="stat-trend" id="trend-scavsKilled"></div></div>
                                    </div>
                                    <div class="stat-label">SCAV Kills</div>
                                    <div class="stat-comparison" id="compare-scavsKilled"></div>
                                </div>
                                <div class="stat-card">
                                    <div class="stat-value-wrapper">
                                        <div class="stat-value">${formatInt(player.damage)} <div class="stat-trend" id="trend-damage"></div></div>
                                    </div>
                                    <div class="stat-label">Dmg Dealt</div>
                                    <div class="stat-comparison" id="compare-damage"></div>
                                </div>
                                <div class="stat-card">
                                    <div class="stat-value-wrapper">
                                        <div class="stat-value">${formatInt(player.currentWinstreak)} <div class="stat-trend" id="trend-winstreak"></div></div>
                                    </div>
                                    <div class="stat-label">Current Raid Streak</div>
                                    <div class="stat-comparison" id="compare-winstreak"></div>
                                </div>
                                <div class="stat-card">
                                    <div class="stat-value-wrapper">
                                        <div class="stat-value">${formatInt(player.longestShot)}m <div class="stat-trend" id="trend-longestShot"></div></div>
                                    </div>
                                    <div class="stat-label">Longest Shot</div>
                                    <div class="stat-comparison" id="compare-longestShot"></div>
                                </div>
                                <div class="stat-card">
                                    <div class="stat-value-wrapper">
                                        <div class="stat-value">${formatInt(player.bossesKilled)} <div class="stat-trend" id="trend-bossesKilled"></div></div>
                                    </div>
                                    <div class="stat-label">Boss Kills</div>
                                    <div class="stat-comparison" id="compare-bossesKilled"></div>
                                </div>
                            </div>
                            <div class="recent-raids-stats" id="recent-raids-stats"></div>
                        </div>
                        <!-- Season Records -->
                        <div class="tab-pane" id="tab-records">
                            <div class="loader-dots" style="grid-column: 1 / -1;">
                                <div class="shimmer-bg"></div>
                                <div class="dots-container">
                                    <div class="dot"></div>
                                    <div class="dot"></div>
                                    <div class="dot"></div>
                                    <div class="dot"></div>
                                </div>
                                <p class="dots-text">Loading...</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="last-raids" id="raids-stats-container">
            </div>
            <div class="profile-section">
                <div class="comment-form">
                    <textarea class="comment-input" id="comment-text" placeholder="Say something nice..." maxlength="500" rows="3" aria-label="Write a comment"></textarea>
                    <div class="comment-form-footer">
                        <span class="comment-hint">Enter to send • Shift+Enter for a new line</span>
                        <span class="comment-counter" id="comment-counter">0/500</span>
                        <button class="comment-submit" id="submit-comment">
                            <i class="fa-solid fa-paper-plane"></i> Send </button>
                    </div>
                </div>
                <div class="divider"></div>
                <div class="comments-header">
                    <h3>Comments (<span id="comments-count">0</span>)</h3>
                    <div class="pagination-info" id="pagination-info">1 of 1</div>
                </div>
                <div class="comments-list" id="comments-list">
                    <!-- JS -->
                </div>
                <div class="pagination-controls" id="pagination-controls">
                    <button class="pagination-btn pagination-prev" id="prev-page" disabled>
                        <i class="fa-solid fa-chevron-left"></i> Prev </button>
                    <div class="page-indicators" id="page-indicators">
                        <!-- JS -->
                    </div>
                    <button class="pagination-btn pagination-next" id="next-page"> Next <i class="fa-solid fa-chevron-right"></i>
                    </button>
                </div>
            </div>
            <div class="profile-section">
                <div class="quests-container" id="quests-container">
                    <!-- JS -->
                </div>
            </div>
        </div>
        <!-- Right -->
        <div class="right-column">
            <!-- Player image -->
            <div class="playermodel profile-section" id="playermodel">
                <div class="playermodel-image">
                    <img src="${ApiPaths.pmcPfpsPath}${player.permaLink}_full.png" alt="Player Model Preview" onerror="this.onerror=null; this.src='media/default_full_pmc_avatar.png';" />
                </div>
                <div class="playermodel-stats profile-section">
                    <div class="player-health">
                        <img src="media/leaderboard_icons/health_icon.png" alt="Health">
                        <span class="current">${player.health?.toFixed(0) ?? 440}</span>
                    </div>
                    <div class="player-hydration">
                        <img src="media/leaderboard_icons/health_icon_hydration.png" alt="Hydration">
                        <span class="current">${player.hydration?.toFixed(0) ?? 100}</span>
                        <span class="max">/${player.max_hydration ?? 100}</span>
                    </div>
                    <div class="player-energy">
                        <img src="media/leaderboard_icons/health_icon_energy.png" alt="Energy">
                        <span class="current">${player.energy?.toFixed(0) ?? 100}</span>
                        <span class="max">/${player.max_energy ?? 100}</span>
                    </div>
                </div>
            </div>
            <!-- Friend list (hides if no friends) -->
            <div class="friends-list profile-section" id="friend-list">
                <h3>Friend List</h3>
                <div class="friends-container" id="friends-container">
                </div>
            </div>
            <!-- Meta gun -->
            <div class="profile-section" id="weapon-meta-section">
                <h3>Most Used Weapon</h3>
                <div class="fav-weapon-content" id="weapon-container">
                    ${!player?.isUsingStattrack ? `
                    <div class="stattrack-overlay">
                        <div class="stattrack-message">
                            <span>This player is not using</span>
                            <a href="https://hub.sp-tarkov.com/files/file/2501-stattrack/" target="_blank">
                                Stattrack Mod
                                <i class="fa-solid fa-arrow-up-right-from-square"></i>
                            </a>
                            <span class="sub-text">by AcidPhantasm</span>
                        </div>
                    </div>
                    ` : ``}

                    <div class="weapon-profile-display ${!player?.isUsingStattrack ? 'glass-disabled' : ''}">
                        <!-- Weapon Image with Stats Overlay -->
                        <div class="weapon-profile-image-wrapper">
                        <div class="weapon-profile-name">
                                ${escapeHtml(bestWeaponName)}
                        </div>
                        <!-- Weapon Stats Overlay -->
                        <div class="weapon-stats-overlay">
                            <div class="weapon-stats-grid-single-weapon">
                                <div class="stat-overlay-item">
                                    <i class="fa-solid fa-skull-crossbones"></i>
                                    <span class="stat-overlay-value">${player?.isUsingStattrack ? bestWeapon.stats.kills.toLocaleString() : '0'}</span>
                                    <span class="stat-overlay-label">Kills</span>
                                </div>
                                <div class="stat-overlay-item">
                                    <i class="fa-solid fa-bullseye"></i>
                                    <span class="stat-overlay-value">${player?.isUsingStattrack ? bestWeapon.stats.headshots.toLocaleString() : '0'}</span>
                                    <span class="stat-overlay-label">Headshots</span>
                                </div>
                                <div class="stat-overlay-item">
                                    <i class="fa-solid fa-gun"></i>
                                    <span class="stat-overlay-value">${player?.isUsingStattrack ? bestWeapon.stats.totalShots.toLocaleString() : '0'}</span>
                                    <span class="stat-overlay-label">Shots</span>
                                </div>
                                <div class="stat-overlay-item">
                                    <i class="fa-solid fa-chart-simple"></i>
                                    <span class="stat-overlay-value">${player?.isUsingStattrack ? (bestWeapon.stats.kills > 0 ? Math.round(bestWeapon.stats.totalShots / bestWeapon.stats.kills) : '0') : '0'}</span>
                                    <span class="stat-overlay-label">STK</span>
                                </div>
                            </div>
                        </div>

                            <img src="${bestWeapon?.name ? `media/weapon_icons/${encodeURIComponent(bestWeapon.name)}.webp` : 'media/default_weapon_icon.png'}"
                                alt="${escapeHtml(bestWeaponName)}"
                                class="weapon-profile-icon"
                                onerror="this.src='media/default_weapon_icon.png';" />
                        </div>
                    </div>
                    <!-- Weapon Info -->
                    <div class="weapon-profile-info">
                        <div class="mastery-wpn-profile-container">
                            <div class="mastery-wpn-profile-header">
                                <span class="mastery-label">
                                    Mastery
                                </span>
                                <span class="mastery-level">${bestWeapon?.masteryLevel || 0}</span>
                            </div>
                            <div class="exp-bar">
                                <div class="exp-progress" style="width: ${bestWeaponProgress}%;"></div>
                            </div>
                            <div class="exp-numbers">
                                <span class="current-exp">${bestWeapon?.currentExp || 0}</span>
                                <span class="next-level-exp">${bestWeapon?.nextLevelExp || 0}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <!-- All weapons list if they exist -->
            ${player?.isUsingStattrack ? `
            <div class="weapon-stats profile-section">
                <h3>Weapons</h3>
                <div class="weapon-stats-container" id="weapons-container"></div>
            </div> ` : ''}
            <!-- Trader Standing -->
            <div class="standing-stats profile-section">
                <h3>Standings</h3>
                <div class="standing-container" id="standing-container">
                    <div class="trader-grid">
                        ${TRADER_DISPLAY.map((trader) => {
                            const info = player.traderInfo?.[trader.key];
                            const unlocked = !!info?.unlocked;
                            const standing = Number(info?.standing ?? 0);
                            const loyalty = Number.isFinite(standing) ? Number(standing.toFixed(2)) : 0;
                            const salesSum = Number(info?.salesSum ?? 0);
                            return `
                        <div class="trader-card" data-unlocked="${unlocked}">
                            <div class="trader-image-container">
                                <img src="media/traders/${trader.image}" alt="${trader.name}" class="trader-image" loading="lazy" decoding="async" />
                                <div class="trader-lock" style="display: ${unlocked ? 'none' : 'block'};">🔒</div>
                            </div>
                            <div class="trader-name">${trader.name}</div>
                            <div class="trader-standing">Loyalty: ${loyalty}</div>
                            ${trader.showMoney ? `<div class="trader-standing">Money Traded: ${formatSalesNum(Number.isFinite(salesSum) ? salesSum : 0)}</div>` : ''}
                        </div>`;
                        }).join('')}
                    </div>
                </div>
            </div>
        </div>
    `;

    if (isStaleRender()) {
        return;
    }

    container.innerHTML = template;

    const containerIsLive = () => !isStaleRender() && container.isConnected;

    //battlepass-calculator.js
    initHOF(player, bestWeapon);

    //user-raid-history.js
    //Use permalink to point out different profiles (but same player)
    window.profileLoader.setText('Loading Raids...');
    initLastRaids(player.id, player.permaLink);

    // Setup close handlers first
    setupModalCloseHandlers();

    //user-community.js
    window.profileLoader.setText('Almost Done...');
    ProfileState.commentsManager = new CommentsManager({
        commentsPerPage: 5
    });
    ProfileState.commentsManager.init(player.permaLink, player.id);

    setupRegistrationDropdown();

    //user-hideout.js
    loadHideoutData(player.hideout);

    // Records
    ProfileState.tabManager = new TabManager(player.id, leaderboardData);

    // Crop the image
    window.profileLoader.setText('Getting Player Image...');
    await loadAndCropPlayerImage(player);

    if (!containerIsLive()) {
        return;
    }

    // Render stats and init the profile
    // Skip this if player is not using Stattrack
    window.profileLoader.setText('Processing Profile Data...');
    if (player.isUsingStattrack) {
        await renderWeaponList(player.permaLink, player.stattrack_weapons || {});
    }

    await processPlayerAchievements(player, {
        renderAll: true,
        container: container.querySelector('#achievements-container')
    });

    if (!containerIsLive()) {
        return;
    }

    //user-quests.js
    loadQuestData(player.completed_quests);

    // Friends user-community.js
    ProfileState.friendManager = new FriendManager();
    await ProfileState.friendManager.init(player);

    if (!containerIsLive()) {
        return;
    }

    // Equipment displayer user-community.js
    const equipmentDisplay = new PlayerEquipmentDisplay(player.id);
    const viewmodelContainer = container.querySelector('.playermodel-image');
    if (viewmodelContainer) {
        try {
            const overlay = await equipmentDisplay.createViewModelOverlay();
            if (!containerIsLive()) {
                return;
            }
            if (overlay) {
                viewmodelContainer.appendChild(overlay);
            }
        } catch (error) {
            console.error('Failed to load equipment display:', error);
        }
    }

    if (!containerIsLive()) {
        return;
    }

    window.profileLoader.setText('Done!');
    window.profileLoader.hide();

    // Watch the heartbeat while the profile is open
    // The heartbeat status this render was built from is handed over so the first poll can tell
    // whether the player changed state while the profile was still loading.
    ProfileState.statusUpdater = startStatusUpdater(player, container, playerStatus);
}
//#endregion

/**
 * Formats a numeric value as a localized integer string, falling back to "0".
 * @param {*} value
 * @returns {string}
 */
function formatInt(value) {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric.toLocaleString() : '0';
}

// #region Body Hits
const BODY_HIT_LABELS = ['head', 'chest', 'stomach', 'arms', 'legs'];
const BODY_PART_KEYS = ['head', 'chest', 'stomach', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'];
const BODY_PART_SELECTORS = {
    head: '.body-head',
    chest: '.body-chest',
    stomach: '.body-stomach',
    arms: '.body-arms',
    legs: '.body-legs'
};

function updateBodyHitsVisualization(totalHits, raidCount = 10) {
    const scope = document.getElementById('modalPlayerInfo') || document;
    const hitsData = totalHits && typeof totalHits === 'object' ? totalHits : {};

    const groupedHits = {
        head: Number(hitsData.head) || 0,
        chest: Number(hitsData.chest) || 0,
        stomach: Number(hitsData.stomach) || 0,
        arms: (Number(hitsData.leftArm) || 0) + (Number(hitsData.rightArm) || 0),
        legs: (Number(hitsData.leftLeg) || 0) + (Number(hitsData.rightLeg) || 0)
    };

    const totalAllHits = Object.values(groupedHits).reduce((sum, hits) => sum + hits, 0);
    const maxHits = Math.max(...Object.values(groupedHits));
    const hitPercElements = scope.querySelectorAll('.hit-perc');
    const avgElement = scope.querySelector('.avg-headshots span');

    if (totalAllHits === 0) {
        hitPercElements.forEach((element, index) => {
            const part = BODY_HIT_LABELS[index];
            if (!part) return;

            element.innerHTML = `${capitalize(part)}: 0% of Hits - <span>0 Hits</span> (${raidCount} raids)`;
            Object.assign(element.style, {
                color: '#666',
                opacity: '0.5',
                fontSize: '0.9rem',
                fontWeight: '400'
            });
        });

        Object.entries(BODY_PART_SELECTORS).forEach(([, selector]) => {
            const element = scope.querySelector(selector);
            if (element) {
                Object.assign(element.style, {
                    fill: '#808080ff',
                    opacity: '0.15'
                });
            }
        });

        if (avgElement) {
            avgElement.textContent = `Avg. Headshot % Last ${raidCount} Games: 0%`;
        }
        return;
    }

    const getColorStyle = (hits, max) => {
        if (hits === 0) return { color: '#cdcdcd', opacity: '0.5' };
        const intensity = hits / max;
        const mixFactor = Math.pow(intensity, 0.7);
        return {
            color: `rgb(${Math.floor(205 + (100 - 205) * mixFactor)}, ${Math.floor(205 + (255 - 205) * mixFactor)}, ${Math.floor(205 + (218 - 205) * mixFactor)})`,
            opacity: 0.37 + (0.95 - 0.37) * mixFactor
        };
    };

    // Text update (order must match the .hit-perc elements: head, chest, stomach, arms, legs)
    hitPercElements.forEach((element, index) => {
        const part = BODY_HIT_LABELS[index];
        if (!part) return;

        const hits = groupedHits[part] || 0;
        const percentage = (hits / totalAllHits * 100).toFixed(1);
        const intensity = maxHits > 0 ? hits / maxHits : 0;
        const styles = getColorStyle(hits, maxHits);

        element.innerHTML = `${capitalize(part)}: ${percentage}% of Hits - <span>${hits} Hits</span>`;

        Object.assign(element.style, {
            color: styles.color,
            opacity: styles.opacity,
            fontSize: `${0.9 + (intensity * 0.3)}rem`,
            fontWeight: 400 + Math.floor(intensity * 200)
        });
    });

    Object.entries(BODY_PART_SELECTORS).forEach(([part, selector]) => {
        const element = scope.querySelector(selector);
        if (!element) return;

        const hits = groupedHits[part] || 0;
        const intensity = maxHits > 0 ? hits / maxHits : 0;

        if (hits === 0) {
            Object.assign(element.style, {
                fill: '#808080ff',
                opacity: '0.15'
            });
        } else {
            Object.assign(element.style, {
                fill: '#64ffda',
                opacity: (intensity * 0.75).toString()
            });
        }
    });

    if (avgElement) {
        const headshotPercentage = (groupedHits.head / totalAllHits * 100).toFixed(1);
        avgElement.textContent = `Avg. Headshot % Last ${raidCount} Games: ${headshotPercentage}%`;
    }
}

/**
 * Collects body part hits from the most recent raids that actually recorded hits.
 * @returns {{totalHits: Object, collectedCount: number}}
 */
function collectHitsFromRaidHistory(raids, limit = 10) {
    const totalHits = {
        head: 0,
        chest: 0,
        stomach: 0,
        leftArm: 0,
        rightArm: 0,
        leftLeg: 0,
        rightLeg: 0
    };

    let collectedCount = 0;

    // Newest raids are at the end of the array; walk backwards until we collected `limit` raids with hits.
    for (let i = raids.length - 1; i >= 0 && collectedCount < limit; i--) {
        const hits = raids[i]?.lastRaidBodyPartHits;
        if (!hits || typeof hits !== 'object') continue;

        const hasHits = BODY_PART_KEYS.some(key => Number(hits[key]) > 0);
        if (!hasHits) continue;

        BODY_PART_KEYS.forEach((key) => {
            totalHits[key] += Number(hits[key]) || 0;
        });
        collectedCount++;
    }

    return { totalHits, collectedCount };
}

function updateBodyHitsFromRaidHistory(raids, limit = 10) {
    if (!Array.isArray(raids) || raids.length === 0) {
        updateBodyHitsVisualization(null, 0);
        return;
    }

    const { totalHits, collectedCount } = collectHitsFromRaidHistory(raids, limit);
    const displayRaidCount = collectedCount > 0 ? collectedCount : Math.min(raids.length, limit);

    updateBodyHitsVisualization(totalHits, displayRaidCount);
}

function initBodyHitsSelector(container = document.getElementById('modalPlayerInfo')) {
    ProfileState.playerHitDefaultRender = 10;

    const selector = (container || document).querySelector('.hits-raid-count-selector');
    if (!selector) return;

    selector.querySelectorAll('.count-btn').forEach((btn) => {
        const isActive = btn.dataset.count === '10';
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
    });

    if (ProfileState.bodyHitsAbortController) {
        ProfileState.bodyHitsAbortController.abort();
    }
    ProfileState.bodyHitsAbortController = new AbortController();

    selector.addEventListener('click', handleCountSelect, {
        signal: ProfileState.bodyHitsAbortController.signal
    });
}

function handleCountSelect(event) {
    const button = event.target.closest('.count-btn');
    if (!button) return;

    const selector = button.closest('.hits-raid-count-selector');
    selector?.querySelectorAll('.count-btn').forEach((btn) => {
        const isActive = btn === button;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
    });

    const count = button.dataset.count;
    const raids = typeof allRaids !== 'undefined' && Array.isArray(allRaids) ? allRaids : [];

    if (count === 'all') {
        ProfileState.playerHitDefaultRender = raids.length;
    } else {
        ProfileState.playerHitDefaultRender = parseInt(count, 10) || 10;
    }

    updateBodyHitsFromRaidHistory(raids, ProfileState.playerHitDefaultRender);
}

// #endregion

// #region Weapons Render
// Collapse duplicate Stattrack weapons
function normalizeWeaponEntries(modWeaponStats) {
    const groups = new Map();

    for (const [weaponName, weaponData] of Object.entries(modWeaponStats || {})) {
        if (!weaponData || typeof weaponData !== 'object') continue;

        const cleanedName = cleanWeaponNameFunc(weaponName) || weaponName;
        const originalId = weaponData.originalId ? String(weaponData.originalId) : '';
        const groupKey = originalId ? `id:${originalId}` : `name:${cleanedName.toLowerCase()}`;
        const existing = groups.get(groupKey);

        if (!existing) {
            groups.set(groupKey, {
                name: cleanedName,
                data: {
                    ...weaponData,
                    stats: { ...(weaponData.stats || {}) }
                }
            });
            continue;
        }

        const existingStats = existing.data.stats || (existing.data.stats = {});
        for (const [statName, value] of Object.entries(weaponData.stats || {})) {
            if (typeof value === 'number' && Number.isFinite(value)) {
                const currentValue = Number(existingStats[statName]) || 0;
                existingStats[statName] = Math.max(currentValue, value);
            } else if (!(statName in existingStats)) {
                existingStats[statName] = value;
            }
        }

        for (const [field, value] of Object.entries(weaponData)) {
            if (field === 'stats') continue;
            if (existing.data[field] === undefined || existing.data[field] === null || existing.data[field] === '') {
                existing.data[field] = value;
            }
        }
    }

    return Array.from(groups.values());
}

async function renderWeaponList(playerId, modWeaponStats) {
    const weaponsContainer = document.getElementById('weapons-container');
    if (!weaponsContainer) return;

    const playerWeapons = modWeaponStats?.[playerId] || {};

    const sortedWeapons = normalizeWeaponEntries(playerWeapons)
        .filter(({ data }) => (data?.stats?.kills || 0) > 0)
        .sort((a, b) => (b.data.stats?.kills || 0) - (a.data.stats?.kills || 0));

    if (sortedWeapons.length === 0) {
        weaponsContainer.innerHTML = '';
        weaponsContainer.style.display = 'none';
        return;
    }

    const weaponItemsHTML = sortedWeapons.map(({ name: cleanWeaponName, data: weaponData }) => {
        const safeWeaponName = escapeHtml(cleanWeaponName);
        const iconUrl = cleanWeaponName
            ? `media/weapon_icons/${encodeURIComponent(cleanWeaponName)}.webp`
            : 'media/default_weapon_icon.png';

        const kills = weaponData.stats?.kills || 0;
        const shotsFired = weaponData.stats?.totalShots || 0;
        const timesLost = weaponData.stats?.timesLost || 0;
        const headshots = weaponData.stats?.headshots || 0;
        const accuracy = shotsFired > 0 ? ((kills / shotsFired) * 100).toFixed(1) + '%' : '0%';
        const headshotPrc = calculateHeadshotPercent(headshots, kills);

        return `
            <li class="weapon-item">
                <div class="weapon-card">
                    <div class="weapon-card-header">
                        <h4 class="profile-weapon-name" title="${safeWeaponName}">${safeWeaponName}</h4>
                        <span class="weapon-kills-badge">${formatInt(kills)} <span class="badge-label">kills</span></span>
                    </div>

                    <div class="weapon-card-body">
                        <div class="weapon-icon-container">
                            <img src="${iconUrl}"
                                alt="${safeWeaponName}"
                                class="profile-weapon-icon"
                                loading="lazy"
                                decoding="async"
                                onerror="this.src='media/default_weapon_icon.png';" />
                        </div>

                        <div class="weapon-stats-grid">
                            <div class="profile-wpn-stat-item" title="Shots fired">
                                <span class="profile-wpn-stat-value">${formatSalesNum(shotsFired)}</span>
                                <span class="profile-wpn-stat-label">shots</span>
                            </div>
                            <div class="profile-wpn-stat-item" title="Accuracy">
                                <span class="profile-wpn-stat-value">${accuracy}</span>
                                <span class="profile-wpn-stat-label">acc</span>
                            </div>
                            <div class="profile-wpn-stat-item" title="Headshots">
                                <span class="profile-wpn-stat-value">${formatInt(headshots)}</span>
                                <span class="profile-wpn-stat-label">hs</span>
                            </div>
                            <div class="profile-wpn-stat-item" title="Times lost">
                                <span class="profile-wpn-stat-value">${formatInt(timesLost)}</span>
                                <span class="profile-wpn-stat-label">lost</span>
                            </div>
                        </div>
                    </div>
                    <div class="weapon-micro-stats">
                        <div class="weapon-micro-stats-row">
                            <span class="weapon-micro-stats-label">Headshot Rate</span>
                            <span class="weapon-micro-stats-value">${headshotPrc}%</span>
                        </div>
                        <div class="weapon-micro-stats-track">
                            <div class="progress-bar" style="width: ${headshotPrc}%"></div>
                        </div>
                    </div>
                </div>
            </li>`;
    }).join('');

    weaponsContainer.innerHTML = `<ul class="weapon-list">${weaponItemsHTML}</ul>`;
}

function calculateHeadshotPercent(headshots, kills) {
    if (!kills) return 0;
    return Math.min(100, Math.round((headshots / kills) * 100));
}

function getBestWeapon(modWeaponStats) {
    if (!modWeaponStats) {
        return null;
    }

    let maxKills = 0;
    let bestWeapon = null;

    for (const { name, data: weaponData } of normalizeWeaponEntries(modWeaponStats)) {
        const kills = weaponData?.stats?.kills || 0;

        // Found best weapon by kills and assign data
        if (kills > maxKills) {
            maxKills = kills;
            bestWeapon = {
                ...weaponData,
                name,
            };
        }
    }

    return bestWeapon;
}

// #endregion

// #region Profile Watcher
/**
 * Builds the HTML shown inside the profile status badge for a heartbeat state
 * @param {Object} player - Player object
 * @param {Object} playerStatus - Status object returned by heartbeatMonitor.getPlayerStatus()
 * @returns {string} HTML markup
 */
function buildProfileStatusHTML(player, playerStatus) {
    if (player.banned) {
        return `<span class="last-online-time">Banned</span>`;
    }

    if (!playerStatus.isOnline) {
        const lastOnlineTime = heartbeatMonitor.getLastOnlineTime(playerStatus.lastUpdate || player.lastPlayed);
        return `<span class="last-online-time">Last seen ${lastOnlineTime}</span>`;
    }

    const isInRaid = playerStatus.status === 'in_raid' || playerStatus.status === 'in_transit';

    const indicatorHTML = isInRaid
        ? `<span class="raid-dots">
                <span class="r-dot"></span>
                <span class="r-dot"></span>
                <span class="r-dot"></span>
            </span>`
        : `<span id="blink"></span>`;

    return `<span class="player-status-lb ${playerStatus.statusClass}">
            ${playerStatus.statusText}
            ${indicatorHTML}
        </span>`;
}

/**
 * Reduces a heartbeat status to the one thing the profile reacts to
 * @param {Object} player - Player data object from leaderboardData.
 * @param {Object} playerStatus - Status object returned by heartbeatMonitor.getPlayerStatus().
 * @returns {string} State signature, "banned", "offline" or "online:in_raid"
 */
function getHeartbeatStateKey(player, playerStatus) {
    if (player.banned) return 'banned';
    if (!playerStatus.isOnline) return 'offline';

    return `online:${playerStatus.status}`;
}

/**
 * Builds the raid details section shown while the watched player is inside a raid
 * @param {Object} raidDetails - raidDetails from heartbeatMonitor.getPlayerStatus()
 * @returns {string} HTML markup for .raid-details
 */
function buildRaidDetailsHTML(raidDetails) {
    const prettyMapName = getPrettyMapName(raidDetails.map);
    const safeMapName = escapeHtml(prettyMapName);
    // Map names are used in a CSS url() and an image path, so keep only filename-safe characters
    const mapFile = String(prettyMapName || '').replace(/[^a-zA-Z0-9 _-]/g, '');

    return `
        <section class="raid-details"
                style="--map-bg: url('media/leaderboard_icons/maps/${mapFile}.png')">
            <span class="raid-map">
                Map: ${safeMapName}
            </span>
            <span class="raid-side">
                Side: ${escapeHtml(raidDetails.side ?? '')}
            </span>
            <span class="raid-time">
                Time: ${escapeHtml(raidDetails.gameTime ?? '')}
            </span>
        </section>
    `;
}

/**
 * Watches the heartbeat of the player whose profile is open + Renders animator of time and other stuff
 * @param {Object} player - Player object
 * @param {HTMLElement} container - The profile modal content element
 * @param {Object} [initialStatus=null] - Heartbeat status the profile was rendered with
 * @returns {{intervalId: number, stop: Function}} Handle used to tear the watcher down
 */
function startStatusUpdater(player, container, initialStatus = null) {
    const POLL_INTERVAL_MS = 5000;
    const RAID_TIME_MULTIPLIER = 7;
    const RAID_TIME_PATTERN = /^\d{1,2}:\d{2}:\d{2}$/;

    const badgeContainer = container.querySelector('.player-status-badge');
    const cardRight = container.querySelector('.card-right');

    let raidTimeAnimator = null;
    let raidInfoElement = container.querySelector('.raid-details');
    let raidClockMap = null; // Map the running raid clock belongs to, so a new raid restarts it
    let lastStateKey = getHeartbeatStateKey(player, initialStatus || heartbeatMonitor.getPlayerStatus(player.id));
    let isTicking = false;
    let stopped = false;

    // A profile can be reopened while another one is still up, so never leave a previous watcher polling
    if (ProfileState.statusUpdater) {
        ProfileState.statusUpdater.stop();
        ProfileState.statusUpdater = null;
    }

    /**
     * Creates the raid details section for profiles rendered while the player was not raiding
     * @param {Object} raidDetails - raidDetails from heartbeatMonitor.getPlayerStatus()
     * @returns {HTMLElement} The created section
     */
    function ensureRaidInfoElement(raidDetails) {
        const wrapper = document.createElement('div');
        wrapper.innerHTML = buildRaidDetailsHTML(raidDetails);

        raidInfoElement = wrapper.firstElementChild;
        (cardRight || container).appendChild(raidInfoElement);

        return raidInfoElement;
    }

    function stopRaidClock() {
        if (!raidTimeAnimator) return;

        raidTimeAnimator.stop();
        raidTimeAnimator = null;
    }

    /**
     * Shows the raid details section
     * @param {Object} raidDetails - raidDetails from $heartbeatMonitor.getPlayerStatus()
     */
    function updateRaidDetails(raidDetails) {
        if (!raidInfoElement || !container.contains(raidInfoElement)) {
            raidInfoElement = ensureRaidInfoElement(raidDetails);
        }

        const prettyMapName = getPrettyMapName(raidDetails.map);
        const mapSpan = raidInfoElement.querySelector('.raid-map');
        const sideSpan = raidInfoElement.querySelector('.raid-side');
        const timeSpan = raidInfoElement.querySelector('.raid-time');

        raidInfoElement.style.display = 'flex';

        const mapText = `Map: ${prettyMapName}`;
        if (mapSpan && mapSpan.textContent !== mapText) {
            mapSpan.textContent = mapText;
            raidInfoElement.style.setProperty('--map-bg', `url('media/leaderboard_icons/maps/${prettyMapName}.png')`);
        }

        const sideText = `Side: ${raidDetails.side}`;
        if (sideSpan && sideSpan.textContent !== sideText) {
            sideSpan.textContent = sideText;
        }

        if (!timeSpan) return;

        const gameTime = typeof raidDetails.gameTime === 'string' ? raidDetails.gameTime : '';

        // Anything that is not HH:MM:SS is shown as-is
        if (!RAID_TIME_PATTERN.test(gameTime)) {
            stopRaidClock();
            timeSpan.textContent = `Time: ${gameTime || 'Unknown'}`;
            return;
        }

        // A different map means a different raid
        if (raidDetails.map !== raidClockMap) {
            raidClockMap = raidDetails.map;
            stopRaidClock();
        }

        if (!raidTimeAnimator) {
            raidTimeAnimator = new RaidTimeAnimator(timeSpan, RAID_TIME_MULTIPLIER);
        }

        // Resync with the heartbeat
        raidTimeAnimator.sync(gameTime);
    }

    function hideRaidDetails() {
        stopRaidClock();
        raidClockMap = null;

        if (raidInfoElement) {
            raidInfoElement.style.display = 'none';
        }
    }

    // Reload the profile sections
    async function refreshHeartbeatDrivenSections() {
        await loadAndCropPlayerImage(player);
        if (stopped) return;
        await loadQuestData(player.completed_quests);
        if (stopped) return;
        await initLastRaids(player.id, player.permaLink);
        if (stopped) return;
        loadHideoutData(player.hideout);
    }

    const updateStatus = async () => {
        if (isTicking || stopped) return; // A previous state refresh is still running, skip this tick.
        if (document.hidden) return; // No need to poll while the tab is in the background.

        isTicking = true;

        try {
            const playerStatus = heartbeatMonitor.getPlayerStatus(player.id);
            const stateKey = getHeartbeatStateKey(player, playerStatus);
            const stateChanged = stateKey !== lastStateKey;

            if (stateChanged) {
                lastStateKey = stateKey;

                if (badgeContainer) {
                    badgeContainer.innerHTML = buildProfileStatusHTML(player, playerStatus);
                }
            }

            const raidDetails = playerStatus.isOnline ? playerStatus.raidDetails : null;

            if (raidDetails) {
                updateRaidDetails(raidDetails);
            } else {
                hideRaidDetails();
            }

            // Only an actual state change is worth re-fetching the profile data for.
            if (stateChanged) {
                await refreshHeartbeatDrivenSections();
            }
        } catch (error) {
            console.error('Error updating status:', error);
        } finally {
            isTicking = false;
        }
    };

    updateStatus();
    const intervalId = setInterval(updateStatus, POLL_INTERVAL_MS);

    return {
        intervalId: intervalId,
        stop: () => {
            stopped = true;
            clearInterval(intervalId);
            stopRaidClock();
        }
    };
}
// #endregion

// #region Utils
function resolveBreachModifier(key) {
    const meta = BREACH_MODIFIER_META[key];
    if (meta) {
        return {
            label: meta.label,
            description: meta.description || '',
            tone: meta.tone,
            iconUrl: BREACH_ICON_BASE + meta.icon,
        };
    }
    return {
        label: key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        description: '',
        tone: 'neutral',
        iconUrl: BREACH_FALLBACK_ICON,
    };
}

function getBadgeIconHtml(icon, style = '', isImage = false, size = 35) {
    if (isImage) {
        return `<img src="${escapeHtml(icon)}" width="${size}" height="${size}" alt="">`;
    }

    return `<em class="${icon}" style="${style}"></em>`;
}

function makeTieredBadge(config) {
    const value = Math.max(0, Number(config.value || 0));
    let level = 0;

    config.tiers.forEach((tier) => {
        if (value >= tier.threshold) level += 1;
    });

    const current = level > 0 ? config.tiers[level - 1] : null;
    const next = config.tiers[level] || null;
    const baseThreshold = current ? current.threshold : 0;
    const nextThreshold = next ? next.threshold : 0;
    // Progress within the current tier, not from zero (e.g. 50/100 hours is 50% of the 10-100 tier, not 50% overall)
    const progress = next && nextThreshold > baseThreshold
        ? Math.max(0, Math.min(100, Math.round(((value - baseThreshold) / (nextThreshold - baseThreshold)) * 100)))
        : 100;
    const fmt = config.formatValue || ((v) => Number(v).toLocaleString());
    const unit = config.unit ? ` ${config.unit}` : '';
    const icon = current?.icon || config.icon || 'fa-solid fa-award';
    const style = current?.style || (current?.color ? `color: ${current.color}` : 'color: #6b7280');
    const tierTitle = current?.title || 'Locked';
    const progressText = next
        ? `${fmt(value)} / ${fmt(next.threshold)}${unit}`
        : `Maxed (${fmt(value)}${unit})`;
    const tooltip = `${config.description} ${progressText}.`;

    return {
        id: config.id,
        name: tierTitle,
        description: config.description,
        tierText: tierTitle,
        kind: 'tiered',
        earned: level > 0,
        category: config.category || 'other',
        progress,
        progressText,
        tooltip,
        iconHtml: getBadgeIconHtml(icon, style),
        extraClass: '',
        sortValue: level * 100 + progress
    };
}

function makeSingleBadge(config) {
    return {
        id: config.id,
        name: config.name,
        description: config.description,
        kind: 'single',
        earned: !!config.earned,
        category: config.category || 'other',
        progress: 100,
        progressText: '',
        tooltip: config.description,
        iconHtml: getBadgeIconHtml(config.icon, config.style || '', config.isImage, config.size || 35),
        extraClass: config.extraClass || '',
        sortValue: config.earned ? 1000 : 0
    };
}

function buildPlayerBadges(player) {
    const important = [];
    const other = [];

    if (player.prestige && player.prestige > 0) {
        important.push(makeSingleBadge({
            id: 'prestige',
            name: `Prestige ${player.prestige}`,
            description: `Reached prestige level ${player.prestige}.`,
            earned: true,
            category: 'important',
            icon: `media/prestige${player.prestige}.png`,
            isImage: true,
            size: 40
        }));
    }

    if (player.isWinner) {
        important.push(makeSingleBadge({
            id: 'winner',
            name: 'Season Winner',
            description: 'Winner of the previous season.',
            earned: true,
            category: 'important',
            icon: 'fa-solid fa-trophy',
            style: 'color: rgba(252, 255, 91, 1);'
        }));
    }

    if (player.dev) {
        important.push(makeSingleBadge({
            id: 'staff',
            name: 'Staff Member',
            description: 'Part of SPTLB team.',
            earned: true,
            category: 'important',
            icon: 'fa-solid fa-user-shield promo-name',
            style: 'font-size: 18px;'
        }));
    }

    if (player.hasKappa) {
        important.push(makeSingleBadge({
            id: 'kappa',
            name: 'Kappa',
            description: 'Acquired the Kappa secure container.',
            earned: true,
            category: 'important',
            icon: '/media/kappa.png',
            isImage: true
        }));
    }

    if (player.trusted && !player.dev) {
        important.push(makeSingleBadge({
            id: 'trusted',
            name: 'Trusted',
            description: 'Profile verified by SPTLB team.',
            earned: true,
            category: 'important',
            icon: '/media/trusted.png',
            isImage: true,
            size: 30
        }));
    }

    if (player.isHardcore) {
        important.push(makeSingleBadge({
            id: 'hardcore',
            name: 'Hardcore',
            description: 'Plays in Hardcore mode.',
            earned: true,
            category: 'important',
            icon: '/media/legacy/icon_kia.png',
            isImage: true,
            size: 30
        }));
    }

    if (isPremium(player)) {
        important.push(makeSingleBadge({
            id: 'premium',
            name: 'Premium',
            description: 'Premium BattlePass subscriber.',
            earned: true,
            category: 'important',
            icon: 'fa-solid fa-bolt',
            extraClass: 'badge-premium'
        }));
    }

    const seasons = Math.max(0, Number(player.seasonsPlayed || 0));
    important.push(makeTieredBadge({
        id: 'seasons',
        name: 'Service',
        description: `${seasons} season${seasons === 1 ? '' : 's'} of service on SPT Leaderboard.`,
        value: seasons,
        tiers: [
            { threshold: 1, title: 'Newcomer', icon: 'fa-solid fa-gamepad', style: 'color: #9ca3af' },
            { threshold: 3, title: 'Regular', icon: 'fa-solid fa-medal', style: 'color: rgb(100, 149, 237)' },
            { threshold: 5, title: 'Veteran', icon: 'fa-solid fa-star', style: 'color: rgba(205, 50, 128, 1)' },
            { threshold: 7, title: 'Elite', icon: 'fa-solid fa-crown', style: 'color: #FFD700; text-shadow: 0 0 5px #FFD700, 0 0 20px #FFD700, 0 0 30px #FFD700;' },
            { threshold: 9, title: 'Legend', icon: 'fa-solid fa-eye', style: 'color: #B9F2FF; text-shadow: 0 0 5px #B9F2FF, 0 0 20px #B9F2FF, 0 0 40px #B9F2FF; animation: pulse 2s infinite;' }
        ],
        category: 'important',
        formatValue: (v) => `${v} season${Number(v) === 1 ? '' : 's'}`
    }));

    const totalSeconds = Number(player.totalAccountPlayTime ?? player.totalPlayTime ?? player.pmcPlayTime ?? player.raidTime ?? 0);
    const totalHours = Math.floor(totalSeconds / 3600);
    other.push(makeTieredBadge({
        id: 'hours',
        name: 'Playtime',
        description: 'Total hours spent on Leaderboard.',
        value: totalHours,
        unit: 'h',
        icon: 'fa-solid fa-clock',
        tiers: [
            { threshold: 10, title: 'Getting Started', color: '#9ca3af' },
            { threshold: 50, title: 'Regular', color: '#60a5fa' },
            { threshold: 100, title: 'Dedicated', color: '#a78bfa' },
            { threshold: 250, title: 'Veteran', color: '#f472b6' },
            { threshold: 500, title: 'Grinder', color: '#fb923c' },
            { threshold: 1000, title: 'Obsessed', color: '#facc15' },
            { threshold: 2000, title: 'Is it- time to stop yet?', color: '#f43f5e' }
        ]
    }));

    const totalRaids = Math.max(0, Number(player.networkRaids ?? player.totalRaids ?? ((player.pmcRaids || 0) + (player.scavRaids || 0))));
    other.push(makeTieredBadge({
        id: 'raids',
        name: 'Raid Veteran',
        description: 'Total raids completed.',
        value: totalRaids,
        icon: 'fa-solid fa-crosshairs',
        tiers: [
            { threshold: 25, title: 'Scav', color: '#9ca3af' },
            { threshold: 100, title: 'Timmy', color: '#60a5fa' },
            { threshold: 250, title: 'Operator', color: '#a78bfa' },
            { threshold: 500, title: 'Certified PMC', color: '#f472b6' },
            { threshold: 1000, title: 'Veteran', color: '#fb923c' },
            { threshold: 2500, title: 'Legend', color: '#facc15' },
            { threshold: 5000, title: 'Mythic', color: '#f43f5e' }
        ]
    }));

    if (player.wasBannedBefore) {
        other.push(makeSingleBadge({
            id: 'banned-before',
            name: 'Mark of the Dead',
            description: 'This player was previously banned.',
            earned: true,
            icon: 'fa-solid fa-bullseye',
            style: 'color: rgb(255, 100, 100);'
        }));
    }

    if (player.suspicious === true && !player.isCasual) {
        other.push(makeSingleBadge({
            id: 'suspicious',
            name: 'Under Review',
            description: 'Marked as suspicious by SkillIssueDetector™.',
            earned: true,
            icon: 'fa-solid fa-triangle-exclamation',
            style: 'color: rgb(255, 214, 100);'
        }));
    } else {
        other.push(makeSingleBadge({
            id: 'standing',
            name: 'Good Standing',
            description: 'Profile in good standing.',
            earned: true,
            icon: 'fa-solid fa-shield',
            style: 'color: rgb(100, 255, 165);'
        }));
    }

    other.sort((a, b) => {
        if (a.earned !== b.earned) return a.earned ? -1 : 1;
        return b.sortValue - a.sortValue;
    });

    return { important, other };
}

function renderCompactBadge(badge) {
    const classes = ['badge', 'tooltip'];
    if (badge.extraClass) classes.push(badge.extraClass);
    if (!badge.earned) classes.push('badge-locked');
    return `<div class="${classes.join(' ')}">
        ${badge.iconHtml}
        <span class="tooltiptext"><strong>${escapeHtml(badge.name)}</strong><br>${escapeHtml(badge.tooltip)}</span>
    </div>`;
}

function renderBadgeModalCard(badge) {
    const iconClass = badge.extraClass ? ` ${badge.extraClass}` : '';
    return `<div class="all-badges-card ${badge.earned ? 'is-earned' : 'is-locked'}">
        <div class="all-badges-icon${iconClass}">${badge.iconHtml}</div>
        <div class="all-badges-info">
            <div class="all-badges-name">${escapeHtml(badge.name)}</div>
            <div class="all-badges-desc">${escapeHtml(badge.description)}</div>
            ${badge.kind === 'tiered' ? `
                <div class="all-badges-progress">
                    <div class="all-badges-bar"><span style="width: ${badge.progress}%"></span></div>
                    <small>${escapeHtml(badge.progressText)}</small>
                </div>` : ''}
        </div>
    </div>`;
}

function generateBadgesHTML(player) {
    const groups = buildPlayerBadges(player);
    currentProfileBadgeState = { player, groups };

    const allBadges = [...groups.important, ...groups.other];
    const earnedCount = allBadges.filter((badge) => badge.earned).length;
    const compactBadges = allBadges.filter((badge) => badge.earned).slice(0, 9);

    let html = compactBadges.map(renderCompactBadge).join('');
    html += `<button type="button" class="badges-view-all" onclick="openAllBadgesModal()">
        <i class="fa-solid fa-award"></i>
        <span>All badges</span>
        <small>${earnedCount}/${allBadges.length}</small>
    </button>`;
    return html;
}

function closeAllBadgesModal() {
    const modal = document.getElementById('allBadgesModal');
    if (modal) modal.remove();
    if (allBadgesEscHandler) {
        document.removeEventListener('keydown', allBadgesEscHandler);
        allBadgesEscHandler = null;
    }
}

function openAllBadgesModal() {
    if (!currentProfileBadgeState) return;

    closeAllBadgesModal();

    const { player, groups } = currentProfileBadgeState;
    const allBadges = [...groups.important, ...groups.other];
    const earnedCount = allBadges.filter((badge) => badge.earned).length;

    const modal = document.createElement('div');
    modal.id = 'allBadgesModal';
    modal.className = 'all-badges-modal profile-section';
    modal.innerHTML = `
        <div class="all-badges-overlay" data-close-all-badges></div>
        <div class="all-badges-content" role="dialog" aria-modal="true" aria-label="All badges">
            <div class="all-badges-header">
                <div>
                    <h2>${escapeHtml(player.name || 'Player')}</h2>
                    <p>${earnedCount} of ${allBadges.length} badges earned</p>
                </div>
                <button type="button" class="all-badges-close" data-close-all-badges aria-label="Close badges">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
            <div class="all-badges-body">
                <section class="all-badges-section">
                    <div class="all-badges-section-head">
                        <h3>Important</h3>
                        <span>Rare and account badges</span>
                    </div>
                    <div class="all-badges-grid">
                        ${groups.important.length
            ? groups.important.map(renderBadgeModalCard).join('')
            : '<div class="all-badges-empty">No important badges yet.</div>'}
                    </div>
                </section>
                <section class="all-badges-section">
                    <div class="all-badges-section-head">
                        <h3>Other Badges</h3>
                        <span>Most achieved first. Upgradeable badges show progress.</span>
                    </div>
                    <div class="all-badges-grid">
                        ${groups.other.map(renderBadgeModalCard).join('')}
                    </div>
                </section>
            </div>
        </div>`;

    document.body.appendChild(modal);
    requestAnimationFrame(() => modal.classList.add('active'));

    modal.querySelectorAll('[data-close-all-badges]').forEach((el) => {
        el.addEventListener('click', closeAllBadgesModal);
    });

    allBadgesEscHandler = (event) => {
        if (event.key === 'Escape') {

            // Don't let the profile modal's Escape handler close the profile behind the badges modal
            event.stopPropagation();
            document.removeEventListener('keydown', allBadgesEscHandler);
            allBadgesEscHandler = null;
            closeAllBadgesModal();
        }
    };
    document.addEventListener('keydown', allBadgesEscHandler);
}

function getPlayerSideImageHTML(player) {
    // Add faction badge
    if (player.pmcSide === "Bear") {
        return `<img src="/media/Bear.png" width="70" height="70" alt="BEAR">`;
    } else if (player.pmcSide === "Usec") {
        return `<img src="/media/Usec.png" width="70" height="70" alt="USEC">`;
    }
    return '';
}

function getStatusClass(player) {
    if (player.banned) return 'status-banned';
    if (player.suspicious && !player.isCasual) return 'status-suspicious';
    return 'status-active';
}

function getStatusIcon(player) {
    if (player.banned) {
        return '<i class="fa-solid fa-ban"></i>';
    }
    if (player.suspicious && !player.isCasual) {
        return '<i class="fa-solid fa-triangle-exclamation"></i>';
    }
    return '<i class="fa-regular fa-circle-check"></i>';
}

function getStatusText(player) {
    if (player.banned) {
        return 'Banned';
    }
    if (player.suspicious && !player.isCasual) {
        return 'Suspicious';
    }

    return 'Active';
}

function renderDetailedStatus(player) {
    if (player.banned && player.banReason) {
        const nowSeconds = Date.now() / 1000;
        const banExpires = Number(player.banExpires) || 0;
        const hasExpiryDetails = banExpires !== 0;
        const isTemporary = banExpires > nowSeconds;

        return `
            <div class="status-details banned-details">
                <div class="status-detail-item">
                    <i class="fa-solid fa-bullhorn"></i>
                    <span class="detail-label">Ban Reason:</span>
                    <span class="detail-value">${escapeHtml(player.banReason)}</span>
                </div>
                ${player.tookAction ? `
                <div class="status-detail-item">
                    <i class="fa-solid fa-gavel"></i>
                    <span class="detail-label">Banned By:</span>
                    <span class="detail-value">${escapeHtml(player.tookAction)}</span>
                </div>
                ` : ''}
                ${player.banTime ? `
                <div class="status-detail-item">
                    <i class="fa-regular fa-calendar-xmark"></i>
                    <span class="detail-label">Ban Date:</span>
                    <span class="detail-value">${new Date(player.banTime * 1000).toLocaleDateString()}</span>
                </div>
                ` : ''}
                ${hasExpiryDetails ? `
                <div class="status-detail-item">
                    <i class="fa-regular fa-clock"></i>
                    <span class="detail-label">Expires:</span>
                    <span class="detail-value ${isTemporary ? 'text-warning' : 'text-success'}">
                        ${isTemporary ? `Temporary (in ${howMuchUntilFutureDateWeHaveLeft(player.banExpires)})` : 'Expired'}
                    </span>
                </div>
                ` : ''}
            </div>
        `;
    }

    const suspiciousReason = Array.isArray(player.suspicious_reasons) && player.suspicious_reasons.length > 0
        ? player.suspicious_reasons[0]
        : player.suspicious_reason;

    if (player.suspicious && suspiciousReason && !player.isCasual) {
        return `
            <div class="status-details suspicious-details">
                <div class="status-detail-item">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <span class="detail-label">Reason:</span>
                    <span class="detail-value">${escapeHtml(suspiciousReason)}</span>
                </div>
            </div>
        `;
    }

    return ``;
}

const AVERAGE_TOLERANCE_PERCENT = 15;
const MAX_COMPARISON_PERCENT = 500;

function formatComparisonPercent(value) {
    return Math.min(Math.round(value), MAX_COMPARISON_PERCENT).toString();
}

function updateSummaryTrends(comparisons) {
    const statMappings = {
        winstreak: { value: comparisons.winstreak, element: 'trend-winstreak', compare: 'compare-winstreak' },
        longestShot: { value: comparisons.longestShot, element: 'trend-longestShot', compare: 'compare-longestShot' },
        pmcKills: { value: comparisons.pmcKills, element: 'trend-pmcKills', compare: 'compare-pmcKills' },
        scavsKilled: { value: comparisons.scavsKilled, element: 'trend-scavsKilled', compare: 'compare-scavsKilled' },
        bossesKilled: { value: comparisons.bossesKilled, element: 'trend-bossesKilled', compare: 'compare-bossesKilled' },
        damage: { value: comparisons.damage, element: 'trend-damage', compare: 'compare-damage' }
    };

    for (const [key, mapping] of Object.entries(statMappings)) {
        const comparison = mapping.value;
        const trendElement = document.getElementById(mapping.element);
        const compareElement = document.getElementById(mapping.compare);

        if (!trendElement || !comparison) continue;

        // Update trend icon and color
        if (comparison.isHigher) {
            trendElement.innerHTML = '<i class="fa-solid fa-play fa-rotate-270"></i>';
            trendElement.className = 'stat-trend trend-up';
            if (compareElement) {
                compareElement.innerHTML = `<span class="comparison-text positive">+${formatComparisonPercent(comparison.percentage)}% above average</span>`;
                compareElement.style.display = 'block';
            }
        } else if (comparison.isLower) {
            trendElement.innerHTML = '<i class="fa-solid fa-play fa-rotate-90"></i>';
            trendElement.className = 'stat-trend trend-down';
            if (compareElement) {
                compareElement.innerHTML = `<span class="comparison-text negative">${formatComparisonPercent(comparison.percentage)}% below average</span>`;
                compareElement.style.display = 'block';
            }
        } else {
            trendElement.innerHTML = '<i class="fas fa-minus trend-equal"></i>';
            trendElement.className = 'stat-trend trend-neutral';
            if (compareElement) {
                compareElement.innerHTML = '';
                compareElement.style.display = 'none';
            }
        }

        if (compareElement) {
            compareElement.title = `Global average: ${comparison.globalAverage.toLocaleString()}`;
        }
    }
}

window.addEventListener('globalAveragesReady', (event) => {
    const { averages, player } = event.detail;

    if (!averages || !player) return;
    // Ignore stale events from a previously opened profile
    if (ProfileState.currentPlayer && player.id !== ProfileState.currentPlayer.id) return;

    // Calculate comparisons for summary stats
    const comparisons = {
        winstreak: calculateComparison(averages.currentWinstreak?.average || 0, player.currentWinstreak || 0),
        longestShot: calculateComparison(averages.longestShot?.average || 0, player.longestShot || 0),
        pmcKills: calculateComparison(averages.pmcKills?.average || 0, player.pmcKills || 0),
        scavsKilled: calculateComparison(averages.scavsKilled?.average || 0, player.scavsKilled || 0),
        bossesKilled: calculateComparison(averages.bossesKilled?.average || 0, player.bossesKilled || 0),
        damage: calculateComparison(averages.damage?.average || 0, player.damage || 0)
    };

    updateSummaryTrends(comparisons);
});

function calculateComparison(globalAverage, playerValue) {
    const difference = playerValue - globalAverage;
    const percentage = globalAverage > 0 ? (difference / globalAverage) * 100 : 0;
    const absPercentage = Math.abs(percentage);
    const withinTolerance = absPercentage <= AVERAGE_TOLERANCE_PERCENT;

    return {
        difference: difference,
        percentage: absPercentage,
        isHigher: !withinTolerance && difference > 0,
        isLower: !withinTolerance && difference < 0,
        isEqual: withinTolerance,
        globalAverage: globalAverage
    };
}

// #endregion

// #region Modal Close & Scroll
let _modalCloseAbortController = null;

/**
 * Registers close handlers for the profile modal. Binds the close button click
 * and the Escape key to trigger the inner closeProfile routine. Removes any
 * previously registered handlers to prevent duplicates.
 * @returns {void}
 */
function setupModalCloseHandlers() {
    const closeBtn = document.getElementById("closeButton");
    const modal = document.getElementById("playerProfileModal");

    if (!modal) return;

    if (_modalCloseAbortController) {
        _modalCloseAbortController.abort();
    }
    const controller = new AbortController();
    _modalCloseAbortController = controller;
    const { signal } = controller;

    if (closeBtn) {
        closeBtn.addEventListener("click", () => closeProfile(), { signal });
    }

    window.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        // Let the badges modal handle its own Escape key
        if (document.getElementById('allBadgesModal')) return;
        closeProfile();
    }, { signal });

    /**
     * Closes the profile modal with an animation, cleans up active intervals
     * and managers (status updater, comments, friends), re-enables the
     * leaderboard auto-updater, and restores the scroll position.
     * @returns {void}
     */
    function closeProfile() {
        if (modal.classList.contains('closing') || !ProfileState.isProfileOpened) return;

        modal.classList.remove('active');
        modal.classList.add('closing');

        // Enable rendering of the leaderboard when profile is closed
        const leaderboardTable = document.getElementById('leaderboardTable');
        leaderboardTable?.classList.remove('hidden');

        cleanupProfileManagers();

        if (_modalCloseAbortController) {
            _modalCloseAbortController.abort();
            _modalCloseAbortController = null;
        }

        if (ProfileState.closeTimeoutId) {
            clearTimeout(ProfileState.closeTimeoutId);
        }

        ProfileState.closeTimeoutId = setTimeout(() => {
            ProfileState.closeTimeoutId = null;

            AutoUpdater.setAutoUpdateEnabled(true);
            modal.classList.remove('closing');
            modal.classList.add('hidden');
            modal.style.display = 'none';

            ProfileState.isProfileOpened = false;

            history.replaceState(null, null, ' ');
            window.keepAliveService?.sendNow?.();
            document.body.style.overflow = 'auto';

            restoreScrollPosition();

            // Clear the leaderboard highlight after scrolling back to the player
            ProfileState.targetPlayerElement?.classList.remove('highlight-player');
            ProfileState.targetPlayerElement = null;
            ProfileState.currentHighlightedPlayerId = null;
        }, 10);
    }

    // Expose close function globally so hash/back navigation (user-share.js) can close it
    window.closeProfile = closeProfile;
}

function restoreScrollPosition() {
    if (ProfileState.targetPlayerElement && document.contains(ProfileState.targetPlayerElement)) {
        ProfileState.targetPlayerElement.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'nearest'
        });
    }
    else if (ProfileState.savedScrollPosition) {
        window.scrollTo({
            top: ProfileState.savedScrollPosition,
            behavior: 'smooth'
        });
    }

    ProfileState.savedScrollPosition = 0;
}

function setupRegistrationDropdown() {
    const trigger = document.getElementById('registrationTrigger');
    const dropdown = document.getElementById('registrationDropdown');
    const chevron = document.getElementById('chevronIcon');

    if (!trigger || !dropdown) return;

    if (ProfileState.dropdownAbortController) {
        ProfileState.dropdownAbortController.abort();
    }
    const controller = new AbortController();
    ProfileState.dropdownAbortController = controller;
    const { signal } = controller;

    function openDropdown() {
        dropdown.classList.add('show');
        trigger.classList.add('active');
        trigger.setAttribute('aria-expanded', 'true');
        if (chevron) chevron.style.transform = 'rotate(180deg)';
    }

    function closeDropdown() {
        dropdown.classList.remove('show');
        trigger.classList.remove('active');
        trigger.setAttribute('aria-expanded', 'false');
        if (chevron) chevron.style.transform = 'rotate(0deg)';
    }

    function toggleDropdown() {
        if (dropdown.classList.contains('show')) {
            closeDropdown();
        } else {
            openDropdown();
        }
    }

    trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleDropdown();
    }, { signal });

    trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            toggleDropdown();
        }
    }, { signal });

    document.addEventListener('click', (e) => {
        if (!trigger.contains(e.target) && !dropdown.contains(e.target)) {
            closeDropdown();
        }
    }, { signal });

    dropdown.addEventListener('click', (e) => {
        e.stopPropagation();
    }, { signal });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && dropdown.classList.contains('show')) {
            // Close only the dropdown, not the whole profile modal
            e.stopPropagation();
            closeDropdown();
            trigger.focus();
        }
    }, { signal });

    return { openDropdown, closeDropdown };
}
// #endregion