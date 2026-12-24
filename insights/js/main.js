//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ /
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/

const MIN_SEASON_NUMBER = 13;
const PALETTE = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6', '#a855f7'];

let playersData = [];     // Unique active players (latest season entry per player)
let seasonEntries = [];   // Every active season entry (for all-time totals)
let mapsData = null;      // Global raid counters
let charts = {};

// Initialize all charts
function initCharts() {
    Object.values(charts).forEach(chart => {
        if (chart) chart.destroy();
    });

    charts = {
        pmcScavChart: createChart(
            'pmcScavChart',
            'doughnut',
            ['PMC', 'SCAV'],
            [0, 0],
            'Raids'
        ),
        survivalRateChart: createChart(
            'survivalRateChart',
            'bar',
            ['0-20%', '21-40%', '41-60%', '61-80%', '81-100%'],
            [0, 0, 0, 0, 0],
            'Players'
        ),
        kdRatioChart: createChart(
            'kdRatioChart',
            'bar',
            ['0-1 K/D', '2-5 K/D', '6-10 K/D', '11-20 K/D', '21+ K/D'],
            [0, 0, 0, 0, 0],
            'Players'
        ),
        accountTypesChart: createChart(
            'accountTypesChart',
            'doughnut',
            ['Standard', 'Edge of Darkness', 'Unheard Edition', 'Left Behind', 'Prepare for Escape', 'Other'],
            [0, 0, 0, 0, 0, 0],
            'Players'
        ),
        pmcSidesChart: createChart(
            'pmcSidesChart',
            'doughnut',
            ['USEC', 'BEAR'],
            [0, 0],
            'Players'
        ),
        levelsChart: createChart(
            'levelsChart',
            'bar',
            ['1-10 LVL', '11-20 LVL', '21-30 LVL', '31-40 LVL', '41-50 LVL', '51+ LVL'],
            [0, 0, 0, 0, 0, 0],
            'Players'
        ),
        prestigeChart: createChart(
            'prestigeChart',
            'bar',
            ['No Prestige', 'Prestige 1', 'Prestige 2', 'Prestige 3', 'Prestige 4', 'Prestige 5', 'Prestige 6'],
            [0, 0, 0, 0, 0, 0, 0],
            'Players'
        ),
        lifetimeChart: createChart(
            'lifetimeChart',
            'bar',
            ['0-5 min', '5-10 min', '10-15 min', '15-20 min', '20+ min'],
            [0, 0, 0, 0, 0],
            'Players'
        ),
        longestShotsChart: createChart(
            'longestShotsChart',
            'bar',
            ['0-100m', '100-200m', '200-300m', '300-400m', '400+m'],
            [0, 0, 0, 0, 0],
            'Players'
        ),
        hitDistributionChart: createChart(
            'hitDistributionChart',
            'bar',
            ['Head', 'Chest', 'Stomach', 'Left Arm', 'Right Arm', 'Left Leg', 'Right Leg'],
            [0, 0, 0, 0, 0, 0, 0],
            'Average Hits per Player'
        ),
        traderPopularityChart: createChart(
            'traderPopularityChart',
            'bar',
            ['Prapor', 'Therapist', 'Skier', 'Peacekeeper', 'Mechanic', 'Ragman', 'Jaeger', 'Fence', 'Lightkeeper'],
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
            'Players (LL > 2)'
        ),
        salesSumChart: createChart(
            'salesSumChart',
            'bar',
            ['<1M', '1-5M', '5-10M', '10-50M', '50M+'],
            [0, 0, 0, 0, 0],
            'Players'
        ),
        playstyleChart: createChart(
            'playstyleChart',
            'doughnut',
            ['PvE Focused', 'Mixed', 'PvP Focused'],
            [0, 0, 0],
            'Players'
        ),
        bossKillsChart: createChart(
            'bossKillsChart',
            'bar',
            ['0 Kills', '1-50 Kills', '51-250 Kills', '251+ Kills'],
            [0, 0, 0, 0],
            'Players'
        ),
        mapsChart: createChart(
            'mapsChart',
            'bar',
            [],
            [],
            'Raids Recorded',
            { horizontal: true, colored: true }
        )
    };
}

