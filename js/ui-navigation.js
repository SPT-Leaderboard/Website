//     _____ ____  ______   __    _________    ____  __________  ____  ____  ___    ____  ____ 
//    / ___// __ \/_  __/  / /   / ____/   |  / __ \/ ____/ __ \/ __ )/ __ \/   |  / __ \/ __ \
//    \__ \/ /_/ / / /    / /   / __/ / /| | / / / / __/ / /_/ / __  / / / / /| | / /_/ / / / /  
//   ___/ / ____/ / /    / /___/ /___/ ___ |/ /_/ / /___/ _, _/ /_/ / /_/ / ___ |/ _, _/ /_/ / 
//  /____/_/     /_/    /_____/_____/_/  |_/_____/_____/_/ |_/_____/\____/_/  |_/_/ |_/_____/  

// #region Settings Modal
/**
 * @class SettingsManager
 * @description Manages application settings.
 */
class SettingsManager {
    constructor() {
        this.settings = {
            showTimer: true,
            showWinners: true,
            lbToggle: false,
            casualToggle: false,
            cacheBypassToggle: false
        };
        this.bannedMods = [];
        this.init();
    }

    init() {
        this.loadSettings();
        this.setupEventListeners();
        this.applySettings();
    }

    loadSettings() {
        const saved = localStorage.getItem('appSettings');
        if (saved) {
            try {
                this.settings = { ...this.settings, ...JSON.parse(saved) };
            } catch (e) {
                console.error('Error loading settings:', e);
            }
        }
    }

    saveSettings() {
        localStorage.setItem('appSettings', JSON.stringify(this.settings));
    }

    applySettings() {
        Object.keys(this.settings).forEach(key => {
            const element = document.getElementById(this.getToggleId(key));
            if (element) {
                element.checked = this.settings[key];
            }
            const target = this.getTargetElement(key);
            if (target) {
                target.style.display = this.settings[key] ? 'block' : 'none';
            }
        });
    }

    getToggleId(settingKey) {
        const map = {
            showTimer: 'timerToggle',
            showWinners: 'winnersToggle',
            lbToggle: 'lbToggle',
            casualToggle: 'casualToggle',
            cacheBypassToggle: 'cacheBypassToggle'
        };
        return map[settingKey];
    }

    getTargetElement(settingKey) {
        const map = {
            showTimer: document.getElementById('seasonTimer'),
            showWinners: document.getElementById('winners')
        };
        return map[settingKey] || null;
    }

    updateVisibility(toggle, element, settingKey) {
        const isVisible = toggle.checked;
        this.settings[settingKey] = isVisible;

        if (element) {
            element.style.display = isVisible ? 'block' : 'none';
        }
    }

    setupEventListeners() {
        this.setupModalHandlers();
    }

    /**
     * Wire a change listener to every settings checkbox so we insta save those
     */
    setupToggleHandlers() {
        Object.keys(this.settings).forEach(key => {
            const toggle = document.getElementById(this.getToggleId(key));
            if (!toggle) return;

            toggle.addEventListener('change', () => {
                this.settings[key] = toggle.checked;
                this.updateVisibility(toggle, this.getTargetElement(key), key);
                this.saveSettings();

                if ((key === 'lbToggle' || key === 'casualToggle') && typeof window.rerenderLeaderboard === 'function') {
                    window.rerenderLeaderboard();
                }
            });
        });
    }

    syncSettingsFromUI() {
        Object.keys(this.settings).forEach(key => {
            const toggle = document.getElementById(this.getToggleId(key));
            if (toggle) {
                this.settings[key] = toggle.checked;
            }
        });
    }

    getSettingKey(toggleId) {
        const map = {
            timerToggle: 'showTimer',
            winnersToggle: 'showWinners',
            lbToggle: 'lbToggle',
            casualToggle: 'casualToggle',
            cacheBypassToggle: 'cacheBypassToggle'
        };
        return map[toggleId];
    }

    openTemplateModal(templateId, title, options = {}) {
        const template = document.getElementById(templateId);
        if (!template || !this.modal) return Promise.resolve(false);
        return this.modal.showCustom(template.innerHTML, title, options);
    }

