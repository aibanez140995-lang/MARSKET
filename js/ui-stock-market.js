// js/ui-stock-market.js
// --- MÓDULO DE BOLSA DE FASE III («MODO AVANZADO» OPCIONAL) — ZERO-TEXT RGPD ---

Object.assign(ui, {
    _stockOverviewCache: null,
    _stockOverviewLoading: false,
    _stockOverviewError: null,
    _stockOrderDraft: null,
    _stockAdminScope: null,
    _forceShowStockWelcome: false,
    stockSubTab: 'market',
    stockClassFilter: 'ALL',
    stockSortBy: 'change',
    stockRankTab: 'class',

    _isStockViewActive() {
        return this.current === 'stock' || (this.current === 'admin' && this.adminTab === 'stock_claustro');
    },

    isStudentStockModuleAvailable(co = null, coId = '') {
        if (!state.user || state.user.admin || state.user.isVip || state.user.isStockGuest) return false;
        const targetId = String(coId || state.user.coId || '');
        const targetCo = co || (targetId ? state.data?.companies?.[targetId] : null);
        if (!targetCo || typeof gamification === 'undefined' || typeof gamification.isFeatureEnabled !== 'function') {
            return false;
        }
        return Boolean(gamification.isFeatureEnabled('stockMarket', state.data?.config, targetCo, targetId));
    },

    isStudentStockShortcutActive(co = null, coId = '') {
        if (!this.isStudentStockModuleAvailable(co, coId)) return false;
        const targetId = String(coId || state.user?.coId || '');
        const targetCo = co || (targetId ? state.data?.companies?.[targetId] : null);
        if (this._stockOverviewCache && this._stockOverviewCache.me && typeof this._stockOverviewCache.me.uiEnabled === 'boolean') {
            return Boolean(this._stockOverviewCache.me.uiEnabled);
        }
        return Boolean(targetCo?.myStockMarketSummary?.uiEnabled);
    },

    _getStockFavStorageKey() {
        if (state.user?.isStockGuest) {
            const gid = String(state.user.guestId || state.user.guestCode || 'guest').replace(/[^A-Za-z0-9_-]/g, '');
            return `marsket_stock_favs_guest_${gid}`;
        }
        const coId = String(state.user?.coId || 'guest').replace(/[^A-Za-z0-9_-]/g, '');
        const role = String(state.user?.role || 'role').replace(/[^A-Za-z0-9_-]/g, '');
        return `marsket_stock_favs_${coId}_${role}`;
    },

    _getStockFavStorage() {
        if (state.user?.isStockGuest) {
            return (typeof sessionStorage !== 'undefined') ? sessionStorage : null;
        }
        return (typeof localStorage !== 'undefined') ? localStorage : null;
    },

    _getStockFavoritesSet() {
        try {
            const store = this._getStockFavStorage();
            if (!store) return new Set();
            const raw = store.getItem(this._getStockFavStorageKey());
            if (!raw) return new Set();
            const arr = JSON.parse(raw);
            return new Set(Array.isArray(arr) ? arr.map(String) : []);
        } catch (e) {
            return new Set();
        }
    },

    toggleStockFavorite(cid) {
        const cleanCid = String(cid || '').trim();
        if (!cleanCid) return;
        const favs = this._getStockFavoritesSet();
        if (favs.has(cleanCid)) favs.delete(cleanCid);
        else favs.add(cleanCid);
        try {
            const store = this._getStockFavStorage();
            if (store) {
                store.setItem(this._getStockFavStorageKey(), JSON.stringify(Array.from(favs)));
            }
        } catch (e) {}
        if (this._isStockViewActive()) this.render();
    },

    formatStockUsd(val) {
        const n = Number(val);
        const safe = Number.isFinite(n) ? n : 0;
        return safe.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $';
    },

    formatStockPct(val) {
        const n = Number(val);
        const safe = Number.isFinite(n) ? n : 0;
        const sign = safe > 0 ? '+' : '';
        return sign + safe.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' %';
    },

    getStockCompanyLabel(item, fallbackId = '') {
        const cid = String(item?.cid || fallbackId || '').trim();
        const liveCo = (cid && state.data?.companies && typeof state.data.companies === 'object')
            ? state.data.companies[cid]
            : null;
        let liveName = String(liveCo?.name || '').trim();
        if (liveCo?.nameChangeRequest?.status === 'APROBADO') {
            const prop = String(liveCo.nameChangeRequest.proposedName || '').trim();
            const ncrTs = Math.max(Number(liveCo.nameChangeRequest.resolvedAt || 0), Number(liveCo.nameChangeRequest.updatedAt || 0));
            const nameTs = Number(liveCo.nameUpdatedAt || 0);
            if (prop && prop !== 'Propuesta en Documento Drive' && (!liveName || liveName === cid || ncrTs >= nameTs)) {
                liveName = prop;
            }
        }
        const itemName = String(item?.name || '').trim();
        const itemTicker = String(item?.ticker || '').trim();
        if (liveName && liveName !== cid) return liveName;
        if (itemName && itemName !== cid) return itemName;
        if (liveName) return liveName;
        if (itemName) return itemName;
        if (itemTicker && !/^\d{5,}$/.test(itemTicker)) return itemTicker;
        return itemTicker || cid || 'Startup';
    },

    async loadStockMarketOverview(force = false, scopeOverride = null) {
        if (this._stockOverviewLoading) return;
        if (!force && this._stockOverviewCache) return;
        if (typeof state.fetchStockOverview !== 'function') return;
        const reqScope = scopeOverride || (state.user?.admin ? this._stockAdminScope : null);
        this._stockOverviewLoading = true;
        this._stockOverviewError = null;
        const res = await state.fetchStockOverview(reqScope);
        this._stockOverviewLoading = false;
        if (!res || !res.ok || !res.data) {
            this._stockOverviewError = res?.error || 'No se pudo conectar con la Bolsa.';
        } else {
            this._stockOverviewCache = res.data;
            this._stockOverviewError = null;
        }
        if (this._isStockViewActive()) {
            this.render();
        } else if (typeof this.updateHUD === 'function') {
            this.updateHUD();
        }
    },

    setStockAdminScope(scope) {
        const clean = scope === 'test' ? 'test' : 'promo';
        this._stockAdminScope = clean;
        this._stockOverviewCache = null;
        this._stockOverviewError = null;
        if (this._isStockViewActive()) this.render();
        this.loadStockMarketOverview(true, clean);
    },

    async handleToggleStudentStockAdvancedMode() {
        if (!state.user || state.user.admin || state.user.isVip) return;
        if (!this.isStudentStockModuleAvailable()) {
            return this.notify('La Bolsa no está activada para tu grupo.', 'info');
        }
        const currentlyOn = this.isStudentStockShortcutActive();
        const nextOn = !currentlyOn;
        if (this.acquireActionLock && !this.acquireActionLock('stock-toggle', 600)) return;
        const res = await state.toggleStockAdvancedMode({ uiEnabled: nextOn });
        if (!res || !res.ok) {
            return this.notify(res?.error || 'No se pudo cambiar el Modo Avanzado.', 'error');
        }
        if (this._stockOverviewCache && this._stockOverviewCache.me) {
            this._stockOverviewCache.me.uiEnabled = Boolean(res.data.uiEnabled);
            this._stockOverviewCache.me.welcomeSeen = Boolean(res.data.welcomeSeen);
        }
        if (typeof this.closeStudentGearMenu === 'function') this.closeStudentGearMenu();
        if (typeof this.updateHUD === 'function') this.updateHUD();
        if (nextOn) {
            this.notify('📈 Modo Avanzado: Bolsa activada. Tu capital personal es 1.000 $ (separado del taller).', 'success');
            this._stockOverviewCache = null;
            this.navigate('stock');
        } else {
            this.notify('Bolsa oculta en tu sesión. Tu cartera de $ sigue guardada intacta.', 'info');
            if (this.current === 'stock') {
                this.navigate('home');
            } else {
                this.render();
            }
        }
    },

    async dismissStockWelcome() {
        this._forceShowStockWelcome = false;
        if (this._stockOverviewCache && this._stockOverviewCache.me) {
            this._stockOverviewCache.me.welcomeSeen = true;
        }
        if (typeof state.toggleStockAdvancedMode === 'function') {
            const payload = { welcomeSeen: true };
            const activeScope = this._stockOverviewCache?.scope || (state.user?.admin ? this._stockAdminScope : null);
            if (activeScope === 'promo' || activeScope === 'test') {
                payload.scope = activeScope;
            }
            await state.toggleStockAdvancedMode(payload);
        }
        if (this._isStockViewActive()) this.render();
    },

    reopenStockWelcome() {
        this._forceShowStockWelcome = true;
        if (this._isStockViewActive()) this.render();
    },

    setStockSubTab(tab) {
        if (!['market', 'portfolio', 'ranking'].includes(tab)) return;
        this.stockSubTab = tab;
        if (this._isStockViewActive()) this.render();
    },

    setStockClassFilter(cls) {
        this.stockClassFilter = String(cls || 'ALL').toUpperCase();
        if (this._isStockViewActive()) this.render();
    },

    setStockSortBy(sort) {
        if (!['change', 'price', 'ige', 'fav'].includes(sort)) return;
        this.stockSortBy = sort;
        if (this._isStockViewActive()) this.render();
    },

    setStockRankTab(tab) {
        if (!['class', 'global', 'top10', 'faculty'].includes(tab)) return;
        this.stockRankTab = tab;
        if (this._isStockViewActive()) this.render();
    },

    renderStockHistorySvg(values, isPositive) {
        const arr = Array.isArray(values) && values.length > 0 ? values.map(v => Number(v) || 10) : [10];
        const series = arr.length === 1 ? [arr[0], arr[0]] : arr;
        const w = 320;
        const h = 92;
        const pad = 10;
        const minV = Math.min(...series);
        const maxV = Math.max(...series);
        const range = Math.max(0.05, maxV - minV);
        const pts = series.map((v, i) => {
            const x = pad + (i / (series.length - 1)) * (w - pad * 2);
            const y = h - pad - ((v - minV) / range) * (h - pad * 2);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
        const stroke = isPositive ? 'var(--mars-chart-up, #34d399)' : 'var(--mars-chart-down, #f87171)';
        return `
        <svg viewBox="0 0 ${w} ${h}" class="w-full h-24" role="img" aria-label="Evolución histórica de la acción">
            <line x1="${pad}" y1="${pad}" x2="${w - pad}" y2="${pad}" stroke="var(--mars-chart-grid, #334155)" stroke-dasharray="3,3" stroke-width="1"></line>
            <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="var(--mars-chart-grid, #334155)" stroke-dasharray="3,3" stroke-width="1"></line>
            <polyline fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${pts}"></polyline>
            <text x="${pad}" y="14" font-size="12" fill="var(--mars-chart-muted, #94a3b8)">${this.escapeHTML(this.formatStockUsd(maxV))}</text>
            <text x="${pad}" y="${h - 2}" font-size="12" fill="var(--mars-chart-muted, #94a3b8)">${this.escapeHTML(this.formatStockUsd(minV))}</text>
        </svg>`;
    },

    viewStockMarket(el) {
        if (!el || !state.user) return;
        const isStockGuest = Boolean(state.user.isStockGuest);
        if (!state.user.admin && !isStockGuest && !this.isStudentStockModuleAvailable()) {
            this.notify('La Bolsa no está activada para tu grupo.', 'info');
            this.navigate('home');
            return;
        }
        if (!this._stockOverviewCache && !this._stockOverviewLoading && !this._stockOverviewError) {
            this.loadStockMarketOverview(true);
        }

        const wrap = document.createElement('div');
        wrap.id = 'stock-market-view';
        wrap.className = 'space-y-3.5 animate-in';

        if (this._stockOverviewLoading && !this._stockOverviewCache) {
            wrap.innerHTML = `
            <div class="terminal-border bg-mars-card rounded-xl p-6 text-center space-y-2">
                <p class="font-orbitron text-mars-cyan text-sm font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('trending-up', 'w-5 h-5 shrink-0') : ''}<span>Cargando Bolsa Escolar...</span></p>
                <p class="text-xs text-slate-300 font-sans">Sincronizando precios del último corte L/X/V 08:00 y tu cartera personal ($).</p>
            </div>`;
            el.appendChild(wrap);
            return;
        }

        if (this._stockOverviewError && !this._stockOverviewCache) {
            wrap.innerHTML = `
            <div class="terminal-border bg-red-950/40 border border-red-500/60 rounded-xl p-5 text-center space-y-3">
                <p class="text-sm font-bold text-red-200 font-sans flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>${this.escapeHTML(this._stockOverviewError)}</span></p>
                <button type="button" onclick="ui.loadStockMarketOverview(true)" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-mars-cyan text-black font-black text-xs uppercase">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} Reintentar</button>
            </div>`;
            el.appendChild(wrap);
            return;
        }

        const ov = this._stockOverviewCache || {};
        const me = ov.me || {};
        const cfg = ov.config || (typeof gamification !== 'undefined' && gamification.normalizeStockMarketConfig ? gamification.normalizeStockMarketConfig(state.data?.config?.stockMarket) : {});
        const stocks = Array.isArray(ov.stocks) ? ov.stocks : [];
        const positions = Array.isArray(me.positions) ? me.positions : [];
        const orders = Array.isArray(me.orders) ? me.orders : [];
        const pendingOrders = orders.filter(o => o && o.status === 'PENDING');
        const historyOrders = orders.filter(o => o && o.status !== 'PENDING');
        const rankings = ov.rankings || { students: [], faculty: [] };
        const nextCutLabel = String(ov.session?.nextCutoff?.labelEs || 'Próximo L/X/V 08:00');
        const scopeLabel = ov.scope === 'test' ? 'TEST' : 'A–F';
        const scopeIcon = (ov.scope === 'test' && typeof marsIcon === 'function') ? marsIcon('flask', 'w-3.5 h-3.5 shrink-0') : '';
        const showWelcome = (!me.welcomeSeen || this._forceShowStockWelcome);
        const favs = this._getStockFavoritesSet();
        const isStudent = !state.user.admin && !state.user.isVip && !state.user.isStockGuest;
        const isCoord = Boolean(this.isCoordinatorSession && this.isCoordinatorSession());
        const facultyBannerHtml = state.user.admin ? `
        <div id="stock-faculty-banner" class="bg-slate-900/90 border border-mars-pink/60 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
            <div class="text-xs text-slate-200 font-sans min-w-0">
                <strong class="text-mars-pink-soft inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('graduation-cap', 'w-4 h-4 shrink-0') : ''}<span>Modo Claustro:</span></strong> tu cartera docente (1.000 $) compite en el <strong>Ranking Claustro</strong> separado y <strong>no</strong> afecta al precio ni al stock limitado del alumnado.
            </div>
            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                ${isCoord && ov.featureMode === 'all' ? `
                <button type="button" onclick="ui.setStockAdminScope('promo')" class="min-h-[44px] px-3 rounded-lg text-xs font-bold border transition-colors ${ov.scope !== 'test' ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-mars-cyan'}">Promoción A–F</button>
                <button type="button" onclick="ui.setStockAdminScope('test')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 rounded-lg text-xs font-bold border transition-colors ${ov.scope === 'test' ? 'bg-amber-400 border-amber-300 text-black' : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-amber-400'}">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-4 h-4 shrink-0') : ''} TEST</button>` : ''}
                ${isCoord && ov.featureMode === 'off' ? `<span class="px-2.5 py-1.5 rounded-lg bg-amber-950/60 border border-amber-400/60 text-amber-200 text-[11px] font-sans font-semibold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-4 h-4 shrink-0') : ''}<span>Laboratorio TEST — Bolsa A–F en OFF, la IPO real permanece intacta</span></span>` : ''}
                ${isCoord ? `<button type="button" onclick="ui.navigateAdmin('gamif_stock')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 rounded-lg bg-slate-950 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase transition-colors">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4 shrink-0') : ''} Parámetros</button>` : ''}
            </div>
        </div>` : (state.user.isStockGuest ? `
        <div id="stock-guest-banner" class="bg-slate-900/90 border border-mars-pink/60 rounded-xl px-4 py-3 text-xs text-slate-200 font-sans">
            <strong class="text-mars-pink-soft inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('briefcase', 'w-4 h-4 shrink-0') : ''}<span>Invitado Claustro · ${this.escapeHTML(state.user.guestAlias || state.user.guestCode || 'Invitado')}</span></strong>${state.user.guestCode ? ` <span class="font-mono text-slate-400">(${this.escapeHTML(state.user.guestCode)})</span>` : ''}: tu cartera (1.000 $) compite en la <strong>Liga Claustro</strong> separada y <strong>no</strong> afecta al precio ni al stock limitado del alumnado.
        </div>` : '');

        const retVal = Number(me.returnPct || 0);
        const retCls = retVal > 0 ? 'text-emerald-300' : (retVal < 0 ? 'text-red-300' : 'text-slate-300');
        const minBuys = Number(cfg.minBuysForRanking ?? 2);
        const minInv = Number(cfg.minInvestedUsdForRanking ?? 500);
        const buysLeft = Math.max(0, minBuys - Number(me.executedBuys || 0));
        const invMetric = Math.max(Number(me.holdingsValueUsd || 0), Number(me.costBasisUsd || 0));
        const invLeft = Math.max(0, minInv - invMetric);

        const welcomeHtml = showWelcome ? `
        <section id="stock-welcome-card" class="terminal-border bg-cyan-950/35 border border-mars-cyan/60 rounded-xl p-4 space-y-2.5">
            <div class="flex items-start justify-between gap-2">
                <h3 class="text-sm font-orbitron font-bold text-mars-cyan uppercase flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>3 reglas en 20 segundos</span></h3>
            </div>
            <ul class="text-xs text-slate-200 font-sans space-y-1.5 list-disc pl-4 leading-relaxed">
                <li><strong>1.000 $ personales:</strong> es otra moneda distinta al <strong class="font-mono">€v</strong> de tu empresa. Nunca toca el cohete ni tu nota LOMLOE (<strong>0 %</strong>).</li>
                <li><strong>Cierre L/X/V a las 08:00:</strong> las órdenes se ejecutan al precio nuevo de apertura (no al que ves ahora).</li>
                <li><strong>Máx. ${Number(cfg.diversificationCapPct || 40)} % por startup:</strong> reparte tu inversión y haz al menos <strong>${minBuys} compras + ${this.escapeHTML(this.formatStockUsd(minInv))}</strong> invertidos para entrar en el ranking.</li>
            </ul>
            <div class="flex justify-end">
                <button type="button" onclick="ui.dismissStockWelcome()" class="min-h-[44px] px-4 py-2 rounded-lg bg-mars-cyan text-black hover:bg-white font-black text-xs uppercase transition-colors">Entendido ✓</button>
            </div>
        </section>` : '';

        const eligBannerHtml = (isStudent && !me.eligibleForRanking) ? `
        <div class="bg-slate-900/90 border border-amber-500/50 rounded-xl px-4 py-2.5 text-xs text-amber-200 font-sans">
            ℹ️ Para entrar en el <strong>ranking oficial y en el Top 10</strong> necesitas al menos <strong>${minBuys} compras ejecutadas</strong> y <strong>${this.escapeHTML(this.formatStockUsd(minInv))}</strong> invertidos (${buysLeft > 0 ? `te falta(n) ${buysLeft} compra(s)` : `te faltan ${this.escapeHTML(this.formatStockUsd(invLeft))} invertidos`}).
        </div>` : '';

        const subTab = ['market', 'portfolio', 'ranking'].includes(this.stockSubTab) ? this.stockSubTab : 'market';
        let bodyHtml = '';

        if (subTab === 'market') {
            const availClasses = Array.from(new Set(stocks.map(s => String(s.classGroup || '').toUpperCase()).filter(Boolean))).sort();
            const curCls = availClasses.includes(this.stockClassFilter) || this.stockClassFilter === 'ALL' ? this.stockClassFilter : 'ALL';
            const sortBy = ['change', 'price', 'ige', 'fav'].includes(this.stockSortBy) ? this.stockSortBy : 'change';
            let filtered = stocks.filter(s => curCls === 'ALL' || String(s.classGroup || '').toUpperCase() === curCls);
            if (sortBy === 'fav') filtered = filtered.filter(s => favs.has(String(s.cid)));
            filtered.sort((a, b) => {
                if (sortBy === 'price') return Number(b.price || 0) - Number(a.price || 0);
                if (sortBy === 'ige') return Number(b.igePublic || 0) - Number(a.igePublic || 0);
                return Number(b.changePct || 0) - Number(a.changePct || 0);
            });

            const supplyCaption = cfg.supplyMode === 'limited'
                ? `Modo <strong>escasez real</strong> (${Number(cfg.supplyTotalShares || 1000).toLocaleString('es-ES')} acciones por startup).`
                : 'En el parqué escolar <strong>siempre hay acciones disponibles</strong> para comprar y vender.';

            bodyHtml = `
            <div class="space-y-2.5">
                <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap gap-1.5 pb-0.5" aria-label="Filtrar por clase">
                    <button type="button" onclick="ui.setStockClassFilter('ALL')" class="shrink-0 min-h-[44px] px-3 rounded-lg text-xs font-bold border transition-colors ${curCls === 'ALL' ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-mars-cyan'}">Todas (${stocks.length})</button>
                    ${availClasses.map(c => `<button type="button" onclick="ui.setStockClassFilter('${this.escapeJsArg(c)}')" class="shrink-0 min-h-[44px] px-3 rounded-lg text-xs font-bold border transition-colors ${curCls === c ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-mars-cyan'}">${c === 'TEST' ? 'TEST' : `4º ${this.escapeHTML(c)}`}</button>`).join('')}
                </div>
                <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap gap-1.5 pb-0.5" aria-label="Ordenar startups">
                    <button type="button" onclick="ui.setStockSortBy('change')" class="shrink-0 min-h-[44px] px-3 rounded-lg text-xs font-bold border transition-colors ${sortBy === 'change' ? 'bg-amber-400 border-amber-300 text-black' : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400'}">▲ Mayor subida</button>
                    <button type="button" onclick="ui.setStockSortBy('price')" class="shrink-0 min-h-[44px] px-3 rounded-lg text-xs font-bold border transition-colors ${sortBy === 'price' ? 'bg-amber-400 border-amber-300 text-black' : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400'}">$ Precio</button>
                    <button type="button" onclick="ui.setStockSortBy('ige')" class="shrink-0 min-h-[44px] inline-flex items-center justify-center gap-1 px-3 rounded-lg text-xs font-bold border transition-colors ${sortBy === 'ige' ? 'bg-amber-400 border-amber-300 text-black' : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400'}">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''} IGE</button>
                    <button type="button" onclick="ui.setStockSortBy('fav')" class="shrink-0 min-h-[44px] px-3 rounded-lg text-xs font-bold border transition-colors ${sortBy === 'fav' ? 'bg-amber-400 border-amber-300 text-black' : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-amber-400'}">⭐ Favoritas (${favs.size})</button>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 font-sans">
                    <span>${supplyCaption}</span>
                    <span class="font-mono text-amber-300">Máx. ${Number(cfg.diversificationCapPct || 40)} %/emp. · Comisión ${Number(cfg.feePct ?? 1).toLocaleString('es-ES')} %</span>
                </div>
                ${filtered.length === 0 ? `
                <div class="bg-slate-950 border border-slate-800 rounded-xl p-5 text-center text-xs text-slate-300 font-sans">
                    No hay startups en este filtro. Marca alguna con ⭐ para seguirla aquí.
                </div>` : `
                <div class="space-y-2">
                    ${filtered.map(s => {
                        const pct = Number(s.changePct || 0);
                        const pos = pct >= 0;
                        const isFav = favs.has(String(s.cid));
                        const isOwn = isStudent && String(me.companyId || '') === String(s.cid);
                        const divBadge = Number(s.division || 0) > 0 ? ` · Div. ${Number(s.division)}` : '';
                        const availBadge = (cfg.supplyMode === 'limited' && s.availableShares !== null && s.availableShares !== undefined)
                            ? ` · Libres: ${Number(s.availableShares)}`
                            : '';
                        const coLabel = this.getStockCompanyLabel(s);
                        return `
                        <div class="bg-slate-950/90 border border-slate-800 hover:border-mars-cyan/60 rounded-xl p-2.5 sm:p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 transition-colors">
                            <button type="button" onclick="ui.toggleStockFavorite('${this.escapeJsArg(s.cid)}')" aria-label="${isFav ? 'Quitar de favoritas' : 'Marcar como favorita'}" class="min-h-[44px] min-w-[44px] rounded-lg border border-slate-700 bg-slate-900 hover:border-amber-400 text-base flex items-center justify-center shrink-0">
                                ${isFav ? '⭐' : '☆'}
                            </button>
                            <button type="button" onclick="ui.openStockDetailModal('${this.escapeJsArg(s.cid)}')" class="flex-1 min-w-0 min-h-[44px] flex flex-col items-start justify-center text-left py-1">
                                <div class="w-full min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                    <span class="font-orbitron font-bold text-xs sm:text-sm text-white uppercase break-words min-w-0 leading-snug" style="overflow-wrap: break-word;">${this.escapeHTML(coLabel)}</span>
                                    <span class="text-xs text-slate-400 font-mono">${s.classGroup === 'TEST' ? 'TEST' : `4º ${this.escapeHTML(s.classGroup || '')}`} · IGE ${Number(s.igePublic || 0).toFixed(0)}${divBadge}${availBadge}</span>
                                    ${isOwn ? '<span class="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-[10px] font-mono text-amber-200">Tu empresa</span>' : ''}
                                </div>
                                <p class="w-full max-w-full text-xs text-slate-300 font-sans truncate mt-0.5">${this.escapeHTML(s.reason || coLabel)}</p>
                            </button>
                            <div class="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0">
                                <div class="text-right font-mono shrink-0">
                                    <p class="text-xs sm:text-sm font-bold text-white tabular-nums">${this.escapeHTML(this.formatStockUsd(s.price))}</p>
                                    <p class="text-xs font-bold tabular-nums ${pos ? 'text-emerald-300' : 'text-red-300'}">${pos ? '▲' : '▼'} ${this.escapeHTML(this.formatStockPct(pct))}</p>
                                </div>
                                <button type="button" onclick="ui.openStockOrderModal('buy', '${this.escapeJsArg(s.cid)}')" class="min-h-[44px] px-3 rounded-lg bg-mars-cyan text-black hover:bg-white font-black text-xs uppercase shrink-0 transition-colors">
                                    Comprar
                                </button>
                            </div>
                        </div>`;
                    }).join('')}
                </div>`}
            </div>`;
        } else if (subTab === 'portfolio') {
            bodyHtml = `
            <div class="space-y-3.5">
                <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2.5">
                    <h4 class="text-xs font-orbitron font-bold text-white uppercase tracking-wider flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('briefcase', 'w-4 h-4 shrink-0') : ''}<span>Acciones en tu cartera</span></h4>
                    ${positions.length === 0 ? `
                    <p class="text-xs text-slate-300 font-sans">Aún no tienes acciones ejecutadas. Envía una orden desde <strong>Parqué</strong> y se ejecutará al abrir el próximo corte (<strong>${this.escapeHTML(nextCutLabel)}</strong>).</p>` : `
                    <div class="space-y-2">
                        ${positions.map(p => {
                            const pnl = Number(p.pnlUsd || 0);
                            const pnlCls = pnl >= 0 ? 'text-emerald-300' : 'text-red-300';
                            const posMatch = stocks.find(s => String(s.cid) === String(p.cid));
                            const posLabel = this.getStockCompanyLabel(posMatch || p, p.cid);
                            return `
                            <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-900 border border-slate-800">
                                <div class="min-w-0 flex-1">
                                    <p class="text-sm font-bold text-white break-words">${this.escapeHTML(posLabel)} · ${Number(p.qty || 0)} acc. <span class="text-xs font-mono text-slate-400">(${Number(p.weightPct || 0).toFixed(1)} % cartera)</span></p>
                                    <p class="text-xs text-slate-300 font-mono">Media ${this.escapeHTML(this.formatStockUsd(p.avgPrice))} · Actual ${this.escapeHTML(this.formatStockUsd(p.currentPrice))}</p>
                                </div>
                                <div class="flex items-center gap-2 shrink-0">
                                    <div class="text-right font-mono">
                                        <p class="text-sm font-bold text-white tabular-nums">${this.escapeHTML(this.formatStockUsd(p.valueUsd))}</p>
                                        <p class="text-xs font-bold tabular-nums ${pnlCls}">${pnl >= 0 ? '+' : ''}${this.escapeHTML(this.formatStockUsd(pnl))} (${this.escapeHTML(this.formatStockPct(p.pnlPct))})</p>
                                    </div>
                                    <button type="button" onclick="ui.openStockOrderModal('sell', '${this.escapeJsArg(p.cid)}')" class="min-h-[44px] px-3 rounded-lg bg-slate-950 border border-slate-600 hover:border-mars-cyan text-xs font-bold text-white uppercase">Vender</button>
                                </div>
                            </div>`;
                        }).join('')}
                    </div>`}
                </div>

                <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h4 class="text-xs font-orbitron font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Órdenes pendientes (${this.escapeHTML(nextCutLabel)})</span></h4>
                        <span class="text-xs text-slate-400 font-sans">No puedes comprar y vender la misma startup en el mismo cierre.</span>
                    </div>
                    ${pendingOrders.length === 0 ? `
                    <p class="text-xs text-slate-300 font-sans">No tienes órdenes en cola para el próximo corte.</p>` : `
                    <div class="space-y-2">
                        ${pendingOrders.map(o => {
                            const stMatch = stocks.find(s => String(s.cid) === String(o.company_id));
                            const label = this.getStockCompanyLabel(stMatch, o.company_id);
                            const isBuy = String(o.side) === 'buy';
                            return `
                            <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-900 border border-amber-500/40">
                                <p class="text-xs sm:text-sm text-slate-100 font-sans">
                                    <strong class="${isBuy ? 'text-emerald-300' : 'text-red-300'} inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot(isBuy ? 'green' : 'red') : ''}<span>${isBuy ? 'COMPRA' : 'VENTA'} ${this.escapeHTML(label)}</span></strong> ·
                                    ${isBuy ? `hasta <strong class="font-mono">${this.escapeHTML(this.formatStockUsd(o.amount_usd))}</strong>` : `<strong class="font-mono">${Number(o.qty_req || 0)} acc.</strong>`}
                                    <span class="text-xs text-slate-400">(precio apertura 08:00)</span>
                                </p>
                                <button type="button" onclick="ui.handleCancelStockOrder('${this.escapeJsArg(o.id)}')" class="min-h-[44px] px-3 rounded-lg bg-slate-950 border border-mars-magenta/60 text-mars-magenta hover:bg-mars-magenta hover:text-white text-xs font-bold uppercase transition-colors">Cancelar</button>
                            </div>`;
                        }).join('')}
                    </div>`}
                </div>

                ${historyOrders.length > 0 ? `
                <details class="bg-slate-950/90 border border-slate-800 rounded-xl p-4">
                    <summary class="cursor-pointer min-h-[44px] flex items-center gap-2 text-xs font-orbitron font-bold text-slate-300 uppercase tracking-wider">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Historial reciente (${historyOrders.length})</summary>
                    <div class="space-y-2 pt-2">
                        ${historyOrders.slice(0, 20).map(o => {
                            const stMatch = stocks.find(s => String(s.cid) === String(o.company_id));
                            const label = this.getStockCompanyLabel(stMatch, o.company_id);
                            const isExec = o.status === 'EXECUTED';
                            return `
                            <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-xs">
                                <div>
                                    <span class="font-bold ${isExec ? 'text-emerald-300' : 'text-slate-400'}">${isExec ? '✓' : '✕'} ${String(o.side) === 'buy' ? 'COMPRA' : 'VENTA'} ${this.escapeHTML(label)}</span>
                                    <span class="text-slate-400 font-sans ml-1">· ${this.escapeHTML(o.note || o.status)}</span>
                                </div>
                                <div class="font-mono text-slate-200">
                                    ${isExec ? `${Number(o.exec_qty || 0)} acc. × ${this.escapeHTML(this.formatStockUsd(o.exec_price))}${Number(o.refund_usd || 0) > 0.01 ? ` · dev. ${this.escapeHTML(this.formatStockUsd(o.refund_usd))}` : ''}` : this.escapeHTML(o.status)}
                                </div>
                            </div>`;
                        }).join('')}
                    </div>
                </details>` : ''}
            </div>`;
        } else {
            const validRankTabs = isStudent ? ['class', 'global', 'top10', 'faculty'] : ['faculty', 'global', 'top10'];
            const defaultRankTab = isStudent ? 'class' : 'faculty';
            const rankTab = validRankTabs.includes(this.stockRankTab) ? this.stockRankTab : defaultRankTab;
            const myClass = String(me.classGroup || 'A').toUpperCase();
            let rows = Array.isArray(rankings.students) ? rankings.students : [];
            if (rankTab === 'class') rows = rows.filter(r => String(r.classGroup || '').toUpperCase() === myClass);
            else if (rankTab === 'top10') rows = rows.slice(0, 10);
            else if (rankTab === 'faculty') rows = Array.isArray(rankings.faculty) ? rankings.faculty : [];

            bodyHtml = `
            <div class="space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap gap-1.5" role="tablist" aria-label="Clasificaciones de la Bolsa">
                        ${isStudent ? `<button type="button" role="tab" aria-selected="${rankTab === 'class'}" onclick="ui.setStockRankTab('class')" class="shrink-0 min-h-[44px] px-3 rounded-lg text-xs font-bold border transition-colors ${rankTab === 'class' ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-900 border-slate-700 text-slate-200'}">Mi Clase (${myClass === 'TEST' ? 'TEST' : `4º ${this.escapeHTML(myClass)}`})</button>` : ''}
                        <button type="button" role="tab" aria-selected="${rankTab === 'faculty'}" onclick="ui.setStockRankTab('faculty')" class="shrink-0 min-h-[44px] inline-flex items-center justify-center gap-1 px-3 rounded-lg text-xs font-bold border transition-colors ${rankTab === 'faculty' ? 'bg-mars-pink border-mars-pink text-white' : 'bg-slate-900 border-slate-700 text-slate-200'}">${typeof marsIcon === 'function' ? marsIcon('graduation-cap', 'w-4 h-4 shrink-0') : ''} Claustro</button>
                        <button type="button" role="tab" aria-selected="${rankTab === 'global'}" onclick="ui.setStockRankTab('global')" class="shrink-0 min-h-[44px] px-3 rounded-lg text-xs font-bold border transition-colors ${rankTab === 'global' ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-900 border-slate-700 text-slate-200'}">${isStudent ? 'Global (A–F)' : 'Global Alumnos'}</button>
                        <button type="button" role="tab" aria-selected="${rankTab === 'top10'}" onclick="ui.setStockRankTab('top10')" class="shrink-0 min-h-[44px] inline-flex items-center justify-center gap-1 px-3 rounded-lg text-xs font-bold border transition-colors ${rankTab === 'top10' ? 'bg-amber-400 border-amber-300 text-black' : 'bg-slate-900 border-slate-700 text-slate-200'}">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''} Top 10</button>
                    </div>
                    <span class="text-xs text-slate-400 font-sans">Sin nombres reales (solo empresa y rol)</span>
                </div>
                <div class="bg-slate-950 border border-slate-800 rounded-xl overflow-x-auto max-h-[65dvh] overflow-y-auto">
                    <table class="w-full text-left border-separate border-spacing-0 text-xs sm:text-sm min-w-[420px]">
                        <thead class="sticky top-0 z-10 bg-slate-900 text-xs text-slate-300 font-mono uppercase">
                            <tr>
                                <th class="py-2.5 px-3 border-b border-slate-700">#</th>
                                <th class="py-2.5 px-3 border-b border-slate-700">Inversor</th>
                                <th class="py-2.5 px-3 border-b border-slate-700">Grupo</th>
                                <th class="py-2.5 px-3 text-right border-b border-slate-700">Patrimonio</th>
                                <th class="py-2.5 px-3 text-right border-b border-slate-700">Rent.</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-800">
                            ${rows.length === 0 ? `
                            <tr><td colspan="5" class="py-5 px-3 text-center text-xs text-slate-400 font-sans">${rankTab === 'faculty' ? 'Todavía no hay docentes ni invitados activos en el ranking de Claustro.' : 'Todavía no hay inversores que cumplan el mínimo de actividad en esta vista.'}</td></tr>` : rows.map((r, i) => {
                                const rPct = Number(r.returnPct || 0);
                                return `
                                <tr class="${r.isMe ? 'bg-cyan-950/40 font-bold' : ''}">
                                    <td class="py-2.5 px-3 font-mono text-slate-300 border-b border-slate-800">#${rankTab === 'class' ? (i + 1) : Number(r.rank || (i + 1))}</td>
                                    <td class="py-2.5 px-3 text-white border-b border-slate-800">${this.escapeHTML(r.label || 'Inversor')}${r.isMe ? ' <span class="text-mars-cyan text-xs">(Tú)</span>' : ''}</td>
                                    <td class="py-2.5 px-3 text-slate-400 font-mono border-b border-slate-800">${this.escapeHTML(r.classGroup === 'CLAUSTRO' ? 'Claustro' : (r.classGroup === 'TEST' ? 'TEST' : `4º ${r.classGroup || ''}`))}</td>
                                    <td class="py-2.5 px-3 text-right font-mono text-white tabular-nums border-b border-slate-800">${this.escapeHTML(this.formatStockUsd(r.netWorthUsd))}</td>
                                    <td class="py-2.5 px-3 text-right font-mono font-bold tabular-nums border-b border-slate-800 ${rPct >= 0 ? 'text-emerald-300' : 'text-red-300'}">${this.escapeHTML(this.formatStockPct(rPct))}</td>
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
                <p class="text-xs text-slate-400 font-sans">
                    Desempate oficial: (1) mayor rentabilidad %, (2) mejor diversificación (menor peso en una sola startup), (3) más sesiones activo. La Liga de Claustro está separada y no quita premios al alumnado.
                </p>
            </div>`;
        }

        wrap.innerHTML = `
            <header class="terminal-border bg-mars-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-2.5">
                <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                        <h2 class="font-orbitron text-base sm:text-lg font-black text-amber-300 uppercase flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('trending-up', 'w-5 h-5 shrink-0') : ''}<span>Bolsa Escolar</span></h2>
                        <span class="px-2 py-0.5 rounded bg-slate-900 border border-amber-500/40 text-[11px] font-mono text-amber-200 inline-flex items-center gap-1">${scopeIcon}<span>Moneda personal ($) · ${this.escapeHTML(scopeLabel)}</span></span>
                    </div>
                    <p class="text-xs text-slate-300 font-sans mt-0.5 inline-flex items-start gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0 mt-0.5') : ''}<span><strong>Mercado cerrado hasta ${this.escapeHTML(nextCutLabel)}</strong> · Las órdenes se ejecutan al precio nuevo de apertura (0 % nota LOMLOE).</span></p>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="ui.reopenStockWelcome()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 rounded-lg bg-slate-900 border border-slate-700 hover:border-mars-cyan text-xs font-bold text-slate-200">${typeof marsIcon === 'function' ? marsIcon('help-circle', 'w-4 h-4 shrink-0') : ''} 3 reglas</button>
                    <button type="button" onclick="ui.loadStockMarketOverview(true)" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 rounded-lg bg-slate-900 border border-slate-700 hover:border-mars-cyan text-xs font-bold text-mars-cyan">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} Actualizar</button>
                </div>
            </header>

            ${facultyBannerHtml}

            ${welcomeHtml}

            <section class="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div class="bg-mars-card border border-slate-800 rounded-xl p-3">
                    <div class="text-xs text-slate-400 font-sans">Liquidez libre</div>
                    <div class="text-base sm:text-lg font-mono font-bold text-mars-green tabular-nums mt-0.5">${this.escapeHTML(this.formatStockUsd(me.freeCashUsd))}</div>
                    <div class="text-xs text-slate-400 font-mono tabular-nums">Reservado: ${this.escapeHTML(this.formatStockUsd(me.reservedUsd))}</div>
                </div>
                <div class="bg-mars-card border border-slate-800 rounded-xl p-3">
                    <div class="text-xs text-slate-400 font-sans">En acciones</div>
                    <div class="text-base sm:text-lg font-mono font-bold text-white tabular-nums mt-0.5">${this.escapeHTML(this.formatStockUsd(me.holdingsValueUsd))}</div>
                    <div class="text-xs text-slate-400 font-sans">${positions.length} empresa(s)</div>
                </div>
                <div class="bg-mars-card border border-slate-800 rounded-xl p-3">
                    <div class="text-xs text-slate-400 font-sans">Patrimonio total</div>
                    <div class="text-base sm:text-lg font-mono font-bold text-white tabular-nums mt-0.5">${this.escapeHTML(this.formatStockUsd(me.netWorthUsd))}</div>
                    <div class="text-xs font-mono font-bold tabular-nums ${retCls}">${this.escapeHTML(this.formatStockPct(retVal))}</div>
                </div>
                <div class="bg-mars-card border border-slate-800 rounded-xl p-3">
                    <div class="text-xs text-slate-400 font-sans">${isStudent ? 'Puesto global' : 'Liga Claustro'}</div>
                    <div class="text-base sm:text-lg font-mono font-bold text-mars-cyan tabular-nums mt-0.5">${me.eligibleForRanking && me.rank ? `#${Number(me.rank)}` : 'Pendiente'}</div>
                    <div class="text-xs text-slate-400 font-sans">${me.eligibleForRanking ? `<span class="inline-flex items-center gap-1"><span>En ranking</span>${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0 text-mars-green') : ''}</span>` : `${Number(me.executedBuys || 0)}/${minBuys} compras`}</div>
                </div>
            </section>

            ${eligBannerHtml}

            <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap gap-2" role="tablist" aria-label="Secciones de la Bolsa">
                <button type="button" role="tab" aria-selected="${subTab === 'market'}" onclick="ui.setStockSubTab('market')" class="shrink-0 min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold border transition-colors inline-flex items-center justify-center gap-1.5 ${subTab === 'market' ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-mars-cyan'}">${typeof marsIcon === 'function' ? marsIcon('trending-up', 'w-4 h-4') : ''}<span>Parqué (${stocks.length})</span></button>
                <button type="button" role="tab" aria-selected="${subTab === 'portfolio'}" onclick="ui.setStockSubTab('portfolio')" class="shrink-0 min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold border transition-colors inline-flex items-center justify-center gap-1.5 ${subTab === 'portfolio' ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-mars-cyan'}">${typeof marsIcon === 'function' ? marsIcon('briefcase', 'w-4 h-4') : ''}<span>Mi Cartera (${pendingOrders.length} pend.)</span></button>
                <button type="button" role="tab" aria-selected="${subTab === 'ranking'}" onclick="ui.setStockSubTab('ranking')" class="shrink-0 min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold border transition-colors inline-flex items-center justify-center gap-1.5 ${subTab === 'ranking' ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-mars-cyan'}">${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4') : ''}<span>Ranking</span></button>
            </div>

            <section class="terminal-border bg-mars-card rounded-xl p-3.5 sm:p-4">
                ${bodyHtml}
            </section>
        `;
        el.appendChild(wrap);
    },

    openStockDetailModal(cid) {
        const ov = this._stockOverviewCache;
        const s = (ov && Array.isArray(ov.stocks)) ? ov.stocks.find(x => String(x.cid) === String(cid)) : null;
        if (!s) return;
        const pos = Number(s.changePct || 0) >= 0;
        const ownedPos = (ov.me?.positions || []).find(p => String(p.cid) === String(cid));
        const ownedQty = ownedPos ? Number(ownedPos.qty || 0) : 0;
        const html = `
        <div class="space-y-3.5 text-xs font-sans">
            <div class="flex items-baseline justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl p-3">
                <div>
                    <p class="text-slate-400">Precio actual (último cierre)</p>
                    <p class="text-2xl font-mono font-bold text-white tabular-nums">${this.escapeHTML(this.formatStockUsd(s.price))}</p>
                </div>
                <p class="text-base font-mono font-bold ${pos ? 'text-emerald-300' : 'text-red-300'}">${pos ? '▲' : '▼'} ${this.escapeHTML(this.formatStockPct(s.changePct))}</p>
            </div>
            <div class="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
                <p class="font-bold text-slate-300">Evolución histórica (últimas sesiones)</p>
                ${this.renderStockHistorySvg(s.history, pos)}
            </div>
            <div class="grid grid-cols-3 gap-2 text-center font-mono">
                <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                    <div class="text-slate-400">IGE</div>
                    <div class="text-sm font-bold text-mars-cyan mt-0.5">${Number(s.igePublic || 0).toFixed(1)}</div>
                </div>
                <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                    <div class="text-slate-400">Vuelos verif.</div>
                    <div class="text-sm font-bold text-white mt-0.5">${Number(s.verifiedFlights || 0)}</div>
                </div>
                <div class="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                    <div class="text-slate-400">Tus acc.</div>
                    <div class="text-sm font-bold text-mars-green mt-0.5">${ownedQty}</div>
                </div>
            </div>
            <div class="bg-slate-950 border border-slate-800 rounded-lg p-3 text-slate-200">
                <strong>Último movimiento:</strong> ${this.escapeHTML(s.reason || 'Sesión estable sin hitos nuevos')}
            </div>
        </div>`;
        const coLabel = this.getStockCompanyLabel(s);
        const clsTag = s.classGroup ? (s.classGroup === 'TEST' ? ' · TEST' : ` · 4º ${s.classGroup}`) : '';
        const actions = `
            <button type="button" onclick="ui.closeModal(); ui.openStockOrderModal('buy', '${this.escapeJsArg(s.cid)}')" class="min-h-[44px] px-4 py-2 rounded-lg bg-mars-cyan text-black hover:bg-white font-black text-xs uppercase">Comprar</button>
            ${ownedQty > 0 ? `<button type="button" onclick="ui.closeModal(); ui.openStockOrderModal('sell', '${this.escapeJsArg(s.cid)}')" class="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 border border-slate-600 text-white hover:border-mars-cyan font-bold text-xs uppercase">Vender (${ownedQty})</button>` : ''}`;
        this.showModal(`${coLabel}${clsTag}`, html, actions, 'max-w-lg');
    },

    openStockOrderModal(side, cid) {
        const ov = this._stockOverviewCache;
        const s = (ov && Array.isArray(ov.stocks)) ? ov.stocks.find(x => String(x.cid) === String(cid)) : null;
        if (!s) return;
        const mode = side === 'sell' ? 'sell' : 'buy';
        const nextCutLabel = String(ov.session?.nextCutoff?.labelEs || 'Próximo L/X/V 08:00');
        const ownedPos = (ov.me?.positions || []).find(p => String(p.cid) === String(cid));
        const ownedQty = ownedPos ? Number(ownedPos.qty || 0) : 0;
        const pendSellQty = (ov.me?.orders || [])
            .filter(o => o && o.status === 'PENDING' && o.side === 'sell' && String(o.company_id) === String(cid))
            .reduce((a, o) => a + Number(o.qty_req || 0), 0);
        const availSell = Math.max(0, ownedQty - pendSellQty);
        this._stockOrderDraft = { side: mode, cid: String(cid), availSell };

        const html = `
        <div class="space-y-3 text-xs font-sans">
            <div class="bg-slate-950 border border-amber-500/40 rounded-lg p-3 text-amber-100 inline-flex items-start gap-1.5 w-full">
                ${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span><strong>Pagarás el precio nuevo de las 08:00 (${this.escapeHTML(nextCutLabel)}), no el que ves ahora.</strong>
                ${mode === 'buy'
                    ? ' Si sube, se comprará el máximo de acciones enteras que quepan y se devolverá el sobrante.'
                    : ` Recibirás el valor al precio nuevo menos la comisión del ${Number(ov.config?.feePct ?? 1).toLocaleString('es-ES')} %.`}</span>
            </div>
            ${mode === 'buy' ? `
            <div class="space-y-2.5">
                <label for="stock-order-amount-input" class="block font-bold text-white">Importe máximo a invertir ($)</label>
                <input id="stock-order-amount-input" type="number" min="1" step="10" value="200" oninput="ui.refreshStockOrderModalValidation()" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono text-base outline-none focus:border-mars-cyan">
                <div class="flex flex-wrap gap-1.5">
                    ${[100, 200, 350].map(v => `<button type="button" onclick="ui.setStockBuyPreset(${v})" class="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:border-mars-cyan text-xs font-mono font-bold text-white">${v} $</button>`).join('')}
                </div>
                <p id="stock-order-estimate-text" class="text-xs font-mono text-slate-300"></p>
            </div>` : `
            <div class="space-y-2.5">
                <label for="stock-order-qty-input" class="block font-bold text-white">Acciones enteras a vender (disponibles: ${availSell})</label>
                <input id="stock-order-qty-input" type="number" min="1" max="${availSell}" step="1" value="${availSell > 0 ? 1 : 0}" oninput="ui.refreshStockOrderModalValidation()" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono text-base outline-none focus:border-mars-cyan">
                <p id="stock-order-estimate-text" class="text-xs font-mono text-slate-300"></p>
            </div>`}
            <div id="stock-order-block-alert" class="hidden rounded-lg border border-amber-500/60 bg-amber-950/40 p-3 text-xs text-amber-100 leading-relaxed"></div>
        </div>`;
        const coLabel = this.getStockCompanyLabel(s);
        const actions = `
            <button type="button" id="stock-order-confirm-btn" onclick="ui.submitStockOrderModal()" class="min-h-[44px] px-4 py-2 rounded-lg bg-mars-cyan text-black hover:bg-white font-black text-xs uppercase disabled:opacity-40">Enviar orden</button>`;
        this.showModal(`${mode === 'buy' ? 'Comprar' : 'Vender'} ${coLabel} · ${this.formatStockUsd(s.price)}`, html, actions, 'max-w-md');
        this.refreshStockOrderModalValidation();
    },

    setStockBuyPreset(usd) {
        const inp = document.getElementById('stock-order-amount-input');
        if (!inp) return;
        inp.value = String(Number(usd) || 0);
        this.refreshStockOrderModalValidation();
    },

    refreshStockOrderModalValidation() {
        const draft = this._stockOrderDraft;
        const ov = this._stockOverviewCache;
        if (!draft || !ov) return;
        const s = (ov.stocks || []).find(x => String(x.cid) === draft.cid);
        const me = ov.me || {};
        const cfg = ov.config || {};
        const feeRate = (Number(cfg.feePct ?? 1)) / 100;
        const alertEl = document.getElementById('stock-order-block-alert');
        const estEl = document.getElementById('stock-order-estimate-text');
        const btn = document.getElementById('stock-order-confirm-btn');
        if (!s || !alertEl || !btn) return;

        const hasOpp = (me.orders || []).some(o => o && o.status === 'PENDING' && String(o.company_id) === draft.cid && o.side !== draft.side);
        let errorMsg = '';

        if (draft.side === 'buy') {
            const inp = document.getElementById('stock-order-amount-input');
            const amt = Number(inp ? inp.value : 0);
            const estShares = Number.isFinite(amt) && amt > 0 ? Math.floor(amt / (Number(s.price) * (1 + feeRate))) : 0;
            const estFee = estShares * Number(s.price) * feeRate;
            if (estEl) {
                estEl.textContent = `Estimación orientativa ahora: ~${estShares} acc. enteras (comisión ${Number(cfg.feePct ?? 1)} % ≈ ${this.formatStockUsd(estFee)})`;
            }
            const isOwn = (me.investorKind === 'student' && String(me.companyId || '') === draft.cid);
            const curPos = (me.positions || []).find(p => String(p.cid) === draft.cid);
            const pendBuyUsd = (me.orders || [])
                .filter(o => o && o.status === 'PENDING' && o.side === 'buy' && String(o.company_id) === draft.cid)
                .reduce((a, o) => a + Number(o.amount_usd || 0), 0);

            if (hasOpp) {
                errorMsg = 'No puedes comprar y vender la misma startup en el mismo cierre. Cancela primero tu orden de venta.';
            } else if (isOwn && cfg.selfInvestPolicy === 'forbid') {
                errorMsg = `<strong>Prohibido invertir en tu propia empresa (${this.escapeHTML(this.getStockCompanyLabel(s))}):</strong> conoces datos internos antes que el resto (regla de <em>información privilegiada / insider trading</em>).`;
            } else if (!Number.isFinite(amt) || amt < 1) {
                errorMsg = 'Introduce un importe válido mayor o igual a 1 $.';
            } else if (amt > Number(me.freeCashUsd || 0) + 0.001) {
                errorMsg = `No tienes liquidez libre suficiente. Disponible: <strong>${this.escapeHTML(this.formatStockUsd(me.freeCashUsd))}</strong>.`;
            } else if (typeof gamification !== 'undefined' && typeof gamification.computeStockBuyMaxAllowed === 'function') {
                const check = gamification.computeStockBuyMaxAllowed({
                    price: Number(s.price || 10),
                    freeCashUsd: Number(me.freeCashUsd || 0),
                    netWorthUsd: Number(me.netWorthUsd || 1000),
                    currentPosValueUsd: curPos ? Number(curPos.valueUsd || 0) : 0,
                    pendingBuyUsd: pendBuyUsd,
                    isOwnCompany: isOwn,
                    config: cfg
                });
                if (amt > check.maxOrderUsd + 0.05) {
                    errorMsg = `<strong>Regla de diversificación (máx. ${check.maxPct} % en una startup):</strong> no conviene jugárselo todo a una. Ahora mismo puedes invertir como máximo <strong>${this.escapeHTML(this.formatStockUsd(check.maxOrderUsd))}</strong> (~${check.maxShares} acc. aprox.).`;
                }
            }
            if (!errorMsg && me.investorKind === 'student' && cfg.supplyMode === 'limited' && Number(s.availableShares ?? 1) <= 0) {
                errorMsg = 'Ahora mismo no quedan acciones libres de esta startup (modo escasez). Espera a que otro alumno venda o prueba otra.';
            }
        } else {
            const inp = document.getElementById('stock-order-qty-input');
            const qty = Math.floor(Number(inp ? inp.value : 0));
            const estNet = Math.max(0, qty) * Number(s.price) * (1 - feeRate);
            if (estEl) {
                estEl.textContent = `Estimación orientativa: recibes ≈ ${this.formatStockUsd(estNet)} (tras ${Number(cfg.feePct ?? 1)} % comisión)`;
            }
            if (hasOpp) {
                errorMsg = 'No puedes vender y comprar la misma startup en el mismo cierre. Cancela primero tu orden de compra.';
            } else if (!Number.isInteger(qty) || qty < 1 || qty > Number(draft.availSell || 0)) {
                errorMsg = `Indica entre 1 y ${Number(draft.availSell || 0)} acciones enteras.`;
            }
        }

        if (errorMsg) {
            alertEl.innerHTML = `<span class="inline-flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span>${errorMsg}</span></span>`;
            alertEl.classList.remove('hidden');
            btn.disabled = true;
        } else {
            alertEl.innerHTML = '';
            alertEl.classList.add('hidden');
            btn.disabled = false;
        }
    },

    async submitStockOrderModal() {
        const draft = this._stockOrderDraft;
        if (!draft) return;
        const payload = { companyId: draft.cid, side: draft.side };
        if (state.user?.admin) {
            const adminScope = this._stockOverviewCache?.scope || this._stockAdminScope;
            if (adminScope) payload.scope = adminScope;
        }
        if (draft.side === 'buy') {
            const inp = document.getElementById('stock-order-amount-input');
            payload.amountUsd = Number(inp ? inp.value : 0);
        } else {
            const inp = document.getElementById('stock-order-qty-input');
            payload.qty = Math.floor(Number(inp ? inp.value : 0));
        }
        if (this.acquireActionLock && !this.acquireActionLock('stock-order', 15000)) return;
        try {
            const res = await state.placeStockOrder(payload);
            if (!res || !res.ok) {
                return this.notify(res?.error || 'No se pudo enviar la orden.', 'error');
            }
            this.closeModal();
            this.notify(`✅ Orden enviada para el próximo cierre (${res.data?.nextCutoff?.labelEs || 'L/X/V 08:00'}).`, 'success');
            this.stockSubTab = 'portfolio';
            await this.loadStockMarketOverview(true);
        } finally {
            if (typeof this.releaseActionLock === 'function') this.releaseActionLock('stock-order');
        }
    },

    async handleCancelStockOrder(orderId) {
        if (!orderId) return;
        const lockKey = 'stock-cancel-' + orderId;
        if (this.acquireActionLock && !this.acquireActionLock(lockKey, 15000)) return;
        try {
            const adminScope = state.user?.admin ? (this._stockOverviewCache?.scope || this._stockAdminScope || null) : null;
            const res = await state.cancelStockOrder(orderId, adminScope);
            if (!res || !res.ok) {
                return this.notify(res?.error || 'No se pudo cancelar la orden.', 'error');
            }
            this.notify('Orden pendiente cancelada.', 'info');
            await this.loadStockMarketOverview(true);
        } finally {
            if (typeof this.releaseActionLock === 'function') this.releaseActionLock(lockKey);
        }
    },

    renderStockMarketAdminPanel() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) {
            return '<div class="p-4 text-xs text-red-300">Acceso restringido a Coordinación.</div>';
        }
        const flagMode = String(state.data?.config?.featureFlags?.stockMarket || 'off').toLowerCase();
        const cfg = (typeof gamification !== 'undefined' && typeof gamification.normalizeStockMarketConfig === 'function')
            ? gamification.normalizeStockMarketConfig(state.data?.config?.stockMarket)
            : {
                engine: 'mixed',
                demandWeightPct: 15,
                demandCapPct: 2,
                selfInvestPolicy: 'forbid',
                diversificationCapPct: 40,
                supplyMode: 'unlimited',
                supplyTotalShares: 1000,
                duelScale: 'zerosum',
                feePct: 1,
                minBuysForRanking: 2,
                minInvestedUsdForRanking: 500
            };
        const flagBadgeCls = flagMode === 'all'
            ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
            : (flagMode === 'test' ? 'bg-amber-950 border-amber-400 text-amber-300' : 'bg-slate-900 border-slate-600 text-slate-300');
        const flagLabel = flagMode === 'all'
            ? `${typeof marsDot === 'function' ? marsDot('green') : ''}<span>ACTIVA (Promoción A–F + TEST)</span>`
            : (flagMode === 'test'
                ? `${typeof marsIcon === 'function' ? marsIcon('flask', 'w-3.5 h-3.5 shrink-0') : ''}<span>SOLO TEST</span>`
                : `${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>DESACTIVADA (OFF)</span>`);

        return `
        <div id="stock-market-admin-panel" class="space-y-4">
            <header class="terminal-border bg-mars-card rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                        <h3 class="font-orbitron text-sm sm:text-base font-black text-amber-300 uppercase tracking-wider flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('trending-up', 'w-5 h-5 shrink-0') : ''}<span>Bolsa Escolar · Fase III</span></h3>
                        <span class="px-2.5 py-0.5 rounded border text-xs font-mono font-bold inline-flex items-center gap-1.5 ${flagBadgeCls}">${flagLabel}</span>
                    </div>
                    <p class="text-xs text-slate-300 font-sans mt-1">Configura las reglas económicas de los próximos cortes L/X/V 08:00 (Europe/Madrid). Los cambios no reescriben sesiones ya liquidadas.</p>
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <button type="button" onclick="ui.navigateAdmin('gamif_flags')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-600 hover:border-mars-cyan text-xs font-bold text-slate-200 uppercase transition-colors">${typeof marsIcon === 'function' ? marsIcon('sliders', 'w-4 h-4 shrink-0') : ''} Cambiar OFF/TEST/ALL</button>
                    <button type="button" onclick="ui.navigateAdmin('stock_claustro')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-mars-cyan text-black hover:bg-white text-xs font-black uppercase transition-colors">${typeof marsIcon === 'function' ? marsIcon('briefcase', 'w-4 h-4 shrink-0') : ''} Mi Cartera (Claustro)</button>
                </div>
            </header>

            <section class="terminal-border bg-mars-card rounded-xl p-4 sm:p-5 space-y-4">
                <div class="border-b border-slate-800 pb-2">
                    <h4 class="font-orbitron text-xs sm:text-sm font-bold text-mars-cyan uppercase flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4 shrink-0') : ''}<span>Parámetros del Motor (afectan a cortes futuros)</span></h4>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs font-sans">
                    <div class="space-y-1">
                        <label for="stock-cfg-engine" class="block font-bold text-slate-200">Motor de precios</label>
                        <select id="stock-cfg-engine" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white">
                            <option value="mixed" ${cfg.engine === 'mixed' ? 'selected' : ''}>Mixto acotado (~85 % fund. + demanda)</option>
                            <option value="fundamentals" ${cfg.engine === 'fundamentals' ? 'selected' : ''}>100 % Fundamentales</option>
                        </select>
                    </div>
                    <div class="space-y-1">
                        <label for="stock-cfg-demandWeightPct" class="block font-bold text-slate-200">Peso demanda alumnado (%)</label>
                        <input id="stock-cfg-demandWeightPct" type="number" min="5" max="30" step="1" value="${Number(cfg.demandWeightPct ?? 15)}" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono">
                    </div>
                    <div class="space-y-1">
                        <label for="stock-cfg-demandCapPct" class="block font-bold text-slate-200">Tope efecto demanda (±%)</label>
                        <input id="stock-cfg-demandCapPct" type="number" min="0.5" max="4" step="0.5" value="${Number(cfg.demandCapPct ?? 2)}" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono">
                    </div>
                    <div class="space-y-1">
                        <label for="stock-cfg-selfInvestPolicy" class="block font-bold text-slate-200">Inversión en propia startup</label>
                        <select id="stock-cfg-selfInvestPolicy" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white">
                            <option value="forbid" ${cfg.selfInvestPolicy === 'forbid' ? 'selected' : ''}>Prohibida (insider trading)</option>
                            <option value="low" ${cfg.selfInvestPolicy === 'low' ? 'selected' : ''}>Tope bajo (máx. 20 %)</option>
                            <option value="std" ${cfg.selfInvestPolicy === 'std' ? 'selected' : ''}>Tope estándar</option>
                        </select>
                    </div>
                    <div class="space-y-1">
                        <label for="stock-cfg-diversificationCapPct" class="block font-bold text-slate-200">Tope diversificación / startup</label>
                        <select id="stock-cfg-diversificationCapPct" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white">
                            <option value="35" ${Number(cfg.diversificationCapPct) === 35 ? 'selected' : ''}>35 % máximo</option>
                            <option value="40" ${Number(cfg.diversificationCapPct) !== 35 ? 'selected' : ''}>40 % máximo</option>
                        </select>
                    </div>
                    <div class="space-y-1">
                        <label for="stock-cfg-supplyMode" class="block font-bold text-slate-200">Disponibilidad de acciones</label>
                        <select id="stock-cfg-supplyMode" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white">
                            <option value="unlimited" ${cfg.supplyMode !== 'limited' ? 'selected' : ''}>Ilimitadas</option>
                            <option value="limited" ${cfg.supplyMode === 'limited' ? 'selected' : ''}>Limitadas (prorrateo entero)</option>
                        </select>
                    </div>
                    <div class="space-y-1">
                        <label for="stock-cfg-supplyTotalShares" class="block font-bold text-slate-200">Acciones / startup (modo limitado)</label>
                        <input id="stock-cfg-supplyTotalShares" type="number" min="500" max="10000" step="100" value="${Number(cfg.supplyTotalShares ?? 1000)}" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono">
                    </div>
                    <div class="space-y-1">
                        <label for="stock-cfg-duelScale" class="block font-bold text-slate-200">Puente Duelos 4×8 → Bolsa</label>
                        <select id="stock-cfg-duelScale" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white">
                            <option value="zerosum" ${cfg.duelScale !== 'v2173' ? 'selected' : ''}>Suma cero (+4,+2,+1,0,0,−1,−2,−4 %)</option>
                            <option value="v2173" ${cfg.duelScale === 'v2173' ? 'selected' : ''}>Escala Duelos (+6,+4,+2,+1,0,0,−2,−4 %)</option>
                        </select>
                    </div>
                    <div class="space-y-1">
                        <label for="stock-cfg-feePct" class="block font-bold text-slate-200">Comisión por operación (%)</label>
                        <input id="stock-cfg-feePct" type="number" min="0" max="3" step="0.5" value="${Number(cfg.feePct ?? 1)}" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono">
                    </div>
                    <div class="space-y-1">
                        <label for="stock-cfg-minBuysForRanking" class="block font-bold text-slate-200">Compras mín. para Ranking</label>
                        <input id="stock-cfg-minBuysForRanking" type="number" min="1" max="10" step="1" value="${Number(cfg.minBuysForRanking ?? 2)}" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono">
                    </div>
                    <div class="space-y-1">
                        <label for="stock-cfg-minInvestedUsdForRanking" class="block font-bold text-slate-200">Inversión mín. para Ranking ($)</label>
                        <input id="stock-cfg-minInvestedUsdForRanking" type="number" min="0" max="1000" step="50" value="${Number(cfg.minInvestedUsdForRanking ?? 500)}" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono">
                    </div>
                </div>
                <div class="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-800">
                    <button type="button" onclick="ui.handleSaveStockMarketConfig()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-5 py-2.5 rounded-lg bg-mars-green text-black hover:bg-white font-black text-xs uppercase tracking-wider transition-colors">${typeof marsIcon === 'function' ? marsIcon('save', 'w-4 h-4 shrink-0') : ''} Guardar parámetros</button>
                </div>
            </section>

            <section class="terminal-border bg-mars-card rounded-xl p-4 sm:p-5 space-y-3 border-t-4 border-t-amber-400">
                <div>
                    <h4 class="font-orbitron text-xs sm:text-sm font-bold text-amber-300 uppercase flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-4 h-4 shrink-0') : ''}<span>Simulador y Mantenimiento (solo TEST)</span></h4>
                    <p class="text-xs text-slate-300 font-sans mt-1">Estas acciones operan únicamente sobre las startups de prueba (<strong>TEST</strong>). Nunca modifican la Bolsa real de <strong>Promoción A–F</strong>.</p>
                </div>
                <div class="flex flex-wrap gap-2.5">
                    <button type="button" onclick="ui.handleAdminStockForceCutTest()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-amber-400 text-black hover:bg-white font-black text-xs uppercase transition-colors">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''} Forzar corte ahora (TEST)</button>
                    <button type="button" onclick="ui.handleAdminStockResetTest()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-slate-950 border border-mars-magenta text-mars-magenta hover:bg-mars-magenta hover:text-white font-bold text-xs uppercase transition-colors">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} Resetear Bolsa TEST</button>
                </div>
            </section>
            ${typeof this.renderStockGuestsAdminSection === 'function' ? this.renderStockGuestsAdminSection() : ''}
        </div>`;
    },

    async handleSaveStockMarketConfig() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this.acquireActionLock && !this.acquireActionLock('stock-cfg-save', 800)) return;
        const getVal = (id, fallback) => {
            const el = document.getElementById(id);
            return el ? el.value : fallback;
        };
        const rawCfg = {
            engine: getVal('stock-cfg-engine', 'mixed'),
            demandWeightPct: Number(getVal('stock-cfg-demandWeightPct', 15)),
            demandCapPct: Number(getVal('stock-cfg-demandCapPct', 2)),
            selfInvestPolicy: getVal('stock-cfg-selfInvestPolicy', 'forbid'),
            diversificationCapPct: Number(getVal('stock-cfg-diversificationCapPct', 40)),
            supplyMode: getVal('stock-cfg-supplyMode', 'unlimited'),
            supplyTotalShares: Number(getVal('stock-cfg-supplyTotalShares', 1000)),
            duelScale: getVal('stock-cfg-duelScale', 'zerosum'),
            feePct: Number(getVal('stock-cfg-feePct', 1)),
            minBuysForRanking: Number(getVal('stock-cfg-minBuysForRanking', 2)),
            minInvestedUsdForRanking: Number(getVal('stock-cfg-minInvestedUsdForRanking', 500))
        };
        const res = await state.adminStockMarketAction('UPDATE_CONFIG', { config: rawCfg });
        if (!res || !res.ok) {
            return this.notify(res?.error || 'No se pudieron guardar los parámetros.', 'error');
        }
        this._stockOverviewCache = null;
        this.notify('✅ Parámetros de la Bolsa guardados para los próximos cortes.', 'success');
        if (this.current === 'admin') this.render();
    },

    handleAdminStockForceCutTest() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const run = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('stock-force-cut-test', 1000)) return;
            const res = await state.adminStockMarketAction('FORCE_CUT', { scope: 'test' });
            if (!res || !res.ok) {
                return this.notify(res?.error || 'No se pudo ejecutar el corte TEST.', 'error');
            }
            this._stockOverviewCache = null;
            const r = res.data?.result || {};
            this.notify(`⚡ Corte TEST ejecutado (sesión #${Number(r.sessionSeq ?? 0)} · ${Number(r.ordersProcessed ?? r.executedOrders ?? 0)} órdenes procesadas).`, 'success');
            if (this.current === 'admin') this.render();
        };
        if (typeof this.confirmAction === 'function') {
            this.confirmAction(
                'Forzar corte TEST',
                '¿Ejecutar ahora un corte simulado en el entorno TEST? Solo afecta a startups de prueba.',
                run,
                'Ejecutar corte',
                false
            );
        } else {
            run();
        }
    },

    handleAdminStockResetTest() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const run = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('stock-reset-test', 1000)) return;
            const res = await state.adminStockMarketAction('RESET_TEST', {});
            if (!res || !res.ok) {
                return this.notify(res?.error || 'No se pudo resetear la Bolsa TEST.', 'error');
            }
            this._stockOverviewCache = null;
            this.notify('🔄 Bolsa TEST reiniciada por completo (sin afectar a Promoción A–F).', 'info');
            if (this.current === 'admin') this.render();
        };
        if (typeof this.confirmAction === 'function') {
            this.confirmAction(
                'Resetear Bolsa TEST',
                '¿Borrar todas las sesiones, carteras y órdenes de la Bolsa TEST? Promoción A–F no se toca.',
                run,
                'Sí, resetear TEST',
                true
            );
        } else {
            run();
        }
    }
});