// Create one chart with shared styling and percentage tooltips
function createChart(canvasId, type, labels, data, label, opts = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') {
        console.error(`Cannot create chart '${canvasId}'`);
        return null;
    }

    const ctx = canvas.getContext('2d');
    const isCircular = type === 'pie' || type === 'doughnut';
    const usePalette = isCircular || opts.colored;
    const colors = labels.map((_, i) => PALETTE[i % PALETTE.length]);
    const scalar = usePalette ? colors : 'rgba(99, 102, 241, 0.85)';

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: opts.horizontal ? 'y' : 'x',
        animation: {
            duration: 600,
            easing: 'easeOutQuart'
        },
        plugins: {
            legend: {
                display: isCircular,
                position: 'bottom',
                labels: {
                    color: '#e2e8f0',
                    font: { size: 12 },
                    boxWidth: 12,
                    boxHeight: 12,
                    padding: 14,
                    usePointStyle: true
                }
            },
            tooltip: {
                backgroundColor: 'rgba(15, 23, 42, 0.96)',
                borderColor: 'rgba(99, 102, 241, 0.45)',
                borderWidth: 1,
                padding: 10,
                titleColor: '#f8fafc',
                bodyColor: '#e2e8f0',
                displayColors: usePalette,
                callbacks: {
                    label: function (context) {
                        const raw = Number(context.raw) || 0;
                        const values = context.dataset.data || [];
                        const total = values.reduce((sum, value) => sum + (Number(value) || 0), 0);
                        const percent = total > 0 ? ((raw / total) * 100).toFixed(1) : '0.0';
                        const value = Number.isInteger(raw) ? formatNumber(raw) : raw.toFixed(1);
                        return ` ${context.label}: ${value} (${percent}%)`;
                    }
                }
            }
        }
    };

    if (type === 'bar' || type === 'line') {
        options.scales = opts.horizontal
            ? {
                x: {
                    beginAtZero: true,
                    ticks: { color: '#94a3b8', precision: 0, callback: value => compactNumber(value) },
                    grid: { color: 'rgba(148, 163, 184, 0.08)' },
                    border: { display: false }
                },
                y: {
                    ticks: { color: '#cbd5e1', font: { size: 12 } },
                    grid: { display: false },
                    border: { display: false }
                }
            }
            : {
                y: {
                    beginAtZero: true,
                    ticks: { color: '#94a3b8', precision: 0, callback: value => compactNumber(value) },
                    grid: { color: 'rgba(148, 163, 184, 0.08)' },
                    border: { display: false }
                },
                x: {
                    ticks: { color: '#cbd5e1', font: { size: 11 }, maxRotation: 40, autoSkip: true },
                    grid: { display: false },
                    border: { display: false }
                }
            };
    }

    return new Chart(ctx, {
        type: type,
        data: {
            labels: labels,
            datasets: [{
                label: label,
                data: data,
                backgroundColor: scalar,
                hoverBackgroundColor: usePalette ? colors.map(color => color + 'dd') : 'rgba(129, 140, 248, 1)',
                borderColor: isCircular ? '#0f172a' : 'transparent',
                borderWidth: isCircular ? 2 : 0,
                borderRadius: type === 'bar' ? 6 : 0,
                maxBarThickness: opts.horizontal ? 26 : 56
            }]
        },
        options: options
    });
}

