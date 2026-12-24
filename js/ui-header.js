//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ /
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/

(() => {
    const script = document.currentScript;
    const root = new URL('../', script.src).pathname;
    const path = location.pathname.replace(/index\.html$/, '');
    const section = path.startsWith(root) ? path.slice(root.length).split('/')[0] : '';
    const isHome = section === '';

    const STATS = [
        ['global', 'bx-trophy', 'Global Leaderboard'],
        ['meta', 'bx-target', 'Weapon Meta'],
        ['insights', 'bx-globe', 'Global Insights'],
        ['achievements', 'bx-medal', 'Achievement Rates'],
        ['archive', 'bx-archive', 'Season Archive']
    ];

    const icon = (name) => `<i class="bxf ${name}" aria-hidden="true"></i>`;
    const link = ([page, iconName, label]) =>
        `<a class="nav-btn${section === page ? ' active' : ''}" href="${root}${page}/"${section === page ? ' aria-current="page"' : ''}>${icon(iconName)}<span>${label}</span></a>`;
    const action = (id, iconName, label) =>
        `<button type="button" class="nav-btn" id="${id}">${icon(iconName)}<span>${label}</span></button>`;
    const group = (iconName, label, items, active) => `
        <div class="nav-group">
            <button type="button" class="nav-btn${active ? ' active' : ''}" aria-expanded="false" title="${label}">
                ${icon(iconName)}<span>${label}</span><i class="bx bx-chevron-down caret" aria-hidden="true"></i>
            </button>
            <div class="nav-menu">${items}</div>
        </div>`;
    const stat = (id, label) =>
        `<span class="sh-stat"><span class="sh-stat-label">${label}</span><span class="sh-stat-value" id="${id}">—</span></span>`;

    const homeOnly = isHome ? group('bx-info-circle', 'Info',
        action('infoButton', 'bx-light-bulb-alt', 'How it works') +
        action('bannedButton', 'bx-block', 'Banned Mods') +
        action('whiteListModsButton', 'bx-check-circle', 'Whitelisted Mods') +
        action('tosButton', 'bx-file', 'LA/TOS')
    ) + action('settingsButton', 'bx-cog', 'Settings') : '';

    script.insertAdjacentHTML('beforebegin', `
        <header class="sh-header">
            <a class="sh-brand" href="${root}" aria-label="SPT Leaderboard home">
                <img src="${root}media/icon_transparent.png" alt="">
                <span>SPTLB</span>
            </a>
            <div class="nav-group sh-online">
                <button type="button" class="sh-chip" aria-expanded="false" aria-label="Player counts">
                    <span class="sh-dot" aria-hidden="true"></span>
                    <span class="sh-stat-value" id="onlinePlayers">—</span>
                    <span class="sh-chip-label">online</span>
                </button>
                <div class="nav-menu sh-pop">
                    ${stat('onlinePeak', 'Peak online')}
                    ${stat('totalPlayers', 'Season players')}
                </div>
            </div>
            <nav class="sh-nav" aria-label="Primary">
                <a class="nav-btn${isHome ? ' active' : ''}" href="${root}" title="Home"${isHome ? ' aria-current="page"' : ''}>${icon('bx-home')}<span>Home</span></a>
                ${group('bx-chart-bar-columns', 'Stats', STATS.map(link).join(''), STATS.some(([page]) => page === section))}
                ${homeOnly}
            </nav>
            <a class="sh-login checking" aria-busy="true" id="loginButton" href="/api/network/login/index.php" title="Login to your account">
                <i class="bx bx-arrow-in-right-square-half sh-login-icon" aria-hidden="true"></i>
                <span class="user-profile-pfp" id="userProfilePfp" style="display: none;">
                    <img id="userAvatar" class="avatar-img" src="${root}media/default_avatar.png" alt="">
                </span>
                <span id="loginButtonText">Login</span>
                <span id="networkNotifies"></span>
            </a>
        </header>`);

    const header = script.previousElementSibling;
    const groups = [...header.querySelectorAll('.nav-group')];
    const setOpen = (item, open) => {
        item.classList.toggle('open', open);
        item.firstElementChild.setAttribute('aria-expanded', open);
    };

    document.addEventListener('click', (event) => {
        const toggle = event.target.closest('.nav-group > button');
        groups.forEach((item) => setOpen(item, item.firstElementChild === toggle && !item.classList.contains('open')));
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') groups.forEach((item) => setOpen(item, false));
    });

    header.querySelector('#userAvatar').addEventListener('error', (event) => {
        event.target.src = `${root}media/default_avatar.png`;
    }, { once: true });

    // While the login check runs the button is a skeleton, as wide as it turned out last time
    const login = header.querySelector('#loginButton');
    const widthKey = 'sptlbLoginWidth';
    try {
        const width = Number(localStorage.getItem(widthKey));
        if (width > 0) login.style.setProperty('--sh-login-width', `${width}px`);
    } catch { /* storage unavailable */ }

    new MutationObserver((_, observer) => {
        if (login.classList.contains('checking')) return;
        observer.disconnect();
        try {
            if (window.innerWidth > 640) localStorage.setItem(widthKey, login.offsetWidth);
        } catch { /* storage unavailable */ }
    }).observe(login, { attributes: true, attributeFilter: ['class'] });

    // Every page asks who is logged in
    document.addEventListener('DOMContentLoaded', () => window.checkAuth?.());

    // Never leave the skeleton up
    setTimeout(() => login.classList.remove('checking'), 12000);

    // The main page and the archive count own players
    const pageCountsPlayers = isHome || section === 'archive';
    const show = (id, value) => {
        if (Number.isFinite(value)) header.querySelector(`#${id}`).textContent = value.toLocaleString('en-US');
    };

    async function updateCounts() {
        if (document.hidden) return;
        try {
            const response = await fetch('/api/network/functions/get_online_stats.php', { cache: 'no-store' });
            if (!response.ok) return;
            const data = await response.json();

            show('onlinePlayers', data.online);
            show('onlinePeak', data.peak);
            if (!pageCountsPlayers) show('totalPlayers', data.season_players);

            if (data.peak_at) {
                header.querySelector('#onlinePeak').parentElement.title =
                    `Peak reached ${new Date(data.peak_at * 1000).toLocaleString()}`;
            }
        } catch (error) {
            console.warn('Player counts unavailable:', error);
        }
    }

    updateCounts();
    setInterval(updateCounts, 60000);
})();
