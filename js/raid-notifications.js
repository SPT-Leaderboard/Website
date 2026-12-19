//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____ 
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /  
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ / 
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/  

const playerNotificationData = new Map();
const processedNewPlayers = new Set();
const notificationStack = [];
const notificationQueue = [];
const lastKnownPlayerState = new Map();
const NOTIFICATION_DELAY = 1600;
const MAX_NOTIFICATIONS = 5;
const BAN_NOTIFY_WINDOW_SECONDS = 2 * 60 * 60;
let hasLeaderboardSnapshot = false;
let isQueueRunning = false;
let lastNotificationTime = 0;
let isBanSoundPlaying = false;

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function enqueueRaidNotification(player) {
    if (!player) return;

    const alreadyQueued = notificationQueue.some(queued =>
        queued.id === player.id &&
        queued.absoluteLastTime === player.absoluteLastTime &&
        queued.banTime === player.banTime
    );
    if (alreadyQueued) return;

    notificationQueue.push(player);
    processNotificationQueue();
}

async function processNotificationQueue() {
    if (isQueueRunning) return;
    isQueueRunning = true;

    try {
        while (notificationQueue.length > 0) {
            const player = notificationQueue.shift();
            const elapsed = Date.now() - lastNotificationTime;

            if (elapsed < NOTIFICATION_DELAY) {
                await wait(NOTIFICATION_DELAY - elapsed);
            }

            lastNotificationTime = Date.now();

            try {
                await showPlayerNotification(player);
            } catch (error) {
                console.error(`[NOTIFY] Failed to show notification for ${player?.name}:`, error);
            }
        }
    } finally {
        isQueueRunning = false;
        if (notificationQueue.length > 0) {
            processNotificationQueue();
        }
    }
}

function appendNotification(notification) {
    const container = document.getElementById('notifications-container-r') || createNotificationsContainer();

    while (notificationStack.length >= MAX_NOTIFICATIONS) {
        const oldestNotification = notificationStack.shift();
        if (oldestNotification) oldestNotification.remove();
    }

    container.appendChild(notification);
    notificationStack.push(notification);
    updateNotificationPositions();
}

async function showPlayerNotification(player) {
    if (!player || !player.id) return;

    const lastRaidTime = Number(player.absoluteLastTime) || 0;
    const banTime = Number(player.banTime) || 0;
    if (!lastRaidTime && !(player.banned && banTime)) {
        console.debug(`[NOTIFY] Skipping player ${player.name} - no raid or ban time.`);
        return;
    }

    // Player was banned and already shown to user
    if (player.banned && wasBanRecentlyShown(player.id)) {
        console.debug(`[NOTIFY] Skipping banned player ${player.name}, recently shown.`);
        return;
    }

    const newPlayerShown = player.isNew && (wasNewPlayerRecentlyShown(player.id) || processedNewPlayers.has(player.id));
    const currentData = playerNotificationData.get(player.id);

    if (currentData &&
        currentData.lastRaidTime === lastRaidTime &&
        (!player.isNew || currentData.isNewShown || newPlayerShown)) {
        console.debug(`[NOTIFY] Player ${player.name} already shown for this raid at ${lastRaidTime}.`);
        return;
    }

    // New player
    if (player.isNew && !player.banned && !newPlayerShown) {
        console.debug(`[NOTIFY] Showing new player ${player.name}.`);
        await showNewPlayerWelcome(player);
        return;
    }

    // Ban notification
    if (player.banned) {
        console.debug(`[NOTIFY] Showing banned player ${player.name}.`);
        await showBanNotification(player);
        return;
    }

    // Regular raid notification
    const name = renderUsernameHTML(player, true);
    const streakContent = generateKillstreakContent({
        player,
        kills: player.lastRaidKills,
        plRank: getRank(player.networkRaids, 2000, 32),
        isOnRaidStreak: false,
        shouldShowProfit: false,
        useUpgraded: player?.special_props?.includes("sptlb_killstreak_upgrade")
    });

    // Handle raid streak
    let raidStreakContent = null;
    if (player.currentWinstreak > 5 && !player.banned) {
        playSound('media/sounds/raidstreak/5raidstreak.wav', 0.05);
        raidStreakContent = {
            type: 'raid-streak',
            text: `ON A ${Number(player.currentWinstreak) || 0} RAID WIN STREAK!`
        };
    }

    // Handle profit
    const safeName = escapeHtml(String(player.name || 'Unknown'));
    let profitContent = null;
    if (player?.lastProfitGain && !player.isCasual) {
        const profit = Number(player.lastProfitGain);
        if (profit >= 2500000) {
            playSound('media/sounds/earnings/profit.mp3', 0.2);
            profitContent = {
                type: 'profit',
                text: `${safeName} just got out with ${profit.toLocaleString()} ₽!`
            };
        } else if (!player.lastRaidSurvived && profit <= -1500000) {
            playSound('media/sounds/earnings/profit_lost.mp3', 0.05);
            profitContent = {
                type: 'loss',
                text: `${safeName} just lost ${Math.abs(profit).toLocaleString()} ₽!`
            };
        }
    }

    // Play raid sounds
    playRaidSound(player);

    // Create notification
    const notification = createNotificationElement(player, name, {
        streakContent,
        raidStreakContent,
        profitContent
    });

    appendNotification(notification);
    playerNotificationData.set(player.id, {
        lastRaidTime: lastRaidTime,
        isNewShown: currentData?.isNewShown || false
    });

    scheduleNotificationRemoval(notification, player.name);
}

