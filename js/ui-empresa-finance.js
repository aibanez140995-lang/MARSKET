// js/ui-empresa-finance.js
// --- MÓDULO FINANCIERO Y BÓVEDA DE ÓRDENES: CRONOGRAMA MAESTRO (24 ENTREGABLES), AUDITORÍA Y LEDGER (v2.1.46) ---

Object.assign(ui, {
    cronogramaFilter: 'ALL',
    ledgerFilter: 'ALL',
    financeSubTab: null,

    setFinanceSubTab(tab) {
        this.financeSubTab = ['approve', 'ledger'].includes(tab) ? tab : null;
        this.render();
    },

    setLedgerFilter(f) {
        this.ledgerFilter = String(f || 'ALL');
        this.render();
    },

    _round2(n) {
        const r = Math.round(((Number(n) || 0) + Number.EPSILON) * 100) / 100;
        return Math.abs(r) < 0.005 ? 0 : r;
    },

    getCleanLedger(co) {
        if (!co || !Array.isArray(co.ledger)) return [];
        const delTxSet = new Set(Array.isArray(co.deletedLedgerTxIds) ? co.deletedLedgerTxIds.map(String) : []);
        const seenTx = new Set();
        const clean = [];
        for (const tx of co.ledger) {
            if (!tx || typeof tx !== 'object') continue;
            const id = String(tx.id || tx.tx_id || '');
            if (id) {
                if (seenTx.has(id) || delTxSet.has(id)) continue;
                seenTx.add(id);
            }
            clean.push(tx);
        }
        return clean;
    },

    buildLedgerBalanceMap(coOrLedger) {
        const balMap = new WeakMap();
        const isArrayInput = Array.isArray(coOrLedger);
        const co = (!isArrayInput && coOrLedger && typeof coOrLedger === 'object') ? coOrLedger : null;
        const cleanLedger = isArrayInput ? coOrLedger.filter(it => it && typeof it === 'object') : this.getCleanLedger(co);
        if (!Array.isArray(cleanLedger) || cleanLedger.length === 0) return balMap;

        const initialCapital = (co && co.initialBalance !== undefined && co.initialBalance !== null && !isNaN(Number(co.initialBalance)))
            ? Number(co.initialBalance)
            : 2400.0;

        const indexed = cleanLedger.map((item, origIdx) => ({ item, origIdx }));
        indexed.sort((a, b) => {
            const tsA = Number(a.item.timestamp) || 0;
            const tsB = Number(b.item.timestamp) || 0;
            if (tsA > 0 && tsB > 0 && tsA !== tsB) return tsA - tsB;
            return b.origIdx - a.origIdx;
        });

        let running = initialCapital;
        for (const { item } of indexed) {
            const delta = Number(item.delta) || 0;
            running = this._round2(running + delta);
            balMap.set(item, running);
        }
        return balMap;
    },

    exportLedgerSheets(mode = 'tsv') {
        if (!state.user) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || !Array.isArray(co.ledger)) return;
        const cleanLedger = this.getCleanLedger(co);
        const activeLedgerFilter = this.ledgerFilter || 'ALL';
        const deptFilterMap = {
            TECNICO: ['TECNICO', 'ADUANA_B2B', 'I+D'],
            MARKETING: ['MARKETING'],
            OPERACIONES_IA: ['OPERACIONES_IA', 'OPERACIONES'],
            CEO: ['CEO', 'TASAS_ADMINISTRATIVAS', 'REGISTRO_MERCANTIL', 'CONTRATO_COMERCIAL'],
            DOCENTE: ['DOCENTE', 'AEE', 'PATROCINIO']
        };
        const rows = cleanLedger.filter(entry => {
            if (activeLedgerFilter === 'ALL') return true;
            if (activeLedgerFilter === 'INGRESOS') return Number(entry.delta || 0) > 0;
            if (activeLedgerFilter === 'GASTOS') return Number(entry.delta || 0) < 0;
            const deptUp = String(entry.dept || '').toUpperCase();
            const keys = deptFilterMap[activeLedgerFilter] || [activeLedgerFilter];
            return keys.some(k => deptUp.includes(k));
        });
        if (rows.length === 0) return this.notify("No hay movimientos en el filtro actual para exportar.", "info");

        const balMap = this.buildLedgerBalanceMap(co);
        const sep = mode === 'csv' ? ';' : '\t';
        const cleanCell = (v) => {
            let s = String(v ?? '').replace(/[\r\n\t]+/g, ' ').trim();
            if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
            return mode === 'csv' ? `"${s.replace(/"/g, '""')}"` : s;
        };
        const headers = ['Fecha', 'Departamento', 'Concepto', 'Importe (€v)', 'Saldo (€v)'];
        const dataLines = rows.map(e => {
            const deptLabel = this.formatLedgerDeptLabel ? this.formatLedgerDeptLabel(e.dept) : (e.dept || '');
            const rowBal = balMap.has(e) ? balMap.get(e) : Number(e.final || 0);
            return [
                cleanCell(e.date || ''),
                cleanCell(deptLabel),
                cleanCell(e.concept || ''),
                Number(e.delta || 0).toFixed(2).replace('.', ','),
                Number(rowBal || 0).toFixed(2).replace('.', ',')
            ].join(sep);
        });
        // Fila TOTAL deliberadamente en blanco (sin fórmulas preconstruidas para trabajo curricular de Economía)
        const totalBlankRow = [cleanCell('TOTAL'), '', '', '', ''].join(sep);
        const content = [headers.join(sep), ...dataLines, totalBlankRow].join('\n');

        if (mode === 'csv') {
            const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `ledger-${(co.id || 'empresa').toLowerCase()}-${activeLedgerFilter.toLowerCase()}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            this.notify(`⬇️ CSV descargado (${rows.length} movimientos, fila TOTAL en blanco para Economía).`, "success");
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(content).then(() => {
                this.notify(`📊 ${rows.length} movimientos copiados para Google Sheets (sin fórmulas en TOTAL).`, "success");
            }).catch(() => this.notify("No se pudo copiar al portapapeles. Usa ⬇️ CSV.", "warning"));
        } else {
            this.notify("Portapapeles no disponible. Usa ⬇️ CSV.", "warning");
        }
    },

    viewApprovals(el) {
        return this.viewOrders(el);
    },

    viewOrdersTracking(el) {
        return this.viewOrders(el);
    },

    _resolvePurchaseExportContext(orderId = null) {
        const companies = state.data?.companies || {};
        let co = state.user?.coId ? companies[state.user.coId] : null;
        let order = null;
        if (orderId) {
            if (co && Array.isArray(co.orders)) {
                order = co.orders.find(o => String(o.id) === String(orderId)) || null;
            }
            if (!order) {
                for (const cid of Object.keys(companies)) {
                    const candidate = companies[cid];
                    const found = (candidate?.orders || []).find(o => String(o.id) === String(orderId));
                    if (found) {
                        co = candidate;
                        order = found;
                        break;
                    }
                }
            }
        }
        if (!co) return null;

        const rawItems = order ? (order.items || []) : (co.cart || []);
        const items = rawItems.map(it => {
            const qty = Math.max(1, Number(it?.qty) || 1);
            const price = Number(it?.price) || 0;
            return {
                id: String(it?.id || '--'),
                name: String(it?.name || 'Material'),
                unit: String(it?.unit || 'Unidad'),
                qty,
                price,
                subtotal: Math.round(price * qty * 100) / 100,
                executed: Boolean(it?.executed)
            };
        });
        const totalEurV = Math.round(items.reduce((s, it) => s + it.subtotal, 0) * 100) / 100;
        const balance = Number(co.balance || 0);
        const freeBalance = state.getFreeVirtualBalance ? state.getFreeVirtualBalance(co) : balance;
        const isB2B = Boolean(order && (order.type === 'B2B_BUY_REQUEST' || order.offerId));
        return {
            co,
            order,
            isB2B,
            title: order ? `${isB2B ? 'Orden B2B' : 'Orden de Compra'} #${order.id}` : 'Lista de la Compra (Borrador I+D)',
            statusLabel: order ? String(order.status || 'EN_PROCESO') : 'BORRADOR EN CARRITO',
            dateStr: order?.date || new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' }),
            items,
            totalEurV,
            balance,
            freeBalance
        };
    },

    renderShoppingExportBar(orderId = null, compact = false) {
        const arg = orderId ? `'${this.escapeJsArg(orderId)}'` : '';
        return `
        <div class="flex flex-wrap items-center gap-2 ${compact ? 'my-1' : 'my-2'}">
            <button type="button" onclick="ui.copyShoppingListForSheets(${arg})" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-emerald-950/50 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-500 hover:text-black rounded font-mono font-bold uppercase transition-colors">
                <span>📊 Copiar para Google Sheets</span>
            </button>
            <a href="https://sheets.new" target="_blank" rel="noopener noreferrer" title="Abrir una hoja nueva en Google Sheets para pegar con Ctrl+V" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-slate-900 text-slate-200 border border-slate-600 hover:border-emerald-400 hover:text-emerald-300 rounded font-mono font-bold uppercase transition-colors">
                <span>Abrir hoja nueva ↗</span>
            </a>
            <button type="button" onclick="ui.exportShoppingListCSV(${arg})" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-900 text-amber-300 border border-amber-500/50 hover:bg-amber-400 hover:text-black rounded font-mono font-bold uppercase transition-colors">
                <span>⬇️ CSV</span>
            </button>
        </div>`;
    },

    async copyShoppingListForSheets(orderId = null) {
        const ctx = this._resolvePurchaseExportContext(orderId);
        if (!ctx || ctx.items.length === 0) {
            return this.notify("No hay materiales en esta lista para copiar.", "warning");
        }
        const fmtNum = (n) => Number(n || 0).toFixed(2).replace('.', ',');
        const lines = ['Código\tMaterial / Concepto\tUnidad\tCantidad\tPrecio Unit. (€v)\tSubtotal (€v)\tJustificación Técnica'];
        ctx.items.forEach((it) => {
            const escTsv = (v) => this.escapeTSVCell ? this.escapeTSVCell(v) : String(v ?? '').replace(/[\t\r\n]+/g, ' ');
            const safeId = escTsv(it.id);
            const safeName = escTsv(it.name);
            const safeUnit = escTsv(it.unit);
            lines.push(`${safeId}\t${safeName}\t${safeUnit}\t${it.qty}\t${fmtNum(it.price)}\t\t`);
        });
        lines.push(`TOTAL\t${this.escapeTSVCell ? this.escapeTSVCell(ctx.co.name || '') : (ctx.co.name || '')}\t\t\t\t\t`);
        const tsv = lines.join('\n');

        let copied = false;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(tsv);
                copied = true;
            } catch (e) {}
        }
        if (!copied) {
            try {
                const ta = document.createElement('textarea');
                ta.value = tsv;
                ta.setAttribute('readonly', '');
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                copied = document.execCommand('copy');
                document.body.removeChild(ta);
            } catch (e) {}
        }
        if (copied) {
            return this.notify("✅ Tabla copiada sin fórmulas (lista para calcular en Economía). Abre sheets.new o tu hoja y pulsa Ctrl+V.", "success");
        }
        return this.notify("No se pudo copiar automáticamente; usa el botón ⬇️ CSV como alternativa.", "warning");
    },

    exportShoppingListCSV(orderId = null) {
        const ctx = this._resolvePurchaseExportContext(orderId);
        if (!ctx || ctx.items.length === 0) {
            return this.notify("No hay materiales en esta lista para descargar CSV.", "warning");
        }
        const esc = (v) => this.escapeCSVCell ? this.escapeCSVCell(v) : `"${String(v ?? '').replace(/"/g, '""')}"`;
        const rows = [['Startup', 'Lista', 'Código', 'Material', 'Unidad', 'Cantidad', 'Precio Unit. (€v)', 'Subtotal (€v)', 'Justificación Técnica'].map(esc).join(';')];
        ctx.items.forEach(it => {
            rows.push([
                ctx.co.name || '',
                ctx.title,
                it.id,
                it.name,
                it.unit,
                it.qty,
                it.price.toFixed(2).replace('.', ','),
                '',
                ''
            ].map(esc).join(';'));
        });
        rows.push([ctx.co.name || '', ctx.title, 'TOTAL', '', '', '', '', '', ''].map(esc).join(';'));
        const csvContent = '\uFEFF' + rows.join('\r\n');
        const safeCo = String(ctx.co.id || 'startup').replace(/[^a-zA-Z0-9_-]/g, '_');
        const safeRef = orderId ? String(orderId).replace(/[^a-zA-Z0-9_-]/g, '_') : 'carrito';
        const filename = `lista_compra_${safeCo}_${safeRef}.csv`;
        if (typeof this.downloadFile === 'function') {
            this.downloadFile(csvContent, 'csv', filename);
        } else {
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
        this.notify("⬇️ Archivo CSV de lista de la compra descargado.", "success");
    },

    viewOrders(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();

        co.orders = co.orders || [];
        co.marketingCampaigns = co.marketingCampaigns || [];
        co.crisisAlerts = co.crisisAlerts || [];
        co.sanctions = co.sanctions || [];
        co.deliverables = co.deliverables || {};

        const effectiveRole = this.getEffectiveRole(co);
        const isCEO = effectiveRole === 'CEO';
        const isFinanzas = effectiveRole === 'FINANZAS';
        const isMarketing = effectiveRole === 'MARKETING' || state.user.admin || state.user.isCoordinator;

        const wrapper = document.createElement('div');

        const grossCosts = state.getCompanyGrossOperatingCosts ? state.getCompanyGrossOperatingCosts(co) : 0;
        const sponsorAmt = state.getCompanySponsorAmount ? state.getCompanySponsorAmount(co) : 0;
        const opCosts = state.getCompanyOperatingCosts ? state.getCompanyOperatingCosts(co) : { gross: grossCosts, sponsorReduction: sponsorAmt, net: grossCosts };
        const netOpCosts = (opCosts && typeof opCosts.net === 'number') ? opCosts.net : ((typeof opCosts === 'number') ? opCosts : grossCosts);
        const sponsorTierLabel = co.sponsorAwarded ? (co.sponsorData?.tier || co.sponsorAwarded || 'SPONSOR') : null;

        const freeBalOrders = (typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        const brentPillOrders = (typeof this.renderBrentCompactPill === 'function') ? this.renderBrentCompactPill(co) : '';
        const auxOrdersPillHtml = this.renderAuxParityPill ? this.renderAuxParityPill(co) : '';
        const kpisHtml = `
        ${auxOrdersPillHtml}
        <div class="terminal-border bg-mars-card px-3.5 py-2.5 mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-2">
                <span>Saldo libre: <strong class="${freeBalOrders <= 0 ? 'text-red-300' : 'text-mars-green'} font-mono tabular-nums">${freeBalOrders.toFixed(2)} €v</strong></span>
                <span class="text-slate-500">·</span>
                <span>En proceso: <strong class="text-mars-yellow font-mono tabular-nums" id="orders-proc-inline-count">--</strong></span>
                ${brentPillOrders ? brentPillOrders : ''}
            </div>
            <button type="button" onclick="ui.navigate('finance', { subTab: 'approve', anchorId: 'finance-pending-inbox' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-emerald-400/50 text-emerald-300 hover:bg-emerald-400 hover:text-black font-bold text-xs rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('coins', 'w-4 h-4 shrink-0') : ''} Ir a Finanzas</button>
        </div>`;

        // 2. BÓVEDA DE ÓRDENES Y AUTORIZACIÓN FINANCIERA (I+D, MARKETING Y TALLER)
        const ordersTab = this.ordersFilterTab || 'EN_PROCESO';
        const deptFilter = this.ordersDeptFilter || 'ALL';
        const visibleLimit = this.ordersVisibleCount || 5;

        let allUnifiedItems = [];

        // 1. Órdenes de I+D (TECNICO) y recepción pendiente (OPERACIONES)
        if (deptFilter === 'ALL' || deptFilter === 'TECNICO' || deptFilter === 'OPERACIONES') {
            (co.orders || []).forEach(order => {
                const st = order.status;
                if (deptFilter === 'OPERACIONES' && !['APROBADO_FINANZAS', 'APROBADO_DOCENTE', 'PARCIAL_EJECUTADO'].includes(st)) {
                    return;
                }
                const isB2B = order.type === 'B2B_BUY_REQUEST' || !!order.offerId;
                let matchesTab = false;
                if (ordersTab === 'EN_PROCESO') {
                    matchesTab = (st === 'PENDIENTE_FINANZAS' || st === 'APROBADO_FINANZAS' || st === 'PENDIENTE_DOCENTE' || st === 'APROBADO_DOCENTE' || st === 'PARCIAL_EJECUTADO');
                } else if (ordersTab === 'COMPLETADAS') {
                    matchesTab = (st === 'EJECUTADO');
                } else if (ordersTab === 'DENEGADAS') {
                    matchesTab = (st === 'RECHAZADO' || st === 'DENEGADO_DOCENTE' || st === 'CANCELADO_DOCENTE' || st === 'CANCELADO_OTRA_EMPRESA');
                }

                if (matchesTab) {
                    const isPending = st === 'PENDIENTE_FINANZAS';
                    const isApproved = st === 'APROBADO_FINANZAS' || st === 'APROBADO_DOCENTE' || st === 'PARCIAL_EJECUTADO';
                    const isExecuted = st === 'EJECUTADO';
                    const isRejected = st === 'RECHAZADO' || st === 'DENEGADO_DOCENTE' || st === 'CANCELADO_DOCENTE' || st === 'CANCELADO_OTRA_EMPRESA';

                    let trackerHtml = '';
                    let stBadge = 'bg-mars-yellow/20 text-mars-yellow border-mars-yellow';
                    let stLabel = st;

                    if (isB2B) {
                        let b2bTrackerIdx = 0;
                        if (st === 'PENDIENTE_FINANZAS') b2bTrackerIdx = 1;
                        else if (st === 'PENDIENTE_DOCENTE') b2bTrackerIdx = 2;
                        else if (st === 'APROBADO_DOCENTE' || st === 'PARCIAL_EJECUTADO') b2bTrackerIdx = 3;
                        else if (st === 'EJECUTADO') b2bTrackerIdx = 4;
                        else if (st === 'DENEGADO_DOCENTE' || st === 'CANCELADO_DOCENTE' || st === 'CANCELADO_OTRA_EMPRESA') b2bTrackerIdx = 2;
                        else if (st === 'RECHAZADO') b2bTrackerIdx = 1;

                        trackerHtml = ui.renderWorkflowTracker(['I+D (Solicita)', 'Finanzas (Audita)', 'Aduana Docente', 'Taller (Ejecuta)'], b2bTrackerIdx);

                        if (st === 'PENDIENTE_FINANZAS') {
                            stBadge = 'bg-amber-950/40 text-amber-300 border-amber-500';
                            stLabel = 'PENDIENTE FINANZAS';
                        } else if (st === 'PENDIENTE_DOCENTE') {
                            stBadge = 'bg-mars-pink/15 text-mars-pink-soft border-mars-pink/60';
                            stLabel = '⏳ PENDIENTE DE DOCENTE (ADUANA)';
                        } else if (st === 'APROBADO_DOCENTE') {
                            stBadge = 'bg-slate-900/90 text-cyan-300 border-slate-700';
                            stLabel = '✓ APROBADO EN ADUANA (EN TALLER)';
                        } else if (st === 'EJECUTADO') {
                            stBadge = 'bg-emerald-950/40 text-emerald-400 border-emerald-500';
                            stLabel = '✓ EJECUTADO EN TALLER';
                        } else if (st === 'DENEGADO_DOCENTE') {
                            stBadge = 'bg-red-950/40 text-red-300 border-mars-magenta/60';
                            stLabel = '❌ DENEGADO EN ADUANA (REEMBOLSADO)';
                        } else if (st === 'CANCELADO_OTRA_EMPRESA') {
                            stBadge = 'bg-slate-900 text-slate-400 border-slate-700';
                            stLabel = 'ADJUDICADO A OTRA STARTUP';
                        }
                    } else {
                        let b2cTrackerIdx = 0;
                        if (st === 'PENDIENTE_FINANZAS') b2cTrackerIdx = 1;
                        else if (st === 'APROBADO_FINANZAS' || st === 'PARCIAL_EJECUTADO') b2cTrackerIdx = 2;
                        else if (st === 'EJECUTADO') b2cTrackerIdx = 3;

                        trackerHtml = ui.renderWorkflowTracker(['I+D (Solicita)', 'Finanzas (Audita)', 'Logística (Ejecuta)'], b2cTrackerIdx);

                        if (st === 'PENDIENTE_FINANZAS') { stBadge = 'bg-mars-yellow/20 text-mars-yellow border-mars-yellow'; stLabel = this.formatOrderStatusLabel(st); }
                        else if (st === 'APROBADO_FINANZAS') { stBadge = 'bg-mars-cyan/15 text-cyan-300 border-slate-700'; stLabel = this.formatOrderStatusLabel(st); }
                        else if (st === 'PARCIAL_EJECUTADO') { stBadge = 'bg-cyan-950/60 text-cyan-300 border-cyan-500'; stLabel = this.formatOrderStatusLabel(st); }
                        else if (st === 'EJECUTADO') { stBadge = 'bg-mars-green/20 text-mars-green border-mars-green'; stLabel = this.formatOrderStatusLabel(st); }
                        else if (st === 'RECHAZADO') { stBadge = 'bg-mars-magenta/20 text-mars-magenta border-mars-magenta'; stLabel = this.formatOrderStatusLabel(st); }
                    }

                    let finActions = '';
                    if (isFinanzas && isPending) {
                        const isFinBankrupt = Boolean(this.isCompanyBankrupt && this.isCompanyBankrupt(co));
                        if (order.type === 'B2B_BUY_REQUEST') {
                            finActions = `
                            <div class="flex flex-col sm:flex-row gap-2 mt-4 pt-3 border-t border-slate-800">
                                ${isFinBankrupt
                                    ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 border border-mars-magenta/60 text-red-300 px-4 py-2.5 text-xs font-black uppercase flex-1 cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado: Números Rojos (≤ 0 €v)</button>`
                                    : `<button type="button" onclick="ui.approveB2BBuyByFinanzas('${this.escapeJsArg(order.id)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-green text-black px-4 py-2.5 text-xs font-black uppercase hover:bg-white transition-all flex-1 shadow-[0_0_10px_rgba(0,255,102,0.3)]">[ ${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Aprobar Compra B2B y Bloquear en Aduana ]</button>`}
                                <button type="button" onclick="ui.modalRejectOrderWithDoc('${this.escapeJsArg(order.id)}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta px-4 py-2.5 text-xs font-black uppercase hover:bg-mars-magenta hover:text-white transition-all flex-1">Denegar Compra B2B</button>
                            </div>`;
                        } else {
                            finActions = `
                            <div class="flex flex-col sm:flex-row gap-2 mt-4 pt-3 border-t border-slate-800">
                                ${isFinBankrupt
                                    ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 border border-mars-magenta/60 text-red-300 px-4 py-2.5 text-xs font-black uppercase flex-1 cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado: Números Rojos (≤ 0 €v)</button>`
                                    : `<button type="button" onclick="ui.modalReviewOrderFinanzas('${this.escapeJsArg(order.id)}')" class="min-h-[44px] bg-mars-green text-black px-4 py-2.5 text-xs font-black uppercase hover:bg-white transition-all flex-1 shadow-[0_0_10px_rgba(0,255,102,0.3)]">Revisar y Autorizar Partidas</button>`}
                                <button type="button" onclick="ui.modalRejectOrderWithDoc('${this.escapeJsArg(order.id)}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta px-4 py-2.5 text-xs font-black uppercase hover:bg-mars-magenta hover:text-white transition-all flex-1">Denegar Orden</button>
                            </div>`;
                        }
                    }

                    allUnifiedItems.push({
                        needsMyAction: Boolean((isFinanzas && isPending) || (effectiveRole === 'OPERACIONES_IA' && isApproved)),
                        date: order.date || '',
                        timestamp: order.timestamp || 0,
                        html: `
                        <div class="bg-slate-900 border ${isPending ? 'border-mars-yellow/60' : 'border-mars-border'} p-4 text-xs mb-3">
                            <div class="flex items-center gap-2 mb-2 flex-wrap">
                                ${isB2B
                                    ? `<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-amber-950 text-mars-yellow border border-amber-500/50 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''}<span>2.ª mano entre equipos</span></span>`
                                    : `<span class="text-[11px] font-black uppercase px-2 py-0.5 bg-cyan-950 text-mars-cyan border border-mars-cyan/40 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>Catálogo oficial · I+D</span></span>`
                                }
                                ${order.partialApproval ? `<span class="text-[11px] font-mono text-amber-400 bg-amber-950/40 border border-amber-500/50 px-2 py-0.5 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Aprobación Parcial</span></span>` : ''}
                            </div>
                            ${trackerHtml}
                            <div class="flex justify-between items-start border-b border-slate-800 pb-2 mb-2 flex-wrap gap-2">
                                <div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <span class="text-xs font-black uppercase px-2 py-0.5 border inline-flex items-center gap-1 ${stBadge}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(stLabel), 'w-4 h-4 shrink-0') : this.escapeHTML(stLabel)}</span>
                                    ${(isApproved && order.partialExecuted) ? `<span class="text-[10px] font-mono font-bold uppercase px-2 py-0.5 bg-amber-950/60 border border-amber-500/60 text-amber-300 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>Recepción Parcial en Curso</span></span>` : ''}
                                    ${(!isB2B && isPending && Number(order.priceLockUntil || 0) > 0) ? (() => {
                                        const isExpired = Date.now() > Number(order.priceLockUntil);
                                        const untilLabel = new Date(Number(order.priceLockUntil)).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
                                        return isExpired
                                            ? `<span class="text-[10px] font-mono font-bold uppercase px-2 py-0.5 bg-red-950/70 border border-mars-magenta/60 text-red-300 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Bloqueo 72h caducado (se actualizará al aprobar)</span></span>`
                                            : `<span class="text-[10px] font-mono font-bold uppercase px-2 py-0.5 bg-cyan-950/70 border border-cyan-500/60 text-cyan-200 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Precio congelado hasta ${this.escapeHTML(untilLabel)}</span></span>`;
                                    })() : ''}
                                </div>
                                    <h4 class="text-white font-orbitron font-bold uppercase text-xs sm:text-sm mt-1.5">${isB2B ? 'Orden B2B #' : 'Orden #'}${this.escapeHTML(order.id)}</h4>
                                </div>
                                <div class="text-right">
                                    <span class="text-mars-yellow font-mono font-bold text-sm sm:text-base">-${Number(order.total).toFixed(2)} €v</span>
                                    ${(isApproved && order.partialExecuted) ? (() => {
                                        const remVal = (order.items || []).reduce((s, it) => (!it || !it.executed) ? s + (Number(it?.price) || 0) * (Number(it?.qty) || 1) : s, 0);
                                        return `<span class="block text-[11px] text-amber-300 font-mono font-bold">Pendiente taller: ${remVal.toFixed(2)} €v</span>`;
                                    })() : ''}
                                    <span class="block text-xs text-slate-300 font-mono">${this.escapeHTML(order.date)}</span>
                                </div>
                            </div>
                            <div class="mb-2 flex flex-wrap gap-2">
                                ${(order.partialReason)
                                    ? `<span class="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-amber-950/40 text-amber-300 border border-amber-500/40 rounded font-sans">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Aprobación parcial: ${this.escapeHTML(order.partialReason)}</span></span>`
                                    : ''
                                }
                                ${(order.driveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(order.driveUrl)))
                                    ? `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(order.driveUrl) : encodeURI(order.driveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ficha del pedido ↗</span></a>`
                                    : ''
                                }
                                ${(order.sellerDriveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(order.sellerDriveUrl)))
                                    ? `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(order.sellerDriveUrl) : encodeURI(order.sellerDriveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-amber-950/40 text-amber-300 border border-amber-500/30 rounded hover:bg-amber-900/50 transition-colors font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Memoria Vendedor en Docs ↗</span></a>`
                                    : ''
                                }
                                ${(order.responseDriveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(order.responseDriveUrl)))
                                    ? `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(order.responseDriveUrl) : encodeURI(order.responseDriveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-amber-950/40 text-amber-300 border border-amber-500/40 rounded hover:bg-amber-900/50 transition-colors font-mono font-bold">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Justificación Financiera en Docs ↗</span></a>`
                                    : ''
                                }
                            </div>
                            ${(order.items && order.items.length > 0 && typeof this.renderShoppingExportBar === 'function') ? `
                            <details class="mb-2 border border-slate-800/80 bg-black/40 rounded">
                                <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 cursor-pointer select-none text-xs font-mono text-cyan-300 hover:text-white">
                                    <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Exportar tabla para Economía (Sheets / CSV)</span></span>
                                    <span class="shrink-0">▾</span>
                                </summary>
                                <div class="p-2 pt-0">
                                    ${this.renderShoppingExportBar(order.id, true)}
                                </div>
                            </details>` : ''}
                            ${st === 'PENDIENTE_DOCENTE' ? `<p class="text-xs text-mars-pink-soft font-sans mt-1 mb-2 p-2 bg-mars-pink/15 border border-mars-pink/60 rounded">🛃 Compra autorizada por Finanzas. Retenida en Revisión del profe (Aduana) a la espera de validación oficial.</p>` : ''}
                            ${st === 'DENEGADO_DOCENTE' ? `<p class="text-xs text-red-300 font-sans mt-1 mb-2 p-2 bg-red-950/30 border border-mars-magenta/30 rounded">❌ Traspaso denegado en Revisión del profe (Aduana). El 100% del importe ha sido reembolsado en vuestra tesorería.${order.rejectReason ? `<span class="block font-sans text-red-200 mt-1"><strong>Motivo Aduana:</strong> ${this.escapeHTML(order.rejectReason)}</span>` : ''}</p>` : ''}
                            ${(st === 'RECHAZADO' && order.rejectReason) ? `<p class="text-xs text-red-300 font-sans mt-1 mb-2 p-2 bg-red-950/30 border border-mars-magenta/40 rounded"><strong>Motivo Finanzas:</strong> "${this.escapeHTML(order.rejectReason)}"</p>` : ''}
                            ${(st === 'RECHAZADO' && !isB2B && effectiveRole === 'TECNICO' && Array.isArray(order.items) && order.items.length > 0) ? `
                                <div class="mb-2">
                                    <button type="button" onclick="ui.reopenRejectedOrderInCart('${this.escapeJsArg(order.id)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full sm:w-auto px-3.5 py-2 bg-mars-cyan/15 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-black text-xs uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''} Reabrir en Carrito</button>
                                </div>` : ''}
                            <div class="space-y-1.5 mb-2 bg-black/60 p-2.5 border border-slate-800">
                                ${(order.items || []).map(it => `
                                    <div class="flex justify-between text-xs ${it.executed ? 'text-emerald-300' : 'text-slate-300'} gap-2">
                                        <span class="break-words">${it.executed ? '✓ ' : (isApproved && order.partialExecuted ? '⏳ ' : '')}${this.escapeHTML(it.name)} (x${Number(it.qty) || 1})</span>
                                        <span class="font-mono text-white shrink-0">${((Number(it.price) || 0) * (Number(it.qty) || 1)).toFixed(2)} €v</span>
                                    </div>
                                `).join('')}
                                ${(order.rejectedItems && order.rejectedItems.length > 0) ? `
                                    <div class="pt-1.5 border-t border-slate-800">
                                        <span class="text-[10px] text-red-300 font-bold uppercase block mb-1">Partidas denegadas por Finanzas:</span>
                                        ${order.rejectedItems.map(rit => `
                                            <div class="flex justify-between text-[11px] text-red-300/80 line-through">
                                                <span>${this.escapeHTML(rit.name)} (x${Number(rit.qty) || 1})</span>
                                                <span class="font-mono">${((Number(rit.price) || 0) * (Number(rit.qty) || 1)).toFixed(2)} €v</span>
                                            </div>
                                        `).join('')}
                                    </div>
                                ` : ''}
                            </div>
                            ${(st === 'EJECUTADO') ? (() => {
                                const isCoordOnlyFin = Boolean(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'));
                                return `
                            <div class="mt-2.5 pt-2 border-t border-slate-800 bg-black/40 p-2.5 rounded text-xs space-y-1.5">
                                <div class="flex justify-between items-center text-[11px] font-bold text-mars-green uppercase">
                                    <span>📦 Ejecución y Ensamble en Taller:</span>
                                    <span class="font-mono ${isCoordOnlyFin ? 'text-white' : 'text-mars-green'}">${isCoordOnlyFin ? `Coste Real Total: ${(order.items || []).reduce((s, it) => s + (Number(it.realEur) || 0), 0).toFixed(2)} €` : 'COMPRA FÍSICA EJECUTADA'}</span>
                                </div>
                                <div class="space-y-1">
                                    ${(order.items || []).map(it => `
                                        <div class="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-300 gap-1 border-b border-slate-900 pb-1 last:border-0 font-mono">
                                            <span class="text-white">${this.escapeHTML(it.name)} (x${Number(it.qty) || 1})</span>
                                            <div class="flex items-center gap-2">
                                                ${isCoordOnlyFin ? `<span>Real: <strong class="text-mars-yellow">${it.realEur !== undefined ? Number(it.realEur).toFixed(2) : '--'} €</strong></span>` : ''}
                                                <span>Comercio: <strong class="text-slate-200">${this.escapeHTML(it.realShop || 'Comercio')}</strong></span>
                                                ${(isCoordOnlyFin && it.ticketUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(it.ticketUrl)))
                                                    ? `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(it.ticketUrl) : encodeURI(it.ticketUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center text-mars-cyan hover:underline font-bold">[Ticket Drive ↗]</a>`
                                                    : ''
                                                }
                                            </div>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>`;
                            })() : ''}
                            <button type="button" onclick="ui.inspectOrderDrawer('${this.escapeJsArg(co.id || state.user.coId)}', '${this.escapeJsArg(order.id)}', false)" class="sm:hidden w-full min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-950 border border-mars-cyan/60 text-mars-cyan font-black uppercase text-xs py-2 px-3 text-center hover:bg-mars-cyan hover:text-black transition-all">${typeof marsIcon === 'function' ? marsIcon('search', 'w-4 h-4 shrink-0') : ''} INSPECCIONAR ORDEN (${(order.items || []).length} partidas)</button>
                            ${isApproved ? `<p class="text-xs text-cyan-300 font-sans mt-2 pt-2 border-t border-slate-800">${order.partialExecuted ? '🟡 Recepción Parcial: las partidas marcadas con ✓ ya están compradas y en Taller de I+D; las restantes (⏳) esperan compra física sin requerir nueva aprobación.' : '📦 Orden en Logística de Taller: Operaciones ejecuta la compra física real y el ensamble.'}</p>` : ''}
                            ${(isApproved && (effectiveRole === 'OPERACIONES_IA' || effectiveRole === 'OPERACIONES')) ? `<button type="button" onclick="ui.navigate('cart', { anchorId: 'ops-orders-tracking-panel' })" class="mt-2 w-full min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-green text-black font-black uppercase text-xs py-2.5 px-4 hover:bg-white transition-all">[ ${typeof marsIcon === 'function' ? marsIcon('package', 'w-4 h-4 shrink-0') : ''} Recepcionar Compra Física en Taller ➔ ]</button>` : ''}
                            ${finActions}
                        </div>`
                    });
                }
            });
        }

        // 1b. Propuestas y Ventas en Mercado B2B (I+D ➔ Finanzas ➔ Mercado)
        if (deptFilter === 'ALL' || deptFilter === 'TECNICO') {
            const b2bOffers = (state.data.b2bMarket || []).filter(o => o && o.sellerCoId === (co.id || state.user.coId));
            b2bOffers.forEach(offer => {
                const ost = offer.status || 'PENDIENTE_FINANZAS';
                let matchesB2BTab = false;
                if (ordersTab === 'EN_PROCESO') matchesB2BTab = (ost === 'PENDIENTE_FINANZAS' || ost === 'EN_VENTA' || ost === 'EN_ADUANA');
                else if (ordersTab === 'COMPLETADAS') matchesB2BTab = (ost === 'VENDIDO');
                else if (ordersTab === 'DENEGADAS') matchesB2BTab = (ost === 'RECHAZADO_FINANZAS' || ost === 'RETIRADO' || ost === 'CANCELADO');

                if (matchesB2BTab) {
                    const isPending = ost === 'PENDIENTE_FINANZAS';
                    const isEnVenta = ost === 'EN_VENTA';
                    const isEnAduana = ost === 'EN_ADUANA';
                    const isSold = ost === 'VENDIDO';
                    const isRejected = ost === 'RECHAZADO_FINANZAS';
                    const isRetirado = ost === 'RETIRADO';
                    const isCancelado = ost === 'CANCELADO';

                    let trackerIdx = 0;
                    if (isPending) trackerIdx = 1;
                    else if (isSold) trackerIdx = 3;
                    else if (isEnVenta || isEnAduana) trackerIdx = 2;

                    let b2bBadge = 'bg-mars-yellow/20 text-mars-yellow border-mars-yellow';
                    let b2bStatusLabel = 'PROPUESTA DE VENTA B2B';
                    if (isEnVenta) {
                        b2bBadge = 'bg-cyan-500/20 text-cyan-300 border-cyan-500';
                        b2bStatusLabel = 'PUBLICADO EN MERCADO B2B';
                    } else if (isEnAduana) {
                        b2bBadge = 'bg-mars-pink/20 text-mars-pink-soft border-mars-pink/60';
                        b2bStatusLabel = '🛃 EN ADUANA DOCENTE';
                    } else if (isSold) {
                        b2bBadge = 'bg-mars-green/20 text-mars-green border-mars-green';
                        b2bStatusLabel = 'VENDIDO Y TRANSFERIDO';
                    } else if (isRejected) {
                        b2bBadge = 'bg-mars-magenta/20 text-mars-magenta border-mars-magenta';
                        b2bStatusLabel = 'DEVUELTO A I+D POR FINANZAS';
                    } else if (isRetirado) {
                        b2bBadge = 'bg-slate-800 text-slate-400 border-slate-700';
                        b2bStatusLabel = 'RETIRADO DEL MERCADO';
                    } else if (isCancelado) {
                        b2bBadge = 'bg-slate-800 text-slate-400 border-slate-700';
                        b2bStatusLabel = 'CANCELADO EN ADUANA';
                    }

                    let finB2BActions = '';
                    if (isFinanzas && isPending) {
                        finB2BActions = `
                        <div class="flex flex-col sm:flex-row gap-2 mt-4 pt-3 border-t border-slate-800">
                            <button type="button" onclick="ui.approveB2BSell('${this.escapeJsArg(offer.id)}')" class="min-h-[44px] bg-mars-green text-black px-4 py-2.5 text-xs font-black uppercase hover:bg-white transition-all flex-1">Aprobar y Publicar B2B</button>
                            <button type="button" onclick="ui.modalRejectB2BSell('${this.escapeJsArg(offer.id)}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta px-4 py-2.5 text-xs font-black uppercase hover:bg-mars-magenta hover:text-white transition-all flex-1">Rechazar / Proponer Precio</button>
                        </div>`;
                    } else if (isFinanzas && isEnVenta) {
                        finB2BActions = `
                        <div class="flex flex-col sm:flex-row gap-2 mt-4 pt-3 border-t border-slate-800">
                            <button type="button" onclick="ui.withdrawB2BOffer('${this.escapeJsArg(offer.id)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-red-950/60 border border-red-500/50 text-red-300 hover:bg-red-900/60 hover:text-white px-4 py-2.5 text-xs font-bold uppercase transition-all flex-1">${typeof marsIcon === 'function' ? marsIcon('trash', 'w-4 h-4 shrink-0') : ''} Retirar Oferta del Mercado</button>
                        </div>`;
                    }

                    let reasonBlock = '';
                    if (isRejected && (offer.rejectReason || offer.suggestedPrice)) {
                        reasonBlock = `
                        <div class="bg-red-950/40 border border-red-500/40 p-2.5 text-xs text-red-300 mt-2 mb-2 rounded space-y-1">
                            <div><strong class="uppercase">Motivo Devolución Finanzas:</strong> ${this.escapeHTML(offer.rejectReason || 'Revisión de precio requerida')}</div>
                            ${offer.suggestedPrice ? `<div><strong class="uppercase">Precio Sugerido por Finanzas:</strong> ${Number(offer.suggestedPrice).toFixed(2)} €v</div>` : ''}
                        </div>`;
                    }

                    allUnifiedItems.push({
                        needsMyAction: Boolean(isFinanzas && isPending),
                        date: offer.date || '',
                        timestamp: offer.timestamp || 0,
                        html: `
                        <div class="bg-slate-900 border ${isPending ? 'border-mars-yellow/60' : 'border-mars-border'} p-4 text-xs mb-3">
                            <div class="flex items-center gap-2 mb-2">
                                <span class="text-[10px] font-black uppercase px-2 py-0.5 bg-yellow-950 text-mars-yellow border border-mars-yellow/40">VENTA DE 2.ª MANO (TALLER)</span>
                            </div>
                            ${ui.renderWorkflowTracker(['Propuesta I+D', 'Finanzas (Audita)', 'Mercado B2B'], trackerIdx)}
                            <div class="flex justify-between items-start border-b border-slate-800 pb-2 mb-2 flex-wrap gap-2">
                                <div>
                                    <span class="text-xs font-black uppercase px-2 py-0.5 border ${b2bBadge}">${b2bStatusLabel}</span>
                                    <h4 class="text-white font-orbitron font-bold uppercase text-xs sm:text-sm mt-1.5">Venta: ${this.escapeHTML(offer.itemName)} (x${Number(offer.qty) || 1})</h4>
                                    ${(offer.sellReason || offer.obs) ? `<p class="text-[11px] text-slate-300 font-sans mt-0.5">Motivo: ${this.escapeHTML(offer.sellReason || offer.obs)}</p>` : ''}
                                </div>
                                <div class="text-right">
                                    <span class="text-mars-green font-mono font-bold text-sm sm:text-base">${Number(offer.price).toFixed(2)} €v</span>
                                    <span class="block text-xs text-slate-300 font-mono">${this.escapeHTML(offer.date || '--')}</span>
                                </div>
                            </div>
                            ${(() => { const safeOfferUrl = (offer.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(offer.driveUrl)) ? this.sanitizeDriveUrl(offer.driveUrl) : ''; return safeOfferUrl
                                ? `<div class="mb-2"><a href="${safeOfferUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono"><span>Abrir Informe Técnico de Excedentes en Docs ↗</span></a></div>`
                                : ''; })()}
                            ${reasonBlock}
                            ${finB2BActions}
                        </div>`
                    });
                }
            });
        }

        // 2. Paquetes de Campañas de Marketing (MARKETING)
        if (deptFilter === 'ALL' || deptFilter === 'MARKETING') {
            (co.marketingCampaigns || []).forEach(camp => {
                const cst = camp.status || 'PENDIENTE_FINANZAS';
                let matchesCampTab = false;
                if (ordersTab === 'EN_PROCESO') matchesCampTab = (cst === 'PENDIENTE_FINANZAS');
                else if (ordersTab === 'COMPLETADAS') matchesCampTab = (cst === 'ACTIVO' || cst === 'COMPLETADO');
                else if (ordersTab === 'DENEGADAS') matchesCampTab = (cst === 'RECHAZADO' || cst === 'DENEGADO');

                if (matchesCampTab) {
                    const campPrice = !isNaN(Number(camp.price)) ? Number(camp.price) : (!isNaN(Number(camp.cost)) ? Number(camp.cost) : 0);
                    const campPkg = camp.packageName || camp.type || 'Campaña Publicitaria';
                    const campTitle = camp.title || camp.type || 'Acción Comercial';

                    let campBadge = 'bg-mars-yellow/20 text-mars-yellow border-mars-yellow';
                    if (cst === 'ACTIVO' || cst === 'COMPLETADO') campBadge = 'bg-mars-green/20 text-mars-green border-mars-green';
                    if (cst === 'RECHAZADO' || cst === 'DENEGADO') campBadge = 'bg-mars-magenta/20 text-mars-magenta border-mars-magenta';

                    allUnifiedItems.push({
                        needsMyAction: Boolean(isFinanzas && cst === 'PENDIENTE_FINANZAS'),
                        date: camp.date || '',
                        timestamp: camp.timestamp || 0,
                        html: `
                        <div class="bg-slate-900 border ${cst === 'PENDIENTE_FINANZAS' ? 'border-mars-yellow' : 'border-slate-800'} p-4 text-xs mb-3">
                            <div class="flex items-center gap-2 mb-2">
                                <span class="text-[10px] font-black uppercase px-2 py-0.5 bg-yellow-950 text-mars-yellow border border-mars-yellow/40">DEPTO: MARKETING (PAQUETE)</span>
                            </div>
                            ${ui.renderWorkflowTracker(['Solicitud MKT', 'Finanzas (Audita)', 'Activo / Pack'], cst === 'PENDIENTE_FINANZAS' ? 1 : ((cst === 'ACTIVO' || cst === 'COMPLETADO') ? 3 : 0))}
                            <div class="flex justify-between items-start border-b border-slate-800 pb-2 mb-2 flex-wrap gap-2">
                                <div>
                                    <span class="text-xs font-black uppercase px-2 py-0.5 border inline-flex items-center gap-1 ${campBadge}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(this.formatOrderStatusLabel(cst)), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(this.formatOrderStatusLabel(cst))}</span>
                                    <h4 class="text-white font-orbitron font-bold uppercase text-xs sm:text-sm mt-1.5">Pack Marketing: ${this.escapeHTML(campPkg)}</h4>
                                </div>
                                <div class="text-right">
                                    <span class="text-mars-yellow font-mono font-bold text-sm sm:text-base">-${campPrice.toFixed(2)} €v</span>
                                    <span class="block text-xs text-slate-300 font-mono">${this.escapeHTML(camp.date || '--')}</span>
                                </div>
                            </div>
                            <p class="text-slate-200 italic mb-1 break-words"><strong class="text-mars-cyan">Campaña:</strong> "${this.escapeHTML(campTitle)}"</p>
                            ${camp.requestReason ? `<p class="text-xs text-slate-200 bg-slate-950/70 border border-slate-800 px-2.5 py-2 rounded mb-2 break-words"><strong class="text-mars-cyan uppercase">Motivo MKT:</strong> ${this.escapeHTML(camp.requestReason)}</p>` : ''}
                            ${(cst === 'DENEGADO' || cst === 'RECHAZADO') && camp.rejectReason ? `<p class="text-red-300 font-sans text-xs bg-red-950/30 border border-mars-magenta/40 p-2 rounded my-1.5"><strong>Motivo Finanzas:</strong> ${this.escapeHTML(camp.rejectReason)}</p>` : ''}
                            ${(() => { const safeCampUrl = (camp.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(camp.driveUrl) && this.sanitizeDriveUrl) ? this.sanitizeDriveUrl(camp.driveUrl) : ''; return safeCampUrl
                                ? `<div class="hidden sm:block mb-2"><a href="${safeCampUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver propuesta de campaña en Docs ↗</span></a></div>
                                   <button type="button" onclick="ui.inspectMktCampDrawer('${this.escapeJsArg(camp.id)}')" class="sm:hidden w-full min-h-[44px] inline-flex items-center justify-center gap-1 mb-2 bg-slate-950 border border-mars-yellow/60 text-mars-yellow font-black uppercase text-xs py-2 px-3">[ ${typeof marsIcon === 'function' ? marsIcon('search', 'w-4 h-4 shrink-0') : ''} VER JUSTIFICACIÓN ]</button>`
                                : ''; })()}
                            ${(isFinanzas && cst === 'PENDIENTE_FINANZAS') ? `
                            <div class="flex flex-col sm:flex-row gap-2 mt-3 pt-2 border-t border-slate-800">
                                ${(this.isCompanyBankrupt && this.isCompanyBankrupt(co))
                                    ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 border border-mars-magenta/60 text-red-300 px-4 py-2.5 text-xs font-black uppercase flex-1 cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado: Números Rojos (≤ 0 €v)</button>`
                                    : `<button type="button" onclick="ui.approveMktCamp('${this.escapeJsArg(camp.id)}')" class="min-h-[44px] bg-mars-green text-black px-4 py-2.5 text-xs font-black uppercase hover:bg-white transition-all flex-1">Aprobar Paquete MKT</button>`}
                                <button type="button" onclick="ui.rejectMktCamp('${this.escapeJsArg(camp.id)}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta px-4 py-2.5 text-xs font-black uppercase hover:bg-mars-magenta hover:text-white transition-all flex-1">Rechazar</button>
                            </div>` : ''}
                        </div>`
                    });
                }

                // 2b. Acciones Individuales de Marketing (camp.executedActions)
                (camp.executedActions || []).forEach(act => {
                    const ast = act.status || 'PENDIENTE_CEO';
                    let matchesActTab = false;
                    if (ordersTab === 'EN_PROCESO') matchesActTab = (ast === 'PENDIENTE_CEO' || ast === 'VALIDADO_CEO');
                    else if (ordersTab === 'COMPLETADAS') matchesActTab = (ast === 'APROBADO_DOCENTE');
                    else if (ordersTab === 'DENEGADAS') matchesActTab = (ast === 'RECHAZADO_CEO');

                    if (matchesActTab) {
                        let actBadge = 'bg-mars-yellow/20 text-mars-yellow border-mars-yellow';
                        if (ast === 'APROBADO_DOCENTE') actBadge = 'bg-mars-green/20 text-mars-green border-mars-green';
                        else if (ast === 'VALIDADO_CEO') actBadge = 'bg-amber-950/60 text-amber-300 border-amber-500/60';
                        else if (ast === 'RECHAZADO_CEO') actBadge = 'bg-mars-magenta/20 text-mars-magenta border-mars-magenta';

                        allUnifiedItems.push({
                            date: act.date || camp.date || '',
                            timestamp: act.timestamp || 0,
                            needsMyAction: Boolean((isCEO && ast === 'PENDIENTE_CEO') || (isMarketing && ast === 'RECHAZADO_CEO')),
                            html: `
                            <div class="bg-slate-900 border ${ast === 'PENDIENTE_CEO' ? 'border-mars-yellow/80' : 'border-slate-800'} p-4 text-xs mb-3">
                                <div class="flex items-center gap-2 mb-2">
                                    <span class="text-[10px] font-black uppercase px-2 py-0.5 bg-mars-pink/15 text-mars-magenta border border-mars-magenta/40">DEPTO: MARKETING (ACCIÓN ESPECÍFICA)</span>
                                </div>
                                ${ui.renderWorkflowTracker(['Creatividad MKT', 'CEO (Valida)', 'Evaluación Docente'], ast === 'APROBADO_DOCENTE' ? 3 : (ast === 'VALIDADO_CEO' ? 2 : (ast === 'PENDIENTE_CEO' ? 1 : 0)))}
                                <div class="flex justify-between items-start border-b border-slate-800 pb-2 mb-2 flex-wrap gap-2">
                                    <div>
                                        <div class="flex flex-wrap items-center gap-1.5">
                                            <span class="text-xs font-black uppercase px-2 py-0.5 border inline-flex items-center gap-1 ${actBadge}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(this.formatOrderStatusLabel(ast)), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(this.formatOrderStatusLabel(ast))}</span>
                                            ${(act.teacherScore !== undefined && act.teacherScore !== null && Number.isFinite(Number(act.teacherScore))) ? `<span class="px-2 py-0.5 text-xs font-mono font-bold bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('star', 'w-3.5 h-3.5 shrink-0') : ''}<span>${Number(act.teacherScore)}/10</span></span>` : ''}
                                            ${act.publishedInOrbita ? `<span class="px-2 py-0.5 text-xs font-mono font-bold bg-cyan-950/60 border border-cyan-500/50 text-cyan-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('newspaper', 'w-3.5 h-3.5 shrink-0') : ''}<span>En Órbita.</span></span>` : ''}
                                        </div>
                                        <h4 class="text-white font-orbitron font-bold uppercase text-xs sm:text-sm mt-1.5">Acción: ${this.escapeHTML(act.title || act.type || 'Campaña')}</h4>
                                        <span class="text-[11px] text-slate-400 font-mono">Pack Vinculado: ${this.escapeHTML(camp.packageName || camp.type || '')}</span>
                                    </div>
                                    <div class="text-right">
                                        <span class="text-xs text-slate-300 font-mono block">${this.escapeHTML(act.date || camp.date || '--')}</span>
                                    </div>
                                </div>
                                ${act.desc ? `<p class="text-slate-300 mb-2 leading-relaxed break-words">${this.escapeHTML(act.desc)}</p>` : ''}
                                ${(() => { const safeActUrl = (act.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(act.driveUrl)) ? this.sanitizeDriveUrl(act.driveUrl) : ''; return safeActUrl
                                    ? `<div class="mb-3"><a href="${safeActUrl}" data-doc-url="${this.escapeAttr(act.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver Creatividad / Memoria en Docs ↗</span></a></div>`
                                    : ''; })()}
                                ${(ast === 'RECHAZADO_CEO') ? `
                                     <div class="bg-red-950/40 border border-red-500/40 p-2.5 text-xs text-red-300 mb-2 rounded space-y-1.5">
                                         <div><strong class="uppercase">Motivo Devolución CEO:</strong> ${this.escapeHTML(act.feedback || 'Revisión requerida por CEO')}</div>
                                         ${(() => { const safeRetActUrl = this.sanitizeDriveUrl(act.returnDriveUrl); return safeRetActUrl ? `<div><a href="${safeRetActUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-red-950/60 border border-red-500/50 text-red-300 hover:bg-red-900/60 hover:text-white rounded transition-colors font-mono font-bold">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver Correcciones del CEO en Drive ↗</span></a></div>` : ''; })()}
                                     </div>` : ''}
                                 ${(isMarketing && ast === 'RECHAZADO_CEO') ? `
                                 <div class="flex flex-col sm:flex-row gap-2 mt-3 pt-2 border-t border-slate-800">
                                     <button type="button" onclick="ui.modalResubmitMktAction('${this.escapeJsArg(camp.id)}', '${this.escapeJsArg(act.id)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-yellow text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all flex-1 shadow-sm">[ ${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''} Subsanar Enlace y Reenviar al CEO ]</button>
                                 </div>` : ''}
                                ${(isCEO && ast === 'PENDIENTE_CEO') ? `
                                <div class="flex flex-col sm:flex-row gap-2 mt-3 pt-2 border-t border-slate-800">
                                    <button type="button" onclick="ui.decideMktAction('${this.escapeJsArg(camp.id)}', '${this.escapeJsArg(act.id)}', true)" class="min-h-[44px] bg-mars-green text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all flex-1 shadow-sm">[ ✓ APROBAR ACCIÓN ]</button>
                                    <button type="button" onclick="ui.modalRejectMktAction('${this.escapeJsArg(camp.id)}', '${this.escapeJsArg(act.id)}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta px-4 py-2 text-xs font-black uppercase hover:bg-mars-magenta hover:text-white transition-all flex-1">[ ↩ DEVOLVER A MKT ]</button>
                                </div>` : ''}
                            </div>`
                        });
                    }
                });
            });
        }

        // 3. Hoja de Taller y Ensamble (OPERACIONES)
        if (deptFilter === 'ALL' || deptFilter === 'OPERACIONES') {
            const hoja = co.deliverables?.hoja_taller_fyq;
            if (hoja) {
                const hst = hoja.status || 'DRAFT_TECNICO';
                let matchesHojaTab = false;
                if (ordersTab === 'EN_PROCESO') matchesHojaTab = (hst === 'EN_TALLER_OPERARIO' || hst === 'SUBMITTED_TO_CEO');
                else if (ordersTab === 'COMPLETADAS') matchesHojaTab = (hst === 'DELIVERED_TO_TEACHER');
                else if (ordersTab === 'DENEGADAS') matchesHojaTab = (hst === 'CEO_REVISION' || hst === 'DEVUELTO_A_TECNICO' || hst === 'RETURNED_BY_TEACHER');

                if (matchesHojaTab) {
                    let hojaBadge = 'bg-mars-cyan/15 text-cyan-300 border-slate-700';
                    if (hst === 'SUBMITTED_TO_CEO') hojaBadge = 'bg-mars-yellow/20 text-mars-yellow border-mars-yellow';
                    if (hst === 'DELIVERED_TO_TEACHER') hojaBadge = 'bg-mars-green/20 text-mars-green border-mars-green';
                    if (hst === 'CEO_REVISION' || hst === 'DEVUELTO_A_TECNICO' || hst === 'RETURNED_BY_TEACHER') hojaBadge = 'bg-mars-magenta/20 text-mars-magenta border-mars-magenta';

                    allUnifiedItems.push({
                        date: hoja.updatedAt || '',
                        timestamp: hoja.timestamp || 0,
                        needsMyAction: Boolean((effectiveRole === 'OPERACIONES_IA' && hst === 'EN_TALLER_OPERARIO') || (isCEO && hst === 'SUBMITTED_TO_CEO')),
                        html: `
                        <div class="bg-slate-900 border ${hst === 'SUBMITTED_TO_CEO' ? 'border-mars-yellow' : 'border-slate-800'} p-4 text-xs mb-3">
                            <div class="flex items-center gap-2 mb-2">
                                <span class="text-[10px] font-black uppercase px-2 py-0.5 bg-slate-900/90 text-cyan-300 border border-slate-700">DEPTO: TALLER / OPERACIONES</span>
                            </div>
                            ${ui.renderWorkflowTracker(['I+D (Lista de piezas)', 'Taller (Montaje)', 'CEO (Aval)', 'Docente FyQ'], (hst === 'DELIVERED_TO_TEACHER' ? 4 : (hst === 'SUBMITTED_TO_CEO' || hst === 'CEO_REVISION' ? 2 : 1)))}
                            <div class="flex justify-between items-start border-b border-slate-800 pb-2 mb-2 flex-wrap gap-2">
                                <div>
                                    <span class="text-xs font-black uppercase px-2 py-0.5 border inline-flex items-center gap-1 ${hojaBadge}">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(this.escapeHTML(this.formatOrderStatusLabel(hst)), 'w-3.5 h-3.5 shrink-0') : this.escapeHTML(this.formatOrderStatusLabel(hst))}</span>
                                    <h4 class="text-white font-orbitron font-bold uppercase text-xs sm:text-sm mt-1.5">Hoja de Taller y Montaje</h4>
                                </div>
                                <div class="text-right">
                                    <span class="block text-xs text-slate-300 font-mono">${this.escapeHTML(String(hoja.updatedAt || '').slice(0, 10))}</span>
                                </div>
                            </div>
                            ${(() => { const safeHojaUrl = this.sanitizeDriveUrl(hoja.driveUrl); return safeHojaUrl ? `<div class="mb-2"><a href="${safeHojaUrl}" data-doc-url="${this.escapeAttr(hoja.driveUrl)}" onclick="ui.markDocOpened(this.dataset.docUrl)" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded hover:bg-cyan-900/50 transition-colors font-mono min-h-[44px]">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Ver Hoja de Taller en Docs ↗</span></a></div>` : ''; })()}
                            ${(isCEO && hst === 'SUBMITTED_TO_CEO') ? `
                            <div class="flex flex-col sm:flex-row gap-2 mt-3 pt-2 border-t border-slate-800">
                                <button type="button" onclick="ui.approveDeliverableByCEO('hoja_taller_fyq')" class="min-h-[44px] bg-mars-green text-black px-4 py-2.5 text-xs font-black uppercase hover:bg-white transition-all flex-1">[ ✓ VISAR HOJA TALLER ]</button>
                                <button type="button" onclick="ui.modalCeoReturnDeliverable('hoja_taller_fyq')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-mars-magenta px-4 py-2.5 text-xs font-black uppercase hover:bg-mars-magenta hover:text-white transition-all flex-1">[ ↩ DEVOLVER A TALLER ]</button>
                            </div>` : ''}
                        </div>`
                    });
                }
            }
        }

        const deptFilterButtons = [
            { id: 'ALL', label: 'TODOS' },
            { id: 'TECNICO', label: 'I+D (TÉCNICO)' },
            { id: 'MARKETING', label: 'MARKETING' },
            { id: 'OPERACIONES', label: 'TALLER' }
        ].map(b => `<button type="button" role="tab" aria-selected="${deptFilter === b.id}" onclick="ui.setOrdersDeptFilter('${b.id}')" class="min-h-[44px] px-3 py-1.5 text-xs font-bold uppercase transition-colors whitespace-nowrap ${deptFilter === b.id ? 'bg-mars-yellow text-black' : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'}">${b.label}</button>`).join('');

        allUnifiedItems.sort((a, b) => {
            const ta = Number(a.timestamp) || Date.parse(a.date || '') || 0;
            const tb = Number(b.timestamp) || Date.parse(b.date || '') || 0;
            return tb - ta;
        });

        const hiddenOrdersCount = Math.max(0, allUnifiedItems.length - visibleLimit);
        const sliceItems = allUnifiedItems.slice(0, visibleLimit);
        const inferNeedsAction = (it) => {
            if (it.needsMyAction !== undefined) return Boolean(it.needsMyAction);
            const h = String(it.html || '');
            if (isFinanzas && (h.includes("approveOrder(") || h.includes("modalReviewOrderFinanzas(") || h.includes("approveB2BBuyByFinanzas(") || h.includes("approveMktCamp(") || h.includes("approveB2BSell("))) return true;
            if (isCEO && (h.includes("decideMktAction(") || h.includes("approveDeliverableByCEO('hoja_taller_fyq')"))) return true;
            if (effectiveRole === 'OPERACIONES_IA' && h.includes("ui.navigate('cart'")) return true;
            return false;
        };
        let ordersListHtml = '';
        if (allUnifiedItems.length === 0) {
            ordersListHtml = `<div class="terminal-border bg-slate-950 p-6 my-2 text-center border-dashed border-mars-cyan/40">
                <div class="w-12 h-12 mx-auto mb-3 rounded-full bg-mars-cyan/10 border border-mars-cyan/50 flex items-center justify-center text-mars-cyan">
                    ${typeof marsIcon === 'function' ? marsIcon('package', 'w-6 h-6 shrink-0') : ''}
                </div>
                <h4 class="font-orbitron text-mars-cyan text-xs sm:text-sm font-bold uppercase tracking-wider mb-1.5">BÓVEDA DE ÓRDENES VACÍA</h4>
                <p class="text-xs text-slate-300 max-w-md mx-auto mb-4 leading-relaxed font-sans">
                    ${((co?.cart || []).length > 0)
                        ? `No hay órdenes enviadas todavía. <strong class="text-mars-cyan inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-3.5 h-3.5 shrink-0') : ''}<span>I+D tiene ${co.cart.length} partida(s) en borrador</span></strong> en el carrito sin enviar a Finanzas.`
                        : 'No hay órdenes registradas con este filtro.'}
                </p>
                <div class="flex flex-wrap justify-center gap-2">
                    ${effectiveRole === 'TECNICO' ? `
                        <button type="button" onclick="ui.navigate('market')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 bg-mars-cyan text-black font-bold text-xs uppercase tracking-wider hover:bg-white transition-all shadow-sm">
                            ${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''} Explorar SUPER-MARSKET
                        </button>` : ''}
                    ${isFinanzas ? `
                    <button type="button" onclick="ui.navigate('finance', { subTab: 'approve', anchorId: 'finance-pending-inbox' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 bg-mars-cyan text-black font-bold text-xs uppercase tracking-wider hover:bg-white transition-all shadow-sm">
                        ${typeof marsIcon === 'function' ? marsIcon('coins', 'w-4 h-4 shrink-0') : ''} Ir a Finanzas &amp; Movimientos
                    </button>
                    <button type="button" onclick="ui.navigate('contracts', { subTab: 'contracts' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 bg-amber-400 text-black font-bold text-xs uppercase tracking-wider hover:bg-white transition-all shadow-sm">
                        ${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Ver Contratos y Patrocinios
                    </button>` : ''}
                    <button type="button" onclick="ui.navigate('role_deliverables')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2 bg-slate-900 border border-slate-700 text-slate-200 hover:text-white font-bold text-xs uppercase tracking-wider transition-all">
                        ${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''} Ver Mis Entregables
                    </button>
                </div>
            </div>`;
        } else if (ordersTab === 'EN_PROCESO') {
            const myTurnItems = sliceItems.filter(inferNeedsAction);
            const otherItems = sliceItems.filter(it => !inferNeedsAction(it));
            if (myTurnItems.length > 0) {
                ordersListHtml += `<div class="text-xs font-bold uppercase text-mars-yellow mb-2 flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''}<span>Requieren tu acción (${myTurnItems.length})</span></div>` + myTurnItems.map(it => it.html).join('');
            }
            if (otherItems.length > 0) {
                const waitUnlockStrip = (!state.user?.admin && !state.user?.isVip) ? `
                <div class="mt-2 mb-2 px-3 py-2 bg-slate-950/80 border border-slate-800 rounded flex flex-wrap items-center justify-between gap-2 text-xs font-sans">
                    <span class="text-slate-300">Mientras esperas a otro departamento:</span>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="ui.navigate('role_deliverables', { section: 'deliverables' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''} Avanzar mis entregables</button>
                        <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-red-950/60 border border-red-500/50 text-red-200 hover:bg-red-800 font-bold text-xs uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} ¿Compañero ausente? Buzón Confidencial</button>
                    </div>
                </div>` : '';
                ordersListHtml += `<div class="text-xs font-bold uppercase text-slate-300 ${myTurnItems.length > 0 ? 'mt-4 ' : ''}mb-2 flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Esperando a otro departamento (${otherItems.length})</span></div>` + otherItems.map(it => it.html).join('') + waitUnlockStrip;
            }
        } else {
            ordersListHtml = sliceItems.map(it => it.html).join('');
        }
        if (hiddenOrdersCount > 0) {
            ordersListHtml += `<button type="button" onclick="ui.loadMoreOrders()" class="w-full min-h-[44px] bg-slate-950 border border-mars-cyan text-mars-cyan font-black uppercase text-xs py-2.5 px-4 tracking-widest hover:bg-mars-cyan hover:text-black transition-all">Ver más órdenes (+${hiddenOrdersCount})</button>`;
        }

        const orderTabCounts = { EN_PROCESO: 0, COMPLETADAS: 0, DENEGADAS: 0 };
        if (deptFilter === 'ALL' || deptFilter === 'TECNICO' || deptFilter === 'OPERACIONES') {
            (co.orders || []).forEach(o => {
                const s = o.status;
                if (deptFilter === 'OPERACIONES' && !['APROBADO_FINANZAS', 'APROBADO_DOCENTE', 'PARCIAL_EJECUTADO'].includes(s)) return;
                if (['PENDIENTE_FINANZAS', 'APROBADO_FINANZAS', 'PENDIENTE_DOCENTE', 'APROBADO_DOCENTE', 'PARCIAL_EJECUTADO'].includes(s)) orderTabCounts.EN_PROCESO++;
                else if (s === 'EJECUTADO') orderTabCounts.COMPLETADAS++;
                else if (['RECHAZADO', 'DENEGADO_DOCENTE', 'CANCELADO_DOCENTE', 'CANCELADO_OTRA_EMPRESA'].includes(s)) orderTabCounts.DENEGADAS++;
            });
        }
        if (deptFilter === 'ALL' || deptFilter === 'TECNICO') {
            (state.data.b2bMarket || []).forEach(of => {
                if (!of || of.sellerCoId !== (co.id || state.user.coId)) return;
                const os = of.status || 'PENDIENTE_FINANZAS';
                if (['PENDIENTE_FINANZAS', 'EN_VENTA', 'EN_ADUANA'].includes(os)) orderTabCounts.EN_PROCESO++;
                else if (os === 'VENDIDO') orderTabCounts.COMPLETADAS++;
                else if (['RECHAZADO_FINANZAS', 'RETIRADO', 'CANCELADO'].includes(os)) orderTabCounts.DENEGADAS++;
            });
        }
        if (deptFilter === 'ALL' || deptFilter === 'MARKETING') {
            (co.marketingCampaigns || []).forEach(cp => {
                const cs = cp.status || 'PENDIENTE_FINANZAS';
                if (cs === 'PENDIENTE_FINANZAS') orderTabCounts.EN_PROCESO++;
                else if (cs === 'ACTIVO' || cs === 'COMPLETADO') orderTabCounts.COMPLETADAS++;
                else if (cs === 'RECHAZADO' || cs === 'DENEGADO') orderTabCounts.DENEGADAS++;
                (cp.executedActions || []).forEach(ac => {
                    const as = ac.status || 'PENDIENTE_CEO';
                    if (as === 'PENDIENTE_CEO' || as === 'VALIDADO_CEO') orderTabCounts.EN_PROCESO++;
                    else if (as === 'APROBADO_DOCENTE') orderTabCounts.COMPLETADAS++;
                    else if (as === 'RECHAZADO_CEO') orderTabCounts.DENEGADAS++;
                });
            });
        }
        if (deptFilter === 'ALL' || deptFilter === 'OPERACIONES') {
            const hj = co.deliverables?.hoja_taller_fyq;
            if (hj) {
                const hs = hj.status || 'DRAFT_TECNICO';
                if (hs === 'EN_TALLER_OPERARIO' || hs === 'SUBMITTED_TO_CEO') orderTabCounts.EN_PROCESO++;
                else if (hs === 'DELIVERED_TO_TEACHER') orderTabCounts.COMPLETADAS++;
                else if (hs === 'CEO_REVISION' || hs === 'DEVUELTO_A_TECNICO' || hs === 'RETURNED_BY_TEACHER') orderTabCounts.DENEGADAS++;
            }
        }

        const ordersTabsHtml = [
            { id: 'EN_PROCESO', label: `En Proceso (${orderTabCounts.EN_PROCESO})` },
            { id: 'COMPLETADAS', label: `Completadas (${orderTabCounts.COMPLETADAS})` },
            { id: 'DENEGADAS', label: `Denegadas (${orderTabCounts.DENEGADAS})` }
        ].map(t => `<button type="button" role="tab" aria-selected="${ordersTab === t.id}" onclick="ui.setOrdersFilterTab('${t.id}')" class="min-h-[44px] px-1.5 sm:px-3 py-2 text-[11px] sm:text-xs font-bold uppercase transition-colors text-center leading-tight rounded-sm ${ordersTab === t.id ? 'bg-mars-cyan text-black' : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'}">${t.label}</button>`).join('');

        const bovedaSection = `
        <div class="terminal-border bg-mars-card p-4 sm:p-6 border-t-4 border-t-mars-cyan">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 border-b border-mars-border pb-3 gap-2">
                <div>
                    <h3 class="font-orbitron text-mars-cyan text-sm sm:text-base uppercase tracking-tighter font-black">Bóveda de Órdenes y Adquisiciones</h3>
                    <p class="text-xs text-slate-300 uppercase mt-1">Supervisión integral de I+D, Campañas de Marketing y Taller de Ensamble.</p>
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    ${(effectiveRole === 'TECNICO' || Boolean(state.user?.admin)) ? `<button type="button" onclick="ui.navigate('market', { marketTab: 'B2B' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-mars-yellow/15 border border-mars-yellow text-mars-yellow hover:bg-mars-yellow hover:text-black text-xs font-bold uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} Ver 2.ª mano en Tienda ➔</button>` : ''}
                </div>
            </div>
            <!-- Filtro de Estado -->
            <div role="tablist" aria-label="Filtrar órdenes por estado" class="grid grid-cols-3 gap-1.5 mb-3">
                ${ordersTabsHtml}
            </div>
            <!-- Filtro por Departamento -->
            <div role="tablist" aria-label="Filtrar por departamento" class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-2 mb-4 pb-2 border-b border-slate-800">
                ${deptFilterButtons}
            </div>
            <div class="space-y-3">
                ${ordersListHtml}
            </div>
        </div>`;

        wrapper.innerHTML = kpisHtml.replace('id="orders-proc-inline-count">--', `id="orders-proc-inline-count">${orderTabCounts.EN_PROCESO}`) + bovedaSection;
        el.appendChild(wrapper);
    },

    formatOrderStatusLabel(rawStatus) {
        const key = String(rawStatus || '').toUpperCase().trim();
        const map = {
            PENDIENTE_FINANZAS: '⏳ Turno de Finanzas',
            APROBADO_FINANZAS: '📦 Turno de Taller',
            PARCIAL_EJECUTADO: '🟡 Recepción Parcial',
            EJECUTADO: '✓ Recibido en Taller',
            RECHAZADO: '❌ Denegado por Finanzas',
            DENEGADO: '❌ Denegado por Finanzas',
            ACTIVO: '✓ Paquete Activo',
            COMPLETADO: '✓ Completado',
            PENDIENTE_CEO: '⏳ Turno del CEO',
            SUBMITTED_TO_CEO: '⏳ Turno del CEO',
            VALIDADO_CEO: '⏳ Turno del Docente',
            APROBADO_DOCENTE: '✓ Aprobado por Docente',
            DELIVERED_TO_TEACHER: '✓ Entregado al Docente',
            RECHAZADO_CEO: '↩️ Devuelto para Corregir',
            CEO_REVISION: '↩️ Devuelto para Corregir',
            DEVUELTO_A_TECNICO: '↩️ Devuelto para Corregir',
            EN_TALLER_OPERARIO: '🔧 Turno de Taller',
            PENDIENTE_DOCENTE: '⏳ Revisión del profe (Aduana)',
            DENEGADO_DOCENTE: '❌ Denegado en Revisión (Aduana)',
            EN_VENTA: '🏷️ En venta (2.ª mano)',
            EN_ADUANA: '⏳ Revisión del profe (Aduana)',
            VENDIDO: '✓ Vendido (2.ª mano)'
        };
        return map[key] || key.replace(/_/g, ' ');
    },

    modalCheckout() {
        const co = state.data.companies[state.user.coId];
        if (!co || !co.cart || co.cart.length === 0) {
            return this.showModal("Carrito de la compra", "<p class='text-slate-300 text-xs sm:text-sm'>El carrito de la compra está vacío.</p>", "");
        }
        if (typeof gamification !== 'undefined' && gamification.getEffectiveCatalogPrice) {
            const catMapChk = new Map((state.data?.catalog || []).map(c => [String(c.id), c]));
            co.cart.forEach(cIt => {
                const defIt = catMapChk.get(String(cIt.id));
                if (defIt) cIt.price = gamification.getEffectiveCatalogPrice(defIt, state.data?.config, co, co.id);
            });
        }

        let total = 0;
        let html = `<div id="cart-modal-items" class="max-h-60 overflow-y-auto mb-4 border-b border-mars-border pb-2 space-y-2 pr-1">`;
        co.cart.forEach(item => {
            const sum = item.price * item.qty;
            total += sum;
            const isConsumable = this.isConsumableCatalogItem ? this.isConsumableCatalogItem(item) : false;
            html += `
            <div data-cart-item="${this.escapeHTML(item.id)}" class="flex flex-wrap justify-between items-center gap-2 text-xs bg-black p-2.5 border border-slate-800 transition-all duration-300">
                <div class="flex-grow min-w-0">
                    <span class="text-mars-cyan font-bold uppercase block break-words">${this.escapeHTML(item.name)}</span>
                    <span class="text-slate-300 block">${Number(item.price).toFixed(2)} €v / ${this.escapeHTML(item.unit)}</span>
                </div>
                <div class="flex flex-wrap items-center justify-between w-full sm:w-auto gap-2 shrink-0">
                    <div class="flex items-center gap-2">
                        <button type="button" aria-label="Disminuir cantidad de ${this.escapeHTML(item.name)}" onclick="ui.removeFromCart('${this.escapeJsArg(item.id)}')" class="min-h-[44px] min-w-[44px] border border-mars-magenta/50 text-mars-magenta font-black px-2 hover:bg-mars-magenta/20 flex items-center justify-center">-</button>
                        <span class="cart-item-qty text-white font-mono w-6 text-center font-bold">${Number(item.qty)}</span>
                        <button type="button" aria-label="Aumentar 1 de ${this.escapeHTML(item.name)}" onclick="ui.addToCart('${this.escapeJsArg(item.id)}', 1, true)" class="min-h-[44px] min-w-[44px] border border-mars-green/50 text-mars-green font-black px-2 hover:bg-mars-green/20 flex items-center justify-center">+</button>
                        ${isConsumable ? `<button type="button" aria-label="Aumentar 5 de ${this.escapeHTML(item.name)}" onclick="ui.addToCart('${this.escapeJsArg(item.id)}', 5, true)" class="min-h-[44px] min-w-[44px] border border-mars-cyan/50 text-mars-cyan font-black px-2 hover:bg-mars-cyan/20 flex items-center justify-center font-mono">+5</button>` : ''}
                    </div>
                    <span class="cart-item-subtotal text-mars-green font-mono font-bold min-w-[4.5rem] text-right whitespace-nowrap tabular-nums">${sum.toFixed(2)} €v</span>
                    <button type="button" aria-label="Quitar ${this.escapeHTML(item.name)} del carrito" title="Quitar línea del carrito" onclick="ui.deleteFromCart('${this.escapeJsArg(item.id)}')" class="min-h-[44px] min-w-[44px] border border-mars-magenta/40 text-red-300 hover:bg-red-950/60 font-bold px-2 flex items-center justify-center rounded">${typeof marsIcon === 'function' ? marsIcon('trash', 'w-4 h-4 shrink-0') : ''}</button>
                </div>
            </div>`;
        });
        const freeBalCart = state.getFreeVirtualBalance ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        const pendingB2CCount = (co.orders || []).filter(o => o && o.type === 'B2C_ORDER' && o.status === 'PENDIENTE_FINANZAS').length;
        const maxPendingB2CReached = pendingB2CCount >= 2;
        html += `</div>
        <div class="bg-slate-900 p-3 mb-4 border border-mars-cyan space-y-1.5">
            <div class="flex justify-between items-center">
                <span class="text-xs text-slate-300 uppercase font-bold">Presupuesto Estimado</span>
                <span id="cart-total-badge" class="text-lg font-orbitron font-black text-mars-cyan">${total.toFixed(2)} €v</span>
            </div>
            <div class="flex justify-between items-center text-[11px] font-mono border-t border-slate-800 pt-1">
                <span class="text-slate-400">Saldo Libre Real disponible:</span>
                <span class="${freeBalCart <= 0 ? 'text-red-300 font-bold' : 'text-mars-green font-bold'}">${freeBalCart.toFixed(2)} €v</span>
            </div>
            <p id="cart-free-balance-warning" class="${total > freeBalCart ? '' : 'hidden '}text-[11px] text-amber-300 font-sans pt-1"><span class="inline-flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 shrink-0 mt-0.5') : ''}<span>El pedido supera tu Saldo Libre Real. Finanzas deberá recortar partidas o esperar nuevos ingresos.</span></span></p>
        </div>
        ${maxPendingB2CReached ? `
        <div class="mb-4 p-3 bg-amber-950/50 border border-amber-500 text-amber-200 text-xs font-sans rounded space-y-1">
            <p class="font-bold uppercase text-amber-300 flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Límite de 2 pedidos B2C pendientes en Finanzas</span></p>
            <p>Ya tenéis <strong>${pendingB2CCount}</strong> pedidos B2C esperando revisión de Finanzas. Pedid a Finanzas que resuelva alguno antes de enviar otro nuevo.</p>
        </div>` : ''}
        <details class="bg-slate-950/80 border border-slate-800 rounded mb-4">
            <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 cursor-pointer select-none text-xs font-sans text-cyan-300 hover:text-white font-semibold">
                <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Exportar tabla para Economía (opcional)</span></span>
                <span class="shrink-0">▾</span>
            </summary>
            <div class="px-3 pb-2.5 pt-1 border-t border-slate-800/80">
                ${this.renderShoppingExportBar(null, true)}
            </div>
        </details>
        <p class="text-xs text-emerald-300 bg-emerald-950/30 border border-emerald-500/30 p-2.5 rounded font-sans flex items-start gap-1.5">
            ${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span><strong>Envío directo a Finanzas:</strong> Al confirmar, el pedido pasa directamente a Finanzas para validar el presupuesto sin necesidad de crear documento.</span>
        </p>
        `;
        
        const isBankruptCart = Boolean(this.isCompanyBankrupt && this.isCompanyBankrupt(co));
        const actions = isBankruptCart
            ? `<div class="flex flex-col sm:flex-row gap-2 w-full">
                <button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 flex-1 bg-red-950/60 border border-mars-magenta/60 text-red-300 px-4 py-2.5 text-xs font-black uppercase cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado: Saldo ≤ 0 €v</button>
                <button type="button" onclick="ui.closeModal(); ui.navigate('contracts', { subTab: 'contracts' });" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-amber-400 text-black px-4 py-2.5 text-xs font-black uppercase hover:bg-white">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Ir a Contratos</button>
                <button type="button" onclick="ui.closeModal(); ui.navigate('tech_workshop', { workshopTab: 'pieces' });" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black px-4 py-2.5 text-xs font-black uppercase hover:bg-white">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-4 h-4 shrink-0') : ''} Vender 2.ª mano</button>
              </div>`
            : (maxPendingB2CReached
                ? `<div class="flex flex-col sm:flex-row gap-2 w-full">
                    <button type="button" id="btn-transmit-cart" disabled class="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 bg-slate-800 border border-amber-500/50 text-amber-300 px-5 py-2.5 text-xs font-black uppercase cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Límite de 2 pedidos pendientes en Finanzas</span></button>
                    <button type="button" onclick="ui.closeModal(); ui.navigate('orders');" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-4 py-2.5 bg-mars-cyan text-black hover:bg-white font-black uppercase text-xs rounded">${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''} Ver pedidos pendientes</button>
                   </div>`
                : `<button type="button" id="btn-transmit-cart" onclick="ui.confirmCart(${total})" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan text-black px-5 py-2.5 text-xs font-black uppercase tracking-wider hover:bg-white transition-all w-full sm:w-auto">${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''} Enviar pedido a Finanzas</button>`);
        this.showModal("Carrito de la compra (I+D)", html, actions);
    },

    async confirmCart(total) {
        const driveUrl = '';

        const co = state.data.companies[state.user.coId];
        if (!co) return;
        if (this.getEffectiveRole(co) !== 'TECNICO' && !state.user?.admin) {
            return this.notify("Solo el Dpto. Técnico (o su Auxiliar vinculado) puede enviar pedidos al carrito.", "warning");
        }
        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }
        if (!Array.isArray(co.cart) || co.cart.length === 0) {
            return this.notify("Tu carrito está vacío. Añade al menos una partida antes de enviar.", "warning");
        }
        if (this.acquireActionLock && !this.acquireActionLock('confirm-cart-' + state.user.coId, 1500)) return;
        const btnCart = document.getElementById('btn-transmit-cart');
        if (btnCart) btnCart.disabled = true;

        if (typeof state.executeAction === 'function') {
            const itemsPayload = co.cart.map(it => ({ id: it.id, qty: Math.max(1, Number(it.qty) || 1) }));
            const res = await state.executeAction('CREATE_B2C_ORDER', { items: itemsPayload, driveUrl });
            if (res && res.success) {
                this.closeModal();
                this.notify("✅ Orden transmitida a Finanzas con precio oficial sellado en servidor.", "success");
                this.render();
            } else {
                if (btnCart) btnCart.disabled = false;
                this.notify("❌ " + (res?.message || res?.error || "No se pudo crear la orden."), "error");
            }
            return;
        }
    },

    _getEffectiveB2COrderPricing(order, co) {
        const items = Array.isArray(order?.items) ? order.items : [];
        const lockedTotal = Number(order?.total || 0);
        if (!order || order.type !== 'B2C_ORDER' || typeof gamification === 'undefined' || typeof gamification.getBrentInfo !== 'function') {
            return { expired: false, items, effectiveTotal: lockedTotal, lockedTotal };
        }
        const brentInfo = gamification.getBrentInfo(state.data?.config, co, state.user?.coId);
        const lockUntil = Number(order.priceLockUntil || 0);
        const expired = Boolean(brentInfo?.active && (lockUntil === 0 || Date.now() > lockUntil));
        if (!expired) {
            return { expired: false, items, effectiveTotal: lockedTotal, lockedTotal };
        }
        const catalogList = Array.isArray(state.data?.catalog) ? state.data.catalog : [];
        let effectiveTotal = 0;
        const mappedItems = items.map(it => {
            const catMatch = (it && it.id) ? (catalogList.find(c => c && String(c.id) === String(it.id)) || it) : it;
            const unitPrice = typeof gamification.getEffectiveCatalogPrice === 'function'
                ? gamification.getEffectiveCatalogPrice(catMatch, state.data?.config, co, state.user?.coId)
                : (Number(it?.price) || 0);
            const q = Math.max(1, Number(it?.qty) || 1);
            effectiveTotal += unitPrice * q;
            return { ...it, effectivePrice: unitPrice };
        });
        effectiveTotal = Math.round(effectiveTotal * 100) / 100;
        return { expired: true, items: mappedItems, effectiveTotal, lockedTotal };
    },

    async approveOrder(oid, skipLowBalanceConfirm = false) {
        if (!state.user || this.getEffectiveRole() !== 'FINANZAS') return this.notify("Solo Finanzas (o su Auxiliar vinculado) puede aprobar órdenes.", "warning");
        const co = state.data.companies[state.user.coId];
        if (!co || !co.orders) return;

        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }

        const order = co.orders.find(o => String(o.id) === String(oid));
        if (!order || order.status !== 'PENDIENTE_FINANZAS') return;

        const pricing = this._getEffectiveB2COrderPricing(order, co);
        const effectiveTotal = pricing.effectiveTotal;
        const freeBal = (typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        const partialHint = (order.items || []).length > 1 ? ' Puedes usar «⚙️ Revisar Partidas» para aprobar solo una parte.' : '';
        if (co.balance < effectiveTotal) {
            return this.notify(`Fondos virtuales insuficientes (${co.balance.toFixed(2)} €v disponibles para ${effectiveTotal.toFixed(2)} €v).${partialHint}`, "error");
        }
        if (freeBal < effectiveTotal) {
            return this.notify(`Saldo libre insuficiente (${freeBal.toFixed(2)} €v libres descontando pedidos ya aprobados pendientes de Taller).${partialHint}`, "error");
        }
        const freeAfter = this._round2(freeBal - effectiveTotal);
        const expiryNote = pricing.expired ? `\n⚠️ El bloqueo Brent 72h ha caducado: se aplicará el precio vigente actual (${effectiveTotal.toFixed(2)} €v en lugar de ${pricing.lockedTotal.toFixed(2)} €v).` : '';
        if (!skipLowBalanceConfirm && typeof this.confirmAction === 'function') {
            if (freeAfter <= 0) {
                const msg = `Esta autorización (${effectiveTotal.toFixed(2)} €v) dejará el Saldo Libre en 0.00 €v (todo el dinero quedará reservado para pedidos en Taller). Cuando Operaciones los reciba y descuente la caja real, entraréis en Números Rojos (≤ 0 €v) hasta conseguir nuevos ingresos.${expiryNote} ¿Continuar?`;
                return this.confirmAction('⚠️ Saldo Libre Agotado (Reservado)', msg, () => this.approveOrder(oid, true), 'Autorizar Igualmente', true);
            }
            return this.confirmAction(
                `✓ Confirmar Autorización de Orden #${order.id}`,
                `Importe: -${effectiveTotal.toFixed(2)} €v · Saldo libre tras aprobar: ${freeAfter.toFixed(2)} €v.\nSiguiente paso: pasará al Taller para compra física.${expiryNote} ¿Confirmar?`,
                () => this.approveOrder(oid, true),
                'Sí, Autorizar Orden'
            );
        }
        const lockKey = 'fin-approve-order-' + order.id;
        if (this.acquireActionLock && !this.acquireActionLock(lockKey, 15000)) return;

        if (typeof state.executeAction === 'function') {
            try {
                const res = await state.executeAction('APPROVE_B2C_ORDER', { orderId: order.id });
                if (res && res.success) {
                    const updOrd = state.data.companies?.[state.user.coId]?.orders?.find(o => String(o.id) === String(order.id));
                    const repricedMsg = updOrd?.repricedOnExpiry ? ` (bloqueo 72h caducado: actualizado a ${Number(updOrd.total).toFixed(2)} €v)` : '';
                    this.financeSubTab = 'approve';
                    this.notify(`✅ Orden #${order.id} aprobada${repricedMsg}. Pasa a Logística de Despliegue Físico.`, "success");
                    this.render();
                } else {
                    this.notify("❌ " + (res?.message || res?.error || "Error al aprobar orden."), "error");
                }
            } finally {
                if (typeof this.releaseActionLock === 'function') this.releaseActionLock(lockKey);
            }
            return;
        }
        if (typeof this.releaseActionLock === 'function') this.releaseActionLock(lockKey);
    },

    async approveMktCamp(campId, skipLowBalanceConfirm = false) {
        if (!state.user || this.getEffectiveRole() !== 'FINANZAS') return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.marketingCampaigns) return;

        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }

        const camp = co.marketingCampaigns.find(c => String(c.id) === String(campId));
        if (!camp || camp.status !== 'PENDIENTE_FINANZAS') return;

        const price = Number(camp.price) || 0;
        const freeBal = (typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        if (co.balance < price || freeBal < price) {
            return this.notify(`Saldo libre insuficiente (${freeBal.toFixed(2)} €v libres contando pedidos comprometidos en taller; el pack cuesta ${price.toFixed(2)} €v).`, "error");
        }
        const freeAfter = this._round2(freeBal - price);
        const realBalAfter = this._round2((Number(co.balance) || 0) - price);
        if (!skipLowBalanceConfirm && typeof this.confirmAction === 'function') {
            if (freeAfter <= 0) {
                const msg = realBalAfter <= 0
                    ? `Autorizar este pack (-${price.toFixed(2)} €v) dejará la caja real en ${realBalAfter.toFixed(2)} €v y activará el bloqueo de Números Rojos (≤ 0 €v). ¿Continuar?`
                    : `Contando pedidos aprobados pendientes de taller (${freeBal.toFixed(2)} €v libres), autorizar este pack (-${price.toFixed(2)} €v) dejará el Saldo Libre en ${freeAfter.toFixed(2)} €v (el resto de la caja quedará reservado para Taller). ¿Continuar?`;
                return this.confirmAction(realBalAfter <= 0 ? '⚠️ Alerta de Números Rojos' : '⚠️ Saldo Libre Agotado (Reservado)', msg, () => this.approveMktCamp(campId, true), 'Autorizar Pack', true);
            }
            return this.confirmAction(
                `📢 Confirmar Pack: ${camp.packageName || camp.title || 'Marketing'}`,
                `Importe: -${price.toFixed(2)} €v · Saldo libre tras aprobar: ${freeAfter.toFixed(2)} €v.\nSiguiente paso: activará el paquete de Marketing. ¿Autorizar?`,
                () => this.approveMktCamp(campId, true),
                'Sí, Autorizar Pack'
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('fin-approve-mkt-' + campId, 1500)) return;

        const res = await state.executeAction('APPROVE_MKT_CAMPAIGN', { campId: camp.id });
        if (res && (res.ok || res.success)) {
            telemetry.log("MKT APROBADO", `Aprobado ${camp.packageName} (-${price}€v)`);
            this.financeSubTab = 'approve';
            state.saveLocalOnly();
            this.notify(`✅ Paquete publicitario activado y fondos descontados del Historial.`, "success");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || res?.message || 'No se pudo aprobar el paquete publicitario.'}`, "error");
        }
    },

    approveMktPackage(campId) {
        return this.approveMktCamp(campId);
    },

    rejectMktPackage(campId) {
        return this.rejectMktCamp(campId);
    },

    async rejectMktCamp(campId, directReason = null) {
        if (!state.user || this.getEffectiveRole() !== 'FINANZAS') return false;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.marketingCampaigns) return false;

        const camp = co.marketingCampaigns.find(c => String(c.id) === String(campId));
        if (!camp || camp.status !== 'PENDIENTE_FINANZAS') return false;

        if (!directReason) {
            this.modalRejectMktCamp(campId);
            return false;
        }

        const res = await state.executeAction('REJECT_MKT_CAMPAIGN', {
            campId: camp.id,
            reason: directReason
        });
        if (res && (res.ok || res.success)) {
            telemetry.log("MKT RECHAZADO", `Denegado ${camp.packageName} (${directReason})`);
            state.saveLocalOnly();
            this.notify(`❌ Solicitud de paquete de marketing denegada.`, "info");
            this.render();
            return true;
        } else {
            this.notify(`❌ ${res?.error || res?.message || 'No se pudo denegar el paquete publicitario.'}`, "error");
            return false;
        }
    },

    modalRejectMktCamp(campId) {
        if (!state.user || this.getEffectiveRole() !== 'FINANZAS') return;
        const co = state.data.companies[state.user.coId];
        const camp = (co?.marketingCampaigns || []).find(c => String(c.id) === String(campId));
        if (!camp || camp.status !== 'PENDIENTE_FINANZAS') return;
        const reasons = (typeof MKT_PACK_REJECT_REASONS_DEF !== 'undefined' && Array.isArray(MKT_PACK_REJECT_REASONS_DEF))
            ? MKT_PACK_REJECT_REASONS_DEF
            : [
                "Saldo insuficiente o reservado para materiales críticos de I+D",
                "El paquete supera el límite recomendable para esta fase",
                "El motivo o tipo de pack elegido no encaja ahora con el plan",
                "Conviene esperar a ingresar contrato comercial o patrocinio"
            ];
        const html = `
            <div class="space-y-3 font-sans text-xs">
                <p class="text-slate-300 leading-relaxed">Vas a denegar el paquete <strong>${this.escapeHTML(camp.packageName || 'Marketing')}</strong> (${Number(camp.price || 0).toFixed(2)} €v). Selecciona el motivo tipificado:</p>
                <label for="reject-mkt-camp-reason" class="text-mars-magenta uppercase font-bold block">Motivo Tipificado</label>
                <select id="reject-mkt-camp-reason" class="w-full min-h-[44px] bg-slate-900 border border-mars-magenta p-2.5 text-base sm:text-xs text-white outline-none">
                    ${reasons.map(r => `<option value="${this.escapeHTML(r)}">${this.escapeHTML(r)}</option>`).join('')}
                </select>
            </div>
        `;
        const actions = `<button type="button" onclick="ui.confirmRejectMktCamp('${this.escapeJsArg(campId)}')" class="min-h-[44px] bg-mars-magenta text-white px-5 py-2.5 text-xs font-black uppercase hover:bg-white hover:text-mars-magenta transition-colors w-full sm:w-auto">Confirmar Denegación de Pack</button>`;
        this.showModal("Denegar Paquete Publicitario", html, actions);
    },

    async confirmRejectMktCamp(campId) {
        if (this.acquireActionLock && !this.acquireActionLock('fin-reject-mkt-' + campId, 1500)) return;
        const el = document.getElementById('reject-mkt-camp-reason');
        const fallbackReason = (typeof MKT_PACK_REJECT_REASONS_DEF !== 'undefined' && MKT_PACK_REJECT_REASONS_DEF[0])
            ? MKT_PACK_REJECT_REASONS_DEF[0]
            : 'Saldo insuficiente o reservado para materiales críticos de I+D';
        const reason = el ? this.cleanInput(el.value) : fallbackReason;
        const ok = await this.rejectMktCamp(campId, reason);
        if (ok) this.closeModal();
    },

    async approveB2BSell(offerId, skipConfirm = false) {
        if (!state.user || (this.getEffectiveRole() !== 'FINANZAS' && !state.user.admin)) {
            return this.notify("Solo Finanzas (o su Auxiliar vinculado) puede aprobar ventas de 2.ª mano.", "warning");
        }
        const co = state.data.companies[state.user.coId];
        if (!co) return;

        state.data.b2bMarket = state.data.b2bMarket || [];
        const offer = state.data.b2bMarket.find(o => o.id === offerId && o.sellerCoId === state.user.coId);
        if (!offer) return this.notify("Oferta de 2.ª mano no localizada.", "error");
        if (offer.status !== 'PENDIENTE_FINANZAS') {
            return this.notify("Esta propuesta de 2.ª mano ya ha sido tramitada.", "warning");
        }
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🏷️ Confirmar Publicación en 2.ª mano',
                `Vas a publicar "${offer.itemName}" por +${Number(offer.price || 0).toFixed(2)} €v.\nCuando otro equipo la compre y el profe la valide, ingresaréis el importe en caja. ¿Confirmar?`,
                () => this.approveB2BSell(offerId, true),
                'Sí, Publicar en 2.ª mano'
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('fin-approve-b2bsell-' + offerId, 1500)) return;

        if (typeof state.executeB2BAction === 'function') {
            const res = await state.executeB2BAction('REVIEW_B2B_OFFER', {
                offerId: String(offerId),
                decision: 'APPROVE'
            });
            if (!res || !res.ok) {
                this.render();
                return this.notify(`❌ ${res?.error || 'No se pudo aprobar la oferta de 2.ª mano en el servidor.'}`, "error");
            }
            this.financeSubTab = 'approve';
            telemetry.log("OFERTA B2B APROBADA", `Finanzas aprobó venta B2B: ${offer.itemName} por ${offer.price}€v`);
            this.notify(`✅ Oferta de 2.ª mano de "${offer.itemName}" aprobada y publicada en el mercado.`, "success");
            this.render();
            return;
        }

        const prevOffer = { status: offer.status, updatedAt: offer.updatedAt };
        let ordItem = null;
        let prevOrdItem = null;
        if (co.orders && offer.sourceOrderKey) {
            const dashPos = String(offer.sourceOrderKey).lastIndexOf('-');
            const ordId = dashPos >= 0 ? String(offer.sourceOrderKey).slice(0, dashPos) : String(offer.sourceOrderKey);
            const itemIdx = dashPos >= 0 ? String(offer.sourceOrderKey).slice(dashPos + 1) : '';
            const ord = co.orders.find(o => String(o.id) === ordId);
            if (ord && ord.items && ord.items[Number(itemIdx)]) {
                ordItem = ord.items[Number(itemIdx)];
                prevOrdItem = { b2bStatus: ordItem.b2bStatus, ordUpdatedAt: ord.updatedAt };
                ordItem.b2bStatus = 'EN_VENTA';
                ord.updatedAt = Date.now();
            }
        }

        offer.status = 'EN_VENTA';
        offer.updatedAt = Date.now();
        const prevCoUpdatedAt = co.updatedAt;
        co.updatedAt = Date.now();
        state.saveLocalOnly();

        const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (ok === false) {
            const coFresh = state.data.companies?.[state.user.coId];
            const offerFresh = (state.data.b2bMarket || []).find(o => o.id === offerId && o.sellerCoId === state.user.coId);
            if (offerFresh) Object.assign(offerFresh, prevOffer);
            if (coFresh && coFresh.orders && offer.sourceOrderKey) {
                const dashPos = String(offer.sourceOrderKey).lastIndexOf('-');
                const ordId = dashPos >= 0 ? String(offer.sourceOrderKey).slice(0, dashPos) : String(offer.sourceOrderKey);
                const itemIdx = dashPos >= 0 ? String(offer.sourceOrderKey).slice(dashPos + 1) : '';
                const ordFresh = coFresh.orders.find(o => String(o.id) === ordId);
                const ordItemFresh = (ordFresh && ordFresh.items && ordFresh.items[Number(itemIdx)]) ? ordFresh.items[Number(itemIdx)] : null;
                if (ordItemFresh && prevOrdItem) {
                    ordItemFresh.b2bStatus = prevOrdItem.b2bStatus;
                    ordFresh.updatedAt = prevOrdItem.ordUpdatedAt;
                }
            }
            if (coFresh) coFresh.updatedAt = prevCoUpdatedAt;
            if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
            state.saveLocalOnly();
            this.render();
            return this.notify("❌ No se pudo sincronizar la operación B2B con el servidor. Revisa tu conexión e inténtalo de nuevo.", "error");
        }

        ui.pushNotification(state.user.coId, 'TECNICO', `Finanzas ha aprobado y publicado en B2B: ${offer.itemName} por ${Number(offer.price).toFixed(2)} €v.`, 'success', { view: 'market' });
        telemetry.log("OFERTA B2B APROBADA", `Finanzas aprobó venta B2B: ${offer.itemName} por ${offer.price}€v`);
        state.save(state.user.coId);
        this.notify(`✅ Oferta B2B de "${offer.itemName}" aprobada y publicada en el mercado.`, "success");
        this.render();
    },

    modalRejectB2BSell(offerId) {
        if (!state.user || (this.getEffectiveRole() !== 'FINANZAS' && !state.user.admin)) {
            return this.notify("Solo Finanzas (o su Auxiliar vinculado) puede gestionar ofertas de 2.ª mano.", "warning");
        }
        const offer = (state.data.b2bMarket || []).find(o => o.id === offerId && o.sellerCoId === state.user.coId);
        if (!offer) return this.notify("Oferta B2B no localizada.", "error");

        const reasons = [
            "Precio propuesto no competitivo o alejado del mercado",
            "Margen de amortización insuficiente para la tesorería",
            "Estrategia de tesorería: conviene conservar la pieza en inventario",
            "Motivo de desinversión no justificado para esta fase"
        ];
        const initCounterFmt = Math.min(999.99, Math.max(0.10, Number(offer.price) || 0.10)).toFixed(2);

        const html = `
            <p class="text-xs text-slate-200 mb-4 leading-relaxed">Devolver la propuesta de venta de <strong>${this.escapeHTML(offer.itemName)}</strong> a I+D (Técnico) para su revisión.</p>
            <div class="space-y-3">
                <div>
                    <label for="b2b-reject-reason" class="text-xs text-mars-yellow uppercase font-bold block mb-1.5">Motivo Tipificado de Devolución</label>
                    <select id="b2b-reject-reason" class="w-full min-h-[44px] bg-slate-900 border border-mars-yellow text-base sm:text-xs text-white p-2.5 font-bold outline-none cursor-pointer">
                        ${reasons.map(r => `<option value="${this.escapeHTML(r)}">${this.escapeHTML(r)}</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label for="b2b-counter-price" class="text-xs text-mars-cyan uppercase font-bold block mb-1.5">Contraoferta / Precio Sugerido (000,00 €v)</label>
                    <div class="flex items-center gap-2">
                        <input type="text" inputmode="decimal" id="b2b-counter-price" value="${initCounterFmt}" placeholder="000.00" onkeydown="if(['e','E','+','-'].includes(event.key)) event.preventDefault();" oninput="if (ui.sanitizeB2BPriceInput) ui.sanitizeB2BPriceInput(this)" class="flex-1 min-h-[44px] bg-slate-900 border border-mars-cyan p-2.5 text-base sm:text-sm text-mars-green font-mono font-bold outline-none">
                        <span class="px-3 py-2.5 min-h-[44px] flex items-center bg-slate-950 border border-slate-700 text-mars-yellow font-mono font-bold text-sm">€v</span>
                    </div>
                    <p class="text-[11px] text-slate-400 mt-1">Solo números y coma decimal (de 0,10 a 999,99 €v). El Dpto. Técnico recibirá esta recomendación.</p>
                </div>
            </div>
        `;
        const actions = `<button type="button" onclick="ui.confirmRejectB2BSell('${this.escapeJsArg(offerId)}')" class="min-h-[44px] w-full sm:w-auto bg-mars-magenta text-white px-5 py-2.5 text-xs font-black uppercase hover:bg-white hover:text-black transition-all">Devolver Propuesta a Técnico</button>`;
        this.showModal("Devolver Propuesta B2B", html, actions);
    },

    async confirmRejectB2BSell(offerId) {
        if (!state.user || (this.getEffectiveRole() !== 'FINANZAS' && !state.user.admin)) return;
        const elReason = document.getElementById('b2b-reject-reason');
        const elPrice = document.getElementById('b2b-counter-price');
        if (!elReason || !elPrice) return;

        const reason = this.cleanInput(elReason.value);
        const counterStr = String(elPrice.value || '').trim().replace(',', '.');
        const counterRaw = parseFloat(counterStr);
        if (!/^\d{1,3}(\.\d{1,2})?$/.test(counterStr) || !Number.isFinite(counterRaw) || counterRaw < 0.10 || counterRaw > 999.99) {
            return this.notify("Introduce un precio sugerido válido en formato 000,00 €v (entre 0,10 y 999,99 €v).", "warning");
        }
        const counterPrice = Math.round(counterRaw * 100) / 100;

        const co = state.data.companies[state.user.coId];
        if (!co) return;

        state.data.b2bMarket = state.data.b2bMarket || [];
        const offer = state.data.b2bMarket.find(o => o.id === offerId && o.sellerCoId === state.user.coId);
        if (!offer) return this.notify("Oferta B2B no localizada.", "error");
        if (offer.status !== 'PENDIENTE_FINANZAS') {
            return this.notify("Esta propuesta B2B ya ha sido tramitada.", "warning");
        }
        const minCounter = Math.max(0.10, Math.round(0.01 * Math.max(1, Number(offer.qty) || 1) * 100) / 100);
        if (counterPrice < minCounter) {
            return this.notify(`El precio sugerido mínimo es de ${minCounter.toFixed(2)} €v.`, "warning");
        }
        if (this.acquireActionLock && !this.acquireActionLock('fin-reject-b2bsell-' + offerId, 1500)) return;

        if (typeof state.executeB2BAction === 'function') {
            const res = await state.executeB2BAction('REVIEW_B2B_OFFER', {
                offerId: String(offerId),
                decision: 'REJECT',
                reason,
                counterPrice
            });
            if (!res || !res.ok) {
                this.render();
                return this.notify(`❌ ${res?.error || 'No se pudo devolver la propuesta B2B en el servidor.'}`, "error");
            }
            telemetry.log("PROPUESTA B2B RECHAZADA", `Finanzas devolvió venta B2B: ${offer.itemName}. Motivo: ${reason}. Sugerido: ${counterPrice}€v`);
            this.closeModal();
            this.notify(`↩ Propuesta devuelta a Técnico con precio sugerido de ${counterPrice.toFixed(2)} €v.`, "info");
            this.render();
            return;
        }

        const prevOffer = {
            status: offer.status,
            rejectReason: offer.rejectReason,
            suggestedPrice: offer.suggestedPrice,
            updatedAt: offer.updatedAt
        };
        let ordRef = null;
        let ordItem = null;
        let prevOrdItem = null;

        offer.status = 'RECHAZADO_FINANZAS';
        offer.rejectReason = reason;
        offer.suggestedPrice = counterPrice;
        offer.updatedAt = Date.now();

        if (co.orders && offer.sourceOrderKey) {
            const dashPos = String(offer.sourceOrderKey).lastIndexOf('-');
            const ordId = dashPos >= 0 ? String(offer.sourceOrderKey).slice(0, dashPos) : String(offer.sourceOrderKey);
            const itemIdx = dashPos >= 0 ? String(offer.sourceOrderKey).slice(dashPos + 1) : '';
            ordRef = co.orders.find(o => String(o.id) === ordId);
            if (ordRef && ordRef.items && ordRef.items[Number(itemIdx)]) {
                ordItem = ordRef.items[Number(itemIdx)];
                prevOrdItem = {
                    b2bStatus: ordItem.b2bStatus,
                    b2bRejectReason: ordItem.b2bRejectReason,
                    b2bSuggestedPrice: ordItem.b2bSuggestedPrice,
                    ordUpdatedAt: ordRef.updatedAt
                };
                ordItem.b2bStatus = 'RECHAZADO_FINANZAS';
                ordItem.b2bRejectReason = reason;
                ordItem.b2bSuggestedPrice = counterPrice;
                ordRef.updatedAt = Date.now();
            }
        }
        const prevCoUpdatedAt = co.updatedAt;
        co.updatedAt = Date.now();
        state.saveLocalOnly();

        const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (ok === false) {
            const coFresh = state.data.companies?.[state.user.coId];
            const offerFresh = (state.data.b2bMarket || []).find(o => o.id === offerId && o.sellerCoId === state.user.coId);
            if (offerFresh) Object.assign(offerFresh, prevOffer);
            if (coFresh && coFresh.orders && offer.sourceOrderKey) {
                const dashPos = String(offer.sourceOrderKey).lastIndexOf('-');
                const ordId = dashPos >= 0 ? String(offer.sourceOrderKey).slice(0, dashPos) : String(offer.sourceOrderKey);
                const itemIdx = dashPos >= 0 ? String(offer.sourceOrderKey).slice(dashPos + 1) : '';
                const ordFresh = coFresh.orders.find(o => String(o.id) === ordId);
                const ordItemFresh = (ordFresh && ordFresh.items && ordFresh.items[Number(itemIdx)]) ? ordFresh.items[Number(itemIdx)] : null;
                if (ordItemFresh && prevOrdItem) {
                    ordItemFresh.b2bStatus = prevOrdItem.b2bStatus;
                    ordItemFresh.b2bRejectReason = prevOrdItem.b2bRejectReason;
                    ordItemFresh.b2bSuggestedPrice = prevOrdItem.b2bSuggestedPrice;
                    ordFresh.updatedAt = prevOrdItem.ordUpdatedAt;
                }
            }
            if (coFresh) coFresh.updatedAt = prevCoUpdatedAt;
            if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
            state.saveLocalOnly();
            this.render();
            return this.notify("❌ No se pudo sincronizar la devolución B2B con el servidor. Revisa tu conexión e inténtalo de nuevo.", "error");
        }

        ui.pushNotification(state.user.coId, 'TECNICO', `Finanzas ha devuelto la propuesta B2B de "${offer.itemName}". Precio sugerido: ${counterPrice.toFixed(2)} €v.`, 'warning', { view: 'tech_workshop' });
        telemetry.log("PROPUESTA B2B RECHAZADA", `Finanzas devolvió venta B2B: ${offer.itemName}. Motivo: ${reason}. Sugerido: ${counterPrice}€v`);
        state.save(state.user.coId);
        this.closeModal();
        this.notify(`↩ Propuesta devuelta a Técnico con precio sugerido de ${counterPrice.toFixed(2)} €v.`, "info");
        this.render();
    },

    async withdrawB2BOffer(offerId, skipConfirm = false) {
        if (!state.user || (this.getEffectiveRole() !== 'FINANZAS' && !state.user.admin)) {
            return this.notify("Solo Finanzas (o su Auxiliar vinculado) puede retirar ofertas de 2.ª mano.", "warning");
        }
        const co = state.data.companies[state.user.coId];
        if (!co) return;

        state.data.b2bMarket = state.data.b2bMarket || [];
        const offer = state.data.b2bMarket.find(o => o.id === offerId && o.sellerCoId === state.user.coId);
        if (!offer) return this.notify("Oferta no localizada.", "error");

        const b2bContracts = state.data.b2bContracts || [];
        const inCustoms = b2bContracts.find(c => 
            (c.offerId === offerId || (c.sellerCoId === offer.sellerCoId && c.sourceOrderKey && offer.sourceOrderKey && c.sourceOrderKey === offer.sourceOrderKey)) && 
            (c.status === 'PENDIENTE_ADUANA' || c.status === 'APROBADO')
        );
        if (inCustoms) {
            return this.notify("No se puede retirar del mercado porque una startup ya ha adquirido este lote y está en trámite aduanero.", "error");
        }
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🗑️ Retirar Oferta B2B',
                `¿Seguro que quieres retirar "${offer.itemName}" (${Number(offer.price).toFixed(2)} €v) del Mercado B2B y devolverla al taller?`,
                () => this.withdrawB2BOffer(offerId, true),
                'Sí, Retirar Oferta',
                true
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('fin-withdraw-b2b-' + offerId, 1500)) return;

        if (typeof state.executeB2BAction === 'function') {
            const res = await state.executeB2BAction('WITHDRAW_B2B_OFFER', {
                offerId: String(offerId)
            });
            if (!res || !res.ok) {
                this.render();
                return this.notify(`❌ ${res?.error || 'No se pudo retirar la oferta B2B en el servidor.'}`, "error");
            }
            telemetry.log("OFERTA B2B RETIRADA", `Finanzas retiró del mercado B2B: ${offer.itemName}`);
            this.notify(`🗑️ Oferta de "${offer.itemName}" retirada del mercado. Pieza devuelta al taller.`, "success");
            this.render();
            return;
        }

        const prevOffer = { status: offer.status, updatedAt: offer.updatedAt };
        let ordRef = null;
        let ordItem = null;
        let prevOrdItem = null;

        offer.status = 'RETIRADO';
        offer.updatedAt = Date.now();

        if (co.orders && offer.sourceOrderKey) {
            const dashPos = String(offer.sourceOrderKey).lastIndexOf('-');
            const ordId = dashPos >= 0 ? String(offer.sourceOrderKey).slice(0, dashPos) : String(offer.sourceOrderKey);
            const itemIdx = dashPos >= 0 ? String(offer.sourceOrderKey).slice(dashPos + 1) : '';
            ordRef = co.orders.find(o => String(o.id) === ordId);
            if (ordRef && ordRef.items && ordRef.items[Number(itemIdx)]) {
                ordItem = ordRef.items[Number(itemIdx)];
                prevOrdItem = {
                    hasB2bStatus: Object.prototype.hasOwnProperty.call(ordItem, 'b2bStatus'),
                    b2bStatus: ordItem.b2bStatus,
                    b2bProposedPrice: ordItem.b2bProposedPrice,
                    b2bSuggestedPrice: ordItem.b2bSuggestedPrice,
                    b2bRejectReason: ordItem.b2bRejectReason,
                    ordUpdatedAt: ordRef.updatedAt
                };
                delete ordItem.b2bStatus;
                delete ordItem.b2bProposedPrice;
                delete ordItem.b2bSuggestedPrice;
                delete ordItem.b2bRejectReason;
                ordRef.updatedAt = Date.now();
            }
        }
        const prevCoUpdatedAt = co.updatedAt;
        co.updatedAt = Date.now();
        state.saveLocalOnly();

        const ok = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (ok === false) {
            Object.assign(offer, prevOffer);
            if (ordItem && prevOrdItem) {
                if (prevOrdItem.hasB2bStatus) ordItem.b2bStatus = prevOrdItem.b2bStatus;
                if (prevOrdItem.b2bProposedPrice !== undefined) ordItem.b2bProposedPrice = prevOrdItem.b2bProposedPrice;
                if (prevOrdItem.b2bSuggestedPrice !== undefined) ordItem.b2bSuggestedPrice = prevOrdItem.b2bSuggestedPrice;
                if (prevOrdItem.b2bRejectReason !== undefined) ordItem.b2bRejectReason = prevOrdItem.b2bRejectReason;
                if (ordRef) ordRef.updatedAt = prevOrdItem.ordUpdatedAt;
            }
            co.updatedAt = prevCoUpdatedAt;
            state.saveLocalOnly();
            return this.notify("❌ No se pudo sincronizar la retirada B2B con el servidor. Revisa tu conexión e inténtalo de nuevo.", "error");
        }

        ui.pushNotification(state.user.coId, 'TECNICO', `Finanzas ha retirado del mercado B2B: ${offer.itemName}. Devuelto al inventario de taller.`, 'info', { view: 'tech_workshop' });
        telemetry.log("OFERTA B2B RETIRADA", `Finanzas retiró del mercado B2B: ${offer.itemName}`);
        state.save(state.user.coId);
        this.notify(`🗑️ Oferta de "${offer.itemName}" retirada del mercado. Pieza devuelta al taller.`, "success");
        this.render();
    },

    viewFinance(el) {
        if (!el || !state.user) return;
        const co = state.data.companies[state.user.coId];
        if (!co) return auth.logout();

        const effectiveRole = this.getEffectiveRole(co);
        const isCEO = effectiveRole === 'CEO';
        const isFinanzas = effectiveRole === 'FINANZAS';
        co.ledger = co.ledger || [];
        co.realCosts = co.realCosts || [];
        const docs = co.deliverables || {};

        const cleanLedgerFin = (typeof state.getCleanLedger === 'function') ? state.getCleanLedger(co) : co.ledger;
        const virtualSpend = cleanLedgerFin.filter(l => Number(l?.delta) < 0).reduce((acc, l) => acc + Math.abs(Number(l.delta) || 0), 0);
        const grossCosts = state.getCompanyGrossOperatingCosts ? state.getCompanyGrossOperatingCosts(co) : 0;
        const sponsorAmt = state.getCompanySponsorAmount ? state.getCompanySponsorAmount(co) : 0;
        const opCosts = state.getCompanyOperatingCosts ? state.getCompanyOperatingCosts(co) : { gross: grossCosts, sponsorReduction: sponsorAmt, net: grossCosts };
        const netOpCosts = (opCosts && typeof opCosts.net === 'number') ? opCosts.net : ((typeof opCosts === 'number') ? opCosts : grossCosts);
        const sponsorTierLabel = co.sponsorAwarded ? (co.sponsorData?.tier || co.sponsorAwarded || 'SPONSOR') : null;

        const maxVisibleLedger = 100;
        const activeLedgerFilter = this.ledgerFilter || 'ALL';
        const deptFilterMap = {
            TECNICO: ['TECNICO', 'ADUANA_B2B', 'I+D'],
            MARKETING: ['MARKETING'],
            OPERACIONES_IA: ['OPERACIONES_IA', 'OPERACIONES'],
            CEO: ['CEO', 'TASAS_ADMINISTRATIVAS', 'REGISTRO_MERCANTIL', 'CONTRATO_COMERCIAL'],
            DOCENTE: ['DOCENTE', 'AEE', 'PATROCINIO']
        };
        const cleanLedger = this.getCleanLedger(co);
        const filteredLedger = cleanLedger.filter(entry => {
            if (activeLedgerFilter === 'ALL') return true;
            if (activeLedgerFilter === 'INGRESOS') return Number(entry.delta || 0) > 0;
            if (activeLedgerFilter === 'GASTOS') return Number(entry.delta || 0) < 0;
            const deptUp = String(entry.dept || '').toUpperCase();
            const keys = deptFilterMap[activeLedgerFilter] || [activeLedgerFilter];
            return keys.some(k => deptUp.includes(k));
        });
        const visibleLedger = filteredLedger.slice(0, maxVisibleLedger);

        const wrapper = document.createElement('div');
        const pendingOrdersList = (co.orders || []).filter(o => o.status === 'PENDIENTE_FINANZAS');
        const pendingB2BSales = (state.data.b2bMarket || []).filter(o => o && o.sellerCoId === state.user.coId && o.status === 'PENDIENTE_FINANZAS');
        const pendingMktPacks = (co.marketingCampaigns || []).filter(c => c.status === 'PENDIENTE_FINANZAS');
        const totalPendingFinCount = pendingOrdersList.length + pendingB2BSales.length + pendingMktPacks.length;

        const auxFinPillHtml = this.renderAuxParityPill ? this.renderAuxParityPill(co) : '';

        const defsFin = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const curPhaseFin = (typeof this.getCurrentPhaseKey === 'function') ? this.getCurrentPhaseKey() : 'I';
        const getPhaseFin = (d) => (typeof this.getDeliverablePhase === 'function') ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
        const hasPendingEcoDeliverable = defsFin.some(d => d.role === 'FINANZAS' && getPhaseFin(d) === curPhaseFin && !this.isDeliverableLocked(d.key, co) && (!co.deliverables?.[d.key] || co.deliverables[d.key].status === 'CEO_REVISION'));
        const waitingCeoEcoDeliverable = defsFin.find(d => d.role === 'FINANZAS' && getPhaseFin(d) === curPhaseFin && co.deliverables?.[d.key]?.status === 'SUBMITTED_TO_CEO');
        const isCeoViewingFin = (this.getEffectiveRole(co) === 'CEO');

        const isFinBankrupt = Boolean(this.isCompanyBankrupt && this.isCompanyBankrupt(co));
        const activeFinTab = (this.financeSubTab === 'approve' || this.financeSubTab === 'ledger')
            ? this.financeSubTab
            : ((isFinanzas && (totalPendingFinCount > 0 || isFinBankrupt)) ? 'approve' : 'ledger');
        const finTabCls = (k) => activeFinTab === k
            ? (k === 'approve' ? 'bg-mars-yellow text-black border-mars-yellow font-black' : 'bg-mars-cyan text-black border-mars-cyan font-black')
            : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-mars-cyan';
        const draftCartCount = (co.cart || []).length;
        const approvedForWorkshopCount = (co.orders || []).filter(o => o && o.type !== 'MARKETING' && (o.status === 'APROBADO_FINANZAS' || o.status === 'APROBADO_DOCENTE' || o.status === 'PARCIAL_EJECUTADO')).length;
        const customsB2BCount = (co.orders || []).filter(o => o && o.type === 'B2B_BUY_REQUEST' && o.status === 'PENDIENTE_DOCENTE').length;
        const ballHints = [];
        if (draftCartCount > 0) ballHints.push(`<span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-3.5 h-3.5 shrink-0') : ''}<span>I+D tiene ${draftCartCount} partida(s) en borrador en el carrito</span></span>`);
        if (approvedForWorkshopCount > 0) ballHints.push(`<span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('package', 'w-3.5 h-3.5 shrink-0') : ''}<span>Taller tiene ${approvedForWorkshopCount} pedido(s) aprobados pendientes de recepcionar</span></span>`);
        if (customsB2BCount > 0) ballHints.push(`<span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-3.5 h-3.5 shrink-0') : ''}<span>${customsB2BCount} compra(s) de 2.ª mano esperando Revisión del profe (Aduana)</span></span>`);
        if (waitingCeoEcoDeliverable) ballHints.push(`<span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-3.5 h-3.5 shrink-0') : ''}<span>El CEO tiene "${this.escapeHTML(waitingCeoEcoDeliverable.shortName || waitingCeoEcoDeliverable.name)}" pendiente de visado</span></span>`);
        if (hasPendingEcoDeliverable) ballHints.push(`<span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-3.5 h-3.5 shrink-0') : ''}<span>Tienes abierto el entregable de Economía de esta fase en Entregables</span></span>`);
        const ballLineHtml = ballHints.length > 0
            ? (ballHints.length === 1
                ? `<p class="text-xs text-slate-200 font-sans mt-1"><strong>¿Quién tiene la pelota ahora?</strong> ${ballHints[0]}.</p>`
                : `<div class="text-xs text-slate-200 font-sans mt-1"><strong>¿Quién tiene la pelota ahora?</strong><ul class="list-disc list-inside mt-0.5 space-y-0.5">${ballHints.map(h => `<li>${h}</li>`).join('')}</ul></div>`)
            : '';

        const finStatusBannerHtml = (isFinanzas ? (isFinBankrupt ? (pendingB2BSales.length > 0 ? `
            <div class="mb-4 p-3 bg-amber-950/50 border border-amber-500/60 rounded text-xs text-amber-200 font-sans inline-flex items-start gap-1.5 w-full">
                ${typeof marsIcon === 'function' ? marsIcon('lightbulb', 'w-4 h-4 text-amber-300 shrink-0 mt-0.5') : ''}<span><strong>Salida rápida:</strong> tienes <strong>${pendingB2BSales.length} venta(s) de 2.ª mano</strong> abajo. Apruébala para ingresar €v y salir de Números Rojos.</span>
            </div>` : `
            <div class="mb-4 p-3.5 bg-red-950/50 border border-mars-magenta/70 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs font-sans">
                <div>
                    <span class="font-bold text-red-200 uppercase flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Empresa en Números Rojos (Saldo real ≤ 0 €v)</span></span>
                    <span class="text-xs text-red-100">Los gastos están bloqueados hasta conseguir nuevos ingresos mediante Contratos, Patrocinios o ventas de 2.ª mano.</span>
                    ${ballLineHtml}
                </div>
                <div class="flex flex-wrap gap-2 shrink-0">
                    <button type="button" onclick="ui.navigate('contracts', { subTab: 'contracts' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 bg-amber-400 text-black hover:bg-white font-black text-xs uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''} Ir a Contratos</button>
                    <button type="button" onclick="ui.navigate('orders')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''} Ver pedidos</button>
                </div>
            </div>`) : (totalPendingFinCount > 0 ? '' : (hasPendingEcoDeliverable ? `
            <div class="mb-4 p-3.5 bg-cyan-950/30 border border-mars-cyan/50 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs">
                <div>
                    <span class="font-bold text-mars-cyan uppercase flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''}<span>Sin compras pendientes · Tienes entregables de Economía en curso</span></span>
                    <span class="text-xs text-slate-300 font-sans">Revisa el entregable de esta fase en Entregables &amp; Dossier o controla el Historial inferior.</span>
                    ${ballLineHtml}
                </div>
                <button type="button" onclick="ui.navigate('role_deliverables', { section: 'deliverables' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 shrink-0 px-3.5 py-2 bg-mars-cyan text-black hover:bg-white font-black text-xs uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''} Ir a Entregables ➔</button>
            </div>` : (waitingCeoEcoDeliverable ? `
            <div class="mb-4 p-3.5 bg-amber-950/30 border border-amber-500/50 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs">
                <div>
                    <span class="font-bold text-amber-300 uppercase flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>${this.escapeHTML(waitingCeoEcoDeliverable.shortName || waitingCeoEcoDeliverable.name)} enviado · Turno del CEO</span></span>
                    <span class="text-xs text-slate-300 font-sans">${waitingCeoEcoDeliverable.key === 'budgetInitial' ? 'El CEO debe visarlo para desbloquear los Contratos de Fase I. ' : 'El CEO debe visarlo para entregarlo al docente de Economía. '}Si hay bloqueo prolongado, puedes reportarlo confidencialmente al Claustro.</span>
                    ${ballLineHtml}
                </div>
                <div class="flex flex-wrap gap-2 shrink-0">
                    <button type="button" onclick="ui.navigate('role_deliverables', { section: 'deliverables' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 bg-slate-900 border border-amber-500/50 text-amber-300 hover:bg-amber-400 hover:text-black font-bold text-xs uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''} Ver Estado ➔</button>
                    <button type="button" onclick="ui.modalReportInactivity()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 bg-red-950/60 border border-red-500/50 text-red-200 hover:bg-red-800 font-bold text-xs uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Buzón Confidencial</button>
                </div>
            </div>` : (activeFinTab === 'approve' ? '' : `
            <div class="mb-4 p-3.5 bg-emerald-950/30 border border-emerald-500/40 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs">
                <div>
                    <span class="font-bold text-emerald-300 uppercase flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>Todo al día en Finanzas (0 solicitudes pendientes)</span></span>
                    <span class="text-xs text-slate-300 font-sans">Cuando Técnico o Marketing envíen compras o packs de campaña, aparecerán aquí para tu visto bueno.</span>
                    ${ballLineHtml}
                </div>
                <button type="button" onclick="ui.navigate('role_deliverables', { section: 'deliverables' })" class="min-h-[44px] inline-flex items-center justify-center gap-1 shrink-0 px-3.5 py-2 bg-slate-900 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-500 hover:text-black font-bold text-xs uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('upload', 'w-4 h-4 shrink-0') : ''} Mis Entregables ➔</button>
            </div>`))))) : (totalPendingFinCount > 0 ? `
            <div class="mb-4 p-3.5 bg-slate-900/90 border border-amber-500/50 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs">
                <div>
                    <span class="font-bold text-mars-yellow uppercase flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Turno de Finanzas: ${totalPendingFinCount} solicitud(es) pendiente(s) de autorización</span></span>
                    <span class="text-xs text-slate-300 font-sans">Finanzas (o su Auxiliar vinculado) debe autorizarlas. Si el titular ha faltado hoy, el CEO puede solicitar vincular al Socio Auxiliar (requiere validación docente).</span>
                </div>
                <div class="flex flex-wrap gap-2 shrink-0">
                    ${(isCeoViewingFin && !co.auxRoleDept) ? `<button type="button" onclick="ui.modalCreateAuxRole()" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 bg-mars-yellow text-black hover:bg-white font-black text-xs uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('users', 'w-4 h-4 shrink-0') : ''} Solicitar Auxiliar</button>` : ''}
                    <button type="button" onclick="ui.navigate('orders')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3.5 py-2 bg-slate-950 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded">${typeof marsIcon === 'function' ? marsIcon('radio', 'w-4 h-4 shrink-0') : ''} Ver Órdenes ➔</button>
                </div>
            </div>` : `
            <div class="mb-4 p-3.5 bg-emerald-950/25 border border-emerald-500/35 rounded text-xs font-sans text-slate-200">
                <span class="font-bold text-emerald-300 uppercase flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>Sin autorizaciones pendientes en Finanzas</span></span>
                ${ballLineHtml}
            </div>`));

        const committedB2C = state.getCommittedB2CBalance ? state.getCommittedB2CBalance(co) : 0;
        const freeBalFin = state.getFreeVirtualBalance ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        const ledgerTotals = filteredLedger.reduce((acc, e) => {
            const d = Number(e?.delta || 0);
            if (d >= 0) acc.in += d;
            else acc.out += Math.abs(d);
            acc.net += d;
            return acc;
        }, { in: 0, out: 0, net: 0 });
        let pendingAuthorizationsHtml = '';
        if (isFinanzas && totalPendingFinCount > 0) {
            const totalPendingSpend = this._round2(pendingOrdersList.reduce((sum, o) => {
                const isB2B = o.type === 'B2B_BUY_REQUEST';
                const pr = isB2B ? Number(o.total || 0) : (this._getEffectiveB2COrderPricing(o, co).effectiveTotal || 0);
                return sum + pr;
            }, 0) + pendingMktPacks.reduce((sum, c) => sum + (Number(c.price || c.cost || 0)), 0));
            const freeAfterAllPending = this._round2(freeBalFin - totalPendingSpend);
            const pendingSumPillHtml = (totalPendingFinCount >= 2 && totalPendingSpend > 0)
                ? `<span class="px-2.5 py-1 text-[11px] font-mono font-bold rounded border ${freeAfterAllPending <= 0 ? 'bg-red-950/60 border-mars-magenta/60 text-red-300' : 'bg-slate-950 border-amber-500/50 text-amber-300'} break-words max-w-full leading-snug sm:whitespace-nowrap">Total gastos pendientes: <span class="whitespace-nowrap tabular-nums">-${totalPendingSpend.toFixed(2)} €v</span> · Saldo libre si apruebas todos: <span class="whitespace-nowrap tabular-nums">${freeAfterAllPending.toFixed(2)} €v</span></span>`
                : `<span class="text-[10px] font-mono text-slate-400 uppercase">Requieren Acción Financiera</span>`;

            pendingAuthorizationsHtml = `
            <div id="finance-pending-inbox" class="terminal-border p-4 sm:p-5 mb-6 border-t-4 border-t-mars-yellow bg-slate-900 shadow-md">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3 border-b border-slate-800 pb-2">
                    <div class="flex items-center gap-2">
                        <span class="w-2.5 h-2.5 rounded-full bg-mars-yellow"></span>
                        <h3 class="font-orbitron text-mars-yellow font-bold text-xs sm:text-sm uppercase tracking-tight flex items-center gap-1">
                            ${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''}<span>Bandeja de Autorización Presupuestaria (${totalPendingFinCount} pendientes)</span>
                        </h3>
                    </div>
                    ${pendingSumPillHtml}
                </div>
                <div class="space-y-3">
                    ${pendingOrdersList.map(order => {
                        const isB2BBuy = order.type === 'B2B_BUY_REQUEST';
                        const itemsSummary = (order.items || []).map(i => `${this.escapeHTML(i.name)} ×${Number(i.qty) || 1}`).join(' · ');
                        const pricing = isB2BBuy ? { expired: false, effectiveTotal: Number(order.total || 0), lockedTotal: Number(order.total || 0) } : this._getEffectiveB2COrderPricing(order, co);
                        const ordTotal = this._round2(pricing.effectiveTotal);
                        const freeAfterOrd = this._round2(freeBalFin - ordTotal);
                        const lockUntilTs = Number(order.priceLockUntil || 0);
                        let brentLockBadgeHtml = '';
                        if (!isB2BBuy && lockUntilTs > 0) {
                            if (pricing.expired) {
                                brentLockBadgeHtml = `<span class="px-2 py-0.5 text-[10px] font-mono font-bold bg-amber-950/70 border border-amber-400/60 text-amber-300 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Bloqueo 72h caducado (antes ${pricing.lockedTotal.toFixed(2)} €v)</span></span>`;
                            } else {
                                const remMs = Math.max(0, lockUntilTs - Date.now());
                                const remH = Math.floor(remMs / 3600000);
                                const remM = Math.floor((remMs % 3600000) / 60000);
                                const untilLabel = new Date(lockUntilTs).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
                                brentLockBadgeHtml = `<span class="px-2 py-0.5 text-[10px] font-mono font-bold bg-cyan-950/70 border border-cyan-500/60 text-cyan-200 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Precio Brent congelado · quedan ${remH}h ${remM}m (hasta ${this.escapeHTML(untilLabel)})</span></span>`;
                            }
                        }
                        return `
                        <div class="bg-black/70 border border-amber-500/50 p-3.5 rounded flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-2 mb-1 flex-wrap">
                                    <span class="px-2 py-0.5 text-[11px] font-black uppercase rounded ${isB2BBuy ? 'bg-amber-950 text-mars-yellow border border-amber-500' : 'bg-cyan-950 text-mars-cyan border border-cyan-500'}">
                                        ${isB2BBuy ? '🤝 2.ª mano · Compra entre equipos' : '🧪 I+D · Pedido de materiales'}
                                    </span>
                                    <span class="text-xs text-slate-400 font-mono">Orden #${this.escapeHTML(order.id)}</span>
                                    ${brentLockBadgeHtml}
                                </div>
                                <h4 class="text-white font-bold text-xs sm:text-sm uppercase">
                                    ${isB2BBuy ? `${this.escapeHTML(order.items?.[0]?.name || 'Pieza B2B')} (Vendedor: ${this.escapeHTML(order.sellerName || 'Otra Empresa')})` : `${(order.items || []).length} Partidas solicitadas por I+D`}
                                </h4>
                                ${(!isB2BBuy && itemsSummary) ? `<p class="text-[11px] text-slate-300 font-sans mt-0.5 break-words">${itemsSummary}</p>` : ''}
                                <div class="flex items-center gap-2 mt-1 flex-wrap">
                                    <span class="text-mars-yellow font-mono font-bold text-sm whitespace-nowrap tabular-nums">-${ordTotal.toFixed(2)} €v</span>
                                    <span class="px-2 py-0.5 text-[11px] font-mono rounded border ${freeAfterOrd <= 0 ? 'bg-red-950/60 border-mars-magenta/60 text-red-300 font-bold' : 'bg-slate-900 border-slate-700 text-slate-300'}">Saldo libre tras aprobar: ${freeAfterOrd.toFixed(2)} €v</span>
                                    ${(() => { const safeOrdUrl = this.sanitizeDriveUrl(order.driveUrl); return safeOrdUrl ? `<a href="${safeOrdUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2 py-1 text-mars-cyan underline font-mono text-xs">[Docs ↗]</a>` : ''; })()}
                                    ${(() => { const safeSellerUrl = (isB2BBuy && order.sellerDriveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(order.sellerDriveUrl)) ? this.sanitizeDriveUrl(order.sellerDriveUrl) : ''; return safeSellerUrl ? `<a href="${safeSellerUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2 py-1 text-amber-300 underline font-mono text-xs">[Memoria Vendedor ↗]</a>` : ''; })()}
                                </div>
                            </div>
                            <div class="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 shrink-0 w-full md:w-auto">
                                ${isB2BBuy ? `
                                    ${isFinBankrupt
                                        ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 flex-1 md:flex-initial bg-slate-900 border border-mars-magenta/60 text-red-300 px-4 py-2 text-xs font-black uppercase cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado (≤ 0 €v)</button>`
                                        : `<button type="button" onclick="ui.approveB2BBuyByFinanzas('${this.escapeJsArg(order.id)}')" class="min-h-[44px] flex-1 md:flex-initial bg-mars-green text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,102,0.3)]">✓ Aprobar Compra 2.ª mano</button>`
                                    }
                                    <button type="button" onclick="ui.modalRejectOrderWithDoc('${this.escapeJsArg(order.id)}')" class="min-h-[44px] flex-1 md:flex-initial bg-mars-magenta/20 border border-mars-magenta text-mars-magenta px-3 py-2 text-xs font-black uppercase hover:bg-mars-magenta hover:text-white transition-all">
                                        Denegar Compra
                                    </button>
                                ` : `
                                    ${isFinBankrupt
                                        ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 flex-1 md:flex-initial bg-slate-900 border border-mars-magenta/60 text-red-300 px-4 py-2 text-xs font-black uppercase cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado (≤ 0 €v)</button>`
                                        : `<button type="button" onclick="ui.approveOrder('${this.escapeJsArg(order.id)}')" class="min-h-[44px] flex-1 md:flex-initial bg-mars-green text-black px-3.5 py-2 text-xs font-black uppercase hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,102,0.3)]">✓ Aprobar Todo</button>
                                           <button type="button" onclick="ui.modalReviewOrderFinanzas('${this.escapeJsArg(order.id)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 flex-1 md:flex-initial bg-slate-800 border border-mars-cyan text-mars-cyan px-3 py-2 text-xs font-bold uppercase hover:bg-mars-cyan hover:text-black transition-all">${typeof marsIcon === 'function' ? marsIcon('settings', 'w-4 h-4 shrink-0') : ''} Revisar Partidas</button>`
                                    }
                                    <button type="button" onclick="ui.modalRejectOrderWithDoc('${this.escapeJsArg(order.id)}')" class="min-h-[44px] flex-1 md:flex-initial bg-mars-magenta/20 border border-mars-magenta text-mars-magenta px-3 py-2 text-xs font-black uppercase hover:bg-mars-magenta hover:text-white transition-all">
                                        Denegar Orden
                                    </button>
                                `}
                            </div>
                        </div>`;
                    }).join('')}

                    ${pendingB2BSales.map(offer => {
                        let origBuyPrice = null;
                        if (offer.sourceOrderKey) {
                            const sk = String(offer.sourceOrderKey);
                            const dIdx = sk.lastIndexOf('-');
                            if (dIdx > 0) {
                                const oId = sk.slice(0, dIdx);
                                const itIdx = Number(sk.slice(dIdx + 1));
                                const srcOrd = (co.orders || []).find(o => String(o.id) === oId);
                                const srcIt = srcOrd?.items?.[itIdx];
                                if (srcIt && Number.isFinite(Number(srcIt.price))) {
                                    origBuyPrice = (Number(srcIt.price) || 0) * (Number(offer.qty) || 1);
                                }
                            }
                        }
                        const fairBadgeFin = (typeof this.renderB2BFairPriceBadge === 'function')
                            ? this.renderB2BFairPriceBadge(offer.itemName, offer.itemId, offer.price, offer.qty)
                            : '';
                        return `
                        <div class="bg-black/70 border border-amber-500/50 p-3.5 rounded flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-2 mb-1 flex-wrap">
                                    <span class="px-2 py-0.5 text-[11px] font-black uppercase rounded bg-yellow-950 text-mars-yellow border border-yellow-500">
                                        🤝 Propuesta de venta 2.ª mano (I+D)
                                    </span>
                                    ${fairBadgeFin}
                                </div>
                                <h4 class="text-white font-bold text-xs sm:text-sm uppercase">${this.escapeHTML(offer.itemName)} (x${Number(offer.qty) || 1})</h4>
                                ${(offer.sellReason || offer.obs) ? `<p class="text-[11px] text-slate-300 font-sans mt-0.5">Motivo I+D: ${this.escapeHTML(offer.sellReason || offer.obs)}</p>` : ''}
                                <div class="flex items-center gap-2 mt-1 flex-wrap">
                                    <span class="text-mars-green font-mono font-bold text-sm whitespace-nowrap tabular-nums">Precio propuesto: ${Number(offer.price).toFixed(2)} €v</span>
                                    ${origBuyPrice !== null ? `<span class="text-xs text-slate-300 font-mono whitespace-nowrap">· Coste original: ${origBuyPrice.toFixed(2)} €v</span>` : ''}
                                    ${(() => { const safeOfferSellUrl = this.sanitizeDriveUrl(offer.driveUrl); return safeOfferSellUrl ? `<a href="${safeOfferSellUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2 py-1 text-mars-cyan underline font-mono text-xs">[Docs ↗]</a>` : ''; })()}
                                </div>
                            </div>
                            <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 w-full md:w-auto">
                                <button type="button" onclick="ui.approveB2BSell('${this.escapeJsArg(offer.id)}')" class="min-h-[44px] flex-1 md:flex-initial bg-mars-green text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all">
                                    Aprobar y Publicar B2B
                                </button>
                                <button type="button" onclick="ui.modalRejectB2BSell('${this.escapeJsArg(offer.id)}')" class="min-h-[44px] flex-1 md:flex-initial bg-mars-magenta/20 border border-mars-magenta text-mars-magenta px-3 py-2 text-xs font-black uppercase hover:bg-mars-magenta hover:text-white transition-all">
                                    Rechazar / Contraoferta
                                </button>
                            </div>
                        </div>`;
                    }).join('')}

                    ${pendingMktPacks.map(camp => {
                        const cPrice = this._round2(Number(camp.price || camp.cost || 0));
                        const freeAfterMkt = this._round2(freeBalFin - cPrice);
                        const cTitle = camp.title || camp.packageName || camp.type || 'Campaña';
                        const cActions = Number(camp.totalActions || camp.actionsTotal || 0);
                        const safeMktDrive = (camp.driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(camp.driveUrl) && this.sanitizeDriveUrl) ? this.sanitizeDriveUrl(camp.driveUrl) : '';
                        return `
                        <div class="bg-black/70 border border-amber-500/50 p-3.5 rounded flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-2 mb-1 flex-wrap">
                                    <span class="px-2 py-0.5 text-[10px] font-black uppercase rounded bg-yellow-950 text-mars-yellow border border-yellow-500">
                                        📢 SOLICITUD PACK MARKETING
                                    </span>
                                    ${cActions > 0 ? `<span class="text-[11px] font-mono text-mars-cyan">${cActions} acciones</span>` : ''}
                                </div>
                                <h4 class="text-white font-bold text-xs sm:text-sm uppercase">${this.escapeHTML(cTitle)}</h4>
                                ${camp.requestReason ? `<p class="text-xs text-slate-200 mt-1 break-words"><strong class="text-mars-cyan">Motivo:</strong> ${this.escapeHTML(camp.requestReason)}</p>` : ''}
                                <div class="flex items-center gap-2 mt-1 flex-wrap">
                                    <span class="text-mars-yellow font-mono font-bold text-sm whitespace-nowrap tabular-nums">-${cPrice.toFixed(2)} €v</span>
                                    <span class="px-2 py-0.5 text-[11px] font-mono rounded border ${freeAfterMkt <= 0 ? 'bg-red-950/60 border-mars-magenta/60 text-red-300 font-bold' : 'bg-slate-900 border-slate-700 text-slate-300'}">Saldo libre tras aprobar: ${freeAfterMkt.toFixed(2)} €v</span>
                                    ${safeMktDrive ? `<a href="${safeMktDrive}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-2 py-1 text-mars-cyan underline font-mono text-xs">[Ver propuesta Docs ↗]</a>` : ''}
                                </div>
                            </div>
                            <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0 w-full md:w-auto">
                                ${isFinBankrupt
                                    ? `<button type="button" onclick="ui.notifyBankruptcyLock()" class="min-h-[44px] inline-flex items-center justify-center gap-1 flex-1 md:flex-initial bg-slate-900 border border-mars-magenta/60 text-red-300 px-4 py-2 text-xs font-black uppercase cursor-not-allowed">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Bloqueado (≤ 0 €v)</button>`
                                    : `<button type="button" onclick="ui.approveMktPackage('${this.escapeJsArg(camp.id)}')" class="min-h-[44px] flex-1 md:flex-initial bg-mars-green text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all">Autorizar Pack</button>`
                                }
                                <button type="button" onclick="ui.rejectMktPackage('${this.escapeJsArg(camp.id)}')" class="min-h-[44px] flex-1 md:flex-initial bg-mars-magenta/20 border border-mars-magenta text-mars-magenta px-3 py-2 text-xs font-black uppercase hover:bg-mars-magenta hover:text-white transition-all">
                                    Denegar Pack
                                </button>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            </div>`;
        }

        const ledgerFilterChipsHtml = [
            { id: 'ALL', label: 'Todos' },
            { id: 'INGRESOS', label: 'Ingresos +' },
            { id: 'GASTOS', label: 'Gastos -' },
            { id: 'TECNICO', label: 'I+D / 2.ª mano' },
            { id: 'MARKETING', label: 'Marketing' },
            { id: 'OPERACIONES_IA', label: 'Taller' },
            { id: 'CEO', label: 'CEO / Contratos' },
            { id: 'DOCENTE', label: 'Agencia / Claustro' }
        ].map(f => `<button type="button" onclick="ui.setLedgerFilter('${f.id}')" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1.5 text-xs font-mono font-bold uppercase rounded border transition-all ${activeLedgerFilter === f.id ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'}">${f.label}</button>`).join('');

        const ledgerBalMap = this.buildLedgerBalanceMap(co);
        const brentPillFinance = (typeof this.renderBrentCompactPill === 'function') ? this.renderBrentCompactPill(co) : '';
        const activeMyB2B = (state.data.b2bMarket || []).filter(o => o && o.sellerCoId === co.id && (!o.status || o.status === 'EN_VENTA'));
        const activeMyB2BHtml = activeMyB2B.length === 0 ? '' : `
                <div class="terminal-border bg-mars-card p-4 border-t-4 border-t-mars-yellow">
                    <div class="flex items-center justify-between gap-2 mb-3">
                        <h3 class="font-orbitron text-mars-yellow text-xs sm:text-sm uppercase font-black flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('tag', 'w-4 h-4 shrink-0') : ''}<span>Nuestros anuncios en 2.ª mano (${activeMyB2B.length})</span></h3>
                        <span class="text-[11px] font-mono text-slate-400">En venta pública</span>
                    </div>
                    <div class="space-y-2.5">
                        ${activeMyB2B.map(off => `
                        <div class="bg-black/60 border border-mars-yellow/40 p-3 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5">
                            <div class="min-w-0">
                                <p class="text-white font-bold text-xs uppercase">${this.escapeHTML(off.itemName)} (x${Number(off.qty) || 1}) · <span class="text-mars-green font-mono">${Number(off.price || 0).toFixed(2)} €v</span></p>
                                <p class="text-[11px] text-slate-300 font-sans mt-0.5">Motivo: ${this.escapeHTML(off.sellReason || off.obs || 'Excedente de taller')}</p>
                            </div>
                            ${isFinanzas ? `<button type="button" onclick="ui.withdrawB2BOffer('${this.escapeJsArg(off.id)}')" class="min-h-[44px] shrink-0 bg-red-950/60 border border-red-500/50 text-red-300 hover:bg-red-900/60 hover:text-white px-3.5 py-2 text-xs font-bold uppercase rounded transition-all w-full sm:w-auto inline-flex items-center justify-center gap-1.5">
                                ${typeof marsIcon === 'function' ? marsIcon('trash', 'w-3.5 h-3.5 shrink-0') : ''}<span>Retirar Oferta</span>
                            </button>` : `<span class="text-[11px] font-mono text-slate-400 shrink-0">Gestión: Finanzas (o su Auxiliar)</span>`}
                        </div>`).join('')}
                    </div>
                </div>`;

        wrapper.innerHTML = `
        ${auxFinPillHtml}
        <div class="space-y-4">
            <!-- 1. Cabecera + Píldora Brent -->
            <div class="terminal-border bg-mars-card p-3.5 sm:p-4 border-t-4 border-t-mars-green flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
                <div class="flex items-center gap-3 min-w-0">
                    ${this.renderCompanyLogoHtml(co, 'w-12 h-12 sm:w-14 sm:h-14')}
                    <div class="min-w-0">
                        <span class="text-[11px] font-mono text-mars-green uppercase tracking-widest block">FINANZAS</span>
                        <h2 class="font-orbitron text-white text-base sm:text-xl font-black uppercase truncate">${this.escapeHTML(co.name)}</h2>
                    </div>
                </div>
                ${brentPillFinance ? `<div class="shrink-0 flex justify-end">${brentPillFinance}</div>` : ''}
            </div>

            <!-- 2. 2 KPIs en paralelo incluso en 360px -->
            <div class="grid grid-cols-2 gap-2.5">
                <div class="terminal-border bg-mars-card p-3 border-t-4 ${freeBalFin <= 0 ? 'border-t-mars-magenta' : 'border-t-mars-green'} text-center">
                    <span class="text-[11px] text-slate-300 uppercase font-bold inline-flex items-center justify-center gap-1 mb-0.5">${freeBalFin <= 0 ? `${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-3.5 h-3.5 text-amber-300 shrink-0') : ''}<span>Saldo libre</span>` : '<span>Saldo libre</span>'}</span>
                    <p class="text-base sm:text-2xl font-orbitron font-black ${freeBalFin <= 0 ? 'text-red-300' : 'text-mars-green'} tabular-nums whitespace-nowrap">${freeBalFin.toFixed(2)} €v</p>
                    <span class="text-[11px] text-slate-400 font-mono block mt-0.5">En caja: ${Number(co.balance).toFixed(2)} €v</span>
                </div>
                <div class="terminal-border bg-mars-card p-3 border-t-4 border-t-mars-yellow text-center flex flex-col justify-between">
                    <div>
                        <span class="text-[11px] text-slate-300 uppercase font-bold block mb-0.5">Reservado taller</span>
                        <p class="text-base sm:text-2xl font-orbitron font-black text-mars-yellow tabular-nums whitespace-nowrap">${committedB2C.toFixed(2)} €v</p>
                    </div>
                    <button type="button" onclick="ui.navigate('orders')" class="min-h-[44px] mt-1 text-xs font-bold text-mars-cyan hover:underline">Ver pedidos ➔</button>
                </div>
            </div>

            ${finStatusBannerHtml}

            <details class="bg-black/50 border border-slate-800 rounded text-xs">
                <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 cursor-pointer select-none text-cyan-300 hover:text-white font-sans font-semibold">
                    <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('info', 'w-3.5 h-3.5 shrink-0') : ''}<span>¿Qué es Saldo libre y Reservado? (Coste neto: ${netOpCosts.toFixed(2)} €v)</span></span>
                    <span class="shrink-0 text-mars-cyan">▾</span>
                </summary>
                <div class="px-4 pb-3 pt-2 border-t border-slate-800/80 space-y-1.5 text-slate-300 font-sans">
                    <p><strong class="text-mars-cyan">Coste operativo neto:</strong> ${netOpCosts.toFixed(2)} €v ${sponsorAmt > 0 ? `(Bruto: ${grossCosts.toFixed(2)} €v · Patrocinio: -${sponsorAmt.toFixed(2)} €v ${sponsorTierLabel ? this.getSponsorTierBadge(sponsorTierLabel) : ''})` : `(Acumulado: -${virtualSpend.toFixed(2)} €v)`}</p>
                    <p>• <strong class="text-white">En caja:</strong> dinero total registrado en el historial hasta hoy.</p>
                    <p>• <strong class="text-mars-yellow">Reservado taller:</strong> pedidos ya aprobados pendientes de compra física.</p>
                    <p>• <strong class="text-mars-green">Saldo libre:</strong> lo que realmente podéis gastar hoy sin quedaros a cero.</p>
                </div>
            </details>

            <!-- 3. Subpestañas Finanzas -->
            <div role="tablist" aria-label="Secciones de Finanzas" class="grid grid-cols-2 gap-2">
                <button type="button" role="tab" aria-selected="${activeFinTab === 'approve'}" onclick="ui.setFinanceSubTab('approve')" class="min-h-[44px] px-2.5 sm:px-4 py-2 rounded-lg border text-xs font-bold uppercase transition-colors inline-flex items-center justify-center gap-1.5 ${finTabCls('approve')}">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4') : ''}<span>Por aprobar (${totalPendingFinCount})</span></button>
                <button type="button" role="tab" aria-selected="${activeFinTab === 'ledger'}" onclick="ui.setFinanceSubTab('ledger')" class="min-h-[44px] px-2.5 sm:px-4 py-2 rounded-lg border text-xs font-bold uppercase transition-colors inline-flex items-center justify-center gap-1.5 ${finTabCls('ledger')}">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4') : ''}<span>Movimientos y Sheets</span></button>
            </div>

            <!-- Panel 1: Por aprobar -->
            <div role="tabpanel" aria-hidden="${activeFinTab !== 'approve'}" class="${activeFinTab === 'approve' ? 'space-y-4' : 'hidden'}">
                ${pendingAuthorizationsHtml || (totalPendingFinCount === 0
                    ? `<div id="finance-pending-empty-state" class="terminal-border p-5 bg-slate-900/75 border border-emerald-500/40 rounded text-center space-y-1.5"><div class="flex justify-center text-emerald-300">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-6 h-6 shrink-0') : ''}</div><p class="text-sm font-orbitron font-bold text-emerald-300 uppercase">Todo al día · 0 pagos pendientes</p><p class="text-xs font-sans text-slate-300 max-w-md mx-auto">No tienes compras ni campañas por aprobar. Cuando Técnico o Marketing envíen una solicitud, aparecerá aquí junto a vuestro saldo libre.</p></div>`
                    : `<div id="finance-pending-readonly-notice" class="terminal-border p-5 bg-slate-900/75 border border-amber-500/40 rounded text-center space-y-1.5"><div class="flex justify-center text-amber-300">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-6 h-6 shrink-0') : ''}</div><p class="text-sm font-orbitron font-bold text-amber-300 uppercase">Turno del Dpto. de Finanzas (${totalPendingFinCount} pendiente(s))</p><p class="text-xs font-sans text-slate-300 max-w-md mx-auto">Solo Finanzas (o su Auxiliar vinculado) puede autorizar o rechazar compras y campañas. Consulta el historial en la pestaña Movimientos y Sheets.</p></div>`)}
                ${activeMyB2BHtml}
            </div>

            <!-- Panel 2: Movimientos y Sheets -->
            <div role="tabpanel" aria-hidden="${activeFinTab !== 'ledger'}" class="${activeFinTab === 'ledger' ? 'space-y-4' : 'hidden'}">
            <!-- 4. Libro Mayor Inmutable -->
            <div id="finance-ledger-panel" class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan">
                <div class="flex flex-wrap justify-between items-center mb-3 border-b border-mars-border pb-2 gap-2">
                    <div>
                        <h3 class="font-orbitron text-mars-cyan text-sm uppercase tracking-tighter">Historial de Cobros y Pagos</h3>
                        <p class="text-xs text-slate-300 uppercase mt-0.5">Movimientos de €v ordenados cronológicamente (del más reciente al más antiguo).</p>
                    </div>
                    <span class="text-xs bg-slate-800 text-slate-200 font-mono px-2.5 py-1 border border-slate-700">${filteredLedger.length}/${cleanLedger.length} Movimientos</span>
                </div>
                <details class="mb-3 bg-black/40 border border-slate-800 rounded">
                    <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 cursor-pointer select-none text-xs font-sans text-cyan-300 hover:text-white font-semibold">
                        <span class="inline-flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-3.5 h-3.5 shrink-0') : ''}<span>Exportar movimientos para Economía (Sheets / CSV)</span></span>
                        <span class="shrink-0">▾</span>
                    </summary>
                    <div class="px-3 pb-2.5 pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                        <button type="button" onclick="ui.exportLedgerSheets('tsv')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''} ${activeLedgerFilter !== 'ALL' ? 'Copiar Filtro para Sheets' : 'Copiar para Sheets'}</button>
                        <a href="https://sheets.new" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center px-3 py-1.5 bg-slate-900 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-500 hover:text-black text-xs font-mono font-bold uppercase rounded transition-colors">Abrir hoja nueva ↗</a>
                        <button type="button" onclick="ui.exportLedgerSheets('csv')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-900 border border-slate-600 text-slate-200 hover:border-white text-xs font-bold uppercase rounded transition-colors">${typeof marsIcon === 'function' ? marsIcon('download', 'w-3.5 h-3.5 shrink-0') : ''}<span>CSV</span></button>
                    </div>
                </details>
                <div class="flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible gap-1.5 pb-1 sm:pb-0 mb-2">
                    ${ledgerFilterChipsHtml}
                </div>
                <p class="text-xs text-slate-300 font-sans mb-3 inline-flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('lightbulb', 'w-4 h-4 text-amber-300 shrink-0 mt-0.5') : ''}<span>Exportación Economía: incluye saldo tras cada movimiento y deja la fila final TOTAL en blanco (sin fórmulas) para que construyas tus cálculos.</span></p>
                <div class="flex flex-wrap items-center justify-between gap-2 bg-black/50 border border-slate-800 px-3 py-2 rounded mb-3 text-xs font-mono">
                    <span class="text-mars-green">Ingresos (+): <strong>+${ledgerTotals.in.toFixed(2)} €v</strong></span>
                    <span class="text-mars-magenta">Gastos (-): <strong>-${ledgerTotals.out.toFixed(2)} €v</strong></span>
                    <span class="${ledgerTotals.net >= 0 ? 'text-mars-cyan' : 'text-red-300'}">Neto filtro: <strong>${ledgerTotals.net >= 0 ? '+' : ''}${ledgerTotals.net.toFixed(2)} €v</strong></span>
                </div>
                <div class="sm:hidden space-y-2 max-h-80 overflow-y-auto pr-1">
                    ${visibleLedger.map(entry => {
                        const rowBal = ledgerBalMap.has(entry) ? ledgerBalMap.get(entry) : Number(entry.final || 0);
                        return `
                        <div class="bg-black/60 border border-slate-800 p-2.5 rounded flex justify-between items-center gap-2 text-xs">
                            <div class="min-w-0 flex-1">
                                <span class="text-white font-bold block break-words">${this.escapeHTML(entry.concept)}</span>
                                <span class="text-xs text-slate-400 font-mono">${this.escapeHTML(entry.date)} · ${this.escapeHTML(this.formatLedgerDeptLabel ? this.formatLedgerDeptLabel(entry.dept) : (entry.dept || ''))}</span>
                            </div>
                            <div class="text-right shrink-0">
                                <span class="font-mono font-bold whitespace-nowrap tabular-nums block ${entry.delta >= 0 ? 'text-mars-green' : 'text-mars-magenta'}">${entry.delta >= 0 ? '+' : ''}${Number(entry.delta).toFixed(2)} €v</span>
                                <span class="text-[11px] text-slate-400 font-mono whitespace-nowrap tabular-nums block">Saldo: ${Number(rowBal || 0).toFixed(2)} €v</span>
                            </div>
                        </div>`;
                    }).join('') || `<p class="text-center py-4 text-slate-300 italic text-xs">No hay movimientos registrados con este filtro.</p>`}
                </div>
                <p class="hidden sm:block lg:hidden text-[11px] font-mono text-slate-400 mb-1">↔ Desliza horizontalmente para ver todas las columnas</p>
                <div class="hidden sm:block max-h-80 overflow-x-auto overflow-y-auto pr-1">
                    <table class="w-full text-left text-xs font-mono whitespace-nowrap min-w-max border-separate border-spacing-0">
                        <thead class="text-slate-300 uppercase sticky top-0 z-10 bg-mars-card">
                            <tr>
                                <th class="py-2 pr-3 sticky top-0 bg-mars-card border-b border-slate-700">Fecha</th>
                                <th class="pr-3 sticky top-0 bg-mars-card border-b border-slate-700">Concepto</th>
                                <th class="pr-3 sticky top-0 bg-mars-card border-b border-slate-700">Dpto</th>
                                <th class="pr-3 text-right sticky top-0 bg-mars-card border-b border-slate-700">Importe (+/-)</th>
                                <th class="text-right sticky top-0 bg-mars-card border-b border-slate-700">Saldo (€v)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${visibleLedger.map(entry => {
                                const rowBal = ledgerBalMap.has(entry) ? ledgerBalMap.get(entry) : Number(entry.final || 0);
                                return `
                                <tr class="border-b border-slate-800/70 hover:bg-slate-900/50">
                                    <td class="py-2 pr-3 text-slate-300 text-xs">${this.escapeHTML(entry.date)}</td>
                                    <td class="py-2 pr-3 text-white font-bold max-w-[240px] truncate" title="${this.escapeHTML(entry.concept)}">${this.escapeHTML(entry.concept)}</td>
                                    <td class="py-2 pr-3 text-mars-cyan uppercase text-xs">${this.escapeHTML(this.formatLedgerDeptLabel ? this.formatLedgerDeptLabel(entry.dept) : (entry.dept || ''))}</td>
                                    <td class="py-2 pr-3 text-right font-bold tabular-nums whitespace-nowrap ${entry.delta >= 0 ? 'text-mars-green' : 'text-mars-magenta'}">
                                        ${entry.delta >= 0 ? '+' : ''}${Number(entry.delta).toFixed(2)} €v
                                    </td>
                                    <td class="py-2 text-right text-slate-200 font-bold tabular-nums whitespace-nowrap">${Number(rowBal || 0).toFixed(2)} €v</td>
                                </tr>`;
                            }).join('') || `<tr><td colspan="5" class="text-center py-4 text-slate-300 italic text-xs">No hay movimientos registrados con este filtro.</td></tr>`}
                        </tbody>
                    </table>
                </div>
                ${filteredLedger.length > maxVisibleLedger ? `<p class="text-xs text-slate-300 uppercase font-mono mt-2 pt-2 border-t border-slate-800 text-center">Mostrando los ${visibleLedger.length} movimientos más recientes de ${filteredLedger.length}.</p>` : ''}
            </div>
            </div>
        </div>`;

        el.appendChild(wrapper);
    },

    modalReviewOrderFinanzas(orderId) {
        if (!state.user || this.getEffectiveRole() !== 'FINANZAS') return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.orders) return;
        const order = co.orders.find(o => String(o.id) === String(orderId));
        if (!order || order.status !== 'PENDIENTE_FINANZAS') return;

        const pricing = this._getEffectiveB2COrderPricing(order, co);
        const items = pricing.items || [];
        const itemsHtml = items.map((it, idx) => {
            const unitPr = Number(it.effectivePrice ?? it.price) || 0;
            const qtyIt = Number(it.qty) || 1;
            return `
            <div class="border border-slate-800 bg-slate-900/90 p-3 rounded flex items-center justify-between gap-3">
                <label class="mars-checkbox-label flex items-center gap-2.5 text-xs text-white font-bold cursor-pointer min-h-[44px] flex-1">
                    <input type="checkbox" id="order-item-cb-${idx}" checked data-price="${unitPr}" data-qty="${qtyIt}" onchange="ui.recalcOrderReviewTotal()" class="mars-touch-input">
                    <span class="mars-checkbox-visual"></span>
                    <span>${this.escapeHTML(it.name)} (x${qtyIt})</span>
                </label>
                <span class="text-mars-cyan font-mono font-bold text-xs shrink-0">${(unitPr * qtyIt).toFixed(2)} €v</span>
            </div>`;
        }).join('');

        const html = `
            <div class="space-y-4 font-sans text-xs">
                ${pricing.expired ? `
                <div class="p-2.5 bg-amber-950/50 border border-amber-400/60 text-amber-200 rounded text-[11px] font-sans">
                    ⏱️ <strong>Bloqueo Brent 72h caducado:</strong> se muestran los precios vigentes actuales (${pricing.effectiveTotal.toFixed(2)} €v en lugar de ${pricing.lockedTotal.toFixed(2)} €v).
                </div>` : ''}
                <p class="text-slate-300 font-sans leading-relaxed">
                    Revisa las partidas solicitadas por I+D. Puedes desmarcar partidas no prioritarias para realizar una <strong>aprobación parcial</strong>.
                </p>
                <div class="space-y-2 max-h-60 overflow-y-auto">
                    ${itemsHtml}
                </div>
                <div class="bg-black/60 p-3 border border-slate-800 space-y-1 rounded">
                    <div class="flex justify-between items-center">
                        <span class="text-xs text-slate-300 uppercase font-bold">Total Partidas Seleccionadas:</span>
                        <span id="order-review-total-badge" class="text-base font-bold text-mars-green font-mono">${pricing.effectiveTotal.toFixed(2)} €v</span>
                    </div>
                    <div class="flex justify-between items-center text-[11px] text-slate-400 font-mono">
                        <span>Saldo Libre Real (tras pedidos ya aprobados):</span>
                        <span class="text-mars-cyan font-bold">${((typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co.balance || 0)).toFixed(2)} €v</span>
                    </div>
                    ${(() => {
                        const fb = (typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : this._round2(co.balance || 0);
                        const afterFb = this._round2(fb - pricing.effectiveTotal);
                        return `
                        <div class="flex justify-between items-center text-[11px] font-mono pt-1 border-t border-slate-800/80">
                            <span class="text-slate-300">Saldo libre tras aprobar:</span>
                            <span id="order-review-after-badge" data-free="${fb.toFixed(2)}" class="font-bold ${afterFb <= 0 ? 'text-red-300' : 'text-mars-green'}">${afterFb.toFixed(2)} €v</span>
                        </div>`;
                    })()}
                </div>
                <div id="order-partial-justification-block" class="hidden space-y-2 p-3 bg-amber-950/40 border border-amber-500/50 rounded">
                    <span class="text-amber-400 font-bold uppercase block">⚠️ Aprobación Parcial / Partidas Descartadas</span>
                    <p class="text-[11px] text-slate-300 font-sans leading-relaxed">
                        Has desmarcado una o más partidas. Selecciona el motivo financiero para informar a I+D y Operaciones:
                    </p>
                    <select aria-label="Motivo de aprobación parcial de la orden" id="order-partial-reason" class="w-full min-h-[44px] bg-slate-900 border border-amber-400 p-2.5 text-base sm:text-xs text-white outline-none focus:border-white">
                        <option value="Ajuste de presupuesto disponible o prioridad de tesorería">Ajuste de presupuesto disponible o prioridad de tesorería</option>
                        <option value="Materiales cubiertos con stock existente en taller o B2B">Materiales cubiertos con stock existente en taller o B2B</option>
                        <option value="Partidas no prioritarias en esta fase del prototipo">Partidas no prioritarias en esta fase del prototipo</option>
                        <option value="Conviene fraccionar el gasto en compras posteriores">Conviene fraccionar el gasto en compras posteriores</option>
                    </select>
                </div>
                <div id="fin-lowbal-inline-confirm" class="hidden mt-3 p-3 bg-red-950/70 border border-mars-magenta/60 rounded space-y-2 text-xs"></div>
            </div>
        `;
        const actions = `
            <div class="flex flex-col sm:flex-row gap-2 w-full justify-end">
                <button type="button" onclick="ui.confirmReviewOrderFinanzas('${this.escapeJsArg(orderId)}')" class="min-h-[44px] bg-mars-green text-black px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,102,0.3)]">[ ✓ Confirmar Aprobación de Partidas ]</button>
            </div>
        `;
        this.showModal(`Auditoría de Orden #${order.id}`, html, actions);
    },

    recalcOrderReviewTotal() {
        const cbs = document.querySelectorAll('[id^="order-item-cb-"]');
        let total = 0;
        let uncheckedCount = 0;
        cbs.forEach(cb => {
            if (cb.checked) {
                const p = parseFloat(cb.getAttribute('data-price') || 0);
                const q = parseFloat(cb.getAttribute('data-qty') || 1);
                total += p * q;
            } else {
                uncheckedCount++;
            }
        });
        total = this._round2(total);
        const badge = document.getElementById('order-review-total-badge');
        if (badge) badge.textContent = `${total.toFixed(2)} €v`;
        const afterBadge = document.getElementById('order-review-after-badge');
        if (afterBadge) {
            const fb = parseFloat(afterBadge.getAttribute('data-free') || '0') || 0;
            const after = this._round2(fb - total);
            afterBadge.textContent = `${after.toFixed(2)} €v`;
            afterBadge.className = `font-bold ${after <= 0 ? 'text-red-300' : 'text-mars-green'}`;
        }

        const justBlock = document.getElementById('order-partial-justification-block');
        if (justBlock) {
            if (uncheckedCount > 0) {
                justBlock.classList.remove('hidden');
            } else {
                justBlock.classList.add('hidden');
            }
        }
        const lowBalWarn = document.getElementById('fin-lowbal-inline-confirm');
        if (lowBalWarn) {
            lowBalWarn.classList.add('hidden');
            lowBalWarn.innerHTML = '';
        }
        this._pendingFinReview = null;
    },

    confirmPendingLowBalOrder(orderId) {
        const pending = this._pendingFinReview;
        if (!pending || String(pending.orderId) !== String(orderId)) return;
        this._pendingFinReview = null;
        return this.confirmReviewOrderFinanzas(orderId, { ...pending, confirmLowBal: true });
    },

    async confirmReviewOrderFinanzas(orderId, precomputed = null) {
        if (!state.user || this.getEffectiveRole() !== 'FINANZAS') return;
        const coId = state.user.coId;
        const co = state.data.companies[coId];
        if (!co || !co.orders) return;
        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }
        const order = co.orders.find(o => String(o.id) === String(orderId));
        if (!order || order.status !== 'PENDIENTE_FINANZAS') return;

        let approvedItems = precomputed ? precomputed.approvedItems : [];
        let approvedIndices = precomputed ? precomputed.approvedIndices : [];
        let rejectedItems = precomputed ? precomputed.rejectedItems : [];
        let newTotal = precomputed ? precomputed.newTotal : 0;
        let partialReason = precomputed ? precomputed.partialReason : null;

        if (!precomputed) {
            const pricing = this._getEffectiveB2COrderPricing(order, co);
            (pricing.items || []).forEach((it, idx) => {
                const cb = document.getElementById(`order-item-cb-${idx}`);
                if (cb && cb.checked) {
                    approvedItems.push(it);
                    approvedIndices.push(idx);
                    const unitPr = Number(cb.getAttribute('data-price') || it.effectivePrice || it.price || 0);
                    newTotal += unitPr * (Number(it.qty) || 1);
                } else {
                    rejectedItems.push(it);
                }
            });
            newTotal = Math.round(newTotal * 100) / 100;

            if (approvedItems.length === 0) {
                return this.notify("No has seleccionado ninguna partida para aprobar. Si deseas rechazar la orden completa, pulsa Denegar Orden.", "warning");
            }

            const freeBalCheck = (typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
            if (co.balance < newTotal) {
                return this.notify(`Fondos virtuales insuficientes (${co.balance.toFixed(2)} €v disponibles para un total de ${newTotal.toFixed(2)} €v).`, "error");
            }
            if (freeBalCheck < newTotal) {
                return this.notify(`Saldo libre insuficiente (${freeBalCheck.toFixed(2)} €v libres descontando pedidos ya aprobados pendientes de Taller).`, "error");
            }

            if (rejectedItems.length > 0) {
                const elReason = document.getElementById('order-partial-reason');
                partialReason = elReason && elReason.value ? this.cleanInput(elReason.value).trim() : 'Ajuste de presupuesto disponible o prioridad de tesorería';
            }

            const freeBal = freeBalCheck;
            const freeAfter = this._round2(freeBal - newTotal);
            if (freeAfter <= 0) {
                this._pendingFinReview = { orderId, approvedItems, approvedIndices, rejectedItems, newTotal, partialReason };
                const warnEl = document.getElementById('fin-lowbal-inline-confirm');
                const msg = `Esta autorización (-${newTotal.toFixed(2)} €v) dejará el Saldo Libre en ${freeAfter.toFixed(2)} €v (todo el dinero quedará reservado para Taller; al recepcionar el material pasaréis a Números Rojos ≤ 0 €v).`;
                if (warnEl) {
                    warnEl.classList.remove('hidden');
                    warnEl.innerHTML = `
                        <p class="font-bold text-red-300 uppercase">⚠️ Saldo Libre Agotado (Reservado)</p>
                        <p class="text-slate-200 font-sans">${this.escapeHTML(msg)}</p>
                        <button type="button" onclick="ui.confirmPendingLowBalOrder('${this.escapeJsArg(orderId)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 w-full bg-amber-400 text-black font-black uppercase text-xs px-4 py-2 rounded hover:bg-white transition-all">[ ${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''} Sí, autorizar dejando saldo libre en 0 €v ]</button>
                    `;
                    if (warnEl.scrollIntoView) warnEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                } else {
                    this.notify(`⚠️ ${msg}`, "warning");
                }
                return;
            }
        }
        const freeBalFinal = (typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        if (co.balance < newTotal || freeBalFinal < newTotal) {
            return this.notify(`Saldo libre insuficiente (${freeBalFinal.toFixed(2)} €v libres para un total de ${newTotal.toFixed(2)} €v).`, "error");
        }
        if (this.acquireActionLock && !this.acquireActionLock('fin-review-' + orderId, 1500)) return;

        if (typeof state.executeAction === 'function') {
            const payloadApp = { orderId: order.id };
            if (Array.isArray(approvedIndices) && approvedIndices.length > 0 && approvedIndices.length < (order.items || []).length) {
                payloadApp.approvedIndices = approvedIndices;
                if (partialReason) payloadApp.partialReason = partialReason;
            }
            const resApp = await state.executeAction('APPROVE_B2C_ORDER', payloadApp);
            if (resApp && resApp.success) {
                const updOrd = state.data.companies?.[coId]?.orders?.find(o => String(o.id) === String(order.id));
                const finalTot = Number(updOrd?.total ?? newTotal);
                const repricedMsg = updOrd?.repricedOnExpiry ? ' (bloqueo 72h caducado: precio actualizado al Brent vigente)' : '';
                this.closeModal();
                this.notify(`✅ Orden #${order.id} autorizada (${finalTot.toFixed(2)} €v)${repricedMsg}. Pasa a Operaciones.`, "success");
                this.render();
            } else {
                this.notify("❌ " + (resApp?.message || resApp?.error || "Error al autorizar orden."), "error");
            }
            return;
        }
        this.render();
    },

    modalRejectOrderWithDoc(orderId) {
        if (!state.user || this.getEffectiveRole() !== 'FINANZAS') return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.orders) return;
        const order = co.orders.find(o => String(o.id) === String(orderId));
        if (!order || order.status !== 'PENDIENTE_FINANZAS') return;

        const isB2BOrder = order.type === 'B2B_BUY_REQUEST';
        const reasons = [
            "Supera el presupuesto disponible o prioridad de tesorería",
            isB2BOrder ? "Falta justificación técnica suficiente en la ficha de compra" : "Partidas no prioritarias en esta fase del prototipo",
            "Materiales sustituibles por piezas ya existentes o B2B",
            "Conviene ajustar cantidades antes de autorizar el gasto"
        ];
        const html = `
            <div class="space-y-3 font-sans text-xs">
                <p class="text-slate-300 font-sans leading-relaxed">
                    Vas a denegar la Orden #${this.escapeHTML(order.id)} (${Number(order.total).toFixed(2)} €v). Selecciona el motivo predefinido:
                </p>
                <div>
                    <label for="reject-order-reason" class="text-mars-yellow font-bold uppercase block mb-1">Motivo Tipificado *</label>
                    <select id="reject-order-reason" class="w-full min-h-[44px] bg-slate-900 border border-mars-yellow p-2.5 text-base sm:text-xs text-white outline-none">
                        ${reasons.map(r => `<option value="${this.escapeHTML(r)}">${this.escapeHTML(r)}</option>`).join('')}
                    </select>
                </div>
            </div>
        `;
        const actions = `<button type="button" onclick="ui.confirmRejectOrderWithDoc('${this.escapeJsArg(order.id)}')" class="min-h-[44px] bg-mars-magenta text-white font-black uppercase text-xs px-5 py-2.5 hover:bg-white hover:text-mars-magenta transition-all w-full sm:w-auto">Confirmar Denegación</button>`;
        this.showModal(`Denegar Orden #${order.id}`, html, actions);
    },

    async confirmRejectOrderWithDoc(orderId) {
        if (!state.user || this.getEffectiveRole() !== 'FINANZAS') return;
        const co = state.data.companies[state.user.coId];
        if (!co || !co.orders) return;
        const order = co.orders.find(o => String(o.id) === String(orderId));
        if (!order || order.status !== 'PENDIENTE_FINANZAS') return;

        const elReason = document.getElementById('reject-order-reason');
        const reason = elReason ? this.cleanInput(elReason.value) : 'Justificación presupuestaria';
        if (this.acquireActionLock && !this.acquireActionLock('fin-reject-' + orderId, 1500)) return;

        const res = await state.executeAction('REJECT_B2C_ORDER', {
            orderId: order.id,
            reason,
            responseDriveUrl: ''
        });
        if (res && (res.ok || res.success)) {
            state.saveLocalOnly();
            this.closeModal();
            this.notify(`❌ Orden #${order.id} denegada.`, "info");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo denegar la orden.'}`, "error");
        }
    },

    async approveB2BBuyByFinanzas(orderId, skipLowBalanceConfirm = false) {
        if (!state.user || this.getEffectiveRole() !== 'FINANZAS') return;
        const coId = state.user.coId;
        const co = state.data.companies[coId];
        if (!co || !co.orders) return;
        if (this.isCompanyBankrupt && this.isCompanyBankrupt(co)) {
            return this.notifyBankruptcyLock();
        }
        const order = co.orders.find(o => String(o.id) === String(orderId));
        if (!order || order.status !== 'PENDIENTE_FINANZAS') return;

        const offerId = order.offerId;
        const offer = (state.data.b2bMarket || []).find(o => o.id === offerId);

        // Si la oferta ya no está EN_VENTA en el estado local, ejecutar CLAIM_B2B_OFFER para que el servidor cierre la orden en CANCELADO_OTRA_EMPRESA
        if (!offer || offer.status !== 'EN_VENTA') {
            if (this.acquireActionLock && !this.acquireActionLock('fin-b2bbuy-' + orderId, 1500)) return;
            if (typeof state.executeB2BAction === 'function') {
                await state.executeB2BAction('CLAIM_B2B_OFFER', { orderId: order.id }).catch(() => {});
            } else {
                try { await state.fetchFromCloud(true); } catch (_) {}
            }
            this.closeModal();
            this.render();
            return this.notify("⚠️ Demasiado tarde: Otra empresa ha autorizado la compra antes y la pieza ya no está disponible. Solicitud cerrada automáticamente.", "error");
        }

        const price = Number(offer.price) || 0;
        const freeBal = (typeof state.getFreeVirtualBalance === 'function') ? state.getFreeVirtualBalance(co) : Number(co.balance || 0);
        if (co.balance < price || freeBal < price) {
            return this.notify(`Saldo libre insuficiente (${freeBal.toFixed(2)} €v libres contando pedidos comprometidos en taller; precio B2B: ${price.toFixed(2)} €v).`, "error");
        }
        const freeAfter = this._round2(freeBal - price);
        const realBalAfter = this._round2((Number(co.balance) || 0) - price);
        if (!skipLowBalanceConfirm && typeof this.confirmAction === 'function') {
            if (freeAfter <= 0) {
                const msg = realBalAfter <= 0
                    ? `Autorizar esta compra de 2.ª mano (-${price.toFixed(2)} €v) dejará la caja real en ${realBalAfter.toFixed(2)} €v y activará el bloqueo de Números Rojos (≤ 0 €v). ¿Continuar?`
                    : `Autorizar esta compra de 2.ª mano (-${price.toFixed(2)} €v) dejará el Saldo Libre en ${freeAfter.toFixed(2)} €v (todo el resto de la caja quedará reservado para pedidos ya aprobados en Taller). ¿Continuar?`;
                return this.confirmAction(realBalAfter <= 0 ? '⚠️ Alerta de Números Rojos' : '⚠️ Saldo Libre Agotado (Reservado)', msg, () => this.approveB2BBuyByFinanzas(orderId, true), 'Sí, Aprobar y Bloquear', true);
            }
            return this.confirmAction(
                '🤝 Confirmar Compra de 2.ª mano',
                `Importe: -${price.toFixed(2)} €v · Saldo libre tras aprobar: ${freeAfter.toFixed(2)} €v.\nSiguiente paso: bloqueará la pieza "${offer.itemName}" y pasará a Revisión del profe (Aduana). ¿Confirmar?`,
                () => this.approveB2BBuyByFinanzas(orderId, true),
                'Sí, Aprobar Compra'
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('fin-b2bbuy-' + orderId, 1500)) return;

        const res = await state.executeB2BAction('CLAIM_B2B_OFFER', { orderId: order.id });
        if (res && res.ok) {
            this.financeSubTab = 'approve';
            state.saveLocalOnly();
            this.closeModal();
            this.notify(`✅ Compra de 2.ª mano autorizada (-${price.toFixed(2)} €v). Pieza bloqueada y elevada a Revisión del profe (Aduana).`, "success");
            this.render();
        } else if (res && res.code === 'OFFER_NOT_AVAILABLE') {
            this.closeModal();
            this.notify("⚠️ Demasiado tarde: Otra empresa ha autorizado la compra antes y la pieza ya no está disponible.", "error");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo autorizar la compra B2B.'}`, "error");
        }
    },

    async reopenRejectedOrderInCart(orderId) {
        if (!state.user || state.user.admin) return;
        const co = state.data.companies?.[state.user.coId];
        if (!co || !Array.isArray(co.orders)) return;
        if (this.getEffectiveRole(co) !== 'TECNICO') {
            return this.notify("Solo el Dpto. Técnico (o su Auxiliar vinculado) puede cargar piezas en el carrito.", "warning");
        }
        const order = co.orders.find(o => String(o.id) === String(orderId));
        if (!order || !Array.isArray(order.items) || order.items.length === 0) return;

        const catalog = Array.isArray(state.data?.catalog) ? state.data.catalog : [];
        co.cart = Array.isArray(co.cart) ? co.cart : [];
        let addedLines = 0;
        let skippedLines = 0;

        order.items.forEach(it => {
            if (!it) return;
            const catItem = catalog.find(c =>
                c && (
                    (it.id && String(c.id) === String(it.id)) ||
                    (it.name && String(c.name || '').trim().toLowerCase() === String(it.name || '').trim().toLowerCase())
                )
            );
            if (!catItem) {
                skippedLines++;
                return;
            }
            const qtyToAdd = Math.max(1, Math.min(100, Number(it.qty) || 1));
            const existing = co.cart.find(c => String(c.id) === String(catItem.id));
            if (existing) {
                existing.qty = Math.min(100, (Number(existing.qty) || 1) + qtyToAdd);
            } else {
                co.cart.push({ ...catItem, qty: qtyToAdd });
            }
            addedLines++;
        });

        if (addedLines === 0) {
            return this.notify("Las piezas de este pedido ya no están disponibles en el Catálogo Oficial.", "warning");
        }
        co.cartUpdatedAt = Date.now();
        co.updatedAt = Date.now();
        if (typeof state.syncCartAtomic === 'function') {
            await state.syncCartAtomic();
        } else if (typeof state.save === 'function') {
            state.save(state.user.coId);
        }
        this.notify(`🛒 ${addedLines} partida(s) cargadas en tu carrito${skippedLines > 0 ? ` (${skippedLines} descatalogada(s))` : ''}. Ajusta las cantidades y vuelve a enviar a Finanzas.`, "success");
        this.marketTab = 'B2C';
        this.engineeringSubTab = 'market';
        this.navigate('engineering');
    }
});
