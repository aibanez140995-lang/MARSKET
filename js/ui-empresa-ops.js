// js/ui-empresa-ops.js
// --- MÓDULO OPERACIONES E IA: LOGÍSTICA FÍSICA, BITÁCORA IA Y DIARIO DE DECISIONES (v1.1.44) ---

Object.assign(ui, {
    _opsReceiptDrafts: {},

    saveOpsReceiptDraft(orderId) {
        if (!orderId) return;
        const oid = String(orderId);
        this._opsReceiptDrafts = this._opsReceiptDrafts || {};
        const masterEl = document.getElementById(`master-shop-${oid}`);
        const boxes = Array.from(document.querySelectorAll(`[data-order-receipt-cb="${CSS.escape(oid)}"]`));
        const items = {};
        boxes.forEach(cb => {
            const parts = String(cb.id || '').split('-');
            const idx = parts[parts.length - 1];
            const eurEl = document.getElementById(`real-eur-${oid}-${idx}`);
            const shopEl = document.getElementById(`real-shop-${oid}-${idx}`);
            items[idx] = {
                checked: Boolean(cb.checked),
                eur: eurEl ? String(eurEl.value || '') : '',
                shop: shopEl ? String(shopEl.value || '') : ''
            };
        });
        this._opsReceiptDrafts[oid] = {
            masterShop: masterEl ? String(masterEl.value || '') : '',
            items
        };
    },

    applyShopToOrder(orderId, shopName) {
        if (!orderId || !shopName) return;
        const selects = document.querySelectorAll(`[id^="real-shop-${CSS.escape(String(orderId))}-"]`);
        selects.forEach(sel => {
            sel.value = shopName;
        });
        this.saveOpsReceiptDraft(orderId);
    },

    viewCart(el) {
        if (!el || !state.user) return; 
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout(); 
        
        co.orders = co.orders || []; 
        const isOperario = (this.getEffectiveRole(co) === 'OPERACIONES_IA' || Boolean(state.user.admin));
        
        const allOrders = co.orders || [];
        const approvedOrders = allOrders.filter(o => o && o.type !== 'MARKETING' && (o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE'));

        const wrapper = document.createElement('div');

        let ordersTabContentHtml = '';

        if (approvedOrders.length > 0) {
            ordersTabContentHtml = approvedOrders.map(order => {
                const isB2B = order.type === 'B2B_BUY_REQUEST' || !!order.offerId;
                const tracker = isB2B
                    ? ui.renderWorkflowTracker(['I+D (Solicita)', 'Finanzas (Audita)', 'Aduana Docente', 'Taller (Ejecuta)'], 3)
                    : ui.renderWorkflowTracker(['I+D (Solicita)', 'Finanzas (Audita)', 'Logística (Ejecuta)'], 2);
                const statusBadge = isB2B
                    ? `<span class="text-xs font-bold uppercase text-mars-cyan bg-cyan-950/60 border border-cyan-500/50 px-2.5 py-1 tracking-wider">[AUTORIZADO POR ADUANA DOCENTE]</span>`
                    : `<span class="text-xs font-bold uppercase text-mars-green bg-mars-green/10 border border-mars-green/40 px-2.5 py-1 tracking-wider">[APROBADO POR FINANZAS]</span>`;
                const itemsArr = Array.isArray(order.items) ? order.items : [];
                const doneCount = itemsArr.filter(it => it && it.executed).length;
                const pendingItemsCount = itemsArr.length - doneCount;
                const remainingEurV = itemsArr.reduce((s, it) => (it && !it.executed) ? s + (Number(it.price) || 0) * (Number(it.qty) || 1) : s, 0);

                return `
                <div class="terminal-border bg-mars-card p-4 sm:p-6 border-l-4 ${isB2B ? 'border-l-mars-cyan' : 'border-l-mars-green'} mb-6 w-full">
                    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 border-b border-mars-border pb-3 gap-2">
                        <div class="flex flex-wrap items-center gap-2">
                            ${statusBadge}
                            ${doneCount > 0 ? `<span class="text-[11px] font-mono font-bold uppercase text-amber-300 bg-amber-950/50 border border-amber-500/60 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>Recepción Parcial (${doneCount}/${itemsArr.length})</span></span>` : ''}
                            <h3 class="text-white font-orbitron w-full mt-1 uppercase text-sm sm:text-base font-bold">${isB2B ? 'ORDEN B2B #' : 'ORDEN #'}${this.escapeHTML(order.id)}</h3>
                        </div>
                        <div class="text-left sm:text-right">
                            <p class="text-mars-green font-black font-mono text-xl">${remainingEurV.toFixed(2)} €v ${doneCount > 0 ? '<span class="text-xs text-amber-300 font-normal">pendiente</span>' : ''}</p>
                            ${doneCount > 0 ? `<p class="text-[11px] text-slate-400 font-mono">Total aprobado: ${Number(order.total).toFixed(2)} €v</p>` : ''}
                            <p class="text-xs text-slate-300 uppercase">${this.escapeHTML(order.date)}</p>
                        </div>
                    </div>
                    ${((itemsArr.length > 0 && typeof this.renderShoppingExportBar === 'function') || (!isB2B && isOperario && pendingItemsCount > 0)) ? `
                    <details class="mb-3 bg-black/40 border border-slate-800 rounded">
                        <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 cursor-pointer text-xs font-mono text-slate-300 hover:text-mars-cyan select-none">
                            <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-3.5 h-3.5 shrink-0') : ''}<span>Utilidades de la lista (Economía y Recados)</span></span>
                            <span class="shrink-0">▾</span>
                        </summary>
                        <div class="p-2.5 pt-1 space-y-2 border-t border-slate-800/80">
                            ${(itemsArr.length > 0 && typeof this.renderShoppingExportBar === 'function') ? this.renderShoppingExportBar(order.id, true) : ''}
                            ${(!isB2B && isOperario && pendingItemsCount > 0) ? `<button type="button" onclick="ui.copyOpsErrandsList('${this.escapeJsArg(order.id)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full sm:w-auto px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''} Copiar Lista de Recados (sin €v)</button>` : ''}
                        </div>
                    </details>` : ''}
                    <p class="text-xs text-slate-300 mb-3">${isB2B ? 'Pieza de segunda mano (coste en € = 0.00): registra la recepción física en taller.' : 'Si es de casa o reciclado, pon un precio aproximado de tienda (> 0 €). No resta €v extra.'}</p>
                    ${(() => {
                        const orderDraft = (this._opsReceiptDrafts && this._opsReceiptDrafts[String(order.id)]) || null;
                        const pendingItemsCount = itemsArr.filter(it => it && !it.executed).length;
                        let selCount = 0;
                        let selEurV = 0;
                        itemsArr.forEach((it, idx) => {
                            if (!it || it.executed) return;
                            const itemDraft = orderDraft?.items?.[idx] || null;
                            const isChk = itemDraft ? Boolean(itemDraft.checked) : true;
                            if (isChk) {
                                selCount++;
                                selEurV += (Number(it.price) || 0) * (Number(it.qty) || 1);
                            }
                        });
                        return `
                        ${(isOperario && pendingItemsCount >= 2) ? `
                        <div class="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-slate-800">
                            ${!isB2B ? `
                            <div class="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
                                <label for="master-shop-${this.escapeHTML(order.id)}" class="text-xs font-mono text-mars-cyan uppercase whitespace-nowrap shrink-0">Comercio común:</label>
                                <select id="master-shop-${this.escapeHTML(order.id)}" onchange="ui.applyShopToOrder('${this.escapeJsArg(order.id)}', this.value)" class="min-h-[44px] flex-1 bg-black border border-mars-cyan/60 p-2 text-base sm:text-xs text-white outline-none focus:border-mars-cyan rounded-sm">
                                    <option value="">Aplicar a todo...</option>
                                    ${(() => {
                                        const masterDraftShop = String((this._opsReceiptDrafts?.[String(order.id)]?.masterShop) || '');
                                        return (typeof COMMERCIAL_SHOPS_DEF !== 'undefined' ? COMMERCIAL_SHOPS_DEF : [
                                            { id: 'mercadona', name: 'Mercadona' },
                                            { id: 'carrefour', name: 'Carrefour' },
                                            { id: 'eroski', name: 'Eroski' },
                                            { id: 'dia', name: 'Dia' },
                                            { id: 'ferreteria', name: 'Ferretería' },
                                            { id: 'bazar', name: 'Bazar' },
                                            { id: 'comercio_generico', name: 'Comercio genérico' },
                                            { id: 'casa_reciclado', name: 'Material de casa / Reciclado' }
                                        ]).map(shop => `<option value="${this.escapeHTML(shop.name)}" ${shop.name === masterDraftShop ? 'selected' : ''}>${this.escapeHTML(shop.name)}</option>`).join('');
                                    })()}
                                </select>
                                <button type="button" onclick="ui.applyShopToOrder('${this.escapeJsArg(order.id)}', 'Material de casa / Reciclado')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-mars-green/50 text-mars-green hover:bg-mars-green hover:text-black text-xs font-bold rounded transition-colors whitespace-nowrap">${typeof marsIcon === 'function' ? marsIcon('home', 'w-4 h-4 shrink-0') : ''} Todo de casa / reciclado</button>
                            </div>` : `<span class="text-[11px] font-mono text-slate-300 uppercase">Selección (${pendingItemsCount} pendientes):</span>`}
                            <div class="flex items-center gap-1.5 shrink-0">
                                <button type="button" onclick="ui.toggleAllOrderReceiptItems('${this.escapeJsArg(order.id)}', true)" class="min-h-[44px] px-3 py-1 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase rounded">✓ Todas</button>
                                <button type="button" onclick="ui.toggleAllOrderReceiptItems('${this.escapeJsArg(order.id)}', false)" class="min-h-[44px] px-3 py-1 bg-slate-900 border border-slate-700 text-slate-300 hover:text-white text-xs font-bold uppercase rounded">☐ Ninguna</button>
                            </div>
                        </div>` : ''}
                    <div class="space-y-3 mb-6">
                        ${itemsArr.map((item, idx) => {
                            if (item && item.executed) {
                                return `
                                <div class="border border-emerald-500/40 bg-emerald-950/20 p-3 mb-3 rounded flex flex-col md:flex-row justify-between items-start md:items-center gap-3 opacity-80">
                                    <div class="flex-grow min-w-0">
                                        <span class="text-xs text-emerald-300 font-bold break-words">✓ ${this.escapeHTML(item.name)} (x${Number(item.qty)||1}) — ${((Number(item.price) || 0) * (Number(item.qty) || 1)).toFixed(2)} €v</span>
                                        <p class="text-[11px] text-emerald-400/90 font-mono mt-0.5">Ya comprado y enviado al Taller de I+D · Comercio: ${this.escapeHTML(item.realShop || 'Comercio')}</p>
                                    </div>
                                    <span class="text-[10px] font-mono uppercase px-2 py-1 bg-emerald-950 border border-emerald-500/50 text-emerald-300 rounded shrink-0">✓ Recepcionada</span>
                                </div>`;
                            }
                            const itemDraft = orderDraft?.items?.[idx] || null;
                            const isItemChecked = itemDraft ? Boolean(itemDraft.checked) : true;
                            const draftEur = isB2B ? '0.00' : (itemDraft && itemDraft.eur !== undefined ? String(itemDraft.eur) : '');
                            const draftShop = isB2B ? 'Mercado B2B' : (itemDraft && itemDraft.shop !== undefined ? String(itemDraft.shop) : '');
                            return `
                            <div class="border border-slate-800 bg-slate-900/90 p-3 mb-3 rounded flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                                <div class="flex-grow min-w-0">
                                    <label class="mars-checkbox-label flex items-center gap-2.5 text-xs text-white font-bold cursor-pointer min-h-[44px]">
                                        <input type="checkbox" id="assembled-${this.escapeHTML(order.id)}-${idx}" data-order-receipt-cb="${this.escapeHTML(order.id)}" data-eurv="${((Number(item.price) || 0) * (Number(item.qty) || 1)).toFixed(2)}" onchange="ui.updateOpsReceiptSummary('${this.escapeJsArg(order.id)}')" class="mars-touch-input" ${isItemChecked ? 'checked' : ''} ${isOperario ? '' : 'disabled'}>
                                        <span class="mars-checkbox-visual"></span>
                                        <span class="break-words">${this.escapeHTML(item.name)} (x${Number(item.qty)||1}) - <span class="text-mars-cyan font-mono">${((Number(item.price) || 0) * (Number(item.qty) || 1)).toFixed(2)} €v</span>${(Number(item.qty) || 1) > 1 ? ` <span class="text-[11px] text-slate-400 font-mono">(${Number(item.price).toFixed(2)} c/u)</span>` : ''}</span>
                                    </label>
                                </div>
                                <div class="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                                    <div class="w-full sm:w-48">
                                        <label for="real-eur-${this.escapeHTML(order.id)}-${idx}" class="text-xs text-slate-300 font-sans block mb-1">${isB2B ? 'Coste 2.ª mano (€)' : `¿Cuánto costó en tienda? (€ reales)${(Number(item.qty) || 1) > 1 ? ` · total de las ${Number(item.qty)} uds` : ''}`}</label>
                                        <input type="text" inputmode="decimal" id="real-eur-${this.escapeHTML(order.id)}-${idx}" aria-label="Coste real en euros de ${this.escapeHTML(item.name)}" placeholder="${isB2B ? '0.00' : 'Ej: 1,50 (de casa, aprox.)'}" value="${this.escapeAttr(draftEur)}" ${isB2B ? 'readonly tabindex="-1"' : ''} ${isOperario ? '' : 'disabled'} oninput="ui.saveOpsReceiptDraft('${this.escapeJsArg(order.id)}')" onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" class="min-h-[44px] ${isB2B ? 'bg-slate-950 border-slate-700 text-slate-400 cursor-not-allowed' : 'bg-black border-mars-cyan/60 text-white focus:border-mars-yellow'} border p-2.5 text-base sm:text-xs w-full outline-none font-mono">
                                    </div>
                                    <div class="w-full sm:w-44">
                                        <label for="real-shop-${this.escapeHTML(order.id)}-${idx}" class="text-xs text-slate-300 font-sans block mb-1">Tienda</label>
                                        <select id="real-shop-${this.escapeHTML(order.id)}-${idx}" aria-label="Comercio de adquisición de ${this.escapeHTML(item.name)}" ${(isOperario && !isB2B) ? '' : 'disabled'} onchange="ui.saveOpsReceiptDraft('${this.escapeJsArg(order.id)}')" class="min-h-[44px] ${isB2B ? 'bg-slate-950 border-slate-700 text-slate-400 cursor-not-allowed' : 'bg-black border-slate-700 text-white focus:border-mars-cyan'} border p-2.5 text-base sm:text-xs w-full outline-none">
                                        ${isB2B
                                            ? `<option value="Mercado B2B" selected>Mercado B2B</option>`
                                            : `<option value="">-- Selecciona comercio --</option>${(typeof COMMERCIAL_SHOPS_DEF !== 'undefined' ? COMMERCIAL_SHOPS_DEF : [
                                                { id: 'mercadona', name: 'Mercadona' },
                                                { id: 'carrefour', name: 'Carrefour' },
                                                { id: 'eroski', name: 'Eroski' },
                                                { id: 'dia', name: 'Dia' },
                                                { id: 'ferreteria', name: 'Ferretería' },
                                                { id: 'bazar', name: 'Bazar' },
                                                { id: 'comercio_generico', name: 'Comercio genérico' },
                                                { id: 'casa_reciclado', name: 'Material de casa / Reciclado' }
                                            ]).map(shop => `<option value="${this.escapeHTML(shop.name)}" ${shop.name === draftShop ? 'selected' : ''}>${this.escapeHTML(shop.name)}</option>`).join('')}`
                                        }
                                    </select>
                                </div>
                            </div>
                        </div>
                        `; }).join('')}
                    </div>
                    ${isOperario
                        ? ((!isB2B && this.isCompanyBankrupt && this.isCompanyBankrupt(co))
                            ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="w-full min-h-[48px] inline-flex items-center justify-center gap-1 bg-slate-900 border border-mars-magenta/60 text-red-300 font-black py-3 px-4 text-xs uppercase tracking-wider cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Compra Física (Catálogo oficial) Bloqueada (Saldo ≤ 0 €v)</button>`
                            : `<button type="button" id="ops-confirm-order-${this.escapeHTML(order.id)}" onclick="ui.executePhysicalOrder('${this.escapeJsArg(order.id)}')" class="w-full min-h-[48px] bg-mars-cyan text-black font-black py-3 px-4 text-xs uppercase tracking-wider hover:bg-white transition-all shadow-[0_0_15px_rgba(0,240,255,0.3)]">Confirmar ${selCount} de ${pendingItemsCount} piezas · ${selEurV.toFixed(2)} €v</button>`)
                        : `<div class="p-3 bg-slate-950 border border-slate-800 text-center text-xs text-slate-400 font-sans inline-flex items-center justify-center gap-1.5 w-full">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Vista de solo lectura: registro de compra física reservado al Operario de Taller (o su Auxiliar vinculado).</span></div>`
                    }`;
                    })()}
                </div>`;
            }).join('');
        } else {
            const pendFinCount = allOrders.filter(o => o.type !== 'MARKETING' && o.status === 'PENDIENTE_FINANZAS').length;
            const pendDocCount = allOrders.filter(o => o.type !== 'MARKETING' && o.status === 'PENDIENTE_DOCENTE').length;
            let turnoDiag = `${typeof marsDot === 'function' ? marsDot('green') : ''}<span>Aún no hay compras enviadas por el Dpto. Técnico (I+D) en SUPER-MARSKET.</span>`;
            if (pendFinCount > 0) turnoDiag = `${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Turno de Finanzas: hay ${pendFinCount} orden(es) esperando autorización presupuestaria antes de llegar a Taller.</span>`;
            else if (pendDocCount > 0) turnoDiag = `${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Turno de Aduana Docente: hay ${pendDocCount} compra(s) B2B esperando validación de Coordinación.</span>`;
            ordersTabContentHtml = `
            <div class="terminal-border border-dashed p-6 sm:p-8 text-center text-xs bg-black/40 space-y-3">
                <p class="text-slate-200 font-mono font-bold uppercase">Sin órdenes aprobadas esperando recepción en Taller</p>
                <p class="text-slate-300 font-sans max-w-lg mx-auto flex items-start sm:items-center justify-center gap-1.5">${turnoDiag}</p>
                <button type="button" onclick="ui.navigate('orders')" class="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-xs transition-colors">
                    ${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''}<span>Consultar Estado en "Seguimiento de Órdenes" ↗</span>
                </button>
                <details class="max-w-lg mx-auto text-left bg-black/60 border border-slate-800 p-2.5 rounded text-xs">
                    <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿Compañero ausente o atascado?</summary>
                    <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 space-y-2 font-sans">
                        <p>• Mientras llegan pedidos aprobados, puedes revisar la <strong>Bitácora IA</strong> o tus entregas pendientes.</p>
                        <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''} Avisar al profesor</button>
                    </div>
                </details>
            </div>`;
        }

        const executedOrders = allOrders.filter(o => o.status === 'EJECUTADO');
        const executedSummaryHtml = executedOrders.length > 0 ? `
        <details class="mt-4 pt-3 border-t border-slate-800">
            <summary class="min-h-[44px] cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-200 hover:text-mars-cyan select-none">
                <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Ver historial de recepciones completadas en taller (${executedOrders.length})</span></span>
                <span class="text-mars-cyan shrink-0">▼ Ver</span>
            </summary>
            <div class="mt-2 space-y-2 max-h-56 overflow-y-auto pr-1">
                ${executedOrders.map(o => {
                    const pieces = (o.items || []).map(it => `${this.escapeHTML(it.name)} ×${Number(it.qty) || 1}`).join(', ');
                    return `
                    <div class="bg-black/50 border border-slate-800 p-2.5 rounded text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                        <div class="min-w-0">
                            <span class="text-mars-green font-mono font-bold">#${this.escapeHTML(o.id)}</span>
                            <span class="text-slate-400 font-mono text-[11px] ml-1.5">${this.escapeHTML(o.date || '--')}</span>
                            <p class="text-slate-200 font-sans mt-0.5 break-words">${pieces || 'Sin desglose'}</p>
                        </div>
                        <span class="text-mars-cyan font-mono font-bold shrink-0">${Number(o.total || 0).toFixed(2)} €v</span>
                    </div>`;
                }).join('')}
            </div>
        </details>` : '';

        const ordersPanelHtml = `
        <div id="ops-orders-tracking-panel" class="mt-6 terminal-border bg-mars-card p-4 sm:p-6 border-t-4 border-t-mars-green">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 border-b border-mars-border pb-3 gap-3">
                <div class="flex items-center gap-3.5 min-w-0 flex-1">
                    ${this.renderCompanyLogoHtml(co, 'w-14 h-14 sm:w-16 sm:h-16')}
                    <div class="min-w-0 flex-1">
                        <h2 class="font-orbitron text-mars-green text-sm sm:text-base uppercase tracking-tighter flex items-center gap-2 flex-wrap">
                            <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('package', 'w-4 h-4 shrink-0') : ''}<span>Recepción de Compras</span></span>
                            <span class="text-[10px] font-mono text-mars-green bg-mars-green/10 px-2 py-0.5 border border-mars-green/30 font-bold">${approvedOrders.length} LISTAS</span>
                        </h2>
                        <p class="text-xs text-slate-300 font-sans mt-0.5">Al confirmar la recepción, las piezas pasan automáticamente al Taller del Técnico y se descuentan del saldo.</p>
                    </div>
                </div>
                <button type="button" onclick="ui.navigate('orders')" class="shrink-0 w-full sm:w-auto justify-center min-h-[44px] px-3.5 py-2 bg-black border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold uppercase text-xs transition-colors flex items-center gap-2 whitespace-normal sm:whitespace-nowrap leading-tight text-center">
                    ${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''}<span>Seguimiento Completo de Órdenes ↗</span>
                </button>
            </div>
            <div>
                ${ordersTabContentHtml}
            </div>
            ${executedSummaryHtml}
        </div>`;

        const currentHoja = co.deliverables?.hoja_taller_fyq;
        const hojaStatus = currentHoja?.status || 'DRAFT_TECNICO';
        const hojaUrl = currentHoja?.driveUrl || '';
        const isHojaLocked = !state.user?.admin && (typeof this.isDeliverableLocked === 'function') && this.isDeliverableLocked('hoja_taller_fyq', co);
        const historyTimelineHtml = this.renderHojaTallerHistoryHtml ? this.renderHojaTallerHistoryHtml(currentHoja) : '';

        let hojaWorkshopHtml = '';
        if (!currentHoja || hojaStatus === 'DRAFT_TECNICO') {
            hojaWorkshopHtml = `
            <div id="ops-hoja-taller-panel" class="terminal-border bg-mars-card p-4 sm:p-6 border-l-4 border-l-slate-600 mb-6 w-full">
                <div class="flex flex-col sm:flex-row justify-between items-start mb-2 gap-2">
                    <div>
                        <span class="text-xs font-bold uppercase text-slate-300 bg-slate-800 px-2.5 py-1 tracking-wider">[CANAL I+D ⇄ TALLER // FYQ 10%]</span>
                        <h3 class="text-white font-orbitron mt-2 uppercase text-sm sm:text-base font-bold">Hoja de Taller: BOM e Histórico de Montaje</h3>
                    </div>
                    <span class="text-xs font-mono font-bold ${currentHoja?.lastWorkshopCheckAt ? 'text-mars-green bg-mars-green/10 border border-mars-green/40' : 'text-slate-300 bg-slate-900 border border-slate-700'} px-2.5 py-1 rounded inline-flex items-center gap-1">${currentHoja?.lastWorkshopCheckAt ? '<span>✓ ÚLTIMA ITERACIÓN OK</span>' : `${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>EN DISEÑO POR TÉCNICO</span>`}</span>
                </div>
                ${ui.renderWorkflowTracker(['I+D (BOM)', 'Taller (Montaje)', 'CEO (Aval · Fase III)', 'Docente FyQ'], 0)}
                <p class="text-xs text-slate-300 font-sans">El departamento Técnico (I+D) está configurando la lista de piezas (BOM) y la especificación en Google Docs. En cuanto envíe una iteración a Taller, podrás verificar el montaje o registrar incidencias en el histórico.</p>
                <details class="mt-3 bg-black/60 border border-slate-800 p-2.5 rounded text-xs">
                    <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿Bloqueado esperando a Técnico o Finanzas? Qué adelantar hoy</summary>
                    <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 space-y-2">
                        <p>• Audita prompts en <strong class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bot', 'w-3.5 h-3.5 shrink-0') : ''}<span>Bitácora IA</span></strong> o avanza tus <strong>entregables de Matemáticas (Fase II) / Bitácora 4A-4B</strong>.</p>
                        <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Si el bloqueo persiste: Avisar al profesorado (Buzón confidencial) ➔</button>
                    </div>
                </details>
                ${historyTimelineHtml}
            </div>`;
        } else if (hojaStatus === 'DEVUELTO_A_TECNICO') {
            hojaWorkshopHtml = `
            <div id="ops-hoja-taller-panel" class="terminal-border bg-mars-card p-4 sm:p-6 border-l-4 border-l-amber-500 mb-6 w-full">
                <div class="flex flex-col sm:flex-row justify-between items-start mb-2 gap-2">
                    <div>
                        <span class="text-xs font-bold uppercase text-amber-400 bg-amber-950/40 border border-amber-500/40 px-2.5 py-1 tracking-wider">[CANAL I+D ⇄ TALLER // FYQ 10%]</span>
                        <h3 class="text-white font-orbitron mt-2 uppercase text-sm sm:text-base font-bold">Hoja de Taller: BOM e Histórico de Montaje</h3>
                    </div>
                    <span class="text-xs font-mono font-bold text-amber-400 bg-amber-950/40 border border-amber-500 px-2.5 py-1 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>DEVUELTO A TÉCNICO</span></span>
                </div>
                ${ui.renderWorkflowTracker(['I+D (BOM)', 'Taller (Montaje)', 'CEO (Aval · Fase III)', 'Docente FyQ'], 0)}
                <div class="bg-amber-950/40 border border-amber-500/50 p-2.5 my-2 text-xs text-amber-300 font-sans">
                    <strong>Incidencia reportada a I+D:</strong> ${this.escapeHTML(currentHoja.returnReason || currentHoja.returnReasonId || 'Incidencia de taller')}
                </div>
                ${currentHoja.returnDriveUrl ? `
                <div class="my-2">
                    <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(currentHoja.returnDriveUrl) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 text-xs bg-amber-950/60 text-amber-300 border border-amber-400 rounded hover:bg-amber-900/60 transition-colors font-bold uppercase">
                        ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir Registro de Incidencias en Google Docs ↗</span>
                    </a>
                </div>` : ''}
                <p class="text-xs text-slate-300 font-sans">Esperando que Técnico subsane el diseño en Google Docs y envíe la siguiente iteración a Taller.</p>
                <details class="mt-3 bg-black/60 border border-slate-800 p-2.5 rounded text-xs">
                    <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿Compañero ausente o atascado?</summary>
                    <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 space-y-2 font-sans">
                        <p>• Mientras Técnico subsana la Hoja de Taller, puedes revisar la <strong>Bitácora IA</strong> o tus entregables.</p>
                        <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''} Avisar al profesor</button>
                    </div>
                </details>
                ${historyTimelineHtml}
            </div>`;
        } else if (hojaStatus === 'EN_TALLER_OPERARIO') {
            hojaWorkshopHtml = `
            <div id="ops-hoja-taller-panel" class="terminal-border bg-mars-card p-4 sm:p-6 border-l-4 border-l-cyan-400 mb-6 w-full">
                <div class="flex flex-col sm:flex-row justify-between items-start mb-2 gap-2">
                    <div>
                        <span class="text-xs font-bold uppercase text-cyan-400 bg-cyan-950/40 border border-cyan-500/40 px-2.5 py-1 tracking-wider">[PASO 2/4: EN TALLER FÍSICO // FYQ 10%]</span>
                        <h3 class="text-white font-orbitron mt-2 uppercase text-sm sm:text-base font-bold">Hoja de Taller: BOM e Histórico de Montaje</h3>
                    </div>
                    <span class="text-xs font-mono font-bold text-cyan-300 bg-cyan-950/60 border border-cyan-500 px-2.5 py-1 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4 shrink-0') : ''}<span>EN TALLER (OPERARIO)</span></span>
                </div>
                ${ui.renderWorkflowTracker(['I+D (BOM)', 'Taller (Montaje)', 'CEO (Aval · Fase III)', 'Docente FyQ'], 1)}
                <p class="text-xs text-slate-300 font-sans mb-3">Revisa el montaje físico del cohete respecto al BOM documentado por Técnico. Cada validación o incidencia queda guardada en el histórico para elaborar la entrega final en Fase III.</p>
                ${(() => {
                    const resolvedBom = (Array.isArray(co.bom) ? co.bom : []).map(b => {
                        if (b && typeof b === 'object') {
                            return { name: b.name || 'Pieza', qty: Number(b.qty) || 1, price: Number(b.price) || 0 };
                        }
                        const keyStr = String(b || '');
                        const dashIdx = keyStr.lastIndexOf('-');
                        if (dashIdx <= 0) return null;
                        const ordId = keyStr.slice(0, dashIdx);
                        const itemIdx = Number(keyStr.slice(dashIdx + 1));
                        const ord = (co.orders || []).find(o => String(o.id) === ordId);
                        const it = ord?.items?.[itemIdx];
                        if (!it || (!it.executed && ord.status !== 'EJECUTADO' && ord.status !== 'COMPLETADO')) return null;
                        if (['VENDIDO', 'EN_VENTA', 'EN_ADUANA', 'PENDIENTE_FINANZAS', 'RECHAZADO_FINANZAS'].includes(it.b2bStatus)) return null;
                        return { name: it.name || 'Pieza', qty: Number(it.qty) || 1, price: Number(it.price) || 0 };
                    }).filter(Boolean);
                    if (resolvedBom.length === 0) return '';
                    const bomSum = resolvedBom.reduce((acc, r) => acc + (r.price * r.qty), 0);
                    return `
                <div class="mb-4 bg-black/60 border border-slate-800 p-3 rounded">
                    <div class="flex justify-between items-center gap-2 mb-2">
                        <span class="text-[11px] font-mono font-bold text-mars-cyan uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-4 h-4 shrink-0') : ''}<span>Lista de Piezas del Cohete (BOM · Solo Lectura):</span></span>
                        <span class="text-xs font-mono font-black text-mars-green">${bomSum.toFixed(2)} €v</span>
                    </div>
                    <ul class="space-y-1 text-xs font-mono">
                        ${resolvedBom.map(r => `<li class="flex justify-between gap-2 text-slate-200 border-b border-slate-900 pb-1 last:border-0"><span>• ${this.escapeHTML(r.name)} (x${r.qty})</span><span class="text-mars-green shrink-0">${(r.price * r.qty).toFixed(2)} €v</span></li>`).join('')}
                    </ul>
                </div>`;
                })()}
                <div class="mb-4">
                    <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(hojaUrl) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs bg-cyan-950/60 text-cyan-300 border border-cyan-500/50 rounded font-mono hover:bg-cyan-900/60 transition-colors">
                        ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Inspeccionar Hoja de Taller y BOM en Docs ↗</span>
                    </a>
                </div>
                ${isOperario ? `
                <div class="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-800">
                    <button type="button" onclick="ui.opsValidateHojaTaller()" class="min-h-[44px] flex-1 bg-mars-green text-black font-black uppercase text-xs px-4 py-2.5 hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,102,0.3)] inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>${isHojaLocked ? 'Validar montaje' : 'Validar y remitir al CEO'}</span></button>
                    <button type="button" onclick="ui.modalTallerReturnReason()" class="min-h-[44px] flex-1 bg-mars-magenta/20 border border-mars-magenta text-mars-magenta font-black uppercase text-xs px-4 py-2.5 hover:bg-mars-magenta hover:text-white transition-all">↩ Devolver a Técnico</button>
                </div>` : `
                <div class="p-3 bg-slate-950 border border-slate-800 text-xs text-slate-400 font-sans flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Turno de Operaciones e IA (o su Auxiliar vinculado).</span></div>`}
                ${isHojaLocked ? `<p class="text-[11px] text-cyan-300 font-sans mt-2 flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0 mt-0.5') : ''}<span>La elevación oficial al CEO y al profesor de FyQ se habilitará en <strong>Fase III (15/02/2027)</strong>.</span></p>` : ''}
                ${historyTimelineHtml}
            </div>`;
        } else if (hojaStatus === 'SUBMITTED_TO_CEO') {
            hojaWorkshopHtml = `
            <div id="ops-hoja-taller-panel" class="terminal-border bg-mars-card p-4 sm:p-6 border-l-4 border-l-mars-pink mb-6 w-full">
                <div class="flex flex-col sm:flex-row justify-between items-start mb-2 gap-2">
                    <div>
                        <span class="text-xs font-bold uppercase text-mars-pink-soft bg-mars-pink/15 border border-mars-pink/60 px-2.5 py-1 tracking-wider">[PASO 3/4: VISADO CEO // FYQ 10%]</span>
                        <h3 class="text-white font-orbitron mt-2 uppercase text-sm sm:text-base font-bold">Hoja de Taller: BOM e Histórico de Montaje</h3>
                    </div>
                    <span class="text-xs font-mono font-bold text-mars-pink-soft bg-mars-pink/15 border border-mars-pink/60 px-2.5 py-1 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>REMITIDO AL CEO</span></span>
                </div>
                ${ui.renderWorkflowTracker(['I+D (BOM)', 'Taller (Montaje)', 'CEO (Aval · Fase III)', 'Docente FyQ'], 2)}
                <p class="text-xs text-slate-300 font-sans mb-2">Has validado el ensamble físico en taller. El entregable está pendiente de visado formal por el CEO hacia el profesor de FyQ.</p>
                <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(hojaUrl) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-mars-pink/15 text-mars-pink-soft border border-mars-pink/60 rounded font-mono"><span>Ver Documento Drive ↗</span></a>
                <details class="mt-3 bg-black/60 border border-slate-800 p-2.5 rounded text-xs">
                    <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-amber-300 font-mono font-bold select-none">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} ¿Compañero ausente o atascado?</summary>
                    <div class="mt-2 pt-2 border-t border-slate-800 text-slate-300 space-y-2 font-sans">
                        <p>• Mientras el CEO visa la Hoja de Taller, puedes avanzar la <strong>Bitácora IA</strong> o tus entregas pendientes.</p>
                        <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/70 border border-red-500/50 text-red-200 hover:bg-red-800 text-xs font-bold uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''} Avisar al profesor</button>
                    </div>
                </details>
                ${historyTimelineHtml}
            </div>`;
        } else if (hojaStatus === 'CEO_REVISION') {
            const isTeacherRetHoja = Boolean(currentHoja?.returnByTeacher);
            const retOriginTitle = isTeacherRetHoja ? 'DEVUELTO POR DOCENTE FYQ' : 'DEVUELTO POR CEO';
            const retOriginMsg = isTeacherRetHoja
                ? 'El profesorado de FyQ ha devuelto la Hoja de Taller para subsanar. Revisa el montaje/documento y vuelve a validar cuando esté corregido.'
                : 'El CEO ha devuelto la Hoja de Taller. Revisa las piezas en taller y vuelve a validar cuando esté subsanado.';
            const retDriveBtn = (currentHoja?.returnDriveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(currentHoja.returnDriveUrl)))
                ? `<div class="my-2"><a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(currentHoja.returnDriveUrl) : encodeURI(currentHoja.returnDriveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-red-950/60 border border-red-400/60 text-red-200 hover:bg-red-900/60 rounded font-mono font-bold">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver Correcciones en Google Drive ↗</span></a></div>`
                : '';
            hojaWorkshopHtml = `
            <div id="ops-hoja-taller-panel" class="terminal-border bg-mars-card p-4 sm:p-6 border-l-4 border-l-mars-magenta mb-6 w-full">
                <div class="flex flex-col sm:flex-row justify-between items-start mb-2 gap-2">
                    <div>
                        <span class="text-xs font-bold uppercase text-mars-magenta bg-mars-magenta/20 border border-mars-magenta px-2.5 py-1 tracking-wider">[${isTeacherRetHoja ? 'SUBSANACIÓN DOCENTE FYQ' : 'REVISIÓN REQUERIDA POR CEO'}]</span>
                        <h3 class="text-white font-orbitron mt-2 uppercase text-sm sm:text-base font-bold">Hoja de Taller: BOM e Histórico de Montaje</h3>
                    </div>
                    <span class="text-xs font-mono font-bold text-mars-magenta bg-mars-magenta/20 border border-mars-magenta px-2.5 py-1 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>${retOriginTitle}</span></span>
                </div>
                ${ui.renderWorkflowTracker(['I+D (BOM)', 'Taller (Montaje)', 'CEO (Aval · Fase III)', 'Docente FyQ'], 2)}
                <div class="bg-red-950/40 border border-red-500/50 p-2.5 my-2 text-xs text-red-300 font-sans">
                    <strong>Motivo de Devolución (${isTeacherRetHoja ? 'Docente FyQ' : 'CEO'}):</strong> ${this.escapeHTML(currentHoja?.returnReason || currentHoja?.returnReasonId || 'Requiere subsanación')}
                </div>
                ${retDriveBtn}
                <p class="text-xs text-slate-300 font-sans mb-3">${retOriginMsg}</p>
                ${isOperario ? `
                <div class="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-800">
                    <button type="button" onclick="ui.opsValidateHojaTaller()" class="min-h-[44px] flex-1 bg-mars-green text-black font-black uppercase text-xs px-4 py-2.5 hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,102,0.3)] inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>${isHojaLocked ? 'Validar montaje' : 'Validar y remitir al CEO'}</span></button>
                    <button type="button" onclick="ui.modalTallerReturnReason()" class="min-h-[44px] flex-1 bg-mars-magenta/20 border border-mars-magenta text-mars-magenta font-black uppercase text-xs px-4 py-2.5 hover:bg-mars-magenta hover:text-white transition-all">↩ Devolver a Técnico</button>
                    <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(hojaUrl) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs bg-cyan-950/60 text-cyan-300 border border-cyan-500/50 rounded font-mono hover:bg-cyan-900/60 transition-colors"><span>Ver Documento Drive ↗</span></a>
                </div>` : `
                <div class="p-3 bg-slate-950 border border-slate-800 text-xs text-slate-400 font-sans flex items-center justify-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Turno de Operaciones e IA (o su Auxiliar vinculado).</span></div>`}
                ${historyTimelineHtml}
            </div>`;
        } else if (hojaStatus === 'DELIVERED_TO_TEACHER') {
            hojaWorkshopHtml = `
            <div id="ops-hoja-taller-panel" class="terminal-border bg-mars-card p-4 sm:p-6 border-l-4 border-l-mars-green mb-6 w-full">
                <div class="flex flex-col sm:flex-row justify-between items-start mb-2 gap-2">
                    <div>
                        <span class="text-xs font-bold uppercase text-mars-green bg-mars-green/10 border border-mars-green/40 px-2.5 py-1 tracking-wider">[EVALUACIÓN OFICIAL FYQ // 10%]</span>
                        <h3 class="text-white font-orbitron mt-2 uppercase text-sm sm:text-base font-bold">Hoja de Taller: BOM e Histórico de Montaje</h3>
                    </div>
                    <span class="text-xs font-mono font-bold text-mars-green bg-mars-green/10 border border-mars-green/30 px-2.5 py-1 rounded">✓ VISADO Y ENTREGADO A FYQ</span>
                </div>
                ${ui.renderWorkflowTracker(['I+D (BOM)', 'Taller (Montaje)', 'CEO (Aval · Fase III)', 'Docente FyQ'], 4)}
                <p class="text-xs text-slate-300 font-sans mb-2">El CEO ha visado y remitido la Hoja de Taller al profesor de Física y Química para su evaluación oficial.</p>
                <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(hojaUrl) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono"><span>Abrir Documento Oficial Drive ↗</span></a>
                ${historyTimelineHtml}
            </div>`;
        }
        const curOpsPhase = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        const hasPendingLogistics = (co.orders || []).some(o => (o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE') && o.type !== 'MARKETING');
        const hasActiveHojaIteration = Boolean(currentHoja && (hojaStatus !== 'DRAFT_TECNICO' || (Array.isArray(currentHoja.history) && currentHoja.history.length > 0)));
        const isPhaseIOpsQuiet = (curOpsPhase === 'I' && !hasActiveHojaIteration && !hasPendingLogistics);

        const hojaHtml = isPhaseIOpsQuiet ? `
        <details class="terminal-border bg-mars-card/80 border border-slate-800 rounded mb-6">
            <summary class="min-h-[44px] px-4 py-3 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-white select-none">
                <span>🛠️ Canal I+D ⇄ Taller: Hoja de Taller e Histórico (Entrega final en Fase III)</span>
                <span class="text-mars-cyan shrink-0">▼ Ver</span>
            </summary>
            <div class="p-2 pt-0">
                <details class="mb-3 px-1 pt-2">
                    <summary class="min-h-[44px] flex items-center gap-2 cursor-pointer text-xs font-mono text-mars-cyan hover:text-white select-none">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Ver plantilla oficial de Hoja de Taller ▾</summary>
                    <div class="pt-1">${this.renderDocTemplateBtn('DOC_10_HOJA_TALLER')}</div>
                </details>
                ${hojaWorkshopHtml}
            </div>
        </details>` : `
            <details class="mb-3 bg-black/40 border border-slate-800 rounded">
                <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 cursor-pointer text-xs font-mono text-mars-cyan hover:text-white select-none">
                    <span>📄 Plantilla oficial de Hoja de Taller</span>
                    <span class="shrink-0">▾</span>
                </summary>
                <div class="p-2 pt-0">${this.renderDocTemplateBtn('DOC_10_HOJA_TALLER')}</div>
            </details>
            ${hojaWorkshopHtml}
        `;

        const showOrdersFirst = approvedOrders.length > 0 && hojaStatus !== 'EN_TALLER_OPERARIO' && hojaStatus !== 'CEO_REVISION';
        const flightTestsArr = Array.isArray(co.flightTests) ? co.flightTests : [];
        const opsFlightsReadOnlyHtml = `
        <details class="terminal-border bg-mars-card/80 border border-slate-800 rounded mt-6">
            <summary class="min-h-[44px] px-4 py-3 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-mars-cyan hover:text-white select-none font-bold">
                <span>📊 Ensayos de Vuelo I+D (Solo Lectura · Datos para Matemáticas Fase II · ${flightTestsArr.length})</span>
                <span class="shrink-0">▼ Ver</span>
            </summary>
            <div class="p-3 pt-0 border-t border-slate-800/80 text-xs">
                ${flightTestsArr.length === 0 ? `<p class="text-slate-400 italic py-2">Aún no hay ensayos de vuelo registrados por I+D.</p>` : `
                <div class="space-y-2 pt-2">
                    ${flightTestsArr.map((ft, idx) => {
                        const hRaw = ft.heightMm !== undefined ? Number(ft.heightMm) : (Number(ft.heightM || 0) * 1000);
                        const hMm = (ft.verified && ft.heightVerifiedMm != null && Number.isFinite(Number(ft.heightVerifiedMm)) && Number(ft.heightVerifiedMm) > 0) ? Number(ft.heightVerifiedMm) : hRaw;
                        const cVal = (ft.verified && ft.costVerifiedEurV != null && Number.isFinite(Number(ft.costVerifiedEurV)) && Number(ft.costVerifiedEurV) > 0) ? Number(ft.costVerifiedEurV) : Number(ft.costEurV || 0);
                        const eVal = (ft.verified && cVal > 0) ? (hMm / cVal) : Number(ft.efficiency || 0);
                        return `
                        <div class="bg-black/60 border border-slate-800 p-2.5 rounded flex flex-wrap justify-between items-center gap-2 font-mono">
                            <div class="min-w-0">
                                <span class="text-white font-bold">#${idx + 1} · ${this.escapeHTML(ft.bottle || 'Cohete')}${ft.verified ? ' <span class="text-emerald-300 font-bold">✅ Oficial</span>' : ''}</span>
                                <span class="block text-[11px] text-slate-400">${this.escapeHTML(String(ft.date || '').slice(0, 10))} · Altura: ${hMm.toFixed(0)} mm · Coste: ${cVal.toFixed(2)} €v</span>
                            </div>
                            <span class="text-mars-green font-black">E = ${eVal.toFixed(2)}</span>
                        </div>`;
                    }).join('')}
                </div>`}
            </div>
        </details>`;
        wrapper.innerHTML = `
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
                <h2 class="font-orbitron text-mars-cyan text-lg sm:text-xl uppercase tracking-tighter">Taller de Recepción y Ensamble</h2>
            </div>
            ${showOrdersFirst ? `${ordersPanelHtml}${hojaHtml}` : `${hojaHtml}${ordersPanelHtml}`}
            ${opsFlightsReadOnlyHtml}
        `;
        el.appendChild(wrapper);
    },

    async executePhysicalOrder(oid, skipPartialConfirm = false) {
        if (!state.user) return;
        const isOperario = (this.getEffectiveRole() === 'OPERACIONES_IA' || Boolean(state.user.admin));
        if (!isOperario) {
            return this.notify("Acceso restringido: Solo Operaciones e IA (o su Auxiliar vinculado) puede registrar compras reales físicas.", "error");
        }

        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        
        co.orders = co.orders || [];
        co.realCosts = co.realCosts || [];
        
        const order = co.orders.find(o => String(o.id) === String(oid));
        if(!order) return this.notify("Orden no encontrada.", "error");
        if (order.status !== 'APROBADO_FINANZAS' && order.status !== 'APROBADO_DOCENTE' && order.status !== 'PARCIAL_EJECUTADO') {
            return this.notify("Esta orden ya ha sido ejecutada o aún no está autorizada.", "info");
        }

        const isB2B = order.type === 'B2B_BUY_REQUEST' || !!order.offerId;
        if (typeof state.recalculateBalance === 'function') state.recalculateBalance(co);
        if (!isB2B && this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }

        const checkedEntries = [];
        let chargeNowEurV = 0;
        let realCostsToLog = [];
        let uncheckedPendingCount = 0;

        for (let i = 0; i < order.items.length; i++) {
            const origItem = order.items[i];
            if (origItem && origItem.executed) continue;

            const cb = document.getElementById(`assembled-${order.id}-${i}`);
            const eurInput = document.getElementById(`real-eur-${order.id}-${i}`);
            const shopInput = document.getElementById(`real-shop-${order.id}-${i}`);

            if (cb && cb.checked) {
                const rawEur = eurInput ? String(eurInput.value || '').trim().replace(',', '.') : '';
                const strictEurPattern = /^[0-9]+(\.[0-9]+)?$/;
                const parsedEur = isB2B ? (rawEur === '' ? 0 : (strictEurPattern.test(rawEur) ? parseFloat(rawEur) : NaN)) : (strictEurPattern.test(rawEur) ? parseFloat(rawEur) : NaN);
                const valEur = Number.isFinite(parsedEur) ? Math.round(parsedEur * 100) / 100 : NaN;
                const valShop = isB2B ? 'Mercado B2B' : (shopInput ? this.cleanInput(shopInput.value) : '');

                const focusOpsInvalid = (fieldEl) => {
                    if (!fieldEl) return;
                    if (this.highlightInvalidField) this.highlightInvalidField('', fieldEl);
                    if (typeof fieldEl.scrollIntoView === 'function') fieldEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    if (typeof fieldEl.focus === 'function') fieldEl.focus();
                };

                if (rawEur === '' && !isB2B) {
                    focusOpsInvalid(eurInput);
                    return this.notify(`Indica el precio estimado en tienda (> 0,00 €, aunque el material venga de casa o sea reciclado) para: ${origItem.name}`, "warning");
                }
                if (!Number.isFinite(valEur) || (!isB2B && valEur < 0.01) || valEur < 0 || valEur > 10000) {
                    focusOpsInvalid(eurInput);
                    return this.notify(isB2B ? `Coste inválido en 2.ª mano (0–10.000 €) para: ${origItem.name}` : `Indica el precio estimado en tienda (> 0,00 €, aunque el material venga de casa o sea reciclado; máx. 10.000 €) para: ${origItem.name}`, "warning");
                }
                if (!valShop) {
                    focusOpsInvalid(shopInput);
                    return this.notify(`Selecciona el comercio de adquisición para: ${origItem.name}`, "warning");
                }
                checkedEntries.push({ idx: i, valEur, valShop });
                const itemQty = Number(origItem.qty) || 1;
                const hasOrigLt = origItem.lineTotal !== undefined && origItem.lineTotal !== null && origItem.lineTotal !== '' && Number.isFinite(Number(origItem.lineTotal));
                chargeNowEurV += hasOrigLt ? Number(origItem.lineTotal) : ((Number(origItem.price) || 0) * itemQty);
                realCostsToLog.push({ id: 'RC-' + Date.now() + '-' + i, date: new Date().toLocaleDateString(), item: origItem.name, eur: valEur, shop: valShop, ticketUrl: null, qty: itemQty });
            } else {
                uncheckedPendingCount++;
            }
        }

        if (checkedEntries.length === 0) return this.notify("Debes marcar al menos un componente pendiente como comprado/ensamblado.", "warning");
        chargeNowEurV = Math.round((chargeNowEurV + Number.EPSILON) * 100) / 100;
        if (!isB2B && co.balance < chargeNowEurV) return this.notify("Fondos virtuales insuficientes en la cuenta de la empresa.", "error");

        if (!skipPartialConfirm && typeof this.confirmAction === 'function') {
            const totalEurReal = checkedEntries.reduce((acc, e) => acc + (Number(e.valEur) || 0), 0);
            const partialLine = uncheckedPendingCount > 0
                ? `Quedarán ${uncheckedPendingCount} pieza(s) pendiente(s) en esta misma orden.`
                : 'Se completará la orden y todo pasará al Taller.';
            const realLine = isB2B
                ? 'Pieza de 2.ª mano: no descuenta más €v.'
                : `€ reales anotados: ${totalEurReal.toFixed(2)} € (solo para Economía; no descuenta más €v).`;
            return this.confirmAction(
                uncheckedPendingCount > 0 ? '📦 Confirmar recepción parcial' : '📦 Confirmar recepción en Taller',
                `Vas a recibir ${checkedEntries.length} pieza(s) por ${chargeNowEurV.toFixed(2)} €v. ${partialLine}\n${realLine}`,
                () => this.executePhysicalOrder(oid, true),
                'Sí, Confirmar Recepción'
            );
        }

        const lockKey = 'exec-order-' + order.id;
        if (this.acquireActionLock && !this.acquireActionLock(lockKey, 15000)) return;

        if (typeof state.executeAction === 'function') {
            try {
                const res = await state.executeAction('EXECUTE_PHYSICAL_ORDER', {
                    orderId: order.id,
                    executedIndices: checkedEntries.map(e => e.idx),
                    itemDetails: checkedEntries
                });
                if (res && (res.success || res.ok)) {
                    if (this._opsReceiptDrafts) delete this._opsReceiptDrafts[String(order.id)];
                    const remainingPendingAfter = uncheckedPendingCount;
                    telemetry.log("EJECUCIÓN LOGÍSTICA", `Orden ${isB2B ? 'B2B ' : ''}#${order.id} (${remainingPendingAfter === 0 ? 'completada' : `parcial, quedan ${remainingPendingAfter}`}) por ${chargeNowEurV.toFixed(2)}€v`);
                    if (remainingPendingAfter === 0) {
                        this.notify(`✅ Orden #${order.id} completada. Todos los componentes han pasado a Taller & BOM.`, "success");
                    } else {
                        this.notify(`✅ Registradas ${checkedEntries.length} partida(s). Quedan ${remainingPendingAfter} pendiente(s) en esta misma orden hasta que las compréis.`, "success");
                    }
                    this.render();
                } else {
                    this.notify("❌ " + (res?.message || res?.error || "No se pudo registrar la recepción en el servidor."), "error");
                }
            } finally {
                if (typeof this.releaseActionLock === 'function') this.releaseActionLock(lockKey);
            }
            return;
        }
        if (typeof this.releaseActionLock === 'function') this.releaseActionLock(lockKey);
    },

    viewAILog(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();
        
        const docs = co.deliverables || {};
        co.aiPrompts = co.aiPrompts || [];
        
        const isOps = ['OPERACIONES_IA', 'OPERACIONES'].includes(this.getEffectiveRole(co));
        const wrapper = document.createElement('div');
        wrapper.id = 'ailog-section';
        
        const pendingPrompts = co.aiPrompts.filter(p => p.status === 'PENDIENTE_VALIDACION');
        const rejectedPrompts = co.aiPrompts.filter(p => p.status === 'RECHAZADO');
        const approvedPrompts = co.aiPrompts.filter(p => p.status === 'APROBADO');
        const invalidatedPrompts = co.aiPrompts.filter(p => p.status === 'ANULADO_DOCENTE');
        const fmtAiAuthor = (p) => (p?.submittedBy && p.submittedBy !== p.role) ? `${p.submittedBy} (${p.role})` : (p?.role || '--');

        let pendingHtml = '';
        if (isOps && pendingPrompts.length > 0) {
            pendingHtml = `
            <div class="terminal-border bg-mars-card p-4 sm:p-6 border-t-4 border-t-mars-yellow mb-8">
                <h3 class="font-orbitron text-mars-yellow text-sm sm:text-base mb-4 uppercase tracking-tighter">Prompts Pendientes de Auditoría (${pendingPrompts.length})</h3>
                <div class="space-y-4">
                    ${pendingPrompts.map(p => {
                        const authorLabel = fmtAiAuthor(p);
                        return `
                        <div class="bg-slate-900 border border-mars-yellow/50 p-4 text-xs">
                            <div class="flex flex-wrap justify-between gap-2 mb-2"><span class="text-mars-cyan font-bold uppercase">Autor: ${this.escapeHTML(authorLabel)} | Herramienta: ${this.escapeHTML(p.tool)}</span><span class="text-slate-300">${this.escapeHTML(p.date)}</span></div>
                            <div class="mb-3">
                                ${(p.bitacoraUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(p.bitacoraUrl)) || (p.prompt && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(p.prompt))
                                    ? `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(p.bitacoraUrl || p.prompt) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono"><span>Abrir Registro de Prompt / IA ↗</span></a>`
                                    : `<span class="text-xs text-amber-500/80 font-mono italic">Sin enlace de Google Drive adjunto</span>`
                                }
                            </div>
                            <div class="flex flex-col sm:flex-row gap-3">
                                <button type="button" onclick="ui.validateAIPrompt('${this.escapeJsArg(p.id)}', true)" class="min-h-[44px] bg-mars-green text-black px-4 py-2 text-xs font-bold uppercase hover:bg-white transition-colors">Aprobar y Registrar</button>
                                <button type="button" onclick="ui.validateAIPrompt('${this.escapeJsArg(p.id)}', false)" class="min-h-[44px] bg-mars-magenta text-white px-4 py-2 text-xs font-bold uppercase hover:bg-white hover:text-mars-magenta transition-colors">Devolver</button>
                            </div>
                        </div>
                    `; }).join('')}
                </div>
            </div>`;
        } else if (!isOps && pendingPrompts.length > 0) {
            pendingHtml = `
            <div class="bg-amber-950/30 border border-amber-500/50 p-3.5 rounded mb-6 text-xs">
                <p class="text-amber-300 font-bold uppercase font-mono mb-1.5 flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Reportes de IA en cola de auditoría por Operaciones (${pendingPrompts.length})</span></p>
                <div class="space-y-1 text-slate-200 font-mono text-[11px]">
                    ${pendingPrompts.map(p => `<div>• ${this.escapeHTML(p.tool || 'IA')} — <span class="text-mars-cyan">${this.escapeHTML(fmtAiAuthor(p))}</span> (${this.escapeHTML(p.date || '')})</div>`).join('')}
                </div>
            </div>`;
        }

        const rejectedAiHtml = rejectedPrompts.length > 0 ? `
            <div class="bg-red-950/40 border border-mars-magenta/70 p-4 rounded mb-6 text-xs space-y-2.5">
                <div class="flex flex-wrap justify-between items-center gap-2">
                    <span class="text-mars-magenta font-bold uppercase font-mono inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Fichas de Prompt IA Devueltas para Subsanar (${rejectedPrompts.length})</span></span>
                    ${!state.user?.admin ? `<button type="button" onclick="ui.modalReportAI()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-amber-400 text-black px-3 py-1.5 text-xs font-black uppercase hover:bg-white transition-colors">[ ${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} Registrar Enlace Corregido ]</button>` : ''}
                </div>
                <div class="space-y-2">
                    ${rejectedPrompts.map(p => {
                        const rejUrl = (p.bitacoraUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(p.bitacoraUrl)) ? p.bitacoraUrl : ((p.prompt && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(p.prompt)) ? p.prompt : '');
                        const safeRejUrl = rejUrl && this.sanitizeDriveUrl ? this.sanitizeDriveUrl(rejUrl) : '';
                        return `
                        <div class="bg-black/60 border border-red-500/40 p-2.5 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                            <div class="min-w-0">
                                <span class="text-white font-bold uppercase font-mono">${this.escapeHTML(p.tool || 'IA')} (${this.escapeHTML(fmtAiAuthor(p))})</span>
                                <p class="text-red-200 font-sans mt-0.5 break-words">Motivo: "${this.escapeHTML(p.rejectReason || 'Requiere subsanación ética o de permisos.')}"</p>
                                ${safeRejUrl ? `<a href="${safeRejUrl}" target="_blank" rel="noopener noreferrer" class="mt-1.5 inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1 bg-slate-900 border border-cyan-500/40 text-cyan-300 text-xs font-mono rounded hover:bg-cyan-950">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Abrir Ficha Devuelta ↗</a>` : ''}
                            </div>
                            <div class="flex items-center gap-2 shrink-0">
                                <span class="text-[11px] text-slate-400 font-mono">${this.escapeHTML(p.date || '')}</span>
                                ${isOps ? `<button type="button" onclick="ui.archiveRejectedAIPrompt('${this.escapeJsArg(p.id)}')" class="min-h-[44px] px-3 py-1 bg-slate-900 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-950/60 text-xs font-bold uppercase rounded">[ ✓ Archivar ]</button>` : ''}
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            </div>` : '';

        const curPhaseKey = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        const decDoc = (co.deliverables || {}).decisionDiary_dec;
        const decSt = (typeof decDoc === 'object' && decDoc) ? decDoc.status : (typeof decDoc === 'string' && decDoc ? 'DELIVERED_TO_TEACHER' : 'PENDING');
        const isDecDone = ['DELIVERED_TO_TEACHER', 'REVIEWED', 'ACCEPTED'].includes(decSt);
        const isDecReturned = ['CEO_REVISION', 'RETURNED_BY_CEO', 'RETURNED_BY_TEACHER'].includes(decSt);
        // En Fase III, si 4A sigue pendiente o devuelta para subsanar, priorizar 4A en lugar de ocultarla tras 4B bloqueada
        const bitacoraDocKey = (isDecReturned || (!isDecDone && curPhaseKey !== 'IV'))
            ? 'decisionDiary_dec'
            : ((curPhaseKey === 'III' || curPhaseKey === 'IV' || isDecDone) ? 'decisionDiary_apr' : 'decisionDiary_dec');
        const bitacoraPhaseTarget = bitacoraDocKey === 'decisionDiary_dec' ? 'I' : 'IV';
        const bitacoraDoc = (co.deliverables || {})[bitacoraDocKey];
        const bitacoraStatus = (typeof bitacoraDoc === 'object' && bitacoraDoc) ? bitacoraDoc.status : (typeof bitacoraDoc === 'string' && bitacoraDoc ? 'DELIVERED_TO_TEACHER' : 'PENDING');
        
        let bitacoraBadge = `<span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-amber-400 border border-amber-500/40 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>PENDIENTE</span></span>`;
        if (bitacoraStatus === 'SUBMITTED_TO_CEO') {
            bitacoraBadge = `<span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-400 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>EN REVISIÓN CEO</span></span>`;
        } else if (bitacoraStatus === 'DELIVERED_TO_TEACHER') {
            bitacoraBadge = `<span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-mars-green/10 border border-mars-green/40 text-mars-green inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>ENTREGADO A DOCENTE</span></span>`;
        } else if (bitacoraStatus === 'CEO_REVISION' || bitacoraStatus === 'RETURNED_BY_CEO' || bitacoraStatus === 'RETURNED_BY_TEACHER') {
            bitacoraBadge = `<span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-mars-magenta/10 border border-mars-magenta/40 text-mars-magenta inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('red') : ''}<span>SUBSANAR</span></span>`;
        } else if (bitacoraStatus === 'REVIEWED' || bitacoraStatus === 'ACCEPTED') {
            bitacoraBadge = '<span class="text-xs font-mono font-black px-2 py-0.5 rounded bg-mars-green text-black">✓ CALIFICADO</span>';
        }

        const bitacoraReturnHtml = (bitacoraStatus === 'CEO_REVISION' || bitacoraStatus === 'RETURNED_BY_CEO' || bitacoraStatus === 'RETURNED_BY_TEACHER') && bitacoraDoc ? `
            <div class="mb-3 bg-red-950/30 border border-mars-magenta/40 p-3 text-xs">
                <p class="font-bold text-red-300 uppercase mb-1 flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Bitácora devuelta para subsanar:</span></p>
                <p class="text-slate-200">${this.escapeHTML(bitacoraDoc.returnReason || 'Revisar las observaciones antes de reenviar.')}</p>
                ${(bitacoraDoc.returnDriveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(bitacoraDoc.returnDriveUrl))) ? `
                    <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(bitacoraDoc.returnDriveUrl) : encodeURI(bitacoraDoc.returnDriveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="mt-2 inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 bg-slate-900 border border-mars-magenta/40 text-red-300 hover:border-mars-magenta/60 rounded font-mono text-xs">
                        ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Ver Informe de Devolución ↗</span>
                    </a>
                ` : ''}
            </div>` : '';

        const isLockedBitacoraApr = (bitacoraDocKey === 'decisionDiary_apr' && !state.user?.admin && this.isDeliverableLocked(bitacoraDocKey, co));
        const bitacoraSchedCfg = (state.data?.config?.deliverableSchedule && state.data.config.deliverableSchedule[bitacoraDocKey]) || {};
        const bitacoraDefCfg = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(d => d.key === bitacoraDocKey) || {};
        const bitacoraDlRaw = bitacoraSchedCfg.deadline || (state.data?.config?.deadlines && state.data.config.deadlines[bitacoraDocKey]) || bitacoraDefCfg.defaultDate || '';
        const bitacoraDlMs = bitacoraDlRaw ? new Date(bitacoraDlRaw).getTime() : NaN;
        const isBitacoraDueSoon = !isNaN(bitacoraDlMs) && (bitacoraDlMs - Date.now()) <= (7 * 86400000);
        const bitacoraCardHtml = isLockedBitacoraApr ? `
        <div id="ailog-bitacora-section" class="bg-emerald-950/25 border border-emerald-500/40 p-3.5 rounded mb-6 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="${isDecDone ? 'text-emerald-300' : 'text-amber-200'} font-sans inline-flex items-start gap-1">${isDecDone ? '<span>✓</span>' : (typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0 mt-0.5') : '')}<span><strong>2. Entrega trimestral de Liderazgo:</strong> <strong>4A. Cuaderno de Bitácora (Diciembre)</strong> ${isDecDone ? 'ya entregado' : 'pendiente de entrega'} · Próxima entrega: <strong>4B (Abril, Fase IV)</strong>.</span></span>
            <button type="button" onclick="ui.roleDeliverablesPhase='${bitacoraPhaseTarget}'; ui.roleDeliverablesScope='MY_ROLE'; ui.navigate('role_deliverables', { section: 'deliverables', phase: '${bitacoraPhaseTarget}' });" class="min-h-[44px] px-3 py-1.5 bg-black border border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-white font-bold uppercase text-xs rounded">Mis Entregables ➔</button>
        </div>` : `
        <div id="ailog-bitacora-section" class="terminal-border bg-mars-card p-4 sm:p-5 border-l-4 border-l-mars-cyan mb-8">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-mars-border pb-3 mb-3">
                <div>
                    <div class="flex items-center gap-2 mb-1 flex-wrap">
                        <span class="text-xs bg-mars-cyan/20 text-mars-cyan border border-mars-cyan/40 px-2 py-0.5 font-bold uppercase font-mono">2. Entrega Trimestral Oficial</span>
                        <span class="text-xs text-mars-yellow font-bold uppercase font-mono">Liderazgo (LYE • 10%)</span>
                        ${bitacoraBadge}
                    </div>
                    <h3 class="text-white font-orbitron text-sm sm:text-base font-bold uppercase">${bitacoraDocKey === 'decisionDiary_apr' ? '4B. Cuaderno de Bitácora — ABRIL' : '4A. Cuaderno de Bitácora — DICIEMBRE'}</h3>
                </div>
            </div>
            ${bitacoraReturnHtml}
            <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div class="flex flex-wrap items-center gap-2">
                    ${this.renderDocTemplateBtn(bitacoraDocKey, '📄 Ver Modelo Bitácora')}
                    ${(bitacoraDoc?.driveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(bitacoraDoc.driveUrl))) ? `
                        <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(bitacoraDoc.driveUrl) : encodeURI(bitacoraDoc.driveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 border border-slate-700 text-cyan-400 hover:border-cyan-400 font-mono text-xs rounded transition-colors">
                            ${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-3.5 h-3.5 shrink-0') : ''}<span>Abrir Mi Bitácora Entregada ↗</span>
                        </a>
                    ` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    ${isOps ? (
                        this.isDeliverableLocked(bitacoraDocKey, co)
                        ? (() => {
                            const schedBit = (state.data?.config?.deliverableSchedule && state.data.config.deliverableSchedule[bitacoraDocKey]) || {};
                            const defBit = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(d => d.key === bitacoraDocKey) || {};
                            const rawBitOpenDate = schedBit.openDate || defBit.defaultOpenDate;
                            const bitOpenLabel = rawBitOpenDate ? new Date(rawBitOpenDate).toLocaleDateString('es-ES') : 'la próxima fase';
                            return `<button type="button" onclick="ui.notify('🔒 La Bitácora se abre el ${this.escapeJsArg(bitOpenLabel)} según el cronograma oficial.', 'info')" class="min-h-[44px] inline-flex items-center justify-center gap-1 flex-1 sm:flex-initial px-4 py-2.5 bg-slate-900 border border-slate-700 text-slate-400 hover:text-amber-300 hover:border-amber-400/60 font-bold uppercase text-xs text-center transition-colors">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueada por cronograma (ver fecha)</button>`;
                        })()
                        : `<button type="button" onclick="ui.modalSubmitRoleDeliverable('${bitacoraDocKey}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 flex-1 sm:flex-initial px-4 py-2.5 ${isBitacoraDueSoon ? 'bg-mars-cyan text-black hover:bg-white shadow-[0_0_10px_rgba(0,255,204,0.3)]' : 'bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black'} font-black uppercase text-xs transition-all text-center">${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''} Subir Bitácora</button>`
                    ) : `<span class="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 bg-black/60 border border-slate-800 text-slate-400 text-[11px] font-sans">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-3.5 h-3.5 shrink-0') : ''}<span>Subida exclusiva de Operaciones e IA (o su Auxiliar vinculado)</span></span>`}
                    <button type="button" onclick="ui.roleDeliverablesPhase='${curPhaseKey}'; ui.roleDeliverablesScope='MY_ROLE'; ui.navigate('role_deliverables', { section: 'deliverables' });" class="min-h-[44px] flex-1 sm:flex-initial px-3.5 py-2.5 bg-black border border-slate-700 text-slate-300 hover:text-white hover:border-mars-cyan font-bold uppercase text-xs transition-all text-center">
                        Mis Entregables ➔
                    </button>
                </div>
            </div>
        </div>`;

        const invalidatedAiHtml = invalidatedPrompts.length > 0 ? `
            <div class="bg-slate-950/90 border border-mars-magenta/50 p-4 rounded mb-6 text-xs space-y-2">
                <span class="text-red-300 font-bold uppercase font-mono inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Fichas Anuladas por el Profesorado (${invalidatedPrompts.length}) · Solo Lectura</span></span>
                <p class="text-slate-300 font-sans">Estos registros fueron anulados por un docente: no computan para contratos ni medallas y no pueden editarse.</p>
                <div class="space-y-1.5">
                    ${invalidatedPrompts.map(p => {
                        const invUrl = (p.bitacoraUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(p.bitacoraUrl)) ? p.bitacoraUrl : ((p.prompt && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(p.prompt)) ? p.prompt : '');
                        const safeInvUrl = invUrl && this.sanitizeDriveUrl ? this.sanitizeDriveUrl(invUrl) : '';
                        return `
                        <div class="bg-black/60 border border-mars-magenta/30 p-2.5 rounded flex flex-wrap justify-between items-center gap-2">
                            <span class="text-slate-200 font-mono">${this.escapeHTML(fmtAiAuthor(p))} · ${this.escapeHTML(p.tool || 'IA')} (${this.escapeHTML(p.date || '')})</span>
                            ${safeInvUrl ? `<a href="${safeInvUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2.5 py-1 bg-slate-900 border border-slate-700 text-slate-300 hover:text-white rounded font-mono text-xs">Ver Enlace ↗</a>` : ''}
                        </div>`;
                    }).join('')}
                </div>
            </div>` : '';

        const activeDeptFilter = this.aiLogDeptFilter || 'ALL';
        const filteredApprovedPrompts = activeDeptFilter === 'ALL'
            ? approvedPrompts
            : approvedPrompts.filter(p => p.role === activeDeptFilter || (activeDeptFilter === 'OPERACIONES_IA' && p.role === 'OPERACIONES'));

        const hasAuxPrompts = approvedPrompts.some(p => p.role === 'AUXILIAR');
        const deptFilterChips = [
            { k: 'CEO', label: 'CEO' },
            { k: 'TECNICO', label: 'I+D' },
            { k: 'FINANZAS', label: 'FIN' },
            { k: 'MARKETING', label: 'MKT' },
            { k: 'OPERACIONES_IA', label: 'OPS' },
            ...(hasAuxPrompts ? [{ k: 'AUXILIAR', label: 'AUX' }] : [])
        ];
        wrapper.innerHTML = `
            <div class="flex flex-wrap justify-between items-center gap-3 mb-6">
                <div>
                    <h2 class="font-orbitron text-mars-cyan text-lg sm:text-xl uppercase tracking-tighter">Bitácora y Auditoría de Inteligencia Artificial</h2>
                    <p class="text-xs text-slate-300 font-sans mt-0.5"><strong>1. Fichas diarias:</strong> registra cada uso de IA al momento · <strong>2. Entrega trimestral:</strong> recopila las fichas en la Bitácora de Liderazgo.</p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="ui.scrollToAnchor('ailog-bitacora-section')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan px-3.5 py-2.5 text-xs font-bold uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Ir a Entrega trimestral (4A/4B)</button>
                    ${!state.user?.admin ? `<button type="button" onclick="ui.modalReportAI()" class="min-h-[44px] bg-mars-cyan text-black px-4 py-2.5 text-xs font-black uppercase hover:bg-white transition-all">+ Registrar Ficha de Prompt</button>` : ''}
                </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4 text-xs font-sans">
                <div class="bg-slate-900/80 border border-mars-cyan/40 rounded-lg px-3 py-2 text-cyan-200"><strong class="text-mars-cyan">1. Compañero envía</strong> ficha diaria de uso de IA.</div>
                <div class="bg-slate-900/80 border border-amber-400/40 rounded-lg px-3 py-2 text-amber-200"><strong class="text-amber-300">2. Pasa a Fichas Aprobadas</strong> (Operaciones audita y devuelve si falta algo).</div>
                <div class="bg-slate-900/80 border border-emerald-500/40 rounded-lg px-3 py-2 text-emerald-200"><strong class="text-emerald-300">3. Pulsa «Copiar Índice»</strong> y pégalo en tu Bitácora 4A/4B.</div>
            </div>
            ${pendingPrompts.length > 0 ? pendingHtml : ''}
            ${rejectedAiHtml}
            ${invalidatedAiHtml}
            <div class="terminal-border bg-mars-card p-4 sm:p-6 border-t-4 border-t-mars-cyan mb-6">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
                    <h3 class="font-orbitron text-mars-cyan text-sm sm:text-base uppercase tracking-tighter">1. Fichas Diarias de Uso de IA (Aprobadas)</h3>
                    ${approvedPrompts.length > 0 ? `<button type="button" onclick="ui.copyApprovedAiIndex()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''} Copiar Índice de Prompts Aprobados</button>` : ''}
                </div>
                <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-1.5 pb-1 mb-4 border-b border-slate-800">
                    <button type="button" onclick="ui.aiLogDeptFilter='ALL'; ui.render()" class="shrink-0 whitespace-nowrap min-h-[44px] text-xs font-mono px-3 py-1 rounded border transition-colors ${activeDeptFilter === 'ALL' ? 'bg-mars-cyan text-black border-mars-cyan font-black' : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'}">Todos (${approvedPrompts.length})</button>
                    ${deptFilterChips.map(d => {
                        const cnt = approvedPrompts.filter(p => p.role === d.k || (d.k === 'OPERACIONES_IA' && p.role === 'OPERACIONES')).length;
                        const isSel = activeDeptFilter === d.k;
                        return `<button type="button" onclick="ui.aiLogDeptFilter='${d.k}'; ui.render()" class="shrink-0 whitespace-nowrap min-h-[44px] text-xs font-mono px-3 py-1 rounded border transition-colors ${isSel ? 'bg-mars-green text-black border-mars-green font-black' : (cnt > 0 ? 'bg-mars-green/10 border-mars-green/50 text-mars-green font-bold hover:bg-mars-green/20' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white')}">${cnt > 0 ? '✓' : '○'} ${d.label} (${cnt})</button>`;
                    }).join('')}
                </div>
                <div class="space-y-4">
                    ${filteredApprovedPrompts.map(p => {
                        const authorLabel = fmtAiAuthor(p);
                        return `
                        <div class="bg-black/60 border border-mars-cyan/40 p-4 text-xs">
                            <div class="flex flex-wrap justify-between gap-2 border-b border-slate-800 pb-2 mb-2">
                                <span class="text-mars-cyan font-bold uppercase">${this.escapeHTML(authorLabel)} • ${this.escapeHTML(p.tool)}</span>
                                <span class="text-slate-300">${this.escapeHTML(p.date)}</span>
                            </div>
                            <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
                                ${(p.bitacoraUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(p.bitacoraUrl)) || (p.prompt && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(p.prompt))
                                    ? `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(p.bitacoraUrl || p.prompt) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono"><span>Abrir Registro de Prompt / IA ↗</span></a>`
                                    : `<span class="text-xs text-mars-yellow/80 font-mono italic">Sin enlace de Google Drive adjunto</span>`
                                }
                                <div class="flex flex-wrap items-center gap-2">
                                    ${(isOps && !state.user?.admin) ? `<button type="button" onclick="ui.modalRejectAIPrompt('${this.escapeJsArg(String(p.id))}')" class="min-h-[44px] px-3 py-1.5 text-xs bg-amber-950/60 border border-amber-500/60 text-amber-200 hover:bg-amber-400 hover:text-black font-bold uppercase rounded transition-colors">↩ Devolver</button>` : ''}
                                    ${(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD') || String(state.user?.role || '').toUpperCase() === 'LYE') ? `<button type="button" onclick="ui.invalidateAIPromptTeacher('${this.escapeJsArg(co.id || state.user.coId || '')}', '${this.escapeJsArg(String(p.id))}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs bg-red-950/60 border border-mars-magenta/50 text-red-300 hover:bg-mars-magenta hover:text-white font-bold uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''} Anular</button>` : ''}
                                </div>
                            </div>
                        </div>
                    `; }).join('') || (approvedPrompts.length > 0
                        ? `<div class="p-4 bg-black/50 border border-dashed border-slate-700 rounded text-center space-y-2"><p class="text-slate-300 italic text-xs">No hay fichas aprobadas para este departamento.</p><button type="button" onclick="ui.aiLogDeptFilter='ALL'; ui.render()" class="min-h-[44px] px-3 py-1.5 bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded">Ver todos (${approvedPrompts.length})</button></div>`
                        : `<div class="p-4 bg-black/50 border border-dashed border-slate-700 rounded text-center space-y-2"><p class="text-slate-300 italic text-xs">Todavía no habéis registrado ningún uso de IA.</p>${!state.user?.admin ? `<button type="button" onclick="ui.modalReportAI()" class="min-h-[44px] px-3 py-1.5 bg-mars-cyan/15 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded">+ Registrar primera ficha</button>` : ''}</div>`)}
                </div>
            </div>
            ${bitacoraCardHtml}
        `;
        el.appendChild(wrapper);
    },

    async opsValidateHojaTaller(skipConfirm = false) {
        if (!state.user || (this.getEffectiveRole() !== 'OPERACIONES_IA' && !state.user.admin)) {
            return this.notify("Acceso restringido: Solo Operaciones/Operario (o su Auxiliar vinculado) puede visar el ensamble en taller.", "error");
        }
        const co = state.data.companies?.[state.user.coId];
        const isHojaLocked = !state.user.admin && this.isDeliverableLocked && this.isDeliverableLocked('hoja_taller_fyq', co);
        if (!isHojaLocked && !skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🚀 Elevar Hoja de Taller al CEO',
                'Vas a validar el ensamble físico definitivo de Fase III y remitir la Hoja de Taller al CEO para su visado docente. ¿Confirmas que el montaje y el histórico están revisados?',
                () => this.opsValidateHojaTaller(true),
                'Sí, Validar y Remitir al CEO'
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('ops-validate-hoja-' + state.user.coId, 2500)) return;
        try {
            const result = await state.validateHojaTallerByOperator();
            if (!result) {
                this.notify("⚠️ No se pudo validar la Hoja de Taller (verifica que exista una hoja enviada a taller).", "warning");
                return;
            }
            if (result === 'CHECKPOINT_SAVED') {
                this.notify("✅ Montaje verificado en Taller y guardado en el Histórico de Montaje (elevación al CEO en Fase III).", "success");
            } else {
                this.notify("✅ Ensamble físico definitivo validado. Remitido al CEO para visado docente.", "success");
            }
            this.render();
        } catch (err) {
            this.notify("❌ Error al validar la Hoja de Taller. Inténtalo de nuevo.", "error");
        }
    },

    modalTallerReturnReason() {
        if (!state.user || (this.getEffectiveRole() !== 'OPERACIONES_IA' && !state.user.admin)) {
            return this.notify("Acceso restringido: Solo Operaciones/Operario (o su Auxiliar vinculado) puede reportar incidencias de taller.", "error");
        }
        const reasons = typeof WORKSHOP_INCIDENCE_REASONS !== 'undefined' ? WORKSHOP_INCIDENCE_REASONS : [];
        const optionsHtml = reasons.map(r => `<option value="${this.escapeHTML(r.id)}">${this.escapeHTML(r.label)}</option>`).join('');

        const html = `
            <p class="text-xs text-slate-300 mb-3 leading-relaxed">Selecciona la incidencia técnica detectada durante la verificación física en el banco de trabajo. Prohibido el texto libre.</p>
            <div class="bg-cyan-950/40 border border-cyan-500/40 p-3 mb-3 text-xs text-slate-300 leading-relaxed font-sans">
                <p class="font-bold text-cyan-400 uppercase mb-1">📋 Protocolo de Devolución de Taller:</p>
                <p>Para asegurar la trazabilidad sin texto libre (política Zero-Text), documenta las anomalías físicas, fotografías del ensamble o tolerancias erróneas en un documento de Google Docs o Google Drive compartido en Acceso general como <em>"Fomento centros de enseñanza (Lector)"</em>.</p>
            </div>
            <div class="space-y-3">
                <div>
                    <label for="taller-return-reason" class="text-xs text-amber-400 font-bold uppercase block mb-1.5">Causa de Incidencia Tipificada</label>
                    <select id="taller-return-reason" class="w-full min-h-[44px] bg-slate-900 border border-amber-500/50 p-2.5 text-base sm:text-xs text-white outline-none focus:border-amber-400">
                        ${optionsHtml}
                    </select>
                </div>
                <div>
                    <label for="taller-return-drive-url" class="text-xs text-mars-cyan font-bold uppercase block mb-1.5">Enlace a Documento de Incidencias / Evidencias (Google Docs / Drive) *</label>
                    ${(() => {
                        const dt = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('taller-return-drive-url', 'taller-return-perm-check') : { btn: '', checkbox: '' };
                        const coOpsModal = state.data?.companies?.[state.user?.coId];
                        const curHojaUrl = String(coOpsModal?.deliverables?.hoja_taller_fyq?.driveUrl || '').trim();
                        return `
                        <div class="flex flex-col sm:flex-row gap-2">
                            <input type="url" id="taller-return-drive-url" placeholder="https://docs.google.com/document/d/..." onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })" required class="flex-1 min-h-[44px] bg-slate-900 border border-cyan-500/60 p-2.5 text-base sm:text-xs text-white outline-none focus:border-cyan-400 font-mono">
                            ${dt.btn || ''}
                        </div>
                        ${curHojaUrl ? `<button type="button" onclick="const inp=document.getElementById('taller-return-drive-url'); if(inp){inp.value='${this.escapeJsArg(curHojaUrl)}'; if(ui.checkDriveInputLive) ui.checkDriveInputLive(inp);}" class="mt-2 min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-cyan-500/50 text-cyan-300 hover:bg-cyan-950 text-xs font-bold uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''} Usar mismo enlace DOC_10</button>` : ''}
                        <div class="mt-2">${dt.checkbox || ''}</div>`;
                    })()}
                    <p class="text-xs text-slate-400 mt-1">El departamento Técnico revisará este enlace para subsanar los defectos físicos indicados.</p>
                </div>
            </div>
        `;
        const actions = `<button type="button" id="btn-taller-return-reason" onclick="ui.confirmTallerReturnReason()" class="min-h-[44px] bg-amber-400 text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-all w-full sm:w-auto">Confirmar Devolución a I+D</button>`;
        this.showModal("Devolver Hoja de Taller por Incidencia", html, actions);
    },

    async confirmTallerReturnReason() {
        if (!state.user || (this.getEffectiveRole() !== 'OPERACIONES_IA' && !state.user.admin)) return;
        const el = document.getElementById('taller-return-reason');
        const elUrl = document.getElementById('taller-return-drive-url');
        if (!el) return;
        const reasonId = el.value;
        const reasons = typeof WORKSHOP_INCIDENCE_REASONS !== 'undefined' ? WORKSHOP_INCIDENCE_REASONS : [];
        const reasonObj = reasons.find(r => r.id === reasonId);
        const label = reasonObj ? reasonObj.label : reasonId;

        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl ? elUrl.value : '', elUrl, { required: true, label: 'las evidencias de incidencia en taller' })
            : { valid: Boolean(elUrl && this.cleanInput(elUrl.value)), url: elUrl ? this.cleanInput(elUrl.value) : '' };
        if (!urlCheck.valid) return;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('taller-return-perm-check')) return;
        return this.runWithDriveAccessGate(urlCheck.url, elUrl, { label: 'las evidencias de incidencia en taller', submitBtnId: 'btn-taller-return-reason' }, async () => {
            if (this.acquireActionLock && !this.acquireActionLock('ops-return-hoja-' + state.user.coId, 1500)) return;
            const ok = await state.returnHojaTallerByOperator(reasonId, label, urlCheck.url);
            if (!ok) return;
            this.closeModal();
            this.notify("⚠️ Incidencia registrada en Histórico y Hoja de Taller devuelta al departamento Técnico.", "warning");
            this.render();
        });
    },

    modalReportAI() {
        if (!state.user || state.user.admin || !state.data.companies?.[state.user.coId]) return;
        const aiProviders = typeof AUTHORIZED_AI_PROVIDERS !== 'undefined' ? AUTHORIZED_AI_PROVIDERS : [
            "Google Gemini", "OpenAI ChatGPT", "Anthropic Claude", "Microsoft Copilot", "Perplexity AI", "DeepSeek", "Otro autorizado por Coordinación"
        ];
        const lastTool = this._lastAiTool || '';
        const optionsHtml = aiProviders.map(p => `<option value="${this.escapeHTML(p)}" ${p === lastTool ? 'selected' : ''}>${this.escapeHTML(p)}</option>`).join('');
        const effRole = this.getEffectiveRole();
        const isOps = effRole === 'OPERACIONES_IA';
        const roleDisplay = (state.user.role !== effRole) ? `${state.user.role} (${effRole})` : effRole;

        const dtAi = this.renderDriveTestBtnHtml ? this.renderDriveTestBtnHtml('input-bitacora-url', 'input-bitacora-perm-check') : { btn: '', checkbox: '' };
        const html = `
            <p class="text-xs text-slate-300 mb-3 leading-relaxed font-sans">Cada uso puntual de IA generativa se registra aquí mediante su <strong>Ficha de Prompt IA</strong>. Al final del trimestre, Operaciones recopilará todas estas fichas en la <strong>Bitácora oficial (4A / 4B)</strong>.</p>
            <div class="bg-cyan-950/30 border border-cyan-500/30 p-2.5 mb-3 text-xs text-slate-300 font-sans rounded">
                <span class="text-mars-cyan font-bold">ℹ️ Registro auditable:</span> Tu ficha (${this.escapeHTML(roleDisplay)}) quedará registrada al instante en la Bitácora oficial del equipo, sujeta a auditoría posterior por Operaciones e IA y el profesorado.
            </div>
            <div class="space-y-3 font-sans">
                <div class="p-3 bg-slate-950 border border-slate-800 rounded space-y-2">
                    <div class="text-xs text-mars-cyan font-bold uppercase">1. Prepara el documento</div>
                    <div>
                        <label for="ai-tool" class="text-xs text-slate-300 font-bold block mb-1">Herramienta de IA usada</label>
                        <select id="ai-tool" class="w-full min-h-[44px] bg-slate-900 border border-cyan-500/50 p-2.5 text-base sm:text-xs text-white outline-none focus:border-cyan-400">
                            ${optionsHtml}
                        </select>
                    </div>
                    <div>
                        ${this.renderDocTemplateBtn('DOC_4_BITACORA_IA')}
                    </div>
                </div>
                <div class="p-3 bg-slate-950 border border-slate-800 rounded space-y-2">
                    <label for="input-bitacora-url" class="text-xs text-mars-cyan font-bold uppercase block">
                        2. Pega el enlace <span class="text-slate-400 font-normal normal-case">(no /copy)</span>
                    </label>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="url" 
                               id="input-bitacora-url" 
                               name="bitacoraUrl" 
                               required 
                               onfocus="this.scrollIntoView({ behavior: 'smooth', block: 'center' })"
                               placeholder="https://docs.google.com/document/d/..." 
                               class="flex-1 bg-slate-900 border border-slate-700 p-2 text-base sm:text-xs text-white rounded font-mono outline-none focus:border-cyan-400 min-h-[44px]">
                        ${dtAi.btn || ''}
                    </div>
                    <p class="text-[11px] text-slate-300 font-sans">
                        Usa primero <strong>Hacer copia en Drive</strong> y pega el enlace de vuestra copia (no <code>/copy</code>).
                    </p>
                </div>
                <div class="p-3 bg-slate-950 border border-slate-800 rounded space-y-2">
                    <div class="text-xs text-mars-cyan font-bold uppercase">3. Comprueba permisos y envía</div>
                    <label class="mars-checkbox-label flex items-start gap-2.5 cursor-pointer p-2.5 bg-black/50 border border-slate-800 rounded min-h-[44px]">
                        <input type="checkbox" id="input-bitacora-perm-check" class="mars-touch-input">
                        <span class="mars-checkbox-visual mt-0.5"></span>
                        <span class="text-xs text-slate-200 font-sans">Confirmo que en Google Drive he marcado <strong>«Fomento centros de enseñanza (Lector)»</strong> para que el equipo y el profesor puedan abrirlo.</span>
                    </label>
                </div>
            </div>
        `;
        const actionLabel = 'Registrar en Bitácora IA';
        const isAlreadyInAiLog = (this.current === 'ailog' || (this.current === 'cart' && this.opsSubTab === 'ailog'));
        const actions = `
            ${!isAlreadyInAiLog ? `<button type="button" onclick="ui.closeModal(); ui.navigate('ailog');" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full sm:w-auto bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan px-3.5 py-2.5 text-xs font-bold uppercase transition-colors">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''} Ver Bitácora IA ➔</button>` : ''}
            <button type="button" id="btn-ai-save-another" onclick="ui.submitReportAI(true)" class="min-h-[44px] w-full sm:w-auto bg-slate-900 border border-mars-cyan text-mars-cyan px-4 py-2.5 text-xs font-bold uppercase hover:bg-mars-cyan hover:text-black transition-colors">+ Guardar y Registrar Otro</button>
            <button type="button" id="btn-ai-save-close" onclick="ui.submitReportAI(false)" class="min-h-[44px] w-full sm:w-auto bg-mars-cyan text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-colors">${actionLabel}</button>`;
        this.showModal("Registrar Ficha de Prompt IA", html, actions);
    },

    async submitReportAI(addAnother = false) {
        if (!state.user || state.user.admin) return;
        const elTool = document.getElementById('ai-tool');
        const elUrl = document.getElementById('input-bitacora-url');
        const elPerm = document.getElementById('input-bitacora-perm-check');
        if (!elTool || !elUrl) return;
        
        const tool = this.cleanInput(elTool.value);
        if (!tool) return this.notify("Selecciona la herramienta de IA.", "warning");
        const urlCheck = this.validateStudentDriveUrl
            ? this.validateStudentDriveUrl(elUrl.value, elUrl, { required: true, label: 'la ficha de Prompt IA' })
            : { valid: Boolean(this.cleanInput(elUrl.value)), url: this.cleanInput(elUrl.value) };
        if (!urlCheck.valid) return;
        const bitacoraUrl = urlCheck.url;
        if (this.requireDrivePermCheck && !this.requireDrivePermCheck('input-bitacora-perm-check')) return;
        if (this.hasForbiddenWords(tool, 'Herramienta IA', elTool)) {
            return;
        }
        const co = state.data.companies?.[state.user.coId];
        if (!co) return auth.logout();
        co.aiPrompts = co.aiPrompts || [];

        const normUrl = (typeof gamification !== 'undefined' && typeof gamification.normalizeDriveUrl === 'function')
            ? gamification.normalizeDriveUrl(bitacoraUrl)
            : bitacoraUrl.toLowerCase();
        const blockingMatch = co.aiPrompts.find(p => {
            if (!p) return false;
            const st = String(p.status || 'APROBADO').toUpperCase();
            if (st === 'RECHAZADO' || st === 'ARCHIVADO_SUBSANADO') return false;
            const exNorm = (typeof gamification !== 'undefined' && typeof gamification.normalizeDriveUrl === 'function')
                ? gamification.normalizeDriveUrl(p.bitacoraUrl || p.prompt || '')
                : String(p.bitacoraUrl || p.prompt || '').toLowerCase();
            return exNorm && exNorm === normUrl;
        });
        if (blockingMatch) {
            if (this.highlightInvalidField) this.highlightInvalidField('', elUrl);
            const isTeacherLocked = String(blockingMatch.status || '').toUpperCase() === 'ANULADO_DOCENTE';
            return this.notify(
                isTeacherLocked
                    ? "⚠️ Este enlace fue anulado por el profesorado y no puede volver a registrarse."
                    : "⚠️ Este enlace de Google Drive ya fue registrado por tu empresa en la Bitácora IA.",
                "warning"
            );
        }

        return this.runWithDriveAccessGate(bitacoraUrl, elUrl, { label: 'la ficha de Prompt IA', submitBtnId: addAnother ? 'btn-ai-save-another' : 'btn-ai-save-close' }, async () => {
        if (this.acquireActionLock && !this.acquireActionLock('submit-ai-' + state.user.coId, 1500)) return;
        const btnAnother = document.getElementById('btn-ai-save-another');
        const btnClose = document.getElementById('btn-ai-save-close');
        const setAiModalBusy = (busy) => {
            if (btnAnother) {
                btnAnother.disabled = busy;
                btnAnother.textContent = busy ? '⏳ Guardando...' : '+ Guardar y Registrar Otro';
            }
            if (btnClose) {
                btnClose.disabled = busy;
                btnClose.textContent = busy ? '⏳ Guardando...' : 'Registrar en Bitácora IA';
            }
        };
        setAiModalBusy(true);
        
        const curPhaseKey = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'II';
        const phase = (curPhaseKey && curPhaseKey !== 'ALL') ? curPhaseKey : 'II';
        const res = await state.executeAction('REGISTER_AI_PROMPT', {
            coId: state.user.coId,
            tool,
            bitacoraUrl,
            phase
        });

        if (res && res.success) {
            telemetry.log("REPORTE IA", `Declarado uso de ${tool}`);
            this._lastAiTool = tool;
            const unlocked = res.data?.unlockedAchievements || [];
            const medalSuffix = unlocked.length > 0 ? ` · 🏅 ¡Medalla desbloqueada!` : '';
            if (addAnother) {
                setAiModalBusy(false);
                if (elUrl) elUrl.value = '';
                if (elPerm) elPerm.checked = false;
                this.notify(`✅ Prompt registrado y validado en el servidor. Pega otro enlace si deseas añadir más.${medalSuffix}`, "success");
                this.render();
                setTimeout(() => { document.getElementById('input-bitacora-url')?.focus(); }, 30);
                return;
            }
            this.closeModal();
            this.notify(`✅ Uso de IA registrado y validado en la Bitácora.${medalSuffix}`, "success");
            this.render();
            return;
        }
        setAiModalBusy(false);
        if (res && res.status === 409) {
            if (this.highlightInvalidField) this.highlightInvalidField('', elUrl);
            return this.notify(`⚠️ ${res.error || 'Enlace Drive duplicado en tu empresa.'}`, "warning");
        }
        this.notify(`⚠️ ${res?.error || 'No se pudo registrar el uso de IA en el servidor.'}`, "error");
        });
    },

    async invalidateAIPromptTeacher(cid, promptId, phaseCtx = null, skipConfirm = false, reason = '') {
        const roleAi = String(state.user?.role || '').toUpperCase();
        const canInvalidateAi = Boolean(state.user?.admin && (state.user?.isCoordinator || roleAi.startsWith('COORD') || roleAi === 'LYE'));
        if (!canInvalidateAi) {
            return this.notify("Solo LYE o Coordinación pueden anular fichas de Bitácora IA.", "error");
        }
        if (!cid || !promptId) return;
        if (!skipConfirm && typeof this.showModal === 'function') {
            const reasons = [
                'Enlace inaccesible o sin permisos Drive',
                'No corresponde a la plantilla oficial DOC_4',
                'Contenido insuficiente o repetido',
                'Incumplimiento de normas de uso ético de IA'
            ];
            const body = `
            <div class="space-y-3 text-xs">
                <p class="text-slate-200 leading-relaxed">Al anular esta ficha dejará de computar en contratos y medallas, y se enviará aviso con el motivo a <strong>Operaciones</strong> y <strong>CEO</strong>.</p>
                <div>
                    <label for="inv-ai-reason-select" class="text-[11px] font-bold uppercase text-red-300 block mb-1">Motivo tipificado de anulación:</label>
                    <select id="inv-ai-reason-select" class="min-h-[44px] w-full bg-black border border-mars-magenta/50 text-white text-base sm:text-xs p-2.5 rounded outline-none">
                        ${reasons.map(r => `<option value="${this.escapeAttr(r)}">${this.escapeHTML(r)}</option>`).join('')}
                    </select>
                </div>
            </div>`;
            const actions = `
                <button type="button" onclick="ui.confirmInvalidateAIPromptTeacher('${this.escapeJsArg(cid)}', '${this.escapeJsArg(promptId)}', ${phaseCtx ? `'${this.escapeJsArg(phaseCtx)}'` : 'null'})" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 bg-mars-magenta text-white hover:bg-mars-magenta text-xs font-black uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''} Sí, Anular Ficha</button>
            `;
            return this.showModal('🚫 Anular Ficha de Bitácora IA', body, actions);
        }
        if (this.acquireActionLock && !this.acquireActionLock('inv-ai-' + promptId, 1000)) return;
        const res = await state.executeAction('INVALIDATE_AI_PROMPT', { coId: cid, promptId, reason });
        if (res && (res.ok || res.success)) {
            this.notify("🚫 Registro de IA anulado y equipo notificado.", "info");
            this.render();
            if (document.getElementById('modal-overlay') && !document.getElementById('modal-overlay').classList.contains('hidden')) {
                this.modalInspectContractEvidences(cid, phaseCtx || undefined);
            }
        } else {
            this.notify(`⚠️ ${res?.error || 'No se pudo anular el registro.'}`, "error");
        }
    },

    confirmInvalidateAIPromptTeacher(cid, promptId, phaseCtx = null) {
        const sel = document.getElementById('inv-ai-reason-select');
        const reason = sel ? String(sel.value || '').trim() : '';
        if (typeof this.closeModal === 'function') this.closeModal();
        return this.invalidateAIPromptTeacher(cid, promptId, phaseCtx, true, reason);
    },

    toggleAllOrderReceiptItems(orderId, checked) {
        const escId = (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(String(orderId)) : String(orderId).replace(/"/g, '\\"');
        const boxes = document.querySelectorAll(`[data-order-receipt-cb="${escId}"]`);
        boxes.forEach(cb => {
            if (!cb.disabled) cb.checked = Boolean(checked);
        });
        this.updateOpsReceiptSummary(orderId);
    },

    updateOpsReceiptSummary(orderId) {
        const escId = (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(String(orderId)) : String(orderId).replace(/"/g, '\\"');
        const boxes = Array.from(document.querySelectorAll(`[data-order-receipt-cb="${escId}"]`));
        const btn = document.getElementById('ops-confirm-order-' + orderId);
        if (!btn || boxes.length === 0) return;
        let selCount = 0;
        let selEurV = 0;
        boxes.forEach(cb => {
            if (cb.checked) {
                selCount++;
                selEurV += parseFloat(cb.getAttribute('data-eurv') || '0') || 0;
            }
        });
        btn.textContent = `Confirmar ${selCount} de ${boxes.length} piezas · ${selEurV.toFixed(2)} €v`;
        this.saveOpsReceiptDraft(orderId);
    },

    copyApprovedAiIndex() {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co) return;
        const approved = (co.aiPrompts || []).filter(p => p.status === 'APROBADO');
        if (approved.length === 0) return this.notify("No hay prompts aprobados para copiar.", "info");
        const lines = approved.map((p, idx) => {
            const url = p.bitacoraUrl || p.prompt || '';
            const authorLabel = (p.submittedBy && p.submittedBy !== p.role) ? `${p.submittedBy} (${p.role})` : (p.role || '--');
            return `${idx + 1}. [${authorLabel}] ${p.tool || 'IA'} (${p.date || '--'}) - ${url}`;
        });
        const txt = lines.join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(() => {
                this.notify(`📋 Copiados ${approved.length} prompts aprobados al portapapeles.`, "success");
            }).catch(() => this.notify("No se pudo copiar automáticamente.", "warning"));
        } else {
            this.notify("Portapapeles no disponible en este navegador.", "warning");
        }
    },

    archiveRejectedAIPrompt(pid) {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || !Array.isArray(co.aiPrompts)) return;
        if (!['OPERACIONES_IA', 'OPERACIONES'].includes(this.getEffectiveRole(co)) && !state.user.admin) return;
        const p = co.aiPrompts.find(x => String(x.id) === String(pid));
        if (!p) return;
        const doArchive = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('archive-ai-' + pid, 1500)) return;
            const res = await state.executeAction('REVIEW_AI_PROMPT', {
                coId: state.user.coId,
                promptId: pid,
                decision: 'ARCHIVE'
            });
            if (res && res.ok) {
                this.notify("✅ Reporte devuelto archivado tras subsanación.", "success");
                this.render();
            } else {
                this.notify(`❌ ${res?.error || 'No se pudo archivar el reporte en el servidor.'}`, "error");
            }
        };
        if (this.confirmAction) {
            const authorLabel = (p.submittedBy && p.submittedBy !== p.role) ? `${p.submittedBy} (${p.role})` : (p.role || '');
            this.confirmAction("Archivar Reporte Devuelto", `¿Confirmas archivar el reporte devuelto de ${authorLabel} (${p.tool || 'IA'})?`, doArchive);
        } else {
            doArchive();
        }
    },

    async validateAIPrompt(pid, ok) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.aiPrompts) return;
        if (this.getEffectiveRole(co) !== 'OPERACIONES_IA' && !state.user.admin) {
            return this.notify("Solo el Departamento de Operaciones e IA puede validar o devolver reportes de IA.", "warning");
        }
        const p = co.aiPrompts.find(x => String(x.id) === String(pid));
        if (!p) return;

        if (ok) {
            if (p.status === 'APROBADO') return;
            if (this.acquireActionLock && !this.acquireActionLock('validate-ai-' + pid, 1500)) return;
            const res = await state.executeAction('REVIEW_AI_PROMPT', {
                coId: state.user.coId,
                promptId: pid,
                decision: 'VALIDATE'
            });
            if (res && res.ok) {
                this.notify("✅ Ficha registrada en Fichas Aprobadas. Siguiente paso: pulsa «Copiar Índice» y pégalo en vuestra Bitácora 4A/4B.", "success");
                this.render();
            } else {
                this.notify(`❌ ${res?.error || 'No se pudo validar el reporte en el servidor.'}`, "error");
            }
        } else {
            this.modalRejectAIPrompt(pid);
        }
    },

    modalRejectAIPrompt(pid) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.aiPrompts) return;
        if (this.getEffectiveRole(co) !== 'OPERACIONES_IA' && !state.user.admin) return;
        const p = co.aiPrompts.find(x => String(x.id) === String(pid));
        if (!p) return;
        const reasons = [
            "Falta incluir el prompt exacto o la verificación humana en el Google Doc",
            "El enlace de Google Drive no tiene acceso «Fomento centros de enseñanza (Lector)»",
            "Se ha adjuntado una plantilla sin rellenar (/copy)",
            "Uso de herramienta o respuesta sin contraste científico/técnico"
        ];
        const authorLabel = (p.submittedBy && p.submittedBy !== p.role) ? `${p.submittedBy} (${p.role})` : (p.role || '');
        const html = `
            <div class="space-y-3 font-sans text-xs">
                <p class="text-slate-300 leading-relaxed">Indica el motivo tipificado por el cual se devuelve el reporte de <strong>${this.escapeHTML(p.tool || 'IA')}</strong> (${this.escapeHTML(authorLabel)}):</p>
                <label for="reject-ai-reason" class="text-mars-magenta uppercase font-bold block">Motivo Tipificado</label>
                <select id="reject-ai-reason" class="w-full min-h-[44px] bg-slate-900 border border-mars-magenta p-2.5 text-base sm:text-xs text-white outline-none">
                    ${reasons.map(r => `<option value="${this.escapeHTML(r)}">${this.escapeHTML(r)}</option>`).join('')}
                </select>
            </div>
        `;
        const actions = `<button type="button" onclick="ui.confirmRejectAIPrompt('${this.escapeJsArg(pid)}')" class="min-h-[44px] bg-mars-magenta text-white px-5 py-2.5 text-xs font-black uppercase hover:bg-white hover:text-mars-magenta transition-colors w-full sm:w-auto">Confirmar Devolución</button>`;
        this.showModal("Devolver Ficha de Prompt IA", html, actions);
    },

    async confirmRejectAIPrompt(pid) {
        if (!state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.aiPrompts) return;
        if (this.getEffectiveRole(co) !== 'OPERACIONES_IA' && !state.user.admin) return;
        const p = co.aiPrompts.find(x => String(x.id) === String(pid));
        if (!p || p.status === 'RECHAZADO') return;
        if (this.acquireActionLock && !this.acquireActionLock('reject-ai-' + pid, 1500)) return;
        const sel = document.getElementById('reject-ai-reason');
        const reason = sel ? this.cleanInput(sel.value) : 'Falta verificación humana rigurosa';
        const res = await state.executeAction('REVIEW_AI_PROMPT', {
            coId: state.user.coId,
            promptId: pid,
            decision: 'REJECT',
            reason
        });
        if (res && res.ok) {
            this.closeModal();
            this.notify("Reporte de IA rechazado con motivo tipificado.", "info");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo rechazar el reporte en el servidor.'}`, "error");
        }
    },

    async copyOpsErrandsList(orderId) {
        if (!state.user || state.user.admin) return;
        const co = state.data.companies?.[state.user.coId];
        const order = (co?.orders || []).find(o => String(o.id) === String(orderId));
        if (!order || !Array.isArray(order.items)) return;
        const pending = order.items.filter(it => it && !it.executed);
        if (pending.length === 0) {
            return this.notify("Todas las piezas de este pedido ya están recepcionadas.", "info");
        }
        const lines = [
            `Lista de recados — Pedido #${String(order.id).slice(-6)}`,
            ...pending.map(it => `- [ ] ${String(it.name || 'Pieza')} x${Number(it.qty) || 1}`)
        ];
        const text = lines.join('\n');
        let copied = false;
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(text);
                copied = true;
            }
        } catch (e) {}
        if (!copied && typeof document !== 'undefined' && document.body) {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                copied = document.execCommand ? document.execCommand('copy') : false;
                document.body.removeChild(ta);
            } catch (e2) {}
        }
        if (copied) {
            this.notify(`📋 Lista de recados (${pending.length} piezas, sin €v) copiada al portapapeles.`, "success");
        } else {
            this.notify("No se pudo copiar automáticamente al portapapeles.", "warning");
        }
        return text;
    }
});