function createNotificationElement(player, name, contents) {
    const raidStatus = getRaidStatusNotify(player);
    const notification = document.createElement('div');
    const safeMapName = escapeHtml(String(player.lastRaidMap || 'Unknown'));
    const mapFile = String(player.lastRaidMap || '').replace(/[^a-zA-Z0-9 _-]/g, '');
    const safeRaidAs = escapeHtml(String(player.lastRaidAs || 'N/A'));
    const expValue = Number(player.lastRaidEXP);
    const safeExp = Number.isFinite(expValue) ? expValue.toLocaleString() : '0';
    const lcValue = Number(player.lcPointsEarned);
    const safeLc = Number.isFinite(lcValue) ? lcValue : 0;
    const lcText = `${safeLc >= 0 ? '+' : ''}${safeLc.toLocaleString()} LC`;
    const safeProfilePicture = escapeHtml(String(player.profilePicture || 'media/default_avatar.png'));
    const safePlayerId = escapeHtml(String(player.id ?? ''));
    const safeRank = player.isCasual ? 'Casual Mode' : `Rank #${escapeHtml(String(player.rank ?? '?'))}`;
    const safeTransitionTo = escapeHtml(String(player.lastRaidTransitionTo || 'Unknown'));

    notification.className = `notification-r notification--${raidStatus.type}`;

    const killedBy = !player.lastRaidSurvived && !player.discFromRaid && !player.isTransition && !player.lastRaidRanThrough && player.agressorName
        ? `
        <span class="notification__dot">•</span>
        <span class="notification__killed-by">Killed by ${escapeHtml(String(player.agressorName))}</span>`
        : '';

    if (mapFile) {
        notification.style.setProperty(
            '--map-bg',
            `url('media/leaderboard_icons/maps/${mapFile}.png')`
        );
    }

    const highlights = [contents.streakContent, contents.raidStreakContent, contents.profitContent]
        .filter(Boolean)
        .map(content => `
            <div class="notification__highlight notification__highlight--${content.type}">
                ${content.text}
            </div>
        `).join('');

    notification.innerHTML = `
        <div class="notification__content">
            <div class="notification__header">
                <div class="notification__avatar-wrapper">
                    <img src="${safeProfilePicture}"
                         alt="${escapeHtml(String(player.name || 'Unknown'))}"
                         class="notification__avatar"
                         data-player-id="${safePlayerId}"
                         onerror="this.src='media/default_avatar.png';">
                </div>
                <div class="notification__info">
                    <div class="notification__name">${name}</div>
                    <div class="notification__meta">
                        ${safeRank}
                        <span class="notification__dot">•</span>
                        ${formatLastPlayedRaid(player.absoluteLastTime)}
                    </div>
                </div>
            </div>

            <div class="notification__raid-info">
                <div class="notification__status notification__status--${raidStatus.type}">
                    ${createIcon(raidStatus.icon, raidStatus.isSpin)}
                    <span>${raidStatus.text}</span>
                    ${raidStatus.type === 'transit' ? `
                        <span class="notification__transit-details">
                            (${safeMapName} <i class="fa-solid fa-arrow-right-from-bracket"></i> ${safeTransitionTo})
                        </span>
                    ` : ''}
                </div>

                <div class="notification__details">
                    <span class="notification__map">${safeMapName}</span>
                    <span class="notification__dot">•</span>
                    <span>${safeRaidAs}</span>
                    ${killedBy}
                    <span class="notification__dot">•</span>
                    <span class="notification__exp">${safeExp} EXP</span>
                    <span class="notification__dot">•</span>
                    <span class="notification__lc">${lcText}</span>
                </div>

                ${highlights}
            </div>
        </div>
    `;

    const avatar = notification.querySelector('.notification__avatar[data-player-id]');
    if (avatar && avatar.dataset.playerId) {
        avatar.addEventListener('click', () => openProfile(avatar.dataset.playerId));
    }

    return notification;
}