// Get season numbers to load: every season up to the configured current season
async function getSeasonNumbers() {
    let maxSeason = MIN_SEASON_NUMBER;

    try {
        if (typeof loadSeasonConfig === 'function') {
            await loadSeasonConfig();
        }
        if (typeof CURRENT_SEASON !== 'undefined' && Number(CURRENT_SEASON) > maxSeason) {
            maxSeason = Number(CURRENT_SEASON);
        }
    } catch (error) {
        console.warn('Season config unavailable, using default season range:', error);
    }

    return Array.from({ length: maxSeason }, (_, index) => index + 1);
}

async function fetchJson(url) {
    try {
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) return null;
        return await response.json();
    } catch (error) {
        return null;
    }
}

// Fetch all season files, then the global counters
async function fetchData() {
    const refreshButton = document.getElementById('insights-refresh');
    if (refreshButton) refreshButton.disabled = true;
    setLoading(true);
    setNotice('loading', 'Loading insights...');

    try {
        initCharts();

        const seasonNumbers = await getSeasonNumbers();
        const seasonResults = await Promise.all(
            seasonNumbers.map(async num => ({
                season: num,
                data: await fetchJson(`../api/data/seasons/season${num}.json`) ||
                    await fetchJson(`../fallbacks/season${num}.json`)
            }))
        );

        const seasons = seasonResults.filter(result => result.data && Array.isArray(result.data.leaderboard));
        mapsData = await fetchJson('../api/data/shared/global_counters.json') ||
            await fetchJson('../fallbacks/shared/global_counters.json');

        if (seasons.length === 0) {
            setNotice('error', 'Could not load season data. Check your connection and try again.');
            return;
        }

        const byId = new Map();
        seasonEntries = [];

        seasons.forEach(({ season, data }) => {
            data.leaderboard.forEach(player => {
                if (!player || player.banned || player.permBanned) return;
                const entry = Object.assign({ _season: season }, player);
                seasonEntries.push(entry);

                // Keep only the newest record for each player
                const key = player.id || player.name;
                const previous = byId.get(key);
                if (!previous || (previous._season || 0) <= season) {
                    byId.set(key, entry);
                }
            });
        });

        playersData = Array.from(byId.values());

        processPlayersData();
        processMapsData();

        const meta = document.getElementById('insights-meta');
        if (meta) {
            meta.textContent = `${playersData.length.toLocaleString('en-US')} players · ${seasons.length} seasons`;
        }

        setNotice('hidden');
    } catch (error) {
        console.error('Error fetching insights data:', error);
        setNotice('error', 'Could not load insights data. Check your connection and try again.');
    } finally {
        setLoading(false);
        if (refreshButton) refreshButton.disabled = false;
    }
}

