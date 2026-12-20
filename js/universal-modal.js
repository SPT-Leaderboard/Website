class UniversalModal {
    constructor() {
        this.modal = document.getElementById('universalModal');
        this.title = document.getElementById('universalModalTitle');
        this.content = document.getElementById('universalModalContent');
        this.closeBtn = document.getElementById('universalModalClose');
        this.cancelBtn = document.getElementById('universalModalCancel');
        this.confirmBtn = document.getElementById('universalModalConfirm');

        this.resolvePromise = null;
        this.initEvents();
    }

    initEvents() {
        if (!this.modal || !this.closeBtn || !this.cancelBtn || !this.confirmBtn) return;

        this.closeBtn.addEventListener('click', () => this.hide(false));
        this.cancelBtn.addEventListener('click', () => this.hide(false));
        this.confirmBtn.addEventListener('click', () => this.hide(true));

        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.hide(false);
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modal.classList.contains('active')) {
                this.hide(false);
            }
        });
    }

    showConfirm(title, message, confirmText = 'Confirm', cancelText = 'Cancel') {
        const content = `
            <div class="universal-confirm">
                <p class="universal-confirm-text">${this.escapeHtml(message)}</p>
            </div>
        `;

        return this.showCustom(content, title, {
            confirmText,
            cancelText,
            showConfirm: true
        });
    }

    showCustom(content, title = 'Information', options = {}) {
        const {
            confirmText = null,
            cancelText = 'Close',
            showConfirm = false,
            showCancel = true
        } = options;

        this.title.textContent = title;
        this.content.innerHTML = content;
        this.content.scrollTop = 0;

        this.confirmBtn.style.display = showConfirm ? '' : 'none';
        if (showConfirm) {
            this.confirmBtn.textContent = confirmText || 'Confirm';
        }

        this.cancelBtn.style.display = showCancel ? '' : 'none';
        this.cancelBtn.textContent = cancelText;

        return this.show();
    }

    show() {
        this.modal.classList.add('active');
        document.body.style.overflow = 'hidden';

        return new Promise((resolve) => {
            this.resolvePromise = resolve;
        });
    }

    hide(result = false) {
        this.modal.classList.remove('active');
        this.content.innerHTML = '';
        document.body.style.overflow = '';

        this.confirmBtn.style.display = '';
        this.confirmBtn.textContent = 'Continue';
        this.cancelBtn.style.display = '';
        this.cancelBtn.textContent = 'Close';

        if (this.resolvePromise) {
            const resolve = this.resolvePromise;
            this.resolvePromise = null;
            resolve(result);
        }
    }

    escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[ch]));
    }
}

window.UniversalModal = UniversalModal;