function playBanSound() {
    const reset = () => {
        isBanSoundPlaying = false;
    };

    (async () => {
        try {
            const introMusic = new Audio('media/sounds/ban/ban_reveal.mp3');
            introMusic.volume = 0.10;
            await introMusic.play();

            await new Promise((resolve) => {
                const timer = setTimeout(resolve, 8000);
                introMusic.addEventListener('ended', () => {
                    clearTimeout(timer);
                    resolve();
                }, { once: true });
            });

            const mainBanSound = new Audio('media/sounds/ban/ban.mp3');
            mainBanSound.volume = 0.15;
            let fallback = null;
            const finish = () => {
                if (fallback) clearTimeout(fallback);
                reset();
            };
            fallback = setTimeout(finish, 12000);
            mainBanSound.addEventListener('ended', finish, { once: true });
            await mainBanSound.play();
        } catch (error) {
            console.log('Ban sound play failed:', error);
            reset();
        }
    })();
}

async function showBanNotification(player) {
    if (!isBanSoundPlaying) {
        isBanSoundPlaying = true;
        playBanSound();
    }

    setBanNotificationCookie(player.id);

    const notification = document.createElement('div');
    notification.className = 'notification-r notification--banned';

    const formattedBanDate = player.banTime
        ? formatDate(new Date(player.banTime * 1000))
        : 'Unknown';
    const formattedBanExpires = player.permBanned
        ? 'Permanent'
        : (player.banExpires ? formatDate(new Date(player.banExpires * 1000)) : 'Unknown');

    notification.innerHTML = `
        <div class="notification__content">
            <div class="notification__header">
                <div class="notification__avatar-wrapper">
                    <img src="media/default_avatar.png"
                         alt="${escapeHtml(String(player.name || 'Unknown'))}"
                         class="notification__avatar notification__avatar--banned">
                </div>
                <div class="notification__info">
                    <div class="notification__name notification__name--banned">
                        ${player.teamTag ? `[${escapeHtml(String(player.teamTag))}] ` : ''}${escapeHtml(String(player.name || 'Unknown'))}
                    </div>
                    <div class="notification__meta notification__meta--banned">
                        Banned from Leaderboard
                    </div>
                </div>
            </div>

            <div class="notification__raid-info">
                <div class="notification__status notification__status--banned">
                    ${createIcon('fa-gavel')}
                    <span>${player.permBanned ? 'PERMANENTLY BANNED' : 'BANNED'}</span>
                </div>

                <div class="notification__ban-details">
                    <div class="notification__ban-reason">
                        <span class="notification__ban-label">Reason:</span>
                        ${escapeHtml(String(player.banReason || 'Unknown'))}
                    </div>
                    <div class="notification__ban-meta">
                        <div>
                            <span class="notification__ban-label">Banned at:</span>
                            ${formattedBanDate}
                        </div>
                        <div>
                            <span class="notification__ban-label">Until:</span>
                            ${formattedBanExpires}
                        </div>
                        <div>
                            <span class="notification__ban-label">By:</span>
                            ${escapeHtml(String(player.tookAction || 'Unknown'))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    appendNotification(notification);
    playerNotificationData.set(player.id, {
        lastRaidTime: Number(player.absoluteLastTime) || 0,
        isNewShown: false
    });

    setTimeout(() => {
        notification.classList.add('notification--removing');
    }, 27000);

    setTimeout(() => {
        notification.remove();
        const index = notificationStack.indexOf(notification);
        if (index > -1) notificationStack.splice(index, 1);
        updateNotificationPositions();
    }, 27300);
}

async function showNewPlayerWelcome(player) {
    if (processedNewPlayers.has(player.id)) {
        console.debug(`[NOTIFY] New player ${player.name} already processed in this session`);
        return;
    }

    playSound('media/sounds/killstreak/firstblood.wav', 0.08);

    const raidsCount = Number(player.networkRaids) || 0;
    const raidsRecordText = raidsCount < 2
        ? 'First raid recorded'
        : `${raidsCount}${getOrdinalSuffix(raidsCount)} raid on record`;
    const safeProfilePicture = escapeHtml(String(player.profilePicture || 'media/default_avatar.png'));
    const safeName = escapeHtml(String(player.name || 'Unknown'));

    const notification = document.createElement('div');
    notification.className = 'notification-r notification--new-player';

    notification.innerHTML = `
        <div class="notification__content">
            <div class="notification__header">
                <div class="notification__avatar-wrapper">
                    <img src="${safeProfilePicture}"
                         alt="${safeName}"
                         class="notification__avatar notification__avatar--new"
                         onerror="this.src='media/default_avatar.png';">
                    <div class="notification__new-badge">NEW</div>
                </div>
                <div class="notification__info">
                    <div class="notification__name notification__name--new">
                        Welcome to SPT Leaderboard!
                    </div>
                    <div class="notification__meta notification__meta--new">
                        ${safeName} just joined SPTLB
                    </div>
                </div>
            </div>

            <div class="notification__raid-info">
                <div class="notification__new-stats">
                    <div class="notification__new-stat">
                        ${createIcon('fa-arrow-trend-up')}
                        <span>Joined at <strong>Rank #${escapeHtml(String(player.rank ?? '?'))}</strong></span>
                    </div>
                    <div class="notification__new-stat">
                        ${createIcon('fa-clock')}
                        <span>${raidsRecordText}</span>
                    </div>
                </div>
            </div>
        </div>
    `;

    appendNotification(notification);
    processedNewPlayers.add(player.id);
    setNewPlayerCookie(player.id);
    playerNotificationData.set(player.id, {
        lastRaidTime: Number(player.absoluteLastTime) || 0,
        isNewShown: true
    });

    setTimeout(() => {
        notification.classList.add('notification--removing');
    }, 27000);

    setTimeout(() => {
        notification.remove();
        const index = notificationStack.indexOf(notification);
        if (index > -1) notificationStack.splice(index, 1);
        updateNotificationPositions();
    }, 27300);
}

function getOrdinalSuffix(value) {
    const num = Math.abs(Number(value));
    if (!Number.isFinite(num)) return '';

    const mod100 = num % 100;
    if (mod100 >= 11 && mod100 <= 13) return 'th';

    switch (num % 10) {
        case 1: return 'st';
        case 2: return 'nd';
        case 3: return 'rd';
        default: return 'th';
    }
}

function scheduleNotificationRemoval(notification, playerName) {
    setTimeout(() => {
        notification.classList.add('notification--removing');
        console.debug(`[NOTIFY] Notification fade started for ${playerName}`);
    }, 12000);

    setTimeout(() => {
        notification.remove();
        const index = notificationStack.indexOf(notification);
        if (index > -1) notificationStack.splice(index, 1);
        updateNotificationPositions();
        console.debug(`[NOTIFY] Notification removed for ${playerName}`);
    }, 12300);
}

function updateNotificationPositions() {
    const gap = 12;
    let topOffset = 0;

    notificationStack.forEach((notif, index) => {
        notif.style.top = `${topOffset}px`;
        notif.style.right = '0';
        notif.style.zIndex = 1000 - index;
        topOffset += notif.offsetHeight + gap;
    });
}

function createNotificationsContainer() {
    const container = document.createElement('div');
    container.id = 'notifications-container-r';
    document.body.appendChild(container);
    console.debug(`[NOTIFY] Notification container created.`);
    return container;
}

function checkRecentPlayers(leaderboardData) {
    if (!Array.isArray(leaderboardData)) return;

    const currentTime = Math.floor(Date.now() / 1000);
    const tenMinutesAgo = currentTime - 600;
    const twoHoursAgo = currentTime - BAN_NOTIFY_WINDOW_SECONDS;
    const initialLoad = !hasLeaderboardSnapshot;
    const candidates = [];

    for (const player of leaderboardData) {
        if (!player || !player.id) continue;

        const raidTime = Number(player.absoluteLastTime) || 0;
        const banTime = Number(player.banTime) || 0;
        const previous = lastKnownPlayerState.get(player.id);

        lastKnownPlayerState.set(player.id, {
            absoluteLastTime: raidTime,
            banTime: banTime,
            banned: !!player.banned
        });

        if (initialLoad) {
            if ((raidTime > tenMinutesAgo) ||
                (player.banned && banTime > twoHoursAgo)) {
                candidates.push({
                    player,
                    time: Math.max(raidTime, player.banned ? banTime : 0)
                });
            }
            continue;
        }

        const raidChanged = raidTime > tenMinutesAgo && (!previous || raidTime > previous.absoluteLastTime);
        const banChanged = !!player.banned && banTime > twoHoursAgo &&
            (!previous || !previous.banned || banTime > previous.banTime);

        if (raidChanged || banChanged) {
            candidates.push({
                player,
                time: Math.max(raidTime, banChanged ? banTime : 0)
            });
        }
    }

    hasLeaderboardSnapshot = true;
    candidates.sort((a, b) => b.time - a.time);

    const toNotify = initialLoad ? candidates.slice(0, 3) : candidates;
    for (const { player } of toNotify) {
        enqueueRaidNotification(player);
    }
}

function setBanNotificationCookie(playerId) {
    const now = new Date();
    now.setTime(now.getTime() + (BAN_NOTIFY_WINDOW_SECONDS * 1000));
    document.cookie = `banNotify_${playerId}=1; expires=${now.toUTCString()}; path=/; SameSite=Lax; ${location.protocol === 'https:' ? 'Secure;' : ''}`;
}

function wasNewPlayerRecentlyShown(playerId) {
    const cookies = document.cookie.split(';').map(cookie => cookie.trim());
    const cookieValue = cookies.find(row => row.startsWith(`newPlayer_${playerId}=`));
    return !!cookieValue;
}

function wasBanRecentlyShown(playerId) {
    const cookies = document.cookie.split(';').map(cookie => cookie.trim());
    const cookieValue = cookies.find(row => row.startsWith(`banNotify_${playerId}=`));
    return !!cookieValue;
}

function setNewPlayerCookie(playerId) {
    const now = new Date();
    now.setTime(now.getTime() + (24 * 60 * 60 * 1000));
    document.cookie = `newPlayer_${playerId}=1; expires=${now.toUTCString()}; path=/; SameSite=Lax; ${location.protocol === 'https:' ? 'Secure;' : ''}`;
}

function playSound(src, volume = 0.1) {
    try {
        const audio = new Audio(src);
        audio.volume = volume;
        audio.play().catch(e => console.log('Audio play failed:', e));
    } catch (e) {
        console.log('Could not play sound:', e);
    }
}

function playRaidSound(player) {
    if (player.banned) return;

    const soundMap = {
        'PMC_true': { src: 'media/sounds/pmc-raid-run.ogg', volume: 0.05 },
        'PMC_false': { src: 'media/sounds/pmc-raid-died.wav', volume: 0.05 },
        'SCAV_true': { src: 'media/sounds/scav-raid-run.mp3', volume: 0.2 },
        'SCAV_false': { src: 'media/sounds/scav-raid-died.wav', volume: 0.15 }
    };

    const key = `${player.lastRaidAs}_${player.lastRaidSurvived}`;
    const sound = soundMap[key];
    if (sound) playSound(sound.src, sound.volume);
}

function getRaidStatusNotify(player) {
    if (player.banned) return { type: 'banned', icon: 'fa-gavel', text: 'BANNED' };
    if (player.lastRaidRanThrough) return { type: 'runner', icon: 'fa-person-walking', text: 'Run Through' };
    if (player.discFromRaid) return { type: 'disconnected', icon: 'fa-arrow-right-from-bracket', text: 'Disconnected' };
    if (player.isTransition) return { type: 'transit', icon: 'fa-arrows-rotate', text: 'IN Transit', isSpin: true };
    if (player.lastRaidSurvived) return { type: 'survived', icon: 'fa-person-walking', text: 'Survived' };

    return { type: 'died', icon: 'fa-skull-crossbones', text: 'Killed in Action' };
}

function createIcon(iconClass, isSpin = false) {
    return `<i class="fa-solid ${iconClass} ${isSpin ? 'fa-spin' : ''}"></i>`;
}

function generateKillstreakContent(options) {
    const { player, kills, isOnRaidStreak, shouldShowProfit, useUpgraded } = options;

    const result = {
        text: '',
        type: 'kill-streak',
        soundFile: ''
    };

    const killCount = Number(kills) || 0;
    if (isOnRaidStreak || shouldShowProfit) return null;
    if (player.banned || !player.lastRaidSurvived || !(killCount > 1)) return null;

    const safePlayer = {
        ...player,
        name: escapeHtml(String(player.name || 'Unknown'))
    };

    if (useUpgraded) {
        const upgradedKillstreakHandler = new UpgradedKillstreakHandler();
        result.text = upgradedKillstreakHandler.generateKillstreakText(safePlayer, killCount);
        result.soundFile = upgradedKillstreakHandler.getKillstreakSoundFile(killCount);
    } else {
        const standardHandler = new StandardKillstreakHandler();
        result.text = standardHandler.generateKillstreakText(safePlayer, killCount);
        result.soundFile = standardHandler.getKillstreakSoundFile(killCount);
    }

    if (!result.text) return null;

    if (result.soundFile) {
        const killStreak = new Audio(`media/sounds/killstreak/${result.soundFile}`);
        killStreak.volume = 0.06;
        killStreak.play().catch(e => console.error('Audio play failed:', e));
    }

    return result;
}

class StandardKillstreakHandler {
    generateKillstreakText(player, kills) {
        switch (true) {
            case kills === 2: return `${player.name} just made double kill`;
            case kills > 2 && kills <= 4: return `${player.name} is on killing spree`;
            case kills >= 5 && kills < 8: return `${player.name} IS WICKED WITH ${kills} KILLS!`;
            case kills >= 8 && kills < 10: return `${player.name} IS UNSTOPPABLE! — ${kills} KILLS!`;
            case kills >= 10 && kills < 13: return `${player.name} IS A TARKOV DEMON! — ${kills} KILLS!`;
            case kills >= 13 && kills < 15: return `${player.name} IS GODLIKE! — ${kills} KILLS!`;
            case kills >= 15: return `SOMEONE STOP THIS MACHINE! — ${kills} KILLS IN ONE RAID!`;
            default: return '';
        }
    }

    getKillstreakSoundFile(kills) {
        switch (true) {
            case kills === 2: return '2.wav';
            case kills > 2 && kills <= 4: return '3.wav';
            case kills >= 5 && kills < 8: return '6.wav';
            case kills >= 8 && kills < 10: return '8.wav';
            case kills >= 10 && kills < 13: return '10.wav';
            case kills >= 13 && kills < 15: return '12.wav';
            case kills >= 15: return '15.wav';
            default: return '';
        }
    }
}

class UpgradedKillstreakHandler {
    generateKillstreakText(player, kills) {
        switch (true) {
            case kills === 2: return `${player.name} just made double kill`;
            case kills >= 3 && kills < 6: return `${player.name} is on a <font color='#00FF40'><b>killing spree</b></font>`;
            case kills === 6: return `${player.name} is <font color='#808000'><b>WICKED SICK</b></font>`;
            case kills === 7: return `${player.name} is <font color='#00e1ff'><b>UNSTOPPABLE</b></font>`;
            case kills === 8: return `${player.name} IS GODLIKE! — ${kills} KILLS!`;
            case kills >= 9 && kills <= 10: return `SOMEONE STOP ${player.name} with ${kills} kills!`;
            case kills >= 11 && kills <= 12: return `${player.name} is a Legend with ${kills} kills!`;
            case kills === 13: return `${player.name} is BEYOND <font color='#ff9900'><b>GODLIKE</b> with ${kills} kills!!`;
            case kills > 13: return `${player.name} is on a <span class="rampage-text">RAMPAGE</span> with ${kills} kills!!!`;
            default: return '';
        }
    }

    getKillstreakSoundFile(kills) {
        switch (true) {
            case kills === 2: return '2.wav';
            case kills >= 3 && kills < 6: return '3.wav';
            case kills === 6: return '6.wav';
            case kills === 7: return '8.wav';
            case kills === 8: return '10.wav';
            case kills >= 9 && kills <= 10: return '10.wav';
            case kills >= 11 && kills <= 12: return '12.wav';
            case kills === 13: return '15.wav';
            case kills > 13: return 'rampage.mp3';
            default: return '';
        }
    }
}