// Process player data (distributions use unique players, totals use all season entries)
function processPlayersData() {
    const totalPlayers = playersData.length;
    if (totalPlayers === 0) return;

    const kappaPlayers = playersData.filter(p => p.hasKappa === true).length;
    const kappaPercent = (kappaPlayers / totalPlayers * 100).toFixed(1);

    const levelsWithValue = playersData.filter(p => Number.isFinite(Number(p.pmcLevel)) && p.pmcLevel !== null);
    const avgLevel = levelsWithValue.length > 0
        ? (levelsWithValue.reduce((sum, p) => sum + Number(p.pmcLevel), 0) / levelsWithValue.length).toFixed(1)
        : '0.0';

    const counters = mapsData && typeof mapsData === 'object' ? mapsData : {};

    const totalFinalRaids = Number.isFinite(Number(counters.total_raids))
        ? Number(counters.total_raids)
        : seasonEntries.reduce((sum, p) => sum + (Number(p.pmcRaids) || 0) + (Number(p.scavRaids) || 0), 0);

    const totalDamage = Number.isFinite(Number(counters.total_damage))
        ? Number(counters.total_damage)
        : seasonEntries.reduce((sum, p) => sum + (Number(p.damage) || 0), 0);

    const totalPlaytime = Number.isFinite(Number(counters.total_playtime))
        ? Number(counters.total_playtime)
        : seasonEntries.reduce((sum, p) => sum + (Number(p.totalPlayTime) || 0), 0);

    const totalKills = seasonEntries.reduce(
        (sum, p) => sum + (Number(p.pmcKills) || 0) + (Number(p.bossesKilled) || 0) + (Number(p.scavsKilled) || 0),
        0
    );
    const totalDeaths = seasonEntries.reduce(
        (sum, p) => sum + (Number(p.pmcDeaths) || 0) + (Number(p.scavDeaths) || 0),
        0
    );
    const globalKDRatio = (totalKills / Math.max(totalDeaths, 1)).toFixed(2);

    setText('total-players', formatNumber(totalPlayers));
    setText('total-raids-recorded', formatNumber(totalFinalRaids));
    setText('total-play-time', formatDuration(totalPlaytime));
    setText('total-damage', formatNumber(totalDamage));
    setText('kappa-players', formatNumber(kappaPlayers));
    setText('kappa-percent', `${kappaPercent}% of all players`);
    setText('avg-level', avgLevel);
    setText('total-kills', formatNumber(totalKills));
    setText('global-kd', globalKDRatio);

    // PMC/SCAV raids (unique players' latest season)
    const totalPmcRaids = playersData.reduce((sum, p) => sum + (Number(p.pmcRaids) || 0), 0);
    const totalScavRaids = playersData.reduce((sum, p) => sum + (Number(p.scavRaids) || 0), 0);
    updateChart(charts.pmcScavChart, [totalPmcRaids, totalScavRaids]);

    // Survival rate distribution
    const survivalRates = [0, 0, 0, 0, 0];
    playersData.forEach(p => {
        const rate = Number(p.survivalRate);
        if (p.survivalRate === null || !Number.isFinite(rate)) return;
        if (rate <= 20) survivalRates[0]++;
        else if (rate <= 40) survivalRates[1]++;
        else if (rate <= 60) survivalRates[2]++;
        else if (rate <= 80) survivalRates[3]++;
        else survivalRates[4]++;
    });
    updateChart(charts.survivalRateChart, survivalRates);

    // K/D ratio distribution
    const kdRatios = [0, 0, 0, 0, 0];
    playersData.forEach(p => {
        const kd = Number(p.killToDeathRatio);
        if (p.killToDeathRatio === null || !Number.isFinite(kd)) return;
        if (kd <= 1) kdRatios[0]++;
        else if (kd <= 5) kdRatios[1]++;
        else if (kd <= 10) kdRatios[2]++;
        else if (kd <= 20) kdRatios[3]++;
        else kdRatios[4]++;
    });
    updateChart(charts.kdRatioChart, kdRatios);

    // Account editions
    const accountBuckets = {
        standard: 0,
        edge_of_darkness: 0,
        unheard_edition: 0,
        left_behind: 0,
        prepare_for_escape: 0,
        other: 0
    };
    playersData.forEach(p => {
        if (Object.prototype.hasOwnProperty.call(accountBuckets, p.accountType)) {
            accountBuckets[p.accountType]++;
        } else {
            accountBuckets.other++;
        }
    });
    updateChart(charts.accountTypesChart, [
        accountBuckets.standard,
        accountBuckets.edge_of_darkness,
        accountBuckets.unheard_edition,
        accountBuckets.left_behind,
        accountBuckets.prepare_for_escape,
        accountBuckets.other
    ]);

    // PMC sides
    const usecPlayers = playersData.filter(p => p.pmcSide === 'Usec').length;
    const bearPlayers = playersData.filter(p => p.pmcSide === 'Bear').length;
    updateChart(charts.pmcSidesChart, [usecPlayers, bearPlayers]);

    // Levels distribution
    const levels = [0, 0, 0, 0, 0, 0];
    playersData.forEach(p => {
        const level = Number(p.pmcLevel);
        if (p.pmcLevel === null || !Number.isFinite(level)) return;
        if (level <= 10) levels[0]++;
        else if (level <= 20) levels[1]++;
        else if (level <= 30) levels[2]++;
        else if (level <= 40) levels[3]++;
        else if (level <= 50) levels[4]++;
        else levels[5]++;
    });
    updateChart(charts.levelsChart, levels);

    // Prestige distribution (0-6)
    const prestiges = [0, 0, 0, 0, 0, 0, 0];
    playersData.forEach(p => {
        const prestige = Number(p.prestige) || 0;
        const bucket = Math.max(0, Math.min(6, Math.floor(prestige)));
        prestiges[bucket]++;
    });
    updateChart(charts.prestigeChart, prestiges);

    // Average lifetime distribution (in minutes)
    const lifetimes = [0, 0, 0, 0, 0];
    playersData.forEach(p => {
        const seconds = Number(p.averageLifeTime);
        if (p.averageLifeTime === null || !Number.isFinite(seconds)) return;
        const lifetime = seconds / 60;
        if (lifetime <= 5) lifetimes[0]++;
        else if (lifetime <= 10) lifetimes[1]++;
        else if (lifetime <= 15) lifetimes[2]++;
        else if (lifetime <= 20) lifetimes[3]++;
        else lifetimes[4]++;
    });
    updateChart(charts.lifetimeChart, lifetimes);

    // Longest shots distribution
    const longestShots = [0, 0, 0, 0, 0];
    playersData.forEach(p => {
        const shot = Number(p.longestShot);
        if (p.longestShot === null || !Number.isFinite(shot)) return;
        if (shot <= 100) longestShots[0]++;
        else if (shot <= 200) longestShots[1]++;
        else if (shot <= 300) longestShots[2]++;
        else if (shot <= 400) longestShots[3]++;
        else longestShots[4]++;
    });
    updateChart(charts.longestShotsChart, longestShots);

    // Hit distribution (average per player with hit data)
    const hitTotals = { head: 0, chest: 0, stomach: 0, leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0 };
    let hitPlayers = 0;
    playersData.forEach(p => {
        if (!p.raidHits || typeof p.raidHits !== 'object') return;
        hitPlayers++;
        for (const zone of Object.keys(hitTotals)) {
            hitTotals[zone] += Number(p.raidHits[zone]) || 0;
        }
    });
    const hitDivisor = Math.max(hitPlayers, 1);
    const hitDistributionValues = [
        hitTotals.head / hitDivisor,
        hitTotals.chest / hitDivisor,
        hitTotals.stomach / hitDivisor,
        hitTotals.leftArm / hitDivisor,
        hitTotals.rightArm / hitDivisor,
        hitTotals.leftLeg / hitDivisor,
        hitTotals.rightLeg / hitDivisor
    ].map(value => Number(value.toFixed(1)));
    updateChart(charts.hitDistributionChart, hitDistributionValues);

    // Trader popularity (loyalty level 2 or higher)
    const traderPopularity = {
        PRAPOR: 0, THERAPIST: 0, SKIER: 0, PEACEKEEPER: 0,
        MECHANIC: 0, RAGMAN: 0, JAEGER: 0, FENCE: 0, LIGHTKEEPER: 0
    };
    playersData.forEach(p => {
        if (!p.traderInfo || typeof p.traderInfo !== 'object') return;
        for (const [traderName, info] of Object.entries(p.traderInfo)) {
            if (info && Object.prototype.hasOwnProperty.call(traderPopularity, traderName) &&
                info.unlocked && Number(info.loyaltyLevel) >= 2) {
                traderPopularity[traderName]++;
            }
        }
    });
    updateChart(charts.traderPopularityChart, [
        traderPopularity.PRAPOR,
        traderPopularity.THERAPIST,
        traderPopularity.SKIER,
        traderPopularity.PEACEKEEPER,
        traderPopularity.MECHANIC,
        traderPopularity.RAGMAN,
        traderPopularity.JAEGER,
        traderPopularity.FENCE,
        traderPopularity.LIGHTKEEPER
    ]);

    // Sales sum distribution (<1M, 1-5M, 5-10M, 10-50M, 50M+)
    const salesSumRanges = [0, 0, 0, 0, 0];
    playersData.forEach(p => {
        if (!p.traderInfo || typeof p.traderInfo !== 'object') return;
        let totalSales = 0;
        for (const trader of Object.values(p.traderInfo)) {
            totalSales += Number(trader && trader.salesSum) || 0;
        }
        totalSales /= 1000000;

        if (totalSales < 1) salesSumRanges[0]++;
        else if (totalSales < 5) salesSumRanges[1]++;
        else if (totalSales < 10) salesSumRanges[2]++;
        else if (totalSales < 50) salesSumRanges[3]++;
        else salesSumRanges[4]++;
    });
    updateChart(charts.salesSumChart, salesSumRanges);

    // Playstyle distribution (PvP/PvE mix)
    const playstyleGroups = [0, 0, 0]; // PvE Focused, Mixed, PvP Focused
    playersData.forEach(p => {
        const pmcKills = Number(p.pmcKills) || 0;
        const totalKills = pmcKills + (Number(p.scavsKilled) || 0) + (Number(p.bossesKilled) || 0);
        if (totalKills === 0) {
            playstyleGroups[1]++;
            return;
        }
        const pvpRatio = (pmcKills / totalKills) * 100;
        if (pvpRatio < 30) playstyleGroups[0]++;
        else if (pvpRatio < 70) playstyleGroups[1]++;
        else playstyleGroups[2]++;
    });
    updateChart(charts.playstyleChart, playstyleGroups);

    // Boss kills distribution (0, 1-50, 51-250, 251+)
    const bossKillsRanges = [0, 0, 0, 0];
    playersData.forEach(p => {
        const bossKills = Number(p.bossesKilled) || 0;
        if (bossKills <= 0) bossKillsRanges[0]++;
        else if (bossKills <= 50) bossKillsRanges[1]++;
        else if (bossKills <= 250) bossKillsRanges[2]++;
        else bossKillsRanges[3]++;
    });
    updateChart(charts.bossKillsChart, bossKillsRanges);
}

