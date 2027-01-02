// js/ui-core.js
// --- MÓDULO UI CORE: ENRUTAMIENTO, HUD, BLINDAJE LÉXICO Y ONBOARDING (v1.1.44) ---

// Constante global GOOGLE_DRIVE_REGEX centralizada en js/config.js

const ui = {
    current: 'login', adminTab: 'dash', coordEvalView: 'ACTA', evalSelectedCo: '', evalClassFilter: 'ALL',
    coordSidebarCollapsed: false,
    coordMobileDrawerOpen: false,
    coordOpenGroups: { atencion: false, gamif: false, mundo: false, sistema: false },
    _coordSidebarPrefLoaded: false,
    evalSelectedCriterion: 'ALL',
    activeMilestoneGroup: 'ACTIVE',
    ceoTrayFilter: 'ALL',
    ordersFilterTab: 'EN_PROCESO',
    ordersDeptFilter: 'ALL',
    ordersVisibleCount: 5,
    leagueSubTab: 'ranking',
    duelsSelectedWindowId: null,
    adminDuelsScope: 'promo',
    currentSubView: null,
    _lastFocusedElement: null,
    _focusStack: [],
    _modalInitialFormSnapshot: null,
    _modalDirtyPending: false,
    _lastNavSig: '',
    _replaceNextNavHistory: false,
    _toastTimer: null,
    _layerStack: [],
    _layerCounter: 0,
    _isPoppingState: false,
    _offlineReadOnlyDismissed: false,
    _swUpdateNoticeShown: false,
    _inFlightLocks: null,
    _delegationAttached: false,
    _playedPhaseDangerKey: null,

    isCoordinatorSession() {
        return Boolean(
            typeof state !== 'undefined' &&
            state.user &&
            state.user.admin &&
            (state.user.isCoordinator ||
                String(state.user.role || '').toUpperCase().startsWith('COORD') ||
                String(state.user.role || '').toLowerCase() === 'coordinador')
        );
    },

    getLenPublicationMeta(phaseKey) {
        const ph = String(phaseKey || '').toUpperCase();
        const defaults = {
            I: { phase: 'I', key: 'lenPressRelease', shortName: 'Nota de prensa', definite: 'la Nota de prensa', indefinite: 'una Nota de prensa', role: 'CEO', pieceEn: 'Press Release', docKey: 'DOC_15_NOTA_PRENSA' },
            II: { phase: 'II', key: 'lenAd', shortName: 'Anuncio publicitario', definite: 'el Anuncio publicitario', indefinite: 'un Anuncio publicitario', role: 'MARKETING', pieceEn: 'Advertising Piece', docKey: null },
            III: { phase: 'III', key: 'lenReportage', shortName: 'Reportaje', definite: 'el Reportaje', indefinite: 'un Reportaje', role: 'CEO', pieceEn: 'Feature Report', docKey: null },
            IV: { phase: 'IV', key: 'lenNews', shortName: 'Noticia', definite: 'la Noticia', indefinite: 'una Noticia', role: 'CEO', pieceEn: 'News Article', docKey: null }
        };
        const base = defaults[ph] || { phase: ph || 'I', key: '', shortName: `Publicación Fase ${ph || '?'}`, definite: `la publicación de Fase ${ph || '?'}`, indefinite: `una publicación de Fase ${ph || '?'}`, role: 'CEO', pieceEn: `Phase ${ph || '?'} Publication`, docKey: null };
        const arr = (typeof PRESS_RELEASE_PHASES !== 'undefined' && Array.isArray(PRESS_RELEASE_PHASES)) ? PRESS_RELEASE_PHASES : [];
        const match = arr.find(p => p && String(p.phase).toUpperCase() === ph);
        if (!match) return base;
        return {
            phase: match.phase || base.phase,
            key: match.deliverableKey || base.key,
            shortName: match.shortName || base.shortName,
            definite: match.pieceDefinite || base.definite,
            indefinite: base.indefinite,
            role: match.role || base.role,
            pieceEn: match.pieceEn || base.pieceEn,
            docKey: match.docKey !== undefined ? match.docKey : base.docKey
        };
    },

    _loadCoordSidebarPref() {
        if (this._coordSidebarPrefLoaded) return;
        this._coordSidebarPrefLoaded = true;
        try {
            if (typeof localStorage !== 'undefined' && localStorage.getItem) {
                const raw = localStorage.getItem('marsket_coord_sidebar_collapsed');
                if (raw === '1' || raw === '0') {
                    this.coordSidebarCollapsed = (raw === '1');
                }
            }
        } catch (e) {}
    },

    toggleCoordSidebar() {
        this.coordSidebarCollapsed = !this.coordSidebarCollapsed;
        this._coordSidebarPrefLoaded = true;
        try {
            if (typeof localStorage !== 'undefined' && localStorage.setItem) {
                localStorage.setItem('marsket_coord_sidebar_collapsed', this.coordSidebarCollapsed ? '1' : '0');
            }
        } catch (e) {}
        this.render();
    },

    toggleCoordGroup(groupKey) {
        if (!this.coordOpenGroups || typeof this.coordOpenGroups !== 'object') {
            this.coordOpenGroups = { atencion: false, gamif: false, mundo: false, sistema: false };
        }
        this.coordOpenGroups[groupKey] = !this.coordOpenGroups[groupKey];
        this.render();
    },

    openCoordMobileDrawer() {
        if (!this.coordMobileDrawerOpen) {
            this._pushFocusOrigin();
            if (typeof this.pushLayer === 'function') {
                this.pushLayer('coord-drawer', (skipHist) => {
                    if (this.coordMobileDrawerOpen) {
                        this.coordMobileDrawerOpen = false;
                        if (typeof this.closeLayer === 'function') this.closeLayer('coord-drawer', skipHist !== false);
                        this._syncOverlayBackdropLock();
                        this._popFocusOrigin();
                        this.render();
                    }
                });
            }
        }
        this.coordMobileDrawerOpen = true;
        this.render();
        this._syncOverlayBackdropLock();
        setTimeout(() => {
            const drawer = document.getElementById('coord-mobile-drawer');
            if (drawer) {
                const firstBtn = drawer.querySelector('button:not([disabled]), [href]');
                if (firstBtn && typeof firstBtn.focus === 'function') firstBtn.focus();
            }
        }, 40);
    },

    closeCoordMobileDrawer(skipHistory = false) {
        if (!this.coordMobileDrawerOpen) return;
        this.coordMobileDrawerOpen = false;
        if (typeof this.closeLayer === 'function') this.closeLayer('coord-drawer', skipHistory);
        this.render();
        this._syncOverlayBackdropLock();
        this._popFocusOrigin();
    },

    selectCoordTab(tabId, opts = null) {
        const wasDrawerOpen = Boolean(this.coordMobileDrawerOpen);
        this.coordMobileDrawerOpen = false;
        if (wasDrawerOpen) {
            if (typeof this.closeLayer === 'function') this.closeLayer('coord-drawer', true);
            if (Array.isArray(this._focusStack) && this._focusStack.length > 0) this._focusStack.pop();
            this._replaceNextNavHistory = true;
        }
        this._syncOverlayBackdropLock();
        const nextTab = tabId || 'home';
        const nextMode = ['home', 'dash', 'eval', 'contracts', 'hr', 'peer_eval', 'inbox'].includes(nextTab) ? 'aula' : 'coord';
        this.navigateAdmin(nextTab, { mode: nextMode, ...(opts && typeof opts === 'object' ? opts : {}) });
    },

    _pushFocusOrigin() {
        if (!Array.isArray(this._focusStack)) this._focusStack = [];
        const active = (typeof document !== 'undefined') ? document.activeElement : null;
        if (active && active !== document.body && typeof active.focus === 'function') {
            this._focusStack.push(active);
            if (this._focusStack.length > 12) this._focusStack.shift();
            this._lastFocusedElement = active;
        }
    },

    _popFocusOrigin() {
        if (!Array.isArray(this._focusStack)) this._focusStack = [];
        while (this._focusStack.length > 0) {
            const el = this._focusStack.pop();
            const isConnected = (typeof document !== 'undefined' && typeof document.contains === 'function')
                ? document.contains(el)
                : true;
            if (el && isConnected && typeof el.focus === 'function') {
                this._lastFocusedElement = el;
                try { el.focus(); } catch (_) {}
                return el;
            }
        }
        if (this._lastFocusedElement && typeof document !== 'undefined' && typeof document.contains === 'function' && document.contains(this._lastFocusedElement) && typeof this._lastFocusedElement.focus === 'function') {
            try { this._lastFocusedElement.focus(); } catch (_) {}
            return this._lastFocusedElement;
        }
        return null;
    },

    _syncOverlayBackdropLock() {
        if (typeof document === 'undefined') return;
        const isVisible = (id) => {
            const el = document.getElementById(id);
            return Boolean(el && !el.classList.contains('hidden'));
        };
        const anyExternalOpen =
            isVisible('modal-overlay') ||
            isVisible('hud-drawer-overlay') ||
            isVisible('onboarding-overlay') ||
            isVisible('rubric-grader-overlay') ||
            isVisible('hud-offline-containment');
        const anyOpen = anyExternalOpen || Boolean(this.coordMobileDrawerOpen);
        if (document.body && document.body.style) {
            document.body.style.overflow = anyOpen ? 'hidden' : '';
        }
        const appContainer = document.getElementById('app-container');
        if (appContainer) {
            if (anyExternalOpen) {
                if (typeof appContainer.setAttribute === 'function') appContainer.setAttribute('inert', '');
            } else {
                if (typeof appContainer.removeAttribute === 'function') appContainer.removeAttribute('inert');
            }
        }
    },

    _captureModalFormSnapshot() {
        const elBody = (typeof document !== 'undefined') ? document.getElementById('modal-body') : null;
        if (!elBody) {
            this._modalInitialFormSnapshot = null;
            return null;
        }
        const fields = Array.from(elBody.querySelectorAll('input, select, textarea')).filter(el => el && el.type !== 'hidden');
        if (fields.length === 0) {
            this._modalInitialFormSnapshot = null;
            return null;
        }
        const snap = fields.map(el => (el.type === 'checkbox' || el.type === 'radio') ? (el.checked ? '1' : '0') : String(el.value ?? ''));
        this._modalInitialFormSnapshot = JSON.stringify(snap);
        return this._modalInitialFormSnapshot;
    },

    _isModalFormDirty() {
        if (!this._modalInitialFormSnapshot) return false;
        const elBody = (typeof document !== 'undefined') ? document.getElementById('modal-body') : null;
        if (!elBody) return false;
        const fields = Array.from(elBody.querySelectorAll('input, select, textarea')).filter(el => el && el.type !== 'hidden');
        const current = fields.map(el => (el.type === 'checkbox' || el.type === 'radio') ? (el.checked ? '1' : '0') : String(el.value ?? ''));
        return JSON.stringify(current) !== this._modalInitialFormSnapshot;
    },

    requestCloseModal(source = 'user') {
        const elOverlay = (typeof document !== 'undefined') ? document.getElementById('modal-overlay') : null;
        if (!elOverlay || elOverlay.classList.contains('hidden')) return;
        const hasPendingCancel = typeof this._pendingConfirmCancelFn === 'function';
        if (!hasPendingCancel && this._isModalFormDirty()) {
            let guard = document.getElementById('modal-dirty-guard');
            if (guard && !guard.classList.contains('hidden')) {
                const keepBtn = guard.querySelector('button');
                if (keepBtn && typeof keepBtn.focus === 'function') keepBtn.focus();
                return;
            }
            if (guard) {
                this._modalDirtyPending = true;
                if (source === 'popstate' && typeof this._repushLayerBypassPopping === 'function') {
                    this._repushLayerBypassPopping('modal', (skipHist) => this.requestCloseModal(skipHist ? 'popstate' : 'user'));
                }
                guard.innerHTML = `
                    <p class="font-bold text-mars-yellow">Tienes cambios sin guardar en este formulario.</p>
                    <div class="flex flex-wrap gap-2 justify-end">
                        <button type="button" onclick="ui.cancelModalDirtyGuard()" class="min-h-[44px] px-4 py-2 bg-slate-800 border border-slate-600 text-white hover:bg-slate-700 font-bold text-xs uppercase">Seguir editando</button>
                        <button type="button" onclick="ui.closeModal(false)" class="min-h-[44px] px-4 py-2 bg-mars-magenta text-white border border-mars-magenta hover:bg-white hover:text-mars-magenta font-black text-xs uppercase">Descartar y cerrar</button>
                    </div>`;
                guard.classList.remove('hidden');
                const keepBtn = guard.querySelector('button');
                if (keepBtn && typeof keepBtn.focus === 'function') keepBtn.focus();
                return;
            }
        }
        this._modalDirtyPending = false;
        this.closeModal(source === 'popstate');
    },

    cancelModalDirtyGuard() {
        this._modalDirtyPending = false;
        const guard = (typeof document !== 'undefined') ? document.getElementById('modal-dirty-guard') : null;
        if (guard) {
            guard.classList.add('hidden');
            guard.innerHTML = '';
        }
    },

    _closeAllTransientMenus() {
        if (typeof this.closeStudentGearMenu === 'function') this.closeStudentGearMenu();
        if (typeof this.closeStudentNavMore === 'function') this.closeStudentNavMore();
        if (typeof this.closeHudMobileMenu === 'function') this.closeHudMobileMenu();
    },

    _buildNavSnapshot() {
        if (typeof state === 'undefined' || !state.user) return null;
        const u = state.user;
        const snap = {
            uid: u.admin ? `admin:${u.role || ''}` : (u.isStockGuest ? `guest:${u.guestId || u.guestCode || ''}` : (u.isVip ? 'vip' : `${u.coId || ''}:${u.role || ''}`)),
            admin: Boolean(u.admin),
            isVip: Boolean(u.isVip),
            isStockGuest: Boolean(u.isStockGuest),
            view: this.current || (u.admin ? 'admin' : (u.isStockGuest ? 'stock' : (u.isVip ? 'news' : 'home')))
        };
        if (u.admin) {
            snap.adminMode = this.adminMode || 'aula';
            snap.adminTab = this.adminTab || 'home';
            if (this.dashFilter) snap.dashFilter = this.dashFilter;
        } else if (!u.isVip && !u.isStockGuest) {
            if (this.engineeringSubTab) snap.engineeringSubTab = this.engineeringSubTab;
            if (this.opsSubTab) snap.opsSubTab = this.opsSubTab;
            if (this.mktSubTab) snap.mktSubTab = this.mktSubTab;
            if (this.contractsSubTab) snap.contractsSubTab = this.contractsSubTab;
            if (this.resolutionsSubTab) snap.resolutionsSubTab = this.resolutionsSubTab;
            if (this.financeSubTab) snap.financeSubTab = this.financeSubTab;
            if (this.roleDeliverablesSection) snap.roleDeliverablesSection = this.roleDeliverablesSection;
            if (this.roleDeliverablesPhase) snap.roleDeliverablesPhase = this.roleDeliverablesPhase;
            if (this.leagueSubTab) snap.leagueSubTab = this.leagueSubTab;
            if (this.workshopTab) snap.workshopTab = this.workshopTab;
        }
        return snap;
    },

    _saveNavContext() {
        const snap = this._buildNavSnapshot();
        if (!snap) return null;
        try {
            if (typeof sessionStorage !== 'undefined' && sessionStorage.setItem) {
                sessionStorage.setItem('marsket_nav_ctx', JSON.stringify(snap));
            }
        } catch (e) {}
        return snap;
    },

    _restoreNavContext(user, overrideSnap = null) {
        if (!user) return false;
        let snap = overrideSnap || null;
        if (!snap) {
            try {
                if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem) {
                    const raw = sessionStorage.getItem('marsket_nav_ctx');
                    if (raw) snap = JSON.parse(raw);
                }
            } catch (e) {
                return false;
            }
        }
        if (!snap || typeof snap !== 'object') return false;
        const expectedUid = user.admin ? `admin:${user.role || ''}` : (user.isStockGuest ? `guest:${user.guestId || user.guestCode || ''}` : (user.isVip ? 'vip' : `${user.coId || ''}:${user.role || ''}`));
        if (snap.uid !== expectedUid || Boolean(snap.admin) !== Boolean(user.admin) || Boolean(snap.isVip) !== Boolean(user.isVip) || Boolean(snap.isStockGuest) !== Boolean(user.isStockGuest)) {
            return false;
        }
        if (user.isVip) {
            this.current = 'news';
            this.currentSubView = null;
            return true;
        }
        if (user.isStockGuest) {
            this.current = (snap.view === 'news') ? 'news' : 'stock';
            this.currentSubView = null;
            return true;
        }
        if (user.admin) {
            const allowedAdminTabs = ['home', 'dash', 'eval', 'contracts', 'hr', 'peer_eval', 'inbox', 'startups', 'settings', 'backups', 'catalog', 'contest', 'orbita', 'market', 'dossier', 'gamification', 'gamif_brent', 'gamif_flags', 'gamif_dividends', 'gamif_duels', 'gamif_stock', 'stock_claustro', 'gamif_contest'];
            const isCoordUser = Boolean(user.isCoordinator || String(user.role || '').toUpperCase().startsWith('COORD'));
            this.current = 'admin';
            this.adminMode = (snap.adminMode === 'coord' && isCoordUser) ? 'coord' : 'aula';
            if (snap.adminTab && allowedAdminTabs.includes(snap.adminTab)) {
                this.adminTab = snap.adminTab;
            }
            if (typeof snap.dashFilter === 'string' && snap.dashFilter.trim()) {
                this.dashFilter = snap.dashFilter.trim();
            }
            this.currentSubView = null;
            return true;
        }
        const allowedStudentViews = ['home', 'dashboard', 'engineering', 'market', 'tech_workshop', 'tech', 'cart', 'ailog', 'finance', 'brand', 'campaigns', 'contracts', 'resolutions', 'role_deliverables', 'news', 'stock'];
        if (snap.view && allowedStudentViews.includes(snap.view)) {
            this.current = snap.view;
            if (['market', 'tech_workshop', 'tech'].includes(snap.engineeringSubTab)) this.engineeringSubTab = snap.engineeringSubTab;
            if (['cart', 'ailog'].includes(snap.opsSubTab)) this.opsSubTab = snap.opsSubTab;
            if (['brand', 'campaigns'].includes(snap.mktSubTab)) this.mktSubTab = snap.mktSubTab;
            if (typeof snap.contractsSubTab === 'string') this.contractsSubTab = snap.contractsSubTab;
            if (['decisiones', 'gestiones', 'normas'].includes(snap.resolutionsSubTab)) this.resolutionsSubTab = snap.resolutionsSubTab;
            if (['approve', 'ledger'].includes(snap.financeSubTab)) this.financeSubTab = snap.financeSubTab;
            if (typeof snap.roleDeliverablesSection === 'string') this.roleDeliverablesSection = snap.roleDeliverablesSection;
            if (typeof snap.roleDeliverablesPhase === 'string') this.roleDeliverablesPhase = snap.roleDeliverablesPhase;
            if (snap.leagueSubTab === 'ranking' || snap.leagueSubTab === 'duels') this.leagueSubTab = snap.leagueSubTab;
            if (snap.workshopTab === 'pieces' || snap.workshopTab === 'hoja') this.workshopTab = snap.workshopTab;
            this.currentSubView = null;
            return true;
        }
        return false;
    },

    _pushNavHistoryEntry() {
        if (this._isPoppingState || typeof window === 'undefined' || !window.history || typeof window.history.pushState !== 'function') return;
        const snap = this._buildNavSnapshot();
        if (!snap) return;
        const sig = JSON.stringify(snap);
        const shouldReplace = Boolean(this._replaceNextNavHistory);
        this._replaceNextNavHistory = false;
        if (!shouldReplace && sig === this._lastNavSig) return;
        this._lastNavSig = sig;
        try {
            if (shouldReplace && typeof window.history.replaceState === 'function') {
                window.history.replaceState({ marsNav: snap }, document.title);
            } else {
                window.history.pushState({ marsNav: snap }, document.title);
            }
        } catch (e) {}
    },

    _finishNavRender() {
        this.render();
        this._saveNavContext();
        this._pushNavHistoryEntry();
    },

    isDocsEditorUrl(url) {
        if (!url || typeof url !== 'string') return false;
        return /^https:\/\/docs\.google\.com\/(document|spreadsheets|presentation)\//i.test(url.trim());
    },

    getGoogleViewUrl(url) {
        if (!url || typeof url !== 'string') return '';
        const trimmed = url.trim();
        if (!this.isDocsEditorUrl(trimmed)) return trimmed;
        if (/\/(view|preview)([\?#].*)?$/i.test(trimmed) && !/\/template\/preview/i.test(trimmed)) {
            return trimmed;
        }
        if (/\/(edit|copy|template\/preview)([\?#].*)?$/i.test(trimmed)) {
            return trimmed.replace(/\/(edit|copy|template\/preview)([\?#].*)?$/i, '/preview');
        }
        if (/\/d\/[a-zA-Z0-9_-]+\/?$/i.test(trimmed)) {
            return trimmed.replace(/\/?$/, '/preview');
        }
        return trimmed;
    },

    getGoogleCopyUrl(url) {
        if (!url || typeof url !== 'string') return '';
        const trimmed = url.trim();
        if (!this.isDocsEditorUrl(trimmed)) return trimmed;
        if (/\/copy([\?#].*)?$/i.test(trimmed)) return trimmed;
        if (/\/(edit|view|preview|template\/preview)([\?#].*)?$/i.test(trimmed)) {
            return trimmed.replace(/\/(edit|view|preview|template\/preview)([\?#].*)?$/i, '/copy');
        }
        if (/\/d\/[a-zA-Z0-9_-]+\/?$/i.test(trimmed)) {
            return trimmed.replace(/\/?$/, '/copy');
        }
        return trimmed;
    },

    getGoogleEmbedUrl(url) {
        const safe = this.sanitizeDriveUrl ? this.sanitizeDriveUrl(url) : (url && typeof url === 'string' ? url.trim() : '');
        if (!safe || !/^https:\/\/(docs|drive)\.google\.com\//i.test(safe)) {
            return { embedUrl: '', isFolder: false, openUrl: '' };
        }
        if (/\/folders\//i.test(safe)) {
            return { embedUrl: '', isFolder: true, openUrl: safe };
        }
        if (this.isDocsEditorUrl(safe)) {
            return { embedUrl: this.getGoogleViewUrl(safe), isFolder: false, openUrl: safe };
        }
        const fileMatch = safe.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i)
            || safe.match(/drive\.google\.com\/open\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
        if (fileMatch && fileMatch[1]) {
            return { embedUrl: `https://drive.google.com/file/d/${fileMatch[1]}/preview`, isFolder: false, openUrl: safe };
        }
        return { embedUrl: '', isFolder: false, openUrl: safe };
    },

    getGooglePdfExportUrl(url) {
        const safe = this.sanitizeDriveUrl ? this.sanitizeDriveUrl(url) : (url && typeof url === 'string' ? url.trim() : '');
        if (!safe || !this.isDocsEditorUrl(safe)) return '';
        if (/\/export\?format=pdf/i.test(safe)) return safe;
        if (/\/(edit|view|preview|copy|template\/preview)([\?#].*)?$/i.test(safe)) {
            return safe.replace(/\/(edit|view|preview|template\/preview)([\?#].*)?$/i, '/export?format=pdf');
        }
        if (/\/d\/[a-zA-Z0-9_-]+\/?$/i.test(safe)) {
            return safe.replace(/\/?$/, '/export?format=pdf');
        }
        return '';
    },

    renderTeacherPdfBtnHtml(url, compact = false) {
        if (!state?.user?.admin) return '';
        const pdfUrl = this.getGooglePdfExportUrl(url);
        if (!pdfUrl) return '';
        if (compact) {
            return `<a href="${this.escapeAttr(pdfUrl)}" target="_blank" rel="noopener noreferrer" title="Descargar copia PDF congelada (no editable por alumnos)" class="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2 py-1 text-[10px] bg-emerald-950/50 text-emerald-300 border border-emerald-500/40 rounded hover:bg-emerald-500 hover:text-black transition-colors font-mono font-bold">⬇️ PDF</a>`;
        }
        return `<a href="${this.escapeAttr(pdfUrl)}" target="_blank" rel="noopener noreferrer" title="Descargar copia PDF congelada (no editable por alumnos)" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-emerald-950/50 text-emerald-300 border border-emerald-500/40 rounded hover:bg-emerald-500 hover:text-black transition-colors font-mono font-bold shrink-0"><span>⬇️ PDF</span></a>`;
    },

    getDeliverableTemplateUrl(docKey) {
        if (!docKey) return '';
        const schedMap = (typeof state !== 'undefined' && state.data?.config?.deliverableSchedule) ? state.data.config.deliverableSchedule : {};
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const templates = typeof OFFICIAL_DOC_TEMPLATES !== 'undefined' ? OFFICIAL_DOC_TEMPLATES : {};

        let candidateKeys = [docKey];
        if (docKey === 'DOC_10_HOJA_TALLER') candidateKeys = ['DOC_10_HOJA_TALLER', 'hoja_taller_fyq'];
        else if (docKey === 'hoja_taller_fyq') candidateKeys = ['hoja_taller_fyq', 'DOC_10_HOJA_TALLER'];

        // 1. Revisar si el entregable o su alias tiene override explícito o fue limpiado (clearedGuide)
        const isSafeTplDriveUrl = (u) => {
            const clean = String(u || '').trim();
            if (!clean) return false;
            return typeof GOOGLE_DRIVE_REGEX !== 'undefined'
                ? GOOGLE_DRIVE_REGEX.test(clean)
                : /^https:\/\/(docs|drive)\.google\.com\//i.test(clean);
        };
        for (const k of candidateKeys) {
            const s = schedMap[k];
            if (s && s.guideDocUrl && String(s.guideDocUrl).trim()) {
                const cand = String(s.guideDocUrl).trim();
                return isSafeTplDriveUrl(cand) ? cand : '';
            }
            if (s && s.clearedGuide === true && (k === docKey || k === 'hoja_taller_fyq')) {
                return '';
            }
        }

        // 2. Fallback a defaultGuideDocUrl en DELIVERABLES_DEF
        for (const k of candidateKeys) {
            const def = defs.find(d => d.key === k);
            if (def && def.defaultGuideDocUrl && String(def.defaultGuideDocUrl).trim()) {
                const cand = String(def.defaultGuideDocUrl).trim();
                return isSafeTplDriveUrl(cand) ? cand : '';
            }
        }

        // 3. Fallback a OFFICIAL_DOC_TEMPLATES
        for (const k of candidateKeys) {
            if (templates[k] && templates[k].copyUrl && String(templates[k].copyUrl).trim()) {
                const cand = String(templates[k].copyUrl).trim();
                return isSafeTplDriveUrl(cand) ? cand : '';
            }
        }

        return '';
    },

    getDeliverableRubricUrl(docKey) {
        if (!docKey) return '';
        const schedMap = (typeof state !== 'undefined' && state.data?.config?.deliverableSchedule) ? state.data.config.deliverableSchedule : {};
        const raw = schedMap[docKey]?.rubricUrl ? String(schedMap[docKey].rubricUrl).trim() : '';
        if (!raw) return '';
        const isValid = typeof GOOGLE_DRIVE_REGEX !== 'undefined'
            ? GOOGLE_DRIVE_REGEX.test(raw)
            : /^https:\/\/(docs|drive)\.google\.com\//i.test(raw);
        return isValid ? raw : '';
    },

    getSubjectRubricUrl(subject) {
        if (!subject) return '';
        const map = (typeof state !== 'undefined' && state.data?.config?.subjectRubrics) ? state.data.config.subjectRubrics : {};
        const raw = map[subject] ? String(map[subject]).trim() : '';
        if (!raw) return '';
        const isValid = typeof GOOGLE_DRIVE_REGEX !== 'undefined'
            ? GOOGLE_DRIVE_REGEX.test(raw)
            : /^https:\/\/(docs|drive)\.google\.com\//i.test(raw);
        return isValid ? raw : '';
    },

    renderDocTemplateBtn(docKey, customLabel = null) {
        const tplUrl = this.getDeliverableTemplateUrl(docKey);
        if (!tplUrl) return '';

        if (this.isDocsEditorUrl(tplUrl)) {
            const viewUrl = this.sanitizeDriveUrl(this.getGoogleViewUrl(tplUrl));
            const copyUrl = this.sanitizeDriveUrl(this.getGoogleCopyUrl(tplUrl));
            if (!viewUrl && !copyUrl) return '';
            const viewLabel = this.escapeHTML(customLabel || 'Ver Plantilla Oficial');
            const docIco = typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : '';
            const copyIco = typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4') : '';

            return `
            <div class="inline-flex flex-wrap items-center gap-2">
                ${viewUrl ? `<a href="${viewUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-1 min-h-[44px] bg-slate-900 border border-slate-700 hover:border-cyan-400 text-cyan-300 hover:text-white px-3.5 py-2 text-xs font-bold uppercase transition-all shadow-sm group rounded">
                    ${customLabel ? '' : docIco}<span>${viewLabel}</span>
                    <span class="text-xs text-cyan-400 font-mono group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">↗</span>
                </a>` : ''}
                ${copyUrl ? `<a href="${copyUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-1 min-h-[44px] bg-cyan-950/60 border border-mars-cyan/70 hover:bg-mars-cyan hover:text-black text-mars-cyan px-3.5 py-2 text-xs font-black uppercase transition-all shadow-sm group rounded">
                    ${copyIco}<span>Hacer Copia en Drive</span>
                    <span class="text-xs font-mono group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">↗</span>
                </a>` : ''}
            </div>
            `;
        }

        const safeTplUrl = this.sanitizeDriveUrl(tplUrl);
        if (!safeTplUrl) return '';
        const singleLabel = this.escapeHTML(customLabel || 'Abrir Plantilla en Drive');
        const singleIco = typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : '';
        return `
            <div class="inline-flex items-center">
                <a href="${safeTplUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-2 min-h-[44px] bg-slate-900 border border-slate-700 hover:border-cyan-400 text-cyan-300 hover:text-white px-4 py-2 text-xs font-bold uppercase transition-all shadow-sm group rounded">
                    ${customLabel ? '' : singleIco}<span>${singleLabel}</span>
                    <span class="text-xs text-cyan-400 font-mono group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">↗</span>
                </a>
            </div>
        `;
    },

    initEventDelegation() {
        if (this._delegationAttached) return;
        const vp = document.getElementById('viewport');
        if (!vp) {
            console.warn('[UI] #viewport no encontrado para delegación.');
            return;
        }

        vp.addEventListener('click', (e) => {
            const actionEl = e.target.closest('[data-action]');
            if (!actionEl) return;
            const action = actionEl.getAttribute('data-action');
            const rawPayload = actionEl.getAttribute('data-payload');
            let payload = null;
            if (rawPayload !== null && rawPayload !== undefined) {
                try {
                    payload = JSON.parse(rawPayload);
                } catch {
                    payload = rawPayload;
                }
            }
            if (typeof this[action] === 'function') {
                this[action](payload, actionEl, e);
            } else if (typeof window[action] === 'function') {
                window[action](payload, actionEl, e);
            }
        });

        vp.addEventListener('change', (e) => {
            const changeEl = e.target.closest('[data-change]');
            if (!changeEl) return;
            const handler = changeEl.dataset.change || changeEl.getAttribute('data-change');
            const val = changeEl.type === 'checkbox' ? changeEl.checked : changeEl.value;
            if (typeof this[handler] === 'function') {
                this[handler](val, changeEl.dataset.extra, changeEl, e);
            }
        });

        this._delegationAttached = true;
    },

    escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/[\u200B-\u200D\uFEFF]/g, '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    escapeAttr(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/[\u200B-\u200D\uFEFF]/g, '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    },

    escapeJsArg(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/[\u200B-\u200D\uFEFF]/g, '')
            .replace(/\\/g, '\\\\')
            .replace(/'/g, '\\x27')
            .replace(/"/g, '\\x22')
            .replace(/`/g, '\\x60')
            .replace(/</g, '\\x3c')
            .replace(/>/g, '\\x3e')
            .replace(/&/g, '\\x26')
            .replace(/\r/g, '\\r')
            .replace(/\n/g, '\\n')
            .replace(/\u2028/g, '\\u2028')
            .replace(/\u2029/g, '\\u2029');
    },

    safeHref(url) {
        if (!url) return '#';
        const clean = String(url).replace(/[\x00-\x20\u200B-\u200D\uFEFF]+/g, '').trim();
        if (/^(https?:\/\/|\/api\/media\/)/i.test(clean)) {
            return this.escapeAttr(clean);
        }
        return '#';
    },

    escapeCSVCell(val) {
        let s = String(val === null || val === undefined ? '' : val).replace(/[\r\n]+/g, ' ').trim();
        if (/^[=+\-@\t\r]/.test(s)) {
            s = `'${s}`;
        }
        return `"${s.replace(/"/g, '""')}"`;
    },

    escapeTSVCell(val) {
        let s = String(val === null || val === undefined ? '' : val).replace(/[\t\r\n]+/g, ' ').trim();
        if (/^[=+\-@]/.test(s)) {
            s = `'${s}`;
        }
        return s;
    },

    cleanInput(str) {
        if (str === null || str === undefined) return '';
        return String(str).replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    },

    isTemplateDriveUrl(url) {
        const clean = this.cleanInput(url);
        if (!clean) return { isTemplate: false };
        if (/\/copy(?:[/?#]|$)/i.test(clean) || /\/template\/preview(?:[/?#]|$)/i.test(clean)) {
            return {
                isTemplate: true,
                reason: 'Has pegado el enlace de clonación (/copy) o vista previa de la plantilla oficial. Haz primero una copia en tu Google Drive y pega el enlace de tu propio documento.'
            };
        }
        const matchId = clean.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || clean.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
        if (matchId && matchId[1]) {
            const docId = matchId[1];
            const templateIds = new Set();
            if (typeof OFFICIAL_DOC_TEMPLATES !== 'undefined') {
                Object.values(OFFICIAL_DOC_TEMPLATES).forEach(t => {
                    const u = t?.copyUrl || t?.url || '';
                    const m = u.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
                    if (m && m[1]) templateIds.add(m[1]);
                });
            }
            if (typeof DELIVERABLES_DEF !== 'undefined') {
                DELIVERABLES_DEF.forEach(d => {
                    const u = d?.defaultGuideDocUrl || '';
                    const m = u.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
                    if (m && m[1]) templateIds.add(m[1]);
                });
            }
            const tplMap = state.data?.config?.deliverableTemplates || {};
            Object.values(tplMap).forEach(u => {
                if (typeof u === 'string') {
                    const m = u.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || u.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
                    if (m && m[1]) templateIds.add(m[1]);
                }
            });
            const schedMap = state.data?.config?.deliverableSchedule || {};
            Object.values(schedMap).forEach(entry => {
                const u = (typeof entry === 'string') ? entry : (entry?.guideDocUrl || entry?.templateUrl || '');
                if (typeof u === 'string' && u) {
                    const m = u.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || u.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
                    if (m && m[1]) templateIds.add(m[1]);
                }
            });
            if (templateIds.has(docId)) {
                return {
                    isTemplate: true,
                    reason: 'Ese enlace apunta a la plantilla oficial original del profesorado, no a vuestra copia rellenada. Pulsa primero [📋 Hacer Copia en Drive] y pega la URL de vuestro documento.'
                };
            }
        }
        return { isTemplate: false };
    },

    getDeptDisplayName(roleKey) {
        const k = String(roleKey || '').toUpperCase().trim();
        const map = {
            'CEO': 'Dirección General (CEO)',
            'TECNICO': 'Dpto. Técnico (I+D)',
            'FINANZAS': 'Dpto. Financiero',
            'MARKETING': 'Dpto. Marketing',
            'OPERACIONES_IA': 'Dpto. Operaciones e IA',
            'OPERACIONES': 'Dpto. Operaciones e IA',
            'AUXILIAR': 'Socio Auxiliar'
        };
        return map[k] || (k ? k.replace(/_/g, ' ') : 'General');
    },

    getActorRoleLabel(co = null) {
        const raw = String(state.user?.role || '').toUpperCase();
        const eff = String(this.getEffectiveRole(co) || raw).toUpperCase();
        if (!raw) return eff || 'CEO';
        return (raw !== eff) ? `${raw} (${eff})` : eff;
    },

    validateStudentDriveUrl(rawUrl, inputEl = null, opts = {}) {
        const { required = true, label = 'el documento' } = opts;
        const clean = this.cleanInput(rawUrl);
        if (!clean) {
            if (!required) return { valid: true, url: '' };
            if (inputEl && this.highlightInvalidField) this.highlightInvalidField('', inputEl);
            this.notify(`Debes indicar el enlace válido de Google Drive / Docs para ${label}.`, 'warning');
            return { valid: false, url: '' };
        }
        if (typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(clean)) {
            if (inputEl && this.highlightInvalidField) this.highlightInvalidField(clean, inputEl);
            this.notify(`El enlace de ${label} debe ser una URL válida de Google Drive o Google Docs.`, 'error');
            return { valid: false, url: clean };
        }
        const tplCheck = this.isTemplateDriveUrl ? this.isTemplateDriveUrl(clean) : { isTemplate: false };
        if (tplCheck.isTemplate) {
            if (inputEl && this.highlightInvalidField) this.highlightInvalidField(clean, inputEl);
            this.notify(`⚠️ ${tplCheck.reason}`, 'error');
            return { valid: false, url: clean };
        }
        return { valid: true, url: clean };
    },

    testDriveInputUrl(inputId) {
        const el = document.getElementById(inputId);
        const u = el ? this.cleanInput(el.value) : '';
        if (!u) return this.notify('Pega primero tu enlace arriba para probarlo.', 'warning');
        if (typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(u)) {
            if (el && this.highlightInvalidField) this.highlightInvalidField(u, el);
            return this.notify('El texto introducido no parece una URL válida de Google Drive / Docs.', 'error');
        }
        const tplCheck = this.isTemplateDriveUrl ? this.isTemplateDriveUrl(u) : { isTemplate: false };
        if (tplCheck.isTemplate) {
            if (el && this.highlightInvalidField) this.highlightInvalidField('', el);
            return this.notify(`⚠️ ${tplCheck.reason}`, 'error');
        }
        window.open(u, '_blank', 'noopener,noreferrer');
    },

    checkDriveInputLive(inputEl) {
        if (!inputEl || typeof document === 'undefined') return false;
        const val = String(inputEl.value || '').trim();
        const container = inputEl.closest('div')?.parentElement || inputEl.parentElement;
        const existingPermFb = container ? container.querySelector('[data-drive-perm-feedback="1"]') : null;
        if (existingPermFb) existingPermFb.remove();
        const existingWarn = container ? container.querySelector('[data-drive-live-warn="1"]') : null;
        const tplCheck = (val && val.includes('google.com') && typeof this.isTemplateDriveUrl === 'function')
            ? this.isTemplateDriveUrl(val)
            : { isTemplate: false };
        const isFolderUrl = Boolean(val && /google\.com/i.test(val) && /\/folders\/[a-zA-Z0-9_-]+/i.test(val));

        if (tplCheck.isTemplate) {
            inputEl.classList.remove('border-amber-400', 'ring-amber-400');
            inputEl.classList.add('border-mars-magenta/60', 'ring-1', 'ring-mars-magenta');
            if (existingWarn) existingWarn.remove();
            if (container) {
                const warn = document.createElement('p');
                warn.setAttribute('data-drive-live-warn', '1');
                warn.className = 'text-xs text-red-300 bg-red-950/60 border border-mars-magenta/60 px-2.5 py-1.5 rounded mt-1 font-sans';
                warn.textContent = '⚠️ Estás pegando la plantilla original (/copy). Haz primero tu copia en Google Drive y pega el enlace de tu documento.';
                const anchorDiv = inputEl.closest('div') || inputEl;
                anchorDiv.insertAdjacentElement('afterend', warn);
            }
            return true;
        }
        if (isFolderUrl) {
            inputEl.classList.remove('border-mars-magenta/60', 'ring-mars-magenta');
            inputEl.classList.add('border-amber-400', 'ring-1', 'ring-amber-400');
            if (existingWarn) existingWarn.remove();
            if (container) {
                const warn = document.createElement('p');
                warn.setAttribute('data-drive-live-warn', '1');
                warn.className = 'text-xs text-amber-200 bg-amber-950/60 border border-amber-500/60 px-2.5 py-1.5 rounded mt-1 font-sans';
                warn.textContent = '⚠️ Has pegado una carpeta de Drive (/folders/): recuerda que el visor del profesor y la copia PDF requieren un documento individual (Google Docs, Sheets o Slides).';
                const anchorDiv = inputEl.closest('div') || inputEl;
                anchorDiv.insertAdjacentElement('afterend', warn);
            }
            return false;
        }
        inputEl.classList.remove('border-mars-magenta/60', 'ring-1', 'ring-mars-magenta', 'border-amber-400', 'ring-amber-400');
        if (existingWarn) existingWarn.remove();
        return false;
    },

    renderDriveTestBtnHtml(inputId, permCheckId = null) {
        const safeArg = this.escapeJsArg(inputId);
        const btn = `<div class="flex flex-wrap sm:flex-nowrap items-center gap-1.5 shrink-0"><button type="button" onclick="ui.checkDriveInputPermissionsBtn('${safeArg}', this)" class="min-h-[44px] px-3 py-2 bg-cyan-950/60 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-mono font-bold uppercase rounded shrink-0 transition-colors" title="Comprobar si se puede abrir con cuenta de Fomento">🛡️ Comprobar</button><button type="button" onclick="ui.testDriveInputUrl('${safeArg}')" class="min-h-[44px] px-3 py-2 bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan text-xs font-mono font-bold uppercase rounded shrink-0 transition-colors">🔗 Probar enlace ↗</button></div>`;
        if (!permCheckId) return btn;
        return {
            btn,
            checkbox: `
            <label class="mars-checkbox-label flex items-start gap-2.5 cursor-pointer p-2.5 bg-black/50 border border-slate-800 rounded min-h-[44px]">
                <input type="checkbox" id="${this.escapeHTML(permCheckId)}" class="mars-touch-input">
                <span class="mars-checkbox-visual mt-0.5"></span>
                <span class="text-xs text-slate-200 font-sans">Confirmo que en Google Drive he marcado <strong>«Fomento centros de enseñanza (Lector)»</strong> para que el equipo y el profesor puedan abrirlo.</span>
            </label>`
        };
    },

    describeDriveAccessStatus(res) {
        const status = String(res?.status || 'UNAVAILABLE').toUpperCase();
        const perm = String(res?.perm || '').toUpperCase();
        if (status === 'OK_DOMAIN') {
            if (perm === 'EDIT') {
                return {
                    tone: 'amber',
                    icon: '🟡',
                    badgeText: 'Fomento · Editor',
                    detailText: 'Se puede abrir en Fomento, pero está como Editor. Consejo: cámbialo a «Lector» para evitar borrados accidentales.'
                };
            }
            return {
                tone: 'green',
                icon: '🟢',
                badgeText: perm === 'COMMENT' ? 'Fomento · Comentador' : 'Fomento · Lector',
                detailText: 'Permiso verificado: el equipo y el profesorado pueden abrirlo.'
            };
        }
        if (status === 'PUBLIC_TOO_OPEN') {
            return {
                tone: 'amber',
                icon: '🟡',
                badgeText: 'Abierto con enlace',
                detailText: 'Se puede abrir, aunque está abierto fuera de Fomento. Se recomienda «Fomento centros de enseñanza (Lector)».'
            };
        }
        if (status === 'RESTRICTED') {
            return {
                tone: 'red',
                icon: '🔴',
                badgeText: 'Restringido (cerrado)',
                detailText: 'El documento está cerrado. En Google Drive pulsa Compartir ➔ Acceso general ➔ «Fomento centros de enseñanza (Lector)» y vuelve a intentarlo.'
            };
        }
        if (status === 'TRASHED') {
            return {
                tone: 'red',
                icon: '🔴',
                badgeText: 'En la papelera',
                detailText: 'Este archivo está en la papelera de Google Drive. Restáuralo o pega el enlace correcto.'
            };
        }
        if (status === 'NOT_FOUND') {
            return {
                tone: 'red',
                icon: '🔴',
                badgeText: 'No encontrado',
                detailText: 'Google Drive indica que este documento no existe. Revisa que hayas copiado el enlace completo.'
            };
        }
        if (status === 'IS_FOLDER') {
            return {
                tone: 'red',
                icon: '🔴',
                badgeText: 'Es una carpeta',
                detailText: 'Has pegado una carpeta (/folders/). Pega el enlace de un documento individual (Docs, Sheets o Slides).'
            };
        }
        if (status === 'INVALID_URL') {
            return {
                tone: 'red',
                icon: '🔴',
                badgeText: 'Enlace no válido',
                detailText: 'Pega un enlace válido de un documento de Google Drive o Google Docs.'
            };
        }
        if (status === 'DISABLED') {
            return {
                tone: 'slate',
                icon: '⚪',
                badgeText: 'Comprobación manual',
                detailText: 'La verificación automática no está activa ahora; usa «Probar enlace» y confirma que marcaste Fomento (Lector).'
            };
        }
        return {
            tone: 'slate',
            icon: '⚪',
            badgeText: 'Sin respuesta de Google',
            detailText: 'Google Drive tardó en responder; puedes enviar igualmente si ya marcaste «Fomento centros de enseñanza (Lector)».'
        };
    },

    renderInlineDriveCheckFeedback(inputEl, info) {
        if (!inputEl || typeof document === 'undefined' || !info) return;
        const container = inputEl.closest('div')?.parentElement || inputEl.parentElement;
        if (!container || typeof container.querySelector !== 'function') return;
        const prev = container.querySelector('[data-drive-perm-feedback="1"]');
        if (prev && typeof prev.remove === 'function') prev.remove();

        const toneCls = info.tone === 'green'
            ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'
            : (info.tone === 'amber'
                ? 'bg-amber-950/60 border-amber-500/60 text-amber-200'
                : (info.tone === 'red'
                    ? 'bg-red-950/60 border-mars-magenta/60 text-red-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'));
        const box = document.createElement('div');
        if (typeof box.setAttribute === 'function') box.setAttribute('data-drive-perm-feedback', '1');
        box.className = `text-xs border px-2.5 py-2 rounded mt-1.5 font-sans leading-snug ${toneCls}`;
        const strong = document.createElement('strong');
        strong.textContent = `${info.icon} ${info.badgeText}: `;
        box.appendChild(strong);
        if (typeof document.createTextNode === 'function') {
            box.appendChild(document.createTextNode(info.detailText));
        } else {
            box.textContent = `${info.icon} ${info.badgeText}: ${info.detailText}`;
        }
        const anchorDiv = inputEl.closest('div') || inputEl;
        if (typeof anchorDiv.insertAdjacentElement === 'function') {
            anchorDiv.insertAdjacentElement('afterend', box);
        } else if (typeof container.appendChild === 'function') {
            container.appendChild(box);
        }
    },

    async checkDriveAccessRemote(rawUrl, opts = {}) {
        const clean = this.cleanInput ? this.cleanInput(rawUrl) : String(rawUrl || '').trim();
        if (!clean) {
            return { ok: true, verifierActive: false, status: 'EMPTY', access: '', perm: '', isEditableWarning: false, allowSubmit: false };
        }
        if (typeof fetch !== 'function') {
            return { ok: true, verifierActive: false, status: 'DISABLED', access: '', perm: '', isEditableWarning: false, allowSubmit: true };
        }
        if (!this._driveAccessClientCache) this._driveAccessClientCache = new Map();
        if (!this._lastRestrictedUrls) this._lastRestrictedUrls = new Set();

        const force = Boolean(opts.force || this._lastRestrictedUrls.has(clean));
        if (!force) {
            const cached = this._driveAccessClientCache.get(clean);
            if (cached && (Date.now() - cached.ts) < 20000) {
                return { ...cached.data, cached: true };
            }
        }

        const authToken = (typeof state !== 'undefined' && state.user?.authToken)
            || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '')
            || '';
        let timerId = null;
        const controller = (typeof AbortController === 'function') ? new AbortController() : null;
        if (controller) {
            timerId = setTimeout(() => { try { controller.abort(); } catch (_) {} }, 4500);
        }
        try {
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/drive/check-access', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(authToken ? { 'X-Marsket-Auth': authToken } : {})
                },
                body: JSON.stringify({ url: clean, force }),
                ...(controller ? { signal: controller.signal } : {})
            });
            if (!res || !res.ok) {
                return { ok: true, verifierActive: true, status: 'UNAVAILABLE', access: '', perm: '', isEditableWarning: false, allowSubmit: true };
            }
            const data = await res.json().catch(() => null);
            if (!data || typeof data !== 'object' || !data.status) {
                return { ok: true, verifierActive: true, status: 'UNAVAILABLE', access: '', perm: '', isEditableWarning: false, allowSubmit: true };
            }
            const normalized = {
                ok: true,
                verifierActive: Boolean(data.verifierActive),
                status: String(data.status).toUpperCase(),
                access: String(data.access || '').toUpperCase(),
                perm: String(data.perm || '').toUpperCase(),
                isEditableWarning: Boolean(data.isEditableWarning),
                allowSubmit: data.allowSubmit !== false,
                cached: Boolean(data.cached),
                rateLimited: Boolean(data.rateLimited)
            };
            if (!normalized.allowSubmit) {
                this._lastRestrictedUrls.add(clean);
                this._driveAccessClientCache.delete(clean);
            } else {
                this._lastRestrictedUrls.delete(clean);
                if (normalized.status === 'OK_DOMAIN' || normalized.status === 'PUBLIC_TOO_OPEN') {
                    this._driveAccessClientCache.set(clean, { ts: Date.now(), data: normalized });
                }
            }
            return normalized;
        } catch (_) {
            return { ok: true, verifierActive: true, status: 'UNAVAILABLE', access: '', perm: '', isEditableWarning: false, allowSubmit: true };
        } finally {
            if (timerId !== null) clearTimeout(timerId);
        }
    },

    async checkDriveInputPermissionsBtn(inputId, btnEl = null) {
        const el = document.getElementById(inputId);
        const check = this.validateStudentDriveUrl(el ? el.value : '', el, { required: true, label: 'este documento' });
        if (!check.valid) return null;
        const prevTxt = btnEl ? btnEl.textContent : '';
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.textContent = '⏳...';
        }
        try {
            const res = await this.checkDriveAccessRemote(check.url, { force: true });
            const info = this.describeDriveAccessStatus(res);
            this.renderInlineDriveCheckFeedback(el, info);
            const notifyType = info.tone === 'green' ? 'success' : (info.tone === 'amber' ? 'warning' : (info.tone === 'red' ? 'error' : 'info'));
            this.notify(`${info.icon} ${info.badgeText}: ${info.detailText}`, notifyType);
            return res;
        } finally {
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.textContent = prevTxt || '🛡️ Comprobar';
            }
        }
    },

    runWithDriveAccessGate(rawUrl, inputEl, opts = {}, onAllowed) {
        const clean = this.cleanInput ? this.cleanInput(rawUrl) : String(rawUrl || '').trim();
        if (!clean || typeof fetch !== 'function') {
            return typeof onAllowed === 'function'
                ? onAllowed({ ok: true, verifierActive: false, status: 'SKIPPED', allowSubmit: true })
                : undefined;
        }
        if (!this._driveGateInFlight) this._driveGateInFlight = new Set();
        const gateKey = String(opts.gateKey || clean);
        if (this._driveGateInFlight.has(gateKey)) return null;

        const submitBtn = opts.submitBtnEl || (opts.submitBtnId ? document.getElementById(opts.submitBtnId) : null);
        const prevBtnText = submitBtn ? submitBtn.textContent : '';
        const prevBtnDisabled = submitBtn ? Boolean(submitBtn.disabled) : false;

        this._driveGateInFlight.add(gateKey);
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = '⏳ Comprobando Drive...';
        }

        return (async () => {
            let checkRes = null;
            try {
                checkRes = await this.checkDriveAccessRemote(clean, { force: Boolean(opts.force) });
            } finally {
                this._driveGateInFlight.delete(gateKey);
                if (submitBtn) {
                    submitBtn.disabled = prevBtnDisabled;
                    submitBtn.textContent = prevBtnText;
                }
            }
            const info = this.describeDriveAccessStatus(checkRes);
            if (checkRes && checkRes.allowSubmit === false) {
                if (inputEl && this.highlightInvalidField) this.highlightInvalidField('', inputEl);
                this.renderInlineDriveCheckFeedback(inputEl, info);
                this.notify(`${info.icon} ${info.badgeText}: ${info.detailText}`, 'error');
                return null;
            }
            if (checkRes && (checkRes.isEditableWarning || checkRes.status === 'PUBLIC_TOO_OPEN')) {
                this.renderInlineDriveCheckFeedback(inputEl, info);
                this.notify(`${info.icon} ${info.detailText}`, 'warning');
            } else if (checkRes && checkRes.status === 'UNAVAILABLE' && opts.silentUnavailable !== true) {
                this.notify(`${info.icon} ${info.detailText}`, 'info');
            }
            return typeof onAllowed === 'function' ? await onAllowed(checkRes) : checkRes;
        })();
    },

    requireDrivePermCheck(permCheckId) {
        const el = permCheckId ? document.getElementById(permCheckId) : null;
        if (el && !el.checked) {
            const target = (el.closest && el.closest('label')) ? el.closest('label') : el;
            if (target && target.classList) {
                target.classList.add('ring-2', 'ring-amber-400', 'rounded');
                setTimeout(() => target.classList.remove('ring-2', 'ring-amber-400', 'rounded'), 2200);
            }
            if (target && typeof target.scrollIntoView === 'function') {
                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            if (typeof el.focus === 'function') el.focus();
            this.notify("Marca la casilla confirmando que el documento tiene acceso «Fomento centros de enseñanza (Lector)».", "warning");
            return false;
        }
        return true;
    },

    acquireActionLock(key, ms = 1200) {
        this._actionLocks = this._actionLocks || {};
        if (this._inFlightLocks instanceof Set && this._inFlightLocks.has(key)) {
            return false;
        }
        const now = Date.now();
        if (this._actionLocks[key] && (now - this._actionLocks[key]) < ms) {
            return false;
        }
        this._actionLocks[key] = now;
        return true;
    },

    releaseActionLock(key) {
        if (this._actionLocks && key) delete this._actionLocks[key];
        if (this._inFlightLocks instanceof Set && key) this._inFlightLocks.delete(key);
    },

    async withActionLock(key, fn, { cooldownMs = 400, btnEl = null } = {}) {
        if (typeof fn !== 'function') return undefined;
        if (!(this._inFlightLocks instanceof Set)) this._inFlightLocks = new Set();
        this._actionLocks = this._actionLocks || {};
        if (this._inFlightLocks.has(key)) return undefined;
        const now = Date.now();
        if (cooldownMs > 0 && this._actionLocks[key] && (now - this._actionLocks[key]) < cooldownMs) {
            return undefined;
        }
        this._inFlightLocks.add(key);
        this._actionLocks[key] = now;
        const prevDisabled = btnEl ? Boolean(btnEl.disabled) : false;
        if (btnEl) {
            try {
                btnEl.disabled = true;
                if (typeof btnEl.setAttribute === 'function') btnEl.setAttribute('aria-busy', 'true');
            } catch (_) {}
        }
        try {
            return await fn();
        } finally {
            this._inFlightLocks.delete(key);
            this._actionLocks[key] = Date.now();
            if (btnEl) {
                try {
                    btnEl.disabled = prevDisabled;
                    if (typeof btnEl.removeAttribute === 'function') btnEl.removeAttribute('aria-busy');
                } catch (_) {}
            }
        }
    },

    showSwUpdateNotice() {
        if (this._swUpdateNoticeShown) return;
        this._swUpdateNoticeShown = true;
        if (typeof document === 'undefined') return;
        let container = document.getElementById('hud-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'hud-toast-container';
            container.className = 'fixed right-3 left-3 sm:right-4 sm:left-auto sm:w-96 z-[70] flex flex-col gap-2 pointer-events-none';
            container.setAttribute('role', 'status');
            container.setAttribute('aria-live', 'polite');
            document.body.appendChild(container);
        }
        const existing = container.querySelector('[data-sw-update="1"]');
        if (existing) existing.remove();
        const toast = document.createElement('div');
        toast.setAttribute('data-sw-update', '1');
        toast.setAttribute('data-toast-msg', 'Nueva versión disponible');
        toast.className = 'pointer-events-auto terminal-border border-l-4 border-mars-cyan bg-slate-950/95 text-mars-cyan shadow-[0_0_15px_rgba(0,240,255,0.25)] p-3.5 text-xs font-mono flex items-center justify-between gap-2 animate-in fade-in duration-200';
        toast.innerHTML = `
            <span class="text-white leading-snug flex-1">Nueva versión lista. Recarga cuando termines.</span>
            <button type="button" onclick="ui.reloadForSwUpdate()" class="min-h-[44px] px-3 py-1.5 bg-mars-cyan text-black hover:bg-white font-black uppercase text-xs whitespace-nowrap shrink-0">Recargar</button>
        `;
        container.appendChild(toast);
    },

    reloadForSwUpdate() {
        this._swUpdateNoticeShown = false;
        if (typeof window !== 'undefined' && window.location && typeof window.location.reload === 'function') {
            window.location.reload();
        }
    },

    toast(message, tone = 'info', duration = 4000) {
        return this.notify(message, tone, duration);
    },

    showToast(message, tone = 'info', duration = 4000) {
        return this.notify(message, tone, duration);
    },

    renderAll() {
        return this.render();
    },

    notify(message, type = 'info', duration = 5000) {
        const cleanMsg = String(message || '').replace(/[\u200B-\u200D\uFEFF]/g, '');
        let tone = type;
        if (type === 'info') {
            if (cleanMsg.startsWith('❌') || cleanMsg.startsWith('🚨') || cleanMsg.includes('ALERTA LOPD') || cleanMsg.toLowerCase().includes('error') || cleanMsg.toLowerCase().includes('incorrecto') || cleanMsg.toLowerCase().includes('insuficientes') || cleanMsg.toLowerCase().includes('denegad') || cleanMsg.toLowerCase().includes('rechazad')) {
                tone = 'error';
            } else if (cleanMsg.startsWith('⚠️') || cleanMsg.startsWith('⏳') || cleanMsg.startsWith('⚠')) {
                tone = 'warning';
            } else if (cleanMsg.startsWith('✅') || cleanMsg.startsWith('✓')) {
                tone = 'success';
            }
        }

        let container = document.getElementById('hud-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'hud-toast-container';
            container.className = 'fixed right-3 left-3 sm:right-4 sm:left-auto sm:w-96 z-[70] flex flex-col gap-2 pointer-events-none';
            container.setAttribute('role', 'status');
            container.setAttribute('aria-live', 'polite');
            document.body.appendChild(container);
        }
        const isCompact = (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth < 640);
        const maxToasts = isCompact ? 2 : 3;
        const dedupPrefixMatch = /^(🔠 Tamaño de (texto|letra)|☀️ Tema|🌙 Tema|Modo Día|Modo Noche|Modo Calma)/i;
        const isPrefToast = dedupPrefixMatch.test(cleanMsg);
        Array.from(container.children).forEach((existing) => {
            const existingMsg = existing.getAttribute ? (existing.getAttribute('data-toast-msg') || '') : '';
            if (existingMsg === cleanMsg || (isPrefToast && existingMsg && dedupPrefixMatch.test(existingMsg) && existingMsg.slice(0, 12) === cleanMsg.slice(0, 12))) {
                existing.remove();
            }
        });
        while (container.children.length >= maxToasts && container.firstElementChild) {
            container.firstElementChild.remove();
        }

        const toast = document.createElement('div');
        toast.setAttribute('data-toast-msg', cleanMsg);
        toast.setAttribute('role', tone === 'error' ? 'alert' : 'status');
        toast.setAttribute('aria-live', tone === 'error' ? 'assertive' : 'polite');
        const borderColors = {
            info: 'border-mars-cyan bg-slate-950/95 text-mars-cyan shadow-[0_0_15px_rgba(0,240,255,0.25)]',
            success: 'border-mars-green bg-slate-950/95 text-mars-green shadow-[0_0_15px_rgba(0,255,102,0.25)]',
            warning: 'border-mars-yellow bg-slate-950/95 text-mars-yellow shadow-[0_0_15px_rgba(255,183,3,0.25)]',
            error: 'border-mars-magenta bg-slate-950/95 text-mars-magenta shadow-[0_0_15px_rgba(255,0,85,0.3)]'
        };
        toast.className = `pointer-events-auto terminal-border border-l-4 ${borderColors[tone] || borderColors.info} p-3.5 text-xs font-mono flex items-start justify-between gap-3 animate-in fade-in duration-200`;
        toast.innerHTML = `
            <div class="leading-relaxed text-white break-words flex-grow">${this.escapeHTML(cleanMsg)}</div>
            <button type="button" aria-label="Cerrar aviso" class="w-11 h-11 min-w-[44px] min-h-[44px] text-slate-300 hover:text-white font-black flex items-center justify-center shrink-0 border border-slate-700 bg-black/60" onclick="this.parentElement.remove()">✕</button>
        `;
        container.appendChild(toast);
        const totalMs = duration || 5000;
        let remainingMs = totalMs;
        let startedAt = Date.now();
        let hideTimer = null;
        const removeToast = () => {
            if (toast && toast.parentElement) toast.remove();
        };
        const scheduleHide = (ms) => {
            if (hideTimer) clearTimeout(hideTimer);
            startedAt = Date.now();
            hideTimer = setTimeout(removeToast, Math.max(1500, ms));
        };
        const pauseHide = () => {
            if (hideTimer) {
                clearTimeout(hideTimer);
                hideTimer = null;
                remainingMs = Math.max(1500, remainingMs - (Date.now() - startedAt));
            }
        };
        const resumeHide = () => {
            if (!hideTimer) scheduleHide(remainingMs);
        };
        if (typeof toast.addEventListener === 'function') {
            toast.addEventListener('mouseenter', pauseHide);
            toast.addEventListener('focusin', pauseHide);
            toast.addEventListener('mouseleave', resumeHide);
            toast.addEventListener('focusout', resumeHide);
        }
        scheduleHide(totalMs);
    },

    confirmAction(title, message, onConfirm, confirmLabel = 'Confirmar Operación', isDanger = false) {
        this._pendingConfirmFn = onConfirm;
        this._pendingConfirmCancelFn = null;
        const btnClass = isDanger
            ? 'bg-mars-magenta text-white hover:bg-white hover:text-mars-magenta border border-mars-magenta'
            : 'bg-mars-cyan text-black hover:bg-white border border-mars-cyan';
        const body = `<p class="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">${this.escapeHTML(message)}</p>`;
        const actions = `<button type="button" onclick="ui.executeConfirmAction()" class="${btnClass} w-full sm:w-auto px-5 py-2.5 text-xs font-black uppercase tracking-widest transition-all min-h-[44px]">${this.escapeHTML(confirmLabel)}</button>`;
        this.showModal(title, body, actions);
    },

    executeConfirmAction() {
        const fn = this._pendingConfirmFn;
        this._pendingConfirmFn = null;
        this._pendingConfirmCancelFn = null;
        this.closeModal();
        if (typeof fn === 'function') fn();
    },

    confirmModal(title, message, onConfirm, confirmLabel = 'Confirmar Operación', isDanger = false) {
        return new Promise((resolve) => {
            this.confirmAction(title, message, () => {
                if (typeof onConfirm === 'function') onConfirm();
                resolve(true);
            }, confirmLabel, isDanger);
            this._pendingConfirmCancelFn = () => resolve(false);
        });
    },

    confirmHUD(title, message, onConfirm, confirmLabel = 'Confirmar Operación', isDanger = false) {
        return this.confirmModal(title, message, onConfirm, confirmLabel, isDanger);
    },

    renderLogin() {
        this.current = 'login';
        if (typeof this.setOfflineContainment === 'function') this.setOfflineContainment(false);
        this.render();
    },

    setOfflineContainment(isOffline) {
        const overlay = document.getElementById('hud-offline-containment');
        const loginScreen = document.getElementById('login-screen');
        const mainContainer = document.getElementById('app-container');
        if (!isOffline) {
            this._offlineReadOnlyDismissed = false;
        }
        if (loginScreen) {
            loginScreen.removeAttribute('inert');
            loginScreen.classList.remove('pointer-events-none', 'select-none');
        }
        const isLoginActive = !state?.user || this.current === 'login' || (loginScreen && !loginScreen.classList.contains('hidden'));
        const effectiveOffline = Boolean(isOffline && !isLoginActive && !this._offlineReadOnlyDismissed);
        if (!overlay) return;
        if (effectiveOffline) {
            overlay.classList.remove('hidden');
            if (mainContainer) {
                if (typeof mainContainer.setAttribute === 'function') mainContainer.setAttribute('inert', '');
                mainContainer.classList.add('pointer-events-none', 'select-none');
            }
        } else {
            overlay.classList.add('hidden');
            if (mainContainer) {
                if (typeof mainContainer.removeAttribute === 'function') mainContainer.removeAttribute('inert');
                mainContainer.classList.remove('pointer-events-none', 'select-none');
            }
        }
    },

    dismissOfflineContainmentReadOnly() {
        this.setOfflineContainment(false);
        this._offlineReadOnlyDismissed = true;
        if (typeof this.notify === 'function') {
            this.notify('Modo solo lectura sin conexión: podrás consultar tus datos, pero los cambios quedarán bloqueados hasta recuperar internet.', 'warning', 7000);
        }
    },

    getEffectiveRole(co = null) {
        if (typeof state !== 'undefined' && typeof state.getEffectiveRole === 'function') {
            return state.getEffectiveRole(state.user, co);
        }
        return state.user?.role || '';
    },

    isTechEngineeringRole(co = null) {
        if (!state.user || state.user.admin || state.user.isVip || state.user.isStockGuest) return false;
        const targetCo = co || state.data?.companies?.[state.user.coId];
        return this.getEffectiveRole(targetCo) === 'TECNICO';
    },

    isOpsHubRole(co = null) {
        if (!state.user || state.user.admin || state.user.isVip || state.user.isStockGuest) return false;
        const targetCo = co || state.data?.companies?.[state.user.coId];
        const eff = this.getEffectiveRole(targetCo);
        return eff === 'OPERACIONES_IA' || eff === 'OPERACIONES';
    },

    isMarketingHubRole(co = null) {
        if (!state.user || state.user.admin || state.user.isVip || state.user.isStockGuest) return false;
        const targetCo = co || state.data?.companies?.[state.user.coId];
        return this.getEffectiveRole(targetCo) === 'MARKETING';
    },

    setEngineeringSubTab(tab) {
        this.engineeringSubTab = ['market', 'tech_workshop', 'tech'].includes(tab) ? tab : 'tech_workshop';
        this.render();
    },

    setOpsSubTab(tab) {
        this.opsSubTab = ['cart', 'ailog'].includes(tab) ? tab : 'cart';
        this.render();
    },

    setMarketingSubTab(tab) {
        this.mktSubTab = ['brand', 'campaigns'].includes(tab) ? tab : 'brand';
        this.render();
    },

    getDefaultEngineeringSubTab(co) {
        if (!co || !Array.isArray(co.orders)) return 'market';
        const hasTechOrders = co.orders.some(o => o && o.type !== 'MARKETING');
        return hasTechOrders ? 'tech_workshop' : 'market';
    },

    renderAuxParityPill(co) {
        if (!state.user || state.user.admin || state.user.isVip || state.user.isStockGuest) return '';
        if (state.user.role !== 'AUXILIAR') return '';
        const openAuxVotes = (co?.votingMotions || []).filter(m => m && m.status === 'ABIERTA' && (!m.votes || !m.votes['AUXILIAR'])).length;
        const voteBtnHtml = openAuxVotes > 0
            ? `<button type="button" onclick="ui.navigate('resolutions', { subTab: 'decisiones', anchorId: 'resolutions-motions-panel' })" class="min-h-[44px] shrink-0 px-3 py-1.5 rounded bg-mars-yellow text-black hover:bg-white text-xs font-black uppercase transition-colors whitespace-nowrap inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('vote', 'w-4 h-4') : ''}<span>Voto pendiente (${openAuxVotes}) ➔</span></button>`
            : '';
        if (!co?.auxRoleDept) {
            const decBtnHtml = openAuxVotes > 0
                ? voteBtnHtml
                : `<button type="button" onclick="ui.navigate('resolutions', { subTab: 'decisiones' })" class="min-h-[44px] shrink-0 px-3 py-1.5 rounded bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase transition-colors whitespace-nowrap inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('vote', 'w-4 h-4') : ''}<span>Ir a Decisiones ➔</span></button>`;
            return `<div class="mb-3 bg-cyan-950/40 border border-mars-cyan/50 px-3.5 py-2 rounded text-xs text-cyan-200 font-sans flex flex-wrap items-center justify-between gap-2"><span>🤝 <strong>Socio Auxiliar sin departamento asignado todavía</strong> · Puedes votar en Asamblea y pedir al CEO que te vincule a un departamento.</span>${decBtnHtml}</div>`;
        }
        const deptLabel = String(co.auxRoleDept).replace(/_/g, ' ');
        return `<div class="mb-3 bg-cyan-950/50 border border-mars-cyan/60 px-3.5 py-2 rounded text-xs text-cyan-200 font-sans flex flex-wrap items-center justify-between gap-2"><span>🤝 Apoyando a <strong>${this.escapeHTML(deptLabel)}</strong> · Mismos permisos + tu voto propio en Asamblea.</span>${voteBtnHtml}</div>`;
    },

    viewEngineering(vp) {
        if (!vp || !state.user) return;
        const co = state.data?.companies?.[state.user.coId];
        const auxPillEng = this.renderAuxParityPill(co);
        if (auxPillEng) {
            const auxDivEng = document.createElement('div');
            auxDivEng.innerHTML = auxPillEng;
            vp.appendChild(auxDivEng);
        }
        const fallbackSub = this.getDefaultEngineeringSubTab(co);
        const activeSub = ['market', 'tech_workshop', 'tech'].includes(this.engineeringSubTab)
            ? this.engineeringSubTab
            : fallbackSub;
        this.engineeringSubTab = activeSub;

        const effRoleEng = this.getEffectiveRole ? this.getEffectiveRole(co) : (state.user?.role || '');
        const isTechStudent = !state.user?.admin && effRoleEng === 'TECNICO';
        const hasAnyValidOrder = Boolean(co && Array.isArray(co.orders) && co.orders.some(o => o && !['RECHAZADO', 'CANCELADO', 'DENEGADO', 'RECHAZADO_FINANZAS', 'RECHAZADO_DOCENTE'].includes(String(o.status || '').toUpperCase())));

        if (isTechStudent && !hasAnyValidOrder) {
            const firstBuyBanner = document.createElement('div');
            firstBuyBanner.id = 'tech-first-purchase-banner';
            firstBuyBanner.className = 'mb-4 terminal-border bg-mars-pink/15 border border-mars-pink/60 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3';
            firstBuyBanner.innerHTML = `
                <div class="space-y-1 min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded bg-mars-pink text-white">PRIMERA COMPRA OBLIGATORIA</span>
                        <span class="text-xs font-orbitron font-bold text-white uppercase inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''}<span>Elige las piezas y pulsa Carrito</span></span>
                    </div>
                    <p class="text-xs text-slate-200 leading-relaxed">No se gasta ningún €v todavía: Finanzas aprueba primero y Operaciones registra la compra (requisito para el permiso AESA).</p>
                </div>
                ${activeSub !== 'market' ? `
                <button type="button" onclick="ui.setEngineeringSubTab('market')" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black hover:bg-white font-orbitron font-black text-xs uppercase rounded shrink-0 transition-all inline-flex items-center justify-center gap-1.5">
                    ${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''}<span>Ir a la Tienda →</span>
                </button>` : ''}
            `;
            vp.appendChild(firstBuyBanner);
        }

        const curEngPhase = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        const isPhase1Eng = curEngPhase === 'I';
        const subTabs = [
            { id: 'market', icon: 'shopping-cart', labelMobile: '1. Tienda', labelDesktop: '1. SUPER-MARSKET', badgeId: 'badge-market' },
            { id: 'tech_workshop', icon: 'wrench', labelMobile: '2. Taller', labelDesktop: '2. Taller y Hoja', badgeId: 'badge-workshop' },
            { id: 'tech', icon: 'flask', labelMobile: isPhase1Eng ? '3. Vuelos (F2)' : '3. Vuelos', labelDesktop: isPhase1Eng ? '3. Banco de Vuelos (Próximo · Fase II)' : '3. Banco de Vuelos', badgeId: null }
        ];

        const bar = document.createElement('div');
        bar.className = 'mb-5 grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5 sm:gap-2 border-b border-mars-border pb-3';
        bar.setAttribute('role', 'tablist');
        bar.setAttribute('aria-label', 'Submódulos de Ingeniería');
        bar.innerHTML = subTabs.map(t => {
            const isAct = activeSub === t.id;
            const ico = typeof marsIcon === 'function' ? marsIcon(t.icon, 'w-4 h-4') : '';
            return `
            <button type="button" role="tab" aria-selected="${isAct}" onclick="ui.setEngineeringSubTab('${t.id}')"
                class="min-h-[44px] px-2 sm:px-4 py-2 text-[11px] sm:text-xs font-orbitron font-bold uppercase rounded transition-colors flex items-center justify-center gap-1 sm:gap-2 text-center leading-tight ${isAct ? 'bg-mars-cyan text-black shadow-[0_0_12px_rgba(0,240,255,0.35)]' : 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-white'}">
                ${ico}
                <span class="sm:hidden">${t.labelMobile}</span>
                <span class="hidden sm:inline">${t.labelDesktop}</span>
                ${t.badgeId ? `<span id="${t.badgeId}" class="hidden inline-flex items-center justify-center bg-mars-magenta text-white text-[10px] font-black min-w-[20px] h-5 px-1.5 rounded-full leading-none shrink-0">0</span>` : ''}
            </button>`;
        }).join('');
        vp.appendChild(bar);

        const subContainer = document.createElement('div');
        subContainer.id = 'engineering-subview';
        vp.appendChild(subContainer);

        if (activeSub === 'market') {
            this.viewMarket(subContainer);
        } else if (activeSub === 'tech') {
            this.viewTech(subContainer);
        } else {
            this.viewTechWorkshop(subContainer);
        }
    },

    viewOpsHub(vp) {
        if (!vp || !state.user) return;
        const coOps = state.data?.companies?.[state.user.coId];
        const auxPillOps = this.renderAuxParityPill(coOps);
        if (auxPillOps) {
            const auxDivOps = document.createElement('div');
            auxDivOps.innerHTML = auxPillOps;
            vp.appendChild(auxDivOps);
        }
        const activeSub = ['cart', 'ailog'].includes(this.opsSubTab) ? this.opsSubTab : 'cart';
        this.opsSubTab = activeSub;

        const isCartAct = activeSub === 'cart';
        const isAiAct = activeSub === 'ailog';
        const clsAct = 'bg-mars-cyan text-black shadow-[0_0_12px_rgba(0,240,255,0.35)]';
        const clsIdle = 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-white';
        const badgeCls = 'hidden inline-flex items-center justify-center bg-mars-magenta text-white text-[11px] font-black min-w-[20px] h-5 px-1.5 rounded-full leading-none shrink-0';

        const bar = document.createElement('div');
        bar.className = 'mb-5 grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 sm:gap-2 border-b border-mars-border pb-3';
        bar.setAttribute('role', 'tablist');
        bar.setAttribute('aria-label', 'Submódulos de Operaciones e IA');
        bar.innerHTML = `
            <button type="button" role="tab" aria-selected="${isCartAct}" onclick="ui.setOpsSubTab('cart')"
                class="min-h-[44px] px-2 sm:px-4 py-2 text-xs font-orbitron font-bold uppercase rounded transition-colors flex items-center justify-center gap-1.5 sm:gap-2 text-center leading-tight ${isCartAct ? clsAct : clsIdle}">
                ${typeof marsIcon === 'function' ? marsIcon('package', 'w-4 h-4 shrink-0') : ''}
                <span class="sm:hidden">Taller</span>
                <span class="hidden sm:inline">Taller y Recepción</span>
                <span id="badge-ops-cart" class="${badgeCls}">0</span>
            </button>
            <button type="button" role="tab" aria-selected="${isAiAct}" onclick="ui.setOpsSubTab('ailog')"
                class="min-h-[44px] px-2 sm:px-4 py-2 text-xs font-orbitron font-bold uppercase rounded transition-colors flex items-center justify-center gap-1.5 sm:gap-2 text-center leading-tight ${isAiAct ? clsAct : clsIdle}">
                ${typeof marsIcon === 'function' ? marsIcon('bot', 'w-4 h-4 shrink-0') : ''}
                <span class="sm:hidden">Bitácora IA</span>
                <span class="hidden sm:inline">Bitácora IA</span>
                <span id="badge-ailog" class="${badgeCls}">0</span>
            </button>`;
        vp.appendChild(bar);

        const subContainer = document.createElement('div');
        subContainer.id = 'ops-subview';
        vp.appendChild(subContainer);

        if (activeSub === 'ailog') {
            this.viewAILog(subContainer);
        } else {
            this.viewCart(subContainer);
        }
    },

    viewMarketingHub(vp) {
        if (!vp || !state.user) return;
        const coMkt = state.data?.companies?.[state.user.coId];
        const auxPillMkt = this.renderAuxParityPill(coMkt);
        if (auxPillMkt) {
            const auxDivMkt = document.createElement('div');
            auxDivMkt.innerHTML = auxPillMkt;
            vp.appendChild(auxDivMkt);
        }
        const activeSub = ['brand', 'campaigns'].includes(this.mktSubTab) ? this.mktSubTab : 'brand';
        this.mktSubTab = activeSub;

        const isBrandAct = activeSub === 'brand';
        const isCampAct = activeSub === 'campaigns';
        const clsAct = 'bg-mars-cyan text-black shadow-[0_0_12px_rgba(0,240,255,0.35)]';
        const clsIdle = 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-white';
        const badgeCls = 'hidden inline-flex items-center justify-center bg-mars-magenta text-white text-[11px] font-black min-w-[20px] h-5 px-1.5 rounded-full leading-none shrink-0';

        const bar = document.createElement('div');
        bar.className = 'mb-5 grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 sm:gap-2 border-b border-mars-border pb-3';
        bar.setAttribute('role', 'tablist');
        bar.setAttribute('aria-label', 'Submódulos de Marketing');
        bar.innerHTML = `
            <button type="button" role="tab" aria-selected="${isBrandAct}" onclick="ui.setMarketingSubTab('brand')"
                class="min-h-[44px] px-2 sm:px-4 py-2 text-xs font-orbitron font-bold uppercase rounded transition-colors flex items-center justify-center gap-1.5 sm:gap-2 text-center leading-tight ${isBrandAct ? clsAct : clsIdle}">
                ${typeof marsIcon === 'function' ? marsIcon('tag', 'w-4 h-4 shrink-0') : ''}
                <span class="sm:hidden">Identidad</span>
                <span class="hidden sm:inline">Identidad (Logo y Eslogan)</span>
                <span id="badge-mkt-identity" class="${badgeCls}">0</span>
            </button>
            <button type="button" role="tab" aria-selected="${isCampAct}" onclick="ui.setMarketingSubTab('campaigns')"
                class="min-h-[44px] px-2 sm:px-4 py-2 text-xs font-orbitron font-bold uppercase rounded transition-colors flex items-center justify-center gap-1.5 sm:gap-2 text-center leading-tight ${isCampAct ? clsAct : clsIdle}">
                ${typeof marsIcon === 'function' ? marsIcon('megaphone', 'w-4 h-4 shrink-0') : ''}
                <span class="sm:hidden">Campañas</span>
                <span class="hidden sm:inline">Campañas</span>
                <span id="badge-campaigns" class="${badgeCls}">0</span>
            </button>`;
        vp.appendChild(bar);

        const subContainer = document.createElement('div');
        subContainer.id = 'marketing-subview';
        vp.appendChild(subContainer);

        if (activeSub === 'campaigns') {
            this.viewCampaigns(subContainer);
        } else {
            this.viewBrand(subContainer);
        }
    },

    scrollToAnchor(anchorId, opts = {}) {
        if (typeof document === 'undefined' || !anchorId) return false;
        const cleanId = String(anchorId).trim();
        if (!cleanId) return false;
        const el = document.getElementById(cleanId);
        if (!el) return false;
        return this.scrollToElement(el, opts);
    },

    scrollToElement(targetEl, opts = {}) {
        if (!targetEl) return false;
        const highlight = opts.highlight !== false;
        const behavior = opts.behavior || 'smooth';

        if (String(targetEl.tagName || '').toUpperCase() === 'DETAILS') {
            targetEl.open = true;
        }
        let parent = targetEl.parentElement || null;
        while (parent) {
            if (String(parent.tagName || '').toUpperCase() === 'DETAILS') {
                parent.open = true;
            }
            parent = parent.parentElement || null;
        }

        if (typeof targetEl.getBoundingClientRect === 'function' && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            let hudH = 0;
            const hasGetComputed = typeof getComputedStyle === 'function';
            const hudEl = typeof document !== 'undefined' ? document.getElementById('hud-header') : null;
            let hudPinned = true;
            if (hasGetComputed && hudEl) {
                try {
                    const hudHidden = hudEl.classList && typeof hudEl.classList.contains === 'function' && hudEl.classList.contains('hidden');
                    if (!hudHidden) {
                        const hudPos = getComputedStyle(hudEl).position;
                        hudPinned = (hudPos !== 'relative' && hudPos !== 'static');
                    } else {
                        hudPinned = false;
                    }
                } catch (e) {}
            }
            if (hudPinned) {
                try {
                    if (hasGetComputed && typeof document !== 'undefined' && document.documentElement) {
                        hudH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-h')) || 0;
                    }
                } catch (e) {}
                if (!hudH && hudEl && typeof hudEl.getBoundingClientRect === 'function') {
                    hudH = Number(hudEl.getBoundingClientRect().height) || 0;
                }
            }
            let extraStickyH = 0;
            if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
                try {
                    const stickyBars = document.querySelectorAll('.sticky-below-hud, .sticky-below-hud-gap');
                    for (const bar of stickyBars) {
                        if (!bar || bar === targetEl) continue;
                        if (String(bar.tagName || '').toUpperCase() === 'ASIDE') continue;
                        if (typeof bar.contains === 'function' && (bar.contains(targetEl) || (typeof targetEl.contains === 'function' && targetEl.contains(bar)))) continue;
                        if (bar.offsetParent === null) continue;
                        const bRect = typeof bar.getBoundingClientRect === 'function' ? bar.getBoundingClientRect() : null;
                        const bH = bRect ? (Number(bRect.height) || 0) : 0;
                        if (bH <= 0 || bH > 140) continue;
                        if (bH > extraStickyH) extraStickyH = Math.ceil(bH);
                    }
                } catch (e) {}
            }
            const rect = targetEl.getBoundingClientRect();
            const top = Math.max(0, Math.round((window.scrollY || 0) + rect.top - hudH - extraStickyH - 12));
            try {
                window.scrollTo({ top, behavior });
            } catch (e) {
                try { window.scrollTo(0, top); } catch (_e) {}
            }
        } else if (typeof targetEl.scrollIntoView === 'function') {
            targetEl.scrollIntoView({ behavior, block: 'start' });
        }

        if (highlight && targetEl.classList && typeof targetEl.classList.add === 'function') {
            if (targetEl._anchorHighlightTimer) {
                clearTimeout(targetEl._anchorHighlightTimer);
                targetEl._anchorHighlightTimer = null;
            }
            const hlClasses = ['ring-2', 'ring-mars-cyan'];
            const prevAdded = Array.isArray(targetEl._anchorAddedClasses) ? targetEl._anchorAddedClasses : [];
            const added = prevAdded.slice();
            for (const c of hlClasses) {
                const alreadyThere = typeof targetEl.classList.contains === 'function' ? targetEl.classList.contains(c) : false;
                if (!alreadyThere && !added.includes(c)) {
                    added.push(c);
                }
                targetEl.classList.add(c);
            }
            targetEl._anchorAddedClasses = added;
            targetEl._anchorHighlightTimer = setTimeout(() => {
                if (targetEl.classList && typeof targetEl.classList.remove === 'function') {
                    const toRemove = Array.isArray(targetEl._anchorAddedClasses) ? targetEl._anchorAddedClasses : [];
                    toRemove.forEach(c => targetEl.classList.remove(c));
                }
                targetEl._anchorAddedClasses = [];
                targetEl._anchorHighlightTimer = null;
            }, 1600);
        }

        return true;
    },

    navigate(view, opts = null) {
        if (typeof this._closeAllTransientMenus === 'function') this._closeAllTransientMenus();
        const prevView = this.current;
        const prevSub = this.engineeringSubTab || '';
        const prevOpsSub = this.opsSubTab || '';
        const prevMktSub = this.mktSubTab || '';
        const prevCtrSub = this.contractsSubTab || '';
        const prevResSub = this.resolutionsSubTab || '';
        const prevFinSub = this.financeSubTab || '';
        const prevDelivSec = this.roleDeliverablesSection || 'deliverables';
        const prevDelivPhase = this.roleDeliverablesPhase || '';
        const pendingAnchor = (opts && typeof opts.anchorId === 'string' && opts.anchorId.trim()) ? opts.anchorId.trim() : null;
        this._pendingAnchorId = pendingAnchor;
        const markScrollReset = (nextView, nextSubChanged = false) => {
            if (pendingAnchor) {
                this._resetScrollOnNextRender = false;
                return;
            }
            if (prevView !== nextView || nextSubChanged) {
                this._resetScrollOnNextRender = true;
            }
        };
        if (view !== 'news' && !state.user?.isVip) {
            if (this._orbitaReadTimer) {
                clearTimeout(this._orbitaReadTimer);
                this._orbitaReadTimer = null;
            }
            this.activeFullArticleReader = null;
        }
        if (state.user?.admin && ['news', 'dossier', 'market'].includes(view)) {
            this._pendingAnchorId = pendingAnchor;
            if (typeof this.navigateAdmin === 'function') {
                this.navigateAdmin(view === 'news' ? 'orbita' : view, opts || {});
            }
            return;
        }
        if (state.user?.isVip) {
            this._pendingAnchorId = null;
            markScrollReset('news');
            this.current = 'news';
            this.currentSubView = null;
            this._finishNavRender();
            return;
        }
        if (state.user?.isStockGuest) {
            this._pendingAnchorId = null;
            const guestView = view === 'news' ? 'news' : 'stock';
            markScrollReset(guestView);
            this.current = guestView;
            this.currentSubView = null;
            this._finishNavRender();
            return;
        }
        if (!state.user?.admin && view === 'dossier') {
            const nextSec = (opts && (opts.section || (opts.subTab === 'docs' ? 'deliverables' : (opts.subTab === 'eval' ? 'grades' : null)))) || 'grades';
            markScrollReset('role_deliverables', nextSec !== prevDelivSec);
            this.current = 'role_deliverables';
            this.currentSubView = null;
            this.roleDeliverablesSection = nextSec;
            this._finishNavRender();
            return;
        }
        if (this.isTechEngineeringRole() && ['engineering', 'market', 'tech_workshop', 'tech'].includes(view)) {
            if (view === 'engineering') {
                if (opts && ['market', 'tech_workshop', 'tech'].includes(opts.subTab)) {
                    this.engineeringSubTab = opts.subTab;
                } else if (!['market', 'tech_workshop', 'tech'].includes(this.engineeringSubTab)) {
                    const coNav = state.data?.companies?.[state.user?.coId];
                    this.engineeringSubTab = this.getDefaultEngineeringSubTab(coNav);
                }
            } else {
                this.engineeringSubTab = view;
            }
            if (this.engineeringSubTab === 'market' && opts && opts.marketTab) {
                const reqMktTab = String(opts.marketTab).toUpperCase();
                if (reqMktTab === 'B2B') {
                    this.marketTab = 'B2C';
                    const hasActiveB2B = (state.data?.b2bMarket || []).some(o => o && (!o.status || o.status === 'EN_VENTA'));
                    this.catalogCategoryFilter = hasActiveB2B ? '__B2B__' : 'ALL';
                } else {
                    this.marketTab = reqMktTab;
                }
            }
            if (this.engineeringSubTab === 'tech_workshop' && opts && (opts.workshopTab === 'pieces' || opts.workshopTab === 'hoja')) {
                this.workshopTab = opts.workshopTab;
            }
            markScrollReset('engineering', prevSub !== this.engineeringSubTab);
            this.current = 'engineering';
            this.currentSubView = null;
            this._finishNavRender();
            return;
        }
        if (this.isOpsHubRole() && ['cart', 'ailog'].includes(view)) {
            this.opsSubTab = (view === 'cart' && opts?.subTab === 'ailog') ? 'ailog' : (view === 'ailog' ? 'ailog' : 'cart');
            markScrollReset('cart', prevOpsSub !== this.opsSubTab);
            this.current = 'cart';
            this.currentSubView = null;
            this._finishNavRender();
            return;
        }
        if (this.isMarketingHubRole() && ['brand', 'campaigns'].includes(view)) {
            this.mktSubTab = (view === 'brand' && opts?.subTab === 'campaigns') ? 'campaigns' : (view === 'campaigns' ? 'campaigns' : 'brand');
            markScrollReset('brand', prevMktSub !== this.mktSubTab);
            this.current = 'brand';
            this.currentSubView = null;
            this._finishNavRender();
            return;
        }
        if (view === 'tech_workshop' && opts && (opts.workshopTab === 'pieces' || opts.workshopTab === 'hoja')) {
            this.workshopTab = opts.workshopTab;
        }
        if (view === 'market' && opts && opts.marketTab) {
            const reqMktTab = String(opts.marketTab).toUpperCase();
            if (reqMktTab === 'B2B') {
                this.marketTab = 'B2C';
                const hasActiveB2B = (state.data?.b2bMarket || []).some(o => o && (!o.status || o.status === 'EN_VENTA'));
                this.catalogCategoryFilter = hasActiveB2B ? '__B2B__' : 'ALL';
            } else {
                this.marketTab = reqMktTab;
            }
        }
        if (view === 'contracts') {
            if (opts && opts.subTab) {
                this.contractsSubTab = opts.subTab;
            } else if (this.contractsSubTab === 'league') {
                this.contractsSubTab = 'contracts';
            }
            if (opts && (opts.leagueSubTab === 'ranking' || opts.leagueSubTab === 'duels')) {
                this.leagueSubTab = opts.leagueSubTab;
            }
        }
        if (view === 'resolutions') {
            if (opts && ['decisiones', 'gestiones', 'normas'].includes(opts.subTab)) {
                this.resolutionsSubTab = opts.subTab;
            } else if (this.current !== 'resolutions') {
                this.resolutionsSubTab = 'decisiones';
            }
        }
        if (view === 'finance') {
            if (opts && ['approve', 'ledger'].includes(opts.subTab)) {
                this.financeSubTab = opts.subTab;
            } else if (this.current !== 'finance') {
                this.financeSubTab = null;
            }
        }
        if (view === 'role_deliverables') {
            if (opts && opts.section) {
                this.roleDeliverablesSection = opts.section;
            } else if (this.current !== 'role_deliverables') {
                this.roleDeliverablesSection = 'deliverables';
            }
            if (opts && opts.phase) {
                this.roleDeliverablesPhase = opts.phase;
            }
        }
        markScrollReset(
            view,
            (view === 'contracts' && prevCtrSub !== this.contractsSubTab)
            || (view === 'resolutions' && prevResSub !== this.resolutionsSubTab)
            || (view === 'finance' && prevFinSub !== this.financeSubTab)
            || (view === 'role_deliverables' && (prevDelivSec !== this.roleDeliverablesSection || prevDelivPhase !== this.roleDeliverablesPhase))
        );
        this.current = view;
        this.currentSubView = null;
        this._finishNavRender();
    },

    navigateAdmin(tab, opts = null) {
        if (typeof this._closeAllTransientMenus === 'function') this._closeAllTransientMenus();
        const prevView = this.current;
        const prevMode = this.adminMode;
        const prevTab = this.adminTab;
        if (opts && (opts.mode === 'aula' || opts.mode === 'coord')) {
            this.adminMode = opts.mode;
        }
        if (tab) {
            this.adminTab = tab;
        }
        if (opts && typeof opts.dashFilter === 'string' && opts.dashFilter.trim()) {
            this.dashFilter = opts.dashFilter.trim();
        }
        if (prevTab === 'orbita' && this.adminTab !== 'orbita') {
            this.activeFullArticleReader = null;
        }
        if (this._coordDriveAuditState && this._coordDriveAuditState.running) {
            this._coordDriveAuditState.cancelled = true;
            this._coordDriveAuditState.running = false;
        }
        this.teacherMoreMenuOpen = false;
        this.teacherEvalMoreMenuOpen = false;
        this.coordActaToolsMenuOpen = false;
        const pendingAnchor = (opts && typeof opts.anchorId === 'string' && opts.anchorId.trim()) ? opts.anchorId.trim() : null;
        this._pendingAnchorId = pendingAnchor;
        if (pendingAnchor) {
            this._resetScrollOnNextRender = false;
        } else if (prevView !== 'admin' || prevMode !== this.adminMode || prevTab !== this.adminTab) {
            this._resetScrollOnNextRender = true;
        }
        this.current = 'admin';
        this.currentSubView = null;
        this._finishNavRender();
    },

    setCompanySubTab(tab) {
        this.companySubTab = tab;
        this.render();
    },

    toggleDossierShowAll() {
        this.dossierShowAll = !this.dossierShowAll;
        this.render();
    },

    viewCompany(vp) {
        const subTab = this.companySubTab || 'resolutions';
        const subTabs = [
            { id: 'resolutions', icon: 'scale', label: 'Gobernanza & Asamblea' },
            { id: 'orders', icon: 'clipboard-list', label: 'Historial de Órdenes' },
            { id: 'market', icon: 'shopping-cart', label: 'SUPER-MARSKET' }
        ];

        const navHtml = `
        <div class="mb-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3" role="tablist">
            ${subTabs.map(t => {
                const isActive = (subTab === t.id);
                const ico = typeof marsIcon === 'function' ? marsIcon(t.icon, 'w-4 h-4') : '';
                return `
                <button type="button" role="tab" aria-selected="${isActive}" onclick="ui.setCompanySubTab('${t.id}')"
                    class="min-h-[44px] px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-all rounded-sm flex items-center gap-2 ${
                        isActive
                            ? 'bg-mars-cyan text-black shadow-[0_0_12px_rgba(0,240,255,0.4)]'
                            : 'bg-slate-900 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800'
                    }">
                    ${ico}<span>${t.label}</span>
                </button>
                `;
            }).join('')}
        </div>
        <div id="company-subtab-container" class="w-full"></div>
        `;

        const wrapper = document.createElement('div');
        wrapper.className = 'w-full animate-in fade-in duration-300';
        wrapper.innerHTML = navHtml;
        vp.appendChild(wrapper);

        const subContainer = wrapper.querySelector('#company-subtab-container');
        if (subTab === 'resolutions') {
            this.viewResolutions(subContainer);
        } else if (subTab === 'orders') {
            this.viewOrders(subContainer);
        } else if (subTab === 'market') {
            this.viewMarket(subContainer);
        }
    },

    setSubView(subView, skipHistory = false) {
        if (subView) {
            this.currentSubView = subView;
            this.pushLayer('subview', (skipHist) => this.setSubView(null, skipHist));
        } else {
            this.currentSubView = null;
            this.closeLayer('subview', skipHistory);
        }
        this.render();
    },

    toggleMilestoneAccordion(groupId) {
        if (groupId && groupId.startsWith('PHASE_') && !state.user?.admin) {
            const pCode = groupId.replace('PHASE_', '');
            if (!this.isPhaseUnlocked(pCode)) {
                this.notify(`La Fase ${pCode} aún no ha comenzado.`, 'warning');
                return;
            }
        }
        this.activeMilestoneGroup = (this.activeMilestoneGroup === groupId) ? 'NONE' : groupId;
        this.render();
    },

    setOrdersFilterTab(tab) {
        this.ordersFilterTab = tab || 'EN_PROCESO';
        this.ordersVisibleCount = 5;
        this.render();
    },

    setOrdersDeptFilter(dept) {
        this.ordersDeptFilter = dept || 'ALL';
        this.ordersVisibleCount = 5;
        this.render();
    },

    loadMoreOrders() {
        this.ordersVisibleCount = (this.ordersVisibleCount || 5) + 5;
        this.render();
    },

    openDrawer(title, bodyHtml) {
        const overlay = document.getElementById('hud-drawer-overlay');
        const titleEl = document.getElementById('hud-drawer-title');
        const bodyEl = document.getElementById('hud-drawer-body');
        const sheet = document.getElementById('hud-drawer-sheet');
        const handle = document.getElementById('hud-drawer-handle-zone');
        const headerBar = document.getElementById('hud-drawer-header-bar') || handle;
        if (!overlay || !titleEl || !bodyEl || !sheet || !handle) return;

        const wasHidden = overlay.classList.contains('hidden');
        if (wasHidden) this._pushFocusOrigin();
        titleEl.innerText = title || 'INSPECCIÓN TÁCTICA';
        bodyEl.innerHTML = bodyHtml || '';
        overlay.classList.remove('hidden');
        this._syncOverlayBackdropLock();

        this._isDraggingDrawer = false;
        this._touchStartY = 0;
        this._lastDeltaY = 0;

        this._boundTouchMove = (e) => {
            if (!this._isDraggingDrawer) return;
            const deltaY = e.touches[0].clientY - this._touchStartY;
            if (deltaY > 0) {
                this._lastDeltaY = deltaY;
                sheet.style.transform = `translateY(${deltaY}px)`;
            }
        };
        this._boundTouchEnd = () => {
            if (!this._isDraggingDrawer) return;
            this._isDraggingDrawer = false;
            const deltaY = this._lastDeltaY || 0;
            if (deltaY > 75) {
                this.closeDrawer();
            } else {
                sheet.style.transition = 'transform 0.2s ease-out';
                sheet.style.transform = 'translateY(0px)';
            }
            window.removeEventListener('touchmove', this._boundTouchMove);
            window.removeEventListener('touchend', this._boundTouchEnd);
        };

        if (this._boundTouchStart && this._drawerHandleEl) {
            this._drawerHandleEl.removeEventListener('touchstart', this._boundTouchStart);
            if (this._drawerHeaderEl) this._drawerHeaderEl.removeEventListener('touchstart', this._boundTouchStart);
        }
        this._drawerHandleEl = handle;
        this._drawerHeaderEl = headerBar;
        this._boundTouchStart = (e) => {
            this._isDraggingDrawer = true;
            this._touchStartY = e.touches[0].clientY;
            this._lastDeltaY = 0;
            sheet.style.transition = '';
            window.addEventListener('touchmove', this._boundTouchMove, { passive: true });
            window.addEventListener('touchend', this._boundTouchEnd);
        };
        handle.addEventListener('touchstart', this._boundTouchStart, { passive: true });
        if (headerBar && headerBar !== handle) {
            headerBar.addEventListener('touchstart', this._boundTouchStart, { passive: true });
        }

        if (wasHidden) {
            this.pushLayer('drawer', (skipHistory) => this.closeDrawer(skipHistory));
        }
        setTimeout(() => {
            const firstBtn = overlay.querySelector('button:not([disabled]), a[href], input:not([disabled])');
            if (firstBtn) firstBtn.focus();
        }, 40);
    },

    closeDrawer(skipHistory = false) {
        this._isDraggingDrawer = false;
        if (this._boundTouchMove) window.removeEventListener('touchmove', this._boundTouchMove);
        if (this._boundTouchEnd) window.removeEventListener('touchend', this._boundTouchEnd);
        if (this._boundTouchStart) {
            if (this._drawerHandleEl) this._drawerHandleEl.removeEventListener('touchstart', this._boundTouchStart);
            if (this._drawerHeaderEl) this._drawerHeaderEl.removeEventListener('touchstart', this._boundTouchStart);
            this._boundTouchStart = null;
            this._drawerHandleEl = null;
            this._drawerHeaderEl = null;
        }
        const sheet = document.getElementById('hud-drawer-sheet');
        if (sheet) {
            sheet.style.transform = '';
            sheet.style.transition = '';
        }
        const overlay = document.getElementById('hud-drawer-overlay');
        if (overlay) overlay.classList.add('hidden');
        this.closeLayer('drawer', skipHistory);
        this._syncOverlayBackdropLock();
        this._popFocusOrigin();
    },

    // G6 · Pipeline de normalización de texto seguro en orden riguroso:
    // NFKC → quitar invisibles → minúsculas → mapa de homoglifos → NFD sin diacríticos → leet → colapsar letras sueltas → borrar no alfanumérico → colapsar repeticiones
    normalizeTextPipeline(text) {
        if (!text) return { cleanText: '', collapsed: '', tokens: [] };

        // 1. Unicode NFKC
        let s = String(text).normalize('NFKC');

        // 2. Quitar caracteres invisibles y de control (U+200B–U+200F, U+2060, U+FEFF, U+00AD, selectores de variación)
        s = s.replace(/[\u200B-\u200F\u2060\uFEFF\u00AD\uFE00-\uFE0F]/g, '');

        // 3. Minúsculas
        s = s.toLowerCase();

        // 4. Mapa de homoglifos (cirílico y griego confusables -> latino) ANTES del borrado
        const homoglyphs = typeof LEXICON_HOMOGLYPHS !== 'undefined' ? LEXICON_HOMOGLYPHS : {
            'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 
            'к': 'k', 'м': 'm', 'н': 'h', 'т': 't', 'в': 'b', 'і': 'i', 'ј': 'j', 
            'ѕ': 's', 'ё': 'e', 'п': 'n',
            'ο': 'o', 'α': 'a', 'ν': 'v', 'ρ': 'p', 'ι': 'i', 'κ': 'k', 'τ': 't', 
            'υ': 'u', 'χ': 'x', 'β': 'b'
        };
        s = s.replace(/[аеорсухкмнтвіјѕёпоανρικτυχβ]/g, ch => homoglyphs[ch] || ch);

        // 5. NFD sin diacríticos
        s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        // 6. Leet: @->a 4->a 3->e 1->i (probado también como l) 0->o 5->$->s 7->t 8->b (NO sustituir v por u)
        s = s.replace(/[@4]/g, 'a')
             .replace(/3/g, 'e')
             .replace(/[1!|]/g, 'i')
             .replace(/0/g, 'o')
             .replace(/[5$]/g, 's')
             .replace(/7/g, 't')
             .replace(/8/g, 'b');

        // 7. Colapsar solo letras sueltas separadas ("p e d r o", "p.e.d.r.o", "p_e_d_r_o") con regex de caracteres individuales
        let prev = '';
        while (prev !== s) {
            prev = s;
            s = s.replace(/(?<=(?:^|[\s.,_\-\/]))([a-z0-9])[.\s_\-\/]+(?=[a-z0-9](?:[\s.,_\-\/]|$))/gi, '$1');
        }

        // 8. Borrar lo no alfanumérico (dejando espacios entre palabras completas)
        s = s.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

        // 9. Colapsar repeticiones de 3 o más letras
        const collapsed = s.replace(/(.)\1{2,}/g, '$1$1');

        const tokens = collapsed.split(' ').filter(Boolean);
        return { cleanText: s, collapsed, tokens };
    },

    // MÓDULO C (v1.0.19 / G6): Validador Centralizado Anti-Impropios y LOPD Contextual No Destructivo
    validateSafeText(text) {
        if (!text || !String(text).trim()) {
            return { valid: true, reason: '', matches: [] };
        }

        const { cleanText, collapsed, tokens } = this.normalizeTextPipeline(text);
        if (!collapsed) {
            return { valid: true, reason: '', matches: [] };
        }

        const words = typeof FORBIDDEN_WORDS !== 'undefined' ? FORBIDDEN_WORDS : [];
        const roleAliases = ['mario', 'alex', 'alejandro', 'coordinador', 'director', 'profe', 'profesor'];
        const profanityList = words.filter(w => !roleAliases.includes(w.toLowerCase()));

        const safeWords = typeof LEXICON_SAFE_WORDS !== 'undefined' ? LEXICON_SAFE_WORDS : [
            'calculo', 'vehiculo', 'obstaculo', 'espectaculo', 'computo', 'computadora', 
            'disputa', 'penetracion', 'metal exterior', 'asombro', 'dispuesto'
        ];

        const eponyms = typeof SCIENTIFIC_EPONYMS !== 'undefined' ? SCIENTIFIC_EPONYMS : [
            'newton', 'kepler', 'hubble', 'gagarin', 'armstrong', 'tsiolkovsky', 'goddard', 
            'bernoulli', 'reynolds', 'hooke', 'coriolis', 'kennedy', 'johnson', 'curie', 
            'einstein', 'hawking', 'galileo', 'copernico', 'brahe', 'sagan', 'huygens'
        ];

        const firstNames = new Set(typeof LOPD_FIRST_NAMES !== 'undefined' ? LOPD_FIRST_NAMES : ['juana', 'maria', 'alejandro', 'pedro', 'lucia', 'carlos', 'sofia', 'mario', 'alex', 'john', 'mohammed', 'yan', 'fatima']);
        const surnames = new Set(typeof LOPD_SURNAMES !== 'undefined' ? LOPD_SURNAMES : ['garcia', 'gonzalez', 'rodriguez', 'fernandez', 'lopez', 'martinez', 'sanchez', 'perez', 'gomez', 'smith']);
        const baseWhitelist = typeof AEROSPACE_WHITELIST !== 'undefined' ? AEROSPACE_WHITELIST : ['luna', 'marte', 'roca', 'franco', 'sierra', 'corona', 'cruz', 'blanco', 'polo', 'vega', 'sol', 'carbon', 'silicio'];
        const whitelist = new Set([...baseWhitelist, ...eponyms]);

        const matches = [];
        let violationType = null;

        // Comprobación de palabras seguras (evitar falsos positivos como calculo -> culo o disputa -> puta)
        const isSafeContext = (word) => {
            return safeWords.some(sw => sw === word || (sw.includes(word) && (cleanText.includes(sw) || tokens.some(t => t.includes(sw)))));
        };

        // 1. Comprobación de lenguaje soez / impropio
        for (const bad of profanityList) {
            const normBad = bad.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            if (!normBad) continue;

            const isShort = normBad.length < 5;
            const boundaryRx = new RegExp(`\\b${normBad}\\b`, 'i');

            let matched = false;
            if (isShort) {
                // Menos de 5 letras: exigir límite de palabra estricto
                if (boundaryRx.test(collapsed) || boundaryRx.test(cleanText)) {
                    if (!isSafeContext(normBad)) matched = true;
                }
            } else {
                // 5 o más letras: permitir raíz o inclusión salvo si forma parte de palabra segura
                if (boundaryRx.test(collapsed) || boundaryRx.test(cleanText) || collapsed.includes(normBad)) {
                    if (!isSafeContext(normBad)) matched = true;
                }
            }

            if (matched) {
                matches.push(bad);
                violationType = 'PROFANITY';
            }
        }

        if (matches.length > 0) {
            return {
                valid: false,
                type: 'PROFANITY',
                reason: "ALERTA LOPD // Texto no autorizado detectado: Modifique los nombres personales o términos señalados para continuar.",
                matches: Array.from(new Set(matches))
            };
        }

        // 2. Tokenización y análisis contextual LOPD (Nombres, Apellidos y Lista Blanca Aeroespacial/Científica)
        const isUnambiguousPersonalToken = (tok) => {
            if (!tok || whitelist.has(tok)) return false;
            const tokCollapsed = tok.replace(/(.)\1+/g, '$1');
            if (whitelist.has(tokCollapsed)) return false;
            return firstNames.has(tok) || surnames.has(tok) || roleAliases.includes(tok) ||
                   firstNames.has(tokCollapsed) || surnames.has(tokCollapsed) || roleAliases.includes(tokCollapsed);
        };

        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            const tokCollapsed = tok.replace(/(.)\1+/g, '$1');

            if (whitelist.has(tok) || whitelist.has(tokCollapsed)) {
                // Es un término aeroespacial o epónimo científico en Lista Blanca.
                // Solo se bloquea si va precedido o seguido inmediatamente por un nombre/apellido personal no técnico.
                const prevTok = i > 0 ? tokens[i - 1] : null;
                const nextTok = i < tokens.length - 1 ? tokens[i + 1] : null;
                if (isUnambiguousPersonalToken(prevTok) || isUnambiguousPersonalToken(nextTok)) {
                    matches.push(tok);
                    violationType = 'NAME';
                }
                continue;
            }

            if (isUnambiguousPersonalToken(tok)) {
                matches.push(tok);
                violationType = 'NAME';
            }
        }

        // 3. Patrón estructural de firma personal explícita ("hecho por X", "fdo: X", "soy X", "me llamo X")
        const signatureRx = /\b(?:hecho por|autor|autora|firmado por|fdo|soy|me llamo|alumno|alumna)\s+([a-z]{3,})/i;
        const sigMatch = cleanText.match(signatureRx);
        if (sigMatch && sigMatch[1] && !whitelist.has(sigMatch[1])) {
            matches.push(sigMatch[1]);
            violationType = 'NAME';
        }

        if (matches.length > 0) {
            return {
                valid: false,
                type: violationType || 'NAME',
                reason: "ALERTA LOPD // Texto no autorizado detectado: Modifique los nombres personales o términos señalados para continuar.",
                matches: Array.from(new Set(matches))
            };
        }

        return { valid: true, reason: '', matches: [] };
    },

    validateZeroPII(text) {
        if (!text || !String(text).trim()) {
            return { pass: true, clean: true, valid: true, matches: [], reason: '' };
        }
        const str = String(text);
        const piiMatches = [];

        // 1. Detección de Correos Electrónicos
        const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
        const emailMatches = str.match(emailRegex);
        if (emailMatches) {
            piiMatches.push(...emailMatches);
        }

        // 2. Detección de Teléfonos (fijos, móviles, secuencias de 9 dígitos con o sin prefijo)
        const phoneRegex = /(?:(?:\+|00)34[\s.-]?)?(?:\b[6789]\d{2}[\s.-]?\d{3}[\s.-]?\d{3}\b|\b[6789]\d{8}\b)/g;
        const phoneMatches = str.match(phoneRegex);
        if (phoneMatches) {
            piiMatches.push(...phoneMatches);
        }

        // 3. Detección de Documentos de Identidad (DNI/NIE español)
        const dniRegex = /\b(?:\d{8}[- ]?[A-HJ-NP-TV-Z]|[XYZ][- ]?\d{7}[- ]?[A-HJ-NP-TV-Z])\b/gi;
        const dniMatches = str.match(dniRegex);
        if (dniMatches) {
            piiMatches.push(...dniMatches);
        }

        // 4. Detección de Nombres y Apellidos personales mediante motor LOPD
        const safeCheck = this.validateSafeText(str);
        if (!safeCheck.valid) {
            if (safeCheck.matches && safeCheck.matches.length > 0) {
                piiMatches.push(...safeCheck.matches);
            } else {
                piiMatches.push('DATOS_IDENTIFICATIVOS');
            }
        }

        const uniqueMatches = Array.from(new Set(piiMatches));
        const isClean = uniqueMatches.length === 0;

        return {
            pass: isClean,
            clean: isClean,
            valid: isClean,
            matches: uniqueMatches,
            reason: isClean ? '' : 'Se han detectado datos identificativos personales'
        };
    },

    highlightInvalidField(rawText, targetEl = null) {
        let field = null;
        if (targetEl && typeof targetEl === 'string') {
            field = document.getElementById(targetEl);
        } else if (targetEl && targetEl.nodeType === 1) {
            field = targetEl;
        }
        if (!field && document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
            field = document.activeElement;
        }
        if (!field && rawText) {
            const cleanNeedle = this.cleanInput(rawText);
            const candidates = Array.from(document.querySelectorAll('input[type="text"], input[type="url"], input:not([type]), textarea'));
            field = candidates.find(el => el.offsetParent !== null && this.cleanInput(el.value) === cleanNeedle) ||
                    candidates.find(el => this.cleanInput(el.value) === cleanNeedle) ||
                    candidates.find(el => el. value && el.value.includes(cleanNeedle));
        }
        if (field) {
            field.classList.add('input-lopd-error', 'border-red-500', 'shadow-[0_0_10px_rgba(239,68,68,0.5)]');
            field.setAttribute('aria-invalid', 'true');
            if (!field._lopdListenerAttached) {
                field._lopdListenerAttached = true;
                field.addEventListener('input', () => {
                    const recheck = this.validateSafeText(field.value);
                    if (recheck.valid) {
                        field.classList.remove('input-lopd-error', 'border-red-500', 'shadow-[0_0_10px_rgba(239,68,68,0.5)]');
                        field.removeAttribute('aria-invalid');
                    }
                });
            }
            try { field.focus(); } catch (e) {}
        }
    },

    checkLexicon(text, context = 'Actividad General') {
        const res = this.validateSafeText(text);
        if (!res.valid) {
            const matchedWord = res.matches[0] || 'termino';
            const sev = res.type === 'PROFANITY' ? 'PROFANITY' : 'NAME';
            this.recordSecurityIncident(sev, text, context, matchedWord);
            return { pass: false, type: sev, word: matchedWord, reason: res.reason, matches: res.matches };
        }
        return { pass: true };
    },

    recordSecurityIncident(severity, rawText, context, matchedWord) {
        const teamId = (state.user && !state.user.admin) ? state.user.coId : (state.currentUser?.coId || 'AEE');
        const studentAlias = (state.user && !state.user.admin) ? state.user.role : (state.currentUser?.role || 'ESTUDIANTE');
        const rawCat = String(severity || 'LEXICON').toUpperCase();
        const safeCat = ['NAME', 'PROFANITY', 'LEXICON', 'PII', 'SECURITY'].includes(rawCat) ? rawCat : 'LEXICON';
        const timestamp = new Date().toISOString();

        // Enviar únicamente metadatos redactados (Zero-PII): POST /api/moderation/report
        try {
            const modToken = (typeof state !== 'undefined' && typeof state.getAuthToken === 'function')
                ? state.getAuthToken(state.user, state.data)
                : '';
            if (typeof fetch !== 'undefined' && modToken) {
                fetch('/api/moderation/report', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Marsket-Auth': modToken
                    },
                    body: JSON.stringify({
                        team_id: teamId,
                        student_alias: studentAlias,
                        offending_text: '[REDACTADO_LOPD]',
                        matched_term: safeCat,
                        timestamp: timestamp
                    })
                }).catch(() => {});
            }
        } catch(e) {}

        if (!state.user || state.user.admin) return;
        state.data.securityIncidents = state.data.securityIncidents || [];
        state.data.securityIncidents.unshift({
            id: 'SEC-' + Date.now(),
            coId: teamId,
            team_id: teamId,
            role: studentAlias,
            student_alias: studentAlias,
            severity: safeCat,
            word: '[FILTRO:' + safeCat + ']',
            matched_term: '[FILTRO:' + safeCat + ']',
            context: context,
            text: '[REDACTADO_LOPD]',
            offending_text: '[REDACTADO_LOPD]',
            date: new Date().toLocaleString(),
            timestamp: timestamp,
            resolved: false
        });
        telemetry.log("SECURITY", `[${safeCat}] Interceptado en ${context}`);
        state.save();
    },

    hasForbiddenWords(text, context = 'Actividad General', targetEl = null) {
        const check = this.checkLexicon(text, context);
        if (!check.pass) {
            this.highlightInvalidField(text, targetEl);
            this.notify(`ALERTA LOPD // Texto no autorizado detectado: Modifique los nombres personales o términos señalados para continuar. (${check.word})`, 'error');
            return true;
        }
        return false;
    },

    getOfficialPhaseSchedule() {
        const defaults = {
            I: { start: '2026-11-02', end: '2026-12-15' },
            II: { start: '2026-12-15', end: '2027-02-15' },
            III: { start: '2027-02-15', end: '2027-03-31' },
            IV: { start: '2027-03-31', end: '2027-05-18' },
            V: { start: '2027-05-19', end: '2027-05-19' }
        };
        const raw = (state.data?.config?.phaseSchedule && typeof state.data.config.phaseSchedule === 'object')
            ? state.data.config.phaseSchedule
            : {};
        const out = {};
        ['I', 'II', 'III', 'IV', 'V'].forEach(k => {
            const it = raw[k];
            const s = it && /^\d{4}-\d{2}-\d{2}$/.test(String(it.start || '').trim()) ? String(it.start).trim() : defaults[k].start;
            const e = it && /^\d{4}-\d{2}-\d{2}$/.test(String(it.end || '').trim()) ? String(it.end).trim() : defaults[k].end;
            out[k] = (s <= e) ? { start: s, end: e } : { ...defaults[k] };
        });
        return out;
    },

    getCurrentPhaseInfo(co = null) {
        const phasesDef = (typeof PROJECT_PHASES_DEF !== 'undefined') ? PROJECT_PHASES_DEF : {};
        const sched = this.getOfficialPhaseSchedule();
        const activeCo = co || (!state.user?.admin && state.user?.coId ? state.data?.companies?.[state.user.coId] : null);
        const simPhaseKey = (activeCo?.isTestCompany && ['I', 'II', 'III', 'IV', 'V'].includes(String(activeCo.simulatedPhase || '').trim().toUpperCase()))
            ? String(activeCo.simulatedPhase).trim().toUpperCase()
            : '';
        const overrideKey = simPhaseKey || String(state.data?.config?.currentPhase || '').trim().toUpperCase();
        const isManualOverride = ['I', 'II', 'III', 'IV', 'V'].includes(overrideKey);
        const now = Date.now();
        let currentKey = 'I';
        if (isManualOverride) {
            currentKey = overrideKey;
        } else {
            const parseStart = (iso) => {
                if (typeof state._parseMadridDateMs === 'function') return state._parseMadridDateMs(iso + 'T00:00', false);
                return new Date(iso + 'T00:00:00').getTime();
            };
            if (now >= parseStart(sched.V.start)) currentKey = 'V';
            else if (now >= parseStart(sched.IV.start)) currentKey = 'IV';
            else if (now >= parseStart(sched.III.start)) currentKey = 'III';
            else if (now >= parseStart(sched.II.start)) currentKey = 'II';
            else currentKey = 'I';
        }

        const def = phasesDef[currentKey] || {
            id: currentKey,
            name: `Fase ${currentKey}`,
            startDate: sched[currentKey]?.start || '2026-11-02'
        };

        const fmtEnd = (iso) => {
            if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '15/12/2026 23:59';
            const [y, m, d] = iso.split('-');
            return `${d}/${m}/${y} 23:59`;
        };

        return {
            id: currentKey,
            key: currentKey,
            isManualOverride,
            name: def.name || `Fase ${currentKey}`,
            desc: def.desc || '',
            startDate: sched[currentKey]?.start || def.startDate,
            endDate: sched[currentKey]?.end || '2026-12-15',
            deadline: fmtEnd(sched[currentKey]?.end)
        };
    },

    getDeliverableDeadlineTs(def) {
        if (!def) return 9999999999999;
        const sched = (state.data?.config?.deliverableSchedule && state.data.config.deliverableSchedule[def.key]) || {};
        const dlStr = sched.deadline || (state.data?.config?.deadlines && state.data.config.deadlines[def.key]) || def.defaultDate || '2099-12-31';
        const ts = typeof state._parseMadridDateMs === 'function'
            ? state._parseMadridDateMs(dlStr, true)
            : new Date(dlStr).getTime();
        return isNaN(ts) ? 9999999999999 : ts;
    },

    /**
     * Calcula de forma centralizada la telemetria temporal y estado de riesgo de la fase activa.
     */
    getPhaseClockMetrics(co = null, nowOverride = null) {
        const phaseInfo = this.getCurrentPhaseInfo ? this.getCurrentPhaseInfo() : { key: 'I', name: 'Fase I: Preparación, Identidad y Presupuesto Inicial', deadline: '15/12/2026 23:59' };
        const pDefsSource = typeof PROJECT_PHASES_DEF !== 'undefined' ? PROJECT_PHASES_DEF : {};
        const phaseConfig = pDefsSource[phaseInfo.key] || {};
        const phaseStartDate = phaseConfig.startDate
            ? (typeof state._parseMadridDateMs === 'function' ? state._parseMadridDateMs(phaseConfig.startDate, false) : new Date(phaseConfig.startDate + 'T00:00:00').getTime())
            : (typeof state._parseMadridDateMs === 'function' ? state._parseMadridDateMs('2026-11-02', false) : new Date('2026-11-02T00:00:00').getTime());

        let phaseEndDate = 0;
        if (phaseInfo.deadline) {
            phaseEndDate = typeof state._parseMadridDateMs === 'function'
                ? state._parseMadridDateMs(phaseInfo.deadline, true)
                : NaN;
            if (isNaN(phaseEndDate)) {
                const parts = String(phaseInfo.deadline).split(' ');
                const dParts = parts[0]?.split('/');
                if (dParts && dParts.length === 3) {
                    phaseEndDate = new Date(`${dParts[2]}-${dParts[1]}-${dParts[0]}T${parts[1] || '23:59'}:00`).getTime();
                }
            }
        }
        if (!phaseEndDate || isNaN(phaseEndDate)) {
            phaseEndDate = typeof state._parseMadridDateMs === 'function'
                ? state._parseMadridDateMs('2026-12-15', true)
                : new Date('2026-12-15T23:59:59').getTime();
        }

        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const phaseDefs = defs.filter(d => (this.getDeliverablePhase ? this.getDeliverablePhase(d.key) : (d.phase || 'I')) === phaseInfo.key);
        phaseDefs.forEach(d => {
            const dlTs = this.getDeliverableDeadlineTs ? this.getDeliverableDeadlineTs(d) : NaN;
            if (Number.isFinite(dlTs) && dlTs < 9000000000000 && dlTs > phaseEndDate) {
                phaseEndDate = dlTs;
            }
        });

        const nowTs = Number.isFinite(Number(nowOverride)) && nowOverride !== null ? Number(nowOverride) : Date.now();
        const totalPhaseDuration = Math.max(1, phaseEndDate - phaseStartDate);
        const elapsedPhaseTime = Math.max(0, Math.min(totalPhaseDuration, nowTs - phaseStartDate));
        const timeProgressPct = Math.min(100, Math.max(0, Math.round((elapsedPhaseTime / totalPhaseDuration) * 100)));
        const msRemaining = Math.max(0, phaseEndDate - nowTs);
        const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));
        const isDeadlinePassed = nowTs > phaseEndDate;

        const phaseTotalCount = phaseDefs.length;

        const docs = co?.deliverables || {};
        const isDeliveredDoc = (doc) => Boolean(doc && (doc.status === 'DELIVERED_TO_TEACHER' || (typeof doc === 'string' && doc.length > 0)));
        const phaseDeliveredCount = co
            ? phaseDefs.filter(d => isDeliveredDoc(docs[d.key])).length
            : 0;
        const overdueCount = co
            ? phaseDefs.filter(d => {
                if (isDeliveredDoc(docs[d.key])) return false;
                const dlTs = this.getDeliverableDeadlineTs ? this.getDeliverableDeadlineTs(d) : NaN;
                return Number.isFinite(dlTs) && dlTs < 9000000000000 && nowTs > dlTs;
            }).length
            : 0;
        const phaseCeoCount = co
            ? phaseDefs.filter(d => docs[d.key] && docs[d.key].status === 'SUBMITTED_TO_CEO').length
            : 0;
        const phaseReturnedCount = co
            ? phaseDefs.filter(d => docs[d.key] && (docs[d.key].status === 'CEO_REVISION' || docs[d.key].status === 'DEVUELTO_A_TECNICO')).length
            : 0;
        const phasePct = phaseTotalCount > 0 ? Math.round((phaseDeliveredCount / phaseTotalCount) * 100) : 0;
        const pendingDeliverablesCount = Math.max(0, phaseTotalCount - phaseDeliveredCount);

        const inCriticalWindow = daysRemaining <= 3;
        const isOverdue = Boolean(co && overdueCount > 0);
        const isDanger = Boolean(co && inCriticalWindow && phaseTotalCount > 0 && pendingDeliverablesCount > 0);
        const isAllDoneSafe = Boolean(co && inCriticalWindow && phaseTotalCount > 0 && pendingDeliverablesCount === 0);
        const isTeacherBottleneck = Boolean(co && (isOverdue || (inCriticalWindow && phaseTotalCount > 0 && (phaseDeliveredCount / phaseTotalCount) < 0.5)));

        return {
            phaseInfo,
            phaseStartDate,
            phaseEndDate,
            nowTs,
            timeProgressPct,
            msRemaining,
            daysRemaining,
            isDeadlinePassed,
            phaseDefs,
            phaseTotalCount,
            phaseDeliveredCount,
            overdueCount,
            isOverdue,
            phaseCeoCount,
            phaseReturnedCount,
            pendingDeliverablesCount,
            phasePct,
            inCriticalWindow,
            isDanger,
            isAllDoneSafe,
            isTeacherBottleneck
        };
    },

    isPhaseDangerAudioMuted() {
        try {
            return typeof localStorage !== 'undefined' && localStorage.getItem('marsket_mute_danger_audio') === '1';
        } catch (e) {
            return false;
        }
    },

    togglePhaseDangerMute() {
        const nextMuted = !this.isPhaseDangerAudioMuted();
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('marsket_mute_danger_audio', nextMuted ? '1' : '0');
            }
        } catch (e) {}
        this.notify(
            nextMuted ? '🔕 Alerta sonora de cierre de fase silenciada en este equipo.' : '🔔 Alerta sonora suave de cierre de fase activada.',
            'info'
        );
        this.render();
    },

    playPhaseDangerChime(phaseKey = 'I') {
        if (this.isFocusCalmMode() || this.isPhaseDangerAudioMuted()) return;
        const playKey = `${state.user?.coId || 'co'}_${phaseKey}`;
        if (this._playedPhaseDangerKey === playKey) return;
        try {
            if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('marsket_chime_' + playKey) === '1') {
                this._playedPhaseDangerKey = playKey;
                return;
            }
        } catch (e) {}

        this._playedPhaseDangerKey = playKey;
        try {
            if (typeof sessionStorage !== 'undefined') {
                sessionStorage.setItem('marsket_chime_' + playKey, '1');
            }
        } catch (e) {}

        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;

            const playTone = (freq, startOffset, duration) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + startOffset);
                gain.gain.setValueAtTime(0.0001, now + startOffset);
                gain.gain.exponentialRampToValueAtTime(0.04, now + startOffset + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + startOffset);
                osc.stop(now + startOffset + duration + 0.02);
            };

            playTone(587.33, 0.0, 0.22);
            playTone(440.00, 0.24, 0.30);
            setTimeout(() => { try { ctx.close(); } catch (e) {} }, 1000);
        } catch (e) {}
    },

    setCeoTrayFilter(mode) {
        this.ceoTrayFilter = (mode === 'URGENT') ? 'URGENT' : 'ALL';
        this.render();
    },

    getDeadlineStatus(dateString, isDelivered = false) {
        if (isDelivered) {
            return {
                text: "✅ ENTREGADO EN PLAZO",
                class: "bg-mars-green/20 text-mars-green border border-mars-green/60 font-black shadow-[0_0_8px_rgba(0,255,102,0.2)]",
                status: 'DELIVERED'
            };
        }
        if(!dateString) return { text: "NO DEFINIDO", class: "bg-slate-800 text-slate-300", status: 'UNDEFINED' };
        const nowTs = Date.now();
        const dlTs = typeof state._parseMadridDateMs === 'function'
            ? state._parseMadridDateMs(dateString, true)
            : new Date(dateString).getTime();
        if (isNaN(dlTs)) return { text: "NO DEFINIDO", class: "bg-slate-800 text-slate-300", status: 'UNDEFINED' };
        const diffHours = (dlTs - nowTs) / (1000 * 60 * 60);
        if (diffHours < 0) {
            return {
                text: "⚠️ PLAZO EXPIRADO",
                class: "bg-red-950/90 text-red-300 border border-red-500 shadow-[0_0_10px_rgba(255,0,0,0.4)] font-bold",
                status: 'EXPIRED'
            };
        }
        if (diffHours < 24) {
            const h = Math.max(1, Math.floor(diffHours));
            return {
                text: `🔥 ¡ÚLTIMAS ${h}H!`,
                class: "bg-red-600 text-white font-black shadow-[0_0_12px_rgba(255,0,0,0.5)]",
                status: 'CRITICAL'
            };
        }
        if (diffHours < 72) {
            const d = Math.floor(diffHours / 24);
            const h = Math.floor(diffHours % 24);
            return {
                text: `⚠️ CIERRE INMINENTE (${d > 0 ? d + 'd ' : ''}${h}h)`,
                class: "bg-amber-400 text-black font-black shadow-[0_0_8px_rgba(255,140,0,0.4)]",
                status: 'URGENT'
            };
        }
        if (diffHours < 168) {
            const d = Math.max(1, Math.floor(diffHours / 24));
            return {
                text: `📅 ESTA SEMANA (${d}d)`,
                class: "bg-mars-yellow text-black font-bold shadow-[0_0_6px_rgba(255,230,0,0.3)]",
                status: 'WARNING'
            };
        }
        const d = Math.floor(diffHours / 24);
        return {
            text: `⏳ EN PLAZO (${d}d)`,
            class: "bg-mars-cyan text-black font-bold",
            status: 'OK'
        };
    },

    getDeliverableUrgencyStyle(def, doc, co) {
        const sched = (state.data?.config?.deliverableSchedule && def?.key && state.data.config.deliverableSchedule[def.key]) || {};
        const dlDateStr = sched.deadline || (state.data?.config?.deadlines && def?.key && state.data.config.deadlines[def.key]) || def?.defaultDate || '';
        const st = doc && typeof doc === 'object' ? doc.status : null;

        if (st === 'SUBMITTED_TO_CEO') {
            return {
                tone: 'PENDING_CEO',
                cardClass: 'border-amber-400/80 bg-amber-950/30 ring-1 ring-amber-400/50',
                rowClass: 'border-amber-500/50 bg-amber-950/25',
                label: '🟡 En Visado CEO',
                textClass: 'text-amber-300'
            };
        }
        if (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO') {
            const subDlStr = (doc && doc.subsanacionDeadline) ? String(doc.subsanacionDeadline) : '';
            if (subDlStr) {
                const subDlTs = (typeof state !== 'undefined' && typeof state._parseMadridDateMs === 'function')
                    ? state._parseMadridDateMs(subDlStr, true)
                    : new Date(subDlStr).getTime();
                const shortSub = subDlStr.slice(8, 10) + '/' + subDlStr.slice(5, 7);
                const isLateSub = Number.isFinite(subDlTs) && Date.now() > subDlTs;
                return {
                    tone: 'RETURNED',
                    cardClass: 'border-red-500/80 bg-red-950/30',
                    rowClass: 'border-red-500/50 bg-red-950/25',
                    label: isLateSub ? `⚠️ Subsanación fuera de plazo (${shortSub})` : `🔴 Subsanar · hasta ${shortSub}`,
                    textClass: 'text-red-300'
                };
            }
            return {
                tone: 'RETURNED',
                cardClass: 'border-red-500/80 bg-red-950/30',
                rowClass: 'border-red-500/50 bg-red-950/25',
                label: '🔴 Subsanar',
                textClass: 'text-red-300'
            };
        }
        if (st === 'DELIVERED_TO_TEACHER') {
            const firstTs = doc?.firstDeliveredAt ? new Date(doc.firstDeliveredAt).getTime() : NaN;
            const dlTs = dlDateStr
                ? ((typeof state !== 'undefined' && typeof state._parseMadridDateMs === 'function') ? state._parseMadridDateMs(dlDateStr, true) : new Date(dlDateStr).getTime())
                : NaN;
            if (Number.isFinite(firstTs) && Number.isFinite(dlTs) && firstTs > dlTs) {
                const effDelayMs = (typeof gamification !== 'undefined' && typeof gamification.computeEffectiveDelayMs === 'function')
                    ? gamification.computeEffectiveDelayMs(dlTs, firstTs)
                    : (firstTs - dlTs);
                const delayLbl = (typeof gamification !== 'undefined' && typeof gamification.formatEffectiveDelayLabel === 'function')
                    ? gamification.formatEffectiveDelayLabel(effDelayMs)
                    : `${Math.max(1, Math.ceil(effDelayMs / 3600000))} h`;
                return {
                    tone: 'DELIVERED_LATE',
                    cardClass: 'border-mars-magenta/50 bg-red-950/25',
                    rowClass: 'border-mars-magenta/40 bg-red-950/20',
                    label: `⚠️ Entregado con retraso (+${delayLbl})`,
                    textClass: 'text-red-300'
                };
            }
            return {
                tone: 'DELIVERED_OK',
                cardClass: 'border-emerald-500/40 bg-emerald-950/15',
                rowClass: 'border-emerald-500/35 bg-emerald-950/15',
                label: '✓ En plazo',
                textClass: 'text-emerald-300'
            };
        }
        if (dlDateStr) {
            const dlTs = (typeof state !== 'undefined' && typeof state._parseMadridDateMs === 'function')
                ? state._parseMadridDateMs(dlDateStr, true)
                : new Date(dlDateStr).getTime();
            if (Number.isFinite(dlTs)) {
                const nowMs = Date.now();
                const diffDays = (dlTs - nowMs) / (1000 * 60 * 60 * 24);
                if (diffDays < 0) {
                    const effDelayMs = (typeof gamification !== 'undefined' && typeof gamification.computeEffectiveDelayMs === 'function')
                        ? gamification.computeEffectiveDelayMs(dlTs, nowMs)
                        : (nowMs - dlTs);
                    const daysLate = Math.max(1, Math.floor(effDelayMs / (1000 * 60 * 60 * 24)));
                    const delayLbl = (typeof gamification !== 'undefined' && typeof gamification.formatEffectiveDelayLabel === 'function')
                        ? gamification.formatEffectiveDelayLabel(effDelayMs)
                        : `${daysLate} d`;
                    return {
                        tone: 'OVERDUE',
                        cardClass: 'border-red-500 bg-red-950/55 ring-1 ring-red-500/60',
                        rowClass: 'border-red-500/70 bg-red-950/40',
                        label: `🚨 Vencido hace ${delayLbl}`,
                        textClass: 'text-red-300 font-black'
                    };
                }
                if (diffDays <= 3) {
                    const daysLeft = Math.max(1, Math.ceil(diffDays));
                    return {
                        tone: 'URGENT',
                        cardClass: 'border-amber-400 bg-amber-950/45 ring-1 ring-amber-400/50',
                        rowClass: 'border-amber-400/65 bg-amber-950/30',
                        label: `⏰ Quedan ${daysLeft} d`,
                        textClass: 'text-amber-300 font-bold'
                    };
                }
                if (diffDays <= 7) {
                    const daysLeft = Math.ceil(diffDays);
                    return {
                        tone: 'SOON',
                        cardClass: 'border-amber-500/45 bg-amber-950/20',
                        rowClass: 'border-amber-500/35 bg-amber-950/15',
                        label: `⏳ Quedan ${daysLeft} d`,
                        textClass: 'text-amber-200'
                    };
                }
            }
        }
        return {
            tone: 'NORMAL',
            cardClass: 'border-slate-800 bg-black/40 hover:border-slate-700',
            rowClass: 'border-slate-800 bg-black/60',
            label: '',
            textClass: 'text-slate-400'
        };
    },

    renderCompanyLogoHtml(co, sizeClass = 'w-14 h-14 sm:w-16 sm:h-16') {
        const hasApprovedLogo = Boolean(co && typeof co.logo === 'string' && co.logo.trim());
        const logoSrc = hasApprovedLogo ? this.escapeAttr(this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(co.logo) : co.logo) : 'logo.png';
        const altName = this.escapeAttr((co && co.name) ? co.name : 'MARS-KET');
        const coId = String((co && co.id) || state.user?.coId || '').trim();
        const isOwnOrAdmin = Boolean(coId && (state.user?.admin || (state.user?.coId && String(state.user.coId) === coId)));
        const canOpenCard = Boolean(
            isOwnOrAdmin &&
            typeof gamification !== 'undefined' &&
            (gamification.isFeatureEnabled('cards', state.data?.config, co, coId) ||
             gamification.isFeatureEnabled('medals', state.data?.config, co, coId))
        );
        const imgTag = `<img src="${logoSrc}" alt="Logo ${altName}" onerror="this.onerror=null;this.src='logo.png';" class="${sizeClass} rounded-lg border border-mars-cyan/40 bg-black/60 p-1.5 object-contain shrink-0${canOpenCard ? '' : ' m-0.5'}">`;
        if (!canOpenCard) return imgTag;
        return `<button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(coId)}', true)" title="Abrir Carta Coleccionable y Vitrina de Medallas" aria-label="Abrir Carta Coleccionable de ${altName}" class="min-h-[44px] min-w-[44px] m-0.5 p-0 bg-transparent border-0 rounded-lg cursor-pointer hover:ring-2 hover:ring-inset hover:ring-mars-cyan transition-all shrink-0 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-mars-cyan inline-flex items-center justify-center">${imgTag}</button>`;
    },

    renderCompanyAvatarHtml(co, sizeClass = 'w-7 h-7 sm:w-8 sm:h-8') {
        const nameStr = String((co && (co.name || co.id)) || 'MK').trim();
        const words = nameStr.split(/[\s\-_\/]+/).filter(Boolean);
        const rawInitials = words.length >= 2
            ? ((words[0][0] || '') + (words[1][0] || ''))
            : nameStr.slice(0, 2);
        const initials = (rawInitials || 'MK').toUpperCase();

        const rawLogo = (co && typeof co.logo === 'string') ? co.logo.trim() : '';
        const resolvedLogo = rawLogo ? (this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(rawLogo) : rawLogo) : '';
        const safeLogo = (resolvedLogo && /^(https?:\/\/|data:image\/|\/?api\/media\/)/i.test(resolvedLogo)) ? resolvedLogo : '';

        if (safeLogo) {
            return `<span class="inline-flex items-center justify-center ${sizeClass} rounded border border-slate-700 bg-black/60 p-0.5 shrink-0 overflow-hidden"><img src="${this.escapeAttr(safeLogo)}" alt="Logo ${this.escapeAttr(nameStr)}" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.classList.remove('hidden');" class="w-full h-full object-contain"><span aria-hidden="true" class="hidden font-orbitron font-bold text-[10px] text-slate-300 leading-none">${this.escapeHTML(initials)}</span></span>`;
        }
        return `<span aria-hidden="true" class="inline-flex items-center justify-center ${sizeClass} rounded border border-slate-700 bg-slate-900 font-orbitron font-bold text-[10px] text-slate-300 shrink-0 leading-none">${this.escapeHTML(initials)}</span>`;
    },

    initTextZoom() {
        if (typeof window === 'undefined' || !window.localStorage) return;
        const currentZoom = localStorage.getItem('marsket_text_zoom') || 'normal';
        this.applyTextZoom(currentZoom);
        this.initFocusMode();
        this.initThemeMode();
    },

    initThemeMode() {
        if (typeof window === 'undefined' || !window.localStorage) return;
        const mode = localStorage.getItem('marsket_theme') || 'night';
        this.applyThemeMode(mode);
    },

    isDayMode() {
        if (typeof document !== 'undefined' && document.documentElement && typeof document.documentElement.getAttribute === 'function' && document.documentElement.getAttribute('data-theme') === 'day') {
            return true;
        }
        try {
            return typeof localStorage !== 'undefined' && localStorage.getItem('marsket_theme') === 'day';
        } catch (e) { return false; }
    },

    toggleThemeMode() {
        const nextMode = this.isDayMode() ? 'night' : 'day';
        this.applyThemeMode(nextMode);
        this.notify(
            nextMode === 'day'
                ? 'Modo Día activado: contraste claro de aula.'
                : 'Modo Noche activado: tema espacial oscuro.',
            'info'
        );
    },

    applyThemeMode(mode) {
        if (typeof document === 'undefined') return;
        const target = mode === 'day' ? 'day' : 'night';
        if (document.documentElement) {
            if (target === 'day' && typeof document.documentElement.setAttribute === 'function') {
                document.documentElement.setAttribute('data-theme', 'day');
            } else if (target !== 'day' && typeof document.documentElement.removeAttribute === 'function') {
                document.documentElement.removeAttribute('data-theme');
            }
        }
        const metaTheme = typeof document.querySelector === 'function' ? document.querySelector('meta[name="theme-color"]') : null;
        if (metaTheme && typeof metaTheme.setAttribute === 'function') {
            metaTheme.setAttribute('content', target === 'day' ? '#f1f5f9' : '#05070f');
        }
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('marsket_theme', target);
            }
        } catch (e) {}
        this.updateThemeButtonUI(target);
    },

    updateThemeButtonUI(mode) {
        const isDay = mode === 'day';
        const btn = typeof document !== 'undefined' && typeof document.getElementById === 'function' ? document.getElementById('hud-btn-theme') : null;
        const hideInCompactHud = Boolean(state.user && !state.user.isVip && !state.user.isStockGuest);
        const themeDisplayCls = hideInCompactHud ? 'hidden' : 'flex';
        const iconSvg = typeof marsIcon === 'function' ? marsIcon(isDay ? 'moon' : 'sun', 'w-4 h-4') : '';
        const actionTxt = isDay ? 'Noche' : 'Día';
        const titleTxt = isDay
            ? 'Volver a Modo Noche (tema espacial oscuro)'
            : 'Cambiar a Modo Día (fondo claro de alta legibilidad)';
        const ariaTxt = isDay ? 'Volver a Modo Noche' : 'Cambiar a Modo Día';
        if (btn) {
            btn.innerHTML = `<span id="hud-theme-label" class="text-xs font-bold inline-flex items-center gap-1">${iconSvg}<span class="hidden sm:inline">${actionTxt}</span></span>`;
            btn.title = titleTxt;
            if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-label', ariaTxt);
            btn.className = isDay
                ? `min-h-[44px] min-w-[44px] px-2 py-1 bg-mars-cyan/15 border-2 border-mars-cyan text-mars-cyan font-mono font-bold text-xs uppercase ${themeDisplayCls} items-center justify-center gap-1 transition-all rounded-sm active:scale-95`
                : `min-h-[44px] min-w-[44px] px-2 py-1 bg-black/60 border border-slate-700 hover:border-mars-cyan text-slate-300 hover:text-mars-cyan font-mono font-bold text-xs uppercase ${themeDisplayCls} items-center justify-center gap-1 transition-all rounded-sm shadow-sm active:scale-95`;
        }
        const loginBtn = typeof document !== 'undefined' && typeof document.getElementById === 'function' ? document.getElementById('login-btn-theme') : null;
        if (loginBtn) {
            loginBtn.innerHTML = `${iconSvg}<span>${actionTxt}</span>`;
            loginBtn.title = titleTxt;
            if (typeof loginBtn.setAttribute === 'function') loginBtn.setAttribute('aria-label', ariaTxt);
            loginBtn.className = isDay
                ? 'min-h-[44px] px-2 sm:px-2.5 py-1.5 bg-mars-cyan/15 border border-mars-cyan text-mars-cyan font-mono font-bold text-[11px] uppercase rounded-sm transition-all inline-flex items-center justify-center gap-1'
                : 'min-h-[44px] px-2 sm:px-2.5 py-1.5 bg-black/60 border border-slate-700 hover:border-mars-cyan text-slate-300 hover:text-mars-cyan font-mono font-bold text-[11px] uppercase rounded-sm transition-all inline-flex items-center justify-center gap-1';
        }
    },

    initFocusMode() {
        if (typeof window === 'undefined' || !window.localStorage) return;
        const mode = localStorage.getItem('marsket_focus_mode') || 'standard';
        this.applyFocusMode(mode);
    },

    isFocusCalmMode() {
        if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-focus-mode') === 'calm') {
            return true;
        }
        try {
            return typeof localStorage !== 'undefined' && localStorage.getItem('marsket_focus_mode') === 'calm';
        } catch(e) { return false; }
    },

    toggleFocusMode() {
        const nextMode = this.isFocusCalmMode() ? 'standard' : 'calm';
        this.applyFocusMode(nextMode);
        this.notify(
            nextMode === 'calm'
                ? 'Modo Calma activado: animaciones y avisos sonoros pausados.'
                : 'Modo Estándar activado: efectos visuales espaciales restaurados.',
            'info'
        );
    },

    applyFocusMode(mode) {
        if (typeof document === 'undefined') return;
        const target = mode === 'calm' ? 'calm' : 'standard';
        if (target === 'calm') {
            document.documentElement.setAttribute('data-focus-mode', 'calm');
        } else {
            document.documentElement.removeAttribute('data-focus-mode');
        }
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('marsket_focus_mode', target);
            }
        } catch(e) {}
        this.updateCalmButtonUI(target);
    },

    updateCalmButtonUI(mode) {
        const isCalm = mode === 'calm';
        const btn = document.getElementById('hud-btn-calm');
        const hideInCompactHud = Boolean(state.user && !state.user.isVip && !state.user.isStockGuest);
        const calmDisplayCls = hideInCompactHud ? 'hidden' : 'flex';
        const flowerSvg = typeof marsIcon === 'function' ? marsIcon('flower', 'w-4 h-4') : '';
        const checkSvg = typeof marsIcon === 'function' ? marsIcon('check', 'w-4 h-4') : '';
        if (btn) {
            btn.innerHTML = `<span id="hud-calm-label" class="text-xs font-bold inline-flex items-center gap-1">${flowerSvg}${isCalm ? `<span class="inline sm:hidden">${checkSvg}</span><span class="hidden sm:inline">Calma ON</span>` : '<span class="hidden sm:inline">Calma</span>'}</span>`;
            btn.title = isCalm ? 'Modo Calma activo (pulsa para volver al modo visual completo)' : 'Activar Modo Calma (detiene parpadeos y avisos sonoros)';
            if (isCalm) {
                btn.className = `min-h-[44px] min-w-[44px] px-2 py-1 bg-emerald-950/70 border-2 border-emerald-400 text-emerald-300 font-mono font-bold text-xs uppercase ${calmDisplayCls} items-center justify-center gap-1 transition-all rounded-sm active:scale-95`;
            } else {
                btn.className = `min-h-[44px] min-w-[44px] px-2 py-1 bg-black/60 border border-slate-700 hover:border-mars-cyan text-slate-300 hover:text-mars-cyan font-mono font-bold text-xs uppercase ${calmDisplayCls} items-center justify-center gap-1 transition-all rounded-sm shadow-sm active:scale-95`;
            }
        }
        const loginBtn = document.getElementById('login-btn-calm');
        if (loginBtn) {
            loginBtn.innerHTML = `${flowerSvg}<span class="sm:hidden">Calma</span><span class="hidden sm:inline">${isCalm ? 'Calma ON' : 'Calma'}</span>`;
            loginBtn.className = isCalm
                ? 'min-h-[44px] px-2 sm:px-2.5 py-1.5 bg-emerald-950/70 border border-emerald-400 text-emerald-300 font-mono font-bold text-[11px] uppercase rounded-sm transition-all inline-flex items-center justify-center gap-1'
                : 'min-h-[44px] px-2 sm:px-2.5 py-1.5 bg-black/60 border border-slate-700 hover:border-mars-cyan text-slate-300 hover:text-mars-cyan font-mono font-bold text-[11px] uppercase rounded-sm transition-all inline-flex items-center justify-center gap-1';
        }
    },

    toggleTextZoom() {
        const levels = ['normal', 'large', 'xlarge'];
        const current = (typeof document !== 'undefined' && document.documentElement.getAttribute('data-text-zoom')) || 'normal';
        const nextIdx = (levels.indexOf(current) + 1) % levels.length;
        const nextZoom = levels[nextIdx];
        this.applyTextZoom(nextZoom);
        const labels = { normal: '100% (Estándar)', large: '110% (Grande)', xlarge: '120% (Extra)' };
        this.notify(`🔠 Tamaño de texto: ${labels[nextZoom] || '100%'}`, 'info');
    },

    applyTextZoom(level) {
        if (typeof document === 'undefined') return;
        const validLevels = ['normal', 'large', 'xlarge'];
        const target = validLevels.includes(level) ? level : 'normal';
        if (target === 'normal') {
            document.documentElement.removeAttribute('data-text-zoom');
        } else {
            document.documentElement.setAttribute('data-text-zoom', target);
        }
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('marsket_text_zoom', target);
            }
        } catch(e) {}
        this.updateZoomButtonUI(target);
    },

    updateZoomButtonUI(level) {
        const lbl = document.getElementById('hud-zoom-label');
        const btn = document.getElementById('hud-btn-zoom');
        const hideInCompactHud = Boolean(state.user && !state.user.isVip && !state.user.isStockGuest);
        const zoomDisplayCls = hideInCompactHud ? 'hidden' : 'flex';
        const labels = { normal: '100%', large: '110%', xlarge: '120%' };
        const text = Object.prototype.hasOwnProperty.call(labels, level) ? labels[level] : '100%';
        if (lbl) lbl.innerText = text;
        if (btn) {
            btn.title = `Tamaño de texto: ${text}. Pulsa para alternar (100% ➔ 110% ➔ 120%)`;
            if (level === 'large' || level === 'xlarge') {
                btn.className = `min-h-[44px] min-w-[44px] px-2.5 py-1.5 bg-mars-cyan/20 border-2 border-mars-cyan text-mars-cyan font-mono font-bold text-xs uppercase ${zoomDisplayCls} items-center justify-center gap-1.5 transition-all rounded-sm shadow-[0_0_10px_rgba(0,240,255,0.3)] active:scale-95`;
            } else {
                btn.className = `min-h-[44px] min-w-[44px] px-2.5 py-1.5 bg-black/60 border border-slate-700 hover:border-mars-cyan text-slate-300 hover:text-mars-cyan font-mono font-bold text-xs uppercase ${zoomDisplayCls} items-center justify-center gap-1.5 transition-all rounded-sm shadow-sm active:scale-95`;
            }
        }
        const loginZoomBtn = document.getElementById('login-btn-zoom');
        if (loginZoomBtn) {
            const typeSvg = typeof marsIcon === 'function' ? marsIcon('type', 'w-4 h-4') : '';
            loginZoomBtn.innerHTML = `${typeSvg}<span>${this.escapeHTML(text)}</span>`;
        }
    },

    setupNavigationHistory() {
        const metaTheme = typeof document !== 'undefined' && typeof document.querySelector === 'function' ? document.querySelector('meta[name="theme-color"]') : null;
        if (metaTheme && typeof metaTheme.setAttribute === 'function') {
            metaTheme.setAttribute('content', this.isDayMode() ? '#f1f5f9' : '#05070f');
        }

        // Al cargar, si history.state?.layer existe, haz replaceState limpio
        if (typeof window !== 'undefined' && window.history && window.history.state && window.history.state.layer !== undefined) {
            try {
                window.history.replaceState({ layer: 0 }, document.title);
            } catch (e) {}
        }

        this._layerStack = [];
        this._layerCounter = 0;
        this._isPoppingState = false;
        this._pendingHistoryBacks = 0;

        if (!this._navHistoryAttached && typeof window !== 'undefined') {
            this._navHistoryAttached = true;
            window.addEventListener('popstate', (e) => {
                if (this._pendingHistoryBacks > 0) {
                    this._pendingHistoryBacks--;
                    return;
                }
                // El listener popstate cierra la capa superior SIN volver a llamar a back
                if (this._layerStack && this._layerStack.length > 0) {
                    this._isPoppingState = true;
                    const topLayer = this._layerStack.pop();
                    if (topLayer && typeof topLayer.closeFn === 'function') {
                        try {
                            topLayer.closeFn(true); // true = skipHistoryBack
                        } catch (err) {
                            console.error("Error en cierre de capa popstate:", err);
                        }
                    }
                    this._isPoppingState = false;
                } else if (e && e.state && e.state.marsNav && typeof state !== 'undefined' && state.user) {
                    this._isPoppingState = true;
                    try {
                        if (this._restoreNavContext(state.user, e.state.marsNav)) {
                            this._lastNavSig = JSON.stringify(this._buildNavSnapshot());
                            this._saveNavContext();
                            this.render();
                        }
                    } catch (err) {
                        console.error("Error restaurando historial marsNav:", err);
                    } finally {
                        this._isPoppingState = false;
                    }
                }
            });
        }

        this.setupKeyboardListeners();
    },

    setupPwaBlackIcon() {
        return this.setupNavigationHistory();
    },

    pushLayer(type, closeFn) {
        this._layerCounter = (this._layerCounter || 0) + 1;
        const n = this._layerCounter;
        this._layerStack = this._layerStack || [];
        const pushedHistory = Boolean(!this._isPoppingState && typeof window !== 'undefined' && window.history && typeof window.history.pushState === 'function');
        this._layerStack.push({ layer: n, type, closeFn, pushedHistory });
        if (pushedHistory) {
            try {
                window.history.pushState({ layer: n, type }, document.title);
            } catch (e) {}
        }
    },

    _repushLayerBypassPopping(type, closeFn) {
        this._layerStack = this._layerStack || [];
        if (this._layerStack.some(l => l.type === type)) return;
        const prevPop = this._isPoppingState;
        this._isPoppingState = false;
        try {
            this.pushLayer(type, closeFn);
        } finally {
            this._isPoppingState = prevPop;
        }
    },

    closeLayer(type, skipHistory = false) {
        this._layerStack = this._layerStack || [];
        if (this._layerStack.length === 0) return;
        const idx = type 
            ? this._layerStack.map(l => l.type).lastIndexOf(type) 
            : this._layerStack.length - 1;
        if (idx !== -1) {
            const removed = this._layerStack.splice(idx, 1)[0];
            const shouldGoBack = Boolean(removed && removed.pushedHistory !== false && !skipHistory && !this._isPoppingState && typeof window !== 'undefined' && window.history);
            if (shouldGoBack) {
                this._pendingHistoryBacks = (this._pendingHistoryBacks || 0) + 1;
                try {
                    window.history.back();
                } catch (e) {
                    this._pendingHistoryBacks = Math.max(0, (this._pendingHistoryBacks || 1) - 1);
                }
            }
        }
    },

    setupKeyboardListeners() {
        if (!this._keyListenerAttached && typeof document !== 'undefined') {
            this._keyListenerAttached = true;
            document.addEventListener('keydown', (e) => {
                const modalOverlay = document.getElementById('modal-overlay');
                const onboardingOverlay = document.getElementById('onboarding-overlay');
                const drawerOverlay = document.getElementById('hud-drawer-overlay');
                const rubricOverlay = document.getElementById('rubric-grader-overlay');
                const isModalOpen = modalOverlay && !modalOverlay.classList.contains('hidden');
                const isOnboardingOpen = onboardingOverlay && !onboardingOverlay.classList.contains('hidden');
                const isDrawerOpen = drawerOverlay && !drawerOverlay.classList.contains('hidden');
                const isRubricOpen = rubricOverlay && !rubricOverlay.classList.contains('hidden');

                const coordDrawerOverlay = this.coordMobileDrawerOpen ? document.getElementById('coord-mobile-drawer') : null;
                const isCoordDrawerOpen = Boolean(coordDrawerOverlay && !coordDrawerOverlay.classList.contains('hidden'));

                if (e.key === 'Escape') {
                    if (isModalOpen) { e.preventDefault(); e.stopImmediatePropagation(); this.requestCloseModal('escape'); return; }
                    if (isDrawerOpen) { e.preventDefault(); e.stopImmediatePropagation(); this.closeDrawer(); return; }
                    if (isOnboardingOpen) { e.preventDefault(); e.stopImmediatePropagation(); this.closeOnboarding(); return; }
                    if (isRubricOpen) {
                        const toolsDet = document.getElementById('rubric-grader-tools-details');
                        if (toolsDet && toolsDet.hasAttribute('open')) {
                            e.preventDefault();
                            e.stopImmediatePropagation();
                            toolsDet.removeAttribute('open');
                            return;
                        }
                        if (typeof this.closeRubricGrader === 'function') { e.preventDefault(); e.stopImmediatePropagation(); this.closeRubricGrader(); return; }
                    }
                    if (this.coordMobileDrawerOpen && typeof this.closeCoordMobileDrawer === 'function') {
                        e.preventDefault();
                        e.stopImmediatePropagation();
                        this.closeCoordMobileDrawer();
                        return;
                    }
                }

                if (e.key === 'Tab' && (isModalOpen || isOnboardingOpen || isDrawerOpen || isRubricOpen || isCoordDrawerOpen)) {
                    const activeOverlay = isModalOpen ? modalOverlay : (isDrawerOpen ? drawerOverlay : (isRubricOpen ? rubricOverlay : (isOnboardingOpen ? onboardingOverlay : coordDrawerOverlay)));
                    const focusable = Array.from(activeOverlay.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter(el => el.offsetParent !== null);
                    if (focusable.length > 0) {
                        const first = focusable[0];
                        const last = focusable[focusable.length - 1];
                        const activeEl = document.activeElement;
                        if (!activeOverlay.contains(activeEl)) {
                            e.preventDefault();
                            (e.shiftKey ? last : first).focus();
                        } else if (e.shiftKey && activeEl === first) {
                            e.preventDefault();
                            last.focus();
                        } else if (!e.shiftKey && activeEl === last) {
                            e.preventDefault();
                            first.focus();
                        }
                    }
                }

                // Keyboard activation for non-native [role="button"][tabindex="0"] (img, tr, div)
                const focusedEl = document.activeElement;
                if (focusedEl && typeof focusedEl.getAttribute === 'function') {
                    const fTag = String(focusedEl.tagName || '').toUpperCase();
                    const fRole = focusedEl.getAttribute('role');
                    if ((e.key === 'Enter' || e.key === ' ') && fRole === 'button' && !['BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT'].includes(fTag) && typeof focusedEl.click === 'function') {
                        e.preventDefault();
                        focusedEl.click();
                        return;
                    }
                    // Arrow navigation inside [role="tablist"]
                    if (fRole === 'tab' && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) && typeof focusedEl.closest === 'function') {
                        const tablist = focusedEl.closest('[role="tablist"]');
                        if (tablist && typeof tablist.querySelectorAll === 'function') {
                            const tabs = Array.from(tablist.querySelectorAll('[role="tab"]:not([disabled])')).filter(el => el.offsetParent !== null && !(el.classList && el.classList.contains('hidden')));
                            const idx = tabs.indexOf(focusedEl);
                            if (idx >= 0 && tabs.length > 0) {
                                e.preventDefault();
                                let nextIdx = idx;
                                if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
                                else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
                                else if (e.key === 'Home') nextIdx = 0;
                                else if (e.key === 'End') nextIdx = tabs.length - 1;
                                if (typeof tabs[nextIdx].focus === 'function') tabs[nextIdx].focus();
                                return;
                            }
                        }
                    }
                    // Arrow navigation inside [role="menu"]
                    if (fRole === 'menuitem' && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) && typeof focusedEl.closest === 'function') {
                        const menu = focusedEl.closest('[role="menu"]');
                        if (menu && typeof menu.querySelectorAll === 'function') {
                            const items = Array.from(menu.querySelectorAll('[role="menuitem"]:not([disabled])')).filter(el => el.offsetParent !== null && !(el.classList && el.classList.contains('hidden')));
                            const idx = items.indexOf(focusedEl);
                            if (idx >= 0 && items.length > 0) {
                                e.preventDefault();
                                let nextIdx = idx;
                                if (e.key === 'ArrowDown') nextIdx = (idx + 1) % items.length;
                                else if (e.key === 'ArrowUp') nextIdx = (idx - 1 + items.length) % items.length;
                                else if (e.key === 'Home') nextIdx = 0;
                                else if (e.key === 'End') nextIdx = items.length - 1;
                                if (typeof items[nextIdx].focus === 'function') items[nextIdx].focus();
                                return;
                            }
                        }
                    }
                }

                // Physical keyboard support for PIN keypad on Login Step 2
                if (!state.user && typeof auth !== 'undefined' && auth.verifiedCoId && !isModalOpen && !isOnboardingOpen && !isDrawerOpen) {
                    const activeTag = document.activeElement ? document.activeElement.tagName : '';
                    if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
                        if (/^[0-9]$/.test(e.key)) {
                            e.preventDefault();
                            auth.press(e.key);
                        } else if (e.key === 'Backspace' || e.key === 'Delete') {
                            e.preventDefault();
                            if (typeof auth.backspace === 'function') auth.backspace();
                            else auth.clear();
                        } else if (e.key === 'Enter' && state.pin.length === 4) {
                            e.preventDefault();
                            auth.verify();
                        }
                    }
                }
            });
        }
    },

    _pushNotificationToCompany(co, targetRole, message, type = 'info', targetMeta = null) {
        if (!co) return;
        co.notifications = co.notifications || [];
        const rawTarget = String(targetRole || 'ALL').toUpperCase();
        const normalizedTarget = rawTarget === 'OPERACIONES' ? 'OPERACIONES_IA' : rawTarget;
        let recipients = [normalizedTarget];
        if (normalizedTarget === 'ALL') {
            recipients = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'];
            if (!co.auxRoleDept) recipients.push('AUXILIAR');
        }
        const now = Date.now();
        const dateStr = new Date().toLocaleString();
        const groupKey = targetMeta && targetMeta.groupKey ? String(targetMeta.groupKey) : '';
        recipients.forEach((roleKey, idx) => {
            if (groupKey === 'orbita_news') {
                const existing = co.notifications.find(n => !n.read && n.role === roleKey && n.target && n.target.groupKey === 'orbita_news');
                if (existing) {
                    const nextCount = (Number(existing.target.count) || 1) + (Number(targetMeta.count) || 1);
                    existing.target = { ...existing.target, ...targetMeta, count: nextCount };
                    existing.message = `📰 Órbita: ${nextCount} ${nextCount === 1 ? 'nueva noticia publicada' : 'nuevas noticias publicadas'} en el periódico.`;
                    existing.date = dateStr;
                    existing.updatedAt = now;
                    existing.readBy = {};
                    return;
                }
            }
            co.notifications.unshift({
                id: 'NOTIF-' + now + '-' + idx + '-' + Math.random().toString(36).substr(2, 4),
                role: roleKey,
                message: message,
                type: type,
                date: dateStr,
                read: false,
                updatedAt: now,
                target: targetMeta || null
            });
        });

        while (co.notifications.length > 60) {
            const lastReadIdx = co.notifications.map(n => !!n.read).lastIndexOf(true);
            if (lastReadIdx !== -1) co.notifications.splice(lastReadIdx, 1);
            else co.notifications.pop();
        }
        co.updatedAt = now;
    },

    pushNotification(coId, targetRole, message, type = 'info', targetMeta = null) {
        if (!coId || coId === 'ADMIN') return;
        if (coId === 'ALL') {
            const companies = state.data?.companies || {};
            let touched = false;
            Object.entries(companies).forEach(([cid, co]) => {
                if (!co || cid === 'ADMIN') return;
                this._pushNotificationToCompany(co, targetRole, message, type, targetMeta);
                touched = true;
            });
            if (touched) state.save();
            return;
        }

        const co = state.data.companies?.[coId];
        if (!co) return;
        this._pushNotificationToCompany(co, targetRole, message, type, targetMeta);
        state.save(coId);
    },

    resolveNotificationTarget(notif) {
        const isAdmin = Boolean(state.user?.admin);
        const coId = state.user?.coId;
        const co = coId ? state.data.companies?.[coId] : null;
        const effectiveRole = this.getEffectiveRole(co) || '';

        if (!notif) {
            return isAdmin ? { view: 'admin' } : { view: 'role_deliverables', section: 'deliverables' };
        }

        const rawNotifRole = String(notif.role || '').toUpperCase();
        let role = (!rawNotifRole || rawNotifRole === 'ALL') ? effectiveRole : rawNotifRole;
        if (role === 'OPERACIONES') role = 'OPERACIONES_IA';
        if (role === 'AUXILIAR' && co?.auxRoleDept) role = this.getEffectiveRole(co);

        const rawExplicit = (notif.target && typeof notif.target === 'object' && notif.target.view)
            ? notif.target
            : ((notif.action && typeof notif.action === 'object' && notif.action.view) ? notif.action : null);
        if (rawExplicit) {
            const explicit = { ...rawExplicit };
            if (explicit.view === 'medal_detail' && explicit.code) {
                return { view: 'medal_detail', code: String(explicit.code) };
            }
            if (explicit.view === 'company_card') {
                return { view: 'company_card' };
            }
            if (!isAdmin && explicit.view === 'dossier') {
                explicit.view = 'role_deliverables';
                explicit.section = explicit.section || (explicit.subTab === 'eval' ? 'grades' : 'deliverables');
            }
            if (explicit.view === 'brand' && role === 'CEO') {
                return { ...explicit, view: 'resolutions', subTab: 'gestiones', anchorId: 'ceo-slogan-approval-panel' };
            }
            if (explicit.view === 'brand' && explicit.subTab === 'slogan') {
                explicit.anchorId = explicit.anchorId || 'brand-slogan-section';
                delete explicit.subTab;
            }
            if (explicit.view === 'mkt-campaigns-section') {
                return { view: 'campaigns', anchorId: 'mkt-campaigns-section' };
            }
            if (explicit.view === 'tech' && !isAdmin && role && role !== 'TECNICO' && role !== 'AUXILIAR') {
                return role === 'CEO' ? { ...explicit, view: 'dashboard' } : { view: 'role_deliverables', section: 'deliverables' };
            }
            return explicit;
        }

        const msg = String(notif.message || '').toLowerCase();
        const rawNotifId = String(notif.id || '');
        if (rawNotifId.startsWith('NOTIF-MEDAL-')) {
            const mMatch = rawNotifId.match(/^NOTIF-MEDAL-([A-Z0-9]+_\d+)-/i);
            if (mMatch) return { view: 'medal_detail', code: mMatch[1].toUpperCase() };
            return { view: 'company_card' };
        }

        // Prensa, Crónica AEE y Tablón de Noticias («Órbita.»)
        if (msg.includes('nota de prensa') || msg.includes('crónica') || msg.includes('tablón de noticias') || msg.includes('aee prensa') || msg.includes('órbita.') || msg.includes('periódico órbita')) {
            return { view: 'news' };
        }

        // Licencia de Lanzamiento AESA (Trámite común visible para toda la empresa)
        if (msg.includes('licencia') || msg.includes('aesa')) {
            if (isAdmin) return { view: 'admin' };
            return { view: 'resolutions', subTab: 'gestiones', anchorId: 'aesa-license-tramite-panel' };
        }

        // Material I+D Especial fuera de catálogo
        if (msg.includes('i+d especial') || msg.includes('material i+d') || msg.includes('fuera de catálogo')) {
            if (role === 'CEO') return { view: 'dashboard', anchorId: 'ceo-special-items-panel' };
            return { view: 'market', marketTab: 'SPECIAL', anchorId: 'tech-special-items-panel' };
        }

        // Bitácora IA
        if (!msg.includes('entregable') && /\b(ia|ai|inteligencia artificial)\b|prompt|bitácora/i.test(msg)) {
            if (role === 'OPERACIONES_IA' || isAdmin) {
                return { view: 'ailog', anchorId: 'ailog-section' };
            }
            const fallbackByRole = { 'CEO': 'dashboard', 'TECNICO': 'engineering', 'FINANZAS': 'finance', 'MARKETING': 'brand' };
            return { view: fallbackByRole[role] || 'dashboard' };
        }

        // Sanciones y Crisis (sin 'expediente' para no colisionar con Slogan/Identidad)
        if (msg.includes('sanción') || msg.includes('disciplin') || msg.includes('crisis')) {
            return { view: 'resolutions', subTab: 'normas', anchorId: 'crisis-resolutions-panel' };
        }

        // Slogan e Identidad
        if (msg.includes('slogan') || msg.includes('eslogan') || msg.includes('logotipo') || msg.includes('identidad corporativa')) {
            if (role === 'MARKETING') return { view: 'brand', anchorId: 'brand-slogan-section' };
            if (role === 'CEO') return { view: 'dashboard' };
            return { view: 'resolutions', subTab: 'gestiones' };
        }

        // Patrocinios y Contratos Comerciales
        if (msg.includes('patrocinio') || msg.includes('contrato comercial')) {
            return { view: 'contracts' };
        }

        // Ledger / Libro Mayor
        if (msg.includes('ledger') || msg.includes('libro mayor')) {
            if (role === 'FINANZAS') return { view: 'finance', subTab: 'ledger' };
            if (role === 'CEO') return { view: 'orders' };
            return { view: 'orders', filter: 'COMPLETADAS', dept: 'TECNICO' };
        }

        // Marketing y Campañas
        if (msg.includes('campaña') || msg.includes('publicit') || msg.includes('marketing') || msg.includes('acción') || msg.includes('paquete')) {
            if (role === 'MARKETING') return { view: 'campaigns', anchorId: 'mkt-campaigns-section' };
            if (role === 'FINANZAS') return { view: 'finance', subTab: 'ledger' };
            if (role === 'CEO') return { view: 'dashboard' };
            return { view: 'orders', filter: 'EN_PROCESO', dept: 'MARKETING' };
        }

        // B2B y Aduanas
        if (msg.includes('b2b') || msg.includes('aduana')) {
            if (role === 'FINANZAS') return { view: 'finance', subTab: 'ledger' };
            if (role === 'OPERACIONES_IA') return { view: 'cart', anchorId: 'ops-orders-tracking-panel' };
            if (role === 'TECNICO') {
                if (msg.includes('devuelto la propuesta') || msg.includes('retirado del mercado') || msg.includes('propuesta b2b')) {
                    return { view: 'tech_workshop' };
                }
                if (msg.includes('publicado en b2b')) return { view: 'market' };
                if (msg.includes('rechaz') || msg.includes('deneg') || msg.includes('cancelad')) {
                    return { view: 'orders', filter: 'DENEGADAS', dept: 'TECNICO' };
                }
                if (msg.includes('aprobó la venta')) return { view: 'orders', filter: 'COMPLETADAS', dept: 'TECNICO' };
                if (msg.includes('autoriz') || msg.includes('conseguido') || msg.includes('formalizado') || msg.includes('compra')) {
                    return { view: 'orders', filter: 'EN_PROCESO', dept: 'TECNICO' };
                }
                return { view: 'market' };
            }
            return { view: 'orders', filter: 'EN_PROCESO', dept: 'TECNICO' };
        }

        // Hoja de Taller y Ensamble
        if (msg.includes('hoja de taller') || msg.includes('taller') || msg.includes('ensambl')) {
            if (role === 'OPERACIONES_IA') return { view: 'cart', anchorId: 'ops-hoja-taller-panel' };
            if (role === 'TECNICO') return { view: 'tech_workshop', anchorId: 'tech-hoja-taller-panel' };
            if (role === 'CEO') return { view: 'role_deliverables', section: 'deliverables', docKey: 'hoja_taller_fyq' };
            return { view: 'orders', filter: 'EN_PROCESO', dept: 'TECNICO' };
        }

        // Órdenes de compra y pedidos
        if (msg.includes('orden') || msg.includes('pedido') || msg.includes('compra') || msg.includes('presupuesto')) {
            if (role === 'OPERACIONES_IA') return { view: 'cart', anchorId: 'ops-orders-tracking-panel' };
            const filter = (msg.includes('rechaz') || msg.includes('denegad')) ? 'DENEGADAS' : ((msg.includes('completad') || msg.includes('ejecutad')) ? 'COMPLETADAS' : 'EN_PROCESO');
            return { view: 'orders', filter: filter, dept: 'TECNICO' };
        }

        // Gobernanza, Denominación, Rol Auxiliar, Inactividad HR, Mociones, Actas
        if (msg.includes('denominación') || msg.includes('mercantil') || msg.includes('auxiliar') || msg.includes('inactividad') || msg.includes('moción') || msg.includes('voto') || msg.includes('acta de comité') || msg.includes('estatutaria')) {
            return { view: 'resolutions' };
        }

        // Calificaciones y notas
        if (msg.includes('calific') || msg.includes('nota') || msg.includes('acta') || msg.includes('rúbrica')) {
            return isAdmin ? { view: 'dossier', subTab: 'eval' } : { view: 'role_deliverables', section: 'grades' };
        }

        // Entregables y visado
        if (msg.includes('entregable') || msg.includes('dossier') || msg.includes('visado') || msg.includes('subsan') || msg.includes('doc_')) {
            return isAdmin ? { view: 'dossier', subTab: 'docs' } : { view: 'role_deliverables', section: 'deliverables' };
        }

        return isAdmin ? { view: 'admin' } : { view: 'role_deliverables', section: 'deliverables' };
    },

    openNotificationTarget(notifId) {
        if (!state.user) return;
        const coId = state.user.coId;
        const co = state.data.companies[coId];
        if (!co) return;

        co.notifications = co.notifications || [];
        const notif = co.notifications.find(n => n.id === notifId);
        const rawRole = String(state.user.role || '').toUpperCase();
        const normRawRole = rawRole === 'OPERACIONES' ? 'OPERACIONES_IA' : rawRole;
        const effectiveRole = String(this.getEffectiveRole(co) || rawRole).toUpperCase();
        if (notif) {
            if (notif.privateToRole) {
                const privRole = String(notif.privateToRole).toUpperCase() === 'OPERACIONES' ? 'OPERACIONES_IA' : String(notif.privateToRole).toUpperCase();
                if (privRole !== normRawRole) return;
            }
            const nRole = String(notif.role || '').toUpperCase();
            const auxDeptNorm = String(co.auxRoleDept || '').toUpperCase();
            const isSharedDeptWithAux = !notif.privateToRole && Boolean(auxDeptNorm) && ((nRole === effectiveRole && auxDeptNorm === effectiveRole) || (effectiveRole === 'OPERACIONES_IA' && nRole === 'OPERACIONES' && (auxDeptNorm === 'OPERACIONES_IA' || auxDeptNorm === 'OPERACIONES')));
            if (!notif.privateToRole && (nRole === 'ALL' || isSharedDeptWithAux)) {
                notif.readBy = notif.readBy || {};
                notif.readBy[rawRole] = true;
            } else {
                notif.read = true;
                state.data.dismissedNotificationIds = state.data.dismissedNotificationIds || [];
                const nidStr = String(notifId);
                if (!state.data.dismissedNotificationIds.includes(nidStr)) {
                    state.data.dismissedNotificationIds.push(nidStr);
                }
            }
            notif.updatedAt = Date.now();
            co.updatedAt = Date.now();
            state.save(coId);
        }

        this.updateBadges();
        this.closeDrawer();
        this.closeModal();

        const target = this.resolveNotificationTarget(notif);
        if (target.view === 'medal_detail' && target.code) {
            if (co.achievements && co.achievements[target.code] && typeof this.openMedalDetailModal === 'function') {
                if (typeof this._markMedalsSeen === 'function') {
                    this._markMedalsSeen(coId, rawRole, co, [{ code: target.code, ach: co.achievements[target.code] }]);
                }
                this.openMedalDetailModal(coId, target.code);
            } else if (typeof this.openCompanyCardModal === 'function') {
                this.openCompanyCardModal(coId, true);
            }
            return;
        }
        if (target.view === 'company_card') {
            if (typeof this.openCompanyCardModal === 'function') {
                this.openCompanyCardModal(coId, true);
            }
            return;
        }
        if (target.dept || target.deptFilter) this.ordersDeptFilter = target.dept || target.deptFilter;
        if (target.filter) this.ordersFilterTab = target.filter;
        if (target.view === 'tech_workshop' && target.anchorId === 'tech-hoja-taller-panel') {
            this.workshopTab = 'hoja';
        }

        if (target.view === 'role_deliverables' && target.docKey) {
            const docPhase = typeof this.getDeliverablePhase === 'function'
                ? this.getDeliverablePhase(target.docKey)
                : ((typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(d => d && d.key === target.docKey)?.phase || null);
            if (docPhase) target.phase = docPhase;
            this.roleDeliverablesStatus = 'ALL';
        }

        if (target.view) {
            this.navigate(target.view, target);
        }

        if (target.subTab) {
            if (target.view === 'dossier' && typeof this.showDossierTab === 'function' && state.user?.admin) {
                if (target.anchorId) this._pendingAnchorId = target.anchorId;
                this.showDossierTab(target.subTab);
            } else if (target.view === 'company' && typeof this.setCompanySubTab === 'function') {
                if (target.anchorId) this._pendingAnchorId = target.anchorId;
                this.setCompanySubTab(target.subTab);
            }
        }

        if (target.docKey && typeof this.inspectDeliverableDrawer === 'function') {
            setTimeout(() => {
                this.inspectDeliverableDrawer(coId, target.docKey);
            }, 300);
        }

        if (!target.view && target.anchorId) {
            this.scrollToAnchor(target.anchorId, { highlight: true, behavior: 'smooth' });
        }
    },

    formatLedgerDeptLabel(dept) {
        const key = String(dept || '').toUpperCase().trim();
        const map = {
            'OPERACIONES_IA': 'Operaciones e IA',
            'OPERACIONES': 'Operaciones e IA',
            'TECNICO': 'Técnico / I+D',
            'FINANZAS': 'Finanzas',
            'MARKETING': 'Marketing',
            'CEO': 'Dirección / Contratos',
            'ADUANA_B2B': 'Mercado B2B',
            'TASAS_ADMINISTRATIVAS': 'Tasas AEE',
            'REGISTRO_MERCANTIL': 'Registro Mercantil',
            'CONTRATO_COMERCIAL': 'Contrato Comercial',
            'PATROCINIO': 'Patrocinio',
            'DOCENTE': 'Claustro / AEE',
            'CLAUSTRO': 'Claustro / AEE'
        };
        if (map[key]) return map[key];
        return key ? key.replace(/_/g, ' ') : 'General';
    },

    formatHojaActionLabel(action) {
        const key = String(action || '').toUpperCase().trim();
        const map = {
            'ENVIO_A_TALLER': '📤 Enviado a Taller',
            'ACTUALIZACION_A_TALLER': '🔄 Actualizado a Taller',
            'ENVIO_TECNICO': '📤 Enviado por Técnico',
            'REVISION_TALLER_OK': '✅ Montaje validado en Taller',
            'INCIDENCIA_TALLER': '⚠️ Incidencia en Taller',
            'ELEVADO_A_CEO': '🚀 Elevado al CEO',
            'VISADO_CEO': '🏛️ Visado y entregado a FyQ',
            'DEVUELTO_CEO': '↩️ Devuelto por CEO',
            'SUBSANADO_CEO': '🔄 Subsanado al Docente'
        };
        if (map[key]) return map[key];
        return key ? key.replace(/_/g, ' ') : 'Actualización';
    },

    renderWorkflowTracker(steps, currentIndex) {
        if (!steps || !steps.length) return '';
        const n = steps.length;
        const clampedIndex = Math.max(0, Math.min(n, Number(currentIndex) || 0));
        const edgePct = (100 / (n * 2)).toFixed(4);
        const activeWidth = n > 1 ? Math.min(100, Math.max(0, (Math.min(clampedIndex, n - 1) / (n - 1)) * 100)) : 0;

        let html = `<div class="relative flex items-start w-full mt-4 mb-5" role="list" aria-label="Progreso del flujo operativo">`;
        html += `<div class="pointer-events-none absolute top-3 sm:top-3.5 -translate-y-1/2 h-1 bg-slate-800 z-0" style="left: ${edgePct}%; right: ${edgePct}%;">`;
        html += `<div class="h-full bg-mars-green transition-all duration-500" style="width: ${activeWidth}%"></div>`;
        html += `</div>`;
        
        steps.forEach((step, idx) => {
            const cleanStep = String(step || '').replace(/^\d+\.\s*/, '');
            const isCompleted = idx < clampedIndex;
            const isCurrent = idx === clampedIndex;
            const colorClass = isCompleted
                ? 'bg-mars-green text-black border-mars-green shadow-[0_0_10px_#00ff66]'
                : (isCurrent
                    ? 'bg-slate-900 text-mars-cyan border-mars-cyan font-black shadow-[0_0_8px_rgba(0,240,255,0.3)]'
                    : 'bg-slate-900 text-slate-400 border-slate-700');
            const textClass = isCompleted ? 'text-mars-green font-bold' : (isCurrent ? 'text-mars-cyan font-bold' : 'text-slate-300');
            html += `
            <div role="listitem" class="relative z-10 flex-1 min-w-0 flex flex-col items-center gap-2 px-0.5 sm:px-1.5">
                <div class="w-6 h-6 sm:w-7 sm:h-7 shrink-0 rounded-full border-2 flex items-center justify-center text-xs font-black transition-all duration-300 ${colorClass}">
                    ${isCompleted ? '✓' : idx + 1}
                </div>
                <span class="text-[11px] sm:text-xs font-sans uppercase tracking-normal sm:tracking-wide text-center leading-tight break-words w-full ${textClass}">${this.escapeHTML(cleanStep)}</span>
            </div>`;
        });
        html += `</div>`;
        return html;
    },

    showWelcomeModal(force = false) {
        return this.showOnboarding(force);
    },

    getOnboardingContent(role) {
        let targetRole = role || 'CEO';
        if (targetRole === 'OPERACIONES') targetRole = 'OPERACIONES_IA';
        if (targetRole === 'SECRETARIO') targetRole = 'AUXILIAR';

        const isDocente = targetRole === 'DOCENTE';
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const coId = state.user?.coId;
        const co = coId ? state.data.companies?.[coId] : null;
        const docs = co?.deliverables || {};

        if (isDocente) {
            if (state.user && !state.user.admin) {
                return `
                <div class="terminal-border border-dashed p-6 text-center text-mars-magenta font-mono text-xs uppercase bg-black/60">
                    🔒 Acceso denegado: El perfil y manual del Claustro Docente está reservado exclusivamente a profesores evaluadores.
                </div>`;
            }
            const isCoord = Boolean(state.user && state.user.role && state.user.role.startsWith('COORD_'));
            return `
            <div class="space-y-4 font-mono text-xs leading-relaxed text-slate-200">
                <!-- 1. Encabezado Operativo y Ficha de Puesto -->
                <div class="bg-mars-cyan/10 border-l-4 border-mars-cyan p-3.5 bg-slate-950">
                    <div class="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                        <span class="text-xs font-black uppercase text-mars-cyan tracking-wider">🎓 PUESTO: CLAUSTRO DOCENTE // EVALUADOR INTERDISCIPLINAR</span>
                        <span class="text-[10px] bg-black text-mars-green border border-mars-green/40 px-2 py-0.5 font-bold uppercase">v${typeof APP_VERSION !== 'undefined' ? APP_VERSION : '2.0.02'} OFICIAL</span>
                    </div>
                    <p class="text-white text-xs font-semibold leading-relaxed mb-3">
                        Supervisar el aprendizaje competencial de las 6 materias LOMLOE, evaluar los <strong>24 entregables oficiales</strong> en Google Drive mediante rúbricas ponderadas (0-10), arbitrar trámites aduaneros y coordinar las startups del consorcio.
                    </p>

                    <!-- Bloque Checklist de Aula en 3 Minutos -->
                    <div class="bg-slate-900/90 border border-mars-cyan/30 p-2.5 rounded mb-3">
                        <p class="text-mars-cyan font-black uppercase text-[11px] mb-1.5 flex items-center gap-1.5">
                            <span>⚡ TU RUTINA DE AULA EN 3 MINUTOS (CHECKLIST DE ENTRADA):</span>
                        </p>
                        <ul class="space-y-2 text-xs text-slate-300 pl-1">
                            <li>[ ] <strong>1. Filtra por clases con entregas pendientes (🟡 N):</strong> En el <strong>Filtro de Clases</strong> superior, pulsa sobre la clase que quieras revisar (A–F).</li>
                            <li>[ ] <strong>2. Consulta el Asistente Contextual:</strong> El monitor <em>"¿Qué me toca hacer hoy?"</em> detecta tu materia y fase activa. Pulsa <strong class="text-mars-cyan">[👉 Calificar siguiente pendiente ➔]</strong> para abrir la empresa directa.</li>
                            <li>[ ] <strong>3. Califica o Devuelve en 1 Clic:</strong> Abre el Google Doc del alumno en la columna derecha. Califica con notas de <strong>0 a 10</strong> o pulsa <strong class="text-red-400">[↩ Pedir corrección]</strong> si el enlace está privado o incompleto.</li>
                            ${(isCoord || ['FYQ', 'LYE', 'LEN', 'MAT'].includes(String(state.user?.role || '').toUpperCase())) ? `<li>[ ] <strong>4. Resuelve Validaciones:</strong> En tu pestaña de trámites autoriza licencias AESA y vuelos (FYQ), trigonometría de vuelos (MAT), acciones de marketing (LYE), publicaciones de prensa (LEN) o compraventas (Coordinación).</li>` : ''}
                        </ul>
                    </div>

                    <!-- Botones de Navegación Rápida Docente -->
                    <div class="pt-1 flex flex-wrap gap-2">
                        <button type="button" onclick="ui.closeModal(); ui.navigateAdmin('eval', { mode: 'aula' });" class="text-xs bg-mars-cyan text-black px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px] hover:bg-white transition-all shadow-sm">Ir a Rúbricas y Entregas</button>
                        ${(isCoord || ['FYQ', 'LYE', 'LEN', 'MAT'].includes(String(state.user?.role || '').toUpperCase())) ? `<button type="button" onclick="ui.closeModal(); ui.navigateAdmin('dash', { mode: 'aula', dashFilter: 'PENDING' });" class="text-xs bg-mars-yellow text-black px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px] hover:bg-white transition-all shadow-sm">Ir a Validaciones y Aduana</button>` : ''}
                        <button type="button" onclick="ui.closeModal(); ui.navigateAdmin('contracts', { mode: 'aula' });" class="text-xs bg-slate-800 border border-slate-600 text-white px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px] hover:bg-slate-700 transition-all">Ir a Contratos &amp; Misiones</button>
                        ${isCoord ? `<button type="button" onclick="ui.closeModal(); ui.navigateAdmin('startups', { mode: 'coord' });" class="text-xs bg-amber-400 text-black px-3.5 py-2 font-black font-mono uppercase rounded min-h-[44px] hover:bg-white transition-all inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('key', 'w-4 h-4') : ''}<span>Llavero de Startups (TIC)</span></button>` : ''}
                    </div>
                </div>

                <!-- 2. Matriz Oficial de Evaluación por Asignaturas (24 Entregables y 100% Ponderado) -->
                <div class="bg-slate-950 border border-slate-800 p-3.5">
                    <div class="flex justify-between items-center mb-2 flex-wrap gap-1">
                        <p class="text-mars-cyan font-bold uppercase text-xs flex items-center gap-1.5">
                            <span>📁 Matriz Oficial de Evaluación por Asignatura (24 Entregables):</span>
                        </p>
                        <span class="text-[10px] text-slate-400 font-mono">100% ACTA GENERAL LOMLOE</span>
                    </div>

                    <div class="space-y-3">
                        <!-- FYQ -->
                        <div class="bg-black/60 border border-cyan-500/40 p-2.5 rounded">
                            <div class="flex justify-between items-center border-b border-slate-800 pb-1 mb-1.5">
                                <span class="text-cyan-400 font-bold uppercase text-xs">🧪 Física y Química (25% del Proyecto)</span>
                                <span class="text-[11px] font-mono text-cyan-300">6 Criterios</span>
                            </div>
                            <ul class="text-xs text-slate-300 space-y-1 pl-1">
                                <li>• <strong>1. Informe Preliminar, Boceto y Foto (10%):</strong> Fase I (Dpto. Técnico). Enlace a Docs.</li>
                                <li>• <strong>2. Hoja Oficial de Taller y BOM (10%):</strong> Fase III (Técnico + Operaciones).</li>
                                <li>• <strong>3. Diario de Vuelo — Fase III (10%):</strong> Fase III (Operaciones e IA).</li>
                                <li>• <strong>4. Informe Técnico Final Exhaustivo (20%):</strong> Fase IV (Dpto. Técnico).</li>
                                <li>• <strong>5. Prototipo Físico y Prueba de Lanzamiento (30%):</strong> Fases II a V (Evaluación directa en aula).</li>
                                <li>• <strong>6. Media de Test de Rol y Defensa Q&amp;A (20%):</strong> Fases I a IV (Evaluación directa en aula).</li>
                                <li class="text-amber-400 pt-0.5">• <em>Trámite en Aduana:</em> Autorización de Licencia de Vuelo AESA (50 €v).</li>
                            </ul>
                        </div>

                        <!-- LYE -->
                        <div class="bg-black/60 border border-mars-pink/60 p-2.5 rounded">
                            <div class="flex justify-between items-center border-b border-slate-800 pb-1 mb-1.5">
                                <span class="text-mars-pink-soft font-bold uppercase text-xs">💼 Liderazgo y Emprendimiento (40% del Proyecto)</span>
                                <span class="text-[11px] font-mono text-mars-pink-soft">7 Criterios</span>
                            </div>
                            <ul class="text-xs text-slate-300 space-y-1 pl-1">
                                <li>• <strong>1A. Nombre, Logo y Tagline (10%):</strong> Fase I (Marketing).</li>
                                <li>• <strong>1B. Identidad de Marca y Manual (10%):</strong> Fase III (Marketing).</li>
                                <li>• <strong>2. Business Model — Documento Escrito (25%):</strong> Fase III (Marketing).</li>
                                <li>• <strong>3. Business Model Canvas (15%):</strong> Fase IV (Marketing).</li>
                                <li>• <strong>4A. Diario de Decisiones e IA Dic (10%):</strong> Fase I (Operaciones e IA).</li>
                                <li>• <strong>4B. Diario de Decisiones e IA Abr (10%):</strong> Fase IV (Operaciones e IA).</li>
                                <li>• <strong>Defensas Orales de Emprendimiento (20%):</strong> Fases I a V (Evaluación directa en aula).</li>
                                <li class="text-amber-400 pt-0.5">• <em>Trámite en Aduana:</em> Validación de Fichas de Campaña Publicitaria.</li>
                            </ul>
                        </div>

                        <!-- LEN -->
                        <div class="bg-black/60 border border-slate-700 p-2.5 rounded">
                            <div class="flex justify-between items-center border-b border-slate-800 pb-1 mb-1.5">
                                <span class="text-cyan-300 font-bold uppercase text-xs">📚 Lengua Castellana (15% del Proyecto)</span>
                                <span class="text-[11px] font-mono text-cyan-300">6 Criterios</span>
                            </div>
                            <ul class="text-xs text-slate-300 space-y-1 pl-1">
                                <li>• <strong>1. Producción Oral / Pitch (50%):</strong> Fases I a V (Evaluación directa en aula).</li>
                                <li>• <strong>2. Dossier para Inversores (40%):</strong> Fase IV (Marketing).</li>
                                <li>• <strong>3. Nota de prensa (2,5%):</strong> Fase I (CEO).</li>
                                <li>• <strong>4. Anuncio publicitario (2,5%):</strong> Fase II (Marketing).</li>
                                <li>• <strong>5. Reportaje (2,5%):</strong> Fase III (CEO).</li>
                                <li>• <strong>6. Noticia (2,5%):</strong> Fase IV (CEO).</li>
                            </ul>
                        </div>

                        <!-- ECO -->
                        <div class="bg-black/60 border border-emerald-500/40 p-2.5 rounded">
                            <div class="flex justify-between items-center border-b border-slate-800 pb-1 mb-1.5">
                                <span class="text-emerald-400 font-bold uppercase text-xs">📈 Economía (10% del Proyecto)</span>
                                <span class="text-[10px] font-mono text-emerald-300">4 Criterios · 25% c/u</span>
                            </div>
                            <ul class="text-[11px] text-slate-300 space-y-1 pl-1">
                                <li>• <strong>Presupuesto inicial (25%):</strong> Fase I (Dpto. Financiero).</li>
                                <li>• <strong>Libro de registro de ingresos y gastos FII (25%):</strong> Fase II (Dpto. Financiero).</li>
                                <li>• <strong>Libro de registro de ingresos y gastos FIII (25%):</strong> Fase III (Dpto. Financiero).</li>
                                <li>• <strong>Análisis y reflexión económica (25%):</strong> Fase IV (Dpto. Financiero).</li>
                            </ul>
                        </div>

                        <!-- MAT & ING -->
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div class="bg-black/60 border border-amber-500/40 p-2.5 rounded">
                                <div class="flex justify-between items-center border-b border-slate-800 pb-1 mb-1">
                                    <span class="text-amber-400 font-bold uppercase text-[11px]">📐 Matemáticas (5%)</span>
                                    <span class="text-[10px] font-mono text-amber-300">4 Criterios (Fase II)</span>
                                </div>
                                <ul class="text-[10px] text-slate-300 space-y-0.5 pl-1">
                                    <li>• Goniómetro (25%, Ops.)</li>
                                    <li>• Distancia Fija Conocida (25%, Ops.)</li>
                                    <li>• Dos Mediciones Angulares (25%, Ops.)</li>
                                    <li>• Informe Comparativo Final (25%, CEO)</li>
                                    <li class="text-slate-400 italic">3 primeros por Operaciones e IA · 4.º por CEO.</li>
                                </ul>
                            </div>
                            <div class="bg-black/60 border border-mars-pink/60 p-2.5 rounded">
                                <div class="flex justify-between items-center border-b border-slate-800 pb-1 mb-1">
                                    <span class="text-mars-pink-soft font-bold uppercase text-[11px]">🇬🇧 Inglés (5%)</span>
                                    <span class="text-[10px] font-mono text-mars-pink-soft">2 Criterios</span>
                                </div>
                                <ul class="text-[10px] text-slate-300 space-y-0.5 pl-1">
                                    <li>• 1. Expresión Oral / Micro-Pitch (70%) — Fases I a V</li>
                                    <li>• 2. Expresión Escrita / Fichas (30%) — Fases I a IV</li>
                                    <li class="text-slate-400 italic">Evaluación directa en aula.</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 3. Manual Exhaustivo y Procedimientos de Gestión (Desplegable) -->
                <details class="bg-black/60 border border-slate-800 p-2.5 rounded text-xs">
                    <summary class="cursor-pointer text-mars-cyan font-bold uppercase select-none flex items-center justify-between">
                        <span>⚙️ Manual Exhaustivo de Gestión Docente (Modo Aula &amp; Modo TIC)</span>
                        <span class="text-slate-400 text-[10px] font-mono">Ver detalle ▼</span>
                    </summary>
                    <div class="mt-2.5 space-y-3 text-slate-300 border-t border-slate-800 pt-2.5 leading-relaxed text-xs">
                        <div>
                            <strong class="text-white uppercase block mb-1">1. Subsanación de Entregas con Motivo Tipificado:</strong>
                            <p>Si un documento está en modo privado, no abre o está incompleto, no pongas un 0 provisional. Pulsa <strong class="text-red-400">[↩ Subsanar]</strong> junto al documento en evidencias adjuntas, selecciona el motivo tipificado (o redacta la corrección docente) y la app notificará a la startup abriendo la reentrega.</p>
                        </div>
                        <div>
                            <strong class="text-white uppercase block mb-1">2. Arbitraje de Aduana B2B (Anti-Doble Venta):</strong>
                            <p>En compras de 2ª mano entre startups, el material sigue el circuito <em>Técnico propone ➔ Finanzas autoriza ➔ Aduana valida</em>. Al aprobar el traspaso en Aduana, el sistema transfiere los fondos y, si hubiera solicitudes duplicadas de otras empresas por esa misma pieza única, las cancela y reembolsa de inmediato el 100% en sus respectivos balances.</p>
                        </div>
                        <div>
                            <strong class="text-white uppercase block mb-1">3. Liquidación de Contratos Comerciales (Fases I a IV):</strong>
                            <p>El CEO firma 1 contrato comercial durante los 3 primeros días lectivos de cada fase. Al cierre de fase, el docente comprueba en la pestaña <strong>Contratos &amp; Misiones</strong> si cumplieron el hito y pulsa <strong class="text-mars-green">[Aprobar Recompensa]</strong> o <strong class="text-mars-magenta">[Penalizar]</strong>.</p>
                        </div>
                        ${isCoord ? `
                        <div class="border-t border-slate-800 pt-2">
                            <strong class="text-amber-400 uppercase block mb-1">4. Funciones de Coordinación y TIC (Modo TIC):</strong>
                            <ul class="space-y-1 text-slate-300 pl-2">
                                <li>• <strong>Llavero Maestro:</strong> Genera PINs de acceso para los alumnos e imprime tarjetas en PDF A4.</li>
                                <li>• <strong>Cronograma Maestro:</strong> Abre o bloquea fechas límite para los 24 entregables y responde sugerencias del alumnado.</li>
                                <li>• <strong>Catálogo Oficial Imprimible:</strong> Descarga el catálogo limpio en PDF A4 o CSV sin piezas especiales de I+D.</li>
                                <li>• <strong>Crónicas Nano Banana 3:</strong> Publica noticias con texto enriquecido y portadas de IA.</li>
                                <li>• <strong>Copias Cloud CDMON:</strong> Descarga snapshots JSON de seguridad o fuerza sincronización en la nube.</li>
                            </ul>
                        </div>` : ''}
                    </div>
                </details>

                <!-- 4. Aviso Clave -->
                <div class="bg-slate-900/80 border border-amber-400/40 p-3.5 text-xs text-slate-300 space-y-1">
                    <p class="text-amber-400 font-bold uppercase text-xs mb-1">⚠️ Aviso Clave y Protección del Menor:</p>
                    <p>Los enlaces de Google Drive deben estar en modo <em>"Fomento centros de enseñanza (Lector)"</em>. Exige el cumplimiento estricto de la política <strong>Zero-PII</strong> (sin nombres ni datos personales de alumnos en los documentos).</p>
                    <p class="text-[11px] text-slate-400 pt-1 border-t border-slate-800">Cualquier consulta o reporte disciplinario debe gestionarse mediante motivos tipificados en la plataforma.</p>
                </div>
            </div>`;
        }

        // Estructura limpia de 3 bloques para los 6 roles de alumno
        const activePhaseKey = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        let roleDeliverables = targetRole === 'CEO'
            ? defs.filter(d => d.role === 'CEO')
            : defs.filter(d => d.role === targetRole || (targetRole === 'OPERACIONES_IA' && d.role === 'OPERACIONES'));
        if (!state.user?.admin && targetRole !== 'CEO') {
            roleDeliverables = roleDeliverables.filter(d => !this.isDeliverableLocked(d.key, co));
        }
        const roleDeliverablesHtml = roleDeliverables.length > 0 ? roleDeliverables.map(d => {
            const docObj = docs[d.key];
            const isLocked = this.isDeliverableLocked(d.key, co);
            const dPhase = (typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
            const lockLabel = isLocked ? '<span class="text-amber-400 font-bold">[🔒 BLOQUEADO]</span>' : '<span class="text-mars-green font-bold">[🟢 ACTIVO]</span>';
            const statusLabel = docObj?.status === 'DELIVERED_TO_TEACHER'
                ? '<span class="text-mars-green font-bold">✓ Entregado</span>'
                : (docObj?.status === 'SUBMITTED_TO_CEO'
                    ? '<span class="text-mars-yellow font-bold">🟡 En Revisión CEO</span>'
                    : ((docObj?.status === 'CEO_REVISION' || docObj?.status === 'DEVUELTO_A_TECNICO')
                        ? '<span class="text-red-400 font-bold">🔴 Subsanar</span>'
                        : '<span class="text-mars-magenta font-bold">⏳ Pendiente</span>'));
            const deptTag = targetRole === 'CEO' ? `<span class="text-mars-cyan font-mono text-[10px]">[FASE ${this.escapeHTML(dPhase)}]</span> ` : '';
            const tplUrl = this.getDeliverableTemplateUrl(d.key);
            let tplBadge = '';
            if (tplUrl) {
                if (this.isDocsEditorUrl(tplUrl)) {
                    const viewUrl = this.sanitizeDriveUrl(this.getGoogleViewUrl(tplUrl));
                    const copyUrl = this.sanitizeDriveUrl(this.getGoogleCopyUrl(tplUrl));
                    if (viewUrl || copyUrl) {
                        tplBadge = `<span class="inline-flex flex-wrap items-center gap-1 mt-1 sm:mt-0 sm:ml-2">${viewUrl ? `<a href="${viewUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-[11px] text-cyan-300 hover:border-cyan-400 hover:text-white font-mono transition-colors">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Ver Plantilla Oficial ↗</span></a>` : ''}${copyUrl ? `<a href="${copyUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1.5 bg-cyan-950/60 border border-mars-cyan/50 rounded text-[11px] text-mars-cyan hover:bg-mars-cyan hover:text-black font-mono font-bold transition-colors">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4') : ''}<span>Hacer Copia en Drive ↗</span></a>` : ''}</span>`;
                    }
                } else {
                    const safeSingleTpl = this.sanitizeDriveUrl(tplUrl);
                    if (safeSingleTpl) {
                        tplBadge = `<a href="${safeSingleTpl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-[11px] text-cyan-300 hover:border-cyan-400 hover:text-white font-mono ml-1.5 transition-colors">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Plantilla Drive ↗</span></a>`;
                    }
                }
            }
            return `<li class="border-b border-slate-800/80 py-2 flex justify-between items-center gap-2 flex-wrap"><span class="flex flex-wrap items-center gap-1.5">${deptTag}<strong class="text-white">${this.escapeHTML(d.shortName || d.name)}</strong> <span class="text-slate-400">(${this.escapeHTML(d.subject)})</span>: ${statusLabel}${tplBadge}</span>${lockLabel}</li>`;
        }).join('') : '<li class="text-slate-400 italic">No tienes entregables curriculares activos asignados directamente a tu rol en esta fase. Supervisa o asiste al equipo en Entregables &amp; Dossier.</li>';

        let roleTitle = '';
        let roleDesc = '';
        let checklist3Min = '';
        let teamChain = '';
        let contingencyHtml = '';
        let roleButtons = '';
        let roleWarning = '';

        switch(targetRole) {
            case 'CEO':
                roleTitle = 'DIRECCIÓN GENERAL // CEO';
                roleDesc = 'Visar entregables del equipo en Google Drive, gestionar la Licencia AESA, firmar Contratos Comerciales y entregar tus hitos propios (Prensa/Reportaje/Noticia e Informe Comparativo Final).';
                checklist3Min = `
                <ul class="space-y-1.5 text-xs text-slate-300 pl-1 font-sans">
                    <li>[ ] <strong>1. Bandeja de Visado:</strong> En <strong>[🎖️ Sala de Mando]</strong>, abre los Google Docs de tu equipo, revisa permisos y pulsa <strong>[✓ VISAR Y ENTREGAR AL DOCENTE]</strong>.</li>
                    <li>[ ] <strong>2. AESA y Contratos:</strong> Cuando Técnico entregue el <em>Informe Preliminar</em>, tramita la <strong>Licencia AESA (50 €v)</strong>; cuando Finanzas entregue el <em>Presupuesto inicial</em>, firma un <strong>Contrato</strong> en <strong>[🚀 MI STARTUP]</strong>.</li>
                    <li>[ ] <strong>3. Entregas propias y Trámites:</strong> Entrega en fecha tu <em>Nota de prensa</em> (F-I), <em>4. Informe Comparativo Final</em> (MAT, F-II), <em>Reportaje</em> (F-III) y <em>Noticia</em> (F-IV), y entra en <strong>[⚖️ Trámites]</strong> para Actas o votaciones.</li>
                </ul>`;
                teamChain = `Tus directores (Técnico, Finanzas, Marketing, Operaciones) redactan en Google Drive ➔ Tú revisas y visas ➔ Elevas la entrega al Claustro Docente.`;
                contingencyHtml = `
                <details class="bg-black/60 border border-slate-800 p-2.5 rounded text-xs mt-3">
                    <summary class="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer text-mars-cyan font-bold uppercase select-none"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4') : ''}<span>Procedimientos Especiales (Sanciones y Gobernanza)</span></span></summary>
                    <div class="mt-2 space-y-2 text-slate-300 border-t border-slate-800 pt-2 leading-relaxed font-sans">
                        <p>• <strong>Expediente AEE:</strong> Cuando un docente registra o retira una sanción, el sistema avisa automáticamente a todo el equipo y archiva el expediente en <strong>[⚖️ Trámites]</strong> (sin necesidad de redactar comunicado).</p>
                        <p>• <strong>Asamblea y Actas:</strong> En <strong>[⚖️ Trámites]</strong> convoca votaciones, registra las actas de dirección (exclusivo CEO) y gestiona al Socio Auxiliar.</p>
                        <p>• <strong>Devolución de entregables:</strong> Si un documento no cumple la rúbrica o tiene permisos cerrados, pulsa <strong>[↩ DEVOLVER]</strong> para que el departamento subsane.</p>
                    </div>
                </details>`;
                roleButtons = `
                    <button type="button" onclick="ui.navigate('dashboard'); ui.closeModal();" class="text-xs bg-mars-cyan text-black px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Sala de Mando</button>
                    <button type="button" onclick="ui.navigate('contracts'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px] inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4') : ''}<span>Ir a MI STARTUP</span></button>
                    <button type="button" onclick="ui.navigate('resolutions'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Trámites</button>
                `;
                roleWarning = 'Nunca apruebes un documento sin abrir su enlace de Google Drive para comprobar que está completo y compartido con «Fomento centros de enseñanza (Lector)».';
                break;

            case 'TECNICO':
                roleTitle = 'DPTO. TÉCNICO // I+D';
                roleDesc = 'Entregar el Informe Técnico Preliminar (para desbloquear la Licencia AESA) y gestionar todo el ciclo técnico desde ⚙️ Ingeniería (SUPER-MARSKET, Taller y Banco I+D).';
                checklist3Min = `
                <ul class="space-y-1.5 text-xs text-slate-300 pl-1 font-sans">
                    <li>[ ] <strong>1. Informe Preliminar (Fase I):</strong> En <strong>[📤 Entregables &amp; Dossier]</strong>, sube el enlace del Preliminar para que el CEO pueda pedir la <strong>Licencia de Vuelo AESA</strong>.</li>
                    <li>[ ] <strong>2. Comprar y montar:</strong> Entra en <strong>[⚙️ Ingeniería] ➔ [🛒 SUPER-MARSKET]</strong>, elige materiales y envíalos a Finanzas en 1 clic (sin documento previo). Cuando Operaciones los recepcione, marca las piezas del cohete (BOM &gt; 0 €v) en <strong>[🔧 Taller]</strong> y envía la Hoja de Taller.</li>
                    <li>[ ] <strong>3. Volar en Banco I+D:</strong> Con la Licencia AESA aprobada y el BOM montado, ve a <strong>[🧪 Banco I+D]</strong>, anota vinagre (ml), bicarbonato (g) y altura en <strong>mm</strong> (el vídeo de E es opcional en diario y necesario para Liga/Medallas).</li>
                </ul>`;
                teamChain = `Tú entregas el Preliminar y pides piezas en ⚙️ Ingeniería (SUPER-MARSKET) ➔ Finanzas autoriza el presupuesto ➔ Operaciones recepciona y valida contigo la Hoja de Taller.`;
                contingencyHtml = `
                <details class="bg-black/60 border border-slate-800 p-2.5 rounded text-xs mt-3">
                    <summary class="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer text-mars-cyan font-bold uppercase select-none"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4') : ''}<span>Procedimientos Especiales (Mercado 2.ª Mano y Pedidos)</span></span></summary>
                    <div class="mt-2 space-y-2 text-slate-300 border-t border-slate-800 pt-2 leading-relaxed font-sans">
                        <p>• <strong>Segunda mano (B2B):</strong> Dentro del propio <strong>SUPER-MARSKET</strong> verás debajo de cada artículo si otra empresa lo vende de 2.ª mano (o usa el filtro <em>♻️ Con 2.ª mano</em>). Para vender sobras sin documentos extra, usa <strong>[VENDER B2B]</strong> en <strong>Taller</strong>.</p>
                        <p>• <strong>Órdenes Rechazadas:</strong> Si Finanzas rechaza un pedido por falta de fondos, vuelve a añadir las piezas ajustadas en <strong>SUPER-MARSKET</strong> y reenvía.</p>
                    </div>
                </details>`;
                roleButtons = `
                    <button type="button" onclick="ui.navigate('market'); ui.closeModal();" class="text-xs bg-mars-cyan text-black px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a SUPER-MARSKET</button>
                    <button type="button" onclick="ui.navigate('tech_workshop'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Taller</button>
                    <button type="button" onclick="ui.navigate('tech'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Banco I+D</button>
                `;
                roleWarning = 'La altura del lanzamiento se registra siempre en milímetros (mm) y el Banco I+D exige Informe Preliminar, Licencia AESA y piezas montadas en BOM.';
                break;

            case 'FINANZAS':
                roleTitle = 'DPTO. FINANCIERO // TESORERÍA';
                roleDesc = 'Administrar los euros virtuales (€v) en Finanzas & ECO, vigilar el Saldo Libre Real antes de aprobar gastos y entregar los 4 documentos de Economía.';
                checklist3Min = `
                <ul class="space-y-1.5 text-xs text-slate-300 pl-1 font-sans">
                    <li>[ ] <strong>1. Vigila el Saldo Libre Real:</strong> En <strong>[💰 Finanzas &amp; ECO]</strong>, mira el dinero realmente libre (descontando pedidos ya aprobados en taller).</li>
                    <li>[ ] <strong>2. Autoriza en la Bandeja:</strong> Revisa las solicitudes de I+D, Marketing y B2B directamente en la Bandeja de <strong>[💰 Finanzas &amp; ECO]</strong> antes de aprobar o denegar.</li>
                    <li>[ ] <strong>3. Entregables de Economía (4×25%):</strong> En <strong>[📤 Entregables &amp; Dossier]</strong> entrega <em>Presupuesto inicial</em>, <em>Libro de registro de ingresos y gastos FII</em>, <em>Libro de registro de ingresos y gastos FIII</em> y <em>Análisis y reflexión económica</em>.</li>
                </ul>`;
                teamChain = `Técnico o Marketing te envían peticiones de compra ➔ Tú autorizas los fondos en Finanzas & ECO ➔ Se descuenta del saldo al ejecutarse.`;
                contingencyHtml = `
                <details class="bg-black/60 border border-slate-800 p-2.5 rounded text-xs mt-3">
                    <summary class="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer text-mars-cyan font-bold uppercase select-none"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4') : ''}<span>Procedimientos Especiales (Patrocinios y Números Rojos)</span></span></summary>
                    <div class="mt-2 space-y-2 text-slate-300 border-t border-slate-800 pt-2 leading-relaxed font-sans">
                        <p>• <strong>Patrocinios:</strong> Si la empresa obtiene un patrocinador en el Micro-Pitch de Inglés (Oro, Plata, Bronce, Cobre o Colaborador, visibles en <strong>🚀 MI STARTUP</strong>), el abono entra directo en caja.</p>
                        <p>• <strong>Bloqueo en Números Rojos (≤ 0 €v):</strong> Si el saldo cae a 0 €v o entra en negativo por tasas o sanciones, todas las compras, pedidos y tasas quedan congelados hasta recuperar saldo positivo con Contratos, Patrocinios o ventas B2B.</p>
                        <p>• <strong>Exportación del Libro Mayor:</strong> Puedes copiar o descargar en CSV tus movimientos en €v (con fila TOTAL en blanco) para elaborar tus fórmulas en Google Sheets.</p>
                    </div>
                </details>`;
                roleButtons = `
                    <button type="button" onclick="ui.navigate('finance'); ui.closeModal();" class="text-xs bg-mars-cyan text-black px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Finanzas & ECO</button>
                    <button type="button" onclick="ui.navigate('orders'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Seguimiento de Órdenes</button>
                    <button type="button" onclick="ui.navigate('role_deliverables'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Entregables</button>
                `;
                roleWarning = 'No apruebes pedidos que dejen el Saldo Libre Real en 0 €v o negativo: entrar en «números rojos» (≤ 0 €v) bloquea gastos, pedidos, I+D y campañas hasta recuperar liquidez.';
                break;

            case 'MARKETING':
                roleTitle = 'DPTO. MARKETING // COMUNICACIÓN';
                roleDesc = 'Construir la identidad corporativa (Logo y Eslogan), contratar packs de publicidad, publicar creatividades en Órbita. y entregar tus documentos de Liderazgo y Lengua.';
                checklist3Min = `
                <ul class="space-y-1.5 text-xs text-slate-300 pl-1 font-sans">
                    <li>[ ] <strong>1. Logo y Eslogan:</strong> En <strong>[🎨 Marketing] ➔ [🏷️ Identidad]</strong>, sube tu Eslogan y Logo en Google Docs al CEO. <em>El trabajo con nota 1A. Marca se entrega aparte en Entregables.</em></li>
                    <li>[ ] <strong>2. Contrata packs y publica:</strong> En <strong>[🎨 Marketing] ➔ [📢 Campañas]</strong>, elige un pack con visto bueno de Finanzas y publica tus acciones promocionales para que el CEO las valide.</li>
                    <li>[ ] <strong>3. Entregas de nota:</strong> En <strong>[📤 Entregables &amp; Dossier]</strong> entrega tus hitos de Liderazgo (<em>1A/1B Marca</em>, <em>Business Model</em>, <em>Canvas</em>) y Lengua (<em>Anuncio publicitario</em> en Fase II y <em>Dossier de Inversores</em> en Fase IV).</li>
                </ul>`;
                teamChain = `Identidad: Tú propones ➔ CEO avala ➔ Coordinación aprueba · Campañas: Finanzas autoriza el pack ➔ CEO valida cada acción ➔ Claustro califica.`;
                contingencyHtml = `
                <details class="bg-black/60 border border-slate-800 p-2.5 rounded text-xs mt-3">
                    <summary class="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer text-mars-cyan font-bold uppercase select-none"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4') : ''}<span>Procedimientos Especiales (Subsanación y Logotipo)</span></span></summary>
                    <div class="mt-2 space-y-2 text-slate-300 border-t border-slate-800 pt-2 leading-relaxed font-sans">
                        <p>• <strong>Subsanación CEO:</strong> Si el CEO devuelve una acción con observaciones, corrige el documento en Drive y pulsa <strong>[✏️ Subsanar Enlace y Reenviar al CEO]</strong>.</p>
                        <p>• <strong>Logotipo:</strong> El enlace del logo debe ser un archivo de imagen en Google Drive (/file/d/...), no un Google Doc ni una carpeta.</p>
                    </div>
                </details>`;
                roleButtons = `
                    <button type="button" onclick="ui.navigate('brand'); ui.closeModal();" class="text-xs bg-mars-cyan text-black px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Marketing</button>
                    <button type="button" onclick="ui.navigate('campaigns'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Campañas</button>
                    <button type="button" onclick="ui.navigate('role_deliverables'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Entregables</button>
                `;
                roleWarning = 'Cada acción publicitaria requiere adjuntar su Ficha Técnica en Google Drive con acceso «Fomento centros de enseñanza (Lector)» antes de entregarla al CEO.';
                break;

            case 'OPERACIONES_IA':
                roleTitle = 'DPTO. OPERACIONES E IA // TALLER';
                roleDesc = 'Recepcionar compras en Taller, validar la Hoja de Taller con Técnico, gestionar la Bitácora IA y entregar tus informes de Matemáticas (3 primeros), Diario de Vuelo (F-III) y Bitácora 4A/4B.';
                checklist3Min = `
                <ul class="space-y-1.5 text-xs text-slate-300 pl-1 font-sans">
                    <li>[ ] <strong>1. Recepción en taller:</strong> En <strong>[📦 Operaciones] ➔ [📦 Taller y Recepción]</strong>, marca las piezas aprobadas indicando su coste estimado en tienda (&gt; 0 €, incluso material de casa; no resta €v extra) y revisa la Hoja de Taller (en <strong>Fase III</strong> se eleva al CEO).</li>
                    <li>[ ] <strong>2. Bitácora IA (fichas puntuales):</strong> En <strong>[📦 Operaciones] ➔ [🤖 Bitácora IA]</strong>, registra cada prompt puntual y devuelve al compañero las fichas que estén incompletas o sin permisos.</li>
                    <li>[ ] <strong>3. Entregables propios:</strong> En <strong>[📤 Entregables &amp; Dossier]</strong>, sube los <em>3 primeros informes de Matemáticas</em> (Fase II), el <em>Diario de Vuelo — Fase III</em> (FyQ) y los cuadernos <em>4A/4B</em> (Liderazgo).</li>
                </ul>`;
                teamChain = `Finanzas libera los fondos ➔ Tú recepcionas las piezas físicas y verificas cada iteración del montaje con Técnico ➔ Documentas y auditas la IA.`;
                contingencyHtml = `
                <details class="bg-black/60 border border-slate-800 p-2.5 rounded text-xs mt-3">
                    <summary class="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer text-mars-cyan font-bold uppercase select-none"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4') : ''}<span>Procedimientos Especiales (Auditoría de IA y Taller)</span></span></summary>
                    <div class="mt-2 space-y-2 text-slate-300 border-t border-slate-800 pt-2 leading-relaxed">
                        <p>• <strong>Evidencias Éticas de IA:</strong> Documenta siempre en tu Google Doc oficial el prompt, el modelo usado y la comprobación humana; el uso opaco de IA conlleva sanción.</p>
                        <p>• <strong>Hoja de Taller viva:</strong> Técnico diseña y envía las versiones de configuración del cohete a Taller; tú las validas o devuelves con incidencias para formar el histórico. Cuando el prototipo esté listo en <strong>Fase III</strong>, Operaciones eleva la Hoja definitiva al CEO.</p>
                    </div>
                </details>`;
                roleButtons = `
                    <button type="button" onclick="ui.navigate('cart'); ui.closeModal();" class="text-xs bg-mars-cyan text-black px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Taller y Recepción</button>
                    <button type="button" onclick="ui.navigate('ailog'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Bitácora IA</button>
                    <button type="button" onclick="ui.navigate('role_deliverables'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Entregables</button>
                `;
                roleWarning = 'El uso de IA no declarado en Bitácora acarrea sanción disciplinaria docente; documenta en Google Docs el prompt, la herramienta y la respuesta verificada.';
                break;

            default: // AUXILIAR
                roleTitle = 'SOCIO AUXILIAR // APOYO Y CALIDAD';
                roleDesc = 'Apoyar operativamente a los departamentos de la empresa, auditar permisos de Google Drive, leer Órbita. y ejercer derecho a voto propio en las asambleas de socios.';
                checklist3Min = `
                <ul class="space-y-1.5 text-xs text-slate-300 pl-1 font-sans">
                    <li>[ ] <strong>1. Auditoría Drive:</strong> En <strong>[📤 Entregables &amp; Dossier]</strong> (Toda la Startup), abre los enlaces del equipo en incógnito para comprobar el acceso «Fomento centros de enseñanza (Lector)».</li>
                    <li>[ ] <strong>2. Voto Asambleario:</strong> En <strong>[⚖️ Trámites]</strong>, vota con tu propio usuario en las mociones de socios.</li>
                    <li>[ ] <strong>3. Apoyo departamental:</strong> Si Coordinación te vincula a un departamento, heredas todas sus herramientas operativas manteniendo tu PIN y voto propio.</li>
                </ul>`;
                teamChain = `Auditas permisos y calidad de enlaces de Drive ➔ Respaldas al departamento asignado en paridad operativa ➔ Desbloqueas votaciones con tu voto personal.`;
                contingencyHtml = `
                <details class="bg-black/60 border border-slate-800 p-2.5 rounded text-xs mt-3" open>
                    <summary class="min-h-[44px] flex items-center justify-between gap-2 cursor-pointer text-mars-cyan font-bold uppercase select-none"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4') : ''}<span>Vinculación Departamental Plena (Cómo funciona)</span></span></summary>
                    <div class="mt-2 space-y-2 text-slate-300 border-t border-slate-800 pt-2 leading-relaxed font-sans">
                        <p>• <strong>Paridad + Voto Propio:</strong> Cuando el CEO solicita tu vinculación y Coordinación la aprueba, heredas todas las funciones del departamento asignado (mostrando <code>AUXILIAR (DPTO)</code> en tu cabecera) mientras conservas tu propio PIN y tu voto independiente en <strong>[⚖️ Trámites]</strong>.</p>
                    </div>
                </details>`;
                roleButtons = `
                    <button type="button" onclick="ui.roleDeliverablesScope='ALL'; ui.navigate('role_deliverables'); ui.closeModal();" class="text-xs bg-mars-cyan text-black px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Entregables &amp; Dossier</button>
                    <button type="button" onclick="ui.navigate('resolutions'); ui.closeModal();" class="text-xs bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan px-3.5 py-2 font-bold font-mono uppercase rounded min-h-[44px]">Ir a Trámites</button>
                `;
                roleWarning = 'Tu misión esencial es el control de calidad de accesos en Google Drive y el desbloqueo de decisiones asamblearias.';
                break;
        }

        const coGuide = (!state.user?.admin && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const auxLinkedBannerHtml = (state.user?.role === 'AUXILIAR' && coGuide?.auxRoleDept && role !== 'AUXILIAR')
            ? `<div class="bg-cyan-950/40 border border-mars-cyan/50 p-2.5 rounded text-xs text-cyan-200 font-sans">🤝 <strong>Socio Auxiliar vinculado:</strong> Operas en paridad completa con este departamento y conservas tu voto propio independiente como 6.º socio en <strong>[⚖️ Trámites]</strong>.</div>`
            : '';

        return `
        <div class="space-y-4 font-mono text-xs leading-relaxed text-slate-200">
            ${auxLinkedBannerHtml}
            <!-- 1. Tarjeta de Misión y Checklist de Entrada (3 Minutos) -->
            <div class="bg-mars-cyan/10 border-l-4 border-mars-cyan p-3.5 bg-slate-950">
                <div class="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                    <span class="text-xs font-black uppercase text-mars-cyan tracking-wider">🎯 PUESTO: ${roleTitle}</span>
                    <span class="text-[10px] bg-black text-mars-green border border-mars-green/40 px-2 py-0.5 font-bold uppercase">FICHA OPERATIVA</span>
                </div>
                <p class="text-white text-xs font-semibold leading-relaxed mb-3">${roleDesc}</p>

                <!-- Bloque 3 Minutos -->
                <div class="bg-slate-900/90 border border-mars-cyan/30 p-2.5 rounded mb-3">
                    <p class="text-mars-cyan font-black uppercase text-[11px] mb-1.5 flex items-center gap-1.5">
                        <span>⚡ TU MISIÓN EN 3 MINUTOS (CHECKLIST DE ENTRADA):</span>
                    </p>
                    ${checklist3Min}
                </div>

                <!-- Bloque Cadena en Equipo -->
                <div class="bg-black/60 border border-slate-800 p-2.5 rounded mb-3 text-xs text-slate-300">
                    <span class="text-mars-yellow font-bold uppercase text-[10px] block mb-1">🔄 CADENA DE TRABAJO EN EQUIPO:</span>
                    <p class="text-white font-mono text-[11px] leading-relaxed">${teamChain}</p>
                </div>

                <div class="pt-1 flex flex-wrap gap-2">
                    ${roleButtons}
                </div>
            </div>

            <!-- 2. Entregables Asignados a tu Puesto -->
            <div class="bg-slate-950 border border-slate-800 p-3.5">
                <p class="text-mars-cyan font-bold uppercase text-xs mb-2 flex items-center gap-1.5">
                    <span>📁 Entregables Asignados a tu Puesto:</span>
                </p>
                <ul class="space-y-1.5 pl-1">
                    ${roleDeliverablesHtml}
                </ul>
            </div>

            <!-- 3. Contingencias y Procedimientos Especiales (Desplegable) -->
            ${contingencyHtml}

            <!-- 4. Aviso Clave -->
            <div class="bg-slate-900/80 border border-amber-400/40 p-3.5 text-xs text-slate-300 space-y-1">
                <p class="text-amber-400 font-bold uppercase text-xs mb-1">⚠️ Aviso Clave:</p>
                <p>${roleWarning}</p>
                <p class="text-[11px] text-slate-400 pt-1 border-t border-slate-800">Recuerda: Prohibido usar nombres reales o datos personales en la app y en Drive. Todos los documentos deben ir en enlaces de Google Drive con acceso «Fomento centros de enseñanza (Lector)».</p>
            </div>
        </div>`;
    },

    getWelcomeModalMode() {
        const raw = String(state.data?.config?.welcomeModalMode || 'once').trim().toLowerCase();
        return ['always', 'once', 'off'].includes(raw) ? raw : 'once';
    },

    _getSeenWelcomeKey() {
        if (!state.user || state.user.isVip || state.user.isStockGuest) return '';
        if (state.user.admin) {
            return `marsket_seen_welcome_teacher_${String(state.user.role || 'DOCENTE').trim().toUpperCase()}`;
        }
        const coId = String(state.user.coId || 'co').trim();
        const role = String(state.user.role || 'role').trim().toUpperCase();
        const co = state.data?.companies?.[coId] || null;
        const resetStamp = Number(co?.resetAt || 0);
        return `marsket_seen_welcome_${coId}_${role}_${resetStamp}`;
    },

    _markWelcomeSeenIfOnce() {
        if (this.getWelcomeModalMode() !== 'once') return;
        try {
            const seenKey = this._getSeenWelcomeKey();
            if (seenKey && typeof localStorage !== 'undefined') {
                localStorage.setItem(seenKey, '1');
            }
        } catch (e) {}
    },

    showOnboarding(force = false) {
        if (state.user?.isVip || state.user?.isStockGuest) return;
        const mode = this.getWelcomeModalMode();
        let alreadySeen = false;
        if (mode === 'once') {
            try {
                const seenKey = this._getSeenWelcomeKey();
                alreadySeen = Boolean(seenKey && typeof localStorage !== 'undefined' && localStorage.getItem(seenKey) === '1');
            } catch (e) {}
        }
        if (!force && (mode === 'off' || (mode === 'once' && alreadySeen))) {
            setTimeout(() => {
                if (typeof this.maybeShowPhaseAnnouncement === 'function') this.maybeShowPhaseAnnouncement();
                if (typeof this.maybeShowContestInsuranceModal === 'function') this.maybeShowContestInsuranceModal();
                if (typeof this.maybeShowMedalUnlockModal === 'function') this.maybeShowMedalUnlockModal();
            }, 180);
            return;
        }
        const elOverlayPre = document.getElementById('onboarding-overlay');
        if (elOverlayPre && elOverlayPre.classList.contains('hidden')) {
            this._pushFocusOrigin();
        }
        const rawRole = state.user ? state.user.role : '';
        let role = rawRole;
        let co = null;
        if (state.user && state.user.admin) {
            role = 'DOCENTE';
        } else if (state.user) {
            co = state.data.companies?.[state.user.coId] || null;
            const eff = this.getEffectiveRole(co);
            if (rawRole === 'AUXILIAR' && eff && eff !== 'AUXILIAR') role = eff;
        }
        
        const elTitle = document.getElementById('onboarding-title');
        if(elTitle) {
            const titleLabel = (!state.user?.admin && rawRole === 'AUXILIAR' && role !== 'AUXILIAR')
                ? `AUXILIAR (${role.replace('_',' ')})`
                : role.replace('_',' ');
            elTitle.innerText = role === 'DOCENTE' ? 'CENTRO DE CONTROL DOCENTE 🎓' : `BIENVENIDA // ${titleLabel} 🚀`;
        }
        
        let content = '';
        if (role === 'DOCENTE') {
            const totalCos = Object.keys(state.data.companies || {}).length;
            const pendingB2BCount = (state.data.b2bContracts || []).filter(c => c.status === 'PENDIENTE_ADUANA').length;
            const pendingBrandsCount = Object.values(state.data.companies || {}).filter(c => c.brandApproval && c.brandApproval.status === 'PENDIENTE').length;
            const pendingNamesCount = Object.values(state.data.companies || {}).filter(c => c.nameChangeRequest && c.nameChangeRequest.status === 'PENDIENTE').length;
            const totalCustoms = pendingB2BCount + pendingBrandsCount + pendingNamesCount;
            const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
            const dlMap = state.data.config?.deadlines || {};
            const now = new Date();
            const upcomingCount = defs.filter(d => new Date(dlMap[d.key] || d.defaultDate) >= now).length;
            const d1StatusText = state.isCloudOnline ? 'EN LÍNEA' : 'MODO LOCAL';
            const d1StatusColor = state.isCloudOnline ? 'text-mars-green border-mars-green/60 bg-mars-green/10' : 'text-mars-yellow border-mars-yellow/60 bg-mars-yellow/10';

            const teacherRoleUpper = String(state.user?.role || '').toUpperCase();
            const isCoordOnb = Boolean(state.user?.isCoordinator || teacherRoleUpper.startsWith('COORD'));
            const canSeeAduanaOnb = isCoordOnb || ['FYQ', 'LYE', 'LEN', 'MAT'].includes(teacherRoleUpper);
            const subjectPendingTotal = (!isCoordOnb && typeof this.getPendingEvalDocsForSubject === 'function')
                ? Object.values(state.data.companies || {}).reduce((sum, coItem) => {
                    if (!coItem) return sum;
                    if (teacherRoleUpper === 'ING') {
                        const g = coItem.grades?.ING;
                        return sum + ((g && g.final !== null && g.final !== undefined) ? 0 : 1);
                    }
                    return sum + (this.getPendingEvalDocsForSubject(coItem, teacherRoleUpper).pendingCount || 0);
                }, 0)
                : totalCustoms;

            content = `
            <div class="space-y-3 font-mono text-xs leading-relaxed text-slate-200">
                <div class="bg-slate-950 border border-mars-cyan/60 p-3.5 space-y-2.5">
                    <div class="flex justify-between items-center border-b border-slate-800 pb-1.5 flex-wrap gap-2">
                        <span class="text-xs font-orbitron font-black text-mars-cyan uppercase tracking-wider">📡 Estado de la Sesión de Aula</span>
                        <span class="text-xs font-bold uppercase px-2 py-0.5 border ${d1StatusColor}">[${d1StatusText}]</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center text-xs">
                        <div class="bg-slate-900 border border-slate-800 p-2">
                            <span class="block text-mars-cyan font-orbitron font-black text-base">${totalCos}</span>
                            <span class="text-slate-300 uppercase text-[10px]">Startups</span>
                        </div>
                        <div class="bg-slate-900 border border-slate-800 p-2">
                            <span class="block text-mars-magenta font-orbitron font-black text-base">${isCoordOnb ? totalCustoms : subjectPendingTotal}</span>
                            <span class="text-slate-300 uppercase text-[10px]">${isCoordOnb ? 'Aduanas/Trámites' : `Pendientes (${this.escapeHTML(teacherRoleUpper)})`}</span>
                        </div>
                        <div class="bg-slate-900 border border-slate-800 p-2">
                            <span class="block text-mars-yellow font-orbitron font-black text-base">${upcomingCount}/${defs.length}</span>
                            <span class="text-slate-300 uppercase text-[10px]">Plazos Activos</span>
                        </div>
                    </div>
                </div>

                <div class="bg-slate-900 border border-slate-800 p-3 space-y-2">
                    <p class="text-mars-yellow font-bold uppercase text-xs flex items-center gap-1.5">
                        <span>⚡ Rutina de Aula en 3 Clics para Profesores:</span>
                    </p>
                    <ol class="space-y-1.5 text-xs text-slate-300 pl-4 list-decimal">
                        <li><strong>1. Asistente Contextual:</strong> En <strong class="text-mars-cyan">📝 Rúbricas y Entregas</strong>, el monitor <em>"¿Qué me toca hacer hoy?"</em> detecta tu materia y fase activa, y te lleva con <strong class="text-mars-cyan">[👉 Calificar siguiente pendiente ➔]</strong>.</li>
                        <li><strong>2. Filtra por Clase:</strong> Pulsa sobre cualquier clase (A–F) en el Filtro superior, abre el Google Doc y califica (0 a 10) o pulsa <strong class="text-red-400">[↩ Pedir corrección]</strong> si faltan apartados.</li>
                        ${canSeeAduanaOnb ? `<li><strong>3. Trámites y Retos:</strong> En tu pestaña de trámites autoriza las solicitudes de tu competencia, y en <strong class="text-mars-cyan">🤝 Retos y Contratos</strong> liquida los retos de fase.</li>` : `<li><strong>3. Contratos y Participación:</strong> En <strong class="text-mars-cyan">🤝 Retos y Contratos</strong> consulta los retos elegidos y en <strong class="text-mars-cyan">🕊️ Avisos de Participación</strong> revisa los avisos confidenciales del alumnado.</li>`}
                    </ol>
                </div>

                <div class="pt-1 flex flex-col sm:flex-row gap-2">
                    <button type="button" onclick="ui.closeOnboarding(); ui.navigateAdmin('eval', { mode: 'aula' });" class="min-h-[44px] flex-1 bg-mars-cyan text-black font-black uppercase text-xs py-2 px-3 tracking-wider hover:bg-white transition-all text-center">
                        [ 📝 EVALUAR Y RÚBRICAS ]
                    </button>
                    ${canSeeAduanaOnb ? `<button type="button" onclick="ui.closeOnboarding(); ui.navigateAdmin('dash', { mode: 'aula', dashFilter: 'PENDING' });" class="min-h-[44px] flex-1 bg-slate-900 border border-mars-yellow/60 text-mars-yellow font-black uppercase text-xs py-2 px-3 tracking-wider hover:bg-mars-yellow hover:text-black transition-all text-center">
                        [ 🛃 ADUANA &amp; TRÁMITES ]
                    </button>` : ''}
                    <button type="button" onclick="ui.closeOnboarding(); ui.showGuide('DOCENTE');" class="min-h-[44px] flex-1 bg-slate-800 border border-slate-600 text-white font-bold uppercase text-xs py-2 px-3 tracking-wider hover:bg-slate-700 transition-all text-center">
                        [ ❓ MANUAL DOCENTE ]
                    </button>
                </div>
            </div>`;
        } else if (state.user && !state.user.admin) {
            co = co || state.data.companies?.[state.user.coId];
            const step = this.getStudentNextStep(co);
            const onbNavOptsParts = [];
            if (step.marketTab) onbNavOptsParts.push(`marketTab: '${this.escapeJsArg(step.marketTab)}'`);
            if (step.workshopTab) onbNavOptsParts.push(`workshopTab: '${this.escapeJsArg(step.workshopTab)}'`);
            if (step.subTab) onbNavOptsParts.push(`subTab: '${this.escapeJsArg(step.subTab)}'`);
            else if (step.directActionView === 'contracts') onbNavOptsParts.push(`subTab: 'contracts'`);
            if (step.leagueSubTab) onbNavOptsParts.push(`leagueSubTab: '${this.escapeJsArg(step.leagueSubTab)}'`);
            if (step.directActionView === 'role_deliverables') onbNavOptsParts.push(`section: 'deliverables'`);
            if (step.directActionView === 'role_deliverables' && step.phase) onbNavOptsParts.push(`phase: '${this.escapeJsArg(step.phase)}'`);
            if (step.anchorId) onbNavOptsParts.push(`anchorId: '${this.escapeJsArg(step.anchorId)}'`);
            const onbNavOptsArg = onbNavOptsParts.length > 0 ? `, { ${onbNavOptsParts.join(', ')} }` : '';
            const sessionBadgeText = (!state.user?.admin && rawRole === 'AUXILIAR' && !step.isUnassignedAux)
                ? `AUXILIAR (${step.effectiveRole.replace('_', ' ')})`
                : rawRole.replace('_', ' ');

            content = `
            <div class="space-y-3 font-sans text-xs leading-relaxed text-slate-200">
                <!-- Estado Activo + Progreso de Fase -->
                <div class="bg-slate-950 border border-mars-cyan/60 p-3 space-y-2">
                    <div class="flex justify-between items-center border-b border-slate-800 pb-1.5 flex-wrap gap-1.5">
                        <span class="font-orbitron font-black text-mars-cyan uppercase tracking-wider">${this.escapeHTML(step.coName)}</span>
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-[10px] font-mono px-2 py-0.5 bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 rounded">Fase ${this.escapeHTML(step.curPhaseKey)}: ${step.phaseDoneCount}/${step.activePhaseDefsLength} Hitos</span>
                            <span class="text-mars-green font-mono font-bold uppercase text-[11px]">[${this.escapeHTML(sessionBadgeText)}]</span>
                        </div>
                    </div>
                    <div class="bg-slate-900 border border-slate-800 p-2.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div class="min-w-0 flex-1">
                            <span class="text-mars-yellow font-bold uppercase block text-[11px] font-mono">${this.escapeHTML(step.missionLabel)}:</span>
                            <span class="text-slate-100 font-medium">${step.missionValue}</span>
                        </div>
                        ${step.dlBadge ? `<span class="inline-flex items-center gap-1 px-2 py-1 font-black uppercase text-xs shrink-0 font-mono ${step.dlBadge.class}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(step.dlBadge.text), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(step.dlBadge.text)}</span>` : ''}
                    </div>
                </div>

                <!-- Botón Directo de Acción Única -->
                <button type="button" onclick="ui.roleDeliverablesScope='${this.escapeJsArg(step.directScope || 'MY_ROLE')}'; ui.closeOnboarding(); ui.navigate('${this.escapeJsArg(step.directActionView)}'${onbNavOptsArg});" class="min-h-[44px] w-full bg-mars-cyan text-black hover:bg-white font-black uppercase text-xs py-2.5 px-4 tracking-wider transition-all text-center shadow-[0_0_12px_rgba(0,240,255,0.3)] rounded-sm">
                    ${step.directActionLabel}
                </button>

                <!-- 3 Reglas Básicas -->
                <div class="bg-slate-900 border border-slate-800 p-3 space-y-1.5">
                    <p class="text-mars-cyan font-bold uppercase text-xs mb-1 font-mono">⚡ Reglas Básicas de Operación:</p>
                    <p>1. <strong>Documentos:</strong> Pulsa <strong>[📋 Hacer Copia en Drive]</strong>, rellena tu copia y pega el enlace de <em>tu propio documento</em>.</p>
                    <p>2. <strong>Privacidad:</strong> No escribas nombres reales, apellidos ni teléfonos. Opera siempre con tu rol de equipo.</p>
                    <p>3. <strong>Inteligencia Artificial:</strong> Todo uso de IA debe registrarse desde <strong>el botón superior [🤖 IA]</strong>.</p>
                </div>

                <!-- Ayuda Plegable Drive (Zero-Friction para Novatos) -->
                <details class="bg-black/60 border border-slate-800 p-2.5 rounded text-xs">
                    <summary class="min-h-[44px] flex items-center justify-between cursor-pointer text-amber-300 font-bold select-none">
                        <span>▶ ¿Cómo abrir los permisos de lectura en Google Drive? (3 pasos)</span>
                    </summary>
                    <ol class="mt-2 space-y-1.5 text-slate-300 border-t border-slate-800 pt-2 pl-4 list-decimal">
                        <li>Abre tu documento en Google Docs y pulsa el botón azul <strong>Compartir</strong> (arriba a la derecha).</li>
                        <li>En «Acceso general», cambia <em>Restringido</em> por <strong>Fomento centros de enseñanza</strong> (permiso: <strong>Lector</strong>).</li>
                        <li>Pulsa <strong>Copiar enlace</strong> y pégalo aquí en MARS-KET.</li>
                    </ol>
                </details>

                <!-- Botón de apertura de guía bajo demanda -->
                <div>
                    <button type="button" onclick="ui.closeOnboarding(); ui.showGuide('${this.escapeJsArg(step.effectiveRole)}');" class="min-h-[44px] w-full bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-black uppercase text-xs py-2 px-3 tracking-wider transition-all text-center">
                        [ ❓ ABRIR GUÍA OPERATIVA DE MI PUESTO ]
                    </button>
                </div>
            </div>`;
        }

        const elBody = document.getElementById('onboarding-body');
        if(elBody) elBody.innerHTML = content;
        
        const elOverlay = document.getElementById('onboarding-overlay');
        if(elOverlay) {
            const wasHidden = elOverlay.classList.contains('hidden');
            elOverlay.classList.remove('hidden');
            this._markWelcomeSeenIfOnce();
            this._syncOverlayBackdropLock();
            if (wasHidden && typeof this.pushLayer === 'function') {
                this.pushLayer('onboarding', (skipHist) => this.closeOnboarding(skipHist));
            }
            setTimeout(() => {
                const btn = elOverlay.querySelector('button');
                if (btn) btn.focus();
            }, 50);
        }
    },

    closeOnboarding(skipHistory = false) {
        this._markWelcomeSeenIfOnce();
        const elOverlay = document.getElementById('onboarding-overlay');
        if(elOverlay) elOverlay.classList.add('hidden');
        if (typeof this.closeLayer === 'function') this.closeLayer('onboarding', skipHistory);
        this._syncOverlayBackdropLock();
        this._popFocusOrigin();
        setTimeout(() => {
            if (typeof this.maybeShowPhaseAnnouncement === 'function') this.maybeShowPhaseAnnouncement();
            if (typeof this.maybeShowContestInsuranceModal === 'function') this.maybeShowContestInsuranceModal();
            if (typeof this.maybeShowMedalUnlockModal === 'function') this.maybeShowMedalUnlockModal();
        }, 180);
    },

    getActivePhaseAnnouncementForUser(overrideAnn = null, overrideRole = null) {
        const isPreview = Boolean(overrideAnn);
        if (!isPreview && (!state.user || state.user.admin || state.user.isVip || state.user.isStockGuest)) return null;
        const ann = overrideAnn || state.data?.config?.phaseAnnouncement;
        if (!ann || typeof ann !== 'object') return null;
        const mode = String(ann.mode || 'off').toLowerCase();
        if (!isPreview && mode === 'off') return null;

        const coId = String(state.user?.coId || '').trim();
        const co = (!isPreview && coId) ? (state.data?.companies?.[coId] || null) : null;
        if (!isPreview && mode === 'test') {
            const isTestCo = (typeof gamification !== 'undefined' && gamification.isTestCompany)
                ? gamification.isTestCompany(co, coId)
                : Boolean(co && (co.isTestCompany || co.classGroup === 'TEST' || coId === 'sandbox_master' || coId === 'sandbox_student'));
            if (!isTestCo) return null;
        }

        const rawHighlights = Array.isArray(ann.highlights) ? ann.highlights : [];
        const evalCo = (isPreview && mode === 'test') ? { isTestCompany: true, classGroup: 'TEST' } : co;
        const evalCid = (isPreview && mode === 'test') ? 'sandbox_student' : coId;
        const visibleHighlights = rawHighlights.filter(h => {
            if (!h || (!String(h.title || '').trim() && !String(h.text || '').trim())) return false;
            const reqFeat = String(h.requiresFeature || '').trim().toLowerCase();
            if (!reqFeat) return true;
            if (typeof gamification !== 'undefined' && typeof gamification.isFeatureEnabled === 'function') {
                return gamification.isFeatureEnabled(reqFeat, state.data?.config, evalCo, evalCid);
            }
            return false;
        });

        let effRole = overrideRole || (co && typeof this.getEffectiveRole === 'function' ? this.getEffectiveRole(co) : null) || state.user?.role || 'CEO';
        effRole = String(effRole).toUpperCase().trim();
        if (effRole === 'OPERACIONES') effRole = 'OPERACIONES_IA';
        if (effRole === 'SECRETARIO') effRole = 'AUXILIAR';

        const roleTip = String((ann.roleTips && ann.roleTips[effRole]) || '').trim();
        return {
            ...ann,
            visibleHighlights,
            effRole,
            roleTip
        };
    },

    showPhaseAnnouncementModal(markSeenOnClose = true, overrideAnn = null, overrideRole = null) {
        const ann = this.getActivePhaseAnnouncementForUser(overrideAnn, overrideRole);
        if (!ann) return;

        if (markSeenOnClose && !overrideAnn && state.user && !state.user.admin && !state.user.isVip && !state.user.isStockGuest && ann.id) {
            try {
                const seenKey = `marsket_seen_phase_ann_${state.user.coId || 'co'}_${state.user.role || 'role'}_${ann.id}`;
                if (typeof localStorage !== 'undefined') localStorage.setItem(seenKey, '1');
            } catch (e) {}
        }

        const roleNames = {
            CEO: 'CEO / Dirección General',
            TECNICO: 'Departamento Técnico (I+D)',
            FINANZAS: 'Finanzas y Economía',
            MARKETING: 'Marketing y Marca',
            OPERACIONES_IA: 'Operaciones e IA',
            AUXILIAR: 'Socio Auxiliar'
        };
        const rawImgSrc = ann.imageUrl ? (this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(ann.imageUrl) : ann.imageUrl) : '';
        const imgSrc = /^(\/api\/media\/[a-f0-9]{16,40}\.(?:webp|jpg|jpeg|png|gif)|https:\/\/\S+|data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+)$/i.test(String(rawImgSrc || '').trim())
            ? String(rawImgSrc).trim()
            : '';
        const highlightsHtml = (ann.visibleHighlights || []).map(h => `
            <div class="bg-slate-900/90 border border-slate-700/80 p-3 rounded-sm flex items-start gap-3">
                <span class="text-xl shrink-0 leading-none mt-0.5">${this.escapeHTML(h.icon || '🚀')}</span>
                <div class="min-w-0 flex-1">
                    ${h.title ? `<h4 class="text-mars-cyan font-bold text-xs uppercase tracking-wider">${this.escapeHTML(h.title)}</h4>` : ''}
                    ${h.text ? `<p class="text-slate-200 text-xs leading-relaxed mt-0.5">${this.escapeHTML(h.text)}</p>` : ''}
                </div>
            </div>
        `).join('');

        const html = `
        <div class="space-y-4 font-mono text-xs">
            <div class="bg-slate-900 border border-mars-cyan/50 p-4 rounded-sm">
                <span class="inline-block px-2 py-0.5 bg-mars-cyan text-black font-black text-[10px] uppercase tracking-widest rounded-sm mb-2">FASE ${this.escapeHTML(ann.phase || 'II')} · COMUNICADO OFICIAL</span>
                <h3 class="text-base sm:text-lg font-orbitron font-black text-white uppercase leading-snug">${this.escapeHTML(ann.title || 'Novedades de Fase')}</h3>
                ${ann.subtitle ? `<p class="text-amber-300 text-xs font-bold mt-1">${this.escapeHTML(ann.subtitle)}</p>` : ''}
                ${ann.intro ? `<p class="text-slate-200 text-xs leading-relaxed mt-2.5" style="white-space:pre-line">${this.escapeHTML(ann.intro)}</p>` : ''}
            </div>
            ${imgSrc ? `<div class="bg-black border border-slate-800 rounded-sm overflow-hidden flex justify-center min-h-[140px] w-full"><img src="${this.escapeAttr(imgSrc)}" alt="Comunicado Fase ${this.escapeAttr(ann.phase || '')}" class="max-h-52 max-w-full object-contain"></div>` : ''}
            ${highlightsHtml ? `<div class="space-y-2">${highlightsHtml}</div>` : ''}
            ${ann.roleTip ? `
            <div class="bg-emerald-950/30 border-2 border-emerald-400/70 p-3.5 rounded-sm">
                <span class="text-[10px] font-black uppercase tracking-widest text-emerald-300 inline-flex items-center gap-1 mb-1">${typeof marsIcon === 'function' ? marsIcon('target', 'w-3.5 h-3.5 shrink-0') : ''}<span>TU MISIÓN COMO ${this.escapeHTML(roleNames[ann.effRole] || ann.effRole)}</span></span>
                <p class="text-white text-xs leading-relaxed font-semibold">${this.escapeHTML(ann.roleTip)}</p>
            </div>` : ''}
        </div>`;

        const actions = `
            <button type="button" onclick="ui.closeModal()" class="min-h-[44px] w-full sm:w-auto px-6 py-2.5 bg-mars-cyan text-black hover:bg-white font-black text-xs uppercase tracking-wider rounded-sm transition-colors inline-flex items-center justify-center gap-1.5">
                ${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>¡Entendido, a por la Fase!</span>
            </button>
        `;
        this.showModal(`📢 Comunicado de Fase ${ann.phase || ''}`, html, actions, 'max-w-2xl');
    },

    maybeShowPhaseAnnouncement() {
        const ob = document.getElementById('onboarding-overlay');
        if (ob && !ob.classList.contains('hidden')) return;
        const mo = document.getElementById('modal-overlay');
        if (mo && !mo.classList.contains('hidden')) return;
        const ann = this.getActivePhaseAnnouncementForUser();
        if (!ann || !ann.id) return;
        try {
            const seenKey = `marsket_seen_phase_ann_${state.user?.coId || 'co'}_${state.user?.role || 'role'}_${ann.id}`;
            if (typeof localStorage !== 'undefined' && localStorage.getItem(seenKey) === '1') return;
        } catch (e) {}
        this.showPhaseAnnouncementModal(true);
    },

    _getSeenMedalsKey(coId, role, co) {
        const resetStamp = Number(co?.resetAt || 0);
        return `marsket_seen_medals_${String(coId || 'co')}_${String(role || 'role').toUpperCase()}_${resetStamp}`;
    },

    _readSeenMedalsMap(coId, role, co) {
        try {
            if (typeof localStorage === 'undefined') return {};
            const raw = localStorage.getItem(this._getSeenMedalsKey(coId, role, co));
            const parsed = raw ? JSON.parse(raw) : {};
            return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
        } catch (e) {
            return {};
        }
    },

    _markMedalNotifsReadLocally(co, roleUpper, codes) {
        if (!co || !roleUpper || !Array.isArray(codes) || codes.length === 0) return;
        const codeSet = new Set(codes.map(c => String(c || '').toUpperCase()));
        (co.notifications || []).forEach(nt => {
            if (!nt || !nt.id) return;
            const m = String(nt.id).match(/^NOTIF-MEDAL-([A-Z0-9]+_\d+)-/i);
            if (m && codeSet.has(m[1].toUpperCase())) {
                nt.readBy = nt.readBy || {};
                nt.readBy[roleUpper] = true;
                nt.updatedAt = Date.now();
            }
        });
    },

    _markMedalsSeen(coId, role, co, items, syncToServer = true) {
        if (!Array.isArray(items) || items.length === 0) return;
        const roleUpper = String(role || 'role').toUpperCase();
        const markedCodes = [];
        try {
            if (typeof localStorage !== 'undefined') {
                const key = this._getSeenMedalsKey(coId, roleUpper, co);
                const map = this._readSeenMedalsMap(coId, roleUpper, co);
                items.forEach(it => {
                    if (!it || !it.code) return;
                    const ach = it.ach || {};
                    map[it.code] = {
                        count: Number(ach.count || it.count || 1),
                        earnedAt: String(ach.earnedAt || '')
                    };
                });
                localStorage.setItem(key, JSON.stringify(map));
            }
        } catch (e) {}
        if (co) {
            co.medalsSeenByRole = (co.medalsSeenByRole && typeof co.medalsSeenByRole === 'object' && !Array.isArray(co.medalsSeenByRole)) ? co.medalsSeenByRole : {};
            co.medalsSeenByRole[roleUpper] = (co.medalsSeenByRole[roleUpper] && typeof co.medalsSeenByRole[roleUpper] === 'object') ? co.medalsSeenByRole[roleUpper] : {};
            items.forEach(it => {
                if (!it || !it.code) return;
                const codeUp = String(it.code).toUpperCase();
                const cnt = Math.max(1, Number(it.ach?.count || it.count || 1));
                co.medalsSeenByRole[roleUpper][codeUp] = Math.max(Number(co.medalsSeenByRole[roleUpper][codeUp] || 0), cnt);
                markedCodes.push(codeUp);
            });
            this._markMedalNotifsReadLocally(co, roleUpper, markedCodes);
            if (typeof state !== 'undefined' && typeof state.saveLocalOnly === 'function') {
                state.saveLocalOnly();
            }
        }
        if (syncToServer && typeof state !== 'undefined' && state.user && !state.user.admin && !state.user.isVip && typeof state.markMedalsSeenAtomic === 'function') {
            state.markMedalsSeenAtomic(coId, items);
        }
    },

    getUnseenUnlockedMedals(co) {
        if (!co || !state.user || state.user.admin || state.user.isVip) return [];
        const coId = String(state.user.coId || co.id || '');
        const medalsOn = (typeof gamification !== 'undefined' && typeof gamification.isFeatureEnabled === 'function')
            ? gamification.isFeatureEnabled('medals', state.data?.config, co, coId)
            : false;
        if (!medalsOn) return [];
        const roleUpper = String(state.user.role || 'role').toUpperCase();
        const achs = (co.achievements && typeof co.achievements === 'object') ? co.achievements : {};
        const seenMap = this._readSeenMedalsMap(coId, roleUpper, co);
        const srvSeenMap = (co.medalsSeenByRole && typeof co.medalsSeenByRole[roleUpper] === 'object') ? co.medalsSeenByRole[roleUpper] : {};
        const activeDefs = (typeof gamification !== 'undefined' && typeof gamification.getActiveAchievementsDef === 'function')
            ? gamification.getActiveAchievementsDef(state.data?.config, co, coId)
            : [];
        const activeSet = new Set(activeDefs.map(d => d.code));
        const unseen = [];
        Object.entries(achs).forEach(([code, ach]) => {
            if (!ach || typeof ach !== 'object' || !activeSet.has(code)) return;
            const prevLocal = Number(seenMap[code]?.count || 0);
            const prevSrv = Number(srvSeenMap[code] || 0);
            const seenCount = Math.max(prevLocal, prevSrv);
            const curCount = Number(ach.count || 1);
            if (seenCount < curCount) {
                const def = (typeof gamification !== 'undefined' && gamification.getAchievementDef)
                    ? gamification.getAchievementDef(code)
                    : null;
                if (def) unseen.push({ code, ach, def });
            }
        });
        unseen.sort((a, b) => String(a.ach.earnedAt || '').localeCompare(String(b.ach.earnedAt || '')));
        return unseen;
    },

    maybeShowMedalUnlockModal() {
        if (this._suppressAutoModalsDuringLogin) return;
        if (!state.user || state.user.admin || state.user.isVip || !state.user.coId) return;
        const ob = document.getElementById('onboarding-overlay');
        if (ob && !ob.classList.contains('hidden')) return;
        const mo = document.getElementById('modal-overlay');
        if (mo && !mo.classList.contains('hidden')) return;
        const gr = document.getElementById('rubric-grader-overlay');
        if (gr && !gr.classList.contains('hidden')) return;
        const activeEl = document.activeElement;
        if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')) return;

        if (typeof this.getActivePhaseAnnouncementForUser === 'function') {
            const ann = this.getActivePhaseAnnouncementForUser();
            if (ann && ann.id) {
                try {
                    const seenAnnKey = `marsket_seen_phase_ann_${state.user.coId}_${state.user.role || 'role'}_${ann.id}`;
                    if (typeof localStorage !== 'undefined' && localStorage.getItem(seenAnnKey) !== '1') return;
                } catch (e) {}
            }
        }

        const co = state.data?.companies?.[state.user.coId];
        if (!co) return;
        const unseen = this.getUnseenUnlockedMedals(co);
        if (unseen.length === 0) return;
        this.showMedalUnlockModal(unseen, 0);
    },

    showMedalUnlockModal(items, idx = 0) {
        if (!Array.isArray(items) || idx < 0 || idx >= items.length) return;
        const coId = String(state.user?.coId || '');
        const co = state.data?.companies?.[coId];
        const entry = items[idx];
        const { code, ach, def } = entry;
        this._medalCelebrationQueue = { coId, items, idx };
        this._markMedalsSeen(coId, state.user?.role || 'role', co, [entry], true);
        if (typeof this.updateBadges === 'function') this.updateBadges();

        const earnedStr = ach.earnedAt ? new Date(ach.earnedAt).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) : 'Ahora mismo';
        const desc = ach.desc || def.desc || 'Logro oficial desbloqueado por tu startup.';
        const countBadge = items.length > 1
            ? `<span class="px-2 py-0.5 text-[10px] font-mono font-black bg-amber-400 text-black rounded">LOGRO ${idx + 1} DE ${items.length}</span>`
            : '';
        const bonusHtml = def.roleBonusDept
            ? `<div class="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-950/70 border border-emerald-400/60 text-emerald-200 text-[11px] font-mono rounded">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>+3 pts en la barra <strong>${this.escapeHTML(def.roleBonusDept)}</strong> de vuestra Carta Oficial</span></div>`
            : `<div class="inline-flex items-center gap-1.5 px-3 py-1 bg-cyan-950/70 border border-cyan-400/50 text-cyan-200 text-[11px] font-mono rounded">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-3.5 h-3.5 shrink-0') : ''}<span>Suma en la Liga IGE y en vuestra Vitrina</span></div>`;

        const html = `
        <div class="text-center space-y-4 py-2">
            <div class="flex items-center justify-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-950/70 border border-amber-400/60 text-amber-300 rounded">${this.escapeHTML(def.category || def.dept)} · ${this.escapeHTML(def.code)}</span>
                ${countBadge}
            </div>
            <div class="mx-auto w-36 h-36 p-3 bg-slate-900 border-2 border-amber-400 rounded-xl flex items-center justify-center shadow-[0_0_30px_rgba(251,191,36,0.32)]">
                <img src="${this.escapeAttr(def.icon)}" alt="${this.escapeAttr(def.name)}" class="w-full h-full object-contain">
            </div>
            <div class="space-y-2">
                <h3 class="text-lg font-orbitron font-black text-amber-300 uppercase leading-snug">${this.escapeHTML(ach.name || def.name)}</h3>
                <p class="text-xs sm:text-sm text-slate-100 leading-relaxed bg-slate-900/90 border border-slate-700 p-3 rounded">${this.escapeHTML(desc)}</p>
                ${bonusHtml}
                <p class="text-[11px] font-mono text-slate-400">Desbloqueada: ${this.escapeHTML(earnedStr)}${Number(ach.count || 1) > 1 ? ` · Nivel ★${Number(ach.count)}` : ''}</p>
                <p class="text-[11px] font-sans text-slate-400">Una vez cerrada esta notificación, la tendrás siempre guardada en la <strong>Vitrina</strong> (reverso de vuestra Carta Oficial).</p>
            </div>
        </div>`;

        const isLast = idx + 1 >= items.length;
        const actions = isLast
            ? `<button type="button" onclick="ui.openMedalCelebrationVitrina()" class="min-h-[44px] px-5 py-2.5 bg-amber-400 hover:bg-white text-black text-xs font-black uppercase rounded transition-colors">🃏 Ver en mi Vitrina</button>`
            : `<button type="button" onclick="ui.advanceMedalUnlockModal()" class="min-h-[44px] px-5 py-2.5 bg-amber-400 hover:bg-white text-black text-xs font-black uppercase rounded transition-colors">Siguiente Medalla (${idx + 2}/${items.length}) ➔</button>`;

        this.showModal(`🏅 ¡MEDALLA DESBLOQUEADA!`, html, actions, 'max-w-md');
    },

    advanceMedalUnlockModal() {
        const q = this._medalCelebrationQueue;
        if (!q || !Array.isArray(q.items)) return this.closeModal();
        const nextIdx = q.idx + 1;
        if (nextIdx >= q.items.length) return this.closeModal();
        this.showMedalUnlockModal(q.items, nextIdx);
    },

    openMedalCelebrationVitrina() {
        const coId = String(this._medalCelebrationQueue?.coId || state.user?.coId || '');
        this._medalCelebrationQueue = null;
        this.closeModal();
        if (coId && typeof this.openCompanyCardModal === 'function') {
            this.openCompanyCardModal(coId, true);
            if (typeof this.toggleCompanyCardFlip === 'function') {
                this.toggleCompanyCardFlip();
            }
        }
    },

    modalChangelog() {
        if (state.user && (state.user.isVip || state.user.isStockGuest)) return;
        const logs = typeof APP_CHANGELOG !== 'undefined' ? APP_CHANGELOG : [];
        const activeAnn = this.getActivePhaseAnnouncementForUser ? this.getActivePhaseAnnouncementForUser() : null;
        let html = `<div class="space-y-4 font-mono text-xs">`;
        if (activeAnn) {
            html += `
            <button type="button" onclick="ui.closeModal(); setTimeout(() => ui.showPhaseAnnouncementModal(false), 60);" class="min-h-[44px] w-full bg-mars-cyan/15 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-black text-xs uppercase px-4 py-2.5 tracking-wider transition-all flex items-center justify-center gap-2">
                ${typeof marsIcon === 'function' ? marsIcon('megaphone', 'w-4 h-4 shrink-0') : ''}<span>Volver a leer el Comunicado de Fase ${this.escapeHTML(activeAnn.phase || '')}</span>
            </button>`;
        }
        
        if (logs.length === 0) {
            html += `<p class="text-slate-300 italic">No hay registros de versión disponibles.</p>`;
        } else {
            const renderLogCard = (log) => {
                const items = log.highlights || (log.items ? log.items.map(t => ({ type: "MEJORA", text: t })) : []);
                const itemsHtml = items.map(rawH => {
                    const h = (typeof rawH === 'string')
                        ? { type: /^(correcci|fix|hotfix)/i.test(rawH.trim()) ? 'FIX' : 'MEJORA', text: rawH }
                        : { type: (rawH && rawH.type) ? rawH.type : 'MEJORA', text: (rawH && rawH.text) ? rawH.text : '' };
                    let badgeClass = 'bg-mars-cyan/20 text-mars-cyan border-mars-cyan';
                    if (h.type === 'NUEVO') badgeClass = 'bg-mars-green/20 text-mars-green border-mars-green';
                    if (h.type === 'MEJORA') badgeClass = 'bg-mars-yellow/20 text-mars-yellow border-mars-yellow';
                    if (h.type === 'FIX') badgeClass = 'bg-mars-magenta/20 text-mars-magenta border-mars-magenta';
                    if (h.type === 'SISTEMA') badgeClass = 'bg-mars-cyan/15 text-cyan-300 border-slate-700';
                    if (h.type === 'ZERO-TEXT') badgeClass = 'bg-emerald-500/20 text-emerald-400 border-emerald-500';
                    if (h.type === 'SEGURIDAD') badgeClass = 'bg-mars-pink/20 text-mars-pink-soft border-mars-pink/60';
                    
                    return `
                    <li class="flex flex-col sm:flex-row items-start gap-1.5 sm:gap-2.5 pb-2.5 border-b border-slate-800/80 last:border-0">
                        <span class="text-xs font-black uppercase px-1.5 py-0.5 border shrink-0 self-start whitespace-nowrap mt-0.5 ${badgeClass}">${this.escapeHTML(h.type)}</span>
                        <span class="text-slate-200 text-xs leading-relaxed min-w-0 break-words">${this.escapeHTML(h.text)}</span>
                    </li>`;
                }).join('');

                return `
                <div class="bg-slate-900/90 border border-mars-border p-4 mb-3">
                    <div class="flex justify-between items-center border-b border-mars-border pb-2 mb-3">
                        <div>
                            <span class="text-mars-green font-orbitron font-black text-sm">v${this.escapeHTML(log.version)}</span>
                            <h4 class="text-white font-bold uppercase text-xs mt-0.5">${this.escapeHTML(log.title)}</h4>
                        </div>
                        <span class="text-xs text-slate-300 bg-black px-2 py-1 border border-slate-800">${this.escapeHTML(log.date)}</span>
                    </div>
                    <ul class="space-y-2">
                        ${itemsHtml}
                    </ul>
                </div>`;
            };

            const recentLogs = logs.slice(0, 3);
            const olderLogs = logs.slice(3);

            recentLogs.forEach(log => {
                html += renderLogCard(log);
            });

            if (olderLogs.length > 0) {
                html += `
                <details class="mt-4 border border-slate-800 p-3 bg-black/40 group">
                    <summary class="cursor-pointer text-xs text-mars-yellow uppercase font-bold select-none min-h-[44px] flex items-center justify-between">
                        <span>Ver versiones históricas anteriores (${olderLogs.length})...</span>
                        <span class="text-xs text-slate-300 font-mono group-open:rotate-180 transition-transform">▼</span>
                    </summary>
                    <div class="mt-3 pt-3 border-t border-slate-800 space-y-3">
                        ${olderLogs.map(renderLogCard).join('')}
                    </div>
                </details>`;
            }
        }
        html += `</div>`;
        this.showModal("Registro de Novedades y Versiones", html, "");
    },

    switchGuideRole(role) {
        let targetRole = role || 'CEO';
        if (targetRole === 'OPERACIONES') targetRole = 'OPERACIONES_IA';
        if (targetRole === 'SECRETARIO') targetRole = 'AUXILIAR';
        if (state.user && !state.user.admin && targetRole === 'DOCENTE') {
            const co = state.data?.companies?.[state.user.coId];
            targetRole = (this.getEffectiveRole && this.getEffectiveRole(co)) || state.user.role || 'CEO';
            if (targetRole === 'OPERACIONES') targetRole = 'OPERACIONES_IA';
            if (targetRole === 'SECRETARIO') targetRole = 'AUXILIAR';
        }
        const container = document.getElementById('guide-role-content');
        if (container) {
            container.innerHTML = this.getOnboardingContent(targetRole);
        }
        document.querySelectorAll('.guide-role-pill').forEach(btn => {
            const r = btn.getAttribute('data-role');
            const isMatch = (r === targetRole) || (targetRole === 'OPERACIONES_IA' && r === 'OPERACIONES') || (targetRole === 'AUXILIAR' && r === 'SECRETARIO');
            if (isMatch) {
                btn.className = 'guide-role-pill min-h-[44px] px-2.5 py-1.5 text-xs font-black uppercase tracking-wider bg-mars-cyan text-black border border-mars-cyan transition-all shadow-[0_0_8px_rgba(0,240,255,0.4)] shrink-0 whitespace-nowrap';
                btn.setAttribute('aria-selected', 'true');
            } else {
                btn.className = 'guide-role-pill min-h-[44px] px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider bg-slate-900 text-slate-300 border border-slate-700 hover:text-white hover:border-slate-500 transition-all shrink-0 whitespace-nowrap';
                btn.setAttribute('aria-selected', 'false');
            }
        });
    },

    showGuide(defaultRole = null) {
        if (state.user && (state.user.isVip || state.user.isStockGuest)) return;
        if (state.user && !state.user.admin) {
            const co = state.data?.companies?.[state.user.coId] || null;
            const rawEff = (this.getEffectiveRole && co) ? this.getEffectiveRole(co) : state.user.role;
            let initialRole = defaultRole || rawEff || 'CEO';
            if (initialRole === 'OPERACIONES') initialRole = 'OPERACIONES_IA';
            if (initialRole === 'SECRETARIO' || initialRole === 'DOCENTE') initialRole = 'CEO';
            if (state.user.role === 'AUXILIAR' && (!co || !co.auxRoleDept) && !defaultRole) initialRole = 'AUXILIAR';

            const sheet = this.getStudentCheatSheetData(initialRole, co);
            const otherRoles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'].filter(rk => rk !== initialRole);

            const delivsHtml = sheet.phaseDeliverables.length > 0
                ? `<div class="space-y-1.5">${sheet.phaseDeliverables.map(d => `
                    <div class="flex items-center justify-between gap-2 bg-slate-950/90 border border-slate-800 rounded-lg px-3 py-2 text-xs">
                        <div class="min-w-0">
                            <div class="font-bold text-white truncate">${this.escapeHTML(d.name)}</div>
                            <div class="text-[11px] text-slate-400">${this.escapeHTML(d.subject)} · Fase ${this.escapeHTML(d.phase)}</div>
                        </div>
                        <span class="font-mono text-[11px] text-mars-yellow shrink-0">${this.escapeHTML(d.deadline)}</span>
                    </div>`).join('')}</div>`
                : `<p class="text-xs text-slate-400 italic">En esta fase no tienes entregables propios; coordínate con tu equipo.</p>`;

            const othersHtml = otherRoles.map(rk => {
                const os = this.getStudentCheatSheetData(rk, co);
                return `
                <div class="bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 space-y-1">
                    <div class="font-bold text-xs text-mars-cyan">${this.escapeHTML(os.title)}</div>
                    <p class="text-[11px] text-slate-300">${this.escapeHTML(os.mission)}</p>
                </div>`;
            }).join('');

            const studentHtml = `
            <div class="space-y-4 font-sans text-xs text-slate-200 leading-relaxed">
                <div class="bg-mars-cyan/10 border border-mars-cyan/50 rounded-xl p-3.5 space-y-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-sm font-extrabold text-white">${this.escapeHTML(sheet.title)}</span>
                        <span class="px-2 py-0.5 rounded bg-slate-900 border border-mars-cyan/40 text-mars-cyan font-mono text-[11px]">${this.escapeHTML(sheet.phaseName)}</span>
                    </div>
                    <p class="text-slate-200">${this.escapeHTML(sheet.mission)}</p>
                </div>

                <div class="space-y-2">
                    <div class="font-bold text-mars-cyan uppercase tracking-wider text-[11px]">Tus flujos clave paso a paso</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        ${sheet.flows.map(f => `
                        <div class="bg-slate-950/90 border border-slate-800 rounded-lg p-2.5 space-y-1">
                            <div class="font-bold text-white">${this.escapeHTML(f.title)}</div>
                            <p class="text-[11px] text-slate-300">${this.escapeHTML(f.text)}</p>
                        </div>`).join('')}
                    </div>
                </div>

                <div class="space-y-2">
                    <div class="font-bold text-mars-cyan uppercase tracking-wider text-[11px]">Tus entregas hasta esta fase</div>
                    ${delivsHtml}
                </div>

                <div class="bg-amber-950/35 border border-amber-500/40 rounded-lg p-2.5 text-[11px] text-amber-100">
                    🔐 <strong>Permisos Google Drive:</strong> comparte siempre como <strong>«Fomento centros de enseñanza (Lector)»</strong> y sin nombres reales de alumnos.
                </div>

                <div class="flex flex-wrap gap-2">
                    <button type="button" onclick="ui.printStudentRoleCheatSheetPDF()" class="min-h-[44px] flex-1 px-4 py-2 rounded-lg bg-mars-cyan text-black hover:bg-white font-extrabold text-xs uppercase transition-colors">
                        📄 Descargar Chuleta en PDF A4
                    </button>
                </div>

                <details class="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5">
                    <summary class="min-h-[44px] cursor-pointer flex items-center justify-between font-bold text-slate-300 select-none">
                        <span>Ver chuleta de otros puestos (${otherRoles.length})</span>
                        <span class="text-mars-cyan">▾</span>
                    </summary>
                    <div class="mt-2.5 space-y-2 border-t border-slate-800 pt-2.5">
                        ${othersHtml}
                    </div>
                </details>
            </div>`;
            this.showModal("📋 Mi Chuleta y Guía Rápida", studentHtml, "");
            return;
        }
        const currentVer = typeof APP_VERSION !== 'undefined' ? APP_VERSION : '1.1.44';
        let initialRole = defaultRole;
        if (!initialRole) {
            if (state.user) {
                if (state.user.isVip) {
                    initialRole = 'CEO';
                } else if (state.user.admin) {
                    initialRole = 'DOCENTE';
                } else {
                    const co = state.data.companies?.[state.user.coId];
                    initialRole = this.getEffectiveRole(co) || state.user.role;
                }
            } else {
                initialRole = 'CEO';
            }
        }
        if (initialRole === 'OPERACIONES') initialRole = 'OPERACIONES_IA';
        if (initialRole === 'SECRETARIO') initialRole = 'AUXILIAR';

        let rolesList = [
            { key: 'CEO', label: '👑 CEO' },
            { key: 'TECNICO', label: '🧪 TÉCNICO' },
            { key: 'FINANZAS', label: '💰 FINANZAS' },
            { key: 'MARKETING', label: '📢 MARKETING' },
            { key: 'OPERACIONES_IA', label: '🤖 OPS & IA' },
            { key: 'AUXILIAR', label: '👁️ AUXILIAR' },
            { key: 'DOCENTE', label: '🎓 DOCENTE' }
        ];

        if (state.user && state.user.admin) {
            rolesList = [
                { key: 'DOCENTE', label: '🎓 MI GUÍA DOCENTE' },
                ...rolesList.filter(r => r.key !== 'DOCENTE')
            ];
        } else if (state.user && !state.user.admin) {
            rolesList = rolesList.filter(r => r.key !== 'DOCENTE');
            if (initialRole === 'DOCENTE') {
                const co = state.data?.companies?.[state.user.coId];
                initialRole = (this.getEffectiveRole && this.getEffectiveRole(co)) || state.user.role || 'CEO';
            }
        }

        const pillsHtml = rolesList.map(r => {
            const isSelected = r.key === initialRole;
            const cls = isSelected
                ? 'guide-role-pill min-h-[44px] px-2.5 py-1.5 text-xs font-black uppercase tracking-wider bg-mars-cyan text-black border border-mars-cyan transition-all shadow-[0_0_8px_rgba(0,240,255,0.4)] shrink-0 whitespace-nowrap'
                : 'guide-role-pill min-h-[44px] px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider bg-slate-900 text-slate-300 border border-slate-700 hover:text-white hover:border-slate-500 transition-all shrink-0 whitespace-nowrap';
            return `<button type="button" role="tab" aria-selected="${isSelected}" data-role="${r.key}" onclick="ui.switchGuideRole('${r.key}')" class="${cls}">${r.label}</button>`;
        }).join('');

        const roleContentHtml = this.getOnboardingContent(initialRole);

        const html = `
        <div class="space-y-4 font-mono text-xs leading-relaxed text-slate-200">
            <!-- Encabezado de la Guía Táctica -->
            <div class="bg-mars-cyan/10 border border-mars-cyan p-3">
                <div class="flex justify-between items-center flex-wrap gap-2 mb-1">
                    <p class="text-mars-cyan font-black uppercase text-xs sm:text-sm">Manual Táctico y Guía de Usuario MARS-KET 2.0</p>
                    <span class="text-[10px] bg-black text-mars-green border border-mars-green/50 px-2 py-0.5 font-bold uppercase font-mono">v${currentVer} OFICIAL</span>
                </div>
                <p class="text-slate-300 text-xs">Simulación de emprendimiento aeroespacial interdisciplinar (AEE / ESA). Fichas de Primeros Pasos por puesto operativo.</p>
            </div>

            <!-- Selector de Roles -->
            <div>
                <p class="text-mars-cyan font-bold uppercase text-xs mb-2">Selecciona un Rol Operativo para ver su Manual:</p>
                <div role="tablist" aria-label="Manuales de Rol" class="flex flex-wrap gap-2 pb-3 border-b border-slate-800">
                    ${pillsHtml}
                </div>
            </div>

            <!-- Contenedor Dinámico del Rol -->
            <div id="guide-role-content" class="bg-slate-950/80 border border-mars-border p-3.5 min-h-[200px]">
                ${roleContentHtml}
            </div>

            <div class="pt-2 flex flex-wrap gap-2 justify-between">
                <button type="button" onclick="ui.closeModal(); ui.showWelcomeModal(true);" class="min-h-[44px] w-full sm:w-auto bg-mars-yellow/20 border border-mars-yellow text-mars-yellow font-black px-4 py-2 text-xs uppercase tracking-wider hover:bg-mars-yellow hover:text-black transition-all">
                    🚀 Abrir Asistente de Bienvenida (Tour)
                </button>
            </div>
        </div>`;

        this.showModal("Manual Táctico y Guía de Usuario", html, "");
        setTimeout(() => {
            if (typeof ui.switchGuideRole === 'function') {
                ui.switchGuideRole(initialRole);
            }
        }, 20);
    },

    modalSuggestion() {
        const allSuggs = state.data.suggestionsToAlex || [];
        const myCoId = state.user ? (state.user.admin ? 'DOCENTE' : state.user.coId) : 'ANON';
        const isDocente = Boolean(state.user && state.user.admin);
        const filteredSuggs = allSuggs.filter(s => {
            if (isDocente) return s.coId === 'DOCENTE' || (s.author && s.author.includes('DOCENTE'));
            return s.coId === myCoId || (s.author && state.data.companies[myCoId] && s.author.includes(state.data.companies[myCoId].name));
        });

        const history = filteredSuggs.slice(0, 8).map(s => {
            const cat = s.category || 'MEJORA';
            const status = s.status || 'RECIBIDO';
            const catBadge = cat === 'BUG' ? 'text-mars-magenta border-mars-magenta bg-mars-magenta/10' : (cat === 'REGLAS' ? 'text-mars-cyan border-mars-cyan bg-mars-cyan/10' : 'text-mars-yellow border-mars-yellow bg-mars-yellow/10');
            const stBadge = status === 'IMPLEMENTADO' ? 'text-mars-green' : (status === 'EN_REVISION' ? 'text-mars-yellow' : 'text-slate-300');

            return `
            <div class="border-b border-slate-800 pb-2 mb-2 last:border-0">
                <div class="flex justify-between items-center mb-1 flex-wrap gap-1">
                    <div class="flex items-center gap-1.5">
                        <span class="text-xs font-black uppercase px-1.5 py-0.5 border ${catBadge}">${this.escapeHTML(cat)}</span>
                        <span class="text-white font-bold uppercase text-xs">${this.escapeHTML(s.author)}</span>
                    </div>
                    <span class="text-xs font-bold uppercase ${stBadge}">[${this.escapeHTML(status)}] • ${this.escapeHTML(s.date)}</span>
                </div>
                <p class="text-slate-200 italic text-xs mt-1 pl-2 border-l-2 border-slate-700 break-words">"${this.escapeHTML(s.text)}"</p>
                ${s.driveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(s.driveUrl)) ? `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(s.driveUrl) : encodeURI(s.driveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] text-xs text-mars-cyan hover:underline font-mono inline-flex items-center gap-1 mt-1 pl-2">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Evidencia Drive ↗</span></a>` : ''}
            </div>`;
        }).join('') || '<p class="text-slate-300 italic text-xs">No has enviado reportes desde esta entidad todavía.</p>';

        let inputFieldsHtml = '';
        if (isDocente) {
            inputFieldsHtml = `
            <label for="sugg-text" class="text-xs text-mars-yellow font-bold uppercase block mb-1">Descripción del reporte</label>
            <textarea id="sugg-text" class="w-full bg-slate-900 border border-mars-yellow/50 p-3 text-base sm:text-xs text-white h-24 focus:border-mars-yellow outline-none mb-3" placeholder="Describe el reporte... (El uso de lenguaje ofensivo o nombres propios bloqueará el envío)"></textarea>
            <label for="sugg-drive-url" class="text-xs text-mars-cyan font-bold uppercase block mb-1">Enlace Opcional de Google Drive / Docs</label>
            <input type="url" id="sugg-drive-url" placeholder="https://docs.google.com/... o https://drive.google.com/..." class="w-full min-h-[44px] bg-slate-900 border border-mars-cyan/50 p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-cyan mb-4">
            `;
        } else {
            const topics = typeof STUDENT_SUGGESTION_TOPICS_DEF !== 'undefined' ? STUDENT_SUGGESTION_TOPICS_DEF : [];
            inputFieldsHtml = `
            <div class="mb-3">
                <label for="sugg-topic" class="text-xs text-mars-yellow font-bold uppercase block mb-1.5">Motivo Estandarizado de la Consulta (Política Zero-Text)</label>
                <select id="sugg-topic" class="w-full bg-slate-900 border border-mars-yellow/50 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-yellow min-h-[44px]">
                    ${topics.map(t => `<option value="${this.escapeHTML(t.label)}">${this.escapeHTML(t.label)}</option>`).join('')}
                </select>
            </div>
            <div class="mb-3">
                <label for="sugg-drive-url" class="text-xs text-mars-cyan font-bold uppercase block mb-1.5">Memoria / Captura Detallada en Google Drive (URL Obligatoria)</label>
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="url" id="sugg-drive-url" placeholder="https://docs.google.com/... o https://drive.google.com/..." class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan/50 p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-cyan" required>
                    ${typeof this.renderDriveTestBtnHtml === 'function' ? this.renderDriveTestBtnHtml('sugg-drive-url') : ''}
                </div>
                <p class="text-[10px] text-slate-400 mt-1">Por directiva de privacidad y política Zero-Text, no se admite texto libre. Desarrolla la consulta o adjunta la captura en tu Google Drive corporativo.</p>
            </div>
            `;
        }

        const html = `
            <p class="text-xs text-slate-300 mb-3 uppercase leading-relaxed">¿Has detectado un fallo técnico (bug), tienes una idea o una duda normativa? El reporte es privado y pasa por filtro léxico antes de llegar a Coordinación.</p>
            <div class="mb-3">
                <label for="sugg-category" class="text-xs text-mars-yellow font-bold uppercase block mb-1">Categoría del Reporte</label>
                <select id="sugg-category" class="w-full bg-slate-900 border border-mars-yellow/50 p-2.5 text-base sm:text-xs text-white uppercase font-bold outline-none focus:border-mars-yellow min-h-[44px]">
                    <option value="BUG">🐛 Bug / Error Técnico en la App</option>
                    <option value="MEJORA">💡 Sugerencia de Mejora / Idea</option>
                    <option value="REGLAS">⚖️ Consulta sobre Normativa / Rúbricas</option>
                </select>
            </div>
            <div class="mb-2 p-2 bg-mars-magenta/10 border border-mars-magenta/40 text-[11px] font-mono text-mars-magenta font-bold flex items-start gap-1.5">
                ${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span>ALERTA DE SEGURIDAD: Prohibido introducir nombres reales, apellidos, correos o teléfonos. Utiliza únicamente tu alias de equipo.</span>
            </div>
            ${inputFieldsHtml}
            <div class="bg-black/60 border border-slate-800 p-3 max-h-44 overflow-y-auto">
                <h4 class="text-mars-cyan text-xs uppercase font-bold mb-2 border-b border-slate-800 pb-1">Mis Envíos Recientes (Privado)</h4>
                ${history}
            </div>
        `;
        const actions = `<button type="button" id="btn-submit-suggestion" onclick="ui.submitSuggestion()" class="w-full sm:w-auto bg-mars-yellow text-black px-6 py-2.5 text-xs font-black uppercase tracking-widest hover:bg-white transition-all min-h-[44px]">Enviar a Coordinación</button>`;
        this.showModal("Buzón de Coordinación y Soporte", html, actions);
    },

    async submitSuggestion() {
        const isDocente = Boolean(state.user && state.user.admin);
        const elCat = document.getElementById('sugg-category');
        const elUrl = document.getElementById('sugg-drive-url');
        const category = elCat ? elCat.value : 'MEJORA';
        const driveUrl = elUrl ? this.cleanInput(elUrl.value) : '';

        let text = '';
        if (isDocente) {
            const elText = document.getElementById('sugg-text');
            if (!elText) return;
            text = this.cleanInput(elText.value);
            if (text.length < 5) return this.notify("Describe tu reporte con más detalle (mínimo 5 caracteres).", "warning");

            // WP3: Filtro activo anti-PII en Cliente (Nombres, emails, teléfonos, DNIs)
            const piiCheck = this.validateZeroPII(text);
            if (!piiCheck.clean) {
                this.highlightInvalidField(text, elText);
                this.notify("Envío bloqueado: Se han detectado datos identificativos personales", "error");
                return;
            }
            if (this.hasForbiddenWords(text, 'Buzón de Sugerencias', elText)) return;
        } else {
            const elTopic = document.getElementById('sugg-topic');
            if (!elTopic) return;
            text = this.cleanInput(elTopic.value);
            if (typeof this.validateStudentDriveUrl === 'function') {
                const urlCheck = this.validateStudentDriveUrl(driveUrl, elUrl, { required: true, label: 'la consulta o captura de soporte' });
                if (!urlCheck.valid) return;
                const doSendSugg = async () => {
                    if (this.acquireActionLock && !this.acquireActionLock('submit-suggestion', 1500)) return;
                    const res = await state.executeSuggestionAction('SUBMIT_SUGGESTION', { category, text, driveUrl: urlCheck.url });
                    if (res && res.ok) {
                        this.closeModal();
                        this.notify("✅ Reporte registrado y enviado a Coordinación.", "success");
                        this.render();
                    } else {
                        this.notify(`❌ ${res?.error || 'No se pudo enviar el mensaje al servidor.'}`, "error");
                    }
                };
                if (typeof this.runWithDriveAccessGate === 'function') {
                    return this.runWithDriveAccessGate(urlCheck.url, elUrl, { label: 'la consulta de soporte', submitBtnId: 'btn-submit-suggestion' }, doSendSugg);
                }
                return doSendSugg();
            }
            if (!driveUrl) return this.notify("Debes adjuntar el enlace de Google Drive o Docs con la evidencia.", "warning");
            if (typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(driveUrl)) {
                return this.notify("El enlace debe ser una URL válida de Google Drive / Docs.", "error");
            }
        }

        if (driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(driveUrl)) {
            return this.notify("El enlace de Google Drive no tiene un formato válido.", "error");
        }
        if (this.acquireActionLock && !this.acquireActionLock('submit-suggestion', 1500)) return;

        const res = await state.executeSuggestionAction('SUBMIT_SUGGESTION', { category, text, driveUrl });
        if (res && res.ok) {
            this.closeModal();
            this.notify("✅ Reporte registrado y enviado a Coordinación.", "success");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo enviar el mensaje al servidor.'}`, "error");
        }
    },

    handleHudSuggClick() {
        if (state.user && (state.user.isVip || state.user.isStockGuest)) return;
        if (state.user && state.user.admin && state.user.role && String(state.user.role).startsWith('COORD')) {
            this.current = 'admin';
            this.adminMode = 'coord';
            this.adminTab = 'inbox';
            this.render();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            this.modalSuggestion();
        }
    },

    getDirectDriveImageUrl(url) {
        const clean = String(url || '').trim();
        if (!clean) return '';
        const fileMatch = clean.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i)
            || clean.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
        if (fileMatch && fileMatch[1]) {
            return `https://drive.google.com/thumbnail?id=${fileMatch[1]}&sz=w256`;
        }
        return clean;
    },

    getCeoPendingSummary(co) {
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const docs = co?.deliverables || {};
        const submittedCeoDefs = defs.filter(d => docs[d.key] && docs[d.key].status === 'SUBMITTED_TO_CEO');
        const teacherReturnedDefs = defs.filter(d => docs[d.key] && (docs[d.key].status === 'RETURNED_BY_TEACHER' || ((docs[d.key].status === 'CEO_REVISION' || docs[d.key].status === 'DEVUELTO_A_TECNICO') && docs[d.key].returnByTeacher)));
        const pendingMktActions = [];
        (co?.marketingCampaigns || []).forEach(c => {
            (c?.executedActions || []).forEach(a => {
                if (a && a.status === 'PENDIENTE_CEO') pendingMktActions.push(a);
            });
        });
        const pendingSlogan = (co?.brandApproval && co.brandApproval.status === 'PENDIENTE_CEO') ? 1 : 0;
        const pendingSpecialItems = (co?.specialItemRequests || []).filter(r => r && r.status === 'PENDIENTE_CEO');
        const unreadCrisis = [];
        const curPhaseKey = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        const aesaUnlocked = (typeof this.isLaunchLicenseUnlocked === 'function')
            ? this.isLaunchLicenseUnlocked(co)
            : Boolean(docs.preliminaryReport && docs.preliminaryReport.status === 'DELIVERED_TO_TEACHER');
        const aesaSt = co?.launchLicense?.status || 'SIN_SOLICITAR';
        const aesaUnlockedPending = aesaUnlocked && (aesaSt === 'SIN_SOLICITAR' || aesaSt === 'DENEGADA' || aesaSt === 'NO_SOLICITADA');
        const lenPrKeyMap = { I: 'lenPressRelease', II: 'lenAd', III: 'lenReportage', IV: 'lenNews' };
        const teacherReturnedKeySet = new Set(teacherReturnedDefs.map(d => d.key));
        const prObj = (co?.pressReleases && typeof co.pressReleases === 'object') ? co.pressReleases : {};
        const returnedPress = ['I', 'II', 'III', 'IV']
            .map(ph => ({ ph, p: prObj[ph], dKey: lenPrKeyMap[ph] }))
            .filter(x => x.p && x.p.status === 'RETURNED' && !teacherReturnedKeySet.has(x.dKey))
            .map(x => ({ ...x.p, phase: x.ph }));
        const totalVisados = submittedCeoDefs.length + pendingMktActions.length + pendingSlogan + pendingSpecialItems.length;
        return {
            submittedCeoDefs,
            teacherReturnedDefs,
            pendingMktActions,
            pendingSlogan,
            pendingSpecialItems,
            unreadCrisis,
            aesaUnlockedPending,
            returnedPress,
            curPhaseKey,
            totalVisados,
            badgeCount: totalVisados + teacherReturnedDefs.length + returnedPress.length
        };
    },

    getStudentNextStep(co) {
        const rawRole = state.user ? state.user.role : '';
        const eff = this.getEffectiveRole(co);
        const role = (rawRole === 'AUXILIAR' && eff && eff !== 'AUXILIAR') ? eff : rawRole;
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const isUnassignedAux = (rawRole === 'AUXILIAR' && !co?.auxRoleDept);
        const effectiveRole = isUnassignedAux ? 'AUXILIAR' : role;
        const curPhaseKey = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        const getPhaseFor = (d) => (typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
        const getDlDateFor = (d) => d ? (state.data.config?.deliverableSchedule?.[d.key]?.deadline || state.data.config?.deadlines?.[d.key] || d.defaultDate || null) : null;
        const getDlTs = (d) => {
            if (typeof this.getDeliverableDeadlineTs === 'function') return this.getDeliverableDeadlineTs(d);
            const rawDl = getDlDateFor(d) || '2099-12-31';
            return new Date(rawDl).getTime() || Number.MAX_SAFE_INTEGER;
        };

        const phaseOrdMap = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
        const curPhaseOrd = phaseOrdMap[curPhaseKey] || 1;
        const prevPhasePendingDefs = defs
            .filter(d => {
                const dPhOrd = phaseOrdMap[getPhaseFor(d)] || 9;
                if (dPhOrd >= curPhaseOrd) return false;
                if (this.isDeliverableLocked(d.key, co)) return false;
                const st = co?.deliverables?.[d.key]?.status || '';
                return st !== 'DELIVERED_TO_TEACHER' && st !== 'SUBMITTED_TO_CEO';
            })
            .sort((a, b) => {
                const aRet = co?.deliverables?.[a.key]?.returnByTeacher ? 1 : 0;
                const bRet = co?.deliverables?.[b.key]?.returnByTeacher ? 1 : 0;
                if (aRet !== bRet) return bRet - aRet;
                return getDlTs(a) - getDlTs(b);
            });

        const activePhaseDefs = defs.filter(d => getPhaseFor(d) === curPhaseKey);
        const phaseDoneCount = activePhaseDefs.filter(d => co?.deliverables?.[d.key]?.status === 'DELIVERED_TO_TEACHER').length;

        const roleDefs = (effectiveRole === 'CEO' || isUnassignedAux)
            ? activePhaseDefs
            : defs.filter(d => {
                if (this.isDeliverableLocked(d.key, co)) return false;
                if (d.role === effectiveRole || (effectiveRole === 'OPERACIONES_IA' && d.role === 'OPERACIONES')) return true;
                if (effectiveRole === 'TECNICO' && d.key === 'hoja_taller_fyq') {
                    const hSt = co?.deliverables?.hoja_taller_fyq?.status || '';
                    return !hSt || hSt === 'DRAFT_TECNICO' || hSt === 'DEVUELTO_A_TECNICO' || hSt === 'CEO_REVISION' || hSt === 'RETURNED_BY_TEACHER';
                }
                return false;
            });

        const ownActionableDefs = (effectiveRole === 'CEO')
            ? roleDefs.filter(d => d.role !== 'CEO' || !this.isDeliverableLocked(d.key, co))
            : roleDefs;

        const pendingDocs = ownActionableDefs
            .filter(d => !co?.deliverables?.[d.key] || co.deliverables[d.key].status === 'DRAFT_TECNICO' || co.deliverables[d.key].status === 'CEO_REVISION' || co.deliverables[d.key].status === 'DEVUELTO_A_TECNICO' || co.deliverables[d.key].status === 'RETURNED_BY_TEACHER')
            .sort((a, b) => {
                const prio = (d) => {
                    const obj = co?.deliverables?.[d.key];
                    if (obj?.returnByTeacher) return 2;
                    if (obj?.status === 'CEO_REVISION' || obj?.status === 'DEVUELTO_A_TECNICO') return 1;
                    return 0;
                };
                const aPrio = prio(a);
                const bPrio = prio(b);
                if (aPrio !== bPrio) return bPrio - aPrio;
                return getDlTs(a) - getDlTs(b);
            });

        const nextPending = pendingDocs[0];
        const nextPendingPhase = nextPending ? getPhaseFor(nextPending) : curPhaseKey;
        const isNextPendingPrevPhase = Boolean(nextPending && (phaseOrdMap[nextPendingPhase] || 9) < curPhaseOrd);
        const dlDate = getDlDateFor(nextPending);
        let dlBadge = dlDate ? this.getDeadlineStatus(dlDate) : null;
        const nextPendingDlTs = nextPending ? getDlTs(nextPending) : Number.MAX_SAFE_INTEGER;
        const daysToNextPending = nextPending ? ((nextPendingDlTs - Date.now()) / 86400000) : Infinity;
        const isImminentDeliverable = Boolean(nextPending && (isNextPendingPrevPhase || (Number.isFinite(daysToNextPending) && daysToNextPending < 3)));
        const isSoonDeliverable = Boolean(nextPending && !isImminentDeliverable && Number.isFinite(daysToNextPending) && daysToNextPending < 7);
        const coName = co?.name || 'TU EMPRESA';
        const myCid = String(co?.id || state.user?.coId || '');
        const isTestCo = Boolean(co?.isTestCompany || String(co?.classGroup || '').toUpperCase() === 'TEST' || myCid.startsWith('TEST-'));

        // --- Helpers transversales (4 escalones) ---
        const rawPeerPh = String(state.data?.config?.peerEvalPhase || 'OFF').trim().toUpperCase();
        const activePeerPh = ['I', 'II', 'III', 'IV'].includes(rawPeerPh) ? rawPeerPh : 'OFF';
        const hasPendingPeerEval = Boolean(
            activePeerPh !== 'OFF'
            && !state.user?.admin
            && !state.user?.isVip
            && rawRole
            && !(Array.isArray(co?.myPeerEvalSubmittedPhases) && co.myPeerEvalSubmittedPhases.includes(activePeerPh))
        );

        const voterRoleKey = rawRole || effectiveRole;
        const openOwnMotions = (co?.votingMotions || []).filter(m => m && m.status === 'ABIERTA' && (!m.votes || !m.votes[voterRoleKey]));

        const contestInsuranceTask = (() => {
            if (state.user?.admin || state.user?.isVip || isTestCo || (effectiveRole !== 'CEO' && effectiveRole !== 'FINANZAS')) return null;
            const fc = state.data?.finalContest;
            if (!fc || fc.published || co?.contestInsurance) return null;
            const finSet = (typeof this.getContestFinalistIdSet === 'function') ? this.getContestFinalistIdSet(fc) : new Set();
            if (!myCid || !finSet.has(myCid)) return null;
            if (fc.launches && fc.launches[myCid]) return null;
            const isOpen = (typeof state.isContestInsurancePurchaseOpen === 'function') && state.isContestInsurancePurchaseOpen(fc);
            if (!isOpen) return null;
            const insCfg = (typeof state.normalizeContestInsuranceConfig === 'function')
                ? state.normalizeContestInsuranceConfig(fc.insuranceConfig)
                : (fc.insuranceConfig || {});
            let isImminent = false;
            let closeDateRaw = insCfg?.purchaseCloseDate || '';
            if (closeDateRaw) {
                const trimmedClose = String(closeDateRaw).trim();
                const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmedClose);
                const closeMs = (typeof state._parseMadridDateMs === 'function')
                    ? state._parseMadridDateMs(trimmedClose, isDateOnly)
                    : new Date(isDateOnly ? `${trimmedClose}T23:59:59` : trimmedClose).getTime();
                if (Number.isFinite(closeMs)) {
                    isImminent = ((closeMs - Date.now()) / 86400000) < 3;
                }
            }
            return { isImminent, closeDateRaw };
        })();

        const activeDuelChallengeTask = (() => {
            if (state.user?.admin || state.user?.isVip || !myCid) return null;
            const duelsOn = Boolean(co && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('duels', state.data?.config, co, myCid));
            if (!duelsOn) return null;
            const scopeKey = (typeof gamification.getDuelScopeKeyForCompany === 'function')
                ? gamification.getDuelScopeKeyForCompany(co, myCid)
                : (isTestCo ? 'test' : 'promo');
            const scopeObj = state.data?.duels?.scopes?.[scopeKey];
            const windows = Array.isArray(scopeObj?.windows) ? scopeObj.windows.filter(w => w && typeof w === 'object') : [];
            if (windows.length === 0) return null;
            let activeWin = scopeObj?.activeWindowId
                ? (windows.find(w => String(w.id || '') === String(scopeObj.activeWindowId)) || null)
                : null;
            if (!activeWin) {
                activeWin = windows.find(w => {
                    const effSt = (typeof gamification.getDuelWindowEffectiveStatus === 'function')
                        ? gamification.getDuelWindowEffectiveStatus(w)
                        : String(w.effectiveStatus || w.status || '').toUpperCase();
                    return effSt === 'OPEN';
                }) || null;
            }
            if (!activeWin) return null;
            const winEffSt = (typeof gamification.getDuelWindowEffectiveStatus === 'function')
                ? gamification.getDuelWindowEffectiveStatus(activeWin)
                : String(activeWin.effectiveStatus || activeWin.status || '').toUpperCase();
            if (winEffSt !== 'OPEN') return null;
            const groups = Array.isArray(activeWin.groups) ? activeWin.groups : [];
            const inGroup = groups.some(g => Array.isArray(g?.memberIds) && g.memberIds.map(String).includes(myCid));
            if (!inGroup) return null;
            const challenges = (typeof gamification.getDuelChallengesForWindow === 'function')
                ? gamification.getDuelChallengesForWindow(activeWin)
                : [];
            if (challenges.length === 0) return null;
            const myRes = activeWin.results?.[myCid] || null;
            const pending = challenges.filter(ch => {
                const pts = (typeof gamification.getDuelChallengeScoreFromBreakdown === 'function')
                    ? gamification.getDuelChallengeScoreFromBreakdown(ch.id, myRes?.bonusBreakdown)
                    : 0;
                return pts < 2;
            });
            if (pending.length === 0) return null;
            return {
                count: pending.length,
                firstTitle: pending[0].shortLabel || pending[0].title || 'Bonus'
            };
        })();

        const lenPrKeyMap = { I: 'lenPressRelease', II: 'lenAd', III: 'lenReportage', IV: 'lenNews' };
        const returnedPressForMkt = (() => {
            const prObj = (co?.pressReleases && typeof co.pressReleases === 'object') ? co.pressReleases : {};
            for (const ph of ['I', 'II', 'III', 'IV']) {
                const p = prObj[ph];
                if (p && p.status === 'RETURNED') {
                    const dKey = lenPrKeyMap[ph];
                    const def = defs.find(d => d.key === dKey) || null;
                    if (!def || def.role !== 'MARKETING') continue;
                    return { ph, p, def };
                }
            }
            return null;
        })();

        let missionLabel = isNextPendingPrevPhase
            ? `Entrega atrasada (Fase ${nextPendingPhase})`
            : `Próximo Entregable (${effectiveRole.replace('_', ' ')})`;
        let missionValue = nextPending
            ? (isNextPendingPrevPhase
                ? `🚨 Completar entrega atrasada: ${this.escapeHTML(nextPending.shortName || nextPending.name)}`
                : this.escapeHTML(nextPending.shortName || nextPending.name))
            : '¡Entregables del departamento al día!';
        let directActionView = nextPending ? 'role_deliverables' : (effectiveRole === 'CEO' ? 'dashboard' : (effectiveRole === 'FINANZAS' ? 'finance' : (effectiveRole === 'TECNICO' ? 'tech_workshop' : (effectiveRole === 'MARKETING' ? 'brand' : 'ailog'))));
        let directActionLabel = nextPending ? `⚡ Ir a entregar: ${this.escapeHTML(nextPending.shortName || nextPending.name)} ➔` : '⚡ Ir a mi Panel ➔';
        let directScope = 'MY_ROLE';
        let tip = '';
        let directMarketTab = null;
        let directWorkshopTab = null;
        let directSubTab = null;
        let directLeagueSubTab = null;
        let directAnchorId = null;
        let directPhase = nextPending ? nextPendingPhase : null;
        let isWaitingTurn = false;

        const applyPeerEvalTask = () => {
            const sIco = (name, cls = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(name, cls) : '');
            dlBadge = null;
            missionLabel = 'Coevaluación de equipo';
            missionValue = `<span class="inline-flex items-center gap-1">${sIco('handshake', 'w-4 h-4')}<span>Evalúa el trabajo de tus socios (Fase ${this.escapeHTML(activePeerPh)})</span></span>`;
            directActionView = 'resolutions';
            directSubTab = 'normas';
            directLeagueSubTab = null;
            directAnchorId = 'peer-eval-card';
            directActionLabel = `<span class="inline-flex items-center justify-center gap-1">${sIco('zap', 'w-4 h-4')}<span>Hacer Coevaluación ➔</span></span>`;
            tip = 'Rápida (25 s) y confidencial: semáforo de participación para cada socio.';
        };
        const applyMotionVoteTask = () => {
            dlBadge = null;
            missionLabel = 'Asamblea de Socios';
            missionValue = `🗳️ Tienes ${openOwnMotions.length} moción(es) pendiente(s) de tu voto`;
            directActionView = 'resolutions';
            directSubTab = 'decisiones';
            directLeagueSubTab = null;
            directAnchorId = 'resolutions-motions-panel';
            directActionLabel = '⚡ Ir a Votar ➔';
            tip = 'Tu voto ayuda a desbloquear el acuerdo de la empresa.';
        };
        const applyInsuranceTask = () => {
            dlBadge = contestInsuranceTask.closeDateRaw ? this.getDeadlineStatus(contestInsuranceTask.closeDateRaw) : null;
            missionLabel = contestInsuranceTask.isImminent ? 'Seguro Fase V urgente (< 3 días)' : 'Seguro de 2.º Lanzamiento (Fase V)';
            missionValue = '🛡️ Ventana abierta: decide si contratas seguro para la Gala Final';
            directActionView = (effectiveRole === 'CEO') ? 'dashboard' : 'home';
            directSubTab = null;
            directLeagueSubTab = null;
            directAnchorId = 'contest-insurance-card';
            directActionLabel = '⚡ Ver Seguro Fase V ➔';
            tip = 'Solo CEO o Finanzas pueden contratar o ampliar la cobertura antes de lanzar.';
        };
        const applyDuelTask = () => {
            dlBadge = null;
            missionLabel = 'Duelos Fase III · Desafío activo';
            missionValue = `⚔️ Completa ${activeDuelChallengeTask.count} desafío(s) en tu división (${this.escapeHTML(activeDuelChallengeTask.firstTitle)})`;
            directActionView = 'contracts';
            directSubTab = 'league';
            directLeagueSubTab = 'duels';
            directAnchorId = 'student-duels-panel';
            directActionLabel = '⚡ Ver Duelos ➔';
            tip = 'Cada desafío completado suma +2 puntos de Bonus Temático en tu división.';
        };
        const applyDeliverableTask = (docDef, labelText, valueText, btnLabel, tipText = '') => {
            const dDate = getDlDateFor(docDef);
            dlBadge = dDate ? this.getDeadlineStatus(dDate) : null;
            missionLabel = labelText;
            missionValue = valueText;
            directSubTab = null;
            directLeagueSubTab = null;
            if (docDef && docDef.key === 'hoja_taller_fyq' && effectiveRole === 'TECNICO') {
                directActionView = 'tech_workshop';
                directWorkshopTab = 'hoja';
                directAnchorId = 'tech-hoja-taller-panel';
                directPhase = null;
            } else {
                directActionView = 'role_deliverables';
                directAnchorId = null;
                directPhase = getPhaseFor(docDef);
            }
            directActionLabel = btnLabel;
            tip = tipText;
        };

        if (effectiveRole === 'CEO') {
            const sum = this.getCeoPendingSummary(co);
            const imminentSubmittedCeoDef = sum.submittedCeoDefs.find(d => ((getDlTs(d) - Date.now()) / 86400000) < 3);
            const prevOwnCeoDef = prevPhasePendingDefs.find(d => d.role === 'CEO');
            const ownCeoDocs = pendingDocs.filter(d => d.role === 'CEO');
            const ownImminentCeoDef = ownCeoDocs.find(d => {
                const phOrd = phaseOrdMap[getPhaseFor(d)] || 9;
                return phOrd < curPhaseOrd || ((getDlTs(d) - Date.now()) / 86400000) < 3;
            });
            const ownSoonCeoDef = ownCeoDocs.find(d => {
                const daysLeft = (getDlTs(d) - Date.now()) / 86400000;
                return Number.isFinite(daysLeft) && daysLeft >= 3 && daysLeft < 7;
            });
            const ownNormalCeoDef = ownCeoDocs[0] || null;
            const prevTeamDef = prevPhasePendingDefs[0];

            const signableCtrPhases = (typeof state !== 'undefined' && typeof state.getOpenContractWindowPhases === 'function')
                ? state.getOpenContractWindowPhases(co, { ignoreBudgetGate: false }).filter(ph => !(co?.contracts?.[ph]?.contractId))
                : ((typeof state !== 'undefined' && typeof state.isContractSelectionWindowOpen === 'function' && state.isContractSelectionWindowOpen(curPhaseKey, co) && !(co?.contracts?.[curPhaseKey]?.contractId)) ? [curPhaseKey] : []);
            const nextCtrPh = signableCtrPhases.includes(curPhaseKey) ? curPhaseKey : (signableCtrPhases[0] || '');

            if (sum.teacherReturnedDefs.length > 0 || sum.returnedPress.length > 0) {
                const firstRet = sum.teacherReturnedDefs[0];
                const firstRetDoc = firstRet ? co?.deliverables?.[firstRet.key] : null;
                const firstPrRet = !firstRet ? sum.returnedPress[0] : null;
                const firstPrMeta = firstPrRet ? this.getLenPublicationMeta(firstPrRet.phase || firstPrRet.ph || 'I') : null;
                const subDlDate = (firstRetDoc?.subsanacionDeadline) || (firstPrRet?.subsanacionDeadline) || (firstRet ? getDlDateFor(firstRet) : null);
                dlBadge = subDlDate ? this.getDeadlineStatus(subDlDate) : null;
                const subDlTxt = (subDlDate && typeof state.formatSubsanacionDeadlineLabel === 'function') ? state.formatSubsanacionDeadlineLabel(subDlDate) : '';
                missionLabel = 'Subsanación docente';
                missionValue = firstRet ? `↩️ Subsanar: ${this.escapeHTML(firstRet.shortName || firstRet.name)}` : `↩️ Subsanar: ${this.escapeHTML(firstPrMeta ? firstPrMeta.shortName : 'Publicación LEN')}`;
                directActionView = 'dashboard';
                directAnchorId = 'ceo-executive-tray';
                directActionLabel = '⚡ Subsanar Ahora ➔';
                const retDept = firstRet ? (firstRet.role || '').replace('_', ' ') : (firstPrMeta ? firstPrMeta.role : 'MARKETING');
                tip = `El profesorado pidió correcciones${subDlTxt ? ` (límite: ${subDlTxt})` : ''}. Revisa el enlace o avisa a ${retDept || 'tu equipo'} antes de reenviar.`;
            } else if (imminentSubmittedCeoDef) {
                const urgDl = getDlDateFor(imminentSubmittedCeoDef);
                dlBadge = urgDl ? this.getDeadlineStatus(urgDl) : null;
                missionLabel = 'Visado urgente (< 3 días)';
                missionValue = `⏰ Visar: ${this.escapeHTML(imminentSubmittedCeoDef.shortName || imminentSubmittedCeoDef.name)}`;
                directActionView = 'dashboard';
                directAnchorId = 'ceo-executive-tray';
                directActionLabel = '⚡ Visar Ahora ➔';
                tip = 'Tu equipo ya subió el Drive. Revísalo y pulsa Visar; si faltan < 24 h se elevará solo tras 3 h de margen (o al cierre).';
            } else if (prevOwnCeoDef) {
                const prevPh = getPhaseFor(prevOwnCeoDef);
                applyDeliverableTask(
                    prevOwnCeoDef,
                    `Entrega atrasada (Fase ${prevPh})`,
                    `🚨 Completar entrega atrasada: ${this.escapeHTML(prevOwnCeoDef.shortName || prevOwnCeoDef.name)}`,
                    '⚡ Completar ahora ➔',
                    'Este documento pertenece a una fase anterior y sigue sin entregarse. Súbelo cuanto antes.'
                );
            } else if (ownImminentCeoDef) {
                applyDeliverableTask(
                    ownImminentCeoDef,
                    'Entregable propio urgente (< 3 días)',
                    `⏰ Entregar: ${this.escapeHTML(ownImminentCeoDef.shortName || ownImminentCeoDef.name)}`,
                    '⚡ Entregar ➔',
                    'Comprueba que el Google Doc tenga permiso «Fomento centros de enseñanza (Lector)».'
                );
            } else if (contestInsuranceTask && contestInsuranceTask.isImminent) {
                applyInsuranceTask();
            } else if (sum.totalVisados > 0) {
                const firstLabel = sum.submittedCeoDefs[0] ? (sum.submittedCeoDefs[0].shortName || sum.submittedCeoDefs[0].name) : (sum.pendingSlogan ? 'Eslogan y Logo' : (sum.pendingMktActions.length ? 'Creatividad de Marketing' : 'Material Especial I+D'));
                dlBadge = null;
                missionLabel = `Visado CEO pendiente (${sum.totalVisados})`;
                missionValue = `✍️ Visar: ${this.escapeHTML(firstLabel)}`;
                directActionView = 'dashboard';
                directAnchorId = 'ceo-executive-tray';
                directActionLabel = `⚡ Visar (${sum.totalVisados}) ➔`;
                tip = 'Tienes envíos del equipo esperando tu visto bueno en la Bandeja Ejecutiva.';
            } else if (sum.aesaUnlockedPending) {
                dlBadge = null;
                missionLabel = 'Permiso de Vuelo (AESA) desbloqueado';
                missionValue = '🚀 Solicita el Permiso de Vuelo (AESA)';
                directActionView = 'resolutions';
                directSubTab = 'gestiones';
                directAnchorId = 'aesa-license-tramite-panel';
                directActionLabel = '⚡ Tramitar AESA ➔';
                tip = 'Asegura con Finanzas que tenéis > 50 €v de saldo libre antes de tramitar la tasa.';
            } else if (nextCtrPh) {
                dlBadge = null;
                missionLabel = `Contrato Fase ${nextCtrPh}`;
                missionValue = `✍️ Ventana abierta: firma el Contrato Comercial de Fase ${nextCtrPh}`;
                directActionView = 'contracts';
                directSubTab = 'contracts';
                directActionLabel = '⚡ Elegir Contrato ➔';
                tip = 'Consensúa con Finanzas y Técnico qué objetivo podéis cumplir antes del cierre.';
            } else if (contestInsuranceTask) {
                applyInsuranceTask();
            } else if (hasPendingPeerEval) {
                applyPeerEvalTask();
            } else if (openOwnMotions.length > 0) {
                applyMotionVoteTask();
            } else if (ownSoonCeoDef) {
                applyDeliverableTask(
                    ownSoonCeoDef,
                    'Entregable propio próximo (3–7 días)',
                    `📅 Entregar: ${this.escapeHTML(ownSoonCeoDef.shortName || ownSoonCeoDef.name)}`,
                    '⚡ Entregar ➔',
                    'Comprueba que el Google Doc tenga permiso «Fomento centros de enseñanza (Lector)».'
                );
            } else if (ownNormalCeoDef) {
                applyDeliverableTask(
                    ownNormalCeoDef,
                    'Entregable propio (CEO)',
                    this.escapeHTML(ownNormalCeoDef.shortName || ownNormalCeoDef.name),
                    '⚡ Entregar ➔'
                );
            } else if (prevTeamDef) {
                const prevPh = getPhaseFor(prevTeamDef);
                const prevDl = getDlDateFor(prevTeamDef);
                const roleTxt = (prevTeamDef.role || '').replace('_', ' ');
                dlBadge = prevDl ? this.getDeadlineStatus(prevDl) : null;
                missionLabel = `Entrega atrasada · Fase ${prevPh}`;
                missionValue = `🚨 Falta ${this.escapeHTML(roleTxt)}: ${this.escapeHTML(prevTeamDef.shortName || prevTeamDef.name)}`;
                directActionView = 'role_deliverables';
                directScope = 'ALL';
                directPhase = prevPh;
                directActionLabel = '⚡ Ver Entregas Atrasadas ➔';
                tip = `Queda pendiente un documento de una fase anterior. Avisa a ${roleTxt} para que suba el enlace Drive cuanto antes.`;
            } else if (activeDuelChallengeTask) {
                applyDuelTask();
            } else {
                isWaitingTurn = true;
                missionLabel = `Estado del equipo (Fase ${curPhaseKey})`;
                missionValue = nextPending
                    ? `Esperando a ${(nextPending.role || '').replace('_', ' ')}: ${this.escapeHTML(nextPending.shortName || nextPending.name)}`
                    : '✓ Sin trámites pendientes para ti ahora (esperando a tu equipo)';
                directActionView = 'dashboard';
                directActionLabel = 'Ver Sala de Mando ➔';
                if (nextPending) {
                    const roleTxt = (nextPending.role || '').replace('_', ' ');
                    tip = `Falta que ${roleTxt} suba «${nextPending.shortName || nextPending.name}». Recuérdale enviar el enlace Drive.`;
                }
            }
        } else if (isUnassignedAux) {
            const req = co?.auxRoleRequest;
            if (hasPendingPeerEval) {
                applyPeerEvalTask();
            } else if (openOwnMotions.length > 0) {
                applyMotionVoteTask();
            } else {
                dlBadge = null;
                missionLabel = 'Socio Auxiliar (Apoyo General)';
                if (req && req.status === 'PENDIENTE') {
                    missionValue = `⏳ Vinculación a ${this.escapeHTML(req.dept)} solicitada (pendiente docente).`;
                    tip = 'Avisa al profe en clase para que valide tu vinculación mientras apoyas al departamento.';
                } else {
                    missionValue = 'Audita enlaces Drive del equipo, vota en Trámites o registra IA.';
                    tip = 'Pide al CEO que solicite tu vinculación desde su Sala de Mando o en Trámites (botón «Gestionar Auxiliar»).';
                }
                directActionView = 'role_deliverables';
                directScope = 'ALL';
                directActionLabel = '⚡ Auditar Entregables ➔';
            }
        } else if (effectiveRole === 'TECNICO') {
            const ownTeacherRetTech = roleDefs.find(d => {
                const doc = co?.deliverables?.[d.key];
                return doc && typeof doc === 'object' && (doc.returnByTeacher || doc.wasTeacherReturned) && (doc.status === 'CEO_REVISION' || doc.status === 'RETURNED_BY_TEACHER' || doc.status === 'DEVUELTO_A_TECNICO');
            });
            const hoja = co?.deliverables?.hoja_taller_fyq;
            const returnedHoja = hoja && (hoja.status === 'DEVUELTO_A_TECNICO' || hoja.status === 'CEO_REVISION' || hoja.status === 'RETURNED_BY_TEACHER');
            const returnedSpecial = (co?.specialItemRequests || []).some(r => r && r.status === 'DEVUELTO_CEO');
            const cartCount = (co?.cart || []).length;
            const hasOrders = (co?.orders || []).length > 0;
            const hasAesaApproved = Boolean(co?.launchLicense?.status === 'APROBADA' || co?.deliverables?.aesa_license?.status === 'APROBADO');
            const currentBomCost = (typeof state !== 'undefined' && typeof state.calculateBomCost === 'function') ? state.calculateBomCost(co) : 0;
            const hasFlightInCurPhase = Array.isArray(co?.flightTests) && co.flightTests.some(ft => ft && String(ft.phase || '').toUpperCase() === curPhaseKey);
            const needsFlightTestTech = Boolean(['II', 'III', 'IV'].includes(curPhaseKey) && hasAesaApproved && currentBomCost > 0 && !hasFlightInCurPhase);

            if (ownTeacherRetTech) {
                const retDoc = co?.deliverables?.[ownTeacherRetTech.key];
                const subDl = retDoc?.subsanacionDeadline || getDlDateFor(ownTeacherRetTech);
                dlBadge = subDl ? this.getDeadlineStatus(subDl) : null;
                const subDlTxt = (subDl && typeof state.formatSubsanacionDeadlineLabel === 'function') ? state.formatSubsanacionDeadlineLabel(subDl) : '';
                missionLabel = 'Subsanación docente';
                missionValue = `↩️ Subsanar: ${this.escapeHTML(ownTeacherRetTech.shortName || ownTeacherRetTech.name)}`;
                if (ownTeacherRetTech.key === 'hoja_taller_fyq') {
                    directActionView = 'tech_workshop';
                    directWorkshopTab = 'hoja';
                    directAnchorId = 'tech-hoja-taller-panel';
                } else {
                    directActionView = 'role_deliverables';
                    directPhase = getPhaseFor(ownTeacherRetTech);
                }
                directActionLabel = '⚡ Ir a subsanar ➔';
                tip = `El profesorado devolvió este entregable${subDlTxt ? ` (límite: ${subDlTxt})` : ''}. Corrígelo y reenvíalo.`;
            } else if (isImminentDeliverable && !(nextPending.key === 'hoja_taller_fyq' && returnedHoja)) {
                applyDeliverableTask(
                    nextPending,
                    isNextPendingPrevPhase ? `Entrega atrasada (Fase ${nextPendingPhase})` : 'Entregable prioritario (< 3 días)',
                    `⏰ Entregar: ${this.escapeHTML(nextPending.shortName || nextPending.name)}`,
                    '⚡ Ir a entregar ➔',
                    'Al enviarlo pasará al CEO para visado; si faltan < 24 h del cierre, se elevará automático tras 3 h de margen (o al cierre).'
                );
            } else if (returnedHoja) {
                if (!isImminentDeliverable) dlBadge = null;
                missionLabel = 'Hoja de Taller devuelta';
                missionValue = '🔧 Corrige la Hoja de Taller en Taller';
                directActionView = 'tech_workshop';
                directWorkshopTab = 'hoja';
                directAnchorId = 'tech-hoja-taller-panel';
                directActionLabel = '⚡ Ir a Taller ➔';
                tip = 'Revisa el motivo de devolución, actualiza el montaje y reenvíala a Operaciones.';
            } else if (returnedSpecial) {
                dlBadge = null;
                missionLabel = 'Solicitud I+D devuelta';
                missionValue = '🧪 Revisa la solicitud especial I+D devuelta por CEO';
                directActionView = 'market';
                directActionLabel = '⚡ Ver Solicitudes ➔';
                directMarketTab = 'SPECIAL';
                directAnchorId = 'tech-special-items-panel';
                tip = 'Ajusta la solicitud especial en SUPER-MARSKET y vuelve a enviarla al CEO.';
            } else if (cartCount > 0) {
                dlBadge = null;
                missionLabel = `Carrito sin enviar (${cartCount})`;
                missionValue = `🛒 Envía tus ${cartCount} partida(s) del carrito a Finanzas`;
                directActionView = 'market';
                directActionLabel = '⚡ Ir al Carrito ➔';
                tip = 'El carrito es solo borrador: pulsa enviar para que Finanzas pueda autorizar el gasto.';
            } else if (hasPendingPeerEval) {
                applyPeerEvalTask();
            } else if (openOwnMotions.length > 0) {
                applyMotionVoteTask();
            } else if (isSoonDeliverable) {
                applyDeliverableTask(
                    nextPending,
                    'Entregable próximo (3–7 días)',
                    `📅 Entregar: ${this.escapeHTML(nextPending.shortName || nextPending.name)}`,
                    '⚡ Ir a entregar ➔',
                    'Al enviarlo pasará al CEO para visado antes del cierre.'
                );
            } else if (needsFlightTestTech) {
                dlBadge = null;
                missionLabel = `Banco de Vuelos (Fase ${curPhaseKey})`;
                missionValue = '🚀 Registra tu primer ensayo de vuelo en el Banco I+D';
                directActionView = 'tech';
                directActionLabel = '⚡ Ir al Banco de Vuelos ➔';
                tip = 'Ya tenéis AESA aprobada y piezas en Taller. Registra la prueba para medir vuestra eficiencia.';
            } else if (nextPending) {
                applyDeliverableTask(
                    nextPending,
                    `Entregable I+D (${nextPending.subject || 'FYQ'})`,
                    this.escapeHTML(nextPending.shortName || nextPending.name),
                    '⚡ Ir a entregar ➔'
                );
            } else if (!hasOrders) {
                dlBadge = null;
                missionLabel = 'Primer paso I+D';
                missionValue = '🛒 Elige los materiales de tu cohete en SUPER-MARSKET';
                directActionView = 'market';
                directActionLabel = '⚡ Ir a SUPER-MARSKET ➔';
            } else if (activeDuelChallengeTask) {
                applyDuelTask();
            } else {
                const waitingFinOrders = (co?.orders || []).some(o => o && o.type !== 'MARKETING' && o.status === 'PENDIENTE_FINANZAS');
                const waitingOpsOrders = (co?.orders || []).some(o => o && o.type !== 'MARKETING' && (o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE'));
                const waitingOpsHoja = hoja && hoja.status === 'EN_TALLER_OPERARIO';
                const waitingCeoTech = roleDefs.some(d => co?.deliverables?.[d.key]?.status === 'SUBMITTED_TO_CEO');
                if (waitingFinOrders || waitingOpsOrders || waitingOpsHoja || waitingCeoTech) {
                    dlBadge = null;
                    isWaitingTurn = true;
                    missionLabel = 'Esperando validación';
                    missionValue = waitingFinOrders
                        ? '⏳ Turno de Finanzas en tu orden · Prepara pruebas en Banco I+D'
                        : (waitingOpsOrders || waitingOpsHoja
                            ? '⏳ Turno de Operaciones en Taller · Revisa piezas o Banco de Vuelos'
                            : '⏳ Turno del CEO en entregable I+D · Adelanta pruebas');
                    directActionView = (waitingFinOrders || waitingOpsOrders) ? 'orders' : 'tech_workshop';
                    if (!waitingFinOrders && !waitingOpsOrders && waitingOpsHoja) {
                        directWorkshopTab = 'hoja';
                        directAnchorId = 'tech-hoja-taller-panel';
                    }
                    directActionLabel = 'Ver Estado ➔';
                    tip = waitingFinOrders
                        ? 'Avisa a Finanzas para que apruebe tu pedido pendiente.'
                        : (waitingOpsOrders || waitingOpsHoja
                            ? 'Avisa a Operaciones e IA para que recepcione el pedido o revise la Hoja de Taller.'
                            : 'Avisa al CEO para que vise tu entregable (se auto-eleva si faltan < 24 h tras 3 h de margen).');
                }
            }
        } else if (effectiveRole === 'OPERACIONES_IA') {
            const ownTeacherRetOps = roleDefs.find(d => {
                const doc = co?.deliverables?.[d.key];
                return doc && typeof doc === 'object' && (doc.returnByTeacher || doc.wasTeacherReturned) && (doc.status === 'CEO_REVISION' || doc.status === 'RETURNED_BY_TEACHER' || doc.status === 'DEVUELTO_A_TECNICO');
            });
            const hoja = co?.deliverables?.hoja_taller_fyq;
            const hojaPending = hoja && (hoja.status === 'EN_TALLER_OPERARIO' || hoja.status === 'CEO_REVISION');
            const approvedOrders = (co?.orders || []).filter(o => (o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE') && o.type !== 'MARKETING').length;
            const pendingAi = (co?.aiPrompts || []).filter(p => p && p.status === 'PENDIENTE_VALIDACION').length;
            const canDeliverNextOps = Boolean(nextPending && !(nextPending.key === 'hoja_taller_fyq' && (!hoja || hoja.status === 'DRAFT_TECNICO' || hoja.status === 'DEVUELTO_A_TECNICO')));
            const opsDeliverableList = pendingDocs.filter(d => !(d.key === 'hoja_taller_fyq' && (!hoja || hoja.status === 'DRAFT_TECNICO' || hoja.status === 'DEVUELTO_A_TECNICO')));
            const nextOpsDeliverable = opsDeliverableList[0] || null;
            const opsDocForPriority = canDeliverNextOps ? nextPending : nextOpsDeliverable;
            const opsDocPhase = opsDocForPriority ? getPhaseFor(opsDocForPriority) : curPhaseKey;
            const opsDocIsPrevPhase = Boolean(opsDocForPriority && (phaseOrdMap[opsDocPhase] || 9) < curPhaseOrd);
            const opsDocDlDate = opsDocForPriority ? getDlDateFor(opsDocForPriority) : null;
            const opsDocDlTs = opsDocForPriority ? getDlTs(opsDocForPriority) : Number.MAX_SAFE_INTEGER;
            const opsDocDaysLeft = opsDocForPriority ? ((opsDocDlTs - Date.now()) / 86400000) : Infinity;
            const opsDocIsImminent = Boolean(opsDocForPriority && (opsDocIsPrevPhase || (Number.isFinite(opsDocDaysLeft) && opsDocDaysLeft < 3)));
            const opsDocIsSoon = Boolean(opsDocForPriority && !opsDocIsImminent && Number.isFinite(opsDocDaysLeft) && opsDocDaysLeft < 7);

            if (ownTeacherRetOps) {
                const retDoc = co?.deliverables?.[ownTeacherRetOps.key];
                const subDl = retDoc?.subsanacionDeadline || getDlDateFor(ownTeacherRetOps);
                dlBadge = subDl ? this.getDeadlineStatus(subDl) : null;
                const subDlTxt = (subDl && typeof state.formatSubsanacionDeadlineLabel === 'function') ? state.formatSubsanacionDeadlineLabel(subDl) : '';
                missionLabel = 'Subsanación docente';
                missionValue = `↩️ Subsanar: ${this.escapeHTML(ownTeacherRetOps.shortName || ownTeacherRetOps.name)}`;
                if (ownTeacherRetOps.key === 'hoja_taller_fyq') {
                    directActionView = 'cart';
                    directAnchorId = 'ops-hoja-taller-panel';
                } else {
                    directActionView = 'role_deliverables';
                    directPhase = getPhaseFor(ownTeacherRetOps);
                }
                directActionLabel = '⚡ Ir a subsanar ➔';
                tip = `El profesorado devolvió este entregable${subDlTxt ? ` (límite: ${subDlTxt})` : ''}. Corrígelo y reenvíalo.`;
            } else if (opsDocIsImminent && opsDocForPriority) {
                dlBadge = opsDocDlDate ? this.getDeadlineStatus(opsDocDlDate) : null;
                if (opsDocForPriority.key === 'hoja_taller_fyq' && hojaPending) {
                    missionLabel = 'Hoja de Taller prioritaria (< 3 días)';
                    missionValue = '⏰ Verifica el montaje en Taller';
                    directActionView = 'cart';
                    directAnchorId = 'ops-hoja-taller-panel';
                    directActionLabel = '⚡ Revisar Hoja ➔';
                } else {
                    missionLabel = opsDocIsPrevPhase ? `Entrega atrasada (Fase ${opsDocPhase})` : 'Entregable prioritario (< 3 días)';
                    missionValue = `⏰ Entregar: ${this.escapeHTML(opsDocForPriority.shortName || opsDocForPriority.name)}`;
                    directActionView = 'role_deliverables';
                    directPhase = opsDocPhase;
                    directActionLabel = '⚡ Ir a entregar ➔';
                    tip = 'Comprueba que el Google Doc esté compartido como «Fomento centros de enseñanza (Lector)».';
                }
            } else if (hojaPending) {
                dlBadge = null;
                missionLabel = 'Hoja de Taller en tu turno';
                missionValue = '🔧 Verifica el montaje en Taller';
                directActionView = 'cart';
                directAnchorId = 'ops-hoja-taller-panel';
                directActionLabel = '⚡ Revisar Hoja ➔';
                tip = 'Confirma el montaje si todo encaja o devuélvela a Técnico con el motivo concreto.';
            } else if (approvedOrders > 0) {
                dlBadge = null;
                missionLabel = `Pedidos aprobados (${approvedOrders})`;
                missionValue = `📦 Recepciona ${approvedOrders} pedido(s) en Taller`;
                directActionView = 'cart';
                directAnchorId = 'ops-orders-tracking-panel';
                directActionLabel = `⚡ Recepcionar (${approvedOrders}) ➔`;
                tip = 'Introduce el coste estimado en tienda (> 0,00 €, aunque el material sea casero o reciclado) al recepcionar.';
            } else if (pendingAi > 0) {
                dlBadge = null;
                missionLabel = `Prompts IA por auditar (${pendingAi})`;
                missionValue = `🤖 Audita ${pendingAi} ficha(s) de uso de IA`;
                directActionView = 'ailog';
                directAnchorId = 'ailog-section';
                directActionLabel = `⚡ Auditar IA (${pendingAi}) ➔`;
                tip = 'Revisa que la bitácora Drive del compañero tenga acceso de lectura antes de validarla.';
            } else if (hasPendingPeerEval) {
                applyPeerEvalTask();
            } else if (openOwnMotions.length > 0) {
                applyMotionVoteTask();
            } else if (opsDocIsSoon && nextOpsDeliverable) {
                applyDeliverableTask(
                    nextOpsDeliverable,
                    'Entregable próximo (3–7 días)',
                    `📅 Entregar: ${this.escapeHTML(nextOpsDeliverable.shortName || nextOpsDeliverable.name)}`,
                    '⚡ Ir a entregar ➔',
                    'Comprueba que el Google Doc esté compartido como «Fomento centros de enseñanza (Lector)».'
                );
            } else if (nextOpsDeliverable) {
                applyDeliverableTask(
                    nextOpsDeliverable,
                    `Entregable (${nextOpsDeliverable.subject || 'MAT'})`,
                    this.escapeHTML(nextOpsDeliverable.shortName || nextOpsDeliverable.name),
                    '⚡ Ir a entregar ➔'
                );
            } else if (activeDuelChallengeTask) {
                applyDuelTask();
            } else {
                const waitingCeoDoc = roleDefs.find(d => co?.deliverables?.[d.key]?.status === 'SUBMITTED_TO_CEO');
                const waitingOrders = (co?.orders || []).some(o => o && o.type !== 'MARKETING' && (o.status === 'PENDIENTE_FINANZAS' || o.status === 'PENDIENTE_DOCENTE'));
                const waitingTechHoja = nextPending && nextPending.key === 'hoja_taller_fyq' && (!hoja || hoja.status === 'DRAFT_TECNICO' || hoja.status === 'DEVUELTO_A_TECNICO');
                if (waitingCeoDoc) {
                    dlBadge = null;
                    isWaitingTurn = true;
                    missionLabel = 'Esperando visado';
                    missionValue = `⏳ Turno del CEO: ${this.escapeHTML(waitingCeoDoc.shortName || waitingCeoDoc.name)}`;
                    directActionView = 'ailog';
                    directAnchorId = 'ailog-section';
                    directActionLabel = 'Adelantar IA ➔';
                    tip = 'Avisa al CEO para que revise tu entregable (se auto-eleva si faltan < 24 h tras 3 h de margen).';
                } else if (waitingOrders || waitingTechHoja) {
                    dlBadge = null;
                    isWaitingTurn = true;
                    missionLabel = 'Esperando al equipo';
                    missionValue = '⏳ Turno de Técnico/Finanzas · Puedes adelantar auditoría IA o Matemáticas';
                    directActionView = 'ailog';
                    directAnchorId = 'ailog-section';
                    directActionLabel = 'Ir a Bitácora IA ➔';
                    tip = 'Avisa a Finanzas (si hay orden pendiente) o a Técnico (si está preparando la Hoja de Taller).';
                }
            }
        } else if (effectiveRole === 'FINANZAS') {
            const ownTeacherRetFin = roleDefs.find(d => {
                const doc = co?.deliverables?.[d.key];
                return doc && typeof doc === 'object' && (doc.returnByTeacher || doc.wasTeacherReturned) && (doc.status === 'CEO_REVISION' || doc.status === 'RETURNED_BY_TEACHER');
            });
            const pendingOrders = (co?.orders || []).filter(o => o.status === 'PENDIENTE_FINANZAS').length;
            const pendingB2BSales = (state.data.b2bMarket || []).filter(o => o && o.sellerCoId === state.user?.coId && o.status === 'PENDIENTE_FINANZAS').length;
            const pendingMktPacks = (co?.marketingCampaigns || []).filter(c => c.status === 'PENDIENTE_FINANZAS').length;
            const totalFin = pendingOrders + pendingB2BSales + pendingMktPacks;
            if (ownTeacherRetFin) {
                const retDoc = co?.deliverables?.[ownTeacherRetFin.key];
                const subDl = retDoc?.subsanacionDeadline || getDlDateFor(ownTeacherRetFin);
                dlBadge = subDl ? this.getDeadlineStatus(subDl) : null;
                const subDlTxt = (subDl && typeof state.formatSubsanacionDeadlineLabel === 'function') ? state.formatSubsanacionDeadlineLabel(subDl) : '';
                missionLabel = 'Subsanación docente';
                missionValue = `↩️ Subsanar: ${this.escapeHTML(ownTeacherRetFin.shortName || ownTeacherRetFin.name)}`;
                directActionView = 'role_deliverables';
                directPhase = getPhaseFor(ownTeacherRetFin);
                directActionLabel = '⚡ Ir a subsanar ➔';
                tip = `El profesorado devolvió este entregable${subDlTxt ? ` (límite: ${subDlTxt})` : ''}. Corrígelo y reenvíalo.`;
            } else if (isImminentDeliverable) {
                applyDeliverableTask(
                    nextPending,
                    isNextPendingPrevPhase ? `Entrega atrasada (Fase ${nextPendingPhase})` : 'Entregable prioritario (< 3 días)',
                    `⏰ Entregar: ${this.escapeHTML(nextPending.shortName || nextPending.name)}`,
                    '⚡ Ir a entregar ➔',
                    'Asegúrate de exportar/enlazar el cálculo sin fórmulas erróneas y enviarlo al CEO.'
                );
            } else if (contestInsuranceTask && contestInsuranceTask.isImminent) {
                applyInsuranceTask();
            } else if (typeof state !== 'undefined' && typeof state.isCompanyBankrupt === 'function' && state.isCompanyBankrupt(co)) {
                dlBadge = null;
                if (pendingB2BSales > 0) {
                    missionLabel = 'Números Rojos · Recuperar caja';
                    missionValue = `💰 Aprueba la venta de 2.ª mano (B2B) pendiente para recuperar liquidez`;
                    directActionView = 'finance';
                    directSubTab = 'approve';
                    directAnchorId = 'finance-pending-inbox';
                    directActionLabel = '⚡ Ver Finanzas ➔';
                } else {
                    missionLabel = 'Números Rojos (≤ 0 €v)';
                    missionValue = '🚨 Saldo en ≤ 0 €v: recupera liquidez antes de autorizar gastos';
                    directActionView = 'contracts';
                    directSubTab = 'contracts';
                    directActionLabel = '🤝 Contratos y Patrocinios ➔';
                }
            } else if (totalFin > 0) {
                dlBadge = null;
                missionLabel = `Autorizaciones pendientes (${totalFin})`;
                missionValue = `💰 ${totalFin} solicitud(es) esperando tu visto bueno financiero`;
                directActionView = 'finance';
                directSubTab = 'approve';
                directAnchorId = 'finance-pending-inbox';
                directActionLabel = `⚡ Autorizar en Finanzas (${totalFin}) ➔`;
                tip = 'Fíjate en la previsualización del saldo libre para no dejar la empresa en ≤ 0 €v.';
            } else if (contestInsuranceTask) {
                applyInsuranceTask();
            } else if (hasPendingPeerEval) {
                applyPeerEvalTask();
            } else if (openOwnMotions.length > 0) {
                applyMotionVoteTask();
            } else if (isSoonDeliverable) {
                applyDeliverableTask(
                    nextPending,
                    'Entregable próximo (3–7 días)',
                    `📅 Entregar: ${this.escapeHTML(nextPending.shortName || nextPending.name)}`,
                    '⚡ Ir a entregar ➔',
                    'Asegúrate de exportar/enlazar el cálculo sin fórmulas erróneas y enviarlo al CEO.'
                );
            } else if (nextPending) {
                applyDeliverableTask(
                    nextPending,
                    `Entregable (${nextPending.subject || 'ECO'})`,
                    this.escapeHTML(nextPending.shortName || nextPending.name),
                    '⚡ Ir a entregar ➔'
                );
            } else if (activeDuelChallengeTask) {
                applyDuelTask();
            } else {
                const waitingCeoEco = roleDefs.find(d => co?.deliverables?.[d.key]?.status === 'SUBMITTED_TO_CEO');
                if (waitingCeoEco) {
                    dlBadge = null;
                    isWaitingTurn = true;
                    missionLabel = 'Esperando visado CEO';
                    missionValue = `⏳ Turno del CEO: ${this.escapeHTML(waitingCeoEco.shortName || waitingCeoEco.name)}`;
                    directActionView = 'finance';
                    directActionLabel = 'Ver Finanzas ➔';
                    tip = 'Avisa al CEO para que vise tu entregable de Economía antes del cierre.';
                }
            }
        } else if (effectiveRole === 'MARKETING') {
            const ownTeacherRetMkt = roleDefs.find(d => {
                const doc = co?.deliverables?.[d.key];
                return doc && typeof doc === 'object' && (doc.returnByTeacher || doc.wasTeacherReturned) && (doc.status === 'CEO_REVISION' || doc.status === 'RETURNED_BY_TEACHER');
            });
            const brandSt = co?.brandApproval?.status;
            const hasAnyBrandSubmission = Boolean(co?.slogan || co?.logo || co?.pendingSlogan || co?.brandApproval?.driveUrl || co?.brandApproval?.expId);
            const isMissingBrand = (!brandSt || brandSt === 'SIN_PROPUESTA' || (brandSt === 'APROBADO' && !hasAnyBrandSubmission));
            const returnedBrand = (brandSt === 'DEVUELTO_CEO' || brandSt === 'RECHAZADO');
            const mktCamps = Array.isArray(co?.marketingCampaigns) ? co.marketingCampaigns : [];
            const rejectedAction = mktCamps.some(c => (c.executedActions || []).some(a => a.status === 'RECHAZADO_CEO'));
            const deniedCamps = mktCamps.filter(c => c && c.status === 'DENEGADO');
            const latestDeniedTs = deniedCamps.reduce((mx, c) => Math.max(mx, Number(c.timestamp || c.updatedAt || 0)), 0);
            const hasNewerMktAttempt = mktCamps.some(c => c && c.status !== 'DENEGADO' && Number(c.timestamp || c.updatedAt || 0) >= latestDeniedTs);
            const rejectedPack = deniedCamps.length > 0 && !hasNewerMktAttempt;
            const activeIncomplete = mktCamps.find(c => c && c.status === 'ACTIVO' && (c.executedActions || []).length < (Number(c.totalActions) || 0));
            const waitingCeoActions = mktCamps.some(c => c && c.status === 'ACTIVO' && (c.executedActions || []).some(a => a && a.status === 'PENDIENTE_CEO'));
            const waitingCoordActions = mktCamps.some(c => c && c.status === 'ACTIVO' && (c.executedActions || []).some(a => a && a.status === 'VALIDADO_CEO'));
            if (ownTeacherRetMkt || returnedPressForMkt) {
                if (ownTeacherRetMkt) {
                    const retDoc = co?.deliverables?.[ownTeacherRetMkt.key];
                    const subDl = retDoc?.subsanacionDeadline || getDlDateFor(ownTeacherRetMkt);
                    dlBadge = subDl ? this.getDeadlineStatus(subDl) : null;
                    const subDlTxt = (subDl && typeof state.formatSubsanacionDeadlineLabel === 'function') ? state.formatSubsanacionDeadlineLabel(subDl) : '';
                    missionLabel = 'Subsanación docente';
                    missionValue = `↩️ Subsanar: ${this.escapeHTML(ownTeacherRetMkt.shortName || ownTeacherRetMkt.name)}`;
                    directActionView = 'role_deliverables';
                    directPhase = getPhaseFor(ownTeacherRetMkt);
                    directActionLabel = '⚡ Ir a subsanar ➔';
                    tip = `El profesorado devolvió este entregable${subDlTxt ? ` (límite: ${subDlTxt})` : ''}. Corrígelo y reenvíalo.`;
                } else {
                    const mktPrMeta = this.getLenPublicationMeta(returnedPressForMkt.ph);
                    const subDl = returnedPressForMkt.p?.subsanacionDeadline || getDlDateFor(returnedPressForMkt.def);
                    dlBadge = subDl ? this.getDeadlineStatus(subDl) : null;
                    const subDlTxt = (subDl && typeof state.formatSubsanacionDeadlineLabel === 'function') ? state.formatSubsanacionDeadlineLabel(subDl) : '';
                    missionLabel = 'Subsanación docente';
                    missionValue = `↩️ Subsanar: ${this.escapeHTML(mktPrMeta.shortName)} (Fase ${this.escapeHTML(returnedPressForMkt.ph)})`;
                    directActionView = 'role_deliverables';
                    directPhase = returnedPressForMkt.def ? getPhaseFor(returnedPressForMkt.def) : returnedPressForMkt.ph;
                    directActionLabel = '⚡ Ir a subsanar ➔';
                    tip = `El profesorado devolvió ${mktPrMeta.definite}${subDlTxt ? ` (límite: ${subDlTxt})` : ''}. Corrígelo y reenvíalo.`;
                }
            } else if (isImminentDeliverable) {
                applyDeliverableTask(
                    nextPending,
                    isNextPendingPrevPhase ? `Entrega atrasada (Fase ${nextPendingPhase})` : 'Entregable prioritario (< 3 días)',
                    `⏰ Entregar: ${this.escapeHTML(nextPending.shortName || nextPending.name)}`,
                    '⚡ Ir a entregar ➔',
                    'Sube tu enlace Drive y avisa al CEO para que lo vise a tiempo.'
                );
            } else if (returnedBrand) {
                dlBadge = null;
                missionLabel = brandSt === 'RECHAZADO' ? 'Marca rechazada' : (co?.brandApproval?.withdrawnByMkt ? 'Marca en edición' : 'Eslogan y Logo devueltos');
                missionValue = 'Corrige el Eslogan o Logo y vuelve a enviarlo.';
                directActionView = 'brand';
                directAnchorId = 'brand-slogan-section';
                directActionLabel = '⚡ Subsanar Marca ➔';
                tip = 'Revisa el motivo de devolución en Marca y vuelve a enviarlo al CEO.';
            } else if (rejectedAction || rejectedPack) {
                dlBadge = null;
                missionLabel = 'Campaña por subsanar';
                missionValue = rejectedAction ? 'El CEO ha devuelto una creatividad de Marketing.' : 'Finanzas ha denegado un paquete de campaña.';
                directActionView = 'campaigns';
                directAnchorId = 'mkt-campaigns-section';
                directActionLabel = '⚡ Revisar Campañas ➔';
                tip = rejectedAction ? 'Corrige la creatividad y reenvíala al CEO.' : 'Habla con Finanzas para ajustar el presupuesto del pack.';
            } else if (hasPendingPeerEval) {
                applyPeerEvalTask();
            } else if (openOwnMotions.length > 0) {
                applyMotionVoteTask();
            } else if (isSoonDeliverable) {
                applyDeliverableTask(
                    nextPending,
                    'Entregable próximo (3–7 días)',
                    `📅 Entregar: ${this.escapeHTML(nextPending.shortName || nextPending.name)}`,
                    '⚡ Ir a entregar ➔',
                    'Sube tu enlace Drive y avisa al CEO para que lo vise a tiempo.'
                );
            } else if (activeIncomplete) {
                dlBadge = null;
                const nextIdx = (activeIncomplete.executedActions || []).length + 1;
                missionLabel = 'Pack activo con acciones';
                missionValue = `📢 Publica la acción #${nextIdx}/${activeIncomplete.totalActions} de tu campaña`;
                directActionView = 'campaigns';
                directAnchorId = 'mkt-campaigns-section';
                directActionLabel = '⚡ Publicar Acción ➔';
            } else if (isMissingBrand) {
                dlBadge = null;
                missionLabel = 'Identidad de Marca';
                missionValue = '🎨 Envía el Eslogan y Logo al CEO';
                directActionView = 'brand';
                directAnchorId = 'brand-slogan-section';
                directActionLabel = '⚡ Ir a Marketing ➔';
                tip = 'Tener el Logo y Eslogan aprobados activa vuestra identidad oficial en la Carta y en «Órbita.».';
            } else if (nextPending) {
                applyDeliverableTask(
                    nextPending,
                    `Entregable Marketing (${nextPending.subject || 'LYE'})`,
                    this.escapeHTML(nextPending.shortName || nextPending.name),
                    '⚡ Ir a entregar ➔'
                );
            } else if (activeDuelChallengeTask) {
                applyDuelTask();
            } else {
                const waitingPack = mktCamps.some(c => c && c.status === 'PENDIENTE_FINANZAS');
                const waitingCoordBrand = (brandSt === 'PENDIENTE');
                const waitingCeoMkt = roleDefs.some(d => co?.deliverables?.[d.key]?.status === 'SUBMITTED_TO_CEO') || brandSt === 'PENDIENTE_CEO';
                if (waitingPack || waitingCeoActions || waitingCoordActions || waitingCoordBrand || waitingCeoMkt) {
                    dlBadge = null;
                    isWaitingTurn = true;
                    missionLabel = 'Esperando validación';
                    missionValue = waitingPack
                        ? '⏳ Turno de Finanzas en Pack Marketing · Adelanta creatividades'
                        : (waitingCeoActions
                            ? '⏳ Turno del CEO en tu acción publicitaria · Prepara tu próxima creatividad'
                            : (waitingCoordActions
                                ? '⏳ Turno del Profesorado en tu acción publicitaria · Revisa tus campañas'
                                : (waitingCoordBrand
                                    ? '⏳ Turno de Coordinación Docente en Eslogan y Logo · Prepara tu próxima campaña'
                                    : '⏳ Turno del CEO en Marca/Entregable · Prepara tu próxima campaña')));
                    directActionView = 'campaigns';
                    directAnchorId = 'mkt-campaigns-section';
                    directActionLabel = 'Ver Campañas ➔';
                    tip = waitingPack
                        ? 'Avisa a Finanzas para que autorice el coste del Pack de Marketing.'
                        : ((waitingCeoActions || waitingCeoMkt)
                            ? 'Avisa al CEO para que dé el visto bueno en su Sala de Mando.'
                            : 'El profesorado ya tiene tu envío en su bandeja de revisión.');
                }
            }
        }

        return {
            rawRole,
            effectiveRole,
            isUnassignedAux,
            isWaitingTurn,
            curPhaseKey,
            phaseDoneCount,
            activePhaseDefsLength: activePhaseDefs.length,
            coName,
            missionLabel,
            missionValue,
            dlBadge,
            directActionView,
            directActionLabel,
            directScope,
            tip,
            marketTab: typeof directMarketTab !== 'undefined' ? directMarketTab : null,
            workshopTab: typeof directWorkshopTab !== 'undefined' ? directWorkshopTab : null,
            subTab: typeof directSubTab !== 'undefined' ? directSubTab : null,
            leagueSubTab: typeof directLeagueSubTab !== 'undefined' ? directLeagueSubTab : null,
            anchorId: typeof directAnchorId !== 'undefined' ? directAnchorId : null,
            phase: directActionView === 'role_deliverables' ? (directPhase || nextPendingPhase || curPhaseKey) : null
        };
    },

    handleCompassHereAction(view, anchorId = '') {
        const co = (!state.user?.admin && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        if (view === 'market' && anchorId !== 'tech-special-items-panel' && this.marketTab !== 'SPECIAL' && co && Array.isArray(co.cart) && co.cart.length > 0 && typeof this.modalCheckout === 'function') {
            this.modalCheckout();
            return;
        }
        if (view === 'tech_workshop' && anchorId === 'tech-hoja-taller-panel' && typeof this.setWorkshopTab === 'function') {
            this._pendingAnchorId = anchorId;
            this.setWorkshopTab('hoja');
            return;
        }
        const targetEl = (anchorId ? document.getElementById(anchorId) : null)
            || document.querySelector('#viewport .terminal-border, #viewport h2, #viewport h3');
        if (targetEl) {
            this.scrollToElement(targetEl, { highlight: true, behavior: 'smooth' });
        }
    },

    _formatCompassEmojiSvg(html, cls = 'w-4 h-4 shrink-0') {
        const s = String(html ?? '');
        if (!s || typeof marsIcon !== 'function') return s;
        const map = [
            ['🚀', 'rocket'], ['⚡', 'zap'], ['🚨', 'alert-triangle'], ['⚠️', 'alert-triangle'], ['⚠', 'alert-triangle'],
            ['⏰', 'clock'], ['⏱️', 'clock'], ['⏱', 'clock'], ['⏳', 'clock'], ['📅', 'calendar'],
            ['✍️', 'file-edit'], ['✍', 'file-edit'], ['✏️', 'file-edit'], ['✏', 'file-edit'],
            ['🤝', 'handshake'], ['🗳️', 'vote'], ['🗳', 'vote'], ['🛡️', 'shield-check'], ['🛡', 'shield-check'],
            ['🔧', 'wrench'], ['🛠️', 'wrench'], ['🛠', 'wrench'], ['📋', 'clipboard-list'], ['📤', 'upload'],
            ['📊', 'bar-chart'], ['📈', 'trending-up'], ['🏆', 'trophy'], ['⚔️', 'swords'], ['⚔', 'swords'],
            ['🎉', 'check-circle'], ['✅', 'check-circle'], ['❌', 'x-circle'], ['ℹ️', 'info'], ['ℹ', 'info'],
            ['✨', 'star'], ['🧪', 'flask'], ['💰', 'coins'], ['💶', 'coins'], ['🛒', 'shopping-cart'],
            ['📦', 'package'], ['🎨', 'palette'], ['📰', 'newspaper'], ['🔒', 'lock'], ['🔓', 'unlock'],
            ['👁️', 'eye'], ['👁', 'eye'], ['🎯', 'target'], ['💡', 'lightbulb'], ['⚖️', 'scale'], ['⚖', 'scale'],
            ['🌐', 'globe'], ['📡', 'radio'], ['📄', 'file-text'], ['📝', 'file-edit'], ['🏅', 'medal'], ['🃏', 'award'],
            ['👑', 'award'], ['👥', 'users'], ['📥', 'inbox'], ['🔍', 'search'], ['🔎', 'search'], ['🏷️', 'tag'], ['🏷', 'tag'],
            ['🚦', 'traffic-light'], ['🏁', 'flag'], ['📍', 'flag'], ['🤖', 'bot'], ['⚙️', 'settings'], ['⚙', 'settings'],
            ['📢', 'megaphone'], ['📣', 'megaphone'], ['🔥', 'zap'], ['🔔', 'bell'],
            ['↩️', 'refresh'], ['↩', 'refresh']
        ];
        const trimmed = s.trimStart();
        for (const [emoji, iconName] of map) {
            if (trimmed.startsWith(emoji)) {
                const rest = trimmed.slice(emoji.length).trimStart();
                return `${marsIcon(iconName, cls)}<span>${rest}</span>`;
            }
        }
        if (typeof marsDot === 'function') {
            const dotMap = [['🟢', 'green'], ['🟡', 'yellow'], ['🔴', 'red'], ['⚪', 'slate']];
            for (const [emoji, tone] of dotMap) {
                if (trimmed.startsWith(emoji)) {
                    const rest = trimmed.slice(emoji.length).trimStart();
                    return `${marsDot(tone)}<span>${rest}</span>`;
                }
            }
        }
        return s;
    },

    renderNextStepCompass(co) {
        if (!co || !state.user || state.user.admin || state.user.isVip) return '';
        const step = this.getStudentNextStep(co);
        const leagueOn = (typeof gamification !== 'undefined' && gamification.isFeatureEnabled)
            ? gamification.isFeatureEnabled('league', state.data?.config, co, state.user?.coId)
            : true;
        const duelsOn = (typeof gamification !== 'undefined' && gamification.isFeatureEnabled)
            ? gamification.isFeatureEnabled('duels', state.data?.config, co, state.user?.coId)
            : false;
        const effectiveLeagueSubTab = (!leagueOn && duelsOn) ? 'duels' : (this.leagueSubTab || 'ranking');
        const alreadyThere = (this.current === step.directActionView
                && (!step.marketTab || this.marketTab === step.marketTab)
                && (!step.workshopTab || this.workshopTab === step.workshopTab)
                && (!step.subTab || (step.directActionView === 'resolutions' ? (this.resolutionsSubTab || 'decisiones') === step.subTab : (step.directActionView === 'contracts' ? (this.contractsSubTab || 'contracts') === step.subTab && (!step.leagueSubTab || effectiveLeagueSubTab === step.leagueSubTab) : (step.directActionView === 'finance' ? (this.financeSubTab || 'approve') === step.subTab : true))))
                && (step.directActionView !== 'contracts' || step.subTab === 'league' || this.contractsSubTab !== 'league')
                && (step.directActionView !== 'role_deliverables' || ((this.roleDeliverablesSection || 'deliverables') === 'deliverables' && (!step.phase || this.roleDeliverablesPhase === step.phase) && (!step.directScope || (this.roleDeliverablesScope || 'MY_ROLE') === step.directScope))))
            || (this.current === 'engineering' && this.engineeringSubTab === step.directActionView && (!step.marketTab || this.marketTab === step.marketTab) && (!step.workshopTab || this.workshopTab === step.workshopTab))
            || (this.current === 'cart' && this.isOpsHubRole(co) && (this.opsSubTab || 'cart') === step.directActionView)
            || (this.current === 'brand' && this.isMarketingHubRole(co) && (this.mktSubTab || 'brand') === step.directActionView);
        const navOptsParts = [];
        if (step.marketTab) navOptsParts.push(`marketTab: '${this.escapeJsArg(step.marketTab)}'`);
        if (step.workshopTab) navOptsParts.push(`workshopTab: '${this.escapeJsArg(step.workshopTab)}'`);
        if (step.subTab) navOptsParts.push(`subTab: '${this.escapeJsArg(step.subTab)}'`);
        else if (step.directActionView === 'contracts') navOptsParts.push(`subTab: 'contracts'`);
        if (step.leagueSubTab) navOptsParts.push(`leagueSubTab: '${this.escapeJsArg(step.leagueSubTab)}'`);
        if (step.directActionView === 'role_deliverables') navOptsParts.push(`section: 'deliverables'`);
        if (step.directActionView === 'role_deliverables' && step.phase) navOptsParts.push(`phase: '${this.escapeJsArg(step.phase)}'`);
        if (step.anchorId) navOptsParts.push(`anchorId: '${this.escapeJsArg(step.anchorId)}'`);
        const navOptsArg = navOptsParts.length > 0 ? `, { ${navOptsParts.join(', ')} }` : '';
        const cIco = (k, c = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, c) : '');
        const plainMissionTitle = String(step.missionLabel + ': ' + step.missionValue).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
        if (alreadyThere) {
            return `
        <div id="student-next-step-compass" class="bg-slate-950/95 border ${step.isWaitingTurn ? 'border-slate-700' : 'border-mars-cyan/35'} px-2.5 py-1.5 mb-2.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 rounded-sm">
            <div class="flex flex-col gap-0.5 min-w-0 flex-1 font-sans text-xs">
                <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span class="shrink-0 inline-flex items-center gap-1 font-mono font-black ${step.isWaitingTurn ? 'text-slate-300' : 'text-mars-cyan'} uppercase">${cIco(step.isWaitingTurn ? 'clock' : 'compass', 'w-4 h-4')}</span>
                    <span class="text-slate-100 font-semibold break-words sm:truncate min-w-0 inline-flex items-center gap-1" title="${this.escapeAttr(plainMissionTitle)}">${this._formatCompassEmojiSvg(step.missionValue, 'w-4 h-4 shrink-0')}</span>
                    ${step.dlBadge ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 font-mono font-bold uppercase text-xs shrink-0 ${step.dlBadge.class}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(step.dlBadge.text), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(step.dlBadge.text)}</span>` : ''}
                </div>
                ${step.tip ? `<div class="inline-flex items-start gap-1.5 text-[11px] text-amber-200/90 leading-snug break-words">${cIco('lightbulb', 'w-4 h-4 text-amber-300')}<span>${this.escapeHTML(step.tip)}</span></div>` : ''}
            </div>
            <button type="button" onclick="ui.handleCompassHereAction('${this.escapeJsArg(step.directActionView)}', '${this.escapeJsArg(step.anchorId || '')}')" class="w-full sm:w-auto shrink-0 justify-center min-h-[44px] px-3 py-1 bg-mars-green/15 border border-mars-green/60 text-mars-green hover:bg-mars-green hover:text-black font-mono font-bold text-xs uppercase rounded-sm transition-colors whitespace-nowrap">↓ Ir a la tarea</button>
        </div>`;
        }
        return `
        <div id="student-next-step-compass" class="bg-slate-950/95 border ${step.isWaitingTurn ? 'border-slate-700' : 'border-mars-cyan/40 shadow-[0_0_10px_rgba(0,240,255,0.08)]'} px-3 py-1.5 mb-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 rounded-sm">
            <div class="flex flex-col gap-0.5 min-w-0 flex-1 font-sans">
                <div class="flex flex-wrap items-center gap-1.5 text-xs">
                    <span class="shrink-0 inline-flex items-center gap-1 font-mono font-black ${step.isWaitingTurn ? 'text-slate-300' : 'text-mars-cyan'} uppercase">${cIco(step.isWaitingTurn ? 'clock' : 'compass', 'w-4 h-4')}<span>${step.isWaitingTurn ? 'En espera:' : 'Hoy te toca:'}</span></span>
                    <span class="text-slate-100 font-semibold break-words sm:truncate max-w-full inline-flex items-center gap-1" title="${this.escapeAttr(plainMissionTitle)}">${this._formatCompassEmojiSvg(step.missionValue, 'w-4 h-4 shrink-0')}</span>
                    ${step.dlBadge ? `<span class="px-1.5 py-0.5 font-mono font-bold uppercase text-xs shrink-0 inline-flex items-center gap-1 ${step.dlBadge.class}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(step.dlBadge.text), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(step.dlBadge.text)}</span>` : ''}
                </div>
                ${step.tip ? `<div class="inline-flex items-start gap-1.5 text-[11px] text-amber-200/90 leading-snug break-words">${cIco('lightbulb', 'w-4 h-4 text-amber-300')}<span>${this.escapeHTML(step.tip)}</span></div>` : ''}
            </div>
            <button type="button" onclick="ui.roleDeliverablesScope='${this.escapeJsArg(step.directScope || 'MY_ROLE')}'; ui.navigate('${this.escapeJsArg(step.directActionView)}'${navOptsArg});" class="shrink-0 w-full sm:w-auto justify-center min-h-[44px] px-3 py-1 inline-flex items-center gap-1 ${step.isWaitingTurn ? 'bg-slate-800 border border-slate-600 text-slate-100 hover:border-mars-cyan hover:text-mars-cyan' : 'bg-mars-cyan text-black hover:bg-white'} font-mono font-black text-xs uppercase rounded-sm transition-colors">${this._formatCompassEmojiSvg(step.directActionLabel, 'w-4 h-4 shrink-0')}</button>
        </div>`;
    },

    updateNavScrollHint() {
        if (typeof document === 'undefined') return;
        const nav = document.getElementById('hud-nav');
        const hint = document.getElementById('hud-nav-scroll-hint');
        if (!nav || !hint) return;
        const hasOverflow = (nav.scrollWidth - nav.clientWidth) > 8 && (nav.scrollLeft + nav.clientWidth) < (nav.scrollWidth - 8);
        hint.classList.toggle('hidden', !hasOverflow);
    },

    generateHeroBanner() {
        return '';
    },

    updateBadges() {
        if (!state.user || state.user.isVip || state.user.isStockGuest) return;

        if (state.user.admin) {
            const isCoord = state.user.role && String(state.user.role).startsWith('COORD');
            const allSuggs = state.data.suggestionsToAlex || [];
            const isResolvedStatus = (s) => s.status === 'IMPLEMENTADO' || s.status === 'RESUELTO' || s.resolved === true;
            const activeSuggs = allSuggs.filter(s => !isResolvedStatus(s));
            const pendingCount = activeSuggs.length;

            const btnSugg = document.getElementById('hud-btn-suggs');
            if (btnSugg) {
                const ico = (k, c = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, c) : '');
                if (isCoord && pendingCount > 0) {
                    btnSugg.innerHTML = `${ico('inbox', 'w-4 h-4')}<span class="inline-flex items-center gap-1">Buzón <span class="bg-mars-yellow text-black px-1 py-0.5 rounded text-[11px] font-black">${pendingCount}</span></span>`;
                    btnSugg.className = 'min-h-[44px] bg-mars-yellow/20 border-2 border-mars-yellow text-mars-yellow px-1.5 sm:px-2.5 py-1 text-[10px] sm:text-[11px] font-black uppercase tracking-wide hover:bg-mars-yellow hover:text-black transition-all flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-center rounded-sm shadow-[0_0_10px_rgba(255,200,0,0.35)]';
                    btnSugg.title = `${pendingCount} reporte(s) de mejora o bugs pendientes en Buzón`;
                } else if (isCoord) {
                    btnSugg.innerHTML = `${ico('inbox', 'w-4 h-4')}<span>Buzón</span>`;
                    btnSugg.className = 'min-h-[44px] bg-slate-900/90 border border-slate-700 hover:border-mars-yellow text-slate-200 hover:text-mars-yellow px-1.5 sm:px-2.5 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide transition-all flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-center rounded-sm';
                    btnSugg.title = 'Buzón de Desarrollo y Consultas de Alumnos';
                } else {
                    btnSugg.innerHTML = `${ico('lightbulb', 'w-4 h-4')}<span>Sugerir</span>`;
                    btnSugg.className = 'min-h-[44px] bg-slate-900/90 border border-slate-700 hover:border-mars-yellow text-slate-200 hover:text-mars-yellow px-1.5 sm:px-2.5 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide transition-all flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-center rounded-sm';
                }
            }

            const tabInboxBadge = document.getElementById('tab-badge-inbox');
            if (tabInboxBadge) {
                if (pendingCount > 0) {
                    tabInboxBadge.innerText = pendingCount;
                    tabInboxBadge.classList.remove('hidden');
                } else {
                    tabInboxBadge.classList.add('hidden');
                }
            }

            if (isCoord && typeof this._lastKnownSuggCount === 'number' && pendingCount > this._lastKnownSuggCount) {
                const newest = activeSuggs[0];
                const cat = newest ? (newest.category || 'REPORTE') : 'REPORTE';
                const author = newest ? (newest.author || 'ALUMNO') : 'ALUMNO';
                this.notify(`📬 ALERTA COORDINACIÓN: Nuevo mensaje recibido en Buzón ([${cat}] de ${author})`, "warning");
            }
            this._lastKnownSuggCount = pendingCount;
            return;
        }

        const co = state.data.companies[state.user.coId];
        if (!co) return;

        const effectiveRole = this.getEffectiveRole(co) || state.user.role;

        const elDash = document.getElementById('badge-dashboard');
        if (elDash) {
            let pendingDash = 0;
            if (effectiveRole === 'CEO') {
                pendingDash = this.getCeoPendingSummary(co).badgeCount;
            }
            if (pendingDash > 0) { elDash.innerText = pendingDash; elDash.classList.remove('hidden'); }
            else { elDash.classList.add('hidden'); }
        }

        const elRes = document.getElementById('badge-resolutions');
        const rawPeerPhBadge = String(state.data?.config?.peerEvalPhase || 'OFF').trim().toUpperCase();
        const activePeerPhBadge = ['I', 'II', 'III', 'IV'].includes(rawPeerPhBadge) ? rawPeerPhBadge : 'OFF';
        const hasPendingPeerEvalBadge = Boolean(
            activePeerPhBadge !== 'OFF'
            && !state.user?.admin
            && !state.user?.isVip
            && state.user?.role
            && !(Array.isArray(co.myPeerEvalSubmittedPhases) && co.myPeerEvalSubmittedPhases.includes(activePeerPhBadge))
        );
        const pendingRes = (co.votingMotions || []).filter(m => m.status === 'ABIERTA' && (!m.votes || !m.votes[state.user.role])).length
            + (hasPendingPeerEvalBadge ? 1 : 0);
        if (elRes) {
            if (pendingRes > 0) { elRes.innerText = pendingRes; elRes.classList.remove('hidden'); }
            else { elRes.classList.add('hidden'); }
        }

        const elOrders = document.getElementById('badge-orders');
        let pendingOrders = 0;
        if (elOrders) {
            // No alertar en rojo al Técnico por pedidos que están esperando turno de Finanzas, Docente u Operaciones
            pendingOrders = 0;
            if (pendingOrders > 0) { elOrders.innerText = pendingOrders; elOrders.classList.remove('hidden'); }
            else { elOrders.classList.add('hidden'); }
        }

        const elContracts = document.getElementById('badge-contracts');
        if (elContracts) {
            const openPhases = (effectiveRole === 'CEO' && typeof state.getOpenContractWindowPhases === 'function')
                ? state.getOpenContractWindowPhases(co, { ignoreBudgetGate: false })
                : [];
            const unsignedPhases = openPhases.filter(ph => !(co.contracts && co.contracts[ph] && co.contracts[ph].contractId));
            const isAnyUrgent = unsignedPhases.some(ph => typeof state.isContractWindowUrgent === 'function' && state.isContractWindowUrgent(ph, co));
            if (unsignedPhases.length > 0) {
                elContracts.innerText = unsignedPhases.length;
                elContracts.classList.remove('hidden');
                elContracts.classList.remove('animate-pulse');
            } else {
                elContracts.classList.add('hidden');
                elContracts.classList.remove('animate-pulse');
            }
        }

        const elStudentMoreBadge = document.getElementById('badge-student-more');
        if (elStudentMoreBadge) {
            const totalMore = pendingRes + pendingOrders;
            if (totalMore > 0) {
                elStudentMoreBadge.innerText = totalMore;
                elStudentMoreBadge.classList.remove('hidden');
            } else {
                elStudentMoreBadge.classList.add('hidden');
            }
        }

        const elFinance = document.getElementById('badge-finance');
        if (elFinance) {
            let pendingFin = 0;
            if (effectiveRole === 'FINANZAS') {
                const pendingOrdersList = (co.orders || []).filter(o => o.status === 'PENDIENTE_FINANZAS').length;
                const pendingB2BSales = (state.data.b2bMarket || []).filter(o => o && o.sellerCoId === state.user.coId && o.status === 'PENDIENTE_FINANZAS').length;
                const pendingMktPacks = (co.marketingCampaigns || []).filter(c => c.status === 'PENDIENTE_FINANZAS').length;
                pendingFin = pendingOrdersList + pendingB2BSales + pendingMktPacks;
            }
            if (pendingFin > 0) { elFinance.innerText = pendingFin; elFinance.classList.remove('hidden'); }
            else { elFinance.classList.add('hidden'); }
        }

        const elDossier = document.getElementById('badge-dossier');
        if (elDossier) {
            let pendingDossier = 0;
            const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
            if (effectiveRole === 'CEO') {
                pendingDossier = Object.values(co.deliverables || {}).filter(d => d && (d.status === 'SUBMITTED_TO_CEO' || ((d.status === 'CEO_REVISION' || d.status === 'DEVUELTO_A_TECNICO') && d.returnByTeacher))).length;
            } else {
                const myDefs = (effectiveRole === 'OPERACIONES_IA')
                    ? defs.filter(d => d.role === 'OPERACIONES_IA' || d.role === 'OPERACIONES').map(d => d.key)
                    : defs.filter(d => d.role === effectiveRole).map(d => d.key);
                pendingDossier = Object.entries(co.deliverables || {}).filter(([k, d]) => myDefs.includes(k) && d && d.status === 'CEO_REVISION').length;
            }
            if (pendingDossier > 0) { elDossier.innerText = pendingDossier; elDossier.classList.remove('hidden'); }
            else { elDossier.classList.add('hidden'); }
        }

        const elDeliverables = document.getElementById('badge-deliverables');
        if (elDeliverables) {
            let pendingDeliverables = 0;
            const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
            const role = state.user.role;
            const myDefs = (effectiveRole === 'CEO' || (role === 'AUXILIAR' && !co?.auxRoleDept))
                ? defs.map(d => d.key)
                : (effectiveRole === 'OPERACIONES_IA'
                    ? defs.filter(d => d.role === 'OPERACIONES_IA' || d.role === 'OPERACIONES').map(d => d.key)
                    : defs.filter(d => d.role === effectiveRole).map(d => d.key));

            if (effectiveRole === 'CEO') {
                const curPhaseKeyBadge = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
                pendingDeliverables = defs.filter(def => {
                    if (def.role !== 'CEO') return false;
                    const d = co.deliverables?.[def.key];
                    const st = d?.status;
                    if (st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO' || st === 'RETURNED_BY_TEACHER') return true;
                    const dPhase = (typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(def.key) : (def.phase || 'I');
                    if (dPhase !== curPhaseKeyBadge) return false;
                    if (typeof this.isDeliverableLocked === 'function' && this.isDeliverableLocked(def.key, co)) return false;
                    return !d || (st !== 'DELIVERED_TO_TEACHER' && st !== 'SUBMITTED_TO_CEO');
                }).length;
            } else if (role === 'AUXILIAR' && !co?.auxRoleDept) {
                pendingDeliverables = 0;
            } else {
                pendingDeliverables = Object.entries(co.deliverables || {}).filter(([k, d]) => {
                    if (!myDefs.includes(k) || !d) return false;
                    if (k === 'hoja_taller_fyq' && effectiveRole === 'OPERACIONES_IA') {
                        return d.status === 'CEO_REVISION';
                    }
                    return d.status === 'CEO_REVISION' || d.status === 'DEVUELTO_A_TECNICO' || d.status === 'RETURNED_BY_TEACHER';
                }).length;
                if (effectiveRole === 'TECNICO' && !myDefs.includes('hoja_taller_fyq')) {
                    const hoja = co.deliverables?.hoja_taller_fyq;
                    if (hoja && (hoja.status === 'DEVUELTO_A_TECNICO' || hoja.status === 'CEO_REVISION' || hoja.status === 'RETURNED_BY_TEACHER')) pendingDeliverables++;
                }
            }
            if (pendingDeliverables > 0) {
                elDeliverables.innerText = pendingDeliverables;
                elDeliverables.classList.remove('hidden');
            } else {
                elDeliverables.classList.add('hidden');
            }
        }

        let workshopAlerts = 0;
        const hojaBadge = co.deliverables?.hoja_taller_fyq;
        if (effectiveRole === 'TECNICO' && hojaBadge && (hojaBadge.status === 'DEVUELTO_A_TECNICO' || hojaBadge.status === 'CEO_REVISION' || hojaBadge.status === 'RETURNED_BY_TEACHER')) {
            workshopAlerts++;
        } else if (effectiveRole === 'OPERACIONES_IA' && hojaBadge && (hojaBadge.status === 'EN_TALLER_OPERARIO' || hojaBadge.status === 'CEO_REVISION')) {
            workshopAlerts++;
        }
        const elWorkshop = document.getElementById('badge-workshop');
        if (elWorkshop) {
            if (workshopAlerts > 0) {
                elWorkshop.innerText = workshopAlerts;
                elWorkshop.classList.remove('hidden');
            } else {
                elWorkshop.classList.add('hidden');
            }
        }

        const elCart = document.getElementById('badge-cart');
        const pendingLogistics = (co.orders || []).filter(o => (o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE') && o.type !== 'MARKETING').length;
        const pendingHojaTaller = (co.deliverables?.hoja_taller_fyq?.status === 'EN_TALLER_OPERARIO' || co.deliverables?.hoja_taller_fyq?.status === 'CEO_REVISION') ? 1 : 0;
        const opsCartCount = pendingLogistics + pendingHojaTaller;
        const pendingAI = (co.aiPrompts || []).filter(p => p && p.status === 'PENDIENTE_VALIDACION').length;
        if (elCart) {
            const totalCartAlerts = opsCartCount + pendingAI;
            if (totalCartAlerts > 0) { elCart.innerText = totalCartAlerts; elCart.classList.remove('hidden'); }
            else { elCart.classList.add('hidden'); }
        }
        const elOpsCart = document.getElementById('badge-ops-cart');
        if (elOpsCart) {
            if (opsCartCount > 0) { elOpsCart.innerText = opsCartCount; elOpsCart.classList.remove('hidden'); }
            else { elOpsCart.classList.add('hidden'); }
        }

        let pendingBrand = 0;
        if (effectiveRole === 'MARKETING') {
            const bSt = co.brandApproval?.status;
            if (bSt === 'DEVUELTO_CEO' || bSt === 'RECHAZADO') pendingBrand = 1;
        }
        let pendingCampaigns = 0;
        if (effectiveRole === 'MARKETING') {
            const camps = Array.isArray(co.marketingCampaigns) ? co.marketingCampaigns : [];
            camps.forEach((c, idx) => {
                if (!c) return;
                (c.executedActions || []).forEach(a => {
                    if (a && a.status === 'RECHAZADO_CEO') pendingCampaigns++;
                });
                if (c.status === 'DENEGADO') {
                    const hasNewerAttempt = camps.slice(0, idx).some(newer => newer && (newer.status === 'PENDIENTE_FINANZAS' || newer.status === 'ACTIVO'));
                    if (!hasNewerAttempt) pendingCampaigns++;
                }
            });
        }
        const elBrand = document.getElementById('badge-brand');
        if (elBrand) {
            const totalMktAlerts = pendingBrand + pendingCampaigns;
            if (totalMktAlerts > 0) { elBrand.innerText = totalMktAlerts; elBrand.classList.remove('hidden'); }
            else { elBrand.classList.add('hidden'); }
        }
        const elMktId = document.getElementById('badge-mkt-identity');
        if (elMktId) {
            if (pendingBrand > 0) { elMktId.innerText = pendingBrand; elMktId.classList.remove('hidden'); }
            else { elMktId.classList.add('hidden'); }
        }

        const elCampaigns = document.getElementById('badge-campaigns');
        if (elCampaigns) {
            if (pendingCampaigns > 0) { elCampaigns.innerText = pendingCampaigns; elCampaigns.classList.remove('hidden'); }
            else { elCampaigns.classList.add('hidden'); }
        }

        const elAILog = document.getElementById('badge-ailog');
        if (elAILog) {
            if (pendingAI > 0) { elAILog.innerText = pendingAI; elAILog.classList.remove('hidden'); }
            else { elAILog.classList.add('hidden'); }
        }

        const cartItems = (co.cart || []).length;
        const elMarket = document.getElementById('badge-market');
        if (elMarket) {
            if (cartItems > 0) {
                elMarket.innerText = cartItems;
                elMarket.classList.remove('hidden');
            } else {
                elMarket.classList.add('hidden');
            }
        }

        const elEngineering = document.getElementById('badge-engineering');
        if (elEngineering) {
            const engAlerts = workshopAlerts + cartItems;
            if (engAlerts > 0) {
                elEngineering.innerText = engAlerts;
                elEngineering.classList.remove('hidden');
            } else {
                elEngineering.classList.add('hidden');
            }
        }
    },

    isValidDriveUrl(url) {
        const clean = String(url || '').trim();
        if (!clean) return false;
        return typeof GOOGLE_DRIVE_REGEX !== 'undefined'
            ? GOOGLE_DRIVE_REGEX.test(clean)
            : /^https:\/\/(docs|drive)\.google\.com\//i.test(clean);
    },

    sanitizeDriveUrl(url) {
        const clean = String(url || '').trim();
        if (!this.isValidDriveUrl(clean)) return '';
        return encodeURI(clean).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    isCompanyBankrupt(coOrId = null) {
        if (state.user?.admin) return false;
        const targetCo = coOrId || (state.user?.coId ? state.data?.companies?.[state.user.coId] : null);
        return typeof state.isCompanyBankrupt === 'function' ? state.isCompanyBankrupt(targetCo) : (Boolean(targetCo) && Number(targetCo.balance) <= 0);
    },

    notifyBankruptcyLock() {
        const co = state.user?.coId ? state.data?.companies?.[state.user.coId] : null;
        const bal = co ? Number(co.balance).toFixed(2) : '0.00';
        const effRole = (this.getEffectiveRole && co) ? this.getEffectiveRole(co) : (state.user?.role || '');
        if (typeof this.showModal !== 'function') {
            return this.notify(`🚨 CUENTA BLOQUEADA EN NÚMEROS ROJOS (${bal} €v ≤ 0 €v): No puedes comprar, autorizar gastos ni tramitar pagos hasta recuperar liquidez (> 0 €v) con Contratos, Patrocinios o ventas B2B.`, 'error');
        }
        const html = `
            <div class="space-y-3 text-xs font-sans text-slate-200">
                <div class="p-3 bg-red-950/60 border border-red-500/70 rounded text-red-200 font-bold">
                    Saldo actual: ${bal} €v (≤ 0 €v). Los gastos permanecen bloqueados hasta recuperar liquidez positiva.
                </div>
                <p class="leading-relaxed text-slate-300">
                    Para desbloquear la tesorería, completa un <strong>Contrato Comercial</strong>, solicita un <strong>Patrocinio</strong> docente o vende excedentes en el <strong>Mercado de 2ª mano (B2B)</strong>.
                </p>
            </div>
        `;
        const actions = `
            <button type="button" onclick="ui.closeModal(); ui.navigate('contracts', { subTab: 'contracts' })" class="min-h-[44px] bg-mars-green text-black font-black px-4 py-2 text-xs uppercase rounded-sm hover:bg-white transition-all w-full sm:w-auto inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4') : ''}<span>Ir a Contratos</span></button>
            ${effRole === 'TECNICO' ? `<button type="button" onclick="ui.closeModal(); ui.navigate('tech_workshop', { workshopTab: 'pieces' })" class="min-h-[44px] bg-mars-yellow text-black font-black px-4 py-2 text-xs uppercase rounded-sm hover:bg-white transition-all w-full sm:w-auto inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-4 h-4') : ''}<span>Vender Excedentes B2B</span></button>` : ''}
        `;
        return this.showModal('🚨 Cuenta en Números Rojos', html, actions);
    },

    renderBankruptcyAlertBanner(co) {
        if (!co || state.user?.admin || Number(co.balance) > 0) return '';
        const effRole = this.getEffectiveRole ? this.getEffectiveRole(co) : (state.user?.role || '');
        const balNum = Number(co.balance || 0);
        const balStr = balNum.toFixed(2);
        const showTechSellBtn = effRole === 'TECNICO';
        return `
        <div id="bankruptcy-lock-banner" class="bg-red-950/75 border border-red-500 px-3 py-2.5 mb-3 rounded-sm" role="alert">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div class="flex flex-wrap items-center gap-2 min-w-0">
                    <span class="px-2 py-0.5 text-[11px] font-black uppercase bg-red-500 text-black font-mono rounded-sm inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>NÚMEROS ROJOS (${balStr} €v)</span></span>
                    <span class="text-xs text-slate-100 font-sans">Gastos bloqueados hasta recuperar saldo &gt; 0 €v.</span>
                </div>
                <div class="flex flex-wrap gap-2 w-full sm:w-auto shrink-0">
                    <button type="button" onclick="ui.navigate('contracts', { subTab: 'contracts' })" class="min-h-[44px] flex-1 sm:flex-initial bg-mars-green text-black font-black uppercase text-xs px-3 py-1.5 rounded-sm hover:bg-white transition-all whitespace-nowrap inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4') : ''}<span>Ir a Contratos</span></button>
                    ${showTechSellBtn ? `<button type="button" onclick="ui.navigate('tech_workshop', { workshopTab: 'pieces' })" class="min-h-[44px] flex-1 sm:flex-initial bg-mars-yellow text-black font-black uppercase text-xs px-3 py-1.5 rounded-sm hover:bg-white transition-all whitespace-nowrap inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-4 h-4') : ''}<span>Vender B2B</span></button>` : ''}
                </div>
            </div>
            <details class="mt-1.5 text-xs text-amber-200 font-sans">
                <summary class="min-h-[44px] py-2 flex items-center gap-1 cursor-pointer select-none font-bold hover:text-white">${typeof marsIcon === 'function' ? marsIcon('lightbulb', 'w-4 h-4') : ''}<span>Cómo recuperar saldo ▾</span></summary>
                <p class="mt-1 text-slate-200 leading-relaxed">Con saldo ≤ 0 €v no se aprueban compras B2C/B2B, campañas ni tasas. Recupera liquidez cobrando <strong>Contratos Comerciales</strong>, consiguiendo un <strong>Patrocinio</strong> o vendiendo piezas en el <strong>Mercado B2B</strong>.</p>
            </details>
        </div>`;
    },

    renderUnifiedAlertsBar(co) {
        if (!state.user || state.user.admin || state.user.isVip || !co) return '';
        const notifsHtml = this.renderNotifications ? this.renderNotifications() : '';
        const overdueHtml = this.renderOverdueDeliverablesAlertBanner ? this.renderOverdueDeliverablesAlertBanner() : '';
        if (!notifsHtml && !overdueHtml) return '';

        const rawRole = String(state.user.role || '').toUpperCase();
        const normRawRole = rawRole === 'OPERACIONES' ? 'OPERACIONES_IA' : rawRole;
        const effectiveRole = (typeof this.getEffectiveRole === 'function' ? this.getEffectiveRole(co) : rawRole) || rawRole;
        const myNotifs = (co.notifications || []).filter(n => {
            if (!n) return false;
            if (n.privateToRole) {
                const privRole = String(n.privateToRole).toUpperCase() === 'OPERACIONES' ? 'OPERACIONES_IA' : String(n.privateToRole).toUpperCase();
                return privRole === normRawRole && !n.read;
            }
            const nRole = String(n.role || '').toUpperCase();
            const isForMe = (nRole === effectiveRole) || (nRole === rawRole) || (nRole === 'ALL') || (effectiveRole === 'OPERACIONES_IA' && nRole === 'OPERACIONES');
            if (!isForMe) return false;
            const auxDeptNorm = String(co.auxRoleDept || '').toUpperCase();
            const isSharedDeptWithAux = Boolean(auxDeptNorm) && ((nRole === effectiveRole && auxDeptNorm === effectiveRole) || (effectiveRole === 'OPERACIONES_IA' && nRole === 'OPERACIONES' && (auxDeptNorm === 'OPERACIONES_IA' || auxDeptNorm === 'OPERACIONES')));
            if (nRole === 'ALL' || isSharedDeptWithAux) {
                if (nRole !== 'ALL' && n.read) return false;
                if (n.readBy && n.readBy[rawRole]) return false;
                if (n.readBy && n.readBy[effectiveRole] && !co.auxRoleDept) return false;
                return !n.read || (nRole === 'ALL' && Boolean(co.auxRoleDept && (!n.readBy || !n.readBy[rawRole])));
            }
            return !n.read;
        });

        const criticalNotif = myNotifs.find(n => n && n.type === 'error');
        const overdueMatches = overdueHtml ? (overdueHtml.match(/<li>/g) || []).length : 0;
        const parts = [];
        if (myNotifs.length > 0) parts.push(`<span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bell', 'w-3.5 h-3.5 shrink-0') : ''}<span>${myNotifs.length} aviso${myNotifs.length > 1 ? 's' : ''}</span></span>`);
        if (overdueMatches > 0) parts.push(`<span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>${overdueMatches} entrega${overdueMatches > 1 ? 's' : ''} vencida${overdueMatches > 1 ? 's' : ''}</span></span>`);

        const hasUrgent = Boolean(criticalNotif) || overdueMatches > 0;
        const boxTone = hasUrgent
            ? 'border-red-500/80 bg-red-950/45 text-red-100'
            : 'border-slate-700 bg-slate-950/90 text-slate-200';
        const previewHtml = criticalNotif
            ? `<span class="text-xs font-sans text-red-200 truncate block sm:inline sm:ml-2">· ${this.escapeHTML(String(criticalNotif.message || '').slice(0, 95))}</span>`
            : '';

        return `
        <details id="student-alerts-hub" ${hasUrgent ? 'open ' : ''}class="border ${boxTone} rounded-sm mb-3">
            <summary class="min-h-[44px] px-3 py-2 cursor-pointer flex items-center justify-between gap-2 select-none">
                <div class="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-1">
                    <span class="text-xs font-mono font-bold uppercase shrink-0 inline-flex flex-wrap items-center gap-1.5">${parts.join('<span aria-hidden="true">·</span>')}</span>
                    ${previewHtml}
                </div>
                <span class="text-xs font-mono text-mars-cyan font-bold uppercase shrink-0">Ver ▾</span>
            </summary>
            <div class="p-3 pt-1 border-t border-slate-800/80 space-y-3">
                ${overdueHtml}
                ${notifsHtml}
            </div>
        </details>`;
    },

    updateHUD() {
        if(!state.user) return;
        const verEl = document.getElementById('hud-version');
        if (verEl && typeof APP_VERSION !== 'undefined') verEl.innerText = `v${APP_VERSION}`;
        const footVerEl = document.getElementById('footer-version');
        if (footVerEl && typeof APP_VERSION !== 'undefined') footVerEl.innerText = `v${APP_VERSION}`;

        const phaseBadge = document.getElementById('hud-phase-badge');
        if (phaseBadge) {
            const studentCo = (!state.user.admin && state.user.coId && state.data?.companies?.[state.user.coId])
                ? state.data.companies[state.user.coId]
                : null;
            const m = this.getPhaseClockMetrics(studentCo);
            if (studentCo && m.isDanger) {
                phaseBadge.className = 'font-mono font-black text-[11px] px-2 py-0.5 rounded bg-red-950/90 border border-red-400 text-amber-300 whitespace-nowrap shadow-[0_0_10px_rgba(255,0,85,0.45)]';
                phaseBadge.innerText = `⚠️ FASE ${m.phaseInfo.key} • ${m.daysRemaining}d`;
                phaseBadge.title = `¡FASE EN PELIGRO! Quedan ${m.daysRemaining} día(s) y faltan ${m.pendingDeliverablesCount} entregable(s) (${m.phaseInfo.deadline})`;
            } else if (studentCo && m.isAllDoneSafe) {
                phaseBadge.className = 'font-mono font-bold text-[10px] sm:text-[11px] px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-400 text-emerald-300 whitespace-nowrap shadow-[0_0_8px_rgba(0,255,102,0.3)]';
                phaseBadge.innerText = `✅ FASE ${m.phaseInfo.key} AL DÍA`;
                phaseBadge.title = `${m.phaseInfo.name} — Todos los entregables de fase completados (${m.phaseInfo.deadline})`;
            } else if (state.user.admin && m.inCriticalWindow) {
                phaseBadge.className = 'font-mono font-bold text-[10px] sm:text-[11px] px-2 py-0.5 rounded bg-amber-950/70 border border-amber-400 text-amber-300 whitespace-nowrap shadow-[0_0_8px_rgba(251,191,36,0.3)]';
                phaseBadge.innerText = `⏰ FASE ${m.phaseInfo.key} • ${m.daysRemaining}d`;
                phaseBadge.title = `${m.phaseInfo.name} — Cierre inminente: ${m.phaseInfo.deadline}`;
            } else {
                phaseBadge.className = 'font-mono font-bold text-[10px] sm:text-[11px] px-2 py-0.5 rounded bg-mars-cyan/15 border border-mars-cyan text-mars-cyan whitespace-nowrap shadow-[0_0_8px_rgba(0,240,255,0.25)]';
                phaseBadge.innerText = `FASE ${m.phaseInfo.key}`;
                phaseBadge.title = `${m.phaseInfo.name} — Cierre estimado: ${m.phaseInfo.deadline}`;
            }
        }

        if (typeof localStorage !== 'undefined') {
            this.updateZoomButtonUI(localStorage.getItem('marsket_text_zoom') || 'normal');
            this.updateCalmButtonUI(localStorage.getItem('marsket_focus_mode') || 'standard');
            this.updateThemeButtonUI(localStorage.getItem('marsket_theme') || 'night');
        }

        const balEl = document.getElementById('hud-balance');
        const infoEl = document.getElementById('hud-info');
        const cloudEl = document.getElementById('hud-cloud-status');
        const miniLogo = document.getElementById('hud-mini-logo');
        const tacticalRow = document.getElementById('hud-tactical-row');
        const sandboxBadgeEl = document.getElementById('hud-sandbox-badge');
        const btnIaEl = document.getElementById('hud-btn-ia');
        const hudHeaderEl = document.getElementById('hud-header');
        const hudTopRowEl = document.getElementById('hud-top-row');
        const brandBlockEl = document.getElementById('hud-brand-block');
        const studentChipEl = document.getElementById('hud-student-chip');
        const btnGearEl = document.getElementById('hud-btn-gear');
        const btnCalmEl = document.getElementById('hud-btn-calm');
        const btnThemeEl = document.getElementById('hud-btn-theme');
        const btnZoomEl = document.getElementById('hud-btn-zoom');
        const gearPopoverEl = document.getElementById('hud-student-gear-popover');
        
        const mobileMoreBtn = document.getElementById('hud-btn-mobile-more');
        const vipExitBtn = document.getElementById('hud-btn-vip-exit');
        const phaseBadgeEl = document.getElementById('hud-phase-badge');
        if (state.user.isVip) {
            if (hudHeaderEl) delete hudHeaderEl.dataset.hudMode;
            if (hudTopRowEl) { hudTopRowEl.classList.remove('flex-nowrap', 'sm:flex-wrap'); hudTopRowEl.classList.add('flex-wrap'); }
            if (brandBlockEl) { brandBlockEl.classList.remove('hidden'); brandBlockEl.classList.add('flex'); }
            if (studentChipEl) { studentChipEl.classList.add('hidden'); studentChipEl.classList.remove('flex'); }
            if (btnGearEl) { btnGearEl.classList.add('hidden'); btnGearEl.classList.remove('flex'); }
            if (gearPopoverEl) gearPopoverEl.classList.add('hidden');
            if (btnCalmEl) { btnCalmEl.classList.remove('hidden'); btnCalmEl.classList.add('flex'); }
            if (btnThemeEl) { btnThemeEl.classList.remove('hidden'); btnThemeEl.classList.add('flex'); }
            if (btnZoomEl) { btnZoomEl.classList.remove('hidden'); btnZoomEl.classList.add('flex'); }
            if(tacticalRow) tacticalRow.classList.remove('hidden');
            if(phaseBadgeEl) phaseBadgeEl.classList.add('hidden');
            if(sandboxBadgeEl) {
                sandboxBadgeEl.classList.add('hidden');
                sandboxBadgeEl.innerText = '';
            }
            if(balEl) balEl.classList.add('hidden');
            if(btnIaEl) btnIaEl.classList.add('hidden');
            if(cloudEl) cloudEl.classList.add('hidden');
            if(mobileMoreBtn) mobileMoreBtn.classList.remove('hidden');
            if(vipExitBtn) { vipExitBtn.classList.remove('hidden'); vipExitBtn.classList.add('flex'); }
            if(infoEl) {
                infoEl.innerText = 'Órbita. · LECTOR INVITADO';
                infoEl.title = 'Acceso de lectura pública al periódico digital';
            }
            if(miniLogo) {
                miniLogo.classList.add('hidden');
                miniLogo.innerHTML = '';
            }
        } else if (state.user.isStockGuest) {
            if (hudHeaderEl) delete hudHeaderEl.dataset.hudMode;
            if (hudTopRowEl) { hudTopRowEl.classList.remove('flex-nowrap', 'sm:flex-wrap'); hudTopRowEl.classList.add('flex-wrap'); }
            if (brandBlockEl) { brandBlockEl.classList.remove('hidden'); brandBlockEl.classList.add('flex'); }
            if (studentChipEl) { studentChipEl.classList.add('hidden'); studentChipEl.classList.remove('flex'); }
            if (btnGearEl) { btnGearEl.classList.add('hidden'); btnGearEl.classList.remove('flex'); }
            if (gearPopoverEl) gearPopoverEl.classList.add('hidden');
            if (btnCalmEl) { btnCalmEl.classList.remove('hidden'); btnCalmEl.classList.add('flex'); }
            if (btnThemeEl) { btnThemeEl.classList.remove('hidden'); btnThemeEl.classList.add('flex'); }
            if (btnZoomEl) { btnZoomEl.classList.remove('hidden'); btnZoomEl.classList.add('flex'); }
            if(tacticalRow) tacticalRow.classList.remove('hidden');
            if(phaseBadgeEl) phaseBadgeEl.classList.add('hidden');
            if(sandboxBadgeEl) {
                sandboxBadgeEl.classList.add('hidden');
                sandboxBadgeEl.innerText = '';
            }
            if(balEl) balEl.classList.add('hidden');
            if(btnIaEl) btnIaEl.classList.add('hidden');
            if(cloudEl) cloudEl.classList.add('hidden');
            if(mobileMoreBtn) mobileMoreBtn.classList.remove('hidden');
            if(vipExitBtn) { vipExitBtn.classList.remove('hidden'); vipExitBtn.classList.add('flex'); }
            if(infoEl) {
                const gDisp = state.user.guestAlias || state.user.guestCode || 'INVITADO';
                infoEl.innerText = `Bolsa · ${gDisp}`;
                infoEl.title = 'Acceso invitado externo: Bolsa Claustro y lectura de Órbita.';
            }
            if(miniLogo) {
                miniLogo.classList.add('hidden');
                miniLogo.innerHTML = '';
            }
        } else if (state.user.admin) {
            if (hudHeaderEl) hudHeaderEl.dataset.hudMode = 'admin';
            if (hudTopRowEl) { hudTopRowEl.classList.remove('flex-wrap'); hudTopRowEl.classList.add('flex-nowrap', 'sm:flex-wrap'); }
            if (brandBlockEl) { brandBlockEl.classList.add('hidden', 'sm:flex'); brandBlockEl.classList.remove('flex'); }
            if (studentChipEl) { studentChipEl.classList.remove('hidden'); studentChipEl.classList.add('flex'); }
            if (btnGearEl) { btnGearEl.classList.remove('hidden'); btnGearEl.classList.add('flex'); }
            if (btnCalmEl) { btnCalmEl.classList.add('hidden'); btnCalmEl.classList.remove('flex'); }
            if (btnThemeEl) { btnThemeEl.classList.add('hidden'); btnThemeEl.classList.remove('flex'); }
            if (btnZoomEl) { btnZoomEl.classList.add('hidden'); btnZoomEl.classList.remove('flex'); }
            if (cloudEl) { cloudEl.classList.add('hidden', 'sm:inline-flex'); cloudEl.classList.remove('inline-flex'); }
            if (mobileMoreBtn) mobileMoreBtn.classList.add('hidden');
            if (vipExitBtn) { vipExitBtn.classList.add('hidden'); vipExitBtn.classList.remove('flex'); }
            if (tacticalRow) tacticalRow.classList.add('hidden');
            if (sandboxBadgeEl) {
                sandboxBadgeEl.classList.add('hidden');
                sandboxBadgeEl.innerText = '';
            }
            if (balEl) balEl.classList.add('hidden');
            if (btnIaEl) btnIaEl.classList.add('hidden');
            const teacherRoleObj = state.data?.config?.teachers?.[state.user.role];
            const isCoordHudAdmin = Boolean(state.user.isCoordinator || String(state.user.role || '').toUpperCase().startsWith('COORD'));
            const teacherRoleShort = isCoordHudAdmin ? 'COORDINACIÓN' : (teacherRoleObj?.name ? teacherRoleObj.name.toUpperCase() : String(state.user.role || 'ROOT').toUpperCase());
            const teacherInfo = `Claustro · ${teacherRoleShort}`;
            if (infoEl) {
                infoEl.innerText = teacherInfo;
                infoEl.title = teacherInfo;
            }
            if (studentChipEl) {
                const phMetaAdmin = this.getPhaseClockMetrics(null);
                const phAdminBadge = phMetaAdmin.inCriticalWindow
                    ? `<span class="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-400 text-amber-300 text-[10px] font-mono font-bold whitespace-nowrap shrink-0">⏰ F${this.escapeHTML(phMetaAdmin.phaseInfo.key)} · ${phMetaAdmin.daysRemaining}d</span>`
                    : `<span class="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-mars-cyan/15 border border-mars-cyan/60 text-mars-cyan text-[10px] font-mono font-bold whitespace-nowrap shrink-0">FASE ${this.escapeHTML(phMetaAdmin.phaseInfo.key)}</span>`;
                studentChipEl.innerHTML = `
                    <div class="min-w-0 flex items-center gap-2 overflow-hidden">
                        <span class="font-mono text-xs font-bold text-slate-100 uppercase truncate" title="${this.escapeAttr(teacherInfo)}">${this.escapeHTML(teacherRoleShort)}</span>
                        ${phAdminBadge}
                    </div>`;
            }
            if (miniLogo) {
                miniLogo.classList.add('hidden');
                miniLogo.innerHTML = '';
            }
            if (typeof this.syncStudentGearPopover === 'function') {
                this.syncStudentGearPopover();
            }
            const leagueNavTab = document.getElementById('nav-tab-league');
            if (leagueNavTab) leagueNavTab.classList.add('hidden');
        } else {
            if (hudHeaderEl) hudHeaderEl.dataset.hudMode = 'student';
            if (hudTopRowEl) { hudTopRowEl.classList.remove('flex-nowrap'); hudTopRowEl.classList.add('flex-wrap'); }
            if (brandBlockEl) { brandBlockEl.classList.add('hidden'); brandBlockEl.classList.remove('flex', 'sm:flex'); }
            if (studentChipEl) { studentChipEl.classList.remove('hidden'); studentChipEl.classList.add('flex'); }
            if (btnGearEl) { btnGearEl.classList.remove('hidden'); btnGearEl.classList.add('flex'); }
            if (btnCalmEl) { btnCalmEl.classList.add('hidden'); btnCalmEl.classList.remove('flex'); }
            if (btnThemeEl) { btnThemeEl.classList.add('hidden'); btnThemeEl.classList.remove('flex'); }
            if (btnZoomEl) { btnZoomEl.classList.add('hidden'); btnZoomEl.classList.remove('flex'); }
            if(cloudEl) cloudEl.classList.add('hidden');
            if(mobileMoreBtn) mobileMoreBtn.classList.add('hidden');
            if(vipExitBtn) { vipExitBtn.classList.add('hidden'); vipExitBtn.classList.remove('flex'); }
            const co = state.data.companies[state.user.coId];
            if(tacticalRow) tacticalRow.classList.add('hidden');
            if(btnIaEl) btnIaEl.classList.remove('hidden');
            if(co && balEl) {
                balEl.classList.remove('hidden');
                const balVal = Number(co.balance) || 0;
                const committedHud = typeof state.getCommittedB2CBalance === 'function' ? state.getCommittedB2CBalance(co) : 0;
                const freeHud = typeof state.getFreeVirtualBalance === 'function' ? state.getFreeVirtualBalance(co) : balVal;
                if (balVal <= 0) {
                    balEl.className = 'text-red-300 font-mono font-bold text-[11px] sm:text-sm tracking-wider whitespace-nowrap tabular-nums bg-red-950/80 border border-red-500 px-1.5 sm:px-2 py-1 rounded-sm shadow-[0_0_12px_rgba(255,0,0,0.4)] shrink-0';
                    balEl.innerHTML = `${balVal.toFixed(2)} €v <span class="sm:hidden inline-flex items-center align-middle">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}</span><span class="hidden sm:inline">(BLOQUEADO)</span>`;
                    balEl.removeAttribute('title');
                } else if (committedHud > 0) {
                    const lowFreeHud = freeHud <= 0;
                    balEl.className = lowFreeHud
                        ? 'text-red-300 font-mono font-bold text-[11px] sm:text-sm tracking-wider whitespace-nowrap tabular-nums bg-red-950/80 border border-red-500 px-1.5 sm:px-2 py-1 rounded-sm shadow-[0_0_10px_rgba(255,0,0,0.3)] shrink-0'
                        : 'text-mars-cyan font-mono font-bold text-[11px] sm:text-sm tracking-wider whitespace-nowrap tabular-nums bg-mars-cyan/10 border border-mars-cyan/40 px-1.5 sm:px-2 py-1 rounded-sm shadow-[0_0_10px_rgba(0,240,255,0.2)] shrink-0';
                    balEl.innerHTML = `${freeHud.toFixed(2)} €v <span class="hidden sm:inline text-mars-yellow text-[10px]">(libre)</span>`;
                    balEl.title = `Saldo libre: ${freeHud.toFixed(2)} €v · En caja: ${balVal.toFixed(2)} €v · Reservado pendiente de Operaciones: ${committedHud.toFixed(2)} €v`;
                } else {
                    balEl.className = 'text-mars-green font-mono font-bold text-[11px] sm:text-sm tracking-wider whitespace-nowrap tabular-nums bg-mars-green/10 border border-mars-green/30 px-1.5 sm:px-2 py-1 rounded-sm shadow-[0_0_10px_rgba(0,255,150,0.2)] shrink-0';
                    balEl.innerText = `${balVal.toFixed(2)} €v`;
                    balEl.removeAttribute('title');
                }
            }
            if(co && infoEl) {
                const effRole = this.getEffectiveRole(co);
                const roleHudLabel = (state.user.role === 'AUXILIAR' && co.auxRoleDept)
                    ? `AUXILIAR (${effRole.replace('_',' ')})`
                    : (state.user.role === 'AUXILIAR'
                        ? (co.auxRoleRequest?.status === 'PENDIENTE' ? 'AUXILIAR · PENDIENTE' : 'AUXILIAR · APOYO GENERAL')
                        : state.user.role.replace('_',' '));
                infoEl.className = 'inline-flex items-center gap-1 min-w-0 max-w-full text-xs font-bold text-slate-100 uppercase';
                infoEl.innerHTML = `<span class="truncate">${this.escapeHTML(co.name.toUpperCase())}</span><span class="shrink-0 text-mars-cyan"> · ${this.escapeHTML(roleHudLabel)}</span>`;
                infoEl.title = `Startup: ${co.name.toUpperCase()} · Puesto: ${roleHudLabel}`;
            }
            if (sandboxBadgeEl) {
                if (co && co.isTestCompany && co.unlockAllContracts === true) {
                    sandboxBadgeEl.className = 'font-mono font-bold text-[10px] sm:text-[11px] px-2 py-0.5 rounded bg-amber-400 text-black border border-amber-300 whitespace-nowrap shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.3)]';
                    sandboxBadgeEl.innerText = '🔓 MODO SANDBOX LIBRE';
                } else if (co && co.isTestCompany && ['II', 'III', 'IV', 'V'].includes(String(co.simulatedPhase || '').trim().toUpperCase())) {
                    const simBadgePh = String(co.simulatedPhase).trim().toUpperCase();
                    sandboxBadgeEl.className = 'font-mono font-bold text-[10px] sm:text-[11px] px-2 py-0.5 rounded bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft whitespace-nowrap shrink-0';
                    sandboxBadgeEl.innerText = `🧪 ENTORNO TEST · FASE ${simBadgePh}`;
                } else if (co && (co.isTestCompany || co.classGroup === 'TEST')) {
                    sandboxBadgeEl.className = 'font-mono font-bold text-[10px] sm:text-[11px] px-2 py-0.5 rounded bg-cyan-950/90 border border-mars-cyan text-mars-cyan whitespace-nowrap shrink-0 shadow-[0_0_8px_rgba(0,240,255,0.25)]';
                    sandboxBadgeEl.innerText = '🎓 SIMULACIÓN ALUMNO REAL';
                } else {
                    sandboxBadgeEl.className = 'hidden font-mono font-bold text-[10px] sm:text-[11px] px-2 py-0.5 rounded whitespace-nowrap shrink-0';
                    sandboxBadgeEl.innerText = '';
                }
            }
            
            if(miniLogo && co) {
                miniLogo.classList.remove('hidden');
                const hasApprovedLogo = Boolean(co && typeof co.logo === 'string' && co.logo.trim());
                const hudLogoSrc = hasApprovedLogo ? this.escapeAttr(this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(co.logo) : co.logo) : 'logo.png';
                if (miniLogo.dataset.src !== hudLogoSrc) {
                    miniLogo.dataset.src = hudLogoSrc;
                    miniLogo.innerHTML = `<div class="w-full h-full hex-clip border border-mars-cyan bg-black overflow-hidden flex items-center justify-center"><img src="${hudLogoSrc}" alt="Logo startup ${this.escapeHTML(co.name)}" width="36" height="36" onerror="this.onerror=null;this.src='logo.png';" class="w-full h-full ${hasApprovedLogo ? 'object-cover' : 'object-contain p-0.5'}"></div>`;
                }
                const canOpenCard = typeof gamification !== 'undefined' && (
                    gamification.isFeatureEnabled('cards', state.data?.config, co, state.user.coId) ||
                    gamification.isFeatureEnabled('medals', state.data?.config, co, state.user.coId)
                );
                if (canOpenCard) {
                    miniLogo.classList.add('relative', 'cursor-pointer', 'hover:border-mars-cyan', 'transition-colors', 'min-h-[44px]', 'min-w-[44px]');
                    if (!miniLogo.querySelector('[data-card-badge="1"]')) {
                        const cardBadge = document.createElement('span');
                        cardBadge.setAttribute('data-card-badge', '1');
                        cardBadge.setAttribute('aria-hidden', 'true');
                        cardBadge.className = 'absolute -bottom-0.5 -right-0.5 inline-flex items-center justify-center bg-black/90 border border-mars-cyan/60 rounded-sm pointer-events-none';
                        if (cardBadge.style) {
                            cardBadge.style.width = '16px';
                            cardBadge.style.height = '16px';
                            cardBadge.style.padding = '1px';
                        }
                        cardBadge.innerHTML = typeof marsIcon === 'function' ? marsIcon('award', 'w-full h-full text-mars-cyan') : '';
                        miniLogo.appendChild(cardBadge);
                    }
                    miniLogo.setAttribute('role', 'button');
                    miniLogo.setAttribute('tabindex', '0');
                    miniLogo.setAttribute('title', 'Abrir Carta Coleccionable y Vitrina de Medallas');
                    miniLogo.onclick = () => this.openCompanyCardModal(state.user.coId, true);
                    miniLogo.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.openCompanyCardModal(state.user.coId, true); } };
                } else {
                    miniLogo.classList.remove('relative', 'cursor-pointer', 'hover:border-mars-cyan', 'min-h-[44px]', 'min-w-[44px]');
                    const prevCardBadge = miniLogo.querySelector ? miniLogo.querySelector('[data-card-badge="1"]') : null;
                    if (prevCardBadge) prevCardBadge.remove();
                    miniLogo.removeAttribute('role');
                    miniLogo.removeAttribute('tabindex');
                    miniLogo.removeAttribute('title');
                    miniLogo.onclick = null;
                    miniLogo.onkeydown = null;
                }
            }
            const leagueNavTab = document.getElementById('nav-tab-league');
            if (leagueNavTab) {
                const canOpenLeagueOnly = Boolean(co && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('league', state.data?.config, co, state.user.coId));
                const canOpenDuelsOnly = Boolean(co && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('duels', state.data?.config, co, state.user.coId));
                const canOpenLeague = canOpenLeagueOnly || canOpenDuelsOnly;
                leagueNavTab.classList.toggle('hidden', !canOpenLeague);
                if (canOpenLeague) {
                    const icoLeague = typeof marsIcon === 'function' ? marsIcon(canOpenLeagueOnly ? 'trophy' : 'swords', 'w-4 h-4') : '';
                    leagueNavTab.innerHTML = `${icoLeague}<span>${canOpenLeagueOnly ? 'Liga' : 'Duelos'}</span>`;
                }
            }
            const stockNavTab = document.getElementById('nav-tab-stock');
            if (stockNavTab) {
                const showStockTab = typeof this.isStudentStockShortcutActive === 'function' && this.isStudentStockShortcutActive(co, state.user.coId);
                stockNavTab.classList.toggle('hidden', !showStockTab);
            }
            if (studentChipEl && co) {
                const effRoleChip = this.getEffectiveRole(co);
                const formatRoleChipName = (r) => {
                    const key = String(r || '').toUpperCase().trim();
                    if (key === 'TECNICO') return 'TÉCNICO';
                    if (key === 'OPERACIONES_IA') return 'OPERACIONES E IA';
                    return key.replace('_', ' ');
                };
                const roleChipLabel = (state.user.role === 'AUXILIAR' && co.auxRoleDept)
                    ? `AUX (${formatRoleChipName(effRoleChip)})`
                    : (state.user.role === 'AUXILIAR'
                        ? (co.auxRoleRequest?.status === 'PENDIENTE' ? 'AUX · EN ESPERA' : 'AUXILIAR')
                        : formatRoleChipName(state.user.role));
                const hasApprovedLogo = Boolean(typeof co.logo === 'string' && co.logo.trim());
                const chipLogoSrc = hasApprovedLogo ? this.escapeAttr(this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(co.logo) : co.logo) : 'logo.png';
                const canOpenCardChip = typeof gamification !== 'undefined' && (
                    gamification.isFeatureEnabled('cards', state.data?.config, co, state.user.coId) ||
                    gamification.isFeatureEnabled('medals', state.data?.config, co, state.user.coId)
                );
                const phMetaChip = this.getPhaseClockMetrics(co);
                const testPill = (co.isTestCompany || co.classGroup === 'TEST')
                    ? `<span class="hidden md:inline px-1.5 py-0.5 rounded bg-mars-pink/15 border border-mars-pink/50 text-mars-pink-soft text-[10px] font-mono font-bold">TEST</span>`
                    : '';
                studentChipEl.innerHTML = `
                    <button type="button" ${canOpenCardChip ? `onclick="ui.openCompanyCardModal('${this.escapeJsArg(state.user.coId)}', true)" title="Ver Mi Carta y Medallas"` : `onclick="ui.navigate('home')" title="Ir a Inicio"`} class="min-h-[44px] min-w-[140px] max-w-full px-1.5 sm:px-2 py-1 rounded bg-slate-900/90 border border-slate-700 hover:border-mars-cyan flex items-center gap-1.5 sm:gap-2 min-w-0 overflow-hidden transition-colors">
                        <img src="${chipLogoSrc}" alt="Logo ${this.escapeAttr(co.name || '')}" width="28" height="28" onerror="this.onerror=null;this.src='logo.png';" class="w-7 h-7 rounded object-cover border border-mars-cyan/50 shrink-0 bg-black">
                        <span class="min-w-0 text-left">
                            <span class="block text-xs font-orbitron font-black text-white uppercase truncate max-w-[135px] sm:max-w-[220px]">${this.escapeHTML(co.name || co.id)}</span>
                            <span class="text-[10px] font-mono text-mars-cyan truncate flex items-center gap-1">${typeof marsRoleIcon === 'function' ? marsRoleIcon(effRoleChip, 'w-4 h-4 hidden sm:inline-block') : ''}<span class="truncate">${this.escapeHTML(roleChipLabel)} · FASE ${this.escapeHTML(phMetaChip.phaseInfo.key)}</span></span>
                        </span>
                        ${canOpenCardChip && typeof marsIcon === 'function' ? marsIcon('award', 'w-4 h-4 text-mars-cyan') : ''}
                    </button>
                    ${testPill}`;
            }
            if (typeof this.syncStudentGearPopover === 'function') {
                this.syncStudentGearPopover();
            }
        }

        if(cloudEl) {
            const cloudDisp = state.user?.admin ? 'hidden sm:inline-flex' : 'hidden';
            const icoCloud = typeof marsIcon === 'function' ? marsIcon('cloud', 'w-4 h-4') : '';
            const icoCloudCheck = typeof marsIcon === 'function' ? marsIcon('cloud-check', 'w-4 h-4') : '';
            const icoCloudOff = typeof marsIcon === 'function' ? marsIcon('cloud-off', 'w-4 h-4') : '';
            const icoAlert = typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4') : '';
            if(state.isSyncing) {
                cloudEl.className = `min-h-[44px] ${cloudDisp} items-center gap-1 text-xs font-bold uppercase tracking-normal sm:tracking-wider px-2 sm:px-2.5 py-1 border border-mars-cyan text-mars-cyan bg-mars-cyan/10 whitespace-nowrap`;
                cloudEl.innerHTML = `${icoCloud}<span class="hidden sm:inline">Guardando...</span>`;
                cloudEl.onclick = null;
                cloudEl.removeAttribute('title');
            } else if(state._hasUnsyncedChanges) {
                cloudEl.className = `min-h-[44px] ${cloudDisp} items-center gap-1 text-xs font-bold uppercase tracking-normal sm:tracking-wider px-2 sm:px-2.5 py-1 border border-amber-400 text-amber-200 bg-amber-950/70 cursor-pointer hover:bg-amber-400 hover:text-black whitespace-nowrap`;
                cloudEl.innerHTML = `${icoAlert}<span class="inline sm:hidden">Reint.</span><span class="hidden sm:inline">Sin subir (Reintentar)</span>`;
                cloudEl.setAttribute('title', 'Hay cambios locales pendientes de subir al servidor. Pulsa para reintentar ahora');
                cloudEl.onclick = () => { if (typeof state !== 'undefined' && typeof state.pushToCloud === 'function') state.pushToCloud(false); };
            } else if(state.isCloudOnline) {
                cloudEl.className = `min-h-[44px] ${cloudDisp} items-center gap-1 text-xs font-bold uppercase tracking-normal sm:tracking-wider px-2 sm:px-2.5 py-1 border border-mars-green/60 text-mars-green bg-mars-green/10 whitespace-nowrap`;
                cloudEl.innerHTML = `${icoCloudCheck}<span class="hidden sm:inline">Guardado</span>`;
                cloudEl.onclick = null;
                cloudEl.removeAttribute('title');
            } else {
                cloudEl.className = `min-h-[44px] ${cloudDisp} items-center gap-1 text-xs font-bold uppercase tracking-normal sm:tracking-wider px-2 sm:px-2.5 py-1 border border-mars-yellow/60 text-mars-yellow bg-slate-900 cursor-pointer hover:bg-mars-yellow/20 whitespace-nowrap`;
                cloudEl.innerHTML = `${icoCloudOff}<span class="hidden sm:inline">Sin red</span>`;
                cloudEl.setAttribute('title', 'Sin conexión confirmada con el servidor. Pulsa para reintentar ahora');
                cloudEl.onclick = async () => {
                    if (typeof state !== 'undefined' && typeof state.fetchFromCloud === 'function') {
                        await state.fetchFromCloud(true);
                        if (state._hasUnsyncedChanges && typeof state.pushToCloud === 'function') {
                            state.pushToCloud(false);
                        }
                    }
                };
            }
        }

        const loginNotice = document.getElementById('login-offline-notice');
        if (loginNotice) {
            if (!state.isCloudOnline) {
                const icoWarn = typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4') : '';
                loginNotice.className = 'mt-3 pt-2 border-t border-mars-yellow/30 text-center';
                loginNotice.innerHTML = `<p class="text-xs text-mars-yellow font-mono tracking-wider inline-flex items-center justify-center gap-1.5">${icoWarn}<span>MODO LOCAL // SIN CONEXIÓN CON NUBE CDMON</span></p>`;
            } else {
                loginNotice.className = 'hidden';
                loginNotice.innerHTML = '';
            }
        }

        if (state.user) {
            this.setHUDVisibility(true);
            if (typeof auth !== 'undefined' && typeof auth.buildNav === 'function') {
                auth.buildNav(!!state.user.admin);
            }
        }

        const isLeagueTabActive = (this.current === 'contracts' && this.contractsSubTab === 'league');
        document.querySelectorAll('.nav-tab').forEach(t => {
            t.classList.remove('tab-active', 'text-mars-cyan', 'border-b-2', 'border-mars-cyan', 'bg-mars-cyan/10');
            t.setAttribute('aria-selected', 'false');
            const tabId = t.getAttribute('data-tab-id') || '';
            const oc = t.getAttribute('onclick') || '';
            let isMatch = false;
            if (tabId === 'league') {
                isMatch = isLeagueTabActive;
            } else if (tabId === 'contracts') {
                isMatch = (this.current === 'contracts' && !isLeagueTabActive);
            } else {
                isMatch = (tabId === this.current || oc.includes(`('${this.current}')`));
            }
            if (isMatch) {
                t.classList.add('tab-active', 'text-mars-cyan', 'border-b-2', 'border-mars-cyan', 'bg-mars-cyan/10');
                t.setAttribute('aria-selected', 'true');
            }
        });
        const studentMoreBtn = document.getElementById('nav-btn-student-more');
        if (studentMoreBtn) {
            const isMoreActive = ['news', 'orders', 'resolutions'].includes(this.current);
            studentMoreBtn.classList.toggle('tab-active', isMoreActive);
            studentMoreBtn.classList.toggle('text-mars-cyan', isMoreActive);
            studentMoreBtn.classList.toggle('border-b-2', isMoreActive);
            studentMoreBtn.classList.toggle('border-mars-cyan', isMoreActive);
            studentMoreBtn.classList.toggle('bg-mars-cyan/10', isMoreActive);
        }
        document.querySelectorAll('#student-nav-more-popover [data-student-more-tab]').forEach(btn => {
            const isItemActive = btn.getAttribute('data-student-more-tab') === this.current;
            btn.classList.toggle('bg-mars-cyan', isItemActive);
            btn.classList.toggle('text-black', isItemActive);
            btn.classList.toggle('text-slate-200', !isItemActive);
            btn.classList.toggle('hover:text-white', !isItemActive);
        });

        const activeTabEl = document.querySelector(`.nav-tab[data-tab-id="${isLeagueTabActive ? 'league' : this.current}"]`);
        const navContainer = document.getElementById('hud-nav');
        if (activeTabEl && navContainer && typeof window !== 'undefined' && window.innerWidth <= 640) {
            const scrollTarget = activeTabEl.offsetLeft - (navContainer.clientWidth / 2) + (activeTabEl.clientWidth / 2);
            navContainer.scrollTo({ left: Math.max(0, scrollTarget), behavior: 'smooth' });
        }

        this.updateBadges();
    },

    _ensureStudentGearMenuListeners() {
        if (this._studentGearMenuListenersBound || typeof document === 'undefined') return;
        this._studentGearMenuListenersBound = true;
        document.addEventListener('click', (ev) => {
            const pop = document.getElementById('hud-student-gear-popover');
            const btn = document.getElementById('hud-btn-gear');
            if (!pop || pop.classList.contains('hidden')) return;
            const t = ev && ev.target;
            if ((pop.contains && pop.contains(t)) || (btn && btn.contains && btn.contains(t))) return;
            this.closeStudentGearMenu();
        });
        document.addEventListener('keydown', (ev) => {
            if (ev && ev.key === 'Escape') this.closeStudentGearMenu();
        });
    },

    syncStudentGearPopover() {
        const pop = document.getElementById('hud-student-gear-popover');
        if (!pop || !state.user || state.user.isVip || state.user.isStockGuest) return;
        const isAdminUser = Boolean(state.user.admin);
        const ver = typeof APP_VERSION !== 'undefined' ? `v${APP_VERSION}` : 'v2.1.69';
        const isCalm = (typeof localStorage !== 'undefined' && localStorage.getItem('marsket_focus_mode') === 'calm');
        const isDay = typeof this.isDayMode === 'function' ? this.isDayMode() : (typeof localStorage !== 'undefined' && localStorage.getItem('marsket_theme') === 'day');
        const zoomMap = { normal: '100%', large: '110%', xlarge: '120%' };
        const storedZoom = (typeof localStorage !== 'undefined' && localStorage.getItem('marsket_text_zoom')) || 'normal';
        const zoomVal = Object.prototype.hasOwnProperty.call(zoomMap, storedZoom) ? zoomMap[storedZoom] : '100%';
        const iconFn = (n) => (typeof marsIcon === 'function' ? marsIcon(n, 'w-4 h-4') : '');
        const cloudTxt = state.isSyncing
            ? `${iconFn('cloud')}<span>Guardando...</span>`
            : (state._hasUnsyncedChanges
                ? `${iconFn('alert-triangle')}<span>Sin subir (Reintentar)</span>`
                : (state.isCloudOnline
                    ? `${iconFn('cloud-check')}<span>Guardado</span>`
                    : `${iconFn('cloud-off')}<span>Sin red (Reintentar)</span>`));
        const cloudCls = state._hasUnsyncedChanges ? 'text-amber-300' : (state.isCloudOnline ? 'text-mars-green' : 'text-mars-yellow');
        const gearOfflineDot = document.getElementById('hud-gear-offline-dot');
        if (gearOfflineDot) gearOfflineDot.classList.toggle('hidden', !state._hasUnsyncedChanges && Boolean(state.isCloudOnline));
        const needsRetryCloud = (!state.isSyncing) && (Boolean(state._hasUnsyncedChanges) || !state.isCloudOnline);
        const coGear = (!isAdminUser && state.user.coId) ? (state.data?.companies?.[state.user.coId] || null) : null;
        const stockAvailGear = !isAdminUser && typeof this.isStudentStockModuleAvailable === 'function' && this.isStudentStockModuleAvailable(coGear, state.user.coId);
        const stockActiveGear = stockAvailGear && typeof this.isStudentStockShortcutActive === 'function' && this.isStudentStockShortcutActive(coGear, state.user.coId);
        const stockToggleHtml = stockAvailGear ? `
            <button type="button" id="gear-btn-toggle-stock" role="menuitem" onclick="ui.handleToggleStudentStockAdvancedMode()" class="w-full min-h-[44px] px-2.5 rounded hover:bg-slate-800 border border-amber-500/40 bg-amber-950/20 text-left flex items-center justify-between gap-2 text-amber-200 font-bold">
                <span class="flex-1 text-left inline-flex items-center gap-2">${iconFn('trending-up')}<span>Modo Avanzado: Bolsa</span></span>
                <span class="text-[11px] font-mono font-black shrink-0 ${stockActiveGear ? 'text-mars-green' : 'text-slate-400'}">${stockActiveGear ? 'ON' : 'OFF'}</span>
            </button>` : '';
        const cloudStatusHtml = needsRetryCloud
            ? `<button type="button" onclick="if(typeof state!=='undefined' && typeof state.pushToCloud==='function'){ state.pushToCloud(false); } ui.syncStudentGearPopover();" class="min-h-[44px] px-2 -ml-1 rounded hover:bg-slate-800 ${cloudCls} font-bold text-left inline-flex items-center gap-1.5">${cloudTxt}</button>`
            : `<span class="${cloudCls} font-bold inline-flex items-center gap-1.5">${cloudTxt}</span>`;
        pop.innerHTML = `
            <div class="px-2.5 py-1.5 border-b border-slate-800 flex items-center justify-between gap-2 text-[11px] font-mono">
                ${cloudStatusHtml}
                <span class="text-slate-400 shrink-0">${this.escapeHTML(ver)}</span>
            </div>
            <button type="button" role="menuitem" onclick="ui.toggleFocusMode(); ui.syncStudentGearPopover();" class="w-full min-h-[44px] px-2.5 rounded hover:bg-slate-800 text-left flex items-center justify-between gap-2 text-slate-200">
                <span class="flex-1 text-left inline-flex items-center gap-2">${iconFn('flower')}<span>Modo Calma</span></span>
                <span class="text-[11px] font-bold shrink-0 ${isCalm ? 'text-mars-cyan' : 'text-slate-400'}">${isCalm ? 'ON' : 'OFF'}</span>
            </button>
            <button type="button" id="gear-btn-toggle-theme" role="menuitem" onclick="ui.toggleThemeMode(); ui.syncStudentGearPopover();" title="${isDay ? 'Tema actual: Día (pulsa para cambiar a Modo Noche)' : 'Tema actual: Noche (pulsa para cambiar a Modo Día)'}" class="w-full min-h-[44px] px-2.5 rounded hover:bg-slate-800 text-left flex items-center justify-between gap-2 text-slate-200">
                <span class="flex-1 text-left inline-flex items-center gap-2">${iconFn(isDay ? 'sun' : 'moon')}<span>Tema visual</span></span>
                <span class="text-[11px] font-bold shrink-0 ${isDay ? 'text-mars-cyan' : 'text-slate-400'}">${isDay ? 'DÍA' : 'NOCHE'}</span>
            </button>
            <button type="button" role="menuitem" onclick="ui.toggleTextZoom(); ui.syncStudentGearPopover();" class="w-full min-h-[44px] px-2.5 rounded hover:bg-slate-800 text-left flex items-center justify-between gap-2 text-slate-200">
                <span class="flex-1 text-left inline-flex items-center gap-2">${iconFn('type')}<span>Tamaño de texto</span></span>
                <span class="text-[11px] font-mono shrink-0 text-slate-300">${this.escapeHTML(zoomVal)}</span>
            </button>
            ${stockToggleHtml}
            <button type="button" role="menuitem" onclick="ui.closeStudentGearMenu(); ui.showGuide();" class="w-full min-h-[44px] px-2.5 rounded hover:bg-slate-800 text-left flex items-center justify-start gap-2 text-mars-cyan font-bold">
                <span class="inline-flex items-center gap-2">${iconFn(isAdminUser ? 'help-circle' : 'clipboard-list')}<span>${isAdminUser ? 'Guía' : 'Mi Chuleta (Guía)'}</span></span>
            </button>
            <button type="button" role="menuitem" onclick="ui.closeStudentGearMenu(); ui.modalChangelog();" class="w-full min-h-[44px] px-2.5 rounded hover:bg-slate-800 text-left flex items-center justify-start gap-2 text-slate-200">
                <span class="inline-flex items-center gap-2">${iconFn('rocket')}<span>Novedades</span></span>
            </button>
            <button type="button" role="menuitem" onclick="ui.closeStudentGearMenu(); ui.handleHudSuggClick();" class="w-full min-h-[44px] px-2.5 rounded hover:bg-slate-800 text-left flex items-center justify-start gap-2 text-slate-200">
                <span class="inline-flex items-center gap-2">${iconFn('lightbulb')}<span>Sugerir mejora</span></span>
            </button>
            <div class="border-t border-slate-800 pt-1">
                <button type="button" role="menuitem" onclick="ui.closeStudentGearMenu(); auth.logout();" class="w-full min-h-[44px] px-2.5 rounded hover:bg-mars-magenta/15 text-mars-magenta font-bold text-left flex items-center justify-start gap-2">
                    <span class="inline-flex items-center gap-2">${iconFn('log-out')}<span>Cerrar sesión</span></span>
                </button>
            </div>`;
    },

    toggleStudentGearMenu() {
        this._ensureStudentGearMenuListeners();
        this.syncStudentGearPopover();
        const pop = document.getElementById('hud-student-gear-popover');
        const btn = document.getElementById('hud-btn-gear');
        if (!pop) return;
        const willOpen = pop.classList.contains('hidden');
        if (willOpen) {
            if (typeof this.closeStudentNavMore === 'function') this.closeStudentNavMore();
            if (typeof this.closeHudMobileMenu === 'function') this.closeHudMobileMenu();
        }
        pop.classList.toggle('hidden', !willOpen);
        if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    },

    closeStudentGearMenu() {
        const pop = document.getElementById('hud-student-gear-popover');
        const btn = document.getElementById('hud-btn-gear');
        if (pop) pop.classList.add('hidden');
        if (btn) btn.setAttribute('aria-expanded', 'false');
    },

    _ensureHudMobileMenuListeners() {
        if (this._hudMobileMenuListenersBound || typeof document === 'undefined') return;
        this._hudMobileMenuListenersBound = true;
        document.addEventListener('click', (ev) => {
            const hdr = document.getElementById('hud-header');
            if (!hdr || hdr.getAttribute('data-mobile-menu') !== 'open') return;
            const t = ev && ev.target;
            const btn = document.getElementById('hud-btn-mobile-more');
            const bar = document.getElementById('hud-action-bar');
            if ((btn && btn.contains && btn.contains(t)) || (bar && bar.contains && bar.contains(t))) return;
            this.closeHudMobileMenu();
        });
        document.addEventListener('keydown', (ev) => {
            if (ev && ev.key === 'Escape') this.closeHudMobileMenu();
        });
    },

    closeHudMobileMenu() {
        const hdr = document.getElementById('hud-header');
        const btn = document.getElementById('hud-btn-mobile-more');
        if (hdr) hdr.removeAttribute('data-mobile-menu');
        if (btn) {
            btn.setAttribute('aria-expanded', 'false');
            btn.classList.remove('border-mars-cyan', 'text-mars-cyan');
        }
    },

    toggleHudMobileMenu() {
        this._ensureHudMobileMenuListeners();
        const hdr = document.getElementById('hud-header');
        const btn = document.getElementById('hud-btn-mobile-more');
        if (!hdr) return;
        const isOpen = hdr.getAttribute('data-mobile-menu') === 'open';
        if (isOpen) {
            this.closeHudMobileMenu();
        } else {
            if (typeof this.closeStudentGearMenu === 'function') this.closeStudentGearMenu();
            if (typeof this.closeStudentNavMore === 'function') this.closeStudentNavMore();
            hdr.setAttribute('data-mobile-menu', 'open');
            if (btn) {
                btn.setAttribute('aria-expanded', 'true');
                btn.classList.add('border-mars-cyan', 'text-mars-cyan');
            }
        }
    },

    setHUDVisibility(isLoggedIn) {
        const hdr = document.getElementById('hud-header');
        const nav = document.getElementById('hud-nav');
        const ftr = document.getElementById('hud-footer');
        const appContainer = document.getElementById('app-container') || document.querySelector('.max-w-7xl');
        const actionBar = document.getElementById('hud-action-bar');
        const navContainer = document.getElementById('nav-container');
        if (isLoggedIn) {
            const isAdminHud = Boolean(state.user && state.user.admin);
            if (appContainer) appContainer.classList.remove('hidden');
            if (hdr) hdr.classList.remove('hidden');
            if (nav) nav.classList.toggle('hidden', isAdminHud);
            if (ftr) ftr.classList.remove('hidden');
            const isVip = !!(state.user && (state.user.isVip || state.user.isStockGuest));
            const btnChangelog = document.getElementById('hud-btn-changelog');
            const btnSuggs = document.getElementById('hud-btn-suggs');
            const btnGuide = document.getElementById('hud-btn-guide');
            if (btnChangelog) btnChangelog.classList.toggle('hidden', isVip);
            if (btnSuggs) btnSuggs.classList.toggle('hidden', isVip);
            if (btnGuide) btnGuide.classList.toggle('hidden', isVip);
            if (actionBar) {
                actionBar.classList.toggle('hidden', isVip);
                actionBar.classList.toggle('grid', !isVip);
                actionBar.classList.toggle('grid-cols-1', false);
                actionBar.classList.toggle('grid-cols-4', !isVip);
                actionBar.classList.toggle('sm:flex', true);
                actionBar.style.visibility = 'visible';
            }
            if (navContainer) navContainer.style.visibility = 'visible';
        } else {
            if (ftr) ftr.classList.add('hidden');
            if (hdr) {
                hdr.classList.add('hidden');
                hdr.removeAttribute('data-mobile-menu');
            }
            const mobileMoreBtn = document.getElementById('hud-btn-mobile-more');
            if (mobileMoreBtn) {
                mobileMoreBtn.setAttribute('aria-expanded', 'false');
                mobileMoreBtn.classList.remove('border-mars-cyan', 'text-mars-cyan');
            }
            if (nav) nav.classList.add('hidden');
            if (actionBar) actionBar.style.visibility = 'hidden';
            if (navContainer) navContainer.style.visibility = 'hidden';
            if (appContainer) appContainer.classList.add('hidden');
            if (this._hudResizeObserver) {
                try { this._hudResizeObserver.disconnect(); } catch (_) {}
                this._hudResizeObserver = null;
            }
            const infoEl = document.getElementById('hud-info');
            const balEl = document.getElementById('hud-balance');
            const btnIaEl = document.getElementById('hud-btn-ia');
            const miniLogo = document.getElementById('hud-mini-logo');
            if (infoEl) {
                infoEl.innerText = 'Startup: -- · Puesto: --';
                infoEl.title = 'Startup: -- · Puesto: --';
            }
            if (balEl) { balEl.innerText = '-- €v'; balEl.classList.add('hidden'); }
            if (btnIaEl) btnIaEl.classList.add('hidden');
            if (miniLogo) {
                miniLogo.classList.add('hidden');
                miniLogo.innerHTML = '';
            }
            const sandboxBadgeEl = document.getElementById('hud-sandbox-badge');
            if (sandboxBadgeEl) {
                sandboxBadgeEl.classList.add('hidden');
                sandboxBadgeEl.innerText = '';
            }
        }
        this.syncHudStickyOffset();
    },

    syncHudStickyOffset() {
        if (typeof document === 'undefined') return;
        const hud = document.getElementById('hud-header');
        const root = document.documentElement;
        if (!root || !root.style || typeof root.style.setProperty !== 'function') return;
        const isHidden = !hud || (hud.classList && typeof hud.classList.contains === 'function' && hud.classList.contains('hidden'));
        if (isHidden) {
            if (this._lastHudH !== '0px') {
                this._lastHudH = '0px';
                root.style.setProperty('--hud-h', '0px');
            }
            return;
        }
        const rect = typeof hud.getBoundingClientRect === 'function' ? hud.getBoundingClientRect() : null;
        const visibleTopH = rect
            ? Math.max(0, Math.min(rect.height || 0, rect.bottom || 0))
            : (hud.offsetHeight || 0);
        const h = Math.ceil(visibleTopH);
        const nextVal = `${Math.max(0, h)}px`;
        if (this._lastHudH !== nextVal) {
            this._lastHudH = nextVal;
            root.style.setProperty('--hud-h', nextVal);
        }
        if (typeof ResizeObserver !== 'undefined' && !this._hudResizeObserver && typeof hud === 'object') {
            try {
                this._hudResizeObserver = new ResizeObserver(() => this.syncHudStickyOffset());
                this._hudResizeObserver.observe(hud);
            } catch (e) {}
        }
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !this._hudResizeBound) {
            this._hudResizeBound = true;
            window.addEventListener('resize', () => this.syncHudStickyOffset(), { passive: true });
        }
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !this._hudScrollBound) {
            this._hudScrollBound = true;
            const onScroll = () => {
                if (this._hudScrollRaf) return;
                const schedule = typeof window.requestAnimationFrame === 'function'
                    ? (cb) => window.requestAnimationFrame(cb)
                    : (cb) => setTimeout(cb, 16);
                let rafDone = false;
                const handle = schedule(() => {
                    rafDone = true;
                    this._hudScrollRaf = null;
                    if (typeof getComputedStyle === 'function') {
                        try {
                            const hEl = document.getElementById('hud-header');
                            if (hEl && getComputedStyle(hEl).position === 'sticky') return;
                        } catch (e) {}
                    }
                    this.syncHudStickyOffset();
                });
                if (!rafDone) this._hudScrollRaf = handle;
            };
            window.addEventListener('scroll', onScroll, { passive: true });
        }
    },
    
    render() {
        this.initEventDelegation();
        const vp = document.getElementById('viewport');
        if(!vp) return;
        const savedScrollY = typeof window !== 'undefined' ? (window.scrollY || document.documentElement.scrollTop || 0) : 0;
        const savedInnerScrolls = [];
        const savedOpenDetails = [];
        try {
            vp.querySelectorAll('.overflow-y-auto, .overflow-x-auto').forEach((el, idx) => {
                if (el.scrollTop > 0 || el.scrollLeft > 0) {
                    savedInnerScrolls.push({ id: el.id || null, idx, top: el.scrollTop, left: el.scrollLeft });
                }
            });
            vp.querySelectorAll('details[open]').forEach((det) => {
                const sum = det.querySelector('summary');
                const sumText = sum ? String(sum.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : '';
                if (det.id) savedOpenDetails.push({ id: det.id, sumText: '' });
                else if (sumText) savedOpenDetails.push({ id: '', sumText });
            });
        } catch (e) {}
        const prevHeight = vp.offsetHeight;
        if (prevHeight > 0) {
            vp.style.minHeight = prevHeight + 'px';
        }
        const activeId = typeof document !== 'undefined' && document.activeElement && document.activeElement.id ? document.activeElement.id : null;

        vp.innerHTML = '';
        if(!state.user) {
            this.setHUDVisibility(false);
            const loginScreen = document.getElementById('login-screen');
            if (loginScreen) {
                loginScreen.classList.remove('hidden');
                loginScreen.style.display = 'flex';
                loginScreen.style.opacity = '1';
                this.viewLogin(loginScreen);
            } else {
                this.viewLogin(vp);
            }
            return;
        }
        
        if (!state.user.admin && !state.user.isVip && !state.user.isStockGuest && !state.data.companies[state.user.coId]) {
            auth.logout();
            return;
        }

        const loginScreen = document.getElementById('login-screen');
        if (loginScreen && loginScreen.style.opacity !== '0' && loginScreen.style.display !== 'none') {
            loginScreen.style.display = 'none';
            loginScreen.classList.add('hidden');
        }
        this.setHUDVisibility(true);

        const role = state.user.role;
        const co = !state.user.admin ? state.data.companies[state.user.coId] : null;

        const roleAllowedMap = {
            'CEO': ['home', 'dashboard', 'contracts', 'orders', 'resolutions', 'finance', 'dossier', 'role_deliverables', 'news', 'market', 'ailog'],
            'TECNICO': ['home', 'engineering', 'tech', 'tech_workshop', 'contracts', 'dossier', 'orders', 'resolutions', 'role_deliverables', 'news', 'market', 'cart', 'ailog'],
            'FINANZAS': ['home', 'finance', 'contracts', 'dossier', 'orders', 'resolutions', 'role_deliverables', 'news', 'market', 'ailog'],
            'MARKETING': ['home', 'brand', 'campaigns', 'contracts', 'dossier', 'orders', 'resolutions', 'role_deliverables', 'news', 'ailog'],
            'OPERACIONES_IA': ['home', 'cart', 'ailog', 'contracts', 'dossier', 'orders', 'resolutions', 'role_deliverables', 'news', 'market', 'tech_workshop'],
            'OPERACIONES': ['home', 'cart', 'ailog', 'contracts', 'dossier', 'orders', 'resolutions', 'role_deliverables', 'news', 'market', 'tech_workshop'],
            'AUXILIAR': ['home', 'dashboard', 'engineering', 'contracts', 'dossier', 'orders', 'resolutions', 'role_deliverables', 'news', 'finance', 'tech', 'tech_workshop', 'brand', 'campaigns', 'cart', 'ailog', 'market']
        };

        let currentAllowed = [];
        if (state.user.isVip) {
            currentAllowed = ['news'];
            this.current = 'news';
        } else if (state.user.isStockGuest) {
            currentAllowed = ['stock', 'news'];
            if (!currentAllowed.includes(this.current)) this.current = 'stock';
        } else if (state.user.admin) {
            if (this.isCoordinatorSession()) {
                if (this.current === 'news') {
                    this.adminTab = 'orbita';
                    this.current = 'admin';
                } else if (this.current === 'dossier') {
                    this.adminTab = 'dossier';
                    this.current = 'admin';
                } else if (this.current === 'market') {
                    this.adminTab = 'market';
                    this.current = 'admin';
                }
            }
            currentAllowed = ['admin', 'market', 'dossier', 'news', 'stock'];
            if (!currentAllowed.includes(this.current)) this.current = 'admin';
        } else {
            const effectiveRole = this.getEffectiveRole(co) || role;
            const auxDept = (role === 'AUXILIAR') ? co?.auxRoleDept : null;
            const allowed = (roleAllowedMap[effectiveRole] || ['dashboard', 'contracts', 'orders', 'finance', 'dossier', 'resolutions', 'role_deliverables', 'news']).concat(['company']);
            if (typeof this.isStudentStockModuleAvailable === 'function' && this.isStudentStockModuleAvailable(co, state.user.coId)) {
                allowed.push('stock');
            }
            if (this.isTechEngineeringRole(co) && ['market', 'tech_workshop', 'tech'].includes(this.current)) {
                this.engineeringSubTab = this.current;
                this.current = 'engineering';
            }
            if (this.isOpsHubRole(co) && this.current === 'ailog') {
                this.opsSubTab = 'ailog';
                this.current = 'cart';
            }
            if (this.isMarketingHubRole(co) && this.current === 'campaigns') {
                this.mktSubTab = 'campaigns';
                this.current = 'brand';
            }
            if (!allowed.includes(this.current)) {
                const landingByRole = {
                    'TECNICO': 'engineering',
                    'FINANZAS': 'finance',
                    'OPERACIONES_IA': 'cart',
                    'OPERACIONES': 'cart',
                    'CEO': 'dashboard',
                    'MARKETING': 'brand',
                    'AUXILIAR': 'dashboard'
                };
                this.current = (role === 'AUXILIAR' ? (landingByRole[auxDept] || 'dashboard') : landingByRole[role]) || 'dashboard';
            }
            if (this.current === 'engineering' && !['market', 'tech_workshop', 'tech'].includes(this.engineeringSubTab)) {
                this.engineeringSubTab = (typeof this.getDefaultEngineeringSubTab === 'function')
                    ? this.getDefaultEngineeringSubTab(co)
                    : 'tech_workshop';
            }
        }
        
        const compass = (!state.user.admin && !state.user.isVip && !state.user.isStockGuest && co && this.current !== 'home') ? this.renderNextStepCompass(co) : '';
        const bankruptBanner = (!state.user.admin && !state.user.isVip && !state.user.isStockGuest && co && typeof this.renderBankruptcyAlertBanner === 'function')
            ? this.renderBankruptcyAlertBanner(co)
            : '';
        const alertsHub = (state.user.admin || state.user.isVip || state.user.isStockGuest) ? '' : (this.renderUnifiedAlertsBar ? this.renderUnifiedAlertsBar(co) : '');
        const topContext = compass + bankruptBanner + alertsHub;
        
        try {
            switch(this.current) {
                case 'home': vp.innerHTML = topContext; this.viewStudentHome(vp); break;
                case 'dashboard': vp.innerHTML = topContext; this.viewDashboard(vp); break;
                case 'contracts': vp.innerHTML = topContext; this.viewContracts(vp); break;
                case 'role_deliverables': vp.innerHTML = topContext; this.viewRoleDeliverables(vp); break;
                case 'news': vp.innerHTML = topContext; this.viewNewsBoard(vp); break;
                case 'market': vp.innerHTML = topContext; this.viewMarket(vp); break;
                case 'cart': vp.innerHTML = topContext; this.isOpsHubRole(co) ? this.viewOpsHub(vp) : this.viewCart(vp); break;
                case 'orders': vp.innerHTML = topContext; this.viewOrders(vp); break;
                case 'finance': vp.innerHTML = topContext; this.viewFinance(vp); break;
                case 'engineering': vp.innerHTML = topContext; this.viewEngineering(vp); break;
                case 'admin': this.viewAdmin(vp); break;
                case 'dossier': vp.innerHTML = topContext; this.viewDossier(vp); break;
                case 'brand': vp.innerHTML = topContext; this.isMarketingHubRole(co) ? this.viewMarketingHub(vp) : this.viewBrand(vp); break;
                case 'campaigns': vp.innerHTML = topContext; this.viewCampaigns(vp); break;
                case 'tech_workshop': vp.innerHTML = topContext; this.viewTechWorkshop(vp); break;
                case 'ailog': vp.innerHTML = topContext; this.viewAILog(vp); break;
                case 'tech': vp.innerHTML = topContext; this.viewTech(vp); break;
                case 'resolutions': vp.innerHTML = topContext; this.viewResolutions(vp); break;
                case 'stock': vp.innerHTML = topContext; if (typeof this.viewStockMarket === 'function') { this.viewStockMarket(vp); } else { this.viewStudentHome(vp); } break;
                case 'company': vp.innerHTML = topContext; this.viewCompany(vp); break;
                default: {
                    vp.innerHTML = topContext;
                    this.viewDashboard(vp);
                    break;
                }
            }
        } catch (err) {
            console.error('[ui.render]', err);
            vp.innerHTML = topContext + '<div class="terminal-border bg-red-950/60 border border-red-500 p-4 text-xs text-red-200 font-mono">⚠️ Error al renderizar esta vista. Recarga o cambia de pestaña.</div>';
        }
        this.updateHUD();
        this.updateNavScrollHint();
        this.syncHudStickyOffset();

        if (savedOpenDetails.length > 0 && typeof vp.querySelectorAll === 'function') {
            try {
                const allDetails = Array.from(vp.querySelectorAll('details'));
                savedOpenDetails.forEach((saved) => {
                    const match = saved.id
                        ? document.getElementById(saved.id)
                        : allDetails.find((det) => {
                            const sum = det.querySelector('summary');
                            const txt = sum ? String(sum.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) : '';
                            return txt && txt === saved.sumText;
                        });
                    if (match) match.open = true;
                });
            } catch (e) {}
        }
        if (activeId) {
            const restoredEl = document.getElementById(activeId);
            if (restoredEl && typeof restoredEl.focus === 'function') {
                try { restoredEl.focus({ preventScroll: true }); } catch (e) {}
            }
        }
        const resetScrollNow = Boolean(this._resetScrollOnNextRender);
        this._resetScrollOnNextRender = false;
        const pendingAnchorNow = this._pendingAnchorId || null;
        this._pendingAnchorId = null;
        if (typeof window !== 'undefined') {
            requestAnimationFrame(() => {
                if (prevHeight > 0) {
                    vp.style.minHeight = '';
                }
                if (pendingAnchorNow) {
                    const landed = this.scrollToAnchor(pendingAnchorNow, { highlight: true, behavior: 'smooth' });
                    if (landed) return;
                    try {
                        window.scrollTo({ top: 0, behavior: 'instant' });
                    } catch (e) {
                        try { window.scrollTo(0, 0); } catch (_e) {}
                    }
                    return;
                }
                if (resetScrollNow) {
                    try {
                        window.scrollTo({ top: 0, behavior: 'instant' });
                    } catch (e) {
                        try { window.scrollTo(0, 0); } catch (_e) {}
                    }
                    return;
                }
                if (savedInnerScrolls.length > 0) {
                    try {
                        const nextScrollEls = vp.querySelectorAll('.overflow-y-auto, .overflow-x-auto');
                        savedInnerScrolls.forEach(s => {
                            const targetEl = (s.id && document.getElementById(s.id)) || nextScrollEls[s.idx];
                            if (targetEl) {
                                if (s.top > 0) targetEl.scrollTop = s.top;
                                if (s.left > 0) targetEl.scrollLeft = s.left;
                            }
                        });
                    } catch (e) {}
                }
                if (savedScrollY > 0) {
                    window.scrollTo({ top: savedScrollY, behavior: 'instant' });
                }
            });
        }
    },

    setCronogramaSubjectFilter(subj) {
        this.cronogramaFilter = subj;
        this.render();
    },

    toggleCronograma() {
        this.cronogramaExpanded = !this.cronogramaExpanded;
        this.render();
    },

    renderCronogramaSection(overrideCoId) {
        const coId = overrideCoId || (state.user && state.user.coId);
        const co = (coId && state.data.companies) ? state.data.companies[coId] : null;
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const visibleDefs = (!state.user?.admin) ? defs.filter(d => !this.isDeliverableLocked(d.key, co)) : defs;
        const activeSubj = this.cronogramaFilter || 'ALL';
        let filteredDefs = activeSubj === 'ALL' ? visibleDefs : visibleDefs.filter(d => d.subject === activeSubj);
        const deadlinesData = (state.data.config && state.data.config.deadlines) ? state.data.config.deadlines : {};
        const schedData = (state.data.config && state.data.config.deliverableSchedule) ? state.data.config.deliverableSchedule : {};
        const getEffDeadline = (d) => (schedData[d.key] && schedData[d.key].deadline) || deadlinesData[d.key] || d.defaultDate;

        const showAll = !!this.dossierShowAll;
        const now = Date.now();
        const fifteenDaysAhead = now + (15 * 24 * 60 * 60 * 1000);

        if (!showAll) {
            const reactiveDefs = filteredDefs.filter(d => {
                const dateStr = getEffDeadline(d);
                const dTime = new Date(dateStr).getTime();
                if (!isNaN(dTime) && dTime <= fifteenDaysAhead) return true;
                const item = co?.deliverables?.[d.key];
                if (item && item.status !== 'DELIVERED_TO_TEACHER') return true;
                return false;
            });
            if (reactiveDefs.length > 0) {
                filteredDefs = reactiveDefs;
            }
        }

        // Agrupación y ordenación por Fase asignada (I a IV) y fecha límite
        const phaseOrder = { 'I': 1, 'II': 2, 'III': 3, 'IV': 4 };
        filteredDefs.sort((a, b) => {
            const pA = phaseOrder[this.getDeliverablePhase ? this.getDeliverablePhase(a.key) : (a.phase || 'I')] || 99;
            const pB = phaseOrder[this.getDeliverablePhase ? this.getDeliverablePhase(b.key) : (b.phase || 'I')] || 99;
            if (pA !== pB) return pA - pB;
            const dateA = new Date(getEffDeadline(a)).getTime() || 0;
            const dateB = new Date(getEffDeadline(b)).getTime() || 0;
            return dateA - dateB;
        });

        const subjectColors = {
            'FYQ': 'text-mars-cyan border-mars-cyan bg-mars-cyan/10',
            'LYE': 'text-mars-yellow border-mars-yellow bg-mars-yellow/10',
            'ECO': 'text-mars-green border-mars-green bg-mars-green/10',
            'MAT': 'text-amber-400 border-amber-400 bg-amber-400/10',
            'LEN': 'text-mars-magenta border-mars-magenta bg-mars-magenta/10',
            'ING': 'text-cyan-300 border-slate-700 bg-mars-cyan/10'
        };

        const subjectNavButtons = [
            { id: 'ALL', label: `TODOS (${visibleDefs.length})` },
            { id: 'FYQ', label: 'FYQ' },
            { id: 'LYE', label: 'LYE' },
            { id: 'ECO', label: 'ECO' },
            { id: 'MAT', label: 'MAT' },
            { id: 'LEN', label: 'LEN' },
            { id: 'ING', label: 'ING' }
        ].map(btn => `
            <button type="button" role="tab" aria-selected="${activeSubj === btn.id}" onclick="ui.setCronogramaSubjectFilter('${btn.id}')" class="min-h-[44px] px-3 py-2 text-xs font-bold uppercase transition-colors whitespace-nowrap ${activeSubj === btn.id ? 'bg-mars-cyan text-black' : 'bg-slate-900 text-slate-200 hover:text-white border border-slate-700'}">
                ${btn.label}
            </button>
        `).join('');

        const deadlineCardsHtml = filteredDefs.length === 0
            ? `<div class="col-span-full p-6 bg-slate-900/40 border border-slate-800 text-center rounded"><p class="text-xs font-mono text-slate-400 uppercase inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>No hay entregables activos en esta fase. Se habilitarán según el cronograma oficial.</span></p></div>`
            : filteredDefs.map(d => {
            const dateStr = getEffDeadline(d);
            const item = co?.deliverables?.[d.key];
            const isDeliveredToTeacher = item && (item.status === 'DELIVERED_TO_TEACHER' || item.status === 'DOCENTE_REVIEW_DELIVERABLE' || item.status === 'REVIEWED' || item.status === 'ACCEPTED');
            const isPendingCeo = item && item.status === 'SUBMITTED_TO_CEO';
            const isWorkshopWork = item && (item.status === 'DRAFT_TECNICO' || item.status === 'EN_TALLER_OPERARIO');
            const isReturned = item && (item.status === 'CEO_REVISION' || item.status === 'DEVUELTO_A_TECNICO' || item.status === 'RETURNED_BY_CEO' || item.status === 'RETURNED_BY_TEACHER');
            const isDelivered = isDeliveredToTeacher;

            let st;
            if (isDeliveredToTeacher) {
                st = item?.autoEscalatedByDeadline
                    ? { text: "⚡ ELEVADO POR PLAZO", class: "bg-amber-950/70 text-amber-300 border border-amber-400 font-black" }
                    : { text: "✅ ENTREGADO AL DOCENTE", class: "bg-mars-green/20 text-mars-green border border-mars-green/60 font-black shadow-[0_0_8px_rgba(0,255,102,0.2)]" };
            } else if (isPendingCeo) {
                st = { text: "🟡 EN REVISIÓN DEL CEO", class: "bg-mars-yellow/20 text-mars-yellow border border-mars-yellow/60 font-black" };
            } else if (isWorkshopWork) {
                st = { text: "⚙️ EN TALLER (SIN ENTREGAR)", class: "bg-slate-900/90 text-cyan-300 border border-slate-700 font-bold" };
            } else if (isReturned) {
                st = { text: "🔴 SUBSANACIÓN REQUERIDA", class: "bg-red-950/60 text-red-400 border border-red-500 font-black" };
            } else {
                st = this.getDeadlineStatus(dateStr, isDelivered);
            }

            const sBadge = subjectColors[d.subject] || 'text-white border-white bg-white/10';
            const displayDate = String(dateStr).replace('T', ' ');
            const currPhase = this.getDeliverablePhase ? this.getDeliverablePhase(d.key) : (d.phase || 'I');

            return `
            <div class="terminal-border bg-slate-950 p-3.5 sm:p-4 border border-slate-800 flex flex-col justify-between hover:border-mars-cyan/60 transition-all">
                <div>
                    <div class="flex justify-between items-center mb-2 flex-wrap gap-1.5">
                        <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-xs font-black uppercase px-2 py-0.5 bg-black border border-mars-cyan text-mars-cyan">FASE ${this.escapeHTML(currPhase)}</span>
                            <span class="text-xs font-black uppercase px-2 py-0.5 border ${sBadge}">${this.escapeHTML(d.subject)} • ${this.escapeHTML(d.weight)}</span>
                        </div>
                        <span class="text-[11px] font-black uppercase px-2 py-0.5 rounded inline-flex items-center gap-1 ${st.class}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(st.text), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(st.text)}</span>
                    </div>
                    <h4 class="text-white font-bold text-xs sm:text-sm uppercase leading-snug mb-1.5 break-words">${this.escapeHTML(d.name)}</h4>
                    <span class="text-xs text-slate-300 block mb-2.5 uppercase font-mono">Resp: ${this.escapeHTML(d.role.replace('_',' '))}</span>
                </div>
                <div class="flex justify-between items-center text-xs font-mono text-white pt-2 border-t border-slate-800 gap-2">
                    <span class="text-slate-300 text-xs uppercase">Límite:</span>
                    <span class="font-bold tracking-tight">${this.escapeHTML(displayDate)}</span>
                </div>
            </div>`;
        }).join('');

        const contextualBanner = showAll ? `
        <div class="mb-4 p-3 bg-mars-yellow/10 border-l-4 border-mars-yellow text-slate-200 text-xs font-mono flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div>
                <span class="text-mars-yellow font-bold uppercase tracking-wider inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('globe', 'w-4 h-4 shrink-0') : ''}<span>Todas las fases:</span></span>
                <span class="text-slate-300"> Mostrando el curso completo (${filteredDefs.length} entregas).</span>
            </div>
            <button type="button" onclick="ui.toggleDossierShowAll()" class="min-h-[44px] px-3 py-1.5 bg-mars-cyan text-black hover:bg-white text-xs font-black uppercase tracking-wider transition-colors shrink-0 inline-flex items-center justify-center gap-1.5">
                ${typeof marsIcon === 'function' ? marsIcon('target', 'w-4 h-4 shrink-0') : ''}<span>Próximos 15 días</span>
            </button>
        </div>` : `
        <div class="mb-4 p-3 bg-mars-cyan/10 border-l-4 border-mars-cyan text-slate-200 text-xs font-mono flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div>
                <span class="text-mars-cyan font-bold uppercase tracking-wider inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('target', 'w-4 h-4 shrink-0') : ''}<span>Próximos 15 días y pendientes:</span></span>
                <span class="text-slate-300"> Mostrando ${filteredDefs.length} entregas próximas o por completar.</span>
            </div>
            <button type="button" onclick="ui.toggleDossierShowAll()" class="min-h-[44px] px-3 py-1.5 bg-mars-yellow text-black hover:bg-white text-xs font-black uppercase tracking-wider transition-colors shrink-0 inline-flex items-center justify-center gap-1.5">
                ${typeof marsIcon === 'function' ? marsIcon('globe', 'w-4 h-4 shrink-0') : ''}<span>Ver todas (${visibleDefs.length})</span>
            </button>
        </div>`;

        return `
        <div class="terminal-border bg-mars-card p-4 sm:p-6 border-t-4 border-t-mars-yellow mb-8">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3 border-b border-mars-border pb-3">
                <div>
                    <h3 class="font-orbitron text-mars-yellow text-sm sm:text-base uppercase tracking-tighter font-black flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('calendar', 'w-5 h-5 shrink-0') : ''}<span>Calendario de Entregas</span></h3>
                    <p class="text-xs text-slate-300 mt-1">Fechas límite y estado real de cada entregable.</p>
                </div>
            </div>

            <!-- Contexto explicativo de visualización -->
            ${contextualBanner}

            <!-- Filtros por Materia -->
            <div role="tablist" aria-label="Filtrar entregables por asignatura" class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-2 pb-2 mb-4">
                ${subjectNavButtons}
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                ${deadlineCardsHtml}
                ${(activeSubj === 'ALL') ? `
                <div class="terminal-border bg-slate-950 p-4 border border-mars-green/50 col-span-full flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mt-1">
                    <div>
                        <div class="flex items-center gap-2 mb-1">
                            <span class="text-xs font-black uppercase px-2 py-0.5 bg-black border border-mars-green text-mars-green">FASE V // 19/05/2027</span>
                            <span class="text-xs text-mars-green font-mono font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''}<span>CONCURSO FINAL</span></span>
                        </div>
                        <h4 class="text-white font-bold text-sm uppercase leading-snug">Culminación del Proyecto MARS-KET</h4>
                        <p class="text-xs text-slate-300 mt-0.5">Lanzamiento oficial de prototipos definitivos (1 finalista por clase A–F), podio y 6 galardones oficiales.</p>
                    </div>
                    <div class="flex flex-col sm:items-end gap-2 shrink-0">
                        <div class="text-left sm:text-right">
                            <span class="text-xs text-slate-400 font-mono block">Fecha del Evento:</span>
                            <span class="text-sm font-orbitron font-bold text-mars-green">19/05/2027</span>
                        </div>
                        <button type="button" onclick="ui.openPhaseVNews()" class="min-h-[44px] px-3.5 py-2 bg-mars-green text-black font-black text-xs uppercase hover:bg-white transition-all inline-flex items-center justify-center gap-1.5">
                            ${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''}<span>Ir al Tablón Fase V →</span>
                        </button>
                    </div>
                </div>` : ''}
            </div>
        </div>`;
    },

    renderDocBadge(title, docObj, short=false, coId=null, docKey=null) {
        if (!docObj) {
            return `<div class="bg-black/60 border border-mars-border border-dashed p-3 mb-2 flex justify-between items-center gap-2 text-xs"><span class="text-slate-300 font-bold uppercase break-words">${this.escapeHTML(title)}</span><span class="text-mars-magenta font-black uppercase shrink-0">[PENDIENTE]</span></div>`;
        }
        const item = (typeof docObj === 'object' && docObj !== null)
            ? (docObj.driveUrl ? docObj : { ...docObj, driveUrl: docObj.dataUrl || docObj.url || '' })
            : { driveUrl: String(docObj || '') };
        const isValidDriveUrl = item.driveUrl && GOOGLE_DRIVE_REGEX.test(item.driveUrl);
        const status = item.status || 'DELIVERED_TO_TEACHER';
        
        let statusBadgeHtml = '';
        const isResubmitted = status === 'DELIVERED_TO_TEACHER' && Boolean(item.resubmittedAfterTeacherReturn);
        if (status === 'SUBMITTED_TO_CEO') {
            statusBadgeHtml = `<span class="bg-mars-yellow/20 text-mars-yellow border border-mars-yellow px-2 py-0.5 text-[10px] font-black uppercase inline-block max-w-full whitespace-normal break-words leading-snug">[PENDIENTE SUPERVISIÓN CEO]</span>`;
        } else if (status === 'DRAFT_TECNICO') {
            statusBadgeHtml = `<span class="bg-slate-900 text-slate-300 border border-slate-600 px-2 py-0.5 text-[10px] font-black uppercase inline-flex items-center gap-1 max-w-full whitespace-normal break-words leading-snug">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-3.5 h-3.5 shrink-0') : ''}<span>BORRADOR TÉCNICO</span></span>`;
        } else if (status === 'EN_TALLER_OPERARIO') {
            statusBadgeHtml = `<span class="bg-slate-900/90 text-cyan-300 border border-slate-700 px-2 py-0.5 text-[10px] font-black uppercase inline-flex items-center gap-1 max-w-full whitespace-normal break-words leading-snug">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-3.5 h-3.5 shrink-0') : ''}<span>EN TALLER OPERACIONES</span></span>`;
        } else if (status === 'DEVUELTO_A_TECNICO') {
            statusBadgeHtml = `<span class="bg-amber-950/60 text-amber-300 border border-amber-500 px-2 py-0.5 text-[10px] font-black uppercase inline-block max-w-full whitespace-normal break-words leading-snug">[↩ DEVUELTO EN TALLER]</span>`;
        } else if (status === 'CEO_REVISION' || status === 'RETURNED_BY_CEO' || status === 'RETURNED_BY_TEACHER') {
            const isTeacher = !!item.returnByTeacher || status === 'RETURNED_BY_TEACHER';
            statusBadgeHtml = `<span class="bg-mars-magenta/20 text-mars-magenta border border-mars-magenta px-2 py-0.5 text-[10px] font-black uppercase inline-flex items-center gap-1 max-w-full whitespace-normal break-words leading-snug">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>${isTeacher ? 'SUBSANACIÓN DOCENTE' : 'REVISIÓN REQUERIDA CEO'}</span></span>`;
        } else if (isResubmitted) {
            statusBadgeHtml = `<span class="bg-mars-cyan/25 text-mars-cyan border border-mars-cyan px-2 py-0.5 text-xs font-black uppercase inline-flex items-center gap-1 max-w-full whitespace-normal break-words leading-snug">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-3.5 h-3.5 shrink-0') : ''}<span>SUBSANADO POR CEO · REVISAR</span></span>`;
        } else if (item.autoEscalatedByDeadline) {
            statusBadgeHtml = `<span class="bg-amber-500/20 text-amber-300 border border-amber-400/60 px-2 py-0.5 text-[10px] font-black uppercase inline-flex items-center gap-1 max-w-full whitespace-normal break-words leading-snug">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>ELEVADO POR PLAZO</span></span>`;
        } else {
            statusBadgeHtml = `<span class="bg-mars-green/20 text-mars-green border border-mars-green px-2 py-0.5 text-[10px] font-black uppercase inline-block max-w-full whitespace-normal break-words leading-snug">[✓ ENTREGADO A DOCENTE]</span>`;
        }

        const isDeliveredToTeacherStatus = (status === 'DELIVERED_TO_TEACHER' || status === 'DOCENTE_REVIEW_DELIVERABLE' || status === 'REVIEWED' || status === 'ACCEPTED');
        let teacherSubsanarBtn = '';
        if (state.user && state.user.admin && coId && docKey) {
            if (status === 'CEO_REVISION' || status === 'RETURNED_BY_TEACHER') {
                teacherSubsanarBtn = `<span class="inline-flex items-center px-2.5 py-1 text-[10px] bg-slate-900 border border-red-500/40 text-red-300 rounded font-mono uppercase">↩ Esperando subsanación</span>`;
            } else if (isDeliveredToTeacherStatus) {
                teacherSubsanarBtn = `
                <button type="button" onclick="ui.modalTeacherReturnDeliverable('${this.escapeJsArg(coId)}', '${this.escapeJsArg(docKey)}')" class="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-red-950/60 border border-red-500/50 text-red-300 hover:bg-red-900/60 hover:text-white rounded transition-colors font-bold uppercase min-h-[44px]" title="Requerir subsanación a la startup">
                    <span>↩ Subsanar</span>
                </button>`;
            } else {
                teacherSubsanarBtn = `<span class="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] bg-slate-900 border border-slate-700 text-slate-400 rounded font-mono uppercase">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>En flujo interno</span></span>`;
            }
        }

        let actionHtml = '';
        if (isValidDriveUrl) {
            const tipoDoc = item.driveUrl.includes('/document/') ? 'Doc'
              : item.driveUrl.includes('/spreadsheets/') ? 'Sheet'
              : item.driveUrl.includes('/presentation/') ? 'Slide'
              : item.driveUrl.includes('/folders/') ? 'Carpeta'
              : 'Archivo Drive';
            const safeHref = this.sanitizeDriveUrl ? this.sanitizeDriveUrl(item.driveUrl) : encodeURI(item.driveUrl).replace(/"/g, '&quot;');
            actionHtml = `<div class="flex items-center gap-2 flex-wrap w-full">
  ${statusBadgeHtml}
  ${safeHref ? `<a href="${safeHref}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-slate-900/90 text-cyan-300 border border-slate-700 rounded hover:bg-slate-900/90 transition-colors min-h-[44px]">
    <span>Abrir ${tipoDoc} ↗</span>
  </a>` : ''}
  ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(item.driveUrl) : ''}
  ${teacherSubsanarBtn}
</div>`;
        } else {
            actionHtml = `<div class="flex items-center gap-2 flex-wrap w-full">${statusBadgeHtml}<span class="text-xs text-amber-500/80 font-mono italic">Sin enlace de Google Drive adjunto</span>${teacherSubsanarBtn}</div>`;
        }

        const dateStr = item.updatedAt || item.date || '';
        const isTeacherOrigin = !!item.returnByTeacher;
        const subDlCard = (isTeacherOrigin && item.subsanacionDeadline) ? String(item.subsanacionDeadline) : '';
        const subDlCardLabel = (subDlCard && typeof state.formatSubsanacionDeadlineLabel === 'function')
            ? state.formatSubsanacionDeadlineLabel(subDlCard)
            : subDlCard;
        const subDlCardBadge = subDlCard ? this.getDeadlineStatus(subDlCard) : null;
        const reasonBanner = (status === 'CEO_REVISION' && (item.returnReason || item.returnReasonId))
            ? `<div class="mt-2 bg-red-950/50 border border-red-500/40 p-2 text-[11px] text-red-300 rounded space-y-1">
                <div><strong class="text-red-400 uppercase">Motivo de Subsanación (${isTeacherOrigin ? 'Claustro Docente' : 'CEO'}):</strong> ${this.escapeHTML(item.returnReason || item.returnReasonId)}</div>
                ${subDlCard ? `<div class="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-amber-200"><span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Plazo subsanación: <strong class="text-white">${this.escapeHTML(subDlCardLabel)}</strong></span></span>${subDlCardBadge ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded ${subDlCardBadge.class}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(subDlCardBadge.text), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(subDlCardBadge.text)}</span>` : ''}</div>` : ''}
            </div>`
            : '';
        const resubmittedAtLabel = item.resubmittedAt ? String(item.resubmittedAt).slice(0, 16).replace('T', ' ') : '';
        const resubTimeTag = (item.resubmittedOnTime === true)
            ? ` <span class="px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 font-bold">✓ En plazo</span>`
            : (item.resubmittedOnTime === false
                ? ` <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-950/70 border border-red-500/60 text-red-300 font-bold">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0') : ''}<span>Fuera de plazo</span></span>`
                : '');
        const resubmittedNote = isResubmitted
            ? `<div class="mt-2 bg-cyan-950/60 border border-mars-cyan/60 p-2 text-[11px] text-cyan-100 rounded font-mono"><strong class="text-mars-cyan uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-3.5 h-3.5 shrink-0') : ''}<span>Reenviado tras subsanación${resubmittedAtLabel ? ` (${this.escapeHTML(resubmittedAtLabel)})` : ''}:</span></strong>${resubTimeTag} Revisa el documento y guarda la calificación para cerrar el aviso.</div>`
            : '';

        return `<div class="${isResubmitted ? 'bg-cyan-950/25 border-2 border-mars-cyan ring-1 ring-mars-cyan/50' : 'bg-mars-cyan/10 border border-mars-cyan/60'} p-3 mb-2 text-xs rounded">
                    <div class="mb-2">
                        <span class="text-mars-cyan font-bold uppercase block break-words leading-snug">${this.escapeHTML(title)}</span>
                        <span class="text-[10px] text-slate-300 font-mono block mt-0.5">GOOGLE DRIVE | ${this.escapeHTML(String(dateStr).slice(0,10))}</span>
                    </div>
                    ${actionHtml}
                    ${reasonBanner}
                    ${resubmittedNote}
                </div>`;
    },
    
    isDeliverableLocked(docKey, co) {
        if (typeof state !== 'undefined' && typeof state.isDeliverableLocked === 'function') {
            return state.isDeliverableLocked(docKey, co);
        }
        if (state.user?.admin) return false;
        const comp = co || (state.data?.companies?.[state.user?.coId]);
        if (comp?.unlockAllContracts === true) return false;
        const docObj = comp?.deliverables?.[docKey];
        if (docObj && docObj.driveUrl) {
            if (docKey !== 'hoja_taller_fyq' || docObj.status === 'SUBMITTED_TO_CEO' || docObj.status === 'DELIVERED_TO_TEACHER') {
                return false;
            }
        }
        const sched = (state.data?.config?.deliverableSchedule && state.data.config.deliverableSchedule[docKey]) || {};
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const def = defs.find(d => d.key === docKey) || {};
        if (sched.openDate) {
            const explicitTime = new Date(sched.openDate).getTime();
            if (!isNaN(explicitTime)) return Date.now() < explicitTime;
        }
        const phaseOrd = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
        const manualPhase = String(state.data?.config?.currentPhase || '').trim().toUpperCase();
        const docPhase = String(sched.phase || def.phase || 'I').toUpperCase();
        if (phaseOrd[manualPhase] && phaseOrd[docPhase]) {
            return phaseOrd[docPhase] > phaseOrd[manualPhase];
        }
        const openDate = def.defaultOpenDate;
        if (!openDate) return false;
        const openTime = new Date(openDate).getTime();
        if (isNaN(openTime)) return false;
        return Date.now() < openTime;
    },

    isPhaseUnlocked(phaseId, co) {
        if (typeof state !== 'undefined' && typeof state.isPhaseUnlocked === 'function') {
            return state.isPhaseUnlocked(phaseId, co);
        }
        if (!phaseId) return true;
        if (state.user?.admin) return true;
        const comp = co || (state.data?.companies?.[state.user?.coId]);
        if (comp?.unlockAllContracts === true) return true;

        const phaseOrd = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
        const manualPhase = String(state.data?.config?.currentPhase || '').trim().toUpperCase();
        if (phaseOrd[manualPhase] && phaseOrd[phaseId]) {
            return phaseOrd[phaseId] <= phaseOrd[manualPhase];
        }

        const pDefs = (typeof PROJECT_PHASES_DEF !== 'undefined') ? PROJECT_PHASES_DEF : {};
        const pDef = pDefs[phaseId];
        if (pDef && pDef.startDate) {
            const startTime = new Date(pDef.startDate + 'T00:00:00').getTime();
            if (!isNaN(startTime) && Date.now() >= startTime) {
                return true;
            }
        }
        if (phaseId === 'I') return true;

        const defs = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).filter(d => (this.getDeliverablePhase ? this.getDeliverablePhase(d.key) : (d.phase || 'I')) === phaseId);
        if (defs.length > 0 && defs.some(d => !this.isDeliverableLocked(d.key, comp))) {
            return true;
        }
        return false;
    },

    renderDriveShareStep1Box(checkboxId, extraHint = '') {
        const safeId = this.escapeAttr(checkboxId || 'confirm-drive-share-step1');
        return `
        <div class="p-3 bg-amber-950/35 border-2 border-amber-400/70 rounded space-y-2 mb-2">
            <div class="flex items-start gap-2">
                ${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 text-mars-cyan shrink-0 mt-0.5') : ''}
                <div class="text-xs font-sans text-amber-100 leading-snug">
                    <strong class="text-amber-300 uppercase font-mono block text-[11px]">PASO 1 OBLIGATORIO — Permisos de Lectura en Google Drive:</strong>
                    <span>En tu Google Doc/Drive pulsa <strong>Compartir</strong> ➔ Acceso general ➔ <strong>«Fomento centros de enseñanza (Lector)»</strong>.${extraHint ? ' ' + this.escapeHTML(extraHint) : ''}</span>
                </div>
            </div>
            <label class="mars-checkbox-label text-xs text-white font-bold cursor-pointer bg-black/50 border border-amber-500/40 px-2.5 py-1.5 rounded w-full">
                <input type="checkbox" id="${safeId}" class="mars-touch-input">
                <span class="mars-checkbox-visual"></span>
                <span class="text-[11px] font-sans">✓ He compartido el documento con «Fomento centros de enseñanza (Lector)»</span>
            </label>
        </div>`;
    },

    getDeliverableLockBadgeHtml(docKey, co, docObj) {
        const sched = (state.data.config?.deliverableSchedule && state.data.config.deliverableSchedule[docKey]) || {};
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const def = defs.find(d => d.key === docKey) || {};
        const openDate = sched.openDate || def.defaultOpenDate;
        const isLocked = this.isDeliverableLocked(docKey, co);
        if (isLocked) {
            return `<span class="text-xs font-mono font-bold text-amber-400 bg-amber-400/10 border border-amber-400/30 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>BLOQUEADO HASTA ${new Date(openDate).toLocaleString()}</span></span>`;
        }
        const st = (typeof docObj === 'object' && docObj !== null) ? docObj.status : (typeof docObj === 'string' && docObj ? 'DELIVERED_TO_TEACHER' : '');
        const isDelivered = st === 'DELIVERED_TO_TEACHER' || st === 'REVIEWED' || st === 'ACCEPTED' || st === 'APPROVED';
        const dlDate = sched.deadline || (state.data.config?.deadlines && state.data.config.deadlines[docKey]) || def.defaultDate;
        const dlTs = dlDate ? new Date(dlDate).getTime() : 0;
        const isExpired = Boolean(dlTs && !isNaN(dlTs) && Date.now() > dlTs);
        if (isDelivered) {
            return `<span class="text-xs font-mono font-bold text-mars-green bg-mars-green/10 border border-mars-green/30 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-3.5 h-3.5 shrink-0') : ''}<span>ENTREGADO</span></span>`;
        }
        if (isExpired) {
            return `<span class="text-xs font-mono font-bold text-red-300 bg-red-950/70 border border-red-500/70 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('red') : ''}<span>PLAZO EXPIRADO</span></span>`;
        }
        return `<span class="text-xs font-mono font-bold text-mars-green bg-mars-green/10 border border-mars-green/30 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>ACTIVO / EN PLAZO</span></span>`;
    },

    renderOverdueDeliverablesAlertBanner() {
        if (!state.user || state.user.admin || state.user.isVip || !state.user.coId) return '';
        const co = state.data?.companies?.[state.user.coId];
        if (!co) return '';
        const effRole = this.getEffectiveRole(co);
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const docs = co.deliverables || {};
        const now = Date.now();

        const overdueList = defs.filter(def => {
            if (!def || !def.key) return false;
            const p = this.getDeliverablePhase ? this.getDeliverablePhase(def.key) : (def.phase || 'I');
            if (!this.isPhaseUnlocked(p, co) || this.isDeliverableLocked(def.key, co)) return false;
            const normRole = def.role === 'OPERACIONES' ? 'OPERACIONES_IA' : def.role;
            if (effRole !== 'CEO' && effRole !== normRole) return false;

            const sched = (state.data.config?.deliverableSchedule && state.data.config.deliverableSchedule[def.key]) || {};
            const dlDate = sched.deadline || (state.data.config?.deadlines && state.data.config.deadlines[def.key]) || def.defaultDate;
            const dlTs = dlDate ? new Date(dlDate).getTime() : 0;
            if (!dlTs || isNaN(dlTs) || now <= dlTs) return false;

            const docItem = docs[def.key];
            const st = (typeof docItem === 'object' && docItem) ? docItem.status : (typeof docItem === 'string' && docItem ? 'DELIVERED_TO_TEACHER' : 'PENDING');
            return st !== 'DELIVERED_TO_TEACHER' && st !== 'REVIEWED' && st !== 'ACCEPTED' && st !== 'APPROVED';
        });

        if (overdueList.length === 0) return '';

        return `
        <div role="alert" class="mb-5 p-4 bg-red-950/60 border-2 border-red-500 rounded shadow-[0_0_15px_rgba(239,68,68,0.25)] space-y-2">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div class="flex items-center gap-2">
                    ${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-5 h-5 text-red-400 shrink-0') : ''}
                    <h4 class="font-orbitron font-black text-xs sm:text-sm text-red-300 uppercase tracking-wider">
                        ALERTA DE ENTREGA VENCIDA (${overdueList.length} documento${overdueList.length > 1 ? 's' : ''} sin entregar)
                    </h4>
                </div>
                <button type="button" onclick="ui.navigate('role_deliverables')" class="min-h-[44px] px-3.5 py-1.5 bg-red-600 hover:bg-white hover:text-black text-white font-black uppercase text-xs rounded transition-colors shrink-0 inline-flex items-center justify-center gap-1.5">
                    ${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''}<span>Ir a Entregables →</span>
                </button>
            </div>
            <ul class="space-y-1 text-xs font-mono text-red-100 pl-1">
                ${overdueList.map(d => `
                    <li>• <strong>${this.escapeHTML(d.name || d.key)}</strong> <span class="text-amber-300">[Resp: ${this.escapeHTML((d.role || '').replace('_', ' '))}]</span> — Plazo expirado y pendiente de entrega.</li>
                `).join('')}
            </ul>
        </div>`;
    },

    modalCeoReturnDeliverable(docKey) {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const reasons = (typeof CEO_RETURN_REASONS !== 'undefined' ? CEO_RETURN_REASONS : [
            { id: "ENLACE_INVALIDO", label: "Enlace a Google Drive inexistente o con formato incorrecto" },
            { id: "PERMISOS_BLOQUEADOS", label: "Documento sin permisos de acceso/lectura para el equipo docente" },
            { id: "PLANTILLA_INCORRECTA", label: "No se ha utilizado la plantilla oficial corporativa/curricular" },
            { id: "CHECKLIST_INCOMPLETO", label: "Faltan apartados obligatorios según la guía de la materia" },
            { id: "DISCREPANCIA_DATOS", label: "Discrepancia entre datos de la app y el documento adjunto" },
            { id: "REVISION_PENDIENTE", label: "Requiere subsanación técnica interna antes de elevar a evaluación" }
        ]);

        const optionsHtml = reasons.map(r => `<option value="${this.escapeHTML(r.id)}">${this.escapeHTML(r.label)}</option>`).join('');

        const html = `
            <div class="space-y-3">
                <p class="text-xs text-slate-300 leading-relaxed">Selecciona el motivo tipificado para devolver este entregable al departamento responsable. No se permite texto libre (directiva RGPD/Gobernanza).</p>
                <div>
                    <label for="ceo-return-reason" class="text-xs text-mars-yellow font-bold uppercase block mb-1">Motivo Tipificado de Devolución</label>
                    <select id="ceo-return-reason" class="w-full min-h-[44px] bg-slate-900 border border-mars-yellow p-2.5 text-base sm:text-xs text-white outline-none focus:border-white">
                        <option value="" selected disabled>-- Selecciona un motivo tipificado --</option>
                        ${optionsHtml}
                    </select>
                </div>
                <div>
                    <label for="ceo-return-drive-url" class="text-xs text-mars-cyan font-bold uppercase flex items-center gap-1.5 mb-1">
                        ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Documento con Correcciones / Observaciones en Google Docs (Opcional)</span>
                    </label>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="url" id="ceo-return-drive-url" placeholder="https://docs.google.com/document/d/..." class="flex-1 min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-mars-cyan font-mono outline-none focus:border-mars-cyan">
                        ${this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('ceo-return-drive-url') : ''}
                    </div>
                    <p class="text-[10px] text-slate-400 mt-1 font-sans">Adjunta un enlace con permisos de lectura para que el equipo consulte las indicaciones exactas.</p>
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-ceo-return-deliverable" onclick="ui.confirmCeoReturnDeliverable('${this.escapeJsArg(docKey)}')" class="w-full sm:w-auto min-h-[44px] bg-red-700 text-white font-black px-5 py-2.5 text-xs uppercase hover:bg-white hover:text-red-700 transition-all border border-red-500">Devolver para Subsanación</button>`;
        this.showModal("Supervisión CEO: Devolver para Subsanación", html, actions);
    },

    confirmCeoReturnDeliverable(docKey) {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const el = document.getElementById('ceo-return-reason');
        if (!el) return;
        const reasonId = el.value;
        if (!reasonId) {
            if (this.highlightInvalidField) this.highlightInvalidField('', el);
            return this.notify("Selecciona primero un motivo tipificado de devolución.", "warning");
        }
        const elDrive = document.getElementById('ceo-return-drive-url');
        const check = this.validateStudentDriveUrl(elDrive ? elDrive.value : '', elDrive, { required: false, label: 'observaciones' });
        if (!check.valid) return;
        return this.runWithDriveAccessGate(check.url, elDrive, { label: 'las observaciones', submitBtnId: 'btn-ceo-return-deliverable' }, () => {
            if (this.acquireActionLock && !this.acquireActionLock('ceo-return-' + docKey, 1500)) return;
            this.closeModal();
            state.returnDeliverableByCEO(docKey, reasonId, check.url);
        });
    },

    renderSubsanacionDaysPickerHtml(inputId, previewId, defaultDays = 3, inputTagOverride = '') {
        const safeDef = Math.max(3, Math.min(45, parseInt(defaultDays, 10) || 3));
        const presets = [3, 5, 7, 14, 21];
        const previewStr = (typeof state.computeMadridSubsanacionDeadline === 'function' && typeof state.formatSubsanacionDeadlineLabel === 'function')
            ? state.formatSubsanacionDeadlineLabel(state.computeMadridSubsanacionDeadline(safeDef))
            : `${safeDef} días`;
        const inputTag = inputTagOverride || `<input type="number" id="${this.escapeAttr(inputId)}" min="3" max="45" step="1" value="${safeDef}" oninput="ui.updateSubsanacionDeadlinePreview('${this.escapeJsArg(inputId)}', '${this.escapeJsArg(previewId)}')" class="w-20 min-h-[44px] sm:min-h-[36px] bg-black border border-mars-cyan/60 text-white text-center font-mono text-sm font-bold px-2 py-1 rounded outline-none focus:border-white">`;
        return `
            <div class="bg-slate-950/70 border border-slate-700 rounded p-2.5 space-y-2">
                <label for="${this.escapeAttr(inputId)}" class="text-xs text-mars-cyan font-bold uppercase flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Plazo para subsanar (mínimo 3 días)</span></label>
                <div class="flex flex-wrap items-center gap-1.5">
                    ${presets.map(d => `<button type="button" onclick="ui.setSubsanacionDaysPreset('${this.escapeJsArg(inputId)}', '${this.escapeJsArg(previewId)}', ${d})" class="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan text-xs font-mono font-bold rounded transition-colors">${d}d</button>`).join('')}
                    ${inputTag}
                    <span class="text-[11px] font-mono text-slate-300">días</span>
                </div>
                <p id="${this.escapeAttr(previewId)}" class="text-[11px] font-mono text-amber-200">Límite: ${this.escapeHTML(previewStr)} (hora Madrid)</p>
            </div>
        `;
    },

    setSubsanacionDaysPreset(inputId, previewId, days) {
        const el = document.getElementById(inputId);
        if (!el) return;
        const safe = Math.max(3, Math.min(45, parseInt(days, 10) || 3));
        el.value = String(safe);
        this.updateSubsanacionDeadlinePreview(inputId, previewId);
    },

    updateSubsanacionDeadlinePreview(inputId, previewId) {
        const el = document.getElementById(inputId);
        const pv = document.getElementById(previewId);
        if (!el || !pv) return;
        const raw = parseInt(el.value, 10);
        if (!Number.isFinite(raw) || raw < 3) {
            pv.textContent = '⚠️ El plazo mínimo de subsanación es de 3 días.';
            pv.className = 'text-[11px] font-mono text-red-300 font-bold';
            return;
        }
        const safe = Math.min(45, raw);
        const dl = typeof state.computeMadridSubsanacionDeadline === 'function' ? state.computeMadridSubsanacionDeadline(safe) : '';
        const lbl = typeof state.formatSubsanacionDeadlineLabel === 'function' ? state.formatSubsanacionDeadlineLabel(dl) : dl;
        pv.textContent = `Límite: ${lbl} (hora Madrid)`;
        pv.className = 'text-[11px] font-mono text-amber-200';
    },

    modalTeacherReturnDeliverable(coId, docKey) {
        if (!state.user || !state.user.admin) return;
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const def = defs.find(d => d.key === docKey);
        const docName = def ? (def.shortName || def.name) : docKey;
        const reasons = (typeof CEO_RETURN_REASONS !== 'undefined' ? CEO_RETURN_REASONS : [
            { id: "ENLACE_INVALIDO", label: "Enlace a Google Drive inexistente o con formato incorrecto" },
            { id: "PERMISOS_BLOQUEADOS", label: "Documento sin permisos de acceso/lectura para el equipo docente" },
            { id: "PLANTILLA_INCORRECTA", label: "No se ha utilizado la plantilla oficial corporativa/curricular" },
            { id: "CHECKLIST_INCOMPLETO", label: "Faltan apartados obligatorios según la guía de la materia" },
            { id: "DISCREPANCIA_DATOS", label: "Discrepancia entre datos de la app y el documento adjunto" },
            { id: "REVISION_PENDIENTE", label: "Requiere subsanación técnica interna antes de evaluación" }
        ]);

        const optionsHtml = reasons.map(r => `<option value="${this.escapeHTML(r.id)}">${this.escapeHTML(r.label)}</option>`).join('');

        const html = `
            <div class="space-y-3 font-sans text-xs">
                <p class="text-slate-300 leading-relaxed">Selecciona el motivo oficial para devolver el entregable <strong>"${this.escapeHTML(docName)}"</strong> a la startup para su subsanación. Cumple la directiva Zero-Text.</p>
                <div>
                    <label for="teacher-return-reason" class="text-xs text-mars-yellow font-bold uppercase block mb-1">Motivo Tipificado de Subsanación</label>
                    <select id="teacher-return-reason" class="w-full min-h-[44px] bg-slate-900 border border-mars-yellow p-2.5 text-base sm:text-xs text-white outline-none focus:border-white">
                        ${optionsHtml}
                    </select>
                </div>
                ${this.renderSubsanacionDaysPickerHtml('teacher-return-days', 'teacher-return-deadline-preview', 3, `<input aria-label="Plazo de corrección en días" type="number" id="teacher-return-days" min="3" max="45" step="1" value="3" oninput="ui.updateSubsanacionDeadlinePreview('teacher-return-days', 'teacher-return-deadline-preview')" class="w-20 min-h-[44px] sm:min-h-[36px] bg-black border border-mars-cyan/60 text-white text-center font-mono text-sm font-bold px-2 py-1 rounded outline-none focus:border-white">`)}
                <div>
                    <label for="teacher-return-drive-url" class="text-xs text-mars-cyan font-bold uppercase flex items-center gap-1.5 mb-1">
                        ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Documento con Correcciones / Rúbrica en Google Docs (Opcional)</span>
                    </label>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="url" id="teacher-return-drive-url" placeholder="https://docs.google.com/document/d/..." class="flex-1 min-h-[44px] bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-mars-cyan font-mono outline-none focus:border-mars-cyan">
                        ${this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('teacher-return-drive-url') : ''}
                    </div>
                    <p class="text-[10px] text-slate-400 mt-1 font-sans">Adjunta el enlace a las correcciones o rúbrica de subsanación para el alumnado.</p>
                </div>
            </div>
        `;
        const actions = `
            <button type="button" onclick="ui.confirmTeacherReturnDeliverable('${this.escapeJsArg(coId)}', '${this.escapeJsArg(docKey)}')" class="w-full sm:w-auto min-h-[44px] bg-red-700 text-white font-black px-5 py-2.5 text-xs uppercase hover:bg-white hover:text-red-700 transition-all border border-red-500">Devolver para Subsanación</button>
        `;
        this.showModal(`Subsanación Docente: ${docName}`, html, actions);
    },

    confirmTeacherReturnDeliverable(coId, docKey) {
        if (!state.user || !state.user.admin) return;
        const el = document.getElementById('teacher-return-reason');
        if (!el) return;
        const reasonId = el.value;
        const elDays = document.getElementById('teacher-return-days');
        const subsanacionDays = elDays ? parseInt(elDays.value, 10) : 3;
        if (!Number.isFinite(subsanacionDays) || subsanacionDays < 3) {
            return this.notify("El plazo mínimo de subsanación es de 3 días.", "error");
        }
        const safeDays = Math.min(45, subsanacionDays);
        const elDrive = document.getElementById('teacher-return-drive-url');
        const returnDriveUrl = elDrive ? elDrive.value.trim() : '';
        if (returnDriveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(returnDriveUrl)) {
            return this.notify("El enlace con correcciones debe ser una URL válida de Google Drive / Docs.", "error");
        }
        this.closeModal();
        state.returnDeliverableByTeacher(coId, docKey, reasonId, returnDriveUrl, safeDays);
    },

    markDocOpened(url) {
        if (!url) return;
        this._openedDocUrls = this._openedDocUrls || new Set();
        this._openedDocUrls.add(String(url).trim());
    },

    confirmDocOpenedBeforeAction(url, onProceed, actionLabel = 'Sí, Visar y Elevar') {
        const cleanUrl = String(url || '').trim();
        if (cleanUrl && (!this._openedDocUrls || !this._openedDocUrls.has(cleanUrl)) && typeof this.showModal === 'function') {
            const safeUrl = this.sanitizeDriveUrl ? this.sanitizeDriveUrl(cleanUrl) : encodeURI(cleanUrl).replace(/"/g, '&quot;');
            this._pendingConfirmFn = onProceed;
            this._pendingConfirmCancelFn = null;
            const body = `<p class="text-xs sm:text-sm text-slate-200 leading-relaxed">Aún no has abierto el enlace de Google Drive de este documento en esta sesión. Ábrelo para revisarlo o confirma si ya lo leíste en otra pestaña.</p>`;
            const actions = `
                ${safeUrl ? `<a href="${safeUrl}" data-doc-url="${this.escapeAttr(cleanUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black hover:bg-white border border-mars-cyan px-5 py-2.5 text-xs font-black uppercase tracking-wider shadow-[0_0_10px_rgba(0,240,255,0.3)] transition-all">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Abrir en Drive ↗</span></a>` : ''}
                <button type="button" onclick="ui.executeConfirmAction()" class="min-h-[44px] bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan hover:text-white px-4 py-2.5 text-xs font-bold uppercase tracking-widest transition-all">${this.escapeHTML(actionLabel)}</button>
            `;
            this.showModal('📄 Confirmar Revisión del Documento', body, actions);
            return;
        }
        if (typeof onProceed === 'function') onProceed();
    },

    approveDeliverableByCEO(docKey, skipReadCheck = false) {
        if (!state.user || this.getEffectiveRole() !== 'CEO') return;
        const co = state.data.companies?.[state.user.coId];
        const doc = co?.deliverables?.[docKey];
        const url = String(doc?.driveUrl || (typeof doc === 'string' ? doc : '') || '').trim();
        if (!skipReadCheck) {
            return this.confirmDocOpenedBeforeAction(url, () => this.approveDeliverableByCEO(docKey, true), 'Sí, Visar y Elevar');
        }
        state.approveDeliverableByCEO(docKey);
    },

    submitDeliverable(docType, btnEl = null) {
        if (!state.user?.admin && this.isDeliverableLocked(docType)) {
            this.notify("Este entregable se encuentra bloqueado hasta su fecha de apertura.", "error");
            return;
        }
        const inputFromBtn = (btnEl && btnEl.closest) ? (btnEl.closest('.bg-slate-900')?.querySelector('input[name="driveUrl"]') || btnEl.closest('.border-b')?.querySelector('input[name="driveUrl"]')) : null;
        const inputEl = inputFromBtn || document.getElementById(`input-drive-url-${docType}`);
        const driveUrl = (inputFromBtn?.value || (document.getElementById(`input-drive-url-${docType}`)?.value || '')).trim();

        if (!GOOGLE_DRIVE_REGEX.test(driveUrl)) {
            if (inputEl && this.highlightInvalidField) this.highlightInvalidField(driveUrl, inputEl);
            this.notify("Solo se admiten enlaces válidos a recursos de Google Drive.", "error");
            return;
        }
        const tplCheck = this.isTemplateDriveUrl ? this.isTemplateDriveUrl(driveUrl) : { isTemplate: false };
        if (tplCheck.isTemplate) {
            if (inputEl && this.highlightInvalidField) this.highlightInvalidField(driveUrl, inputEl);
            this.notify(`⚠️ ${tplCheck.reason}`, "error");
            return;
        }
        if (!this.requireDrivePermCheck(`confirm-drive-share-${docType}`)) {
            return;
        }

        return this.runWithDriveAccessGate(driveUrl, inputEl, { label: 'este entregable', submitBtnEl: btnEl }, () => state.submitDeliverable(docType, { driveUrl }));
    },

    handleDeliverableLinkSubmit(docType) {
        return this.submitDeliverable(docType);
    },

    inspectDeliverableDrawer(coId, docKey) {
        const co = state.data.companies?.[coId];
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const def = defs.find(d => d.key === docKey);
        if (!co || !def) return;
        const doc = co.deliverables?.[docKey];
        const sched = (state.data.config?.deliverableSchedule && state.data.config.deliverableSchedule[docKey]) || {};
        const openDate = sched.openDate || def.defaultOpenDate;
        const isLocked = this.isDeliverableLocked(docKey, co);
        const dlDate = sched.deadline || ((state.data.config?.deadlines && state.data.config.deadlines[def.key]) ? state.data.config.deadlines[def.key] : def.defaultDate);
        const isDeliveredToTeacher = doc && (doc.status === 'DELIVERED_TO_TEACHER' || doc.status === 'DOCENTE_REVIEW_DELIVERABLE' || doc.status === 'REVIEWED' || doc.status === 'ACCEPTED');
        const isPendingCeo = doc && doc.status === 'SUBMITTED_TO_CEO';
        const isWorkshopWork = doc && (doc.status === 'DRAFT_TECNICO' || doc.status === 'EN_TALLER_OPERARIO');
        const isReturned = doc && (doc.status === 'CEO_REVISION' || doc.status === 'DEVUELTO_A_TECNICO' || doc.status === 'RETURNED_BY_CEO' || doc.status === 'RETURNED_BY_TEACHER');
        const dlBadge = isDeliveredToTeacher
            ? (doc?.autoEscalatedByDeadline
                ? { text: "⚡ ELEVADO POR PLAZO", class: "bg-amber-950/70 text-amber-300 border border-amber-400 font-black" }
                : { text: "✅ ENTREGADO AL DOCENTE", class: "bg-mars-green/20 text-mars-green border border-mars-green/60 font-black shadow-[0_0_8px_rgba(0,255,102,0.2)]" })
            : (isPendingCeo
                ? { text: "🟡 EN REVISIÓN CEO", class: "bg-mars-yellow/20 text-mars-yellow border border-mars-yellow/60 font-black" }
                : (isWorkshopWork
                    ? { text: "⚙️ EN TALLER (SIN ENTREGAR)", class: "bg-slate-900/90 text-cyan-300 border border-slate-700 font-bold" }
                    : (isReturned
                        ? { text: "🔴 SUBSANACIÓN REQUERIDA", class: "bg-red-950/60 text-red-400 border border-red-500 font-black" }
                        : this.getDeadlineStatus(dlDate, isDeliveredToTeacher))));
        const lockBadge = this.getDeliverableLockBadgeHtml(docKey, co, doc);
        const templateBtn = this.renderDocTemplateBtn(docKey, '📄 Ver Plantilla Docente');
        const rubric = (typeof RUBRIC_CONFIG !== 'undefined' && RUBRIC_CONFIG[def.subject]) ? RUBRIC_CONFIG[def.subject] : null;
        const critInfo = typeof this.getCriterionForDocKey === 'function' ? this.getCriterionForDocKey(docKey) : null;
        const hasStructRubric = critInfo && typeof this.getStructuredRubric === 'function' && Boolean(this.getStructuredRubric(critInfo.subject, critInfo.critId));
        const hasBreakdown = critInfo && Boolean(co.grades?.[critInfo.subject]?.rubricBreakdowns?.[critInfo.critId]);
        const extRubricRaw = (typeof this.getDeliverableRubricUrl === 'function' ? this.getDeliverableRubricUrl(docKey) : '') || (typeof this.getSubjectRubricUrl === 'function' ? this.getSubjectRubricUrl(def.subject) : '');
        const extRubricHref = extRubricRaw ? (this.isDocsEditorUrl && this.isDocsEditorUrl(extRubricRaw) ? this.getGoogleViewUrl(extRubricRaw) : extRubricRaw) : '';
        const criteriaHtml = rubric && rubric.criteria ? rubric.criteria.map(c => `
            <li class="flex justify-between items-center py-1 border-b border-slate-800/80 last:border-0">
                <span class="text-slate-200">${this.escapeHTML(c.name)}</span>
                <span class="text-mars-cyan font-bold">${Number((c.weight * 100).toFixed(1))}%</span>
            </li>
        `).join('') : '';

        const item = (typeof doc === 'object' && doc !== null)
            ? (doc.driveUrl ? doc : { ...doc, driveUrl: doc.dataUrl || doc.url || '' })
            : { driveUrl: String(doc || '') };
        const isValidDriveUrl = item.driveUrl && GOOGLE_DRIVE_REGEX.test(item.driveUrl);
        let deliveryStatusHtml = '';
        const isOwnStudentDrawer = Boolean(state.user && !state.user.admin && !state.user.isVip && String(state.user.coId || '') === String(coId));
        const effRoleDrawer = isOwnStudentDrawer && typeof this.getEffectiveRole === 'function' ? this.getEffectiveRole(co) : '';
        const ownerRoleDrawer = def.role === 'OPERACIONES' ? 'OPERACIONES_IA' : def.role;
        const isLockedDrawer = (typeof this.isDeliverableLocked === 'function') ? this.isDeliverableLocked(docKey, co) : false;
        const isHojaPreF3Drawer = (docKey === 'hoja_taller_fyq' && isLockedDrawer);
        const canDeptSubmitInDrawer = Boolean(isOwnStudentDrawer && effRoleDrawer !== 'CEO' && effRoleDrawer === ownerRoleDrawer && !isLockedDrawer && !isHojaPreF3Drawer && (isReturned || (!isDeliveredToTeacher && !isPendingCeo)));
        const safeDocKeyDrawerJs = this.escapeJsArg(docKey);
        const deptSubmitBtnHtml = canDeptSubmitInDrawer
            ? `<button type="button" onclick="ui.closeDrawer(); ui.modalSubmitRoleDeliverable('${safeDocKeyDrawerJs}')" class="min-h-[44px] px-4 py-2 text-xs bg-amber-400 text-black font-black uppercase hover:bg-white transition-all rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon(isReturned ? 'file-edit' : 'upload', 'w-4 h-4') : ''}<span>${isReturned ? 'Corregir y reenviar' : 'Subir enlace Drive'}</span></button>`
            : (isHojaPreF3Drawer && isOwnStudentDrawer && (effRoleDrawer === 'TECNICO' || effRoleDrawer === 'OPERACIONES_IA')
                ? `<button type="button" onclick="ui.closeDrawer(); ui.navigate('${effRoleDrawer === 'TECNICO' ? 'engineering' : 'cart'}', { workshopTab: 'hoja', anchorId: 'tech-hoja-taller-panel' })" class="min-h-[44px] px-4 py-2 text-xs bg-slate-900 text-mars-cyan border border-mars-cyan/60 font-bold uppercase hover:bg-mars-cyan hover:text-black transition-all rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4') : ''}<span>Gestionar en Taller</span></button>`
                : '');
        if (doc) {
            const dateStr = item.updatedAt || item.date || '';
            const status = item.status || 'DELIVERED_TO_TEACHER';
            const isDrawerReturned = (status === 'CEO_REVISION' || status === 'DEVUELTO_A_TECNICO' || status === 'RETURNED_BY_CEO' || status === 'RETURNED_BY_TEACHER');
            let pipelineLabel = '';
            if (status === 'SUBMITTED_TO_CEO') pipelineLabel = '<span class="text-mars-yellow font-bold uppercase text-xs">[PENDIENTE SUPERVISIÓN CEO]</span>';
            else if (status === 'DRAFT_TECNICO' || status === 'EN_TALLER_OPERARIO') {
                pipelineLabel = '<span class="text-cyan-300 font-bold uppercase text-xs">[⚙️ EN TALLER · SIN ELEVAR]</span>';
            }
            else if (isDrawerReturned) {
                const isTeacher = !!item.returnByTeacher;
                pipelineLabel = `<span class="text-mars-magenta font-bold uppercase text-xs">[⚠️ ${isTeacher ? 'SUBSANACIÓN DOCENTE' : (status === 'DEVUELTO_A_TECNICO' ? 'INCIDENCIA DE TALLER' : 'REVISIÓN REQUERIDA POR CEO')}]</span>`;
            }
            else pipelineLabel = '<span class="text-mars-green font-bold uppercase text-xs">[✓ ENTREGADO A DOCENTE]</span>';

            const safeDrawerReturnUrl = (isDrawerReturned && item.returnDriveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(item.returnDriveUrl)))
                ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(item.returnDriveUrl) : encodeURI(item.returnDriveUrl).replace(/"/g, '&quot;'))
                : '';
            const isDeptOwnedDrawer = ownerRoleDrawer !== 'CEO';

            if (isValidDriveUrl) {
                const tipoDoc = item.driveUrl.includes('/document/') ? 'Doc'
                  : item.driveUrl.includes('/spreadsheets/') ? 'Sheet'
                  : item.driveUrl.includes('/presentation/') ? 'Slide'
                  : item.driveUrl.includes('/folders/') ? 'Carpeta'
                  : 'Archivo Drive';
                const safeHref = this.sanitizeDriveUrl ? this.sanitizeDriveUrl(item.driveUrl) : encodeURI(item.driveUrl).replace(/"/g, '&quot;');
                deliveryStatusHtml = `
                    <div class="flex items-center gap-2 mb-1">
                        ${pipelineLabel}
                        <span class="text-slate-400 text-xs font-mono">(${this.escapeHTML(String(dateStr).slice(0, 10))})</span>
                    </div>
                    ${isDrawerReturned && (item.returnReason || item.returnReasonId) ? `<div class="bg-red-950/40 border border-red-500/40 p-2 text-xs text-red-300 mb-2 rounded"><strong class="uppercase">Motivo (${item.returnByTeacher ? `Claustro Docente · ${this.escapeHTML(item.returnByTeacherRole || '')}` : 'CEO'}):</strong> ${this.escapeHTML(item.returnReason || item.returnReasonId)}</div>` : ''}
                    <div class="mt-2 flex items-center gap-2 flex-wrap">
                        <a href="${safeHref}" data-doc-url="${this.escapeAttr(item.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-900/90 text-cyan-300 border border-slate-700 rounded hover:bg-slate-900/90 transition-colors">
                            <span>Abrir ${tipoDoc} ↗</span>
                        </a>
                        ${safeDrawerReturnUrl ? `<a href="${safeDrawerReturnUrl}" data-doc-url="${this.escapeAttr(item.returnDriveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-red-950/60 text-red-200 border border-red-500/50 rounded hover:bg-red-900 transition-colors font-bold">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4') : ''}<span>Correcciones Docente ↗</span></a>` : ''}
                        ${(state.user && this.getEffectiveRole(co) === 'CEO' && status === 'SUBMITTED_TO_CEO') ? `
                            <button type="button" onclick="ui.closeDrawer(); ui.approveDeliverableByCEO('${safeDocKeyDrawerJs}')" class="min-h-[44px] px-4 py-2 text-xs bg-mars-green text-black font-black uppercase hover:bg-white transition-all">Aprobar CEO</button>
                            <button type="button" onclick="ui.closeDrawer(); ui.modalCeoReturnDeliverable('${safeDocKeyDrawerJs}')" class="min-h-[44px] px-4 py-2 text-xs bg-red-700 text-white font-black uppercase hover:bg-white hover:text-red-700 transition-all border border-red-500">Devolver para Subsanación</button>
                        ` : ((state.user && this.getEffectiveRole(co) === 'CEO' && isDrawerReturned && item.returnByTeacher) ? `
                            <button type="button" onclick="ui.closeDrawer(); ui.modalCeoResubmitDeliverable('${safeDocKeyDrawerJs}')" class="min-h-[44px] px-4 py-2 text-xs bg-amber-400 text-black font-black uppercase hover:bg-white transition-all inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4') : ''}<span>Reenviar Subsanado al Docente</span></button>
                            ${isDeptOwnedDrawer ? `<button type="button" onclick="ui.closeDrawer(); ui.modalCeoReturnDeliverable('${safeDocKeyDrawerJs}')" class="min-h-[44px] px-4 py-2 text-xs bg-slate-900 border border-amber-400/60 text-amber-200 font-bold uppercase hover:bg-amber-400 hover:text-black transition-all">↩️ Devolver al dpto.</button>` : ''}
                        ` : deptSubmitBtnHtml)}
                    </div>
                `;
            } else {
                deliveryStatusHtml = `
                    <div class="flex items-center gap-2 mb-1">${pipelineLabel} <span class="text-slate-400 text-xs font-mono">(${this.escapeHTML(String(dateStr).slice(0, 10))})</span></div>
                    ${isDrawerReturned && (item.returnReason || item.returnReasonId) ? `<div class="bg-red-950/40 border border-red-500/40 p-2 text-xs text-red-300 mb-2 rounded"><strong class="uppercase">Motivo (${item.returnByTeacher ? 'Claustro Docente' : 'CEO'}):</strong> ${this.escapeHTML(item.returnReason || item.returnReasonId)}</div>` : ''}
                    <div class="mt-1 flex items-center gap-2 flex-wrap">
                        <span class="text-xs text-amber-300/90 font-sans italic">Este documento aún no tiene enlace de Google Drive registrado o requiere actualizar su enlace oficial.</span>
                        ${(state.user && this.getEffectiveRole(co) === 'CEO' && isDrawerReturned && item.returnByTeacher) ? `<button type="button" onclick="ui.closeDrawer(); ui.modalCeoResubmitDeliverable('${safeDocKeyDrawerJs}')" class="min-h-[44px] px-4 py-2 text-xs bg-amber-400 text-black font-black uppercase hover:bg-white transition-all inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4') : ''}<span>Reenviar Subsanado al Docente</span></button>${isDeptOwnedDrawer ? `<button type="button" onclick="ui.closeDrawer(); ui.modalCeoReturnDeliverable('${safeDocKeyDrawerJs}')" class="min-h-[44px] px-4 py-2 text-xs bg-slate-900 border border-amber-400/60 text-amber-200 font-bold uppercase hover:bg-amber-400 hover:text-black transition-all">↩️ Devolver al dpto.</button>` : ''}` : deptSubmitBtnHtml}
                    </div>
                `;
            }
        } else {
            deliveryStatusHtml = `<p class="text-mars-magenta font-bold uppercase text-xs inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>PENDIENTE DE ENTREGA POR ${this.escapeHTML(def.role.replace('_',' '))}</span></p>${deptSubmitBtnHtml ? `<div class="mt-2">${deptSubmitBtnHtml}</div>` : ''}`;
        }

        const bodyHtml = `
            <div class="space-y-3">
                <div class="bg-slate-900 border border-slate-700 p-3 space-y-1.5">
                    <div class="flex justify-between items-center gap-2 flex-wrap">
                        <span class="text-xs font-black px-2 py-0.5 border border-mars-cyan text-mars-cyan uppercase">${this.escapeHTML(def.subject)} • ${this.escapeHTML(def.weight)}</span>
                        <span class="text-xs font-black px-2 py-0.5 uppercase inline-flex items-center gap-1 ${dlBadge.class}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(dlBadge.text), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(dlBadge.text)}</span>
                    </div>
                    <div class="pt-1 flex items-center gap-2 flex-wrap">
                        ${lockBadge}
                        ${templateBtn}
                        ${hasStructRubric ? `<button type="button" onclick="ui.openStudentRubricModal('${this.escapeJsArg(coId)}', '${this.escapeJsArg(critInfo.subject)}', '${this.escapeJsArg(critInfo.critId)}')" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 border text-xs font-mono font-bold uppercase rounded transition-colors ${hasBreakdown ? 'bg-emerald-950/70 border-emerald-400/70 text-emerald-200 hover:bg-emerald-400 hover:text-black' : 'bg-cyan-950/60 border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black'}">${typeof marsIcon === 'function' ? marsIcon(hasBreakdown ? 'bar-chart' : 'clipboard-list', 'w-4 h-4') : ''}<span>${hasBreakdown ? 'Ver Desglose de Nota (Rúbrica)' : 'Ver Rúbrica Detallada del Profesorado'}</span></button>` : ''}
                        ${(() => { const safeExtRub = (!hasStructRubric && extRubricHref) ? this.sanitizeDriveUrl(extRubricHref) : ''; return safeExtRub ? `<a href="${safeExtRub}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft hover:bg-mars-pink hover:text-white text-xs font-mono font-bold uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4') : ''}<span>Rúbrica Externa ↗</span></a>` : ''; })()}
                    </div>
                    <p class="text-white font-bold uppercase text-xs sm:text-sm pt-1">${this.escapeHTML(def.name)}</p>
                    <p class="text-slate-300 text-xs uppercase">Departamento Responsable: <strong class="text-mars-yellow">${this.escapeHTML(def.role.replace('_',' '))}</strong> | Límite: <strong>${this.escapeHTML(dlDate.replace('T', ' '))}</strong></p>
                </div>
                <div class="bg-black/70 border border-slate-800 p-3">
                    <p class="text-mars-yellow font-bold uppercase text-xs mb-2 border-b border-slate-800 pb-1">Estado de Entrega Cloud</p>
                    ${deliveryStatusHtml}
                </div>
                ${criteriaHtml ? (hasStructRubric ? `
                <details class="bg-slate-900/80 border border-slate-800 p-3 group">
                    <summary class="cursor-pointer min-h-[44px] flex items-center justify-between text-mars-cyan font-bold uppercase text-xs select-none">
                        <span>Resumen de pesos de ${this.escapeHTML(rubric.name)}</span>
                        <span class="font-mono text-slate-400 group-open:rotate-180 transition-transform">▼</span>
                    </summary>
                    <ul class="space-y-1 text-xs mt-2 pt-2 border-t border-slate-800">${criteriaHtml}</ul>
                </details>` : `
                <div class="bg-slate-900/80 border border-slate-800 p-3">
                    <p class="text-mars-cyan font-bold uppercase text-xs mb-1.5 border-b border-slate-800 pb-1">Rúbrica Oficial de ${this.escapeHTML(rubric.name)}</p>
                    <ul class="space-y-1 text-xs">${criteriaHtml}</ul>
                </div>`) : ''}
            </div>
        `;
        this.openDrawer(`INSPECCIÓN DE HITO // ${def.shortName || def.name}`, bodyHtml);
    },

    inspectOrderDrawer(coId, orderId, isMkt = false) {
        const co = state.data.companies?.[coId];
        if (!co) return;
        const list = isMkt ? (co.marketingCampaigns || []) : (co.orders || []);
        const ord = list.find(o => String(o.id) === String(orderId));
        if (!ord) return;

        const itemsHtml = isMkt
            ? `<li class="py-1 text-mars-magenta font-bold">Campaña Publicitaria: ${this.escapeHTML(ord.packageName || ord.packName || ord.title || ord.type || 'Campaña')} (${this.escapeHTML(ord.packageTier || ord.packType || 'Marketing')})</li>`
            : (ord.items || []).map(i => `<li class="flex justify-between gap-2 py-1 border-b border-slate-800/80 last:border-0"><span class="min-w-0 break-words">${i.qty}x ${this.escapeHTML(i.name)} <span class="text-slate-400">(${this.escapeHTML(i.id)})</span></span><span class="text-mars-yellow font-bold shrink-0 whitespace-nowrap tabular-nums">${(i.price * i.qty).toFixed(2)} €v</span></li>`).join('');

        const bodyHtml = `
            <div class="space-y-3">
                <div class="flex justify-between items-center bg-slate-900 border border-slate-700 p-3 gap-2">
                    <div class="min-w-0">
                        <span class="text-white font-orbitron font-black text-sm block">${this.escapeHTML(ord.id)}</span>
                        <span class="text-slate-300 text-xs uppercase">${this.escapeHTML(ord.date || '')}</span>
                    </div>
                    <div class="text-right shrink-0">
                        <span class="text-mars-yellow font-orbitron font-black text-base block whitespace-nowrap tabular-nums">-${Number(ord.total || ord.price || 0).toFixed(2)} €v</span>
                        <span class="text-xs font-bold uppercase text-mars-cyan">[${this.escapeHTML(this.formatOrderStatusLabel ? this.formatOrderStatusLabel(ord.status) : (ord.status || '').replace(/_/g,' '))}]</span>
                    </div>
                </div>
                <div class="bg-black/70 border border-slate-800 p-3">
                    <p class="text-mars-cyan font-bold uppercase text-xs mb-1.5 border-b border-slate-800 pb-1">Desglose de Partidas</p>
                    <ul class="space-y-1 text-xs">${itemsHtml}</ul>
                </div>
                <div class="bg-slate-900 border border-slate-800 p-3">
                    <p class="text-mars-yellow font-bold uppercase text-xs mb-1">Justificación / Documento</p>
                    ${(() => {
                        const safeOrdHref = (ord.driveUrl && GOOGLE_DRIVE_REGEX.test(ord.driveUrl))
                            ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(ord.driveUrl) : encodeURI(ord.driveUrl).replace(/"/g, '&quot;'))
                            : '';
                        return safeOrdHref
                            ? `<a href="${safeOrdHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono"><span>${isMkt ? 'Abrir documento de Marketing en Docs ↗' : 'Abrir Informe Técnico en Docs ↗'}</span></a>`
                            : `<span class="text-xs text-slate-300 font-mono">${isMkt ? 'Sin documento Drive adjunto' : ((ord.type !== 'B2B_BUY_REQUEST' && !ord.offerId) ? 'Pedido directo a Finanzas (sin documento adjunto)' : '[Documento de orden no adjuntado]')}</span>`;
                    })()}
                    ${(() => {
                        const isCoordDrawer = Boolean(state.user && (state.user.isCoordinator || String(state.user.role || '').toUpperCase().startsWith('COORD')));
                        if (isCoordDrawer && ord.realStore) {
                            return `<p class="text-mars-green text-xs font-bold uppercase mt-2 pt-2 border-t border-slate-800">Comercio Real: ${this.escapeHTML(ord.realStore)} | Coste Físico: ${Number(ord.realCost || 0).toFixed(2)} €</p>`;
                        }
                        if (ord.realStore) {
                            return `<p class="text-mars-green text-xs font-bold uppercase mt-2 pt-2 border-t border-slate-800">Comercio: ${this.escapeHTML(ord.realStore)}</p>`;
                        }
                        return '';
                    })()}
                </div>
            </div>
        `;
        this.openDrawer(`AUDITORÍA DE ORDEN // ${ord.id}`, bodyHtml);
    },

    inspectRubricDrawer(coId, sub) {
        const safeCid = state.user?.admin ? coId : state.user?.coId;
        const co = state.data.companies?.[safeCid];
        const config = (typeof RUBRIC_CONFIG !== 'undefined') ? RUBRIC_CONFIG[sub] : null;
        if (!co || !config) return;
        const grade = (co.grades && co.grades[sub]) ? co.grades[sub] : { scores: {}, feedback: '', final: null };
        const rows = config.criteria.map(c => {
            const hasStruct = typeof this.getStructuredRubric === 'function' && Boolean(this.getStructuredRubric(sub, c.id));
            const hasBd = Boolean(grade.rubricBreakdowns?.[c.id]);
            const rBtn = hasStruct
                ? `<button type="button" onclick="ui.closeDrawer(); ui.openStudentRubricModal('${this.escapeJsArg(safeCid)}', '${this.escapeJsArg(sub)}', '${this.escapeJsArg(c.id)}')" class="min-h-[44px] px-3 py-1.5 text-xs font-mono font-bold uppercase rounded border inline-flex items-center gap-1 ${hasBd ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200' : 'bg-mars-pink/15 border-mars-pink/60 text-mars-pink-soft'}">${typeof marsIcon === 'function' ? marsIcon(hasBd ? 'bar-chart' : 'clipboard-list', 'w-4 h-4') : ''}<span>${hasBd ? 'Desglose' : 'Rúbrica'}</span></button>`
                : '';
            return `
            <div class="flex justify-between items-center text-xs uppercase border-b border-slate-800/80 pb-1.5 gap-2">
                <span class="text-slate-300 flex-1">${this.escapeHTML(c.name)} (${Number((c.weight * 100).toFixed(1))}%)</span>
                <div class="flex items-center gap-2 shrink-0">
                    ${rBtn}
                    <span class="font-mono font-bold ${grade.scores && grade.scores[c.id] !== undefined ? 'text-white' : 'text-slate-400'}">${grade.scores && grade.scores[c.id] !== undefined ? this.escapeHTML(grade.scores[c.id]) : '-'}</span>
                </div>
            </div>`;
        }).join('');
        const fb = grade.feedback ? `<div class="bg-black p-3 border border-slate-700 text-xs text-slate-200 italic mt-2 break-words"><span class="text-mars-yellow font-bold not-italic block mb-1 uppercase text-xs">Feedback Docente:</span>"${this.escapeHTML(grade.feedback)}"</div>` : '';
        this.openDrawer(`RÚBRICA // ${config.name}`, `<div class="space-y-2">${rows}${fb}</div>`);
    },

    inspectMktCampDrawer(campId) {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        const camp = (co?.marketingCampaigns || []).find(c => String(c.id) === String(campId));
        if (!camp) return;
        const pkg = camp.packageName || camp.type || 'Campaña Publicitaria';
        const safeCampHref = (camp.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(camp.driveUrl) && this.sanitizeDriveUrl)
            ? this.sanitizeDriveUrl(camp.driveUrl)
            : '';
        const body = `
            <div class="space-y-3">
                <p class="text-white font-bold uppercase text-xs">${this.escapeHTML(camp.title || camp.type || 'Acción Comercial')}</p>
                <div class="bg-slate-900 border border-slate-800 p-3 space-y-2">
                    <p class="text-mars-yellow font-bold uppercase text-xs">Motivo y Justificación</p>
                    ${camp.requestReason ? `<p class="text-xs text-slate-200 break-words">${this.escapeHTML(camp.requestReason)}</p>` : ''}
                    ${safeCampHref
                        ? `<a href="${safeCampHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono"><span>Abrir Dossier ROI en Docs ↗</span></a>`
                        : (!camp.requestReason ? `<span class="text-xs text-slate-300 font-mono">Sin motivo registrado</span>` : '')
                    }
                </div>
            </div>`;
        this.openDrawer(`MOTIVO DE COMPRA // ${pkg}`, body);
    },

    showModal(title, body, actions, maxWidthClass = 'max-w-lg') {
        const elOverlayPre = document.getElementById('modal-overlay');
        if (elOverlayPre && elOverlayPre.classList.contains('hidden')) {
            this._pushFocusOrigin();
        }
        this.cancelModalDirtyGuard();
        this._modalInitialFormSnapshot = null;
        this._modalDirtyPending = false;
        const elTitle = document.getElementById('modal-title');
        const elBody = document.getElementById('modal-body');
        const elActions = document.getElementById('modal-actions');
        const elOverlay = document.getElementById('modal-overlay');
        const modalBox = document.querySelector('#modal-overlay > div');
        if (modalBox) {
            Array.from(modalBox.classList).forEach(cls => {
                if (cls.startsWith('max-w-')) modalBox.classList.remove(cls);
            });
            modalBox.classList.add(maxWidthClass || 'max-w-lg');
        }
        
        if(elTitle) elTitle.innerText = title; 
        if(elBody) elBody.innerHTML = body; 
        const actionsStr = String(actions || '');
        const hasPureCloseBtn = /onclick=["']\s*ui\.closeModal\(\s*\)\s*;?\s*["']/i.test(actionsStr);
        if(elActions) elActions.innerHTML = actionsStr + (hasPureCloseBtn ? '' : `<button type="button" onclick="ui.closeModal()" class="w-full sm:w-auto bg-slate-800 text-white px-5 py-2.5 text-xs font-bold uppercase hover:bg-slate-700 transition-all shadow-md border border-slate-600 min-h-[44px]">Cerrar</button>`); 
        if(elOverlay) {
            const wasHidden = elOverlay.classList.contains('hidden');
            elOverlay.classList.remove('hidden');
            this._captureModalFormSnapshot();
            this._syncOverlayBackdropLock();
            if (wasHidden && typeof this.pushLayer === 'function') {
                this.pushLayer('modal', (skipHist) => this.requestCloseModal(skipHist ? 'popstate' : 'user'));
            }
            setTimeout(() => {
                const bodyField = elBody ? elBody.querySelector('input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])') : null;
                const actionBtn = elActions ? elActions.querySelector('button:not([disabled]), a[href]') : null;
                const firstFocusable = bodyField || actionBtn || elOverlay.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])');
                if (firstFocusable) firstFocusable.focus();
            }, 40);
        }
    },

    openRgpdModal() {
        const html = `
            <div class="space-y-4 text-xs text-slate-200 leading-relaxed font-sans pr-1">
                <!-- 1ª Capa: Resumen Informativo Básico (Art. 13 RGPD / Art. 11 LOPDGDD) -->
                <div class="p-3.5 bg-slate-900/90 border border-mars-cyan/40 space-y-2 font-mono">
                    <div class="flex items-center gap-2 mb-1">
                        <span class="px-2 py-0.5 bg-mars-cyan/20 border border-mars-cyan text-mars-cyan text-[10px] font-black uppercase">1ª CAPA: RESUMEN INFORMATIVO</span>
                        <span class="text-[10px] text-slate-400">RGPD (UE) 2016/679 & LOPDGDD 3/2018</span>
                    </div>
                    <p><strong class="text-mars-cyan">RESPONSABLE:</strong> Colegio Miravalles-El Redín (Dirección y Claustro Docente de Secundaria y Bachillerato).</p>
                    <p><strong class="text-mars-cyan">FINALIDAD:</strong> Desarrollo del proyecto pedagógico interdisciplinar MARS-KET OS y evaluación competencial curricular LOMLOE.</p>
                    <p><strong class="text-mars-cyan">LEGITIMACIÓN:</strong> Ejercicio de la función educativa y cumplimiento de una misión de interés público (Art. 6.1.e RGPD / Disposición Adicional 23ª LOMLOE).</p>
                    <p><strong class="text-mars-cyan">DESTINATARIOS:</strong> Sin cesión de datos personales a terceros, sin venta publicitaria y sin transferencias internacionales.</p>
                    <p><strong class="text-mars-cyan">DERECHOS:</strong> Acceso, rectificación, supresión y limitación ante la dirección del centro o ante la Agencia Española de Protección de Datos (AEPD, www.aepd.es).</p>
                </div>

                <!-- 2ª Capa: Protocolos Clave de Seguridad Escolar y Menores (Art. 7 LOPDGDD 14-16 años) -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div class="p-3 bg-black/60 border border-slate-800 space-y-1.5">
                        <h4 class="text-xs font-bold text-mars-yellow uppercase flex items-center gap-1.5">
                            ${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-4 h-4 shrink-0') : ''}<span>Política Zero-PII</span>
                        </h4>
                        <p class="text-[11px] text-slate-300">
                            MARS-KET OS no almacena nombres reales de alumnos, ni DNI, ni teléfonos, ni cuentas personales. El acceso es exclusivamente seudónimo mediante roles corporativos (CEO, Finanzas, Técnico, Operaciones, Marketing, Auxiliar) y códigos de startup alfanuméricos.
                        </p>
                    </div>
                    <div class="p-3 bg-black/60 border border-slate-800 space-y-1.5">
                        <h4 class="text-xs font-bold text-mars-magenta uppercase flex items-center gap-1.5">
                            ${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Directiva Zero-Text Libre</span>
                        </h4>
                        <p class="text-[11px] text-slate-300">
                            Queda terminantemente prohibido cualquier campo de chat abierto o texto libre entre alumnos en la app para prevenir ciberacoso y filtraciones. Todo intercambio se realiza mediante motivos tipificados o enlaces compartidos en Google Drive bajo las cuentas auditadas del centro escolar.
                        </p>
                    </div>
                </div>

                <!-- 3ª Capa: Almacenamiento Técnico, Cero Cookies y Auditoría AEPD -->
                <div class="p-3 bg-slate-900/60 border border-slate-800 space-y-2 text-[11px] text-slate-300">
                    <p><strong class="text-white inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('info', 'w-3.5 h-3.5 shrink-0') : ''}<span>Almacenamiento Técnico y Cero Cookies:</span></strong> Esta plataforma no utiliza cookies analíticas de terceros ni píxeles de rastreo publicitario. Únicamente emplea almacenamiento técnico local (<code class="text-mars-cyan font-mono">localStorage</code>) estrictamente imprescindible para mantener la sesión didáctica activa (Art. 22.2 LSSI-CE exento).</p>
                    <p><strong class="text-white inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Criptografía y Persistencia:</span></strong> Generación de claves mediante CSPRNG nativo (<code class="text-mars-cyan font-mono">crypto.getRandomValues</code>) alineado con directrices VALiDA de la AEPD y persistencia híbrida segura en servidor nacional CDMON.</p>
                </div>
            </div>
        `;
        this.showModal("Protocolo de Privacidad y Blindaje RGPD (Art. 13 & LOPDGDD)", html, "");
    },

    clearAllSessionState() {
        // SEC-12: purga centralizada de temporizadores, ventana compañera, cachés RAM y DOM sensible
        if (this._printPersistTimer) { clearTimeout(this._printPersistTimer); this._printPersistTimer = null; }
        if (this._credentialsPrintClearTimer) { clearTimeout(this._credentialsPrintClearTimer); this._credentialsPrintClearTimer = null; }
        if (this._orbitaReadTimer) { clearTimeout(this._orbitaReadTimer); this._orbitaReadTimer = null; }
        if (this._rubricCompanionWin) {
            try { if (!this._rubricCompanionWin.closed) this._rubricCompanionWin.close(); } catch (_e) {}
            this._rubricCompanionWin = null;
        }
        this._lastContestDocHtml = null;
        this._lastCatalogDocHtml = null;
        this._adminVipTelemetry = null;
        this._adminNewsTelemetryItems = null;
        this._rubricEditorState = null;
        this._duelChallengeDraft = null;
        this._opsReceiptDrafts = null;
        this._pendingFinReview = null;
        this._openedDocUrls = null;
        this._pendingConfirmFn = null;
        this._pendingConfirmCancelFn = null;
        this._pendingPrintPersistOpts = null;
        this._brandDraftUrl = null;
        this._brandDraftCoId = null;
        this._driveVerifierAdmin = null;
        this._driveVerifierAdminLoading = false;
        this._driveAccessClientCache = null;
        this._teacherDriveBadgeCache = null;
        this._lastRestrictedUrls = null;
        if (this._coordDriveAuditState) this._coordDriveAuditState.cancelled = true;
        this._coordDriveAuditState = null;
        this._retroLateSanctionsState = null;
        this._rubricGraderState = null;
        this._savingRubricGrader = false;
        this._evalDrafts = {};
        this._pendingSanctionEvalCtx = null;
        this._peerEvalDraft = null;
        this._peerEvalReportCache = null;
        this._peerEvalReportLoading = null;
        this._peerEvalReportError = null;
        this._adminPeerEvalPhase = null;
        this._stockOverviewCache = null;
        this._stockOverviewLoading = false;
        this._stockOverviewError = null;
        this._stockOrderDraft = null;
        this._stockAdminScope = null;
        this._stockGuestsList = null;
        this._stockGuestsLoading = false;
        this._stockGuestLastCreated = null;
        this._forceShowStockWelcome = false;
        this._pendingLinkedCatalogImg = null;
        this._pendingCustomDrafts = {};
        this.stockSubTab = 'market';
        this.stockClassFilter = 'ALL';
        this.stockSortBy = 'change';
        this.stockRankTab = 'class';
        this.clearSensitiveDomOnExit();
        this._layerStack = [];
        this._pendingHistoryBacks = 0;
        this._isPoppingState = false;
        this._replaceNextNavHistory = false;
        this._offlineReadOnlyDismissed = false;
        this._swUpdateNoticeShown = false;
        if (this._inFlightLocks instanceof Set) this._inFlightLocks.clear();
        this._actionLocks = {};
    },

    clearSensitiveDomOnExit() {
        this._pendingCredentialsPrintHtml = null;
        this._focusStack = [];
        this._lastFocusedElement = null;
        this._modalInitialFormSnapshot = null;
        this._modalDirtyPending = false;
        this._lastNavSig = '';
        this.coordMobileDrawerOpen = false;
        try {
            if (typeof sessionStorage !== 'undefined' && sessionStorage.removeItem) {
                sessionStorage.removeItem('marsket_nav_ctx');
            }
        } catch (e) {}
        if (typeof document === 'undefined') return;
        this.cancelModalDirtyGuard();
        const clearInner = (id) => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = '';
        };
        const hideEl = (id) => {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
        };
        clearInner('credentials-print-area');
        if (document.body && document.body.classList) document.body.classList.remove('printing-credentials');
        hideEl('modal-overlay');
        const mTitle = document.getElementById('modal-title');
        if (mTitle) mTitle.textContent = '';
        clearInner('modal-body');
        clearInner('modal-actions');
        hideEl('hud-drawer-overlay');
        const dTitle = document.getElementById('hud-drawer-title');
        if (dTitle) dTitle.textContent = '';
        clearInner('hud-drawer-body');
        hideEl('onboarding-overlay');
        clearInner('onboarding-body');
        hideEl('rubric-grader-overlay');
        clearInner('rubric-grader-overlay');
        clearInner('hud-student-chip');
        clearInner('nav-container');
        hideEl('student-nav-more-popover');
        clearInner('student-nav-more-popover');
        hideEl('hud-student-gear-popover');
        clearInner('hud-toast-container');
        this._syncOverlayBackdropLock();
    },

    closeModal(skipHistory = false) { 
        this.cancelModalDirtyGuard();
        this._modalInitialFormSnapshot = null;
        this._modalDirtyPending = false;
        if (typeof document !== 'undefined' && document.fullscreenElement && typeof document.exitFullscreen === 'function') {
            document.exitFullscreen().catch(() => {});
        }
        const medalQueueSnap = this._medalCelebrationQueue;
        const hadMedalQueue = Boolean(medalQueueSnap);
        this._medalCelebrationQueue = null;
        if (hadMedalQueue && Array.isArray(medalQueueSnap.items) && medalQueueSnap.items.length > 0 && state.user) {
            const coModal = state.data?.companies?.[medalQueueSnap.coId || state.user.coId];
            if (coModal && typeof this._markMedalsSeen === 'function') {
                this._markMedalsSeen(medalQueueSnap.coId || state.user.coId, state.user.role || 'role', coModal, medalQueueSnap.items, true);
            }
        }
        this._pendingConfirmFn = null;
        if (this._coordDriveAuditState && this._coordDriveAuditState.running) {
            this._coordDriveAuditState.cancelled = true;
            this._coordDriveAuditState.running = false;
        }
        if (typeof this._pendingConfirmCancelFn === 'function') {
            const cancelFn = this._pendingConfirmCancelFn;
            this._pendingConfirmCancelFn = null;
            cancelFn();
        }
        const elOverlay = document.getElementById('modal-overlay');
        if(elOverlay) elOverlay.classList.add('hidden');
        this._pendingCredentialsPrintHtml = null;
        const printArea = document.getElementById('credentials-print-area');
        if (typeof document !== 'undefined' && document.body && document.body.classList) document.body.classList.remove('printing-credentials');
        if (printArea) printArea.innerHTML = '';
        const mBody = document.getElementById('modal-body');
        if (mBody) mBody.innerHTML = '';
        const mActions = document.getElementById('modal-actions');
        if (mActions) mActions.innerHTML = '';
        if (typeof this.closeLayer === 'function') this.closeLayer('modal', skipHistory);
        const modalBox = document.querySelector('#modal-overlay > div');
        if (modalBox) {
            Array.from(modalBox.classList).forEach(cls => {
                if (cls.startsWith('max-w-')) modalBox.classList.remove(cls);
            });
            modalBox.classList.add('max-w-lg');
        }
        this._syncOverlayBackdropLock();
        this._popFocusOrigin();
        if (hadMedalQueue && typeof this.render === 'function') {
            this.render();
        }
        if (!hadMedalQueue && state.user && !state.user.admin && !state.user.isVip) {
            setTimeout(() => {
                if (typeof this.maybeShowMedalUnlockModal === 'function') this.maybeShowMedalUnlockModal();
            }, 180);
        }
    },

    getDeliverablePhase(docKey) {
        const fromSched = state.data?.config?.deliverableSchedule?.[docKey]?.phase;
        if (fromSched) return fromSched;
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const def = defs.find(d => d.key === docKey);
        return def?.phase || 'I';
    },

    _resolveCardStartup(cid) {
        const idStr = String(cid || '');
        if (!idStr) return null;
        if (state.data?.companies?.[idStr]) {
            return { id: idStr, ...state.data.companies[idStr] };
        }
        if (Array.isArray(state.data?.vipStartups)) {
            const v = state.data.vipStartups.find(x => x && String(x.id) === idStr);
            if (v) return { ...v, brandApproval: { status: 'APROBADO' } };
        }
        return null;
    },

    _buildCompanyCardFaceHtml(co, isBack = false, absOrigin = '', canSeeBack = false, forPrint = false) {
        const cm = co.cardMetrics || {
            ige: 0,
            tier: 1,
            bars: { CEO: 30, TEC: 30, FIN: 30, OPS: 30, MKT: 30 },
            bestE: Number(co.bestE || 0),
            maxHeightMm: Number(co.maxHeight || 0),
            medalsCount: Number(co.medalsCount || 0),
            activeMedalsTotal: 0
        };
        const tierMeta = (typeof gamification !== 'undefined' && gamification.getTierMeta)
            ? gamification.getTierMeta(cm.tier)
            : { tier: 1, label: 'ACERO', frontImg: 'assets/cards/card-t1-front.webp', backImg: 'assets/cards/card-t1-back.webp', accentHex: '#94a3b8' };
        const prefix = absOrigin ? (absOrigin.replace(/\/+$/, '') + '/') : '';
        const bgImg = prefix + (isBack ? tierMeta.backImg : tierMeta.frontImg);
        const logoApp = prefix + 'logo.png';

        const hasApprovedLogo = Boolean(co && typeof co.logo === 'string' && co.logo.trim());
        const rawLogo = hasApprovedLogo ? (this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(co.logo) : co.logo) : logoApp;
        const coLogoSrc = (rawLogo && !/^https?:|^data:|^blob:/i.test(rawLogo) && prefix) ? (prefix + rawLogo.replace(/^\/+/, '')) : rawLogo;

        const hasApprovedSlogan = Boolean(co && typeof co.slogan === 'string' && co.slogan.trim());
        const sloganText = hasApprovedSlogan ? co.slogan : 'MARS-KET 2.0 · AEROSPACE';
        const mCount = Number(cm.medalsCount ?? co.medalsCount ?? 0);
        const mTotal = Number(cm.activeMedalsTotal ?? 0);
        const medalsEnabledForFront = (typeof gamification !== 'undefined' && gamification.isFeatureEnabled)
            ? gamification.isFeatureEnabled('medals', state.data?.config, co, co.id)
            : mTotal > 0;
        const frontMedalsLabel = (medalsEnabledForFront && mTotal > 0) ? `🏅 ${mCount}/${mTotal}` : '🏅 Próximamente';

        if (!isBack) {
            const bars = cm.bars || { CEO: 30, TEC: 30, FIN: 30, OPS: 30, MKT: 30 };
            const roleOrder = ['CEO', 'TEC', 'FIN', 'OPS', 'MKT'];
            const barsHtml = roleOrder.map(rk => {
                const val = Math.min(99, Math.max(0, Math.round(Number(bars[rk] ?? 30))));
                const bMeta = (typeof gamification !== 'undefined' && gamification.getBarColorMeta)
                    ? gamification.getBarColorMeta(val)
                    : { color: '#00f0ff', bg: '#00f0ff', glow: 'none' };
                const barShadow = bMeta.glow && bMeta.glow !== 'none' ? `box-shadow:${bMeta.glow};` : '';
                return `
                <div style="display:flex;align-items:center;gap:1.6cqw;width:100%;height:18%;">
                    <span style="width:9cqw;font-family:monospace;font-size:clamp(8px,2.85cqw,13px);line-height:1;font-weight:900;color:#e2e8f0;text-align:left;letter-spacing:0.04em;">${rk}</span>
                    <div style="flex:1;height:2.1cqw;min-height:4px;background:rgba(15,23,42,0.88);border:1px solid rgba(148,163,184,0.35);border-radius:999px;overflow:hidden;">
                        <div style="width:${val}%;height:100%;background:${bMeta.bg || bMeta.color};border-radius:999px;${barShadow}"></div>
                    </div>
                    <span style="width:6.2cqw;font-family:monospace;font-size:clamp(8px,2.85cqw,13px);line-height:1;font-weight:900;color:${bMeta.color};text-align:right;font-variant-numeric:tabular-nums;">${val}</span>
                </div>`;
            }).join('');

            const bestEStr = Number(cm.bestE || 0) > 0 ? Number(cm.bestE).toFixed(2) : '--';
            const maxHm = Number(cm.maxHeightMm || 0);
            const maxHStr = maxHm > 0 ? (maxHm / 1000).toFixed(2) + ' m' : '--';
            const sloganLen = sloganText.length;
            const sloganFontSize = sloganLen <= 32
                ? 'clamp(7.5px,2.7cqw,12.5px)'
                : (sloganLen <= 48
                    ? 'clamp(7px,2.3cqw,11px)'
                    : (sloganLen <= 68 ? 'clamp(6.5px,2cqw,10px)' : 'clamp(6px,1.75cqw,9px)'));

            return `
            <div style="position:relative;width:100%;aspect-ratio:3/4;container-type:inline-size;overflow:hidden;border-radius:14px;background:#070b14;color:#ffffff;line-height:1.1;letter-spacing:normal;box-shadow:0 18px 40px rgba(0,0,0,0.6);">
                <img src="${this.escapeAttr(bgImg)}" alt="Carta ${this.escapeAttr(tierMeta.label)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;">
                <div style="position:absolute;top:10.1%;left:19%;right:19%;height:4.3%;display:flex;align-items:center;justify-content:center;text-align:center;">
                    <span style="font-family:Orbitron,sans-serif;font-weight:900;font-size:clamp(10px,3.3cqw,16px);letter-spacing:0.08em;text-transform:uppercase;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escapeHTML(co.name || co.id)}</span>
                </div>
                <div style="position:absolute;top:17.6%;left:19%;width:25.8%;height:18.6%;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:10px;background:rgba(2,6,23,0.75);border:1px solid rgba(255,255,255,0.18);">
                    <img src="${this.escapeAttr(coLogoSrc)}" onerror="this.onerror=null;this.src='${this.escapeAttr(logoApp)}';" alt="Logo" style="width:100%;height:100%;object-fit:${hasApprovedLogo ? 'cover' : 'contain'};padding:${hasApprovedLogo ? '0' : '4px'};">
                </div>
                <div style="position:absolute;top:17.4%;left:56.8%;width:23.4%;height:19%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0.8cqw;line-height:1.05;text-align:center;">
                    <span style="font-family:Orbitron,sans-serif;font-weight:900;font-size:clamp(13px,6.1cqw,30px);line-height:1;white-space:nowrap;color:#ffffff;text-shadow:0 2px 10px rgba(0,0,0,0.8);font-variant-numeric:tabular-nums;">${Number((canSeeBack ? (cm.ige ?? cm.igePublic) : (cm.igePublic ?? cm.ige)) ?? 0).toFixed(1)}</span>
                    <span style="font-family:monospace;font-size:clamp(6.5px,2.3cqw,12px);line-height:1.05;font-weight:800;letter-spacing:0.03em;white-space:nowrap;color:${tierMeta.accentHex};text-transform:uppercase;">IGE · ${this.escapeHTML(tierMeta.label)}</span>
                </div>
                <div style="position:absolute;top:38.8%;left:16.2%;right:16.2%;height:5.0%;padding:0 1.4cqw;display:flex;align-items:center;justify-content:center;text-align:center;overflow:hidden;">
                    <span title="${this.escapeAttr(sloganText)}" style="font-size:${sloganFontSize};line-height:1.12;font-style:italic;color:#cbd5e1;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:break-word;word-break:break-word;">«${this.escapeHTML(sloganText)}»</span>
                </div>
                <div style="position:absolute;top:46.2%;left:16.5%;width:31.8%;height:10.2%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0.9cqw;line-height:1.05;text-align:center;">
                    <span style="font-family:monospace;font-size:clamp(7.5px,2.2cqw,12px);line-height:1.05;white-space:nowrap;text-transform:uppercase;color:#94a3b8;">Eficiencia E</span>
                    <span style="font-family:Orbitron,sans-serif;font-weight:900;font-size:clamp(10.5px,3.8cqw,18px);line-height:1.05;white-space:nowrap;color:#00f0ff;font-variant-numeric:tabular-nums;">${this.escapeHTML(bestEStr)}</span>
                </div>
                <div style="position:absolute;top:46.2%;left:51.7%;width:31.8%;height:10.2%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0.9cqw;line-height:1.05;text-align:center;">
                    <span style="font-family:monospace;font-size:clamp(7.5px,2.2cqw,12px);line-height:1.05;white-space:nowrap;text-transform:uppercase;color:#94a3b8;">Altura Récord</span>
                    <span style="font-family:Orbitron,sans-serif;font-weight:900;font-size:clamp(10.5px,3.8cqw,18px);line-height:1.05;white-space:nowrap;color:#fbbf24;font-variant-numeric:tabular-nums;">${this.escapeHTML(maxHStr)}</span>
                </div>
                <div style="position:absolute;top:60.2%;left:17.5%;right:17.5%;height:23.6%;display:flex;flex-direction:column;justify-content:space-between;padding:1% 2%;">
                    ${barsHtml}
                </div>
                <div style="position:absolute;top:85.7%;left:18.5%;right:18.5%;height:5.2%;display:flex;align-items:center;justify-content:space-between;padding:0 1%;">
                    <span style="font-family:monospace;font-size:clamp(7.5px,2.6cqw,13px);line-height:1;white-space:nowrap;font-weight:800;color:#fbbf24;">${this.escapeHTML(frontMedalsLabel)}</span>
                    <img src="${this.escapeAttr(logoApp)}" alt="MARS-KET" style="height:5cqw;min-height:13px;max-height:22px;width:auto;object-fit:contain;">
                    <span style="font-family:monospace;font-size:clamp(7.5px,2.6cqw,13px);line-height:1;white-space:nowrap;font-weight:800;color:${tierMeta.accentHex};">N${tierMeta.tier}/4</span>
                </div>
            </div>`;
        }

        // Reverso Privado (solo si canSeeBack)
        if (!canSeeBack) return '';
        const activeDefs = (typeof gamification !== 'undefined' && gamification.getActiveAchievementsDef)
            ? gamification.getActiveAchievementsDef(state.data?.config, co, co.id)
            : [];
        const medalsEnabled = (typeof gamification !== 'undefined' && gamification.isFeatureEnabled)
            ? gamification.isFeatureEnabled('medals', state.data?.config, co, co.id)
            : activeDefs.length > 0;
        const showSoonVitrina = !medalsEnabled || activeDefs.length === 0;
        const totalShow = activeDefs.length || 32;
        const gridCols = totalShow <= 12 ? 4 : (totalShow <= 25 ? 5 : 7);
        const unlockedMap = (co.achievements && typeof co.achievements === 'object') ? co.achievements : {};
        const radarList = Array.isArray(co.achievementsRadar) ? co.achievementsRadar : [];
        const radarDepts = new Set(radarList.filter(r => r && r.near).map(r => String(r.dept || '').toUpperCase()));
        const lockedIcon = prefix + 'assets/medals/SECRET_LOCKED.svg';

        const gridHtml = activeDefs.map(def => {
            const ach = unlockedMap[def.code];
            if (ach) {
                const iconSrc = prefix + String(def.icon || 'assets/medals/SECRET_LOCKED.svg').replace(/^\/+/, '');
                const repCount = Number(ach.count || 1);
                const starHtml = (def.repeatable && repCount > 1)
                    ? `<span style="position:absolute;bottom:-2px;right:-2px;background:#fbbf24;color:#000;font-size:7px;font-weight:900;padding:0 2px;border-radius:4px;">★${repCount}</span>`
                    : '';
                if (forPrint) {
                    return `<div title="${this.escapeAttr(def.name)}" class="company-card-medal-btn" style="position:relative;display:flex;align-items:center;justify-content:center;padding:2px;background:rgba(15,23,42,0.72);border:1px solid rgba(251,191,36,0.55);border-radius:6px;aspect-ratio:1/1;">
                    <img src="${this.escapeAttr(iconSrc)}" alt="${this.escapeAttr(def.name)}" style="width:100%;height:100%;object-fit:contain;">
                    ${starHtml}
                </div>`;
                }
                return `<button type="button" onclick="event.stopPropagation(); ui.openMedalDetailModal('${this.escapeJsArg(co.id)}', '${this.escapeJsArg(def.code)}')" title="${this.escapeAttr(def.name)}" class="company-card-medal-btn" style="position:relative;display:flex;align-items:center;justify-content:center;padding:2px;background:rgba(15,23,42,0.72);border:1px solid rgba(251,191,36,0.55);border-radius:6px;aspect-ratio:1/1;cursor:pointer;">
                    <img src="${this.escapeAttr(iconSrc)}" alt="${this.escapeAttr(def.name)}" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:contain;">
                    ${starHtml}
                </button>`;
            }
            const hasRadar = radarDepts.has(String(def.dept || '').toUpperCase());
            if (forPrint) {
                return `<div title="${hasRadar ? 'Medalla cercana en ' + this.escapeAttr(def.dept) : 'Medalla bloqueada (???)'}" style="display:flex;align-items:center;justify-content:center;padding:2px;background:rgba(2,6,23,0.55);border:1px solid ${hasRadar ? 'rgba(0,240,255,0.65)' : 'rgba(71,85,105,0.35)'};border-radius:6px;aspect-ratio:1/1;opacity:${hasRadar ? '0.85' : '0.35'};">
                <img src="${this.escapeAttr(lockedIcon)}" alt="???" style="width:82%;height:82%;object-fit:contain;">
            </div>`;
            }
            return `<button type="button" onclick="event.stopPropagation(); ui.openLockedMedalHintModal('${this.escapeJsArg(co.id)}', '${this.escapeJsArg(def.code)}', ${hasRadar ? 'true' : 'false'})" title="${hasRadar ? 'Medalla cercana en ' + this.escapeAttr(def.dept) + ' (pulsa para pista)' : 'Medalla bloqueada (pulsa para pista)'}" class="company-card-medal-btn" style="display:flex;align-items:center;justify-content:center;padding:2px;background:rgba(2,6,23,0.55);border:1px solid ${hasRadar ? 'rgba(0,240,255,0.65)' : 'rgba(71,85,105,0.35)'};border-radius:6px;aspect-ratio:1/1;opacity:${hasRadar ? '0.85' : '0.35'};cursor:pointer;">
                <img src="${this.escapeAttr(lockedIcon)}" alt="???" loading="lazy" decoding="async" style="width:82%;height:82%;object-fit:contain;">
            </button>`;
        }).join('');

        return `
        <div style="position:relative;width:100%;aspect-ratio:3/4;container-type:inline-size;overflow:hidden;border-radius:14px;background:#070b14;color:#ffffff;line-height:1.1;letter-spacing:normal;box-shadow:0 18px 40px rgba(0,0,0,0.6);">
            <img src="${this.escapeAttr(bgImg)}" alt="Reverso ${this.escapeAttr(tierMeta.label)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;">
            <div style="position:absolute;top:10.4%;left:16.5%;right:16.5%;height:7.2%;display:flex;align-items:center;justify-content:center;gap:2cqw;">
                <img src="${this.escapeAttr(coLogoSrc)}" onerror="this.onerror=null;this.src='${this.escapeAttr(logoApp)}';" alt="Logo" style="width:6cqw;height:6cqw;border-radius:4px;object-fit:cover;">
                <span style="font-family:Orbitron,sans-serif;font-weight:900;font-size:clamp(9.5px,3.3cqw,16px);text-transform:uppercase;letter-spacing:0.06em;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escapeHTML(co.name || co.id)}</span>
            </div>
            <div style="position:absolute;top:22.2%;left:16.5%;right:16.5%;height:54.8%;display:flex;flex-direction:column;padding:1.5%;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.5%;gap:1.5cqw;">
                    <span style="font-family:Orbitron,sans-serif;font-size:clamp(9.5px,2.85cqw,13px);font-weight:900;letter-spacing:0.12em;color:#e2e8f0;text-transform:uppercase;">VITRINA</span>
                    <div style="display:flex;align-items:center;gap:1.5cqw;">
                        ${((typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('duels', state.data?.config, co, co.id)) || Number(co.duelWins || 0) > 0) ? `<span title="Victorias de duelo permanentes" style="font-family:monospace;font-size:clamp(7px,2.35cqw,11.5px);font-weight:800;color:#00f0ff;background:rgba(0,240,255,0.12);border:1px solid rgba(0,240,255,0.45);border-radius:999px;padding:0.4cqw 1.4cqw;white-space:nowrap;">⚔️ ×${Math.max(0, Math.floor(Number(co.duelWins || 0)))}</span>` : ''}
                        <span style="font-family:monospace;font-size:clamp(7px,2.5cqw,11.5px);color:#94a3b8;">🔒 Privado</span>
                    </div>
                </div>
                ${showSoonVitrina ? `
                <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:8%;background:rgba(15,23,42,0.72);border:1px dashed rgba(0,240,255,0.45);border-radius:10px;gap:6px;">
                    <span style="font-size:clamp(20px,6.2cqw,32px);">🏅</span>
                    <span style="font-family:Orbitron,sans-serif;font-size:clamp(10px,3.3cqw,15.5px);font-weight:900;color:#00f0ff;text-transform:uppercase;letter-spacing:0.08em;">Próximamente</span>
                    <span style="font-family:sans-serif;font-size:clamp(8.5px,2.5cqw,12.5px);color:#cbd5e1;line-height:1.35;">La Vitrina de Medallas se desbloqueará muy pronto desde Coordinación.</span>
                </div>
                ` : `
                <div style="flex:1;display:grid;grid-template-columns:repeat(${gridCols}, minmax(0, 1fr));gap:1cqw;align-content:start;overflow:hidden;">
                    ${gridHtml}
                </div>
                `}
            </div>
            <div style="position:absolute;top:81.8%;left:16.5%;right:16.5%;height:6.6%;display:flex;align-items:center;justify-content:space-between;padding:0 1%;">
                <span style="font-family:monospace;font-size:clamp(7.5px,2.6cqw,13px);line-height:1;white-space:nowrap;font-weight:800;color:${showSoonVitrina ? '#00f0ff' : '#fbbf24'};">${showSoonVitrina ? '🏅 Próximamente' : `🏅 ${mCount}/${mTotal}`}</span>
                <img src="${this.escapeAttr(logoApp)}" alt="MARS-KET" style="height:5cqw;min-height:13px;max-height:22px;width:auto;object-fit:contain;">
                <span style="font-family:monospace;font-size:clamp(7.5px,2.6cqw,13px);line-height:1;white-space:nowrap;font-weight:800;color:#e2e8f0;">CLASE ${this.escapeHTML(co.classGroup || 'A')}</span>
            </div>
        </div>`;
    },

    showContestInsuranceInfoModal(mode = 'notice', markSeen = true) {
        if (!state.user || state.user.admin || state.user.isVip || state.user.isStockGuest) return;
        const coId = state.user.coId;
        const co = coId ? state.data?.companies?.[coId] : null;
        if (!co) return;
        const fc = state.data?.finalContest;
        if (!fc || fc.published) return;
        const insCfg = (typeof state.normalizeContestInsuranceConfig === 'function')
            ? state.normalizeContestInsuranceConfig(fc.insuranceConfig)
            : (fc.insuranceConfig || { standardPrice: 500, premiumPrice: 900, purchaseOpenDate: '', purchaseCloseDate: '', noticeOpenDate: '' });
        const stdP = Number(insCfg.standardPrice || 500);
        const premP = Number(insCfg.premiumPrice || 900);
        const isOpenMode = (mode === 'open');
        const effRole = typeof this.getEffectiveRole === 'function' ? this.getEffectiveRole(co) : String(state.user.role || '').toUpperCase();
        const canBuyRole = (effRole === 'CEO' || effRole === 'FINANZAS');

        if (markSeen) {
            try {
                const stampRaw = isOpenMode
                    ? (insCfg.purchaseOpenDate || ('MANUAL-' + String(fc.updatedAt || 0)))
                    : (insCfg.noticeOpenDate || 'ACTIVE');
                const safeStamp = String(stampRaw).replace(/[^A-Za-z0-9_-]/g, '');
                const seenKey = `marsket_seen_ins_${isOpenMode ? 'open' : 'notice'}_${coId}_${state.user.role || 'role'}_${safeStamp}`;
                if (typeof localStorage !== 'undefined') localStorage.setItem(seenKey, '1');
            } catch (e) {}
        }

        const closeTxt = insCfg.purchaseCloseDate
            ? `Cierre programado: <strong class="text-white">${this.escapeHTML(String(insCfg.purchaseCloseDate).replace('T', ' '))}</strong> (hora de Madrid).`
            : 'Sin cierre automático fijado (Coordinación avisará al cerrar).';
        const html = `
        <div class="space-y-4 font-sans text-xs text-slate-200">
            <div class="p-4 rounded bg-slate-900 border ${isOpenMode ? 'border-mars-green' : 'border-mars-cyan/60'} space-y-1.5">
                <span class="inline-block px-2 py-0.5 text-[10px] font-mono font-black uppercase rounded ${isOpenMode ? 'bg-mars-green text-black' : 'bg-mars-cyan text-black'}">
                    ${isOpenMode ? 'FASE V · VENTANA ABIERTA' : 'COMUNICADO AEE · GALA FINAL FASE V'}
                </span>
                <h3 class="text-base font-orbitron font-black text-white uppercase flex items-center gap-1.5">
                    ${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-5 h-5 shrink-0') : ''}<span>${isOpenMode ? '¡Ya podéis contratar el Seguro de 2.º Lanzamiento!' : 'Seguro Opcional de 2.º Lanzamiento'}</span>
                </h3>
                <p class="text-slate-200 leading-relaxed">
                    ${isOpenMode
                        ? `Vuestra startup es finalista. Podéis proteger vuestro lanzamiento en la Gala antes de realizar el 1.er intento. ${closeTxt}`
                        : 'Las startups que lleguen a la <strong>Gala Final (Fase V)</strong> podrán contratar un seguro opcional para tener un 2.º intento si algo falla en directo.'}
                </p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="p-3.5 rounded bg-slate-950 border border-mars-cyan/50 space-y-1">
                    <div class="font-orbitron font-black text-mars-cyan uppercase inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-4 h-4 shrink-0') : ''}<span>Estándar · ${stdP.toFixed(0)} €v</span></div>
                    <p class="text-slate-300 leading-relaxed"><strong>Doble o Nada:</strong> activar la Ronda 2 descarta irreversiblemente la Ronda 1 y solo cuenta el 2.º intento.</p>
                </div>
                <div class="p-3.5 rounded bg-slate-950 border border-amber-400/60 space-y-1">
                    <div class="font-orbitron font-black text-amber-300 uppercase inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('star', 'w-4 h-4 shrink-0') : ''}<span>Premium · ${premP.toFixed(0)} €v</span></div>
                    <p class="text-slate-300 leading-relaxed"><strong>Mejor de 2:</strong> desbloquea la Ronda 2 y conserva automáticamente la mejor Eficiencia E entre ambos intentos.</p>
                </div>
            </div>
            <div class="p-3 rounded bg-black/70 border border-slate-800 text-[11px] font-mono text-slate-300 flex items-start gap-1.5">
                ${typeof marsIcon === 'function' ? marsIcon('lightbulb', 'w-4 h-4 text-amber-300 shrink-0 mt-0.5') : ''}<span>${isOpenMode
                    ? (canBuyRole
                        ? 'Como CEO o Finanzas, podéis contratarlo ahora desde vuestro panel de Inicio. <strong>NO suma al coste C del cohete.</strong>'
                        : 'La contratación es exclusiva de <strong>CEO o Finanzas</strong>. ¡Comentadlo en equipo antes del cierre! <strong>NO suma al coste C del cohete.</strong>')
                    : '<strong>NO suma al coste C del cohete</strong> ni penaliza el IGE. Consejo para Finanzas: reservad liquidez si queréis optar a él en la Gala.'}</span>
            </div>
        </div>`;

        const actions = (isOpenMode && canBuyRole)
            ? `<div class="flex flex-wrap items-center justify-end gap-2 w-full">
                   <button type="button" onclick="ui.closeModal(); ui.navigate('dashboard', { anchorId: 'contest-insurance-card' })" class="min-h-[44px] px-4 py-2 bg-mars-green text-black hover:bg-white font-black text-xs uppercase rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-4 h-4') : ''}<span>Ir a contratar ahora ➔</span></button>
                   <button type="button" onclick="ui.closeModal()" class="min-h-[44px] px-4 py-2 bg-slate-800 border border-slate-600 text-white hover:bg-slate-700 font-bold text-xs uppercase rounded">✓ Entendido</button>
               </div>`
            : `<button type="button" onclick="ui.closeModal()" class="min-h-[44px] w-full sm:w-auto px-5 py-2 bg-mars-cyan text-black hover:bg-white font-black text-xs uppercase rounded">✓ Entendido</button>`;

        this.showModal(
            isOpenMode ? '🛡️ Ventana de Seguros ABIERTA' : '📢 Aviso: Seguro de 2.º Lanzamiento',
            html,
            actions,
            'max-w-xl'
        );
    },

    maybeShowContestInsuranceModal() {
        const ob = document.getElementById('onboarding-overlay');
        if (ob && !ob.classList.contains('hidden')) return;
        const mo = document.getElementById('modal-overlay');
        if (mo && !mo.classList.contains('hidden')) return;
        if (!state.user || state.user.admin || state.user.isVip || state.user.isStockGuest) return;
        const coId = state.user.coId;
        const co = coId ? state.data?.companies?.[coId] : null;
        if (!co) return;
        const isTestCo = Boolean(co.isTestCompany || String(co.classGroup || '').toUpperCase() === 'TEST' || String(coId).startsWith('TEST-'));
        if (isTestCo) return;
        const fc = state.data?.finalContest;
        if (!fc || fc.published || co.contestInsurance) return;
        const insCfg = (typeof state.normalizeContestInsuranceConfig === 'function')
            ? state.normalizeContestInsuranceConfig(fc.insuranceConfig)
            : null;
        if (!insCfg) return;
        const finSet = (typeof this.getContestFinalistIdSet === 'function') ? this.getContestFinalistIdSet(fc) : new Set();
        const isFinalist = finSet.has(String(coId));
        const hasLaunched = Boolean(fc.launches && fc.launches[coId]);
        const isPurchaseOpen = (typeof state.isContestInsurancePurchaseOpen === 'function') && state.isContestInsurancePurchaseOpen(fc);
        const isNoticeActive = (typeof state.isContestInsuranceNoticeActive === 'function') && state.isContestInsuranceNoticeActive(fc);

        if (isPurchaseOpen && isFinalist && !hasLaunched) {
            try {
                const stampRaw = insCfg.purchaseOpenDate || ('MANUAL-' + String(fc.updatedAt || 0));
                const seenKey = `marsket_seen_ins_open_${coId}_${state.user.role || 'role'}_${String(stampRaw).replace(/[^A-Za-z0-9_-]/g, '')}`;
                if (typeof localStorage !== 'undefined' && localStorage.getItem(seenKey) === '1') return;
            } catch (e) {}
            this.showContestInsuranceInfoModal('open', true);
            return;
        }
        if (isNoticeActive) {
            try {
                const stampRaw = insCfg.noticeOpenDate || 'ACTIVE';
                const seenKey = `marsket_seen_ins_notice_${coId}_${state.user.role || 'role'}_${String(stampRaw).replace(/[^A-Za-z0-9_-]/g, '')}`;
                if (typeof localStorage !== 'undefined' && localStorage.getItem(seenKey) === '1') return;
            } catch (e) {}
            this.showContestInsuranceInfoModal('notice', true);
        }
    },

    openStudentLeagueView(preferredSubTab = null) {
        if (!state.user || state.user.admin || state.user.isVip || state.user.isStockGuest) return;
        const co = state.data?.companies?.[state.user.coId] || null;
        const leagueOn = Boolean(co && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('league', state.data?.config, co, state.user.coId));
        const duelsOn = Boolean(co && typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('duels', state.data?.config, co, state.user.coId));
        if (!leagueOn && !duelsOn) {
            return this.notify("La Clasificación de la Liga Aeroespacial aún no está activa.", "info");
        }
        const pref = (preferredSubTab === 'duels' || preferredSubTab === 'ranking') ? preferredSubTab : null;
        let targetSub = 'ranking';
        if (pref === 'duels' && duelsOn) targetSub = 'duels';
        else if (pref === 'ranking' && leagueOn) targetSub = 'ranking';
        else targetSub = (!leagueOn && duelsOn) ? 'duels' : (this.leagueSubTab === 'duels' && duelsOn ? 'duels' : 'ranking');
        this.navigate('contracts', { subTab: 'league', leagueSubTab: targetSub });
    },

    openCompanyCardModal(cid, allowBack = false, startFlipped = false) {
        const co = this._resolveCardStartup(cid);
        if (!co) return this.notify("Startup no disponible para vista de carta.", "warning");
        const isOwnOrAdmin = Boolean(state.user?.admin || (state.user?.coId && String(state.user.coId) === String(co.id)));
        const canSeeBack = Boolean(allowBack && isOwnOrAdmin);
        this._cardModalCid = co.id;
        this._cardModalAllowBack = canSeeBack;
        this._cardModalFlipped = Boolean(canSeeBack && startFlipped);

        const frontHtml = this._buildCompanyCardFaceHtml(co, false, '', canSeeBack);
        const backHtml = canSeeBack ? this._buildCompanyCardFaceHtml(co, true, '', true) : '';
        const blocked = (isOwnOrAdmin && co.cardMetrics?.blockedByDept) ? co.cardMetrics.blockedByDept : null;
        const radarList = (isOwnOrAdmin && Array.isArray(co.achievementsRadar)) ? co.achievementsRadar.filter(r => r && r.near) : [];

        let tierProgressHtml = '';
        if (isOwnOrAdmin && co.cardMetrics) {
            const curIge = Number(co.cardMetrics.ige || 0);
            const curTier = Number(co.cardMetrics.tier || 1);
            const tierSteps = [
                { tier: 1, nextName: 'Cian', targetIge: 55, targetBar: 50 },
                { tier: 2, nextName: 'Oro', targetIge: 72, targetBar: 65 },
                { tier: 3, nextName: 'Élite', targetIge: 86, targetBar: 78 }
            ];
            const stepObj = tierSteps.find(s => curTier <= s.tier);
            if (stepObj && curTier < 4) {
                const missingPts = Math.max(0, stepObj.targetIge - curIge);
                const pctBar = Math.max(4, Math.min(100, Math.round((curIge / stepObj.targetIge) * 100)));
                tierProgressHtml = `
                <div class="mx-auto px-2.5 py-1.5 bg-slate-950/80 border border-slate-800 rounded text-[11px] font-sans space-y-1">
                    <div class="flex justify-between items-center text-slate-200 gap-2">
                        <span>Progreso de Carta: <strong>Acero ➔ Cian ➔ Oro ➔ Élite</strong></span>
                        <span class="font-mono text-mars-cyan shrink-0">${curIge.toFixed(1)} / ${stepObj.targetIge} IGE</span>
                    </div>
                    <div class="w-full h-1.5 bg-slate-800 rounded overflow-hidden"><div class="h-full bg-mars-cyan transition-all" style="width:${pctBar}%;"></div></div>
                    <span class="block text-[10px] text-slate-300">${missingPts > 0 ? `Te faltan <strong>${missingPts.toFixed(1)} pts</strong> de IGE para subir a <strong>${stepObj.nextName}</strong> (y todas las barras ≥ ${stepObj.targetBar}).` : `Ya superas el IGE de <strong>${stepObj.nextName}</strong> (${stepObj.targetIge}): sube tus barras mínimas a ≥ ${stepObj.targetBar} para desbloquearlo.`}</span>
                </div>`;
            } else {
                tierProgressHtml = `
                <div class="mx-auto px-2.5 py-1.5 bg-emerald-950/40 border border-emerald-500/50 rounded text-[11px] font-sans text-emerald-200 text-center flex items-center justify-center gap-1.5">
                    ${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''}<span><strong>Nivel máximo Élite alcanzado</strong> (${curIge.toFixed(1)} IGE)</span>
                </div>`;
            }
        }

        const isCoordUser = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
        const curTierNum = Number(co.cardMetrics?.tier || 1);
        const tierReserve = tierProgressHtml ? (curTierNum < 4 ? 82 : 42) : 0;
        const blockedReserve = blocked ? 42 : 0;
        const radarReserve = radarList.length > 0 ? 38 : 0;
        const chromeReserve = (canSeeBack && isCoordUser) ? 205 : 195;
        const cardWidthExpr = `min(460px, 100%, max(180px, calc((90dvh - ${chromeReserve + tierReserve + blockedReserve + radarReserve}px) * 0.75)))`;
        const bannerWidthExpr = 'min(480px, 100%)';

        const html = `
        <div class="space-y-1.5 pb-1">
            <div id="company-card-stage" data-preserve-theme="true" ${canSeeBack ? 'role="button" tabindex="0" aria-label="Girar carta oficial de startup" onclick="ui.toggleCompanyCardFlip()" title="Pulsa sobre la carta para girar"' : ''} style="width: ${cardWidthExpr};" class="mx-auto ${canSeeBack ? 'cursor-pointer' : ''}">
                <div id="company-card-front" class="w-full ${this._cardModalFlipped ? 'hidden' : ''}">${frontHtml}</div>
                ${canSeeBack ? `<div id="company-card-back" class="w-full ${this._cardModalFlipped ? '' : 'hidden'}">${backHtml}</div>` : ''}
            </div>
            ${tierProgressHtml ? `<div style="width: ${bannerWidthExpr};" class="mx-auto">${tierProgressHtml}</div>` : ''}
            ${blocked ? `
            <div style="width: ${bannerWidthExpr};" class="mx-auto px-2.5 py-1.5 bg-amber-950/50 border border-amber-500/50 rounded text-[11px] leading-tight text-amber-200 font-mono text-center flex items-center justify-center gap-1.5">
                ${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span><strong>${this.escapeHTML(blocked.targetTier)}</strong> retenido: sube <strong>${this.escapeHTML(blocked.depts.join(', '))}</strong> a <strong>&gt;= ${blocked.requiredBar}</strong></span>
            </div>` : ''}
            ${radarList.length > 0 ? `
            <div style="width: ${bannerWidthExpr};" class="mx-auto px-2.5 py-1 bg-cyan-950/40 border border-cyan-500/40 rounded text-[11px] leading-tight text-cyan-200 font-mono text-center flex items-center justify-center gap-1.5">
                ${typeof marsIcon === 'function' ? marsIcon('radio', 'w-3.5 h-3.5 shrink-0') : ''}<span>Medalla cerca de desbloquear: <strong>${this.escapeHTML([...new Set(radarList.map(r => r.dept))].join(', '))}</strong></span>
            </div>` : ''}
        </div>`;

        const mIco = (k, c = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, c) : '');
        const igeBtnHtml = (isCoordUser && co.cardMetrics?.igeBreakdown)
            ? `<button type="button" onclick="ui.openIgeBreakdownModal('${this.escapeJsArg(co.id)}')" class="min-h-[44px] sm:whitespace-nowrap leading-tight text-center px-1.5 sm:px-3 py-1.5 bg-slate-900 border border-emerald-500/70 text-emerald-300 hover:bg-emerald-400 hover:text-black text-[11px] sm:text-xs font-bold uppercase rounded w-full sm:w-auto inline-flex items-center justify-center gap-1 sm:gap-1.5">${mIco('search', 'w-4 h-4')}<span>Desglose IGE</span></button>`
            : ((!isCoordUser && co.cardMetrics)
                ? `<button type="button" onclick="ui.openStudentIgeBreakdownModal('${this.escapeJsArg(co.id)}')" class="min-h-[44px] sm:whitespace-nowrap leading-tight text-center px-1.5 sm:px-3 py-1.5 bg-slate-900 border border-emerald-500/70 text-emerald-300 hover:bg-emerald-400 hover:text-black text-[11px] sm:text-xs font-bold uppercase rounded w-full sm:w-auto inline-flex items-center justify-center gap-1 sm:gap-1.5">${mIco('bar-chart', 'w-4 h-4')}<span>${state.user?.admin ? 'Ver IGE' : 'Mi IGE'}</span></button>`
                : '');
        const actions = canSeeBack
            ? `<div class="grid grid-cols-2 sm:flex sm:flex-nowrap items-center justify-end gap-2 w-full">
                   <button type="button" onclick="ui.toggleCompanyCardFlip()" class="min-h-[44px] sm:whitespace-nowrap leading-tight text-center px-1.5 sm:px-3 py-1.5 bg-slate-800 border border-slate-600 text-white hover:bg-slate-700 text-[11px] sm:text-xs font-bold uppercase rounded w-full sm:w-auto inline-flex items-center justify-center gap-1 sm:gap-1.5">${mIco('refresh', 'w-4 h-4')}<span>Girar Carta</span></button>
                   ${igeBtnHtml}
                   <button type="button" onclick="ui.exportCompanyCardPDF('${this.escapeJsArg(co.id)}')" class="min-h-[44px] sm:whitespace-nowrap leading-tight text-center px-1.5 sm:px-3 py-1.5 bg-mars-cyan text-black hover:bg-white text-[11px] sm:text-xs font-black uppercase rounded w-full sm:w-auto inline-flex items-center justify-center gap-1 sm:gap-1.5">${mIco('file-text', 'w-4 h-4')}<span>Descargar PDF</span></button>
                   <button type="button" onclick="ui.closeModal()" class="min-h-[44px] sm:whitespace-nowrap leading-tight text-center px-2 sm:px-4 py-1.5 bg-slate-800 border border-slate-600 text-white hover:bg-slate-700 text-[11px] sm:text-xs font-bold uppercase rounded w-full sm:w-auto">Cerrar</button>
               </div>`
            : '';

        this.showModal(`🃏 Carta Oficial // ${co.name || co.id}`, html, actions, 'max-w-2xl');
    },

    openStudentIgeBreakdownModal(cid) {
        const co = this._resolveCardStartup(cid);
        if (!co) return this.notify("Startup no disponible para ver el desglose IGE.", "warning");
        const isOwnOrAdmin = Boolean(state.user?.admin || (state.user?.coId && String(state.user.coId) === String(co.id)));
        if (!isOwnOrAdmin) return;

        const cm = co.cardMetrics || {};
        const lw = (state.data?.config?.leagueWeights && typeof state.data.config.leagueWeights === 'object')
            ? state.data.config.leagueWeights
            : (typeof DEFAULT_LEAGUE_WEIGHTS !== 'undefined' ? DEFAULT_LEAGUE_WEIGHTS : { tech: 25, econ: 20, academic: 20, brand: 15, culture: 20 });
        const wTech = Number(lw.tech ?? 25);
        const wEcon = Number(lw.econ ?? 20);
        const wAcad = Number(lw.academic ?? 20);
        const wBrand = Number(lw.brand ?? 15);
        const wCult = Number(lw.culture ?? 20);
        const wSum = Math.max(1, wTech + wEcon + wAcad + wBrand + wCult);
        const scaleW = 100 / wSum;

        const summaryArr = Array.isArray(cm.blockSummary) ? cm.blockSummary : [];
        const summaryMap = {};
        summaryArr.forEach(item => {
            if (item && item.key) summaryMap[item.key] = item;
        });

        const blockDefs = [
            { key: 'tech', icon: 'rocket', label: 'Técnico', desc: 'Ingeniería, prototipo y banco de pruebas.', fallbackMax: Math.round(wTech * scaleW * 10) / 10 },
            { key: 'econ', icon: 'coins', label: 'Económico', desc: 'Contratos, financiación y gestión económica.', fallbackMax: Math.round(wEcon * scaleW * 10) / 10 },
            { key: 'acad', icon: 'file-text', label: 'Académico', desc: 'Evaluación de las materias del proyecto (progresivo por fases).', fallbackMax: Math.round(wAcad * scaleW * 10) / 10 },
            { key: 'brand', icon: 'megaphone', label: 'Marca', desc: 'Identidad, marketing y presencia en «Órbita.».', fallbackMax: Math.round(wBrand * scaleW * 10) / 10 },
            { key: 'culture', icon: 'medal', label: 'Cultura e Innovación', desc: 'Medallas, constancia y funcionamiento del equipo.', fallbackMax: Math.round(wCult * scaleW * 10) / 10 }
        ];

        const igeVal = Number(cm.ige ?? 0);
        const penaltyVal = Number(cm.penaltyPts ?? 0);

        const html = `
        <div class="space-y-3 text-xs">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-emerald-950/30 border border-emerald-500/50 rounded p-3">
                <p class="text-[11px] text-slate-200 font-sans">El IGE crece de forma progresiva a lo largo de las 4 fases.</p>
                <div class="text-base sm:text-lg font-orbitron font-black text-emerald-300 whitespace-nowrap">IGE: ${igeVal.toFixed(1)} / 100</div>
            </div>

            <div class="space-y-2">
                ${blockDefs.map(def => {
                    const entry = summaryMap[def.key] || null;
                    const maxPts = entry && entry.maxPoints !== undefined ? Number(entry.maxPoints) : def.fallbackMax;
                    const hasPts = Boolean(entry && entry.points !== undefined);
                    const pts = hasPts ? Number(entry.points) : 0;
                    const pct = (hasPts && maxPts > 0) ? Math.max(0, Math.min(100, Math.round((pts / maxPts) * 100))) : 0;
                    const scoreLabel = hasPts ? `${pts.toFixed(1)} / ${maxPts.toFixed(1)} pt` : `-- / ${maxPts.toFixed(1)} pt`;
                    return `
                    <div class="bg-slate-950/80 border border-slate-800 rounded p-2.5 space-y-1.5">
                        <div class="flex justify-between items-center gap-2">
                            <span class="font-bold text-white uppercase inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon(def.icon, 'w-4 h-4 shrink-0') : ''}<span>${this.escapeHTML(def.label)}</span></span>
                            <span class="font-mono font-black text-mars-cyan whitespace-nowrap">${this.escapeHTML(scoreLabel)}</span>
                        </div>
                        <div class="w-full h-2 bg-slate-900 rounded overflow-hidden">
                            <div class="h-full bg-mars-cyan" style="width: ${pct}%;"></div>
                        </div>
                        <div class="text-[11px] font-sans text-slate-300">${this.escapeHTML(def.desc)}</div>
                    </div>`;
                }).join('')}
            </div>

            <div class="bg-slate-950/80 border border-mars-magenta/40 rounded p-2.5 flex justify-between items-center gap-2">
                <div>
                    <div class="font-bold text-red-300 uppercase inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('scale', 'w-4 h-4 shrink-0') : ''}<span>Penalizaciones</span></div>
                    <div class="text-[11px] font-sans text-slate-300">Sanciones AEE y contratos incumplidos.</div>
                </div>
                <span class="font-mono font-black text-red-300 whitespace-nowrap">-${penaltyVal.toFixed(1)} pt</span>
            </div>

            <p class="text-[11px] font-sans text-slate-300 bg-slate-950/70 border border-slate-800 rounded p-2.5">
                Para subir de marco en ${state.user?.admin ? 'su Carta' : 'tu Carta'} (<strong>Acero ➔ Cian ➔ Oro ➔ Élite</strong>) necesitas alcanzar el IGE objetivo y mantener equilibradas las 5 barras departamentales.
            </p>
        </div>`;

        const actions = `<button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(co.id)}', true)" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black text-xs font-black uppercase rounded">${state.user?.admin ? '← Volver a la Carta' : '← Volver a mi Carta'}</button>`;
        this.showModal(`📊 Desglose IGE // ${co.name || co.id}`, html, actions, 'max-w-xl');
    },

    toggleCompanyCardFlip() {
        if (!this._cardModalAllowBack) return;
        const frontEl = document.getElementById('company-card-front');
        const backEl = document.getElementById('company-card-back');
        if (!frontEl || !backEl) return;
        this._cardModalFlipped = !this._cardModalFlipped;
        frontEl.classList.toggle('hidden', this._cardModalFlipped);
        backEl.classList.toggle('hidden', !this._cardModalFlipped);
    },

    openMedalDetailModal(cid, achCode) {
        const co = this._resolveCardStartup(cid);
        if (!co) return;
        const isOwnOrAdmin = Boolean(state.user?.admin || (state.user?.coId && String(state.user.coId) === String(co.id)));
        if (!isOwnOrAdmin) return;
        const ach = co.achievements?.[achCode];
        const def = (typeof gamification !== 'undefined' && gamification.getAchievementDef) ? gamification.getAchievementDef(achCode) : null;
        if (!ach || !def) return;
        const earnedStr = ach.earnedAt ? new Date(ach.earnedAt).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) : '--';
        const desc = ach.desc || def.desc || 'Logro oficial desbloqueado.';
        const html = `
        <div class="text-center space-y-4 py-2">
            <div class="mx-auto w-40 h-40 p-3 bg-slate-900 border-2 border-amber-400/60 rounded-xl flex items-center justify-center shadow-[0_0_25px_rgba(251,191,36,0.2)]">
                <img src="${this.escapeAttr(def.icon)}" alt="${this.escapeAttr(def.name)}" class="w-full h-full object-contain">
            </div>
            <div>
                <span class="px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-950/60 border border-amber-400/50 text-amber-300 rounded">${this.escapeHTML(def.dept)} · ${this.escapeHTML(def.code)}</span>
                <h3 class="text-lg font-orbitron font-black text-white uppercase mt-2">${this.escapeHTML(ach.name || def.name)}</h3>
                <p class="text-xs text-slate-300 mt-2 leading-relaxed">${this.escapeHTML(desc)}</p>
                <p class="text-[11px] font-mono text-mars-cyan mt-3">Desbloqueada: ${this.escapeHTML(earnedStr)}${Number(ach.count || 1) > 1 ? ` · Veces: ${Number(ach.count)}` : ''}</p>
            </div>
        </div>`;
        const actions = `<button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(co.id)}', true, true)" class="min-h-[44px] px-5 py-2 bg-mars-cyan text-black text-xs font-black uppercase rounded">← Volver a la Vitrina</button>`;
        this.showModal(`🏅 Insignia Oficial`, html, actions, 'max-w-md');
    },

    openLockedMedalHintModal(cid, achCode, hasRadar = false) {
        const co = this._resolveCardStartup(cid);
        if (!co) return;
        const isOwnOrAdmin = Boolean(state.user?.admin || (state.user?.coId && String(state.user.coId) === String(co.id)));
        if (!isOwnOrAdmin) return;
        const def = (typeof gamification !== 'undefined' && gamification.getAchievementDef)
            ? gamification.getAchievementDef(achCode)
            : ((typeof ACHIEVEMENTS_DEF !== 'undefined' && Array.isArray(ACHIEVEMENTS_DEF)) ? ACHIEVEMENTS_DEF.find(a => a.code === achCode) : null);
        if (!def) return;
        const deptLabels = {
            CEO: 'Dirección (CEO)',
            TEC: 'Ingeniería (Técnico)',
            FIN: 'Finanzas & ECO',
            OPS: 'Operaciones e IA',
            MKT: 'Marketing y Órbita.',
            GLB: 'Misión de Equipo',
            EXC: 'Exclusivo de Promoción',
            SEC: 'Logro Secreto ???'
        };
        const isSecret = String(def.dept || '').toUpperCase() === 'SEC' || String(def.category || '').toUpperCase() === 'SECRETO';
        const showRadar = Boolean(hasRadar && !isSecret);
        const scopeLabel = deptLabels[String(def.dept || '').toUpperCase()] || 'Misión MARS-KET';
        const hintText = isSecret
            ? 'Expediente clasificado por la AEE · Sin pistas disponibles. Solo el curso revelará su secreto.'
            : (def.hint || 'Se desbloquea automáticamente al cumplir hitos clave durante la misión.');
        const headingText = isSecret ? '??? · Expediente Clasificado' : '??? · Logro Bloqueado';
        const radarBanner = showRadar
            ? `<div class="mt-3 p-2.5 rounded border border-mars-cyan/60 bg-cyan-950/60 text-mars-cyan text-xs font-mono flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('star', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span><strong>Señal de radar activa:</strong> ¡Estáis muy cerca de desbloquear un logro en este ámbito!</span></div>`
            : '';
        const html = `
        <div class="text-center space-y-4 py-2">
            <div class="mx-auto w-32 h-32 p-3 bg-slate-900 border-2 ${showRadar ? 'border-mars-cyan/70 shadow-[0_0_20px_rgba(0,240,255,0.2)]' : 'border-slate-700'} rounded-xl flex items-center justify-center">
                <img src="assets/medals/SECRET_LOCKED.svg" alt="???" loading="lazy" decoding="async" class="w-4/5 h-4/5 object-contain opacity-80">
            </div>
            <div>
                <span class="px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase bg-slate-900 border border-slate-700 text-slate-300 rounded">${this.escapeHTML(scopeLabel)}</span>
                <h3 class="text-lg font-orbitron font-black text-white uppercase mt-2">${this.escapeHTML(headingText)}</h3>
                <p class="text-xs text-slate-200 mt-2 leading-relaxed italic">«${this.escapeHTML(hintText)}»</p>
                ${radarBanner}
            </div>
        </div>`;
        const actions = `<button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(co.id)}', true, true)" class="min-h-[44px] px-5 py-2 bg-mars-cyan text-black text-xs font-black uppercase rounded">← Volver a la Vitrina</button>`;
        this.showModal(isSecret ? '🕵️ Expediente Clasificado' : '🔒 Pista de Insignia', html, actions, 'max-w-md');
    },

    exportCompanyCardPDF(cid) {
        const co = this._resolveCardStartup(cid);
        if (!co) return;
        const isOwnOrAdmin = Boolean(state.user?.admin || (state.user?.coId && String(state.user.coId) === String(co.id)));
        if (!isOwnOrAdmin) return this.notify("Solo puedes descargar el PDF de tu propia startup.", "error");
        const origin = new URL('.', window.location.href).href;
        const frontHtml = this._buildCompanyCardFaceHtml(co, false, origin, true, true);
        const backHtml = this._buildCompanyCardFaceHtml(co, true, origin, true, true);
        const w = window.open('', '_blank', 'width=1100,height=780');
        if (!w) return this.notify("El navegador bloqueó la ventana de impresión. Permite ventanas emergentes.", "warning");
        w.document.open();
        w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Carta Oficial - ${this.escapeHTML(co.name || co.id)}</title>
        <style>
            @page { size: A4 landscape; margin: 10mm; }
            @font-face { font-family: 'Orbitron'; font-style: normal; font-weight: 400 900; font-display: swap; src: url('${this.escapeAttr(origin)}css/fonts/orbitron.woff2') format('woff2'); }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { margin: 0; padding: 16px; background: #0b1120; color: #fff; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; }
            .sheet { display: flex; gap: 28px; align-items: center; justify-content: center; width: 100%; max-width: 960px; }
            .slot { width: 380px; max-width: 45vw; break-inside: avoid; page-break-inside: avoid; }
            .toolbar { margin-top: 16px; display: flex; gap: 10px; }
            @media print { .toolbar { display: none !important; } body { background: #ffffff !important; padding: 0; } }
        </style></head><body>
        <div class="sheet">
            <div class="slot">${frontHtml}</div>
            <div class="slot">${backHtml}</div>
        </div>
        <div class="toolbar">
            <button onclick="window.print()" style="min-height:44px;min-width:44px;padding:10px 20px;font-weight:800;cursor:pointer;background:#00f0ff;color:#000;border:none;border-radius:6px;">🖨️ Imprimir / Guardar PDF</button>
            <button onclick="window.close()" style="min-height:44px;min-width:44px;padding:10px 16px;font-weight:700;cursor:pointer;background:#1e293b;color:#fff;border:1px solid #475569;border-radius:6px;">Cerrar</button>
        </div>
        </body></html>`);
        w.document.close();
        try { w.opener = null; } catch (_e) {}
    },

    renderBrentCompactPill(co = null) {
        if (typeof gamification === 'undefined' || !gamification.getBrentInfo) return '';
        const cid = co?.id || state.user?.coId || '';
        const info = gamification.getBrentInfo(state.data?.config, co, cid);
        if (!info.active) return '';
        const sign = info.deltaPct > 0 ? '+' : '';
        const cls = info.deltaPct > 0
            ? 'bg-red-950/70 border-mars-magenta/60 text-red-300 hover:border-mars-magenta/60'
            : (info.deltaPct < 0 ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-200 hover:border-emerald-300' : 'bg-slate-900 border-amber-400/50 text-amber-200 hover:border-amber-300');
        return `<button type="button" onclick="ui.modalBrentMonitor()" title="Ver histórico y reglas del Índice Energético Brent" class="min-h-[44px] px-3 py-1.5 border rounded-sm font-mono text-xs font-bold transition-colors sm:whitespace-nowrap text-left leading-snug inline-flex items-center gap-1 ${cls}">
            ${typeof marsIcon === 'function' ? marsIcon('fuel', 'w-4 h-4 shrink-0') : ''}<span>Energía (Brent) ${sign}${info.deltaPct.toFixed(1)}%</span>${typeof marsIcon === 'function' ? marsIcon('info', 'w-4 h-4 shrink-0') : ''}
        </button>`;
    },

    modalBrentMonitor() {
        const co = (!state.user?.admin && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const cid = co?.id || state.user?.coId || '';
        const info = (typeof gamification !== 'undefined' && gamification.getBrentInfo)
            ? gamification.getBrentInfo(state.data?.config, co, cid)
            : { active: false };
        if (!info.active) {
            return this.notify("El Índice Energético Brent está actualmente desactivado por Coordinación.", "info");
        }
        const sign = info.deltaPct > 0 ? '+' : '';
        const nextSess = gamification.getNextBrentSessionLabel ? gamification.getNextBrentSessionLabel() : 'L/X/V 08:00';
        const chartSvg = gamification.renderBrentChartSvg ? gamification.renderBrentChartSvg(info.history, info.baseUsd, 120, info.prePhaseHistory || []) : '';
        const html = `
        <div class="space-y-4">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono text-xs">
                <div class="p-2.5 bg-black border border-slate-800 rounded">
                    <span class="text-[10px] text-slate-400 uppercase block">Barril Actual</span>
                    <strong class="text-base text-amber-300">${info.currentUsd.toFixed(2)} $</strong>
                </div>
                <div class="p-2.5 bg-black border border-slate-800 rounded">
                    <span class="text-[10px] text-slate-400 uppercase block">Base 0 %</span>
                    <strong class="text-base text-white">${info.baseUsd.toFixed(2)} $</strong>
                </div>
                <div class="p-2.5 bg-black border border-slate-800 rounded">
                    <span class="text-[10px] text-slate-400 uppercase block">Impacto Catálogo</span>
                    <strong class="text-base ${info.deltaPct > 0 ? 'text-red-300' : (info.deltaPct < 0 ? 'text-emerald-400' : 'text-mars-cyan')}">${sign}${info.deltaPct.toFixed(1)} %</strong>
                </div>
                <div class="p-2.5 bg-black border border-slate-800 rounded">
                    <span class="text-[10px] text-slate-400 uppercase block">Próximo Corte</span>
                    <strong class="text-sm text-mars-cyan">${this.escapeHTML(nextSess)}</strong>
                </div>
            </div>
            <div class="p-3 bg-slate-950 border border-slate-800 rounded">
                <div class="flex justify-between items-center text-[11px] font-mono text-slate-400 mb-2">
                    <span>Histórico (${info.history.length} sesiones${(info.prePhaseHistory && info.prePhaseHistory.length) ? ` + ${info.prePhaseHistory.length}d previos` : ''})</span>
                    <span>Modo: ${info.mode === 'capped15' ? '±15 % acotado' : '100 % proporcional'}</span>
                </div>
                ${chartSvg}
            </div>
            <div class="p-3 bg-cyan-950/30 border border-cyan-500/40 rounded text-xs text-slate-200 space-y-1">
                <p><strong>Reglas de Aula:</strong></p>
                <p>• Solo afecta al <strong>Catálogo Oficial B2C</strong> (nunca a piezas I+D a medida ni al Mercado Secundario B2B).</p>
                <p>• Al enviar tu pedido a Finanzas, el precio queda <strong>congelado 72 horas</strong> (máx. 2 pedidos pendientes bloqueados). Si caduca antes de aprobar, se actualiza al precio Brent vigente.</p>
            </div>
        </div>`;
        this.showModal("🛢️ Monitor Índice Energético Brent", html, "", "max-w-xl");
    },

    normalizeB2BItemName(name) {
        return String(name || '')
            .replace(/^(\[B2B\]\s*)+/i, '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .toLowerCase();
    },

    findCatalogMatchForB2B(itemName, itemId, catalogList = null) {
        const cat = Array.isArray(catalogList) ? catalogList : (Array.isArray(state.data?.catalog) ? state.data.catalog : []);
        const rawId = String(itemId || '').trim();
        const validId = (rawId && rawId.toUpperCase() !== 'B2B-ITEM') ? rawId : '';
        if (validId) {
            const byId = cat.find(c => c && String(c.id) === validId);
            if (byId) return byId;
        }
        const nameNorm = this.normalizeB2BItemName(itemName);
        if (!nameNorm) return null;
        return cat.find(c => c && this.normalizeB2BItemName(c.name) === nameNorm) || null;
    },

    renderB2BFairPriceBadge(itemName, itemId, offerPrice, qty = 1) {
        const catMatch = this.findCatalogMatchForB2B(itemName, itemId);
        if (!catMatch) return '';
        const co = (!state.user?.admin && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const baseCatPrice = Number(catMatch.price || 0);
        const catPrice = (typeof gamification !== 'undefined' && gamification.getEffectiveCatalogPrice)
            ? gamification.getEffectiveCatalogPrice(catMatch, state.data?.config, co, co?.id || '')
            : baseCatPrice;
        if (!Number.isFinite(catPrice) || catPrice <= 0) return '';
        const unitOffer = (Number(offerPrice) || 0) / Math.max(1, Number(qty) || 1);
        const diffPct = ((unitOffer - catPrice) / catPrice) * 100;
        const pctRounded = Math.round(diffPct);
        if (diffPct < 0) {
            const label = diffPct <= -15 ? `Chollo (${pctRounded}% vs nuevo)` : `Buen precio (${pctRounded}% vs nuevo)`;
            return `<span class="px-1.5 py-0.5 text-[10px] font-mono font-black bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>${label}</span></span>`;
        }
        if (diffPct <= 10) {
            const diffTxt = pctRounded === 0 ? 'igual' : `+${pctRounded}%`;
            return `<span class="px-1.5 py-0.5 text-[10px] font-mono font-black bg-amber-950/70 border border-amber-500/60 text-amber-300 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>Precio similar (${diffTxt} vs nuevo)</span></span>`;
        }
        return `<span class="px-1.5 py-0.5 text-[10px] font-mono font-black bg-red-950/70 border border-mars-magenta/60 text-red-300 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('red') : ''}<span>Más caro que nuevo (+${pctRounded}% vs catálogo)</span></span>`;
    },

    _ensureStudentMoreMenuListeners() {
        if (this._studentMoreMenuListenersBound || typeof document === 'undefined') return;
        this._studentMoreMenuListenersBound = true;
        document.addEventListener('click', (ev) => {
            const pop = document.getElementById('student-nav-more-popover');
            const btn = document.getElementById('nav-btn-student-more');
            if (!pop || pop.classList.contains('hidden')) return;
            const t = ev && ev.target;
            if ((pop.contains && pop.contains(t)) || (btn && btn.contains && btn.contains(t))) return;
            this.closeStudentNavMore();
        });
        document.addEventListener('keydown', (ev) => {
            if (ev && ev.key === 'Escape') this.closeStudentNavMore();
        });
    },

    toggleStudentNavMore() {
        this._ensureStudentMoreMenuListeners();
        const pop = document.getElementById('student-nav-more-popover');
        const btn = document.getElementById('nav-btn-student-more');
        if (!pop) return;
        const willOpen = pop.classList.contains('hidden');
        if (willOpen) {
            if (typeof this.closeStudentGearMenu === 'function') this.closeStudentGearMenu();
            if (typeof this.closeHudMobileMenu === 'function') this.closeHudMobileMenu();
        }
        pop.classList.toggle('hidden', !willOpen);
        if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    },

    closeStudentNavMore() {
        const pop = document.getElementById('student-nav-more-popover');
        const btn = document.getElementById('nav-btn-student-more');
        if (pop) pop.classList.add('hidden');
        if (btn) btn.setAttribute('aria-expanded', 'false');
    },

    getStudentCheatSheetData(roleKey, co = null) {
        const normKey = (roleKey === 'OPERACIONES') ? 'OPERACIONES_IA' : String(roleKey || 'CEO').toUpperCase();
        const phInfo = (typeof this.getCurrentPhaseInfo === 'function') ? this.getCurrentPhaseInfo() : { key: 'I', name: 'Fase I' };
        const phSched = (typeof this.getOfficialPhaseSchedule === 'function') ? this.getOfficialPhaseSchedule() : {};
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const dSched = state.data?.config?.deliverableSchedule || {};
        const legacyDl = state.data?.config?.deadlines || {};
        const fmtIso = (iso) => {
            if (!iso) return '--';
            const s = String(iso).slice(0, 10);
            if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
                const [y, m, d] = s.split('-');
                return `${d}/${m}/${y}`;
            }
            return s;
        };

        const auxDept = co?.auxRoleDept || '';
        const roleMeta = {
            CEO: {
                title: '🎖️ Dirección General (CEO)',
                mission: 'Coordinas al equipo, visas los entregables antes de enviarlos al profesorado y firmas los contratos estratégicos.',
                flows: [
                    { title: 'Entregables', text: 'Compañero sube Drive → revisas en Sala de Mando o 📋 Supervisión Entregas → Enviar al profesor (o Devolver).' },
                    { title: 'Contratos y Marca', text: 'Firmas contratos en 🤝 Contratos y das el visto bueno al logo y eslogan de Marketing.' },
                    { title: 'Subsanar y seguir al equipo', text: 'Si un profesor devuelve algo, usas Reenviar subsanado; en Estado del equipo ves quién tiene tareas paradas.' },
                    { title: 'Trámites', text: 'En ⋯ Más → Trámites pides cambios de nombre o bajas; las licencias AESA y tus publicaciones de Lengua (Nota de prensa F-I, Reportaje F-III y Noticia F-IV) se gestionan desde Inicio.' }
                ]
            },
            TECNICO: {
                title: '⚙️ Departamento Técnico (I+D)',
                mission: 'Diseñas el cohete, preparas la lista de piezas (BOM) y registras los lanzamientos en el Banco de Vuelos.',
                flows: [
                    { title: 'Comprar piezas', text: 'Eliges en SUPER-MARSKET (Catálogo · 2.ª mano · I+D) → envías carrito a Finanzas → Operaciones recepciona y entra al Taller.' },
                    { title: 'Hoja de Taller', text: 'Marcas piezas montadas → envías instrucciones a Operaciones → documentan el montaje real y te la devuelven.' },
                    { title: 'I+D y 2.ª mano (B2B)', text: 'Piezas fuera de catálogo pasan por CEO → Coordinación; sobrantes se venden desde Taller sin Google Docs.' },
                    { title: 'Vuelos (desde Fase II)', text: 'Con piezas activas en Taller, registras altura, reactivos y vídeo en el Banco de Vuelos para validación de FyQ/MAT.' }
                ]
            },
            FINANZAS: {
                title: '💰 Dirección Financiera (Finanzas)',
                mission: 'Controlas la tesorería, apruebas compras de materiales/campañas y elaboras los 4 documentos económicos.',
                flows: [
                    { title: 'Aprobar gastos', text: 'Revisas pedidos de Técnico, ofertas B2B y campañas de Marketing → Aprobar (si hay saldo > 0 €v) o Denegar.' },
                    { title: 'Control de saldo', text: 'Si bajáis a ≤ 0 €v, se bloquean compras y trámites hasta ingresar fondos (patrocinios, contratos o B2B).' },
                    { title: 'Informes ECO', text: 'Exportas las tablas en blanco, montas tus fórmulas en Sheets y subes el enlace al CEO.' },
                    { title: 'Ingresos', text: 'Coordinas patrocinios con Marketing y vigilas el cumplimiento de los contratos en 🤝 Contratos.' }
                ]
            },
            MARKETING: {
                title: '🎨 Marketing e Identidad',
                mission: 'Creas la identidad de marca (logo y eslogan), diseñas las campañas publicitarias, el Business Model y el Dossier para inversores.',
                flows: [
                    { title: 'Identidad (todas las fases)', text: 'Al entregar 1A/1B Marca en 📤 Entregables ya cuenta como Logo y Eslogan; en Marketing puedes pedir cambios cuando quieras.' },
                    { title: 'Campañas (Fases II–IV)', text: 'Contratas campaña → paga Finanzas → subes acciones con Drive → revisa CEO → aprueba LEN/LYE.' },
                    { title: 'Patrocinios', text: 'Registras el patrocinador con justificante en 🤝 Contratos → Coordinación valida y entra el dinero (€v).' },
                    { title: 'Entregables', text: 'Subes tus documentos comerciales desde 📤 Entregables para revisión del CEO.' }
                ]
            },
            OPERACIONES_IA: {
                title: '📦 Operaciones y Uso Ético de IA',
                mission: 'Gestionas las compras reales de material, la Hoja de Taller junto al Técnico, el goniómetro y la Bitácora de IA.',
                flows: [
                    { title: 'Recepción en Taller', text: 'Cuando Finanzas aprueba una compra del Técnico, anotas el coste real (€ de tienda) y confirmas para pasarlo al Taller/BOM.' },
                    { title: 'Hoja de Taller', text: 'Recibes la hoja del Técnico, documentas el montaje real y se la devuelves.' },
                    { title: 'Bitácora IA', text: 'Registras y validas cada uso de IA del equipo (con enlace Drive) para las entregas 4A/4B y validación de LYE.' },
                    { title: 'Goniómetro y Entregables', text: 'Coordinas mediciones con Técnico (Fase II) y envías tus entregables al CEO desde 📤 Entregables.' }
                ]
            },
            AUXILIAR: {
                title: auxDept ? `🤝 Socio Auxiliar (Paridad con ${auxDept.replace('_', ' ')})` : '🤝 Socio Auxiliar (Apoyo General / 6.º Socio)',
                mission: auxDept
                    ? `Trabajas en paridad operativa con ${auxDept.replace('_', ' ')} y conservas tu voto propio en Asamblea.`
                    : 'Apoyas al equipo auditando permisos de Google Drive, cubriendo al departamento que te vincule el CEO y votando con voz propia en Asamblea.',
                flows: [
                    { title: 'Paridad de departamento', text: auxDept ? `Tienes los mismos botones que ${auxDept.replace('_', ' ')} para avanzar tareas.` : 'Cuando el CEO solicite tu vinculación y Coordinación la apruebe, operarás en paridad con ese puesto.' },
                    { title: 'Permisos Drive', text: 'Comprueba que todos los enlaces del equipo están en «Fomento centros de enseñanza (Lector)».' },
                    { title: 'Voto independiente', text: 'En ⋯ Más → Trámites y Asamblea tu voto cuenta como 1 socio más (separado del departamento).' },
                    { title: 'Entregables', text: 'Puedes revisar el avance del equipo en 📤 Entregables.' }
                ]
            }
        };

        const phaseOrder = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
        const activePhaseNum = phaseOrder[phInfo.key] || 1;
        const effectiveRoleForDocs = (normKey === 'AUXILIAR' && auxDept) ? (auxDept === 'OPERACIONES' ? 'OPERACIONES_IA' : auxDept) : normKey;
        const roleDefs = defs.filter(d => {
            const roleMatch = (effectiveRoleForDocs === 'OPERACIONES_IA') ? (d.role === 'OPERACIONES_IA' || d.role === 'OPERACIONES') : (d.role === effectiveRoleForDocs);
            if (!roleMatch) return false;
            const dPh = (typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
            return (phaseOrder[dPh] || 9) <= activePhaseNum;
        }).sort((a, b) => {
            const pa = phaseOrder[(typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(a.key) : a.phase] || 9;
            const pb = phaseOrder[(typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(b.key) : b.phase] || 9;
            return pa - pb;
        }).map(d => {
            const ph = (typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
            const dlRaw = dSched[d.key]?.deadline || legacyDl[d.key] || d.defaultDate || phSched[ph]?.end || '';
            return {
                key: d.key,
                phase: ph,
                isCurrent: ph === phInfo.key,
                name: d.name || d.shortName,
                subject: d.subject || '',
                deadline: fmtIso(dlRaw)
            };
        });

        const meta = roleMeta[normKey] || roleMeta.CEO;
        return {
            title: meta.title,
            mission: meta.mission,
            flows: meta.flows,
            phaseKey: phInfo.key,
            phaseName: phInfo.name || ('Fase ' + phInfo.key),
            phaseDeliverables: roleDefs
        };
    },

    printStudentRoleCheatSheetPDF(roleOrAll = null) {
        if (!state.user) return;
        if (typeof this.closeStudentNavMore === 'function') this.closeStudentNavMore();

        const isCoord = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toLowerCase() === 'coordinador');
        const validRoles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
        const co = (!state.user.admin && state.user.coId) ? state.data?.companies?.[state.user.coId] : null;

        let rolesToPrint = [];
        if (isCoord) {
            const req = String(roleOrAll || 'ALL').toUpperCase();
            rolesToPrint = req === 'ALL' ? ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'] : (validRoles.includes(req) ? [req] : ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA']);
        } else if (state.user.admin) {
            return this.notify('Solo Coordinación puede imprimir el pack de chuletas de alumnos.', 'info');
        } else if (state.user.role === 'AUXILIAR' && (!co || !co.auxRoleDept)) {
            rolesToPrint = ['AUXILIAR'];
        } else {
            const rawEff = (typeof this.getEffectiveRole === 'function' && co) ? this.getEffectiveRole(co) : state.user.role;
            const normEff = (rawEff === 'OPERACIONES') ? 'OPERACIONES_IA' : String(rawEff || 'CEO').toUpperCase();
            rolesToPrint = [validRoles.includes(normEff) ? normEff : 'CEO'];
        }

        const todayStr = (() => {
            const iso = new Date().toISOString().slice(0, 10);
            const [y, m, d] = iso.split('-');
            return `${d}/${m}/${y}`;
        })();

        const pagesHtml = rolesToPrint.map(rKey => {
            const sheet = this.getStudentCheatSheetData(rKey, isCoord ? null : co);
            const roleDefs = sheet.phaseDeliverables || [];

            const rowsHtml = roleDefs.length > 0
                ? roleDefs.map(d => {
                    return `<tr style="${d.isCurrent ? 'background:#ecfeff;' : ''}">
                        <td style="font-weight:700;text-align:center;">Fase ${this.escapeHTML(d.phase)}${d.isCurrent ? ' ★' : ''}</td>
                        <td><strong>${this.escapeHTML(d.name)}</strong></td>
                        <td style="font-family:monospace;font-size:10px;">${this.escapeHTML(d.subject || '')}</td>
                        <td style="font-family:monospace;font-size:10px;text-align:right;"><strong>${this.escapeHTML(d.deadline)}</strong></td>
                    </tr>`;
                }).join('')
                : `<tr><td colspan="4" style="text-align:center;color:#475569;font-style:italic;padding:10px;">En esta fase no tienes entregables propios; coordínate con tu equipo y revisa tus flujos abajo.</td></tr>`;

            return `
            <article class="cheat-page">
                <header class="cheat-hdr">
                    <div>
                        <div class="cheat-kicker">MARS-KET OS · CHULETA RÁPIDA DE DEPARTAMENTO</div>
                        <h1>${this.escapeHTML(sheet.title)}</h1>
                    </div>
                    <div class="cheat-meta">
                        <div><strong>Fase activa:</strong> ${this.escapeHTML(sheet.phaseName || ('Fase ' + sheet.phaseKey))}</div>
                        <div><strong>Actualizado:</strong> ${this.escapeHTML(todayStr)}</div>
                    </div>
                </header>

                <section class="cheat-box">
                    <h2>1. Tu misión en 2 líneas</h2>
                    <p>${this.escapeHTML(sheet.mission)}</p>
                </section>

                <section class="cheat-box">
                    <h2>2. Tus entregables hasta la fase activa (★ = Fase activa ahora)</h2>
                    <table>
                        <thead>
                            <tr>
                                <th style="width:74px;text-align:center;">Fase</th>
                                <th>Entregable</th>
                                <th style="width:65px;">Materia</th>
                                <th style="width:95px;text-align:right;">Cierre</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </section>

                <section class="cheat-box">
                    <h2>3. Tus flujos clave paso a paso (quién hace qué)</h2>
                    <ul class="cheat-flows">
                        ${(sheet.flows || []).map(f => `<li><strong>${this.escapeHTML(f.title)}:</strong> ${this.escapeHTML(f.text)}</li>`).join('')}
                    </ul>
                </section>

                <section class="cheat-box cheat-steps">
                    <h2>4. Tu rutina de 3 pasos en clase</h2>
                    <ol>
                        <li><strong>Mira «🎯 Hoy te toca» en 🏠 Inicio:</strong> te indica el entregable o tarea más urgente (incluidas posibles entregas atrasadas).</li>
                        <li><strong>Abre «${rKey === 'CEO' ? '📋 Supervisión Entregas' : '📤 Entregables'}»:</strong> haz una copia de la plantilla oficial, trabájala en Google Drive y envíala con permiso <strong>«Fomento centros de enseñanza (Lector)»</strong>.</li>
                        <li><strong>Usa «🤝 Contratos»</strong> para contratos y patrocinios, pulsa el <strong>chip de tu startup</strong> arriba para ver tu Carta/Medallas, y entra en <strong>«⋯ Más»</strong> para leer <em>Órbita.</em> o votar en Asamblea.</li>
                    </ol>
                </section>

                <footer class="cheat-ftr">
                    <span>MARS-KET OS · Guía rápida del alumnado</span>
                    <span>Solo ves en primer plano lo esencial de tu fase; el resto está en «⋯ Más».</span>
                </footer>
            </article>`;
        }).join('');

        const docTitle = rolesToPrint.length === 1
            ? `Chuleta ${rolesToPrint[0]} · MARS-KET OS`
            : `Chuletas Alumnos (${rolesToPrint.length} Roles) · MARS-KET OS`;

        const docHtml = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>${this.escapeHTML(docTitle)}</title>
<style>
  @page { size: A4 portrait; margin: 11mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  tr, .cheat-box { break-inside: avoid; page-break-inside: avoid; }
  body { margin: 0; padding: 14px; background: #f1f5f9; color: #0f172a; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  .no-print { max-width: 188mm; margin: 0 auto 12px auto; display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 12px; background: #0f172a; color: #fff; border-radius: 6px; font-size: 12px; }
  .no-print button { background: #10b981; color: #000; border: none; padding: 8px 14px; font-weight: 800; text-transform: uppercase; cursor: pointer; border-radius: 4px; font-size: 12px; }
  .cheat-page { width: 188mm; margin: 0 auto 14px auto; background: #fff; border: 1px solid #cbd5e1; padding: 14px 16px; page-break-after: always; }
  .cheat-page:last-child { page-break-after: auto; }
  .cheat-hdr { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2.5px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }
  .cheat-kicker { font-family: monospace; font-size: 10px; font-weight: 800; color: #0369a1; letter-spacing: 1px; text-transform: uppercase; }
  .cheat-hdr h1 { margin: 2px 0 0 0; font-size: 19px; color: #020617; }
  .cheat-meta { font-size: 11px; text-align: right; color: #334155; line-height: 1.45; }
  .cheat-box { margin-bottom: 8px; }
  .cheat-box h2 { margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase; letter-spacing: 0.4px; color: #0f172a; border-left: 3.5px solid #0284c7; padding-left: 7px; }
  .cheat-box p { margin: 0; font-size: 11.5px; line-height: 1.4; color: #1e293b; }
  table { width: 100%; border-collapse: collapse; font-size: 10.5px; margin-top: 4px; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-size: 9.5px; text-transform: uppercase; color: #334155; }
  .cheat-flows { margin: 4px 0 0 0; padding-left: 16px; font-size: 11px; line-height: 1.4; color: #1e293b; }
  .cheat-flows li { margin-bottom: 3px; }
  .cheat-steps ol { margin: 4px 0 0 0; padding-left: 18px; font-size: 11px; line-height: 1.45; color: #1e293b; }
  .cheat-steps li { margin-bottom: 3px; }
  .cheat-ftr { margin-top: 12px; padding-top: 6px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; font-size: 9.5px; color: #64748b; }
  @media print {
    body { background: #fff; padding: 0; }
    .no-print { display: none !important; }
    .cheat-page { border: none; width: 100%; margin: 0; padding: 0; }
  }
</style>
</head>
<body>
  <div class="no-print">
    <span>📄 ${this.escapeHTML(docTitle)} (A4 Vertical)</span>
    <button type="button" onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
  </div>
  ${pagesHtml}
</body>
</html>`;

        const win = window.open('', '_blank', 'width=920,height=1040');
        if (!win) {
            return this.notify('⚠️ Tu navegador bloqueó la ventana emergente. Permite popups para abrir la chuleta PDF.', 'warning');
        }
        win.document.open();
        win.document.write(docHtml);
        win.document.close();
        try { win.opener = null; } catch (_e) {}
    }
};

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function' && !window.__marsketDriveLiveBound) {
    window.__marsketDriveLiveBound = true;
    document.addEventListener('input', (ev) => {
        const target = ev && ev.target;
        if (target && target.tagName === 'INPUT' && target.type === 'url' && typeof ui !== 'undefined' && typeof ui.checkDriveInputLive === 'function') {
            ui.checkDriveInputLive(target);
        }
    });
}
