// js/ui-empresa-market.js
// --- MÓDULO CATÁLOGO B2B Y B2C CON BLINDAJE LÉXICO EN COMPRAS (v1.1.28) ---

Object.assign(ui, {
    marketTab: 'B2C',
    catalogCategoryFilter: 'ALL',
    catalogSearchQuery: '',

    isConsumableCatalogItem(item) {
        if (!item) return false;
        const cat = String(item.category || '').toLowerCase();
        const unit = String(item.unit || '').toLowerCase();
        return cat.includes('reactivo') || cat.includes('propuls') || ['gramo', '10 ml', 'ml', 'cm', 'decímetro', 'decimetro', 'uso'].some(u => unit.includes(u));
    },

    setCatalogCategory(cat) {
        this.catalogCategoryFilter = cat;
        this.render();
    },

    setMarketTab(tab) {
        this.marketTab = String(tab || 'B2C').toUpperCase();
        this.render();
    },

    viewMarket(el) {
        if (!el || !state.user) return;
        const wrapper = document.createElement('div');
        const co = (!state.user?.admin && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const isBankrupt = Boolean(this.isCompanyBankrupt && this.isCompanyBankrupt(co));
        const canBuy = this.getEffectiveRole() === 'TECNICO' && !state.user?.admin;
        
        const freeBalMkt = (co && state.getFreeVirtualBalance) ? state.getFreeVirtualBalance(co) : Number(co?.balance || 0);
        if (co && Array.isArray(co.cart) && typeof gamification !== 'undefined' && gamification.getEffectiveCatalogPrice) {
            const catMapMkt = new Map((state.data?.catalog || []).map(c => [String(c.id), c]));
            co.cart.forEach(cIt => {
                const defIt = catMapMkt.get(String(cIt.id));
                if (defIt) cIt.price = gamification.getEffectiveCatalogPrice(defIt, state.data?.config, co, co.id);
            });
        }
        const cartArrMkt = co?.cart || [];
        const cartTotalEurV = cartArrMkt.reduce((s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 1), 0);
        const pendingOrdersMktCount = (co?.orders || []).filter(o => o.status === 'PENDIENTE_FINANZAS' || o.status === 'APROBADO_FINANZAS' || o.status === 'PENDIENTE_DOCENTE' || o.status === 'APROBADO_DOCENTE').length;
        const brentPillMkt = (typeof this.renderBrentCompactPill === 'function') ? this.renderBrentCompactPill(co) : '';
        const stickyMarketBarHtml = co ? `
        <div class="sm:sticky sm:top-0 z-20 mb-3 bg-[#07090E]/95 backdrop-blur border border-mars-cyan/40 px-3 py-2 rounded-sm flex flex-wrap items-center justify-between gap-2 shadow-md">
            <div class="flex items-center gap-2 flex-wrap text-xs font-mono">
                <span class="px-2 py-1 rounded-sm border ${freeBalMkt <= 0 ? 'bg-red-950/70 border-red-500 text-red-300 font-bold' : 'bg-mars-green/10 border-mars-green/40 text-mars-green font-bold'}">
                    Saldo libre: ${freeBalMkt.toFixed(2)} €v
                </span>
                ${brentPillMkt}
                ${freeBalMkt <= 0 ? `<button type="button" onclick="ui.navigate('contracts')" class="min-h-[44px] px-2.5 py-1 bg-amber-400 text-black font-black uppercase text-[11px] rounded-sm hover:bg-white transition-colors">💡 Conseguir fondos ➔</button>` : ''}
            </div>
            <div class="flex items-center gap-2 flex-wrap">
                <button type="button" onclick="ui.navigate('orders')" class="min-h-[44px] bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black px-3 py-1.5 font-bold uppercase text-xs rounded-sm transition-all whitespace-nowrap">
                    📡 Mis Órdenes (${pendingOrdersMktCount})
                </button>
                ${canBuy ? `
                <button type="button" id="btn-cart-toggle" onclick="ui.modalCheckout()" class="min-h-[44px] bg-mars-cyan text-black px-3.5 py-1.5 font-black uppercase text-xs rounded-sm shadow-[0_0_12px_rgba(0,240,255,0.35)] hover:bg-white transition-all whitespace-nowrap">
                    🛒 Carrito (${cartArrMkt.length} · ${cartTotalEurV.toFixed(2)} €v)
                </button>` : ''}
            </div>
            <div id="market-cart-over-budget" class="${(canBuy && cartTotalEurV > 0 && cartTotalEurV > freeBalMkt) ? '' : 'hidden '}w-full text-[11px] font-sans text-amber-300 bg-amber-950/50 border border-amber-500/50 px-2.5 py-1.5 rounded">
                ⚠️ Tu carrito (${cartTotalEurV.toFixed(2)} €v) supera el Saldo Libre Real (${freeBalMkt.toFixed(2)} €v). Ajusta cantidades antes de enviarlo a Finanzas.
            </div>
        </div>` : '';

        const myHistSpec = Array.isArray(co?.specialItemRequests) ? co.specialItemRequests : [];
        const legSpec = co ? (state.data?.pendingCustom || []).filter(p => p && p.company === co.id && !myHistSpec.some(m => m.id === p.id)) : [];
        const specialCountMkt = myHistSpec.length + legSpec.length;
        const returnedSpecialMkt = myHistSpec.filter(i => i && (i.status === 'DEVUELTO_CEO' || i.status === 'RECHAZADO_CEO')).length;

        let tabsHtml = `
        ${stickyMarketBarHtml}
        ${canBuy ? `<div class="mb-3 px-3 py-2 bg-cyan-950/30 border border-cyan-500/30 rounded text-xs text-slate-200 font-sans">💡 <strong>Sin sustos:</strong> añadir piezas al carrito <strong>no gasta €v todavía</strong>; Finanzas debe revisar y aprobar el pedido antes de descontar saldo.</div>` : ''}
        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6 border-b border-mars-border pb-3">
            <div role="tablist" aria-label="Mercados de suministro" class="grid grid-cols-${co ? 3 : 2} sm:flex sm:flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto">
                <button type="button" role="tab" aria-selected="${this.marketTab==='B2C'}" onclick="ui.setMarketTab('B2C')" class="min-h-[44px] px-2 sm:px-4 py-2 text-[11px] sm:text-xs font-bold uppercase transition-colors flex items-center justify-center text-center leading-tight ${this.marketTab==='B2C'?'bg-mars-cyan text-black font-black shadow-[0_0_10px_rgba(0,240,255,0.4)]':'bg-slate-900 text-slate-200 hover:text-white border border-slate-700'}"><span class="sm:hidden">🚀 Catálogo</span><span class="hidden sm:inline">🚀 Catálogo Oficial (B2C)</span></button>
                <button type="button" role="tab" aria-selected="${this.marketTab==='B2B'}" onclick="ui.setMarketTab('B2B')" class="min-h-[44px] px-2 sm:px-4 py-2 text-[11px] sm:text-xs font-bold uppercase transition-colors flex items-center justify-center text-center leading-tight ${this.marketTab==='B2B'?'bg-mars-yellow text-black font-black shadow-[0_0_10px_rgba(255,204,0,0.4)]':'bg-slate-900 text-slate-200 hover:text-white border border-slate-700'}"><span class="sm:hidden">🤝 B2B</span><span class="hidden sm:inline">🤝 Mercado Secundario (B2B)</span></button>
                ${co ? `<button type="button" role="tab" aria-selected="${this.marketTab==='SPECIAL'}" onclick="ui.setMarketTab('SPECIAL')" class="min-h-[44px] px-2 sm:px-4 py-2 text-[11px] sm:text-xs font-bold uppercase transition-colors flex items-center justify-center text-center leading-tight ${this.marketTab==='SPECIAL'?'bg-mars-cyan text-black font-black shadow-[0_0_10px_rgba(0,240,255,0.4)]':(returnedSpecialMkt > 0 ? 'bg-amber-950/60 text-amber-300 border border-amber-400' : 'bg-slate-900 text-slate-200 hover:text-white border border-slate-700')}"><span class="sm:hidden">📡 I+D${specialCountMkt > 0 ? ` (${specialCountMkt})` : ''}</span><span class="hidden sm:inline">📡 Especiales I+D${specialCountMkt > 0 ? ` (${specialCountMkt})` : ''}</span></button>` : ''}
            </div>
            ${canBuy ? (isBankrupt ? `
                <button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] bg-slate-800 border border-red-500/40 text-slate-400 px-4 py-2 font-black uppercase text-xs tracking-wider cursor-not-allowed whitespace-nowrap flex items-center justify-center gap-1.5 w-full sm:w-auto">
                    <span>🔒 I+D Bloqueado (Saldo ≤ 0 €v)</span>
                </button>
            ` : `
                <button type="button" onclick="ui.modalSpecialItem()" class="min-h-[44px] bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black px-4 py-2 font-bold uppercase text-xs tracking-wider transition-all whitespace-nowrap flex items-center justify-center gap-1.5 w-full sm:w-auto">
                    <span>📡 + Solicitar Material I+D</span>
                </button>
            `) : ''}
        </div>`;
        wrapper.innerHTML = tabsHtml;

        const content = document.createElement('div');
        if (this.marketTab === 'SPECIAL' && co && typeof this.renderSpecialItemsPanelHtml === 'function') {
            content.innerHTML = this.renderSpecialItemsPanelHtml(co);
        } else if (this.marketTab === 'B2B') {
            content.innerHTML = this.renderB2BMarket();
        } else {
            content.innerHTML = this.renderCatalog();
        }
        
        wrapper.appendChild(content);
        el.appendChild(wrapper);
        if (this.marketTab === 'B2C' && this.catalogSearchQuery) {
            this.filterCatalog(this.catalogSearchQuery);
        }
    },

    renderCatalog() {
        const co = (!state.user?.admin && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null;
        const isBankrupt = Boolean(this.isCompanyBankrupt && this.isCompanyBankrupt(co));
        const canBuy = this.getEffectiveRole() === 'TECNICO' && !state.user?.admin;
        const isDocente = state.user.admin;
        const catalog = state.data.catalog || [];
        const visibleItems = catalog.filter(item => {
            if (!item.exclusiveFor) return true;
            const currentCoId = state.user?.coId;
            const isTeacher = Boolean(state.user?.admin);
            return item.exclusiveFor === currentCoId || isTeacher;
        });

        let categories = [...new Set(visibleItems.map(i => i.category))];
        const activeCat = this.catalogCategoryFilter || 'ALL';
        const filteredCategories = activeCat === 'ALL' ? categories : categories.filter(c => c === activeCat);

        const pillsHtml = `
        <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-4 text-[11px] sm:text-xs" role="tablist" aria-label="Filtrar por categoría">
            <button type="button" onclick="ui.setCatalogCategory('ALL')" class="min-h-[44px] px-3 py-1.5 font-bold uppercase transition-all rounded-sm leading-tight text-left ${activeCat === 'ALL' ? 'bg-mars-cyan text-black font-black shadow-[0_0_10px_rgba(0,240,255,0.4)]' : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700'}">
                ✨ Todas (${visibleItems.length})
            </button>
            ${categories.map(cat => {
                const count = visibleItems.filter(i => i.category === cat).length;
                const isSelected = activeCat === cat;
                return `
                <button type="button" onclick="ui.setCatalogCategory('${this.escapeJsArg(cat)}')" class="min-h-[44px] px-3 py-1.5 font-bold uppercase transition-all rounded-sm leading-tight text-left ${isSelected ? 'bg-mars-cyan text-black font-black shadow-[0_0_10px_rgba(0,240,255,0.4)]' : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700'}">
                    ${this.escapeHTML(cat)} (${count})
                </button>
                `;
            }).join('')}
        </div>`;

        let groupsHtml = filteredCategories.length === 0
            ? `<div class="terminal-border bg-slate-950 p-6 my-4 text-center border-dashed border-mars-cyan/40">
                <p class="text-xs text-slate-300 uppercase">No hay artículos disponibles en esta categoría.</p>
                <p class="text-[11px] text-slate-400 mt-1">¿No encuentras lo que buscas? Puedes solicitar materiales especiales de I+D fuera de catálogo.</p>
                <div class="flex justify-center gap-2 mt-3 flex-wrap">
                    <button type="button" onclick="ui.setCatalogCategory('ALL')" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black font-bold text-xs uppercase">Ver Todas las Categorías</button>
                    ${canBuy ? (isBankrupt
                        ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] px-4 py-2 bg-slate-800 border border-red-500/40 text-slate-400 font-bold text-xs uppercase cursor-not-allowed">🔒 I+D Bloqueado (Saldo ≤ 0 €v)</button>`
                        : `<button type="button" onclick="ui.modalSpecialItem()" class="min-h-[44px] px-4 py-2 bg-mars-magenta text-white font-bold text-xs uppercase hover:bg-white hover:text-mars-magenta transition-all shadow-[0_0_10px_rgba(255,0,85,0.3)]">+ Solicitar Material I+D</button>`) : ''}
                </div>
               </div>`
            : filteredCategories.map(cat => {
            const items = visibleItems.filter(i => i.category === cat);
            const itemsHtml = items.map(item => {
                const isConsumable = this.isConsumableCatalogItem ? this.isConsumableCatalogItem(item) : false;
                const inCartQty = Number((co?.cart || []).find(c => String(c.id) === String(item.id))?.qty || 0);
                const minusBtn = `<button type="button" data-catalog-minus-btn="${this.escapeHTML(item.id)}" onclick="ui.removeFromCart('${this.escapeJsArg(item.id)}')" aria-label="Quitar 1 de ${this.escapeAttr(item.name)}" class="${inCartQty > 0 ? '' : 'hidden '}min-h-[44px] min-w-[44px] bg-slate-900 text-mars-magenta border border-mars-magenta/60 hover:bg-mars-magenta hover:text-white font-black py-2 px-2.5 text-xs font-mono transition-all">-1</button>`;
                let actionBtn = canBuy 
                    ? (isBankrupt
                        ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="w-full min-h-[44px] bg-slate-800 text-slate-400 border border-red-500/40 cursor-not-allowed font-black py-2 px-3 text-xs uppercase tracking-wider">🔒 Bloqueado Saldo ≤ 0</button>`
                        : (isConsumable
                            ? `<div class="flex gap-1.5 w-full">
                                ${minusBtn}
                                <button type="button" onclick="ui.addToCart('${this.escapeJsArg(item.id)}', 1)" class="flex-1 min-h-[44px] bg-slate-800 text-mars-cyan border border-mars-cyan hover:bg-mars-cyan hover:text-black font-black py-2 px-2 text-xs uppercase tracking-wider transition-all">🛒 +1</button>
                                <button type="button" onclick="ui.addToCart('${this.escapeJsArg(item.id)}', 5)" aria-label="Añadir 5 de ${this.escapeAttr(item.name)}" class="min-h-[44px] min-w-[44px] bg-slate-900 text-mars-green border border-mars-green/60 hover:bg-mars-green hover:text-black font-black py-2 px-2.5 text-xs font-mono transition-all">+5</button>
                                <button type="button" onclick="ui.addToCart('${this.escapeJsArg(item.id)}', 10)" aria-label="Añadir 10 de ${this.escapeAttr(item.name)}" class="min-h-[44px] min-w-[44px] bg-slate-900 text-mars-yellow border border-mars-yellow/60 hover:bg-mars-yellow hover:text-black font-black py-2 px-2.5 text-xs font-mono transition-all">+10</button>
                               </div>`
                            : `<div class="flex gap-1.5 w-full">
                                ${minusBtn}
                                <button type="button" onclick="ui.addToCart('${this.escapeJsArg(item.id)}')" class="flex-1 min-h-[44px] bg-slate-800 text-mars-cyan border border-mars-cyan hover:bg-mars-cyan hover:text-black font-black py-2 px-3 text-xs uppercase tracking-wider transition-all">🛒 Añadir al Carrito</button>
                               </div>`)) 
                    : (isDocente ? `<span class="block text-center text-slate-300 text-xs uppercase font-bold py-2 border border-slate-800 bg-black/40">Modo Supervisión</span>` : '');

                const hasCatImg = Boolean(item.imageUrl && /^(https?:\/\/|data:image\/|\/api\/media\/)/i.test(item.imageUrl));
                const catImgSrc = hasCatImg ? (this.getNewsImageSrc ? this.getNewsImageSrc(item.imageUrl) : item.imageUrl) : '';
                const baseCatPrice = Number(item.price) || 0;
                const effCatPrice = (typeof gamification !== 'undefined' && gamification.getEffectiveCatalogPrice)
                    ? gamification.getEffectiveCatalogPrice(item, state.data?.config, co, co?.id || '')
                    : baseCatPrice;
                const priceChangedByBrent = Math.abs(effCatPrice - baseCatPrice) >= 0.01;
                return `
                <div class="catalog-item bg-slate-900 border border-slate-700 p-4 hover:border-mars-cyan/60 transition-colors h-full flex flex-col justify-between" data-search="${this.escapeHTML((item.name + ' ' + item.id + ' ' + (item.category || '')).toLowerCase())}">
                    <div>
                        <div class="flex justify-between items-start mb-2 border-b border-slate-800 pb-2 gap-2">
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <span class="font-mono text-slate-300 text-xs">${this.escapeHTML(item.id)}</span>
                                <span data-catalog-cart-badge="${this.escapeHTML(item.id)}" class="${inCartQty > 0 ? '' : 'hidden '}px-1.5 py-0.5 text-[10px] font-mono font-black bg-mars-cyan/20 border border-mars-cyan text-mars-cyan rounded">En carrito: x${inCartQty}</span>
                            </div>
                            <div class="text-right shrink-0">
                                ${priceChangedByBrent ? `<span class="text-[10px] font-mono text-slate-400 line-through block">${baseCatPrice.toFixed(2)} €v</span>` : ''}
                                <span class="text-mars-green font-mono font-bold text-sm">${effCatPrice.toFixed(2)} €v</span>
                            </div>
                        </div>
                        ${hasCatImg ? `
                            <div class="w-full h-28 bg-white/95 p-1.5 border border-slate-700 mb-2.5 overflow-hidden flex items-center justify-center rounded-sm">
                                <img src="${this.escapeAttr(catImgSrc)}" alt="${this.escapeAttr(item.name)}" loading="lazy" onclick="ui.modalViewNewsImage('${this.escapeJsArg(catImgSrc)}', '${this.escapeJsArg(item.name)}')" class="w-full h-full object-contain cursor-pointer hover:scale-105 transition-transform">
                            </div>
                        ` : ''}
                        <h4 class="text-white font-bold text-xs sm:text-sm uppercase mb-2 leading-snug break-words">${this.escapeHTML(item.name)}</h4>
                        <div class="flex flex-wrap justify-between gap-1 text-xs text-slate-300 uppercase mb-3">
                            <span>Medida: <span class="text-white font-bold">${this.escapeHTML(item.unit)}</span></span>
                            <span>Org: <span class="text-white font-bold">${this.escapeHTML(item.origin || '--')}</span></span>
                        </div>
                    </div>
                    ${actionBtn}
                </div>`;
            }).join('');
            
            return `
            <div class="catalog-group mb-6">
                <h3 class="font-orbitron text-mars-cyan text-xs sm:text-sm uppercase border-b border-mars-cyan/40 pb-1.5 mb-3 font-bold">${this.escapeHTML(cat)}</h3>
                <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">${itemsHtml}</div>
            </div>`;
        }).join('');

        const readOnlyBannerHtml = (!canBuy && !isDocente)
            ? `<div class="mb-3 px-3 py-2 bg-slate-900/90 border border-slate-700 rounded text-xs text-slate-200 font-sans">🔒 <strong>Modo consulta:</strong> solo el <strong>Dpto. Técnico (o su Auxiliar vinculado)</strong> puede añadir piezas al carrito o solicitar material I+D.</div>`
            : '';

        const searchBarHtml = `
        <div class="mb-3">
            <input type="text" id="catalog-search-input" value="${this.escapeAttr(this.catalogSearchQuery || '')}" oninput="ui.catalogSearchQuery = this.value; ui.filterCatalog(this.value)" placeholder="🔍 Buscar material o reactivo (ej: Manómetro, Bicarbonato, Válvula...)" class="w-full min-h-[44px] bg-slate-900 border border-mars-cyan/50 p-2.5 text-base sm:text-xs text-white uppercase outline-none focus:border-mars-cyan font-mono">
        </div>`;

        const emptySearchHtml = `
        <div id="catalog-empty-search" class="hidden terminal-border bg-slate-950 border-dashed border-mars-magenta/50 p-5 text-center space-y-3 mb-4">
            <p class="text-sm font-orbitron text-mars-yellow uppercase">🔍 Sin coincidencias en el Catálogo B2C</p>
            <p class="text-xs text-slate-300 font-sans">No hemos encontrado ese material en el catálogo oficial. Si lo necesitáis para vuestro prototipo, el Dpto. Técnico (o su Auxiliar vinculado) puede solicitarlo como Material Especial I+D.</p>
            ${canBuy && !isBankrupt ? `<button type="button" onclick="ui.modalSpecialItem()" class="min-h-[44px] px-4 py-2 bg-mars-magenta text-white font-black text-xs uppercase hover:bg-white hover:text-mars-magenta transition-colors">+ Solicitar Material I+D</button>` : ''}
        </div>`;

        return readOnlyBannerHtml + searchBarHtml + pillsHtml + groupsHtml + emptySearchHtml;
    },

    filterCatalog(query) {
        const cleanNorm = (str) => String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
        const q = cleanNorm(query);
        const items = document.querySelectorAll('.catalog-item');
        const groups = document.querySelectorAll('.catalog-group');
        const emptyBox = document.getElementById('catalog-empty-search');

        if (!q) {
            items.forEach(el => el.classList.remove('hidden'));
            groups.forEach(el => el.classList.remove('hidden'));
            if (emptyBox) emptyBox.classList.add('hidden');
            return;
        }

        let visibleCount = 0;
        items.forEach(el => {
            const rawSearch = el.getAttribute('data-search') || el.innerText;
            const searchData = cleanNorm(rawSearch);
            if (searchData.includes(q)) {
                el.classList.remove('hidden');
                visibleCount++;
            } else {
                el.classList.add('hidden');
            }
        });

        groups.forEach(grp => {
            const hasVisible = grp.querySelector('.catalog-item:not(.hidden)');
            if (hasVisible) {
                grp.classList.remove('hidden');
            } else {
                grp.classList.add('hidden');
            }
        });
        if (emptyBox) emptyBox.classList.toggle('hidden', visibleCount > 0);
    },

    renderB2BMarket() {
        const myCo = !state.user.admin ? state.data.companies[state.user.coId] : null;
        const isBankrupt = Boolean(this.isCompanyBankrupt && this.isCompanyBankrupt(myCo));
        const effRole = this.getEffectiveRole(myCo);
        const canSell = effRole === 'TECNICO' && !state.user.admin;
        const canBuy = canSell;
        const b2b = (state.data.b2bMarket || []).filter(i => i && (!i.status || i.status === 'EN_VENTA'));

        let offersHtml = '';
        if (b2b.length === 0) {
            offersHtml = `<div class="terminal-border border-dashed p-8 text-center text-slate-300 italic text-xs">El mercado de segunda mano está vacío.</div>`;
        } else {
            offersHtml = `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">` + b2b.map(item => {
                const isMine = !state.user.admin && item.sellerCoId === state.user.coId;
                const isFinanzas = effRole === 'FINANZAS' || state.user.admin;
                const pendingBuyOrder = myCo ? (myCo.orders || []).find(o => o.offerId === item.id && (o.status === 'PENDIENTE_FINANZAS' || o.status === 'PENDIENTE_DOCENTE')) : null;
                let btn = '';
                if (isMine) {
                    if (isFinanzas) {
                        btn = `
                        <div class="flex flex-col gap-1.5 w-full mt-2">
                            <span class="block w-full text-center bg-slate-800 text-slate-200 font-bold py-1.5 text-xs uppercase border border-slate-700">Tu Oferta Activa</span>
                            <button type="button" onclick="ui.withdrawB2BOffer('${this.escapeJsArg(item.id)}')" class="w-full min-h-[44px] bg-red-950/60 border border-red-500/50 text-red-300 hover:bg-red-900/60 hover:text-white text-xs font-bold uppercase transition-all" title="Retirar del mercado y devolver al taller">
                                🗑️ Retirar Oferta
                            </button>
                        </div>`;
                    } else {
                        btn = `<div class="text-center space-y-1"><span class="block w-full text-center bg-slate-800 text-slate-200 font-bold py-2 text-xs uppercase border border-slate-700 min-h-[44px] flex items-center justify-center">Tu Oferta Activa</span><span class="block text-[10px] text-slate-400 font-sans">Pide a Finanzas retirarla si ya no la vendes</span></div>`;
                    }
                } else if (pendingBuyOrder) {
                    if (pendingBuyOrder.status === 'PENDIENTE_DOCENTE') {
                        btn = `<span class="w-full min-h-[44px] flex items-center justify-center bg-purple-950/60 border border-purple-500/60 text-purple-300 font-bold text-xs uppercase px-2 text-center rounded">⏳ Retenido en Aduana Docente</span>`;
                    } else if (effRole === 'FINANZAS') {
                        btn = isBankrupt
                            ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="w-full min-h-[44px] bg-slate-800 text-slate-400 border border-red-500/40 font-black py-2.5 px-3 text-xs uppercase cursor-not-allowed">🔒 Autorización Bloqueada (Saldo ≤ 0)</button>`
                            : `<button type="button" onclick="ui.approveB2BBuyByFinanzas('${this.escapeJsArg(pendingBuyOrder.id)}')" class="w-full min-h-[44px] bg-mars-yellow text-black font-black py-2.5 px-3 text-xs uppercase shadow-[0_0_12px_rgba(255,204,0,0.4)] hover:bg-white transition-all">[ 🤝 Autorizar Compra B2B (${Number(item.price).toFixed(2)} €v) ]</button>`;
                    } else {
                        btn = `<span class="w-full min-h-[44px] flex items-center justify-center bg-amber-950/60 border border-amber-500/60 text-amber-300 font-bold text-xs uppercase px-2 text-center rounded">⏳ Solicitado a Finanzas</span>`;
                    }
                } else if (canBuy) {
                    btn = isBankrupt
                        ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="w-full min-h-[44px] bg-slate-800 text-slate-400 border border-red-500/40 font-black py-2.5 px-3 text-xs uppercase tracking-wider cursor-not-allowed">🔒 Compra B2B Bloqueada (Saldo ≤ 0)</button>`
                        : `<button type="button" onclick="ui.modalBuyB2B('${this.escapeJsArg(item.id)}')" class="w-full min-h-[44px] bg-mars-yellow/20 text-mars-yellow border border-mars-yellow hover:bg-mars-yellow hover:text-black font-black py-2.5 px-3 text-xs uppercase tracking-wider transition-all">Adquirir B2B</button>`;
                } else if (effRole === 'FINANZAS') {
                    btn = `<span class="block text-center text-slate-400 text-xs uppercase font-bold border border-slate-800 p-2.5 bg-black/40 min-h-[44px] flex items-center justify-center">I+D debe solicitar la compra</span>`;
                } else {
                    btn = '';
                }

                const itemObs = item.obs || item.notes || 'Sin observaciones';
                const offerQty = Math.max(1, Number(item.qty) || 1);
                const offerPrice = Number(item.price) || 0;
                const offerUnitPrice = offerPrice / offerQty;
                const b2cCatMatch = (state.data?.catalog || []).find(c =>
                    (item.itemId && String(c.id) === String(item.itemId)) ||
                    (item.itemName && String(c.name || '').trim().toLowerCase() === String(item.itemName || '').trim().toLowerCase())
                );
                const b2cUnitPrice = b2cCatMatch ? Number(b2cCatMatch.price) : 0;
                const b2cSavingsPct = (b2cUnitPrice > 0 && offerUnitPrice < b2cUnitPrice)
                    ? Math.round(((b2cUnitPrice - offerUnitPrice) / b2cUnitPrice) * 100)
                    : 0;

                return `
                <div class="bg-slate-900 border border-mars-yellow/50 p-4 flex flex-col justify-between hover:border-mars-yellow transition-all">
                    <div>
                        <div class="flex justify-between items-start mb-2 border-b border-slate-800 pb-2 gap-2">
                            <span class="text-mars-yellow font-bold text-xs uppercase bg-mars-yellow/10 px-2 py-0.5 break-words">${this.escapeHTML(item.sellerName)}</span>
                            <div class="text-right shrink-0">
                                <span class="text-mars-green font-mono font-bold text-base block">${offerPrice.toFixed(2)} €v</span>
                                ${offerQty > 1 ? `<span class="text-[11px] text-slate-400 font-mono block">(${offerUnitPrice.toFixed(2)} €v/ud)</span>` : ''}
                            </div>
                        </div>
                        <div class="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                            <h4 class="text-white font-bold text-xs sm:text-sm uppercase break-words">${this.escapeHTML(item.itemName)} (x${offerQty})</h4>
                            ${b2cSavingsPct > 0 ? `<span class="px-1.5 py-0.5 text-[10px] font-mono font-black bg-emerald-950/60 border border-emerald-500/60 text-emerald-300 rounded">-${b2cSavingsPct}% vs B2C</span>` : ''}
                        </div>
                        <p class="text-slate-300 text-xs italic mb-3 min-h-[2.5rem] break-words">"${this.escapeHTML(itemObs)}"</p>
                    </div>
                    ${btn}
                </div>`;
            }).join('') + `</div>`;
        }

        const readOnlyB2BBanner = (!canBuy && !state.user.admin && effRole !== 'FINANZAS')
            ? `<div class="mb-4 px-3 py-2 bg-slate-900/90 border border-slate-700 rounded text-xs text-slate-200 font-sans">🔒 <strong>Modo consulta:</strong> solo el <strong>Dpto. Técnico (o su Auxiliar vinculado)</strong> puede solicitar compras B2B.</div>`
            : '';

        return `
        <div class="terminal-border bg-mars-card p-4 sm:p-6 mb-6 border-t-4 border-t-mars-yellow">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                <div>
                    <h2 class="font-orbitron text-mars-yellow text-base sm:text-lg uppercase tracking-tighter">Mercado Secundario (B2B)</h2>
                    <p class="text-xs text-slate-300 uppercase mt-1">Compra y venta entre startups. Toda transacción requiere validación en la Aduana Docente.</p>
                </div>
                ${canSell ? `<button type="button" onclick="ui.navigate('tech_workshop')" class="min-h-[44px] shrink-0 px-3.5 py-2 bg-mars-yellow/15 border border-mars-yellow text-mars-yellow hover:bg-mars-yellow hover:text-black font-bold text-xs uppercase rounded-sm transition-colors">📦 ¿Vender excedentes? ➔ Ir al Taller</button>` : ''}
            </div>
            ${readOnlyB2BBanner}
            ${offersHtml}
        </div>`;
    },

    _persistCartChange(co) {
        const nowCartTs = Math.max(Date.now(), Number(co.cartUpdatedAt || 0) + 1);
        co.cartUpdatedAt = nowCartTs;
        co.updatedAt = nowCartTs;
        state.saveLocalOnly();
        try { if (typeof this.updateHUD === 'function') this.updateHUD(); } catch (e) {}
        if (typeof state.syncCartAtomic === 'function') {
            state.syncCartAtomic(state.user.coId);
        } else {
            state.save(state.user.coId);
        }
        const compassEl = typeof document !== 'undefined' ? document.getElementById('student-next-step-compass') : null;
        if (compassEl && typeof this.renderNextStepCompass === 'function') {
            compassEl.outerHTML = this.renderNextStepCompass(co);
        }
    },

    addToCart(itemId, qty = 1, fromModal = false) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co || (this.getEffectiveRole(co) !== 'TECNICO' && !state.user?.admin)) return;
        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }

        const itemDef = state.data.catalog.find(i => String(i.id) === String(itemId));
        if(!itemDef) return;
        const addQty = Math.max(1, Math.min(100, parseInt(qty, 10) || 1));
        const effPrice = (typeof gamification !== 'undefined' && gamification.getEffectiveCatalogPrice)
            ? gamification.getEffectiveCatalogPrice(itemDef, state.data?.config, co, co.id)
            : Number(itemDef.price || 0);

        co.cart = co.cart || [];
        const exist = co.cart.find(i => String(i.id) === String(itemId));
        if (exist) {
            exist.qty = Math.min(100, (Number(exist.qty) || 0) + addQty);
            exist.price = effPrice;
        } else {
            co.cart.push({ ...itemDef, price: effPrice, qty: addQty });
        }
        this._persistCartChange(co);
        const cartTotal = co.cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
        const toggleBtn = document.getElementById('btn-cart-toggle');
        if (toggleBtn) toggleBtn.textContent = `🛒 Carrito (${co.cart.length} · ${cartTotal.toFixed(2)} €v)`;
        const addedItem = co.cart.find(i => String(i.id) === String(itemId));
        const catBadge = document.querySelector(`[data-catalog-cart-badge="${itemId}"]`);
        if (catBadge && addedItem) {
            catBadge.textContent = `En carrito: x${addedItem.qty}`;
            catBadge.classList.remove('hidden');
        }
        const minusEl = document.querySelector(`[data-catalog-minus-btn="${itemId}"]`);
        if (minusEl) minusEl.classList.remove('hidden');
        const overBar = document.getElementById('market-cart-over-budget');
        if (overBar && state.getFreeVirtualBalance) {
            const fb = state.getFreeVirtualBalance(co);
            const showOver = cartTotal > 0 && cartTotal > fb;
            overBar.classList.toggle('hidden', !showOver);
            if (showOver) overBar.textContent = `⚠️ Tu carrito (${cartTotal.toFixed(2)} €v) supera el Saldo Libre Real (${fb.toFixed(2)} €v). Ajusta cantidades antes de enviarlo a Finanzas.`;
        }
        if (typeof this.updateBadges === 'function') this.updateBadges();

        if (fromModal) {
            const row = document.querySelector(`[data-cart-item="${itemId}"]`);
            if (row && exist) {
                const qtyEl = row.querySelector('.cart-item-qty');
                if (qtyEl) qtyEl.textContent = String(exist.qty);
                const subtotalEl = row.querySelector('.cart-item-subtotal');
                if (subtotalEl) subtotalEl.textContent = `${(Number(exist.price) * Number(exist.qty)).toFixed(2)} €v`;
                const newTotal = co.cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
                const totalBadge = document.getElementById('cart-total-badge');
                if (totalBadge) totalBadge.textContent = `${newTotal.toFixed(2)} €v`;
                const btnTrans = document.getElementById('btn-transmit-cart');
                if (btnTrans) btnTrans.setAttribute('onclick', `ui.confirmCart(${newTotal})`);
                const freeBalWarn = document.getElementById('cart-free-balance-warning');
                if (freeBalWarn && state.getFreeVirtualBalance) {
                    const freeBal = state.getFreeVirtualBalance(co);
                    freeBalWarn.classList.toggle('hidden', newTotal <= freeBal);
                }
                return;
            }
            if (typeof this.modalCheckout === 'function') {
                this.modalCheckout();
                return;
            }
        }
        this.notify(`Añadido al carrito (+${addQty}): ${itemDef.name}`, 'info');
    },

    deleteFromCart(itemId) {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || (this.getEffectiveRole(co) !== 'TECNICO' && !state.user?.admin)) return;
        co.cart = Array.isArray(co.cart) ? co.cart : [];
        const idx = co.cart.findIndex(i => String(i.id) === String(itemId));
        if (idx === -1) return;
        co.cart.splice(idx, 1);
        this._persistCartChange(co);

        const row = document.querySelector(`[data-cart-item="${itemId}"]`);
        if (row) {
            row.remove();
            const container = document.getElementById('cart-modal-items');
            if (container && co.cart.length === 0) {
                container.innerHTML = "<p class='text-slate-300 text-xs sm:text-sm py-4 text-center'>El carrito de la compra está vacío.</p>";
                const btnTrans = document.getElementById('btn-transmit-cart');
                if (btnTrans) btnTrans.style.display = 'none';
            }
        }
        const newTotal = co.cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
        const totalBadge = document.getElementById('cart-total-badge');
        if (totalBadge) totalBadge.textContent = `${newTotal.toFixed(2)} €v`;
        const marketBtn = document.getElementById('btn-cart-toggle');
        if (marketBtn) marketBtn.textContent = `🛒 Carrito (${co.cart.length} · ${newTotal.toFixed(2)} €v)`;
        const catBadge = document.querySelector(`[data-catalog-cart-badge="${itemId}"]`);
        if (catBadge) {
            catBadge.textContent = 'En carrito: x0';
            catBadge.classList.add('hidden');
        }
        const minusEl = document.querySelector(`[data-catalog-minus-btn="${itemId}"]`);
        if (minusEl) minusEl.classList.add('hidden');
        const overBar = document.getElementById('market-cart-over-budget');
        if (overBar && state.getFreeVirtualBalance) {
            const fb = state.getFreeVirtualBalance(co);
            const showOver = newTotal > 0 && newTotal > fb;
            overBar.classList.toggle('hidden', !showOver);
            if (showOver) overBar.textContent = `⚠️ Tu carrito (${newTotal.toFixed(2)} €v) supera el Saldo Libre Real (${fb.toFixed(2)} €v). Ajusta cantidades antes de enviarlo a Finanzas.`;
        }
        if (typeof this.updateBadges === 'function') this.updateBadges();
        const btnTrans = document.getElementById('btn-transmit-cart');
        if (btnTrans) btnTrans.setAttribute('onclick', `ui.confirmCart(${newTotal})`);
        const freeBalWarn = document.getElementById('cart-free-balance-warning');
        if (freeBalWarn && state.getFreeVirtualBalance) {
            freeBalWarn.classList.toggle('hidden', newTotal <= state.getFreeVirtualBalance(co));
        }
        this.notify("🗑️ Línea eliminada del carrito.", "info");
    },

    removeFromCart(itemId) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co || (this.getEffectiveRole(co) !== 'TECNICO' && !state.user?.admin)) return;
        co.cart = Array.isArray(co.cart) ? co.cart : [];
        const idx = co.cart.findIndex(i => String(i.id) === String(itemId));
        if(idx > -1) {
            const unitPrice = Number(co.cart[idx].price) || 0;
            co.cart[idx].qty--;
            const remainingQty = co.cart[idx].qty;
            if(co.cart[idx].qty <= 0) co.cart.splice(idx, 1);
            this._persistCartChange(co);
            // Localizar la fila en el DOM sin cerrar ni reabrir el modal
            const row = document.querySelector(`[data-cart-item="${itemId}"]`);
            if (row) {
                if (remainingQty <= 0) {
                    row.style.transition = 'all 0.25s ease-out';
                    row.style.opacity = '0';
                    row.style.transform = 'translateX(-20px)';
                    setTimeout(() => {
                        if (Array.isArray(co.cart) && co.cart.some(i => String(i.id) === String(itemId))) {
                            row.style.opacity = '';
                            row.style.transform = '';
                            return;
                        }
                        row.remove();
                        const container = document.getElementById('cart-modal-items');
                        if (container && (!co.cart || co.cart.length === 0)) {
                            container.innerHTML = "<p class='text-slate-300 text-xs sm:text-sm py-4 text-center'>El carrito de la compra está vacío.</p>";
                            const btnTrans = document.getElementById('btn-transmit-cart');
                            if (btnTrans) btnTrans.style.display = 'none';
                        }
                    }, 250);
                } else {
                    const qtyEl = row.querySelector('.cart-item-qty');
                    if (qtyEl) qtyEl.textContent = String(remainingQty);
                    const subtotalEl = row.querySelector('.cart-item-subtotal');
                    if (subtotalEl) subtotalEl.textContent = `${(remainingQty * unitPrice).toFixed(2)} €v`;
                }
            }

            // Actualizar el total general #cart-total-badge de forma atómica
            const newTotal = co.cart.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
            const totalBadge = document.getElementById('cart-total-badge');
            if (totalBadge) {
                totalBadge.textContent = `${newTotal.toFixed(2)} €v`;
            }

            const marketBtn = document.getElementById('btn-cart-toggle');
            if (marketBtn) {
                marketBtn.textContent = `🛒 Carrito (${co.cart.length} · ${newTotal.toFixed(2)} €v)`;
            }
            if (typeof this.updateBadges === 'function') this.updateBadges();
            const catBadge = document.querySelector(`[data-catalog-cart-badge="${itemId}"]`);
            if (catBadge) {
                const rem = Number((co.cart || []).find(c => String(c.id) === String(itemId))?.qty || 0);
                catBadge.textContent = `En carrito: x${rem}`;
                catBadge.classList.toggle('hidden', rem <= 0);
            }
            const minusEl = document.querySelector(`[data-catalog-minus-btn="${itemId}"]`);
            if (minusEl) {
                const rem = Number((co.cart || []).find(c => String(c.id) === String(itemId))?.qty || 0);
                minusEl.classList.toggle('hidden', rem <= 0);
            }
            const overBar = document.getElementById('market-cart-over-budget');
            if (overBar && state.getFreeVirtualBalance) {
                const fb = state.getFreeVirtualBalance(co);
                const showOver = newTotal > 0 && newTotal > fb;
                overBar.classList.toggle('hidden', !showOver);
                if (showOver) overBar.textContent = `⚠️ Tu carrito (${newTotal.toFixed(2)} €v) supera el Saldo Libre Real (${fb.toFixed(2)} €v). Ajusta cantidades antes de enviarlo a Finanzas.`;
            }
            const btnTrans = document.getElementById('btn-transmit-cart');
            if (btnTrans) {
                btnTrans.setAttribute('onclick', `ui.confirmCart(${newTotal})`);
            }
            const freeBalWarn = document.getElementById('cart-free-balance-warning');
            if (freeBalWarn && state.getFreeVirtualBalance) {
                const freeBal = state.getFreeVirtualBalance(co);
                freeBalWarn.classList.toggle('hidden', newTotal <= freeBal);
            }
        }
    },

    validateB2BPrice(inputEl) {
        const btn = document.getElementById('btn-confirm-b2b');
        if (!btn || !inputEl) return;
        const raw = inputEl.value.trim().replace(',', '.');
        const num = parseFloat(raw);
        const isValid = raw !== '' && Number.isFinite(num) && num >= 0.10 && num <= 1000000 && /^\d+(\.\d{1,2})?$/.test(raw);
        btn.disabled = !isValid;
        btn.classList.toggle('opacity-50', !isValid);
        btn.classList.toggle('cursor-not-allowed', !isValid);
    },

    modalPublishB2B(orderId, itemIndex) {
        return this.modalSellB2B(orderId, itemIndex);
    },

    confirmPublishB2B(orderId, itemIndex) {
        return this.confirmSellB2B(orderId, itemIndex);
    },

    modalBuyB2B(offerId) {
        if (!state.user || this.getEffectiveRole() !== 'TECNICO') return;
        const offer = (state.data.b2bMarket || []).find(o => o && String(o.id) === String(offerId));
        if(!offer || (offer.status && offer.status !== 'EN_VENTA')) return;

        const co = state.data.companies[state.user.coId];
        const freeBal = (typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co?.balance || 0);
        if (Number(co?.balance || 0) < Number(offer.price || 0)) return this.notify("Fondos insuficientes para esta operación.", "error");
        const lowFreeWarnHtml = (freeBal < Number(offer.price || 0))
            ? `<div class="p-2.5 bg-amber-950/50 border border-amber-500 text-amber-200 text-xs font-sans mb-3 rounded">⚠️ Aviso: Tu saldo libre real (descontando pedidos ya aprobados en taller) es de <strong>${freeBal.toFixed(2)} €v</strong>. Si Finanzas aprueba esta compra podríais entrar en Números Rojos.</div>`
            : '';

        const html = `
            ${lowFreeWarnHtml}
            <div class="bg-black border border-mars-yellow p-4 text-xs mb-3 space-y-2">
                <div class="flex justify-between border-b border-slate-800 pb-1.5 gap-2">
                    <span class="text-slate-300 uppercase">Vendedor:</span>
                    <span class="text-mars-yellow font-bold uppercase break-words text-right">${this.escapeHTML(offer.sellerName)}</span>
                </div>
                <div class="flex justify-between border-b border-slate-800 pb-1.5 gap-2">
                    <span class="text-slate-300 uppercase">Artículo:</span>
                    <span class="text-white font-bold uppercase break-words text-right">${this.escapeHTML(offer.itemName)} (x${Number(offer.qty)||1})</span>
                </div>
                <div class="flex justify-between items-end pt-2 gap-2">
                    <span class="text-slate-300 uppercase text-xs">Importe a solicitar:</span>
                    <span class="text-mars-yellow font-mono font-bold text-lg">${Number(offer.price).toFixed(2)} €v</span>
                </div>
            </div>
            ${offer.driveUrl ? `
            <div class="mb-3">
                <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(offer.driveUrl) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/50">
                    <span>📄 Ver Ficha Técnica / Excedentes del Vendedor en Docs ↗</span>
                </a>
            </div>` : ''}
            <div class="space-y-1.5 mb-3 bg-slate-900/90 border border-mars-cyan/40 p-3 rounded">
                <label for="b2b-buy-drive-url" class="text-xs text-mars-cyan font-bold uppercase block">
                    Informe Técnico de Especificación (Google Drive / Docs) *
                </label>
                <div class="mb-2">
                    ${this.renderDocTemplateBtn ? this.renderDocTemplateBtn('DOC_9_ORDEN_ADQUISICION', '📄 Plantilla Orden Adquisición (Vista previa)') : ''}
                </div>
                ${(() => {
                    const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('b2b-buy-drive-url', 'b2b-buy-perm-check') : { btn: '', checkbox: '' };
                    return `
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="url" id="b2b-buy-drive-url" required placeholder="https://docs.google.com/document/d/... o https://drive.google.com/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="flex-1 bg-slate-900 border border-mars-border p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan font-mono min-h-[44px]">
                        ${dt.btn || ''}
                    </div>
                    <div class="mt-2">${dt.checkbox || ''}</div>`;
                })()}
                <p class="text-xs text-slate-400">La justificación de la compra debe alojarse en Google Docs con acceso <strong>«Fomento centros de enseñanza (Lector)»</strong> para Finanzas y la Aduana Docente.</p>
            </div>
            <div class="bg-amber-950/40 border border-amber-500/50 p-3 rounded text-xs text-amber-200 mb-2 space-y-1">
                <p class="font-bold uppercase tracking-wide">⚠️ Circuito Regulatorio B2B:</p>
                <p>1. <strong>Técnico Solicita:</strong> Adjunta tu informe DOC_9.<br>2. <strong>Finanzas Autoriza:</strong> Bloquea la pieza en Aduana y retiene saldo.<br>3. <strong>Docente en Aduana:</strong> Valida la compraventa.<br>4. <strong>Logística/Taller:</strong> Recibe el material físico.</p>
            </div>
        `;
        const actions = `<button type="button" onclick="ui.confirmBuyB2B('${this.escapeJsArg(offerId)}')" class="min-h-[44px] bg-mars-yellow text-black px-6 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-white transition-all w-full sm:w-auto">[ 🤝 Solicitar Compra B2B a Finanzas ]</button>`;
        this.showModal("Solicitar Compra B2B a Finanzas", html, actions);
    },

    async confirmBuyB2B(offerId) {
        if (!state.user || this.getEffectiveRole() !== 'TECNICO') return;
        const offer = state.data.b2bMarket.find(o => o.id === offerId);
        if(!offer || (offer.status && offer.status !== 'EN_VENTA')) {
            this.closeModal();
            this.render();
            return this.notify("Esta oferta ya no está disponible en el mercado secundario.", "warning");
        }

        if (offer.sellerCoId === state.user.coId) {
            this.closeModal();
            return this.notify("No puedes adquirir un artículo puesto en venta por tu propia empresa.", "warning");
        }

        const elDrive = document.getElementById('b2b-buy-drive-url');
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('b2b-buy-perm-check')) return;
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elDrive ? elDrive.value : '', elDrive, { required: true, label: 'la Orden de Adquisición (DOC_9)' })
            : { valid: Boolean(elDrive && this.cleanInput(elDrive.value).trim()), url: elDrive ? this.cleanInput(elDrive.value).trim() : '' };
        if (!urlCheck.valid) return;
        const driveUrl = urlCheck.url;
        if (this.acquireActionLock && !this.acquireActionLock('buy-b2b-' + offerId, 1500)) return;

        const co = state.data.companies[state.user.coId];
        if (!co) return;
        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }
        const offerPrice = Number(offer.price) || 0;
        const freeBal = typeof state.getFreeVirtualBalance === 'function' ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        if (Number(co.balance || 0) < offerPrice || freeBal < offerPrice) {
            return this.notify(`Saldo libre insuficiente (${freeBal.toFixed(2)} €v libres) para solicitar esta compra B2B de ${offerPrice.toFixed(2)} €v.`, "error");
        }

        // Comprobar si ya hay una solicitud pendiente de Finanzas para esta misma oferta
        co.orders = co.orders || [];
        const existingReq = co.orders.find(o => o.offerId === offerId && (o.status === 'PENDIENTE_FINANZAS' || o.status === 'PENDIENTE_DOCENTE'));
        if (existingReq) {
            this.closeModal();
            return this.notify("Ya has solicitado la compra de esta pieza a tu Departamento Financiero. Está pendiente de trámite.", "warning");
        }

        if (typeof state.executeB2BAction === 'function') {
            const res = await state.executeB2BAction('REQUEST_B2B_PURCHASE', {
                offerId: String(offer.id),
                driveUrl
            });
            if (!res || !res.ok) {
                this.render();
                return this.notify(`❌ ${res?.error || 'No se pudo enviar la solicitud B2B al servidor.'}`, "error");
            }
            const createdOrderId = res.data?.orderId || 'B2B';
            this.closeModal();
            this.render();
            this.notify(`✅ Orden #${createdOrderId} enviada a Finanzas con DOC_9. La pieza sigue en el mercado hasta que Finanzas la autorice.`, "success");
            return;
        }

        const now = Date.now();
        let maxB2b = 0;
        (co.orders || []).forEach(o => {
            const m = String(o?.id || '').match(/^B2B-(\d+)$/);
            if (m) maxB2b = Math.max(maxB2b, parseInt(m[1], 10));
        });
        const orderNum = `B2B-${String(maxB2b + 1).padStart(3, '0')}`;
        const offerQty = Math.max(1, Number(offer.qty) || 1);
        const newOrder = {
            id: orderNum,
            type: 'B2B_BUY_REQUEST',
            offerId: offer.id,
            sellerCoId: offer.sellerCoId,
            sellerName: offer.sellerName,
            sellerDriveUrl: offer.driveUrl || '',
            driveUrl: driveUrl,
            items: [{
                name: `[B2B] ${offer.itemName}`,
                qty: offerQty,
                price: Math.round(((offerPrice / offerQty) + Number.EPSILON) * 1e6) / 1e6,
                lineTotal: offerPrice,
                category: offer.category || 'Componente'
            }],
            total: offerPrice,
            status: 'PENDIENTE_FINANZAS',
            date: new Date().toLocaleDateString(),
            timestamp: now
        };

        const prevUpdatedAt = co.updatedAt;
        co.orders.unshift(newOrder);
        co.updatedAt = now;
        state.saveLocalOnly();

        const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (ok === false) {
            co.orders = co.orders.filter(o => o.id !== orderNum);
            co.updatedAt = prevUpdatedAt;
            state.saveLocalOnly();
            return this.notify("❌ No se pudo enviar la solicitud B2B al servidor. Revisa tu conexión e inténtalo de nuevo.", "error");
        }

        ui.pushNotification(state.user.coId, 'FINANZAS', `🤝 Técnico ha solicitado adquirir la pieza B2B "${offer.itemName}" (${Number(offer.price).toFixed(2)} €v, Orden #${orderNum}). Autoriza antes de que otra empresa la compre.`, 'warning', { view: 'finance' });
        state.save(state.user.coId);

        this.closeModal();
        this.render();
        this.notify(`✅ Orden #${orderNum} enviada a Finanzas con DOC_9. La pieza sigue en el mercado hasta que Finanzas la autorice.`, "success");
    }
});