// Process map raid counters
function processMapsData() {
    const validMapIds = [
        'factory4_day',
        'factory4_night',
        'bigmap',
        'Woods',
        'Shoreline',
        'Interchange',
        'RezervBase',
        'Lighthouse',
        'TarkovStreets',
        'laboratory',
        'Sandbox',
        'Sandbox_high',
        'Sandbox_start',
        'Labyrinth',
        'labyrinth',
        'boreas',
        'terminal'
    ];

    const counters = mapsData && typeof mapsData === 'object' ? mapsData : {};
    const mapEntries = Object.entries(counters)
        .filter(([mapId, count]) => validMapIds.includes(mapId) && Number.isFinite(Number(count)))
        .map(([mapId, count]) => ({
            id: mapId,
            name: getMapDisplayName(mapId),
            count: Number(count)
        }))
        .sort((a, b) => b.count - a.count);

    const totalRaids = mapEntries.reduce((sum, map) => sum + map.count, 0);

    if (charts.mapsChart) {
        charts.mapsChart.data.labels = mapEntries.map(map => map.name);
        charts.mapsChart.data.datasets[0].data = mapEntries.map(map => map.count);
        charts.mapsChart.data.datasets[0].backgroundColor = mapEntries.map((_, i) => PALETTE[i % PALETTE.length]);
        charts.mapsChart.update();
    }

    const mapStatsContainer = document.getElementById('map-stats');
    if (!mapStatsContainer) return;
    mapStatsContainer.innerHTML = '';

    if (mapEntries.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'map-empty';
        empty.textContent = 'No map data is available yet.';
        mapStatsContainer.appendChild(empty);
        return;
    }

    mapEntries.forEach(map => {
        const percent = totalRaids > 0 ? (map.count / totalRaids) * 100 : 0;

        const row = document.createElement('div');
        row.className = 'map-row';

        const head = document.createElement('div');
        head.className = 'map-row-head';

        const name = document.createElement('span');
        name.className = 'map-name';
        name.textContent = map.name;

        const share = document.createElement('span');
        share.className = 'map-share';
        share.textContent = `${formatNumber(map.count)} raids · ${percent.toFixed(1)}%`;

        head.appendChild(name);
        head.appendChild(share);

        const bar = document.createElement('div');
        bar.className = 'map-row-bar';

        const fill = document.createElement('span');
        fill.className = 'map-row-fill';
        fill.style.width = `${percent.toFixed(1)}%`;

        bar.appendChild(fill);
        row.appendChild(head);
        row.appendChild(bar);
        mapStatsContainer.appendChild(row);
    });
}