    setupModalHandlers() {
        this.modal = new UniversalModal();

        const infoButton = document.getElementById('infoButton');
        const tosButton = document.getElementById('tosButton');
        const settingsButton = document.getElementById('settingsButton');
        const bannedButton = document.getElementById('bannedButton');
        const whitelistButton = document.getElementById('whiteListModsButton');

        if (infoButton) {
            infoButton.addEventListener('click', () => {
                this.openTemplateModal('infoModalTemplate', 'Ranking System');
            });
        }

        if (tosButton) {
            tosButton.addEventListener('click', () => {
                this.openTemplateModal('tosModalTemplate', 'Legal Agreement / Terms of Service (LA/TOS)');
            });
        }

        if (settingsButton) {
            settingsButton.addEventListener('click', async () => {
                const result = this.openTemplateModal('settingsModalTemplate', 'Settings', {
                    confirmText: 'Save Settings',
                    cancelText: 'Close',
                    showConfirm: true
                });

                this.applySettings();
                this.setupToggleHandlers();

                const saved = await result;
                if (saved) {
                    this.syncSettingsFromUI();
                    this.applySettings();
                    this.saveSettings();
                    window.showToast?.('Settings saved', 'success');
                }
            });
        }

        if (whitelistButton) {
            whitelistButton.addEventListener('click', async () => {
                try {
                    this.whitelistmods = await this.getWhiteListMods();
                    if (this.whitelistmods && !this.whitelistmods.error) {
                        this.openTemplateModal('whitelistModalTemplate', 'Whitelisted Mods (Hardcore Only)');
                        this.displayWhitelistMods(this.whitelistmods);
                    } else {
                        console.error('Error loading whitelisted mods:', this.whitelistmods?.error);
                    }
                } catch (error) {
                    console.error('Error loading whitelisted mods:', error);
                }
            });
        }

        if (bannedButton) {
            bannedButton.addEventListener('click', async () => {
                try {
                    this.bannedMods = await this.getBannedMods();
                    if (this.bannedMods && !this.bannedMods.error) {
                        this.openTemplateModal('bannedModalTemplate', 'Globally Banned Mods (Ranked only)');
                        this.displayBannedMods(this.bannedMods);
                    } else {
                        console.error('Error loading banned mods:', this.bannedMods?.error);
                    }
                } catch (error) {
                    console.error('Error loading banned mods:', error);
                }
            });
        }
    }

    async getBannedMods() {
        const data = await apiFetch(`/api/network/functions/get_banned_mods.php`, { showErrorToast: false });
        if (!data) return { error: 'Failed to fetch banned mods' };

        return data;
    }

    async getWhiteListMods() {
        const data = await apiFetch(`/api/network/functions/get_whitelist_mods.php`, { showErrorToast: false });
        if (!data) return { error: 'Failed to fetch banned mods' };

        return data;
    }

    /**
     * Renders the list of banned mods into a two-column grid layout in the banned mods modal.
     * @param {Array<string>} mods - Array of banned mod name strings to display
     */
    displayBannedMods(mods) {
        this.renderModsList(document.getElementById('bannedModsContainer'), mods, {
            variant: 'banned-mods',
            icon: 'fa-ban',
            emptyText: 'No banned mods',
            tag: 'Ranked only',
            tagClass: 'mods-modal-tag--danger'
        });
    }

    /**
     * Renders the list of whitelisted mods into a two-column grid layout
     * @param {Array<string>} mods - Array of whitelisted mod name strings to display
     */
    displayWhitelistMods(mods) {
        this.renderModsList(document.getElementById('whitelistModsContainer'), mods, {
            variant: 'whitelist-mods',
            icon: 'fa-check',
            emptyText: 'No whitelisted mods',
            tag: 'Hardcore only',
            tagClass: 'mods-modal-tag--success'
        });
    }

    renderModsList(container, mods, options) {
        if (!container) return;

        if (!Array.isArray(mods)) {
            container.innerHTML = '<p class="error-message">Error loading mods</p>';
            return;
        }

        if (mods.length === 0) {
            container.innerHTML = `
                <div class="mods-empty">
                    <i class="fa-solid ${options.icon}" aria-hidden="true"></i>
                    <p>${this.escapeHtml(options.emptyText)}</p>
                </div>
            `;
            return;
        }

        const middleIndex = Math.ceil(mods.length / 2);
        const renderColumn = (items, offset) => `
            <div class="mods-column">
                ${items.map((mod, index) => `
                    <div class="mod-item" data-index="${index + offset}">
                        <i class="fa-solid ${options.icon} mod-item-icon" aria-hidden="true"></i>
                        <span class="ban-mod-name">${this.escapeHtml(mod)}</span>
                    </div>
                `).join('')}
            </div>
        `;

        container.innerHTML = `
            <div class="mods-modal-summary">
                <span class="mods-modal-count"><strong>${mods.length}</strong> mod${mods.length === 1 ? '' : 's'} listed</span>
                <span class="mods-modal-tag ${options.tagClass}">${this.escapeHtml(options.tag)}</span>
            </div>
            <div class="banned-mods-grid ${options.variant}">
                ${renderColumn(mods.slice(0, middleIndex), 0)}
                ${renderColumn(mods.slice(middleIndex), middleIndex)}
            </div>
        `;
    }

    escapeHtml(unsafe) {
        if (typeof unsafe !== 'string') return '';
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    getSetting(key) {
        return this.settings[key];
    }

    getAllSettings() {
        return { ...this.settings };
    }
}

/**
 * @class SettingsHelper
 * @description Class providing access to the global SettingsManager instance
 */
class SettingsHelper {
    /**
     * Get setting value
     * @param {string} key - The setting key
     * @returns {*|null} The setting value, or null
     */
    static get(key) {
        if (window.settingsManager) {
            return window.settingsManager.getSetting(key);
        }
        return null;
    }

    /**
     * Retrieves all settings from SettingsManager
     * @returns {Object|null} Copy of all settings, or null
     */
    static getAll() {
        if (window.settingsManager) {
            return window.settingsManager.getAllSettings();
        }
        return null;
    }
}

// #region Init
window.settingsManager = null;

document.addEventListener('DOMContentLoaded', () => {
    window.settingsManager = new SettingsManager();
});

window.SettingsHelper = SettingsHelper;