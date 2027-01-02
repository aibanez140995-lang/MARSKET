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
        return cat.includes('reactivo')
            || cat.includes('propuls')
            || /\b(g|gr|gramos?|10\s*g)\b/i.test(unit)
            || ['gramo', '10 g', '10g', 'metro', '10 ml', 'ml', 'cm', 'decímetro', 'decimetro', 'uso'].some(u => unit.includes(u));
    },

    setCatalogCategory(cat) {
        this.catalogCategoryFilter = cat;
        this.render();
    },

    updateCartToggleLabel(count, total, co = null) {
        const safeCount = Math.max(0, Number(count) || 0);
        const safeTotal = Number(total) || 0;
        const toggleBtn = document.getElementById('btn-cart-toggle');
        if (toggleBtn) {
            const cartIco = typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : '';
            toggleBtn.innerHTML = `<span class="sm:hidden inline-flex items-center gap-1">${cartIco}<span>${safeCount} (${safeTotal.toFixed(0)}€)</span></span><span class="hidden sm:inline-flex items-center gap-1">${cartIco}<span>Carrito (${safeCount} · ${safeTotal.toFixed(2)} €v)</span></span>`;
        }
        const draftBanner = document.getElementById('market-cart-draft-banner');
        if (draftBanner) {
            const targetCo = co || ((!state.user?.admin && state.user?.coId) ? state.data?.companies?.[state.user.coId] : null);
            const canBuyNow = this.getEffectiveRole(targetCo) === 'TECNICO' && !state.user?.admin;
            const showDraft = Boolean(canBuyNow && safeCount > 0);
            draftBanner.classList.toggle('hidden', !showDraft);
            const draftTxt = document.getElementById('market-cart-draft-text');
            if (draftTxt) {
                draftTxt.textContent = `📝 Tienes ${safeCount} partida(s) en borrador (${safeTotal.toFixed(2)} €v, sin cobro todavía)`;
            }
        }
    },

    setMarketTab(tab) {
        const up = String(tab || 'B2C').toUpperCase();
        if (up === 'B2B') {
            this.marketTab = 'B2C';
            const hasActiveB2B = (state.data?.b2bMarket || []).some(o => o && (!o.status || o.status === 'EN_VENTA'));
            this.catalogCategoryFilter = hasActiveB2B ? '__B2B__' : 'ALL';
            if (!hasActiveB2B && typeof this.notify === 'function') {
                this.notify("Ahora mismo no hay lotes de 2.ª mano en venta. Mostrando el Catálogo Oficial.", "info");
            }
        } else {
            this.marketTab = up;
        }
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
        <div class="sticky sticky-below-hud z-20 mb-2 bg-[#07090E]/95 backdrop-blur border border-mars-cyan/40 px-2 py-1.5 sm:px-3 sm:py-2 rounded-sm flex items-center justify-between gap-2 shadow-md">
            <div class="flex items-center gap-1.5 min-w-0 text-[11px] sm:text-xs font-mono">
                <span class="px-2 py-1 rounded-sm border whitespace-nowrap tabular-nums ${freeBalMkt <= 0 ? 'bg-red-950/70 border-red-500 text-red-300 font-bold' : 'bg-mars-green/10 border-mars-green/40 text-mars-green font-bold'}">
                    <span class="hidden sm:inline">Saldo: </span>${freeBalMkt.toFixed(2)} €v
                </span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
                ${canBuy ? `
                <button type="button" id="btn-cart-toggle" onclick="ui.modalCheckout()" class="min-h-[44px] bg-mars-cyan text-black px-2.5 sm:px-3.5 py-1.5 font-black uppercase text-[11px] sm:text-xs rounded-sm shadow-[0_0_12px_rgba(0,240,255,0.35)] hover:bg-white transition-all whitespace-nowrap">
                    <span class="sm:hidden inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''}<span>${cartArrMkt.length} (${cartTotalEurV.toFixed(0)}€)</span></span><span class="hidden sm:inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''}<span>Carrito (${cartArrMkt.length} · ${cartTotalEurV.toFixed(2)} €v)</span></span>
                </button>` : `
                <button type="button" onclick="ui.navigate('orders')" class="min-h-[44px] inline-flex items-center gap-1 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black px-2.5 sm:px-3 py-1.5 font-bold uppercase text-[11px] sm:text-xs rounded-sm transition-all whitespace-nowrap">
                    ${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''}<span>Mis Órdenes (${pendingOrdersMktCount})</span>
                </button>`}
            </div>
        </div>
        <div id="market-cart-draft-banner" class="${(canBuy && cartArrMkt.length > 0) ? '' : 'hidden '}mb-2 w-full bg-cyan-950/50 border border-mars-cyan/60 px-3 py-2 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-sans">
            <span id="market-cart-draft-text" class="text-cyan-100 font-semibold">Tienes ${cartArrMkt.length} partida(s) en borrador (${cartTotalEurV.toFixed(2)} €v, sin cobro todavía)</span>
            <button type="button" onclick="ui.modalCheckout()" class="min-h-[44px] inline-flex items-center justify-center gap-1 shrink-0 px-3.5 py-1.5 bg-mars-cyan text-black hover:bg-white font-black uppercase text-xs rounded transition-colors whitespace-nowrap">${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''} Enviar a Finanzas ➔</button>
        </div>
        <div id="market-cart-over-budget" class="${(canBuy && cartTotalEurV > 0 && cartTotalEurV > freeBalMkt) ? '' : 'hidden '}mb-2 w-full text-xs font-sans text-amber-200 bg-amber-950/50 border border-amber-500/50 px-3 py-2 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span id="market-cart-over-budget-text" class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Tu carrito (${cartTotalEurV.toFixed(2)} €v) supera el Saldo Libre Real (${freeBalMkt.toFixed(2)} €v). Ajusta cantidades antes de enviarlo a Finanzas.</span></span>
            <div class="flex flex-wrap gap-1.5 shrink-0">
                <button type="button" onclick="ui.navigate('contracts', { subTab: 'contracts' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-amber-400 text-black hover:bg-white font-black uppercase text-[11px] rounded">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Contratos</button>
                <button type="button" onclick="ui.navigate('orders')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-[11px] rounded">${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''} Ver pedidos</button>
            </div>
        </div>
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2 flex-wrap" title="Precio ajustado automáticamente según la cotización de la energía">
                ${brentPillMkt}
                ${freeBalMkt <= 0 ? `<button type="button" onclick="ui.navigate('contracts', { subTab: 'contracts' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-amber-400 text-black font-black uppercase text-[11px] rounded-sm hover:bg-white transition-colors">${typeof marsIcon === 'function' ? marsIcon('lightbulb', 'w-4 h-4 shrink-0') : ''} Conseguir fondos ➔</button>` : ''}
            </div>
            ${canBuy ? `
            <button type="button" onclick="ui.navigate('orders')" class="min-h-[44px] bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black px-3 py-1.5 font-bold uppercase text-xs rounded-sm transition-all whitespace-nowrap inline-flex items-center gap-1.5">
                ${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''}<span>Mis Órdenes (${pendingOrdersMktCount})</span>
            </button>` : ''}
        </div>` : '';

        const myHistSpec = Array.isArray(co?.specialItemRequests) ? co.specialItemRequests : [];
        const legSpec = co ? (state.data?.pendingCustom || []).filter(p => p && p.company === co.id && !myHistSpec.some(m => m.id === p.id)) : [];
        const specialCountMkt = myHistSpec.length + legSpec.length;
        const returnedSpecialMkt = myHistSpec.filter(i => i && (i.status === 'DEVUELTO_CEO' || i.status === 'RECHAZADO_CEO')).length;

        const hasReceivedPiecesMkt = Boolean(co && Array.isArray(co.orders) && co.orders.some(o => o && o.type !== 'MARKETING' && (o.status === 'EJECUTADO' || o.partialExecuted || (Array.isArray(o.items) && o.items.some(it => it && it.executed)))));
        const auxMktPillHtml = (this.current !== 'engineering' && typeof this.renderAuxParityPill === 'function')
            ? this.renderAuxParityPill(co)
            : '';
        let tabsHtml = `
        ${auxMktPillHtml}
        ${(this.marketTab !== 'SPECIAL' || cartArrMkt.length > 0) ? stickyMarketBarHtml : ''}
        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6 border-b border-mars-border pb-3">
            <div role="tablist" aria-label="Mercados de suministro" class="grid ${co ? 'grid-cols-2' : 'grid-cols-1'} sm:flex sm:flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto">
                <button type="button" role="tab" aria-selected="${this.marketTab==='B2C'}" onclick="ui.setMarketTab('B2C')" class="min-h-[44px] px-3 sm:px-4 py-2 text-[11px] sm:text-xs font-bold uppercase transition-colors inline-flex items-center justify-center gap-1 text-center leading-tight ${this.marketTab==='B2C'?'bg-mars-cyan text-black font-black shadow-[0_0_10px_rgba(0,240,255,0.4)]':'bg-slate-900 text-slate-200 hover:text-white border border-slate-700'}"><span class="sm:hidden inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''} Catálogo</span><span class="hidden sm:inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''} Catálogo (Oficial y 2.ª mano)</span></button>
                ${co ? `<button type="button" role="tab" aria-selected="${this.marketTab==='SPECIAL'}" onclick="ui.setMarketTab('SPECIAL')" class="min-h-[44px] px-3 sm:px-4 py-2 text-[11px] sm:text-xs font-bold uppercase transition-colors inline-flex items-center justify-center gap-1 text-center leading-tight ${this.marketTab==='SPECIAL'?'bg-mars-cyan text-black font-black shadow-[0_0_10px_rgba(0,240,255,0.4)]':(returnedSpecialMkt > 0 ? 'bg-amber-950/60 text-amber-300 border border-amber-400' : 'bg-slate-900 text-slate-200 hover:text-white border border-slate-700')}"><span class="sm:hidden inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''} I+D${specialCountMkt > 0 ? ` (${specialCountMkt})` : ''}</span><span class="hidden sm:inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''} Especiales I+D${specialCountMkt > 0 ? ` (${specialCountMkt})` : ''}</span></button>` : ''}
            </div>
            ${(canBuy && hasReceivedPiecesMkt) ? `
            <div class="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <button type="button" onclick="ui.navigate('tech_workshop', { workshopTab: 'pieces' })" class="min-h-[44px] bg-mars-yellow/15 border border-mars-yellow text-mars-yellow hover:bg-mars-yellow hover:text-black px-3.5 py-2 font-bold uppercase text-xs tracking-wider transition-all whitespace-nowrap flex items-center justify-center gap-1.5">
                    <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('package', 'w-4 h-4 shrink-0') : ''}<span>Vender sobras → Taller</span></span>
                </button>
            </div>` : ''}
        </div>`;
        wrapper.innerHTML = tabsHtml;

        const content = document.createElement('div');
        if (this.marketTab === 'SPECIAL' && co && typeof this.renderSpecialItemsPanelHtml === 'function') {
            content.innerHTML = this.renderSpecialItemsPanelHtml(co);
        } else {
            if (this.marketTab === 'B2B') this.marketTab = 'B2C';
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

        const activeB2BOffers = (state.data.b2bMarket || []).filter(o => o && (!o.status || o.status === 'EN_VENTA'));
        const offersByCatalogId = new Map();
        const orphanB2BOffers = [];
        activeB2BOffers.forEach(off => {
            const match = typeof this.findCatalogMatchForB2B === 'function'
                ? this.findCatalogMatchForB2B(off.itemName, off.itemId, visibleItems)
                : null;
            if (match) {
                const k = String(match.id);
                if (!offersByCatalogId.has(k)) offersByCatalogId.set(k, []);
                offersByCatalogId.get(k).push(off);
            } else {
                orphanB2BOffers.push(off);
            }
        });

        let categories = [...new Set(visibleItems.map(i => i.category))];
        let activeCat = this.catalogCategoryFilter || 'ALL';
        if (activeCat === '__B2B__' && activeB2BOffers.length === 0) {
            activeCat = 'ALL';
            this.catalogCategoryFilter = 'ALL';
        }
        const isB2BFilter = activeCat === '__B2B__';
        const filteredCategories = (activeCat === 'ALL' || isB2BFilter) ? categories : categories.filter(c => c === activeCat);

        const b2bFilterPillHtml = activeB2BOffers.length > 0 ? `
            <button type="button" onclick="ui.setCatalogCategory('__B2B__')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 font-bold uppercase transition-all rounded-sm leading-tight text-left inline-flex items-center gap-1 ${isB2BFilter ? 'bg-mars-yellow text-black font-black shadow-[0_0_10px_rgba(255,204,0,0.45)]' : 'bg-amber-950/60 text-mars-yellow hover:bg-mars-yellow hover:text-black border border-mars-yellow/60'}">
                ${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-3.5 h-3.5 shrink-0') : ''}<span>Con 2.ª mano (${activeB2BOffers.length})</span>
            </button>` : '';

        const pillsHtml = `
        <div class="flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible items-center gap-1.5 sm:gap-2 pb-1 sm:pb-0 mb-4 text-[11px] sm:text-xs" role="tablist" aria-label="Filtrar por categoría">
            <button type="button" onclick="ui.setCatalogCategory('ALL')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 font-bold uppercase transition-all rounded-sm leading-tight text-left inline-flex items-center gap-1 ${activeCat === 'ALL' ? 'bg-mars-cyan text-black font-black shadow-[0_0_10px_rgba(0,240,255,0.4)]' : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700'}">
                ${typeof marsIcon === 'function' ? marsIcon('star', 'w-3.5 h-3.5 shrink-0') : ''}<span>Todas (${visibleItems.length})</span>
            </button>
            ${b2bFilterPillHtml}
            ${categories.map(cat => {
                const count = visibleItems.filter(i => i.category === cat).length;
                const isSelected = activeCat === cat;
                return `
                <button type="button" onclick="ui.setCatalogCategory('${this.escapeJsArg(cat)}')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 font-bold uppercase transition-all rounded-sm leading-tight text-left ${isSelected ? 'bg-mars-cyan text-black font-black shadow-[0_0_10px_rgba(0,240,255,0.4)]' : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-700'}">
                    ${this.escapeHTML(cat)} (${count})
                </button>
                `;
            }).join('')}
        </div>`;

        const orphanB2BHtml = (orphanB2BOffers.length > 0 && (activeCat === 'ALL' || isB2BFilter)) ? `
        <div class="catalog-group mb-6">
            <h3 class="font-orbitron text-mars-yellow text-xs sm:text-sm uppercase border-b border-mars-yellow/40 pb-1.5 mb-3 font-bold flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-4 h-4 shrink-0') : ''}<span>Piezas Especiales de 2.ª mano (${orphanB2BOffers.length})</span></h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                ${orphanB2BOffers.map(off => {
                    const offQty = Math.max(1, Number(off.qty) || 1);
                    const offPrice = Number(off.price) || 0;
                    const offUnit = offPrice / offQty;
                    const effRoleOrph = this.getEffectiveRole(co);
                    const offAction = this._renderB2BOfferActionHtml(off, co, effRoleOrph, isBankrupt);
                    return `
                    <div class="catalog-item bg-slate-900 border border-mars-yellow/50 p-4 flex flex-col justify-between hover:border-mars-yellow transition-colors h-full" data-search="${this.escapeHTML((off.itemName + ' ' + off.sellerName + ' ' + (off.category || '') + ' 2 mano b2b').toLowerCase())}">
                        <div>
                            <div class="flex justify-between items-start mb-2 border-b border-slate-800 pb-2 gap-2">
                                <span class="text-mars-yellow font-bold text-xs uppercase bg-mars-yellow/10 px-2 py-0.5 break-words">${this.escapeHTML(off.sellerName)}</span>
                                <div class="text-right shrink-0">
                                    <span class="text-mars-green font-mono font-bold text-sm block">${offPrice.toFixed(2)} €v</span>
                                    ${offQty > 1 ? `<span class="text-[11px] text-slate-400 font-mono block">(${offUnit.toFixed(2)} €v/ud)</span>` : ''}
                                </div>
                            </div>
                            <h4 class="text-white font-bold text-xs sm:text-sm uppercase mb-1.5 leading-snug break-words">${this.escapeHTML(off.itemName)} (x${offQty})</h4>
                            <p class="text-[11px] text-slate-300 font-sans mb-3">Motivo: ${this.escapeHTML(off.sellReason || off.obs || 'Excedente de taller')}</p>
                        </div>
                        ${offAction}
                    </div>`;
                }).join('')}
            </div>
        </div>` : '';

        const catGroups = filteredCategories.map(cat => {
            let items = visibleItems.filter(i => i.category === cat);
            if (isB2BFilter) {
                items = items.filter(i => (offersByCatalogId.get(String(i.id)) || []).length > 0);
            }
            if (items.length === 0) return '';
            const itemsHtml = items.map(item => {
                const isConsumable = this.isConsumableCatalogItem ? this.isConsumableCatalogItem(item) : false;
                const inCartQty = Number((co?.cart || []).find(c => String(c.id) === String(item.id))?.qty || 0);
                const minusBtn = `<button type="button" data-catalog-minus-btn="${this.escapeHTML(item.id)}" onclick="ui.removeFromCart('${this.escapeJsArg(item.id)}')" aria-label="Quitar 1 de ${this.escapeAttr(item.name)}" class="${inCartQty > 0 ? '' : 'hidden '}min-h-[44px] min-w-[44px] bg-slate-900 text-slate-200 border border-slate-700 hover:border-mars-cyan hover:text-white font-black py-2 px-2.5 text-xs font-mono transition-all rounded-sm">-1</button>`;
                let actionBtn = canBuy 
                    ? (isBankrupt
                        ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="w-full min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 text-slate-400 border border-red-500/40 cursor-not-allowed font-black py-2 px-3 text-xs uppercase tracking-wider">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado Saldo ≤ 0</button>`
                        : (isConsumable
                            ? `<div class="flex gap-1.5 w-full">
                                ${minusBtn}
                                <button type="button" onclick="ui.addToCart('${this.escapeJsArg(item.id)}', 1)" class="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black hover:bg-white font-black py-2 px-2 text-xs uppercase tracking-wider transition-all rounded-sm">${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''} +1</button>
                                <button type="button" onclick="ui.addToCart('${this.escapeJsArg(item.id)}', 5)" aria-label="Añadir 5 de ${this.escapeAttr(item.name)}" class="min-h-[44px] min-w-[44px] bg-slate-900 text-slate-200 border border-slate-700 hover:border-mars-cyan hover:text-white font-black py-2 px-2.5 text-xs font-mono transition-all rounded-sm">+5</button>
                                <button type="button" onclick="ui.addToCart('${this.escapeJsArg(item.id)}', 10)" aria-label="Añadir 10 de ${this.escapeAttr(item.name)}" class="min-h-[44px] min-w-[44px] bg-slate-900 text-slate-200 border border-slate-700 hover:border-mars-cyan hover:text-white font-black py-2 px-2.5 text-xs font-mono transition-all rounded-sm">+10</button>
                               </div>`
                            : `<div class="flex gap-1.5 w-full">
                                ${minusBtn}
                                <button type="button" onclick="ui.addToCart('${this.escapeJsArg(item.id)}')" class="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black hover:bg-white font-black py-2 px-3 text-xs uppercase tracking-wider transition-all rounded-sm">${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''} Añadir al Carrito</button>
                               </div>`)) 
                    : (isDocente ? `<span class="block text-center text-slate-300 text-xs uppercase font-bold py-2 border border-slate-800 bg-black/40">Modo Supervisión</span>` : '');

                const hasCatImg = Boolean(item.imageUrl && /^(https?:\/\/|data:image\/|\/api\/media\/)/i.test(item.imageUrl));
                const catImgSrc = hasCatImg ? (this.getNewsImageSrc ? this.getNewsImageSrc(item.imageUrl) : item.imageUrl) : '';
                const baseCatPrice = Number(item.price) || 0;
                const effCatPrice = (typeof gamification !== 'undefined' && gamification.getEffectiveCatalogPrice)
                    ? gamification.getEffectiveCatalogPrice(item, state.data?.config, co, co?.id || '')
                    : baseCatPrice;
                const priceChangedByBrent = Math.abs(effCatPrice - baseCatPrice) >= 0.01;

                const itemOffers = offersByCatalogId.get(String(item.id)) || [];
                const myOffers = (!state.user?.admin && co?.id) ? itemOffers.filter(o => o.sellerCoId === co.id) : [];
                const otherOffers = (!state.user?.admin && co?.id) ? itemOffers.filter(o => o.sellerCoId !== co.id) : itemOffers;
                let b2bStripHtml = '';
                if (otherOffers.length > 0) {
                    const minUnit = Math.min(...otherOffers.map(o => (Number(o.price) || 0) / Math.max(1, Number(o.qty) || 1)));
                    const savePct = (effCatPrice > 0 && minUnit < effCatPrice) ? Math.round(((effCatPrice - minUnit) / effCatPrice) * 100) : 0;
                    const saveTxt = savePct > 0 ? ` (-${savePct}%)` : '';
                    const ownNote = myOffers.length > 0 ? ' · + tu anuncio' : '';
                    b2bStripHtml = `
                    <button type="button" onclick="ui.modalCatalogB2BOffers('${this.escapeJsArg(item.id)}')" class="mt-2 w-full min-h-[44px] px-2.5 py-2 bg-amber-950/50 border border-mars-yellow/60 text-mars-yellow hover:bg-mars-yellow hover:text-black text-[11px] font-bold rounded-sm transition-colors flex items-center justify-between gap-1.5 text-left">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}<span>2.ª mano (${otherOffers.length}) · desde ${minUnit.toFixed(2).replace('.', ',')} €v/ud${saveTxt}${ownNote}</span></span>
                        <span class="shrink-0 font-black">▸</span>
                    </button>`;
                } else if (myOffers.length > 0) {
                    b2bStripHtml = `
                    <button type="button" onclick="ui.modalCatalogB2BOffers('${this.escapeJsArg(item.id)}')" class="mt-2 w-full min-h-[44px] px-2.5 py-2 bg-slate-800/80 border border-slate-600 text-slate-200 hover:border-mars-yellow text-[11px] font-bold rounded-sm transition-colors flex items-center justify-between gap-1.5 text-left">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('tag', 'w-4 h-4 shrink-0') : ''}<span>Tu anuncio en venta (${myOffers.length})</span></span>
                        <span class="shrink-0">▸</span>
                    </button>`;
                }

                const isIdItemSearch = (typeof gamification !== 'undefined' && typeof gamification.isCustomOrIdCatalogItem === 'function' && gamification.isCustomOrIdCatalogItem(item))
                    || Boolean(item.exclusiveFor) || Boolean(item.isCustom) || Boolean(item.isSpecial)
                    || String(item.id || '').toUpperCase().startsWith('CUST-');
                const dataSearchStr = ((item.name || '') + ' ' + (item.id || '') + ' ' + (item.category || '') + ' ' + (item.origin || '') + (isIdItemSearch ? ' [esp] i+d especial externo' : '')).toLowerCase();
                return `
                <div class="catalog-item bg-slate-900 border border-slate-700 p-4 hover:border-mars-cyan/60 transition-colors h-full flex flex-col justify-between" data-search="${this.escapeHTML(dataSearchStr)}">
                    <div>
                        <div class="flex justify-between items-start mb-2 border-b border-slate-800 pb-2 gap-2">
                            <h4 class="text-white font-bold text-xs sm:text-sm uppercase leading-snug break-words min-w-0 flex-1">${this.escapeHTML(item.name)}</h4>
                            <div class="text-right shrink-0">
                                ${priceChangedByBrent ? `<span class="text-[11px] font-mono text-amber-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('fuel', 'w-4 h-4 shrink-0') : ''}<span>Brent · <span class="text-slate-400 line-through">${baseCatPrice.toFixed(2)} €v</span></span></span>` : ''}
                                <span class="text-mars-green font-mono font-bold text-sm whitespace-nowrap">${effCatPrice.toFixed(2)} €v</span>
                            </div>
                        </div>
                        <span data-catalog-cart-badge="${this.escapeHTML(item.id)}" class="${inCartQty > 0 ? '' : 'hidden '}inline-block mb-2 px-2 py-0.5 text-[11px] font-mono font-black bg-mars-cyan/20 border border-mars-cyan text-mars-cyan rounded">En carrito: x${inCartQty}</span>
                        ${hasCatImg ? `
                            <div class="w-full h-28 bg-white/95 p-1.5 border border-slate-700 mb-2.5 overflow-hidden flex items-center justify-center rounded-sm">
                                <img src="${this.escapeAttr(catImgSrc)}" alt="${this.escapeAttr(item.name)}" loading="lazy" role="button" tabindex="0" aria-label="Ampliar imagen de ${this.escapeAttr(item.name)}" onclick="ui.modalViewNewsImage('${this.escapeJsArg(catImgSrc)}', '${this.escapeJsArg(item.name)}')" class="w-full h-full object-contain cursor-pointer hover:scale-105 transition-transform">
                            </div>
                        ` : ''}
                        <div class="flex flex-wrap justify-between gap-1 text-xs text-slate-300 uppercase mb-3">
                            <span>Medida: <span class="text-white font-bold">${this.escapeHTML(item.unit)}</span></span>
                            <span>Origen: <span class="text-white font-bold">${this.escapeHTML(item.origin || '--')}</span></span>
                        </div>
                        <div class="text-[11px] font-mono text-slate-400 mb-2">Ref: ${this.escapeHTML(item.id)}</div>
                    </div>
                    <div>
                        ${actionBtn}
                        ${b2bStripHtml}
                    </div>
                </div>`;
            }).join('');
            
            return `
            <div class="catalog-group mb-6">
                <h3 class="font-orbitron text-mars-cyan text-xs sm:text-sm uppercase border-b border-mars-cyan/40 pb-1.5 mb-3 font-bold">${this.escapeHTML(cat)}</h3>
                <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">${itemsHtml}</div>
            </div>`;
        }).join('');

        let groupsHtml = (isB2BFilter ? (orphanB2BHtml + catGroups) : (catGroups + orphanB2BHtml));
        if (!groupsHtml.trim()) {
            groupsHtml = `<div class="terminal-border bg-slate-950 p-6 my-4 text-center border-dashed border-mars-cyan/40">
                <p class="text-xs text-slate-300 uppercase">No hay artículos disponibles en esta categoría.</p>
                <p class="text-[11px] text-slate-400 mt-1">¿No encuentras lo que buscas? Puedes solicitar materiales especiales de I+D fuera de catálogo.</p>
                <div class="flex justify-center gap-2 mt-3 flex-wrap">
                    <button type="button" onclick="ui.setCatalogCategory('ALL')" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black font-bold text-xs uppercase">Ver Todas las Categorías</button>
                    ${canBuy ? (isBankrupt
                        ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 bg-slate-800 border border-red-500/40 text-slate-400 font-bold text-xs uppercase cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} I+D Bloqueado (Saldo ≤ 0 €v)</button>`
                        : `<button type="button" onclick="ui.modalSpecialItem()" class="min-h-[44px] px-4 py-2 bg-mars-magenta text-white font-bold text-xs uppercase hover:bg-white hover:text-mars-magenta transition-all shadow-[0_0_10px_rgba(255,0,85,0.3)]">+ Solicitar Material I+D</button>`) : ''}
                </div>
               </div>`;
        }

        const readOnlyBannerHtml = (!canBuy && !isDocente)
            ? (() => {
                const effRoleRo = this.getEffectiveRole(co);
                const pendingFinTotalRo = co
                    ? ((co.orders || []).filter(o => o && o.status === 'PENDIENTE_FINANZAS').length
                        + (state.data?.b2bMarket || []).filter(o => o && o.sellerCoId === co.id && o.status === 'PENDIENTE_FINANZAS').length
                        + (co.marketingCampaigns || []).filter(c => c && c.status === 'PENDIENTE_FINANZAS').length)
                    : 0;
                const draftCartRo = Array.isArray(co?.cart) ? co.cart.length : 0;
                const finShortcutBtn = (effRoleRo === 'FINANZAS' && pendingFinTotalRo > 0)
                    ? `<button type="button" onclick="ui.navigate('finance', { subTab: 'approve', anchorId: 'finance-pending-inbox' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 shrink-0 px-3.5 py-1.5 bg-mars-yellow text-black hover:bg-white font-black uppercase text-xs rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''} Ir a Finanzas a aprobar (${pendingFinTotalRo}) ➔</button>`
                    : '';
                const draftNoteRo = draftCartRo > 0
                    ? `<span class="text-cyan-200 mt-1 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-3.5 h-3.5 shrink-0') : ''}<span>I+D tiene <strong>${draftCartRo} partida(s) en borrador</strong> en el carrito sin enviar todavía.</span></span>`
                    : '';
                return `<div class="mb-3 px-3 py-2 bg-slate-900/90 border border-slate-700 rounded text-xs text-slate-200 font-sans flex flex-col sm:flex-row sm:items-center justify-between gap-2"><div class="inline-flex items-start gap-1.5 flex-col"><span class="inline-flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0 mt-0.5') : ''}<span><strong>Modo consulta:</strong> solo el <strong>Dpto. Técnico (o su Auxiliar vinculado)</strong> puede añadir piezas al carrito o solicitar material I+D.</span></span>${draftNoteRo}</div>${finShortcutBtn}</div>`;
            })()
            : '';

        const searchBarHtml = `
        <div class="mb-3 flex items-center gap-2">
            <input aria-label="Buscar pieza en el catálogo" type="text" id="catalog-search-input" value="${this.escapeAttr(this.catalogSearchQuery || '')}" oninput="ui.catalogSearchQuery = this.value; ui.filterCatalog(this.value)" placeholder="🔍 Buscar pieza (ej: bicarbonato, botella, válvula...)" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan/50 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan font-sans rounded-sm">
            <button type="button" id="catalog-search-clear" aria-label="Limpiar búsqueda" onclick="ui.catalogSearchQuery=''; const inp=document.getElementById('catalog-search-input'); if(inp){ inp.value=''; inp.focus(); } ui.filterCatalog('');" class="${this.catalogSearchQuery ? '' : 'hidden '}min-h-[44px] w-11 shrink-0 bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-white font-bold rounded-sm">✕</button>
        </div>`;

        const emptySearchHtml = `
        <div id="catalog-empty-search" class="hidden terminal-border bg-slate-950 border-dashed border-mars-magenta/50 p-5 text-center space-y-3 mb-4">
            <p class="text-sm font-orbitron text-mars-yellow uppercase inline-flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('search', 'w-4 h-4 shrink-0') : ''}<span>Sin coincidencias en el Catálogo</span></p>
            <p class="text-xs text-slate-300 font-sans">No hemos encontrado ese material en el catálogo oficial. Si lo necesitáis para vuestro prototipo, el Dpto. Técnico (o su Auxiliar vinculado) puede solicitarlo como Material Especial I+D.</p>
            ${canBuy && !isBankrupt ? `<button type="button" onclick="ui.modalSpecialItem()" class="min-h-[44px] px-4 py-2 bg-mars-magenta text-white font-black text-xs uppercase hover:bg-white hover:text-mars-magenta transition-colors">+ Solicitar Material I+D</button>` : ''}
        </div>`;

        return readOnlyBannerHtml + searchBarHtml + pillsHtml + groupsHtml + emptySearchHtml;
    },

    filterCatalog(query) {
        const cleanNorm = (str) => String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
        const q = cleanNorm(query);
        const clearBtn = document.getElementById('catalog-search-clear');
        if (clearBtn) clearBtn.classList.toggle('hidden', !String(query || '').trim());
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

    _renderB2BOfferActionHtml(item, myCo, effRole, isBankrupt) {
        const canBuy = effRole === 'TECNICO' && !state.user?.admin;
        const isMine = !state.user?.admin && myCo && item.sellerCoId === myCo.id;
        const isFinanzas = effRole === 'FINANZAS' || Boolean(state.user?.admin);
        const pendingBuyOrder = myCo ? (myCo.orders || []).find(o => o.offerId === item.id && (o.status === 'PENDIENTE_FINANZAS' || o.status === 'PENDIENTE_DOCENTE')) : null;
        if (isMine) {
            if (isFinanzas) {
                return `
                <div class="flex flex-col gap-1.5 w-full mt-2">
                    <span class="block w-full text-center bg-slate-800 text-slate-200 font-bold py-1.5 text-xs uppercase border border-slate-700">Tu Oferta Activa</span>
                    <button type="button" onclick="ui.withdrawB2BOffer('${this.escapeJsArg(item.id)}')" class="w-full min-h-[44px] bg-red-950/60 border border-red-500/50 text-red-300 hover:bg-red-900/60 hover:text-white text-xs font-bold uppercase transition-all inline-flex items-center justify-center gap-1.5" title="Retirar del mercado y devolver al taller">
                        ${typeof marsIcon === 'function' ? marsIcon('trash', 'w-3.5 h-3.5 shrink-0') : ''}<span>Retirar Oferta</span>
                    </button>
                </div>`;
            }
            return `<div class="text-center space-y-1"><span class="block w-full text-center bg-slate-800 text-slate-200 font-bold py-2 text-xs uppercase border border-slate-700 min-h-[44px] flex items-center justify-center">Tu Oferta Activa</span><span class="block text-[11px] text-slate-400 font-sans">Pide a Finanzas (o su Auxiliar) retirarla si ya no la vendes</span></div>`;
        }
        if (pendingBuyOrder) {
            if (pendingBuyOrder.status === 'PENDIENTE_DOCENTE') {
                return `<button type="button" onclick="ui.closeModal(); ui.navigate('orders');" class="w-full min-h-[44px] flex items-center justify-center gap-1 bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft hover:bg-mars-pink hover:text-white font-bold text-xs uppercase px-2 text-center rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Revisión del profe (Aduana) →</span></button>`;
            }
            if (effRole === 'FINANZAS') {
                return isBankrupt
                    ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="w-full min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 text-slate-400 border border-red-500/40 font-black py-2.5 px-3 text-xs uppercase cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Autorización Bloqueada (Saldo ≤ 0)</button>`
                    : `<button type="button" onclick="ui.approveB2BBuyByFinanzas('${this.escapeJsArg(pendingBuyOrder.id)}')" class="w-full min-h-[44px] bg-mars-yellow text-black font-black py-2.5 px-3 text-xs uppercase shadow-[0_0_12px_rgba(255,204,0,0.4)] hover:bg-white transition-all">✓ Autorizar Compra 2.ª mano (${Number(item.price).toFixed(2)} €v)</button>`;
            }
            return `<button type="button" onclick="ui.closeModal(); ui.navigate('orders');" class="w-full min-h-[44px] flex items-center justify-center gap-1 bg-amber-950/60 border border-amber-500/60 text-amber-300 hover:bg-amber-400 hover:text-black font-bold text-xs uppercase px-2 text-center rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Solicitado a Finanzas →</span></button>`;
        }
        if (canBuy) {
            return isBankrupt
                ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="w-full min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 text-slate-400 border border-red-500/40 font-black py-2.5 px-3 text-xs uppercase tracking-wider cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Compra Bloqueada (Saldo ≤ 0)</button>`
                : `<button type="button" onclick="ui.modalBuyB2B('${this.escapeJsArg(item.id)}')" class="w-full min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-yellow/20 text-mars-yellow border border-mars-yellow hover:bg-mars-yellow hover:text-black font-black py-2.5 px-3 text-xs uppercase tracking-wider transition-all">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Pedir lote directo</button>`;
        }
        if (effRole === 'FINANZAS') {
            return `<span class="block text-center text-slate-400 text-xs uppercase font-bold border border-slate-800 p-2.5 bg-black/40 min-h-[44px] flex items-center justify-center">I+D (o su Auxiliar) debe solicitar la compra</span>`;
        }
        return `<span class="block text-center text-slate-400 text-xs uppercase font-bold border border-slate-800 p-2 bg-black/40">Modo Solo Lectura</span>`;
    },

    removeCatalogItemAllFromCart(catalogItemId) {
        if (!state.user || state.user.admin) return;
        const co = state.data?.companies?.[state.user.coId];
        if (!co || !Array.isArray(co.cart)) return;
        const before = co.cart.length;
        co.cart = co.cart.filter(c => String(c.id) !== String(catalogItemId));
        if (co.cart.length !== before) {
            this._persistCartChange(co);
            this.notify('🗑️ Artículo retirado del carrito oficial.', 'info');
            this.render();
            const warnEl = document.getElementById('b2b-modal-cart-warning');
            if (warnEl) warnEl.classList.add('hidden');
        }
    },

    modalCatalogB2BOffers(catalogItemId) {
        if (!state.user) return;
        const myCo = (!state.user.admin && state.user.coId) ? (state.data?.companies?.[state.user.coId] || null) : null;
        const effRole = this.getEffectiveRole(myCo);
        const isBankrupt = Boolean(this.isCompanyBankrupt && this.isCompanyBankrupt(myCo));
        const catItem = (state.data?.catalog || []).find(c => c && String(c.id) === String(catalogItemId)) || null;
        const visibleCatalog = (state.data?.catalog || []).filter(item => !item.exclusiveFor || item.exclusiveFor === state.user?.coId || state.user?.admin);
        const offers = (state.data?.b2bMarket || []).filter(o => {
            if (!o || (o.status && o.status !== 'EN_VENTA')) return false;
            if (catItem && typeof this.findCatalogMatchForB2B === 'function') {
                const m = this.findCatalogMatchForB2B(o.itemName, o.itemId, visibleCatalog);
                return m && String(m.id) === String(catItem.id);
            }
            return String(o.itemId || '') === String(catalogItemId);
        }).sort((a, b) => ((Number(a.price) || 0) / Math.max(1, Number(a.qty) || 1)) - ((Number(b.price) || 0) / Math.max(1, Number(b.qty) || 1)));

        if (offers.length === 0) {
            return this.notify('Ya no quedan ofertas de 2.ª mano disponibles para este artículo.', 'info');
        }
        const canBuyDirect = effRole === 'TECNICO' && !state.user?.admin;
        if (offers.length === 1 && canBuyDirect && !isBankrupt && offers[0].sellerCoId !== myCo?.id) {
            const hasPendingThis = myCo && (myCo.orders || []).some(o => o.offerId === offers[0].id && (o.status === 'PENDIENTE_FINANZAS' || o.status === 'PENDIENTE_DOCENTE'));
            if (!hasPendingThis) {
                return this.modalBuyB2B(offers[0].id);
            }
        }

        const basePrice = Number(catItem?.price || 0);
        const effCatPrice = (catItem && typeof gamification !== 'undefined' && gamification.getEffectiveCatalogPrice)
            ? gamification.getEffectiveCatalogPrice(catItem, state.data?.config, myCo, myCo?.id || '')
            : basePrice;
        const inCartQty = myCo ? Number((myCo.cart || []).find(c => String(c.id) === String(catalogItemId))?.qty || 0) : 0;
        const canBuy = effRole === 'TECNICO' && !state.user?.admin;

        const cartWarnHtml = (canBuy && inCartQty > 0) ? `
        <div id="b2b-modal-cart-warning" class="mb-3 p-2.5 bg-cyan-950/50 border border-mars-cyan/60 rounded text-xs text-cyan-100 flex flex-wrap items-center justify-between gap-2">
            <span>💡 Ya tienes <strong>x${inCartQty}</strong> en tu carrito oficial. La 2.ª mano es compra directa de lote aparte.</span>
            <button type="button" onclick="ui.removeCatalogItemAllFromCart('${this.escapeJsArg(catalogItemId)}')" class="min-h-[44px] px-3 py-1 bg-slate-900 border border-mars-magenta/70 text-mars-magenta hover:bg-mars-magenta hover:text-white font-bold uppercase text-[11px] rounded">Quitar del carrito</button>
        </div>` : '';

        const headerRefHtml = effCatPrice > 0 ? `
        <div class="mb-3 px-3 py-2 bg-slate-950 border border-slate-700 rounded text-xs font-mono flex flex-wrap items-center justify-between gap-2">
            <span class="text-slate-300">Precio oficial hoy (con Brent):</span>
            <strong class="text-mars-green">${effCatPrice.toFixed(2)} €v/ud</strong>
        </div>` : '';

        const listHtml = offers.map(off => {
            const offQty = Math.max(1, Number(off.qty) || 1);
            const offPrice = Number(off.price) || 0;
            const offUnit = offPrice / offQty;
            const fairBadge = (typeof this.renderB2BFairPriceBadge === 'function')
                ? this.renderB2BFairPriceBadge(off.itemName, off.itemId, offPrice, offQty)
                : '';
            const btnHtml = this._renderB2BOfferActionHtml(off, myCo, effRole, isBankrupt);
            return `
            <div class="bg-slate-900 border border-mars-yellow/50 p-3.5 rounded space-y-2">
                <div class="flex justify-between items-start gap-2 border-b border-slate-800 pb-2">
                    <div>
                        <span class="text-mars-yellow font-bold text-xs uppercase bg-mars-yellow/10 px-2 py-0.5">${this.escapeHTML(off.sellerName)}</span>
                        <p class="text-white font-bold text-xs uppercase mt-1">${this.escapeHTML(off.itemName)} (Lote x${offQty})</p>
                    </div>
                    <div class="text-right shrink-0">
                        <span class="text-mars-green font-mono font-bold text-base block">${offPrice.toFixed(2)} €v</span>
                        ${offQty > 1 ? `<span class="text-[11px] text-slate-400 font-mono block">(${offUnit.toFixed(2)} €v/ud)</span>` : ''}
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    ${fairBadge}
                </div>
                <p class="text-xs text-slate-300 font-sans"><strong>Motivo:</strong> ${this.escapeHTML(off.sellReason || off.obs || 'Excedente de taller')}</p>
                ${btnHtml}
            </div>`;
        }).join('');

        const titleName = catItem ? catItem.name : (offers[0]?.itemName || 'Artículo');
        this.showModal(`♻️ 2.ª mano: ${titleName}`, `${headerRefHtml}${cartWarnHtml}<div class="space-y-3 max-h-[60vh] overflow-y-auto pr-1">${listHtml}</div>`, '');
    },

    renderB2BMarket() {
        return this.renderCatalog();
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
        this.updateCartToggleLabel(co.cart.length, cartTotal, co);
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
            const overTxt = document.getElementById('market-cart-over-budget-text');
            if (showOver && overTxt) overTxt.textContent = `⚠️ Tu carrito (${cartTotal.toFixed(2)} €v) supera el Saldo Libre Real (${fb.toFixed(2)} €v). Ajusta cantidades antes de enviarlo a Finanzas.`;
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
        this.updateCartToggleLabel(co.cart.length, newTotal, co);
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
            const overTxt = document.getElementById('market-cart-over-budget-text');
            if (showOver && overTxt) overTxt.textContent = `⚠️ Tu carrito (${newTotal.toFixed(2)} €v) supera el Saldo Libre Real (${fb.toFixed(2)} €v). Ajusta cantidades antes de enviarlo a Finanzas.`;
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

            this.updateCartToggleLabel(co.cart.length, newTotal, co);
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
                const overTxt = document.getElementById('market-cart-over-budget-text');
                if (showOver && overTxt) overTxt.textContent = `⚠️ Tu carrito (${newTotal.toFixed(2)} €v) supera el Saldo Libre Real (${fb.toFixed(2)} €v). Ajusta cantidades antes de enviarlo a Finanzas.`;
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

    sanitizeB2BPriceInput(inputEl) {
        if (!inputEl) return '';
        let v = String(inputEl.value || '').replace(/[^0-9.,]/g, '');
        const sepIdx = v.search(/[.,]/);
        if (sepIdx >= 0) {
            const sep = v[sepIdx];
            const intPart = v.slice(0, sepIdx).replace(/[.,]/g, '').slice(0, 3);
            const decPart = v.slice(sepIdx + 1).replace(/[.,]/g, '').slice(0, 2);
            v = intPart + sep + decPart;
        } else {
            v = v.slice(0, 3);
        }
        if (inputEl.value !== v) inputEl.value = v;
        return v;
    },

    validateB2BPrice(inputEl) {
        const btn = document.getElementById('btn-confirm-b2b');
        if (!btn || !inputEl) return false;
        const raw = String(inputEl.value || '').trim().replace(',', '.');
        const num = parseFloat(raw);
        const isValid = raw !== '' && Number.isFinite(num) && num >= 0.10 && num <= 999.99 && /^\d{1,3}(\.\d{1,2})?$/.test(raw);
        btn.disabled = !isValid;
        btn.classList.toggle('opacity-50', !isValid);
        btn.classList.toggle('cursor-not-allowed', !isValid);
        return isValid;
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
        const offerPriceCheck = Number(offer.price || 0);
        const lowFreeBlocked = (Number(co?.balance || 0) < offerPriceCheck || freeBal < offerPriceCheck);
        const lowFreeWarnHtml = lowFreeBlocked
            ? `<div class="p-2.5 bg-red-950/60 border border-mars-magenta text-red-200 text-xs font-sans mb-3 rounded space-y-2">
                <p class="inline-flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span>Tu saldo libre real (descontando pedidos ya aprobados en taller) es de <strong>${freeBal.toFixed(2)} €v</strong>. Necesitas <strong>${offerPriceCheck.toFixed(2)} €v</strong> libres para solicitar esta compra de 2.ª mano.</span></p>
                <div class="flex flex-wrap gap-2">
                    <button type="button" onclick="ui.closeModal(); ui.navigate('contracts', { subTab: 'contracts' });" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-amber-400 text-black hover:bg-white font-black uppercase text-[11px] rounded">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Ir a Contratos</button>
                    <button type="button" onclick="ui.closeModal(); ui.navigate('orders');" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-[11px] rounded">${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''} Ver pedidos retenidos</button>
                </div>
               </div>`
            : '';

        const offerQty = Math.max(1, Number(offer.qty) || 1);
        const offerPrice = Number(offer.price) || 0;
        const offerUnit = offerPrice / offerQty;
        const fairBadge = (typeof this.renderB2BFairPriceBadge === 'function')
            ? this.renderB2BFairPriceBadge(offer.itemName, offer.itemId, offerPrice, offerQty)
            : '';
        const catMatch = (typeof this.findCatalogMatchForB2B === 'function') ? this.findCatalogMatchForB2B(offer.itemName, offer.itemId) : null;
        const inCartQty = (catMatch && co) ? Number((co.cart || []).find(c => String(c.id) === String(catMatch.id))?.qty || 0) : 0;
        const cartDupWarnHtml = inCartQty > 0
            ? `<div class="p-2.5 bg-cyan-950/50 border border-mars-cyan/60 text-cyan-100 text-xs font-sans mb-3 rounded inline-flex items-start gap-1.5 w-full">${typeof marsIcon === 'function' ? marsIcon('lightbulb', 'w-4 h-4 text-amber-300 shrink-0 mt-0.5') : ''}<span>Ya tienes <strong>x${inCartQty}</strong> de este artículo en tu carrito oficial. La 2.ª mano es compra directa de lote aparte.</span></div>`
            : '';

        const html = `
            ${lowFreeWarnHtml}
            ${cartDupWarnHtml}
            <div class="bg-black border border-mars-yellow p-4 text-xs mb-3 space-y-2">
                <div class="flex justify-between border-b border-slate-800 pb-1.5 gap-2">
                    <span class="text-slate-300 uppercase">Vendedor:</span>
                    <span class="text-mars-yellow font-bold uppercase break-words text-right">${this.escapeHTML(offer.sellerName)}</span>
                </div>
                <div class="flex justify-between border-b border-slate-800 pb-1.5 gap-2">
                    <span class="text-slate-300 uppercase">Artículo:</span>
                    <span class="text-white font-bold uppercase break-words text-right">${this.escapeHTML(offer.itemName)} (x${offerQty})</span>
                </div>
                <div class="flex justify-between border-b border-slate-800 pb-1.5 gap-2">
                    <span class="text-slate-300 uppercase">Motivo del vendedor:</span>
                    <span class="text-slate-200 font-sans text-right">${this.escapeHTML(offer.sellReason || offer.obs || 'Excedente de taller')}</span>
                </div>
                <div class="flex justify-between items-end pt-2 gap-2">
                    <div>
                        <span class="text-slate-300 uppercase text-xs block">Importe del lote:</span>
                        ${fairBadge}
                    </div>
                    <div class="text-right">
                        <span class="text-mars-yellow font-mono font-bold text-lg block">${offerPrice.toFixed(2)} €v</span>
                        ${offerQty > 1 ? `<span class="text-[11px] text-slate-400 font-mono">(${offerUnit.toFixed(2)} €v/ud)</span>` : ''}
                    </div>
                </div>
            </div>
            ${offer.driveUrl ? `
            <div class="mb-3">
                <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(offer.driveUrl) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/50">
                    ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver Ficha Técnica del Vendedor en Docs ↗</span>
                </a>
            </div>` : ''}
            <div class="bg-amber-950/40 border border-amber-500/50 p-3 rounded text-xs text-amber-200 mb-2 space-y-1 font-sans">
                <p class="font-bold uppercase tracking-wide inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-3.5 h-3.5 shrink-0') : ''}<span>Compra directa de 2.ª mano entre equipos (sin documentos Drive):</span></p>
                <p class="text-amber-100"><strong>Aviso:</strong> el lote sigue disponible para otros equipos hasta que Finanzas lo autorice.</p>
                <p>1. <strong>Técnico (o su Auxiliar) solicita:</strong> envía el lote a Finanzas.<br>2. <strong>Finanzas (o su Auxiliar) autoriza:</strong> bloquea la pieza y retiene el saldo.<br>3. <strong>Revisión del profe (Aduana):</strong> valida la compraventa.<br>4. <strong>Operaciones:</strong> recepciona el material en Taller.</p>
            </div>
        `;
        const actions = lowFreeBlocked
            ? `<button type="button" disabled class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 border border-mars-magenta/60 text-red-300 px-6 py-2.5 text-xs font-black uppercase cursor-not-allowed w-full sm:w-auto">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Saldo libre insuficiente (${freeBal.toFixed(2)} €v)</button>`
            : `<button type="button" onclick="ui.confirmBuyB2B('${this.escapeJsArg(offerId)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-yellow text-black px-6 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-white transition-all w-full sm:w-auto">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Pedir lote directo a Finanzas</button>`;
        this.showModal("Solicitar compra de 2.ª mano a Finanzas", html, actions);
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

        const lockKey = 'buy-b2b-' + offerId;
        if (this.acquireActionLock && !this.acquireActionLock(lockKey, 15000)) return;
        try {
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
                offerId: String(offer.id)
            });
            if (!res || !res.ok) {
                this.render();
                return this.notify(`❌ ${res?.error || 'No se pudo enviar la solicitud B2B al servidor.'}`, "error");
            }
            const createdOrderId = res.data?.orderId || 'B2B';
            this.closeModal();
            this.render();
            this.notify(`✅ Orden #${createdOrderId} enviada a Finanzas. La pieza sigue disponible hasta que Finanzas la autorice.`, "success");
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
            itemId: offer.itemId || '',
            sellReason: offer.sellReason || offer.obs || '',
            sellerCoId: offer.sellerCoId,
            sellerName: offer.sellerName,
            sellerDriveUrl: offer.driveUrl || '',
            driveUrl: '',
            items: [{
                id: 'B2B-ITEM',
                catalogItemId: offer.itemId || '',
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
        this.notify(`✅ Orden #${orderNum} enviada a Finanzas. La pieza sigue disponible hasta que Finanzas la autorice.`, "success");
        } finally {
            if (typeof this.releaseActionLock === 'function') this.releaseActionLock(lockKey);
        }
    }
});