function getMapDisplayName(mapId) {
    if (typeof getPrettyMapName === 'function') {
        const pretty = getPrettyMapName(mapId);
        if (pretty && pretty !== mapId) return pretty;
        const lower = getPrettyMapName(mapId.toLowerCase());
        if (lower && lower !== mapId.toLowerCase()) return lower;
    }
    return mapId;
}

function formatDuration(seconds) {
    const total = Number(seconds);
    if (!Number.isFinite(total) || total <= 0) return '0 min';

    const days = Math.floor(total / (3600 * 24));
    const hours = Math.floor((total % (3600 * 24)) / 3600);
    const minutes = Math.floor((total % 3600) / 60);

    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0 || parts.length === 0) parts.push(`${minutes}min`);

    return parts.join(' ');
}

function formatNumber(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '0';
    return number.toLocaleString('en-US');
}

function compactNumber(value) {
    const number = Number(value) || 0;
    if (Math.abs(number) >= 1e9) return `${(number / 1e9).toFixed(1).replace(/\.0$/, '')}B`;
    if (Math.abs(number) >= 1e6) return `${(number / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
    if (Math.abs(number) >= 1e3) return `${(number / 1e3).toFixed(1).replace(/\.0$/, '')}k`;
    return number.toLocaleString('en-US');
}

function setText(id, text) {
    const element = document.getElementById(id);
    if (element) element.textContent = text;
}

function updateChart(chart, newData) {
    if (!chart) return;
    chart.data.datasets[0].data = newData;
    chart.update();
}

function setLoading(loading) {
    const content = document.getElementById('insights-content');
    if (content) content.classList.toggle('is-loading', loading);
}

function setNotice(state, message = '') {
    const notice = document.getElementById('insights-notice');
    const text = document.getElementById('insights-notice-text');
    if (!notice || !text) return;

    notice.classList.toggle('is-error', state === 'error');
    if (state === 'hidden') {
        notice.hidden = true;
        return;
    }

    text.textContent = message;
    notice.hidden = false;
}

function switchTab(tabId) {
    document.querySelectorAll('.insights-tab').forEach(button => {
        const isActive = button.dataset.tab === tabId;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    document.querySelectorAll('.tab-content').forEach(section => {
        section.classList.toggle('active', section.id === tabId);
    });

    // Charts in a hidden tab were created with zero size, so resize them once visible
    Object.values(charts).forEach(chart => {
        if (chart && typeof chart.resize === 'function') chart.resize();
    });
}

function setupControls() {
    document.querySelectorAll('.insights-tab').forEach(button => {
        button.addEventListener('click', () => switchTab(button.dataset.tab));
    });

    const refreshButton = document.getElementById('insights-refresh');
    if (refreshButton) {
        refreshButton.addEventListener('click', () => fetchData());
    }
}

document.addEventListener('DOMContentLoaded', () => {
    setupControls();
    fetchData();
});
