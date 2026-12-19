//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____ 
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \ 
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /  
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ /   
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/  

document.addEventListener('DOMContentLoaded', () => {
    const loader = document.getElementById('loader');
    const progressBar = document.getElementById('progress-dot');
    const statusText = document.getElementById('status-text');
    const resources = [
        { name: "Connectivity with API", url: "/api/main/online.json", weight: 25 },
        { name: "Core Logic", url: "js/app-core.js", weight: 25 },
        { name: "Core Utils", url: "js/app-utils.js", weight: 10 },
        { name: "Core Utils", url: "js/app-seasons.js", weight: 10 },
        { name: "Raid Notifications", url: "js/raid-notifications.js", weight: 15 },
        { name: "Heartbeat System", url: "js/system-heartbeat.js", weight: 15 },
        { name: "Live Data Flow", url: "js/ui-live-data-flow.js", weight: 25 },
        { name: "User Profiles", url: "js/user-profiles.js", weight: 30 },
        { name: "User Teams", url: "js/user-teams.js", weight: 10 },
        { name: "User Raid History", url: "js/user-raid-history.js", weight: 10 },
        { name: "User Achievements", url: "js/user-achievements.js", weight: 10 },
        { name: "BattlePass", url: "js/battlepass-calculator.js", weight: 15 },
        { name: "BattlePass", url: "js/battlepass-rewards.js", weight: 15 }
    ];

    const filteredResources = isLocalhost ? resources.slice(2) : resources;
    let loadedResources = 0;
    let totalWeight = filteredResources.reduce((sum, resource) => sum + resource.weight, 0);
    let welcomeScreenInitialized = false;
    let engineStarted = false;
    let authStarted = false;
    let warmupStarted = false;
    let completing = false;

    const onlineWaiters = new Set();
    window.addEventListener('online', () => {
        onlineWaiters.forEach(resolve => resolve(true));
    });

    function waitForDelayOrOnline(ms) {
        return new Promise(resolve => {
            let settled = false;
            const finish = (wokeByOnline = false) => {
                if (settled) return;
                settled = true;
                clearTimeout(timeoutId);
                onlineWaiters.delete(finish);
                resolve(wokeByOnline);
            };
            const timeoutId = setTimeout(() => finish(false), ms);
            onlineWaiters.add(finish);
        });
    }

    function showPreloadError(message) {
        statusText.classList.remove('fade-out', 'fade-in');
        if (statusText.textContent !== message) {
            statusText.textContent = message;
        }
        statusText.classList.add('error');
    }

    // Function to load a resource once
    async function loadResourceOnce(resource, index) {
        const startTime = Date.now();
        const minLoadTime = 800 + (index * 100);
        const isJsonFile = resource.url.endsWith('.json');

        let resultPromise;

        if (isJsonFile) {
            resultPromise = apiFetch(resource.url, {
                method: 'GET',
                cacheBust: true,
                showErrorToast: false,
                timeout: 10000
            }).then(result => {
                if (result === null) {
                    throw new Error(`Failed to load ${resource.name}`);
                }
                return result;
            });
        } else {
            resultPromise = fetch(resource.url, {
                method: 'HEAD',
                cache: 'no-cache'
            }).then(response => {
                if (response.ok) {
                    return true;
                }
                throw new Error(`HTTP ${response.status}`);
            });
        }

        await resultPromise;

        const elapsedTime = Date.now() - startTime;
        const remainingTime = Math.max(0, minLoadTime - elapsedTime);

        if (remainingTime > 0) {
            await new Promise(resolve => setTimeout(resolve, remainingTime));
        }
    }

    async function loadResourceWithRetry(resource, index) {
        let attempt = 0;

        while (true) {
            try {
                await loadResourceOnce(resource, index);
                loadedResources += resource.weight;
                await updateProgress();
                return;
            } catch (error) {
                attempt++;
                const waitSeconds = Math.min(30, Math.pow(2, Math.min(attempt - 1, 4)));

                for (let secondsLeft = waitSeconds; secondsLeft > 0; secondsLeft--) {
                    showPreloadError(`Connection error. Retrying in ${secondsLeft}s...`);
                    const wokeByOnline = await waitForDelayOrOnline(1000);
                    if (wokeByOnline) break;
                }
            }
        }
    }

    async function updateProgress() {
        const progress = Math.round((loadedResources / totalWeight) * 100);

        if (progress >= 75 && !welcomeScreenInitialized) {
            welcomeScreenInitialized = true;
            initWelcomeScreen();
        }

        if (progress < 25) {
            if (!engineStarted) {
                engineStarted = true;
                animateStatusText("Starting Leaderboard Engine...");
                await initEngine();
            }
        } else if (progress < 60) {
            if (!authStarted) {
                authStarted = true;
                animateStatusText("Checking User...");
                checkAuth();
            }
        } else if (progress < 75) {
            if (!warmupStarted) {
                warmupStarted = true;
                animateStatusText("Warming up...");

                // UI Live data flow
                AutoUpdater.init('autoUpdateToggle', 'timeToUpdate', 'forceUpdateRadio', 'heartbeatRadio', 'normalRadio');

                // system-timer
                runTimer();

                // user-search.js
                initSearch();
            }
        } else if (progress < 90) {
            animateStatusText("Finalizing...");
        } else if (!completing) {
            completing = true;
            await finishLoading();
        }
    }

    async function finishLoading() {
        while (true) {
            animateStatusText("Waiting for an API response...");

            try {
                await waitForDataReady(15000, true);
                break;
            } catch (error) {
                showPreloadError("Data is taking too long. Reconnecting...");

                if (typeof loadSeasonData === 'function') {
                    try {
                        await loadSeasonData(CURRENT_SEASON);
                    } catch (loadError) {
                        console.warn('Season data recovery failed:', loadError);
                    }
                }

                await waitForDelayOrOnline(3000);
            }
        }

        completeLoading();
    }

    function completeLoading() {
        animateStatusText("Welcome to SPTLB!");

        loader.classList.add('complete');

        setTimeout(() => {
            loader.classList.add('hidden');

            setTimeout(() => {
                document.body.style.overflow = 'auto';
            }, 300);
        }, 1300);
    }

    function animateStatusText(newText) {
        statusText.classList.remove('error');

        // Don't animate if the text is the same
        if (statusText.textContent === newText) return;

        statusText.classList.add('fade-out');

        setTimeout(() => {
            statusText.textContent = newText;
            statusText.classList.remove('fade-out');
            statusText.classList.add('fade-in');

            setTimeout(() => {
                statusText.classList.remove('fade-in');
            }, 400);
        }, 200);
    }

    async function init() {
        animateStatusText("Starting up...");

        const MAX_CONCURRENT = 20;
        for (let i = 0; i < filteredResources.length; i += MAX_CONCURRENT) {
            const chunk = filteredResources.slice(i, i + MAX_CONCURRENT);
            await Promise.all(chunk.map((resource, idx) =>
                loadResourceWithRetry(resource, i + idx)
            ));
        }
    }

    init();
});
