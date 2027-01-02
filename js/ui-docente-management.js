// js/ui-docente-management.js
// --- MÓDULO DOCENTE: GESTIÓN, LLAVERO MAESTRO, ADUANAS Y REGISTRO MERCANTIL (v1.1.32) ---

Object.assign(ui, {
    pinsVisible: false,
    revealedPinCompanyIds: {},
    _pendingCustomDrafts: {},
    _pendingLinkedCatalogImg: null,

    _getOfficialIdCategories() {
        return [
            'Externo',
            'Cuerpo del Cohete (Estructura Principal)',
            'Propulsión y Reactivos',
            'Aerodinámica',
            'Sistema de Reacción',
            'Sellado y Unión (Estanquidad y Montaje)',
            'Elementos Extra'
        ];
    },

    _renderPendingCustomDatalistsHtml() {
        const units = ['Unidad', 'Gramo', '10 g', '10 ml', 'Metro', 'cm', 'Decímetro', 'Unidad/Hoja', 'Uso', 'Cada Color', 'Porción', 'Especial'];
        const origins = ['España', 'Portugal', 'Italia', 'Alemania', 'Polonia', 'ESA / Francia', 'China', 'Japón', 'EE. UU.', 'I+D Local'];
        return `
        <datalist id="marsket-id-unit-list">${units.map(u => `<option value="${this.escapeAttr(u)}"></option>`).join('')}</datalist>
        <datalist id="marsket-id-origin-list">${origins.map(o => `<option value="${this.escapeAttr(o)}"></option>`).join('')}</datalist>`;
    },

    _getPendingCustomDraftRows(req) {
        const pidKey = String(req?.id ?? '');
        if (!this._pendingCustomDrafts || typeof this._pendingCustomDrafts !== 'object') {
            this._pendingCustomDrafts = {};
        }
        if (!Array.isArray(this._pendingCustomDrafts[pidKey]) || this._pendingCustomDrafts[pidKey].length === 0) {
            this._pendingCustomDrafts[pidKey] = [{
                name: req?.name || 'Pieza Especial',
                price: '',
                category: 'Externo',
                unit: 'Unidad',
                origin: 'España',
                imageUrl: '',
                linkedCatalogId: '',
                linkedGroupId: ''
            }];
        }
        return this._pendingCustomDrafts[pidKey];
    },

    _getLinkableIdCatalogItems(excludeCoId = null) {
        const excl = String(excludeCoId || '').trim();
        const cat = Array.isArray(state.data?.catalog) ? state.data.catalog : [];
        return cat.filter(it => {
            if (!it || !it.id) return false;
            const isIdItem = Boolean(it.isCustom || it.isSpecial || String(it.id).startsWith('CUST-'));
            const owner = String(it.exclusiveFor || '').trim();
            return isIdItem && owner !== '' && owner !== excl;
        }).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es'));
    },

    _getLinkedCatalogPeers(item) {
        const grpId = String(item?.linkedGroupId || '').trim();
        if (!grpId) return [];
        const myId = String(item?.id || '');
        const cat = Array.isArray(state.data?.catalog) ? state.data.catalog : [];
        return cat.filter(it => it && String(it.id || '') !== myId && String(it.linkedGroupId || '').trim() === grpId);
    },

    filterPendingCustomLinkOptions(pid, idx, query) {
        const pidKey = String(pid);
        const sel = document.getElementById(`val-link-sel-${pidKey}-${idx}`);
        if (!sel) return;
        const req = (Array.isArray(state.data.pendingCustom) ? state.data.pendingCustom : []).find(p => p && String(p.id) === pidKey);
        const rows = this._getPendingCustomDraftRows(req || { id: pidKey });
        const curLinked = String(rows[idx]?.linkedCatalogId || '');
        const reqCoId = req?.company || req?.coId || '';
        const q = String(query || '').trim().toLowerCase();
        const items = this._getLinkableIdCatalogItems(reqCoId).filter(it => {
            if (!q) return true;
            if (String(it.id) === curLinked) return true;
            const coName = String(state.data.companies?.[it.exclusiveFor]?.name || it.exclusiveFor || '').toLowerCase();
            return String(it.name || '').toLowerCase().includes(q)
                || String(it.id || '').toLowerCase().includes(q)
                || coName.includes(q);
        });
        const optsHtml = `<option value="">— Crear material I+D independiente —</option>` + items.map(it => {
            const cleanN = String(it.name || '').replace(/^\[ESP\]\s*/i, '');
            const coName = state.data.companies?.[it.exclusiveFor]?.name || it.exclusiveFor || '';
            const priceStr = Number(it.price || 0).toFixed(2);
            return `<option value="${this.escapeAttr(it.id)}" ${String(it.id) === curLinked ? 'selected' : ''}>${this.escapeHTML(cleanN)} · ${priceStr} €v/${this.escapeHTML(it.unit || 'Ud')} (${this.escapeHTML(coName)})</option>`;
        }).join('');
        sel.innerHTML = optsHtml;
    },

    linkPendingCustomRowToCatalog(pid, idx, sourceCatalogId) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const pidKey = String(pid);
        const req = (Array.isArray(state.data.pendingCustom) ? state.data.pendingCustom : []).find(p => p && String(p.id) === pidKey);
        const rows = this._syncPendingCustomDraftFromDom(pidKey);
        if (!rows[idx]) return;
        const srcId = String(sourceCatalogId || '').trim();
        if (!srcId) {
            rows[idx].linkedCatalogId = '';
            rows[idx].linkedGroupId = '';
            this._pendingCustomDrafts[pidKey] = rows;
            this._refreshPendingCustomCard(pidKey);
            return;
        }
        const reqCoId = String(req?.company || req?.coId || '').trim();
        const src = this._getLinkableIdCatalogItems(reqCoId).find(it => String(it.id) === srcId);
        if (!src) return;
        if (!String(rows[idx].name || '').trim()) {
            rows[idx].name = String(src.name || '').replace(/^\[ESP\]\s*/i, '').trim();
        }
        rows[idx].price = String(src.price ?? '');
        rows[idx].unit = String(src.unit || 'Unidad');
        rows[idx].category = String(src.category || 'Externo');
        rows[idx].origin = String(src.origin || 'España');
        rows[idx].imageUrl = String(src.imageUrl || '');
        rows[idx].linkedCatalogId = String(src.id);
        rows[idx].linkedGroupId = String(src.linkedGroupId || `LNK-${src.id}`);
        this._pendingCustomDrafts[pidKey] = rows;
        this._refreshPendingCustomCard(pidKey);
    },

    _syncPendingCustomDraftFromDom(pid) {
        const pidKey = String(pid);
        const req = (Array.isArray(state.data.pendingCustom) ? state.data.pendingCustom : []).find(p => p && String(p.id) === pidKey);
        const rows = this._getPendingCustomDraftRows(req || { id: pidKey });
        rows.forEach((row, idx) => {
            const elName = document.getElementById(`val-name-${pidKey}-${idx}`);
            const elPrice = document.getElementById(`val-price-${pidKey}-${idx}`);
            const elCat = document.getElementById(`val-cat-${pidKey}-${idx}`);
            const elUnit = document.getElementById(`val-unit-${pidKey}-${idx}`);
            const elOrigin = document.getElementById(`val-origin-${pidKey}-${idx}`);
            const elImgData = document.getElementById(`val-img-data-${pidKey}-${idx}`);
            const elImgUrl = document.getElementById(`val-img-url-${pidKey}-${idx}`);
            if (elName) row.name = elName.value;
            if (elPrice) row.price = elPrice.value;
            if (elCat) row.category = elCat.value;
            if (elUnit) row.unit = elUnit.value;
            if (elOrigin) row.origin = elOrigin.value;
            if (elImgData || elImgUrl) {
                const dataVal = elImgData ? String(elImgData.value || '').trim() : '';
                const urlVal = elImgUrl ? String(elImgUrl.value || '').trim() : '';
                row.imageUrl = dataVal || urlVal || '';
            }
        });
        this._pendingCustomDrafts[pidKey] = rows;
        return rows;
    },

    updatePendingCustomDraftField(pid, idx, field, value) {
        const pidKey = String(pid);
        const req = (Array.isArray(state.data.pendingCustom) ? state.data.pendingCustom : []).find(p => p && String(p.id) === pidKey);
        const rows = this._getPendingCustomDraftRows(req || { id: pidKey });
        if (!rows[idx]) return;
        rows[idx][field] = value;
        if (field === 'imageUrl') {
            const elImgData = document.getElementById(`val-img-data-${pidKey}-${idx}`);
            if (elImgData && String(value || '').trim() && !String(value || '').trim().startsWith('data:image/')) {
                elImgData.value = '';
            }
        }
    },

    _refreshPendingCustomCard(pid) {
        const pidKey = String(pid);
        const cardEl = document.getElementById(`pending-custom-card-${pidKey}`);
        const req = (Array.isArray(state.data.pendingCustom) ? state.data.pendingCustom : []).find(p => p && String(p.id) === pidKey);
        if (cardEl && req && typeof cardEl.outerHTML === 'string') {
            cardEl.outerHTML = this._renderPendingCustomCardHtml(req);
            return;
        }
        if (typeof this.render === 'function') this.render();
    },

    addPendingCustomRow(pid) {
        const pidKey = String(pid);
        const rows = this._syncPendingCustomDraftFromDom(pidKey);
        rows.push({
            name: '',
            price: '',
            category: 'Externo',
            unit: 'Unidad',
            origin: 'España',
            imageUrl: ''
        });
        this._pendingCustomDrafts[pidKey] = rows;
        this._refreshPendingCustomCard(pidKey);
    },

    removePendingCustomRow(pid, idx) {
        const pidKey = String(pid);
        const rows = this._syncPendingCustomDraftFromDom(pidKey);
        if (rows.length <= 1) return;
        rows.splice(idx, 1);
        this._pendingCustomDrafts[pidKey] = rows;
        this._refreshPendingCustomCard(pidKey);
    },

    handlePendingCustomImageFile(inputEl, pid, idx) {
        const pidKey = String(pid);
        const hiddenId = `val-img-data-${pidKey}-${idx}`;
        const previewId = `val-img-preview-${pidKey}-${idx}`;
        const urlId = `val-img-url-${pidKey}-${idx}`;
        if (typeof this.processNanoBananaImageFile !== 'function') return;
        this.processNanoBananaImageFile(inputEl, hiddenId, previewId, urlId);
        if (typeof this.waitForMediaUpload === 'function') {
            Promise.resolve(this.waitForMediaUpload(hiddenId)).then(() => {
                const elHidden = document.getElementById(hiddenId);
                if (elHidden && elHidden.value) {
                    this.updatePendingCustomDraftField(pidKey, idx, 'imageUrl', elHidden.value);
                }
            }).catch(() => {});
        }
    },

    _renderPendingCustomCardHtml(p) {
        const pidKey = String(p?.id ?? '');
        const safePidAttr = this.escapeAttr(pidKey);
        const safePidJs = this.escapeJsArg(pidKey);
        const coP = state.data.companies?.[p.company || p.coId];
        const safeDrive = p.driveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(p.driveUrl) : encodeURI(String(p.driveUrl)).replace(/"/g, '&quot;')) : '';
        const rows = this._getPendingCustomDraftRows(p);
        const categories = this._getOfficialIdCategories();
        const reqCoId = String(p?.company || p?.coId || '').trim();
        const linkableItems = this._getLinkableIdCatalogItems(reqCoId);

        const rowsHtml = rows.map((row, idx) => {
            const curCat = String(row.category || 'Externo');
            const catOptionsHtml = categories.map(catName =>
                `<option value="${this.escapeAttr(catName)}" ${curCat === catName ? 'selected' : ''}>${this.escapeHTML(catName)}</option>`
            ).join('');
            const rawImg = String(row.imageUrl || '').trim();
            const isDataImg = rawImg.startsWith('data:image/');
            const curLinkedId = String(row.linkedCatalogId || '').trim();
            const linkedSrc = curLinkedId ? linkableItems.find(it => String(it.id) === curLinkedId) : null;
            const linkOptionsHtml = linkableItems.length > 0
                ? (`<option value="">— Crear material I+D independiente —</option>` + linkableItems.map(it => {
                    const cleanN = String(it.name || '').replace(/^\[ESP\]\s*/i, '');
                    const coName = state.data.companies?.[it.exclusiveFor]?.name || it.exclusiveFor || '';
                    const priceStr = Number(it.price || 0).toFixed(2);
                    return `<option value="${this.escapeAttr(it.id)}" ${String(it.id) === curLinkedId ? 'selected' : ''}>${this.escapeHTML(cleanN)} · ${priceStr} €v/${this.escapeHTML(it.unit || 'Ud')} (${this.escapeHTML(coName)})</option>`;
                }).join(''))
                : '';
            const linkBlockHtml = linkableItems.length > 0 ? `
                <div class="bg-slate-950/80 border border-amber-500/30 rounded p-2 space-y-2">
                    <div class="text-[10px] font-mono text-amber-300 uppercase">Vínculo privado opcional (el alumnado no ve la conexión entre empresas)</div>
                    <div class="flex flex-col sm:flex-row gap-2 min-w-0">
                        <input type="search" id="val-link-search-${safePidAttr}-${idx}" aria-label="Buscar I+D existente para vincular" oninput="ui.filterPendingCustomLinkOptions('${safePidJs}', ${idx}, this.value)" placeholder="Buscar I+D existente (ej. plastilina)..." class="min-h-[44px] w-full sm:w-52 bg-black border border-slate-700 px-2.5 py-1.5 text-white text-base sm:text-xs rounded outline-none focus:border-amber-400">
                        <select id="val-link-sel-${safePidAttr}-${idx}" aria-label="Seleccionar material I+D para vincular" onchange="ui.linkPendingCustomRowToCatalog('${safePidJs}', ${idx}, this.value)" class="min-h-[44px] w-full min-w-0 flex-1 bg-black border border-slate-700 px-2 py-1.5 text-white text-base sm:text-xs rounded outline-none focus:border-amber-400">
                            ${linkOptionsHtml}
                        </select>
                    </div>
                    ${linkedSrc ? `
                    <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-amber-300">
                        <span>Vinculado a <strong>${this.escapeHTML(String(linkedSrc.name || '').replace(/^\[ESP\]\s*/i, ''))}</strong> · Nombre privado y editable (el alumnado no ve el vínculo)</span>
                        <button type="button" onclick="ui.linkPendingCustomRowToCatalog('${safePidJs}', ${idx}, '')" class="min-h-[44px] px-2.5 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:border-amber-400 hover:text-amber-300 rounded font-bold uppercase text-[10px]">Desvincular</button>
                    </div>` : ''}
                </div>` : '';
            return `
            <div class="bg-black/40 border border-slate-800 p-2.5 rounded space-y-2">
                ${rows.length > 1 ? `
                <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-mono font-bold text-mars-cyan uppercase">Componente #${idx + 1}</span>
                    <button type="button" onclick="ui.removePendingCustomRow('${safePidJs}', ${idx})" aria-label="Quitar componente ${idx + 1}" class="min-h-[44px] min-w-[44px] px-2 text-red-300 border border-mars-magenta/60 hover:bg-mars-magenta hover:text-white font-bold text-xs rounded transition-colors" title="Quitar este componente">✕</button>
                </div>` : ''}
                ${linkBlockHtml}
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="text" id="val-name-${safePidAttr}-${idx}" aria-label="Nombre oficial en catálogo del componente ${idx + 1}" oninput="ui.updatePendingCustomDraftField('${safePidJs}', ${idx}, 'name', this.value)" class="min-h-[44px] flex-1 bg-black border border-slate-700 p-2 text-white text-base sm:text-xs rounded outline-none focus:border-mars-cyan" placeholder="Nombre en Catálogo (sin [ESP])" value="${this.escapeAttr(row.name || '')}">
                    <input type="number" id="val-price-${safePidAttr}-${idx}" aria-label="Precio €v del componente ${idx + 1}" oninput="ui.updatePendingCustomDraftField('${safePidJs}', ${idx}, 'price', this.value)" class="min-h-[44px] w-full sm:w-24 bg-black border border-mars-border p-2 text-mars-green text-center font-bold text-base sm:text-xs rounded outline-none focus:border-mars-green" placeholder="Precio €v" min="0.01" step="0.5" value="${this.escapeAttr(row.price ?? '')}">
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select id="val-cat-${safePidAttr}-${idx}" aria-label="Categoría del componente ${idx + 1}" onchange="ui.updatePendingCustomDraftField('${safePidJs}', ${idx}, 'category', this.value)" class="min-h-[44px] w-full bg-black border border-slate-700 p-2 text-white text-base sm:text-xs rounded outline-none focus:border-mars-cyan">
                        ${catOptionsHtml}
                    </select>
                    <input type="text" list="marsket-id-unit-list" id="val-unit-${safePidAttr}-${idx}" aria-label="Unidad de medida del componente ${idx + 1}" oninput="ui.updatePendingCustomDraftField('${safePidJs}', ${idx}, 'unit', this.value)" class="min-h-[44px] w-full bg-black border border-slate-700 p-2 text-white text-base sm:text-xs rounded outline-none focus:border-mars-cyan" placeholder="Unidad (Ej: Unidad, Gramo)" value="${this.escapeAttr(row.unit ?? 'Unidad')}">
                    <input type="text" list="marsket-id-origin-list" id="val-origin-${safePidAttr}-${idx}" aria-label="País de origen del componente ${idx + 1}" oninput="ui.updatePendingCustomDraftField('${safePidJs}', ${idx}, 'origin', this.value)" class="min-h-[44px] w-full bg-black border border-slate-700 p-2 text-white text-base sm:text-xs rounded outline-none focus:border-mars-cyan" placeholder="Origen (Ej: España)" value="${this.escapeAttr(row.origin ?? 'España')}">
                </div>
                <details class="bg-slate-950/70 border border-slate-800 rounded px-2.5 py-1">
                    <summary class="min-h-[44px] flex items-center justify-between cursor-pointer text-[11px] font-mono text-slate-300 hover:text-mars-cyan select-none">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('image', 'w-4 h-4 shrink-0') : ''}<span>Foto del componente (opcional)${rawImg ? ' · ✓ Añadida' : ''}</span></span>
                        <span class="shrink-0">▾</span>
                    </summary>
                    <div class="pb-2.5 pt-1 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-2 items-center">
                        <input aria-label="Subir imagen del elemento" type="file" id="val-img-file-${safePidAttr}-${idx}" accept="image/*" onchange="ui.handlePendingCustomImageFile(this, '${safePidJs}', ${idx})" class="min-h-[44px] w-full text-[11px] text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:border-0 file:text-[11px] file:font-bold file:uppercase file:bg-mars-cyan file:text-black cursor-pointer">
                        <input aria-label="Enlace URL de imagen del elemento" type="url" id="val-img-url-${safePidAttr}-${idx}" oninput="ui.updatePendingCustomDraftField('${safePidJs}', ${idx}, 'imageUrl', this.value)" value="${isDataImg ? '' : this.escapeAttr(rawImg)}" placeholder="O pega URL (https://... o /api/media/...)" class="min-h-[44px] w-full bg-black border border-slate-700 p-2 text-base sm:text-xs text-white rounded outline-none focus:border-mars-cyan font-mono">
                        <input type="hidden" id="val-img-data-${safePidAttr}-${idx}" value="${isDataImg ? this.escapeAttr(rawImg) : ''}">
                        <div id="val-img-preview-${safePidAttr}-${idx}" class="${rawImg ? 'md:col-span-2' : 'hidden md:col-span-2'}">
                            ${rawImg ? `<img src="${this.escapeAttr(rawImg)}" alt="Vista previa componente ${idx + 1}" class="max-h-28 object-contain border border-slate-700 bg-black rounded">` : ''}
                        </div>
                    </div>
                </details>
            </div>`;
        }).join('');

        return `
        <div id="pending-custom-card-${safePidAttr}" class="bg-slate-900 border border-mars-border p-3.5 space-y-3 text-xs rounded">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2 mb-1 flex-wrap">
                        <span class="text-mars-yellow font-black uppercase text-xs">${this.escapeHTML(coP?.name || 'Desconocida')} <span class="text-[10px] text-slate-400">[Clase ${this.escapeHTML(coP?.classGroup || 'A')}]</span></span>
                        <span class="text-[10px] text-slate-400 font-mono">${this.escapeHTML(p.date || '')}</span>
                    </div>
                    <p class="text-white font-bold text-xs uppercase break-words">${this.escapeHTML(p.name || 'Componente Especial I+D')}</p>
                </div>
                ${safeDrive ? `<div class="flex flex-wrap items-center gap-2 shrink-0"><a href="${safeDrive}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs text-mars-cyan hover:underline font-mono bg-mars-cyan/10 px-2.5 py-1.5 border border-mars-cyan/40 min-h-[44px] rounded">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir Memoria Técnica en Google Drive ↗</span></a>${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(p.driveUrl) : ''}</div>` : '<span class="text-slate-400 italic text-[11px] shrink-0">Sin enlace de Drive adjunto</span>'}
            </div>
            <div class="space-y-2.5">
                ${rowsHtml}
            </div>
            <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2 border-t border-slate-800">
                <button type="button" onclick="ui.addPendingCustomRow('${safePidJs}')" class="min-h-[44px] px-3.5 py-2 bg-slate-800 border border-slate-600 text-cyan-300 hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase rounded transition-colors">+ Añadir otro componente</button>
                <div class="flex flex-wrap gap-2">
                    <button type="button" onclick="ui.teacherValidate('${safePidJs}', true)" class="min-h-[44px] flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 bg-mars-green text-black px-4 py-2 font-black text-xs uppercase rounded hover:bg-white transition-colors" title="Aprobar e integrar en catálogo">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Aprobar e integrar (${rows.length})</span></button>
                    <button type="button" onclick="ui.modalDenySpecialItem('${safePidJs}')" class="min-h-[44px] flex-1 sm:flex-none text-red-300 font-bold px-3.5 py-2 text-xs uppercase rounded border border-mars-magenta hover:bg-mars-magenta hover:text-white transition-colors" title="Denegar solicitud con dictamen">✕ Denegar</button>
                </div>
            </div>
        </div>`;
    },
    getCompanyPhysicalSpendEur(co) {
        if (!co || !Array.isArray(co.realCosts)) return 0;
        return co.realCosts.reduce((s, i) => {
            if (!i) return s;
            const eur = Number(i.eur) || 0;
            const normShop = String(i.shop || '').trim().toUpperCase();
            if (eur <= 0 || normShop === 'MERCADO B2B') return s;
            return s + eur;
        }, 0);
    },
    _renderSpecialItemsHistoryDetails(activeFilter = 'ALL') {
        const rows = [];
        Object.entries(state.data.companies || {}).forEach(([cid, co]) => {
            if (!this.matchesClassFilter(co, activeFilter)) return;
            (Array.isArray(co.specialItemRequests) ? co.specialItemRequests : []).forEach(req => {
                if (!req || req.status === 'PENDIENTE_DOCENTE' || req.status === 'PENDIENTE_CEO') return;
                rows.push({ cid, co, req });
            });
        });
        if (rows.length === 0) return '';
        rows.sort((a, b) => Number(b.req.updatedAt || 0) - Number(a.req.updatedAt || 0));
        return `
        <details class="mt-3 border border-slate-800 bg-slate-950/70 rounded">
            <summary class="min-h-[44px] px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-mars-cyan select-none">
                <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4 shrink-0') : ''}<span>Histórico de Solicitudes I+D · DOC_13 (${rows.length})</span></span>
                <span class="text-mars-cyan shrink-0">▼ Ver histórico</span>
            </summary>
            <div class="overflow-x-auto max-h-72 overflow-y-auto border-t border-slate-800">
                <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                    <thead class="sticky top-0 z-20 bg-slate-950 text-[10px] font-mono uppercase text-slate-400">
                        <tr>
                            <th class="p-2.5 sticky top-0 left-0 bg-slate-950 z-30 border-b border-slate-800">Empresa</th>
                            <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Pieza / Material</th>
                            <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Estado</th>
                            <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Precio</th>
                            <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Fecha</th>
                            <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Memoria DOC_13</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows.map(({ co, req }) => {
                            const st = String(req.status || 'RESUELTO').toUpperCase();
                            const stCls = (st === 'APROBADO' || st === 'APROBADA')
                                ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50'
                                : 'bg-red-950/70 text-red-300 border-mars-magenta/50';
                            const safeHref = req.driveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(req.driveUrl) : encodeURI(String(req.driveUrl)).replace(/"/g, '&quot;')) : '';
                            const appItems = Array.isArray(req.approvedItems) ? req.approvedItems : [];
                            const pieceCellHtml = appItems.length > 0
                                ? `<div class="space-y-0.5 whitespace-normal min-w-[180px] max-w-xs">${appItems.map(it => `<div class="text-slate-200 leading-snug">${this.escapeHTML(String(it.name || '').replace(/^\[ESP\]\s*/i, '') || 'Pieza I+D')} <span class="text-[10px] text-slate-400">(${this.escapeHTML(it.unit || 'Especial')} · ${this.escapeHTML(it.origin || 'I+D Local')})</span></div>`).join('')}</div>`
                                : this.escapeHTML(req.name || 'Pieza I+D');
                            const priceCellHtml = appItems.length === 1
                                ? `${Number(appItems[0].price || 0).toFixed(2)} €v`
                                : (appItems.length > 1
                                    ? `<div class="space-y-0.5 whitespace-normal">${appItems.map(it => `<div>${Number(it.price || 0).toFixed(2)} €v/${this.escapeHTML(it.unit || 'Ud')}</div>`).join('')}</div>`
                                    : (Number(req.price || 0) > 0 ? `${Number(req.price).toFixed(2)} €v` : '--'));
                            return `
                            <tr class="border-b border-slate-800/70 hover:bg-slate-900/50">
                                <td class="p-2.5 font-bold text-white sticky left-0 bg-slate-950 z-10">${this.escapeHTML(co.name)} <span class="text-[10px] text-slate-400">[${this.escapeHTML(co.classGroup || 'A')}]</span></td>
                                <td class="p-2.5 text-slate-200 ${appItems.length > 0 ? '' : 'max-w-[220px] truncate'}" title="${this.escapeAttr(req.name || '')}">${pieceCellHtml}</td>
                                <td class="p-2.5 font-mono text-[10px]"><span class="px-2 py-0.5 border rounded ${stCls}">${this.escapeHTML(st)}</span></td>
                                <td class="p-2.5 font-mono text-mars-green">${priceCellHtml}</td>
                                <td class="p-2.5 font-mono text-slate-400">${this.escapeHTML(req.date || '--')}</td>
                                <td class="p-2.5">
                                    ${safeHref ? `<div class="flex items-center gap-1.5"><a href="${safeHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-cyan-950/40 text-cyan-300 border border-cyan-500/40 rounded font-mono hover:bg-cyan-900/50">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} DOC_13 ↗</a>${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(req.driveUrl) : ''}</div>` : '<span class="text-slate-500 italic">--</span>'}
                                </td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </details>`;
    },

    renderAdminDash() {
        const activeFilter = this.currentClassFilter || 'ALL';
        const isCoord = state.user.role.startsWith('COORD');
        const onlyPending = (this.dashFilter || 'PENDING') === 'PENDING';

        const pendingAuxList = Object.keys(state.data.companies || {}).filter(cid => {
            const co = state.data.companies[cid];
            if (!co || !co.auxRoleRequest) return false;
            if (!this.matchesClassFilter(co, activeFilter)) return false;
            return co.auxRoleRequest.status === 'PENDIENTE';
        });

        const pendingCustomList = (state.data.pendingCustom || []).filter(req => {
            if (!req) return false;
            const reqCid = req.company || req.coId;
            const co = state.data.companies?.[reqCid];
            return this.matchesClassFilter(co, activeFilter);
        });

        state.data.b2bContracts = state.data.b2bContracts || [];
        const pendingB2B = state.data.b2bContracts.filter(c => {
            if (c.status !== 'PENDIENTE_ADUANA') return false;
            const buyer = state.data.companies[c.buyerCoId || c.buyerId];
            const seller = state.data.companies[c.sellerCoId || c.sellerId];
            return this.matchesClassFilter(buyer, activeFilter) || this.matchesClassFilter(seller, activeFilter);
        });
        const resolvedB2B = state.data.b2bContracts.filter(c => {
            if (!c || c.status === 'PENDIENTE_ADUANA') return false;
            const buyer = state.data.companies[c.buyerCoId || c.buyerId];
            const seller = state.data.companies[c.sellerCoId || c.sellerId];
            return this.matchesClassFilter(buyer, activeFilter) || this.matchesClassFilter(seller, activeFilter);
        }).slice().reverse();

        const pendingBrands = Object.keys(state.data.companies).filter(cid => {
            const co = state.data.companies[cid];
            if (!this.matchesClassFilter(co, activeFilter)) return false;
            return Boolean((co.brandApproval && co.brandApproval.status === 'PENDIENTE') || co.brandStatus === 'PENDING_APPROVAL');
        });

        const pendingNameChanges = Object.keys(state.data.companies).filter(cid => {
            const co = state.data.companies[cid];
            if (!this.matchesClassFilter(co, activeFilter)) return false;
            return co && co.nameChangeRequest && co.nameChangeRequest.status === 'PENDIENTE';
        });
        const resolvedNameChanges = Object.keys(state.data.companies).filter(cid => {
            const co = state.data.companies[cid];
            if (!this.matchesClassFilter(co, activeFilter)) return false;
            return co && co.nameChangeRequest && co.nameChangeRequest.status && co.nameChangeRequest.status !== 'PENDIENTE';
        });

        const incidents = (state.data.securityIncidents || []).filter(i => {
            if (i.resolved) return false;
            const co = state.data.companies[i.coId];
            return this.matchesClassFilter(co, activeFilter);
        });
        const resolvedIncidents = (state.data.securityIncidents || []).filter(i => {
            if (!i || !i.resolved) return false;
            const co = state.data.companies[i.coId];
            return this.matchesClassFilter(co, activeFilter);
        }).slice().reverse();

        let auxDashHtml = '';
        if (isCoord && pendingAuxList.length > 0) {
            auxDashHtml = `
            <div class="terminal-border bg-mars-card p-5 mb-6 border-t-4 border-t-mars-green">
                <div class="flex justify-between items-center mb-3 border-b border-mars-border pb-2 flex-wrap gap-2">
                    <div>
                        <h3 class="font-orbitron text-mars-green text-xs sm:text-sm uppercase tracking-widest flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : ''}<span>Puestos Auxiliares Pendientes</span></h3>
                        <p class="text-xs text-slate-300 uppercase mt-0.5">Autoriza las solicitudes de los CEOs y asigna el PIN de 4 dígitos directamente.</p>
                    </div>
                    <span class="bg-mars-green/10 border border-mars-green text-mars-green px-3 py-1 text-xs font-black uppercase">${pendingAuxList.length} Pendiente(s)</span>
                </div>
                <div class="space-y-3">
                    ${pendingAuxList.map(cid => {
                        const co = state.data.companies[cid];
                        const req = co.auxRoleRequest;
                        return `
                        <div class="bg-slate-900 border border-mars-green/50 p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs">
                            <div>
                                <span class="font-orbitron text-white font-bold text-xs uppercase break-words">${this.escapeHTML(co.name)} [Clase ${this.escapeHTML(co.classGroup)}]</span>
                                <span class="text-slate-300 ml-2">${this.escapeHTML(req.date || '')}</span>
                                <p class="text-slate-200 uppercase mt-1">Departamento Vinculado Solicitado: <strong class="text-mars-cyan">${this.escapeHTML(req.dept)}</strong></p>
                            </div>
                            <div class="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end flex-wrap">
                                <label for="approve-aux-pin-${this.escapeHTML(cid)}" class="text-xs text-slate-300 uppercase font-bold">PIN:</label>
                                <input type="text" id="approve-aux-pin-${this.escapeHTML(cid)}" maxlength="4" value="${this.escapeHTML(req.pin || '5555')}" class="min-h-[44px] w-20 bg-black border border-mars-cyan text-center text-mars-green font-mono font-bold text-base sm:text-xs p-1.5 outline-none">
                                <button onclick="ui.resolveAuxRoleRequest('${this.escapeJsArg(cid)}', true)" class="min-h-[44px] bg-mars-green text-black px-4 py-2 font-black uppercase text-xs hover:bg-white transition-colors">Aprobar y Activar</button>
                                <button onclick="ui.resolveAuxRoleRequest('${this.escapeJsArg(cid)}', false)" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-red-300 px-3 py-2 font-black uppercase text-xs hover:bg-mars-magenta hover:text-white transition-colors">Denegar</button>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            </div>`;
        }

        const customHistoryDetails = (isCoord && !onlyPending) ? this._renderSpecialItemsHistoryDetails(activeFilter) : '';
        let customDashHtml = '';
        if (isCoord && (pendingCustomList.length > 0 || (!onlyPending && customHistoryDetails))) {
            customDashHtml = `
            <div class="terminal-border bg-mars-card p-5 mb-6 border-t-4 border-t-mars-cyan">
                <div class="flex justify-between items-center mb-3 border-b border-mars-border pb-2 flex-wrap gap-2">
                    <div>
                        <h3 class="font-orbitron text-cyan-300 text-xs sm:text-sm uppercase tracking-widest flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('wrench', 'w-4 h-4 shrink-0') : ''}<span>Material Especial I+D · DOC_13</span></h3>
                        <p class="text-xs text-slate-300 uppercase mt-0.5">Tasación y validación directa de componentes fuera de catálogo.</p>
                    </div>
                    <span class="bg-mars-cyan/15 border border-slate-700 text-cyan-300 px-3 py-1 text-xs font-black uppercase">${pendingCustomList.length} Pendiente(s)</span>
                </div>
                ${pendingCustomList.length > 0 ? `${this._renderPendingCustomDatalistsHtml()}<div class="space-y-3">
                    ${pendingCustomList.map(p => this._renderPendingCustomCardHtml(p)).join('')}
                </div>` : '<p class="text-xs text-slate-400 italic">No hay solicitudes I+D pendientes de tasación en este filtro.</p>'}
                ${customHistoryDetails}
            </div>`;
        }

        let incidentsHtml = '';
        if (isCoord && (incidents.length > 0 || (!onlyPending && resolvedIncidents.length > 0))) {
            incidentsHtml = `
            <div class="terminal-border bg-red-900/20 p-5 mb-5 border-t-4 border-t-red-600 shadow-[0_0_15px_rgba(255,0,0,0.2)]">
                <div class="flex justify-between items-center mb-4 border-b border-red-900/50 pb-2 flex-wrap gap-2">
                    <div>
                        <h3 class="font-orbitron text-red-500 text-xs sm:text-sm uppercase tracking-widest flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('shield-alert', 'w-4 h-4 shrink-0') : ''}<span>Alertas Disciplinarias (Filtro Léxico)</span></h3>
                        <p class="text-xs text-red-200 uppercase mt-0.5">El sistema ha bloqueado intentos de uso de lenguaje prohibido (nombres o insultos).</p>
                    </div>
                    <span class="bg-red-600 text-white px-3 py-1 text-xs font-black uppercase">${incidents.length} Activa(s)</span>
                </div>
                ${incidents.length > 0 ? `<div class="space-y-3 max-h-80 overflow-y-auto pr-2">
                    ${incidents.map(inc => {
                        const coName = state.data.companies[inc.coId]?.name || 'Desconocida';
                        const isName = inc.severity === 'NAME';
                        const colors = isName ? 'border-mars-yellow bg-mars-yellow/5' : 'border-red-800 bg-black';
                        const titleColor = isName ? 'text-mars-yellow' : 'text-red-500';
                        const label = isName ? 'AVISO LÉXICO (USO NOMBRE PROPIO)' : 'INFRACCIÓN GRAVE (LENGUAJE SOEZ)';

                        return `
                        <div class="${colors} border p-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs">
                            <div class="min-w-0">
                                <span class="${titleColor} font-bold uppercase text-xs inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>${label}</span></span><br>
                                <span class="text-white font-bold uppercase mt-1 inline-block break-words">${this.escapeHTML(coName)} (${this.escapeHTML(inc.role)})</span>
                                <span class="text-slate-300 ml-2">${this.escapeHTML(inc.date)}</span>
                                <p class="text-white mt-1">Contexto: <span class="text-mars-yellow">${this.escapeHTML(inc.context)}</span></p>
                                <p class="text-slate-200 italic mt-1 break-words">Texto bloqueado: "${this.escapeHTML(inc.text)}"</p>
                            </div>
                            <div class="flex gap-2 shrink-0">
                                ${!isName ? `<button onclick="ui.modalAEEFine('${this.escapeJsArg(inc.coId)}')" class="min-h-[44px] bg-red-800 text-white px-3 py-2 font-black uppercase text-xs hover:bg-red-600 transition-colors border border-red-500 shadow-[0_0_8px_red]">Abrir Sanción AEE</button>` : ''}
                                <button onclick="ui.resolveSecurityIncident('${this.escapeJsArg(inc.id)}')" class="min-h-[44px] bg-slate-800 text-slate-200 px-3 py-2 font-black uppercase text-xs hover:bg-white hover:text-black transition-colors">Archivar</button>
                            </div>
                        </div>`;
                    }).join('')}
                </div>` : '<p class="text-xs text-slate-400 italic">No hay alertas léxicas activas sin archivar.</p>'}
                ${(!onlyPending && resolvedIncidents.length > 0) ? `
                <details class="mt-3 border border-red-900/50 bg-slate-950/70 rounded">
                    <summary class="min-h-[44px] px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-red-300 select-none">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4 shrink-0') : ''}<span>Histórico de Alertas Archivadas (${resolvedIncidents.length})</span></span>
                        <span class="text-red-300 shrink-0">▼ Ver histórico</span>
                    </summary>
                    <div class="overflow-x-auto max-h-64 overflow-y-auto border-t border-red-900/40">
                        <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                            <thead class="sticky top-0 z-20 bg-slate-950 text-[10px] font-mono uppercase text-slate-400">
                                <tr><th class="p-2.5 border-b border-slate-800">Empresa</th><th class="p-2.5 border-b border-slate-800">Rol</th><th class="p-2.5 border-b border-slate-800">Fecha</th><th class="p-2.5 border-b border-slate-800">Contexto</th><th class="p-2.5 border-b border-slate-800">Texto bloqueado</th></tr>
                            </thead>
                            <tbody>
                                ${resolvedIncidents.map(inc => {
                                    const coName = state.data.companies[inc.coId]?.name || 'Desconocida';
                                    return `<tr class="border-b border-slate-800/70">
                                        <td class="p-2.5 font-bold text-white">${this.escapeHTML(coName)}</td>
                                        <td class="p-2.5 font-mono text-mars-cyan">${this.escapeHTML(inc.role || '--')}</td>
                                        <td class="p-2.5 font-mono text-slate-400">${this.escapeHTML(inc.date || '--')}</td>
                                        <td class="p-2.5 text-mars-yellow">${this.escapeHTML(inc.context || '--')}</td>
                                        <td class="p-2.5 italic text-slate-300 max-w-xs truncate" title="${this.escapeAttr(inc.text || '')}">"${this.escapeHTML(inc.text || '')}"</td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </details>` : ''}
            </div>`;
        }

        let nameCustomsHtml = '';
        if (isCoord && (pendingNameChanges.length > 0 || (!onlyPending && resolvedNameChanges.length > 0))) {
            nameCustomsHtml = `
            <div class="terminal-border bg-mars-card p-6 mb-6 border-t-4 border-t-mars-yellow shadow-[0_0_15px_rgba(255,183,3,0.1)]">
                <div class="flex justify-between items-center mb-4 border-b border-mars-border pb-2 flex-wrap gap-2">
                    <div>
                        <h3 class="font-orbitron text-mars-yellow text-xs sm:text-sm uppercase tracking-widest flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('building', 'w-4 h-4 shrink-0') : ''}<span>Registro Mercantil (Denominación Social · DOC_1)</span></h3>
                        <p class="text-xs text-slate-300 uppercase mt-0.5">Solicitudes de renombramiento corporativo enviadas por los CEOs.</p>
                    </div>
                    <span class="bg-mars-yellow text-black px-3 py-1 text-xs font-black uppercase">${pendingNameChanges.length} Petición(es)</span>
                </div>
                ${pendingNameChanges.length > 0 ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    ${pendingNameChanges.map(cid => {
                        const co = state.data.companies[cid];
                        const req = co.nameChangeRequest;
                        const safeNameUrl = req.driveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(req.driveUrl) : encodeURI(String(req.driveUrl)).replace(/"/g, '&quot;')) : '';
                        return `
                        <div class="bg-slate-900 border border-mars-yellow/40 p-4">
                            <p class="text-xs text-slate-300 uppercase font-bold mb-1">Empresa Actual:</p>
                            <h4 class="font-orbitron text-slate-200 font-bold text-xs uppercase mb-2 line-through decoration-mars-magenta break-words">${this.escapeHTML(co.name)}</h4>
                            <p class="text-xs text-mars-yellow uppercase font-bold mb-1">Motivo del Renombramiento:</p>
                            <p class="text-white text-xs mb-2 break-words">"${this.escapeHTML(req.reason || '')}"</p>
                            ${safeNameUrl ? `
                            <div class="mb-3 flex flex-wrap items-center gap-2">
                                <a href="${safeNameUrl}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/50">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir Solicitud Oficial en Google Drive ↗</span></a>
                                ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(req.driveUrl) : ''}
                            </div>` : ''}
                            <label for="coord-new-co-name-${this.escapeAttr(cid)}" class="text-xs text-mars-green uppercase font-bold block mb-1">Nueva Denominación Social Oficial:</label>
                            <input type="text" id="coord-new-co-name-${this.escapeAttr(cid)}" placeholder="Escribe el nombre oficial aprobado..." value="${this.escapeHTML(req.proposedName !== 'Propuesta en Documento Drive' ? req.proposedName : '')}" class="w-full min-h-[44px] bg-black border border-mars-green/50 p-2 text-base sm:text-xs text-white font-orbitron uppercase outline-none focus:border-mars-green mb-3">
                            <div class="flex gap-2">
                                <button onclick="ui.resolveNameChangeRequest('${this.escapeJsArg(cid)}', true)" class="min-h-[44px] flex-1 bg-mars-green text-black px-3 py-2 font-black uppercase text-xs hover:bg-white transition-colors">Aprobar y Registrar Nombre</button>
                                <button onclick="ui.modalDenyNameChange('${this.escapeJsArg(cid)}')" class="min-h-[44px] flex-1 bg-mars-magenta/20 border border-mars-magenta text-red-300 px-3 py-2 font-black uppercase text-xs hover:bg-mars-magenta hover:text-white transition-colors">Denegar</button>
                            </div>
                        </div>`;
                    }).join('')}
                </div>` : '<p class="text-xs text-slate-400 italic">No hay solicitudes de cambio de nombre pendientes.</p>'}
                ${(!onlyPending && resolvedNameChanges.length > 0) ? `
                <details class="mt-3 border border-slate-800 bg-slate-950/70 rounded">
                    <summary class="min-h-[44px] px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-mars-yellow select-none">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4 shrink-0') : ''}<span>Histórico de Cambios de Denominación (${resolvedNameChanges.length})</span></span>
                        <span class="text-mars-yellow shrink-0">▼ Ver histórico</span>
                    </summary>
                    <div class="overflow-x-auto max-h-64 overflow-y-auto border-t border-slate-800">
                        <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                            <thead class="sticky top-0 z-20 bg-slate-950 text-[10px] font-mono uppercase text-slate-400">
                                <tr><th class="p-2.5 sticky top-0 left-0 bg-slate-950 z-30 border-b border-slate-800">Empresa</th><th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Estado</th><th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Motivo / Propuesta</th><th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Documento DOC_1</th></tr>
                            </thead>
                            <tbody>
                                ${resolvedNameChanges.map(cid => {
                                    const co = state.data.companies[cid];
                                    const req = co.nameChangeRequest || {};
                                    const st = String(req.status || '').toUpperCase();
                                    const stCls = (st === 'APROBADO' || st === 'APROBADA') ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50' : 'bg-red-950/70 text-red-300 border-mars-magenta/50';
                                    const safeHref = req.driveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(req.driveUrl) : encodeURI(String(req.driveUrl)).replace(/"/g, '&quot;')) : '';
                                    return `<tr class="border-b border-slate-800/70">
                                        <td class="p-2.5 font-bold text-white sticky left-0 bg-slate-950 z-10">${this.escapeHTML(co.name)} <span class="text-[10px] text-slate-400">[${this.escapeHTML(co.classGroup || 'A')}]</span></td>
                                        <td class="p-2.5 font-mono text-[10px]"><span class="px-2 py-0.5 border rounded ${stCls}">${this.escapeHTML(st)}</span></td>
                                        <td class="p-2.5 text-slate-300 max-w-xs truncate" title="${this.escapeAttr(req.reason || '')}">${this.escapeHTML(req.proposedName || req.reason || '--')}</td>
                                        <td class="p-2.5">${safeHref ? `<div class="flex items-center gap-1.5"><a href="${safeHref}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-cyan-950/40 text-cyan-300 border border-cyan-500/40 rounded font-mono hover:bg-cyan-900/50">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} DOC_1 ↗</a>${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(req.driveUrl) : ''}</div>` : '<span class="text-slate-500 italic">--</span>'}</td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </details>` : ''}
            </div>`;
        }

        let brandCustomsHtml = '';
        let b2bCustomsHtml = '';

        if (isCoord) {
            const brandDirEntries = Object.keys(state.data.companies || {})
                .filter(cid => this.matchesClassFilter(state.data.companies[cid], activeFilter))
                .map(cid => {
                    const co = state.data.companies[cid];
                    const bApp = co.brandApproval || {};
                    const rawSt = String(bApp.status || '').toUpperCase();
                    let stateCode = 'SIN_PROPUESTA';
                    if (rawSt === 'PENDIENTE' || co.brandStatus === 'PENDING_APPROVAL') stateCode = 'PENDIENTE';
                    else if (rawSt === 'PENDIENTE_CEO') stateCode = 'PENDIENTE_CEO';
                    else if (rawSt === 'DEVUELTO_CEO') stateCode = 'DEVUELTO_CEO';
                    else if (rawSt === 'RECHAZADO') stateCode = 'RECHAZADO';
                    else if (co.slogan || co.logo || rawSt === 'APROBADO' && (bApp.driveUrl || bApp.expId)) stateCode = 'APROBADO';
                    return { cid, co, bApp, stateCode };
                });
            const brandOrder = { PENDIENTE: 0, PENDIENTE_CEO: 1, DEVUELTO_CEO: 2, RECHAZADO: 3, APROBADO: 4, SIN_PROPUESTA: 5 };
            brandDirEntries.sort((a, b) => (brandOrder[a.stateCode] ?? 9) - (brandOrder[b.stateCode] ?? 9) || String(a.co.name || '').localeCompare(String(b.co.name || '')));
            const cntApproved = brandDirEntries.filter(e => e.stateCode === 'APROBADO').length;
            const cntPendingCeo = brandDirEntries.filter(e => e.stateCode === 'PENDIENTE_CEO').length;
            const cntRejected = brandDirEntries.filter(e => e.stateCode === 'RECHAZADO').length;
            const cntNone = brandDirEntries.filter(e => e.stateCode === 'SIN_PROPUESTA').length;

            if (!onlyPending || pendingBrands.length > 0) {
                brandCustomsHtml = `
            <div class="terminal-border bg-mars-card p-6 mb-6 border-t-4 border-t-mars-magenta">
                <div class="flex justify-between items-center mb-4 border-b border-mars-border pb-2 flex-wrap gap-2">
                    <div>
                        <h3 class="font-orbitron text-mars-magenta text-xs sm:text-sm uppercase tracking-widest flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-4 h-4 shrink-0') : ''}<span>Aduana de Identidad Corporativa (Logos y Eslóganes · DOC_11)</span></h3>
                        <p class="text-xs text-slate-300 uppercase mt-0.5">Auditoría previa, directorio completo de logos/eslóganes y registro oficial.</p>
                    </div>
                    <span class="bg-mars-magenta/10 border border-mars-magenta text-red-300 px-3 py-1 text-xs font-black uppercase">${pendingBrands.length} Pendiente(s)</span>
                </div>
                ${pendingBrands.length > 0 ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    ${pendingBrands.map(cid => {
                        const co = state.data.companies[cid];
                        const bApp = co.brandApproval || {};
                        const pendingLogoSrc = (bApp.pendingLogo && this.getDirectDriveImageUrl)
                            ? this.getDirectDriveImageUrl(bApp.pendingLogo)
                            : bApp.pendingLogo;
                        const logoPreview = pendingLogoSrc ? `<img src="${this.escapeHTML(pendingLogoSrc)}" alt="Logo pendiente" width="64" height="64" onerror="this.onerror=null;this.src='logo.png';" class="w-16 h-16 object-contain border border-mars-border bg-black p-1">` : `<div class="w-16 h-16 border border-mars-border bg-slate-900 flex items-center justify-center text-xs text-slate-300 uppercase text-center">Sin Logo</div>`;
                        const safeBrandDrive = bApp.driveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(bApp.driveUrl) : encodeURI(String(bApp.driveUrl)).replace(/"/g, '&quot;')) : '';
                        const safePendingImg = bApp.pendingLogo
                            ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(bApp.pendingLogo) : (/^https:\/\//i.test(String(bApp.pendingLogo)) ? encodeURI(String(bApp.pendingLogo)).replace(/"/g, '&quot;') : ''))
                            : '';
                        return `
                        <div class="bg-slate-900 border border-mars-magenta/50 p-4 flex flex-col gap-3">
                            <div class="flex justify-between items-start border-b border-slate-800 pb-2 gap-2">
                                <h4 class="font-orbitron text-white font-bold text-xs uppercase break-words">${this.escapeHTML(co.name)} [Clase ${this.escapeHTML(co.classGroup)}]</h4>
                                <span class="text-xs bg-mars-yellow/20 text-mars-yellow px-2 py-0.5 font-bold uppercase shrink-0">Avalado por CEO</span>
                            </div>
                            <div class="flex gap-4 items-center">
                                ${logoPreview}
                                <div class="flex-grow min-w-0">
                                    <p class="text-xs text-slate-300 uppercase font-bold mb-0.5">Enfoque Aeroespacial:</p>
                                    <p class="text-mars-cyan text-xs font-bold mb-1 break-words">${this.escapeHTML(bApp.concept || 'General')}</p>
                                    <span class="text-[10px] text-slate-400 font-mono">${this.escapeHTML(bApp.expId || '')}</span>
                                </div>
                            </div>
                            ${safeBrandDrive ? `
                            <div class="mb-1 flex flex-wrap items-center gap-2">
                                <a href="${safeBrandDrive}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/50">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Abrir Expediente Slogan en Google Drive ↗</span></a>
                                ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(bApp.driveUrl) : ''}
                                ${safePendingImg ? `<a href="${safePendingImg}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-amber-950/40 text-amber-300 border border-amber-500/30 rounded font-mono hover:bg-amber-900/50"><span>↗ Abrir imagen Drive</span></a>` : ''}
                            </div>` : ''}
                            <div>
                                <label for="coord-official-slogan-${this.escapeAttr(cid)}" class="text-xs text-mars-yellow uppercase font-bold block mb-1">Slogan Oficial Aprobado (Extraído del Google Doc):</label>
                                <input type="text" id="coord-official-slogan-${this.escapeAttr(cid)}" placeholder="Escribe el slogan aprobado que se fijará en el HUD..." value="${this.escapeHTML(bApp.pendingSlogan || co.slogan || '')}" class="w-full min-h-[44px] bg-black border border-mars-yellow/50 p-2.5 text-base sm:text-xs text-mars-yellow font-bold uppercase outline-none focus:border-mars-yellow">
                            </div>
                            <div class="flex flex-wrap gap-2 mt-2">
                                <button onclick="ui.resolveBrandApproval('${this.escapeJsArg(cid)}')" class="min-h-[44px] flex-1 bg-mars-green text-black px-3 py-2 font-black uppercase text-xs hover:bg-white transition-colors">Aprobar y Registrar Slogan</button>
                                <button type="button" onclick="ui.modalEditStartupLogo('${this.escapeJsArg(cid)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-900 border border-amber-400 text-amber-300 hover:bg-amber-400 hover:text-black px-3 py-2 font-bold uppercase text-xs transition-colors whitespace-nowrap">${typeof marsIcon === 'function' ? marsIcon('image', 'w-4 h-4 shrink-0') : ''} Logo y Eslogan</button>
                                <button onclick="ui.promptDenyBrand('${this.escapeJsArg(cid)}')" class="min-h-[44px] flex-1 bg-mars-magenta/20 border border-mars-magenta text-red-300 px-3 py-2 font-black uppercase text-xs hover:bg-mars-magenta hover:text-white transition-colors">Rechazar (Feedback)</button>
                            </div>
                        </div>`;
                    }).join('')}
                </div>` : '<p class="text-slate-400 text-xs italic mb-3">No hay propuestas de marca pendientes de revisión en este momento.</p>'}
                ${(!onlyPending && brandDirEntries.length > 0) ? `
                <details class="border border-slate-800 bg-slate-950/70 rounded">
                    <summary class="min-h-[44px] px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-mars-magenta select-none flex-wrap">
                        <span class="inline-flex items-center gap-1 flex-wrap">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4 shrink-0') : ''}<span>Directorio e Histórico de Identidad Corporativa (${brandDirEntries.length}) · ${cntApproved} aprob. · ${cntPendingCeo} esp. CEO · ${cntRejected} rech. · ${cntNone} sin enviar</span></span>
                        <span class="text-red-300 shrink-0">▼ Ver directorio</span>
                    </summary>
                    <div class="overflow-x-auto max-h-80 overflow-y-auto border-t border-slate-800">
                        <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                            <thead class="sticky top-0 z-20 bg-slate-950 text-[10px] font-mono uppercase text-slate-400">
                                <tr>
                                    <th class="p-2.5 sticky top-0 left-0 bg-slate-950 z-30 border-b border-slate-800">Empresa</th>
                                    <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Estado</th>
                                    <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Eslogan</th>
                                    <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Expediente DOC_11</th>
                                    <th class="p-2.5 text-right sticky top-0 bg-slate-950 z-20 border-b border-slate-800">Logo</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${brandDirEntries.map(({ cid, co, bApp, stateCode }) => {
                                    const badgeMap = {
                                        PENDIENTE: `<span class="px-2 py-0.5 border rounded bg-amber-950/80 text-amber-300 border-amber-500/50 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Pend. Coord.</span></span>`,
                                        PENDIENTE_CEO: `<span class="px-2 py-0.5 border rounded bg-yellow-950/70 text-yellow-300 border-yellow-500/40 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('yellow') : ''}<span>Esperando CEO</span></span>`,
                                        DEVUELTO_CEO: '<span class="px-2 py-0.5 border rounded bg-amber-950/60 text-amber-300 border-amber-500/50">↩ Devuelto por CEO</span>',
                                        RECHAZADO: `<span class="px-2 py-0.5 border rounded bg-red-950/80 text-red-300 border-mars-magenta/50 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('x-circle', 'w-4 h-4 shrink-0') : ''}<span>Rechazado</span></span>`,
                                        APROBADO: `<span class="px-2 py-0.5 border rounded bg-emerald-950/80 text-emerald-300 border-emerald-500/50 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Aprobado</span></span>`,
                                        SIN_PROPUESTA: `<span class="px-2 py-0.5 border rounded bg-slate-900 text-slate-400 border-slate-700 inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>Sin propuesta</span></span>`
                                    };
                                    const avatarHtml = typeof this.renderCompanyAvatarHtml === 'function' ? this.renderCompanyAvatarHtml(co, 'sm') : '';
                                    const sloganTxt = co.slogan || bApp.pendingSlogan || '—';
                                    const safeDoc11 = bApp.driveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(bApp.driveUrl) : encodeURI(String(bApp.driveUrl)).replace(/"/g, '&quot;')) : '';
                                    return `
                                    <tr class="border-b border-slate-800/70 hover:bg-slate-900/50">
                                        <td class="p-2.5 sticky left-0 bg-slate-950 z-10">
                                            <div class="flex items-center gap-2">
                                                ${avatarHtml}
                                                <span class="font-bold text-white">${this.escapeHTML(co.name)}</span>
                                                <span class="text-[10px] text-slate-400 font-mono">[${this.escapeHTML(co.classGroup || 'A')}]</span>
                                            </div>
                                        </td>
                                        <td class="p-2.5 font-mono text-[10px]">${badgeMap[stateCode] || stateCode}</td>
                                        <td class="p-2.5 text-mars-yellow max-w-[220px] truncate" title="${this.escapeAttr(sloganTxt)}">${this.escapeHTML(sloganTxt)}</td>
                                        <td class="p-2.5">
                                            ${safeDoc11 ? `<div class="flex items-center gap-1.5"><a href="${safeDoc11}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-cyan-950/40 text-cyan-300 border border-cyan-500/40 rounded font-mono hover:bg-cyan-900/50">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} DOC_11 ↗</a>${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(bApp.driveUrl) : ''}</div>` : '<span class="text-slate-500 italic">--</span>'}
                                        </td>
                                        <td class="p-2.5 text-right">
                                            <button type="button" onclick="ui.modalEditStartupLogo('${this.escapeJsArg(cid)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-slate-900 border border-amber-400/70 text-amber-300 hover:bg-amber-400 hover:text-black text-[11px] font-bold uppercase transition-colors whitespace-nowrap">${typeof marsIcon === 'function' ? marsIcon('image', 'w-4 h-4 shrink-0') : ''} Logo y Eslogan</button>
                                        </td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </details>` : ''}
            </div>`;
            }

            b2bCustomsHtml = `
            <div class="terminal-border bg-mars-card p-6 mb-8 border-t-4 border-t-mars-yellow">
                <div class="flex justify-between items-center mb-4 border-b border-mars-border pb-2 flex-wrap gap-2">
                    <div>
                        <h3 class="font-orbitron text-mars-yellow text-xs sm:text-sm uppercase tracking-widest flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('shield-check', 'w-4 h-4 shrink-0') : ''}<span>Aduana Aeroespacial B2B (Control de Traspasos)</span></h3>
                        <p class="text-xs text-slate-300 uppercase mt-0.5">Autoriza o deniega las compraventas de segunda mano.</p>
                    </div>
                    <span class="bg-mars-yellow/10 border border-mars-yellow text-mars-yellow px-3 py-1 text-xs font-black uppercase">${pendingB2B.length} Pendiente(s)</span>
                </div>
                <div class="space-y-3">
                    ${pendingB2B.map(c => `
                    <div class="bg-slate-900 border border-mars-yellow/60 p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs">
                        <div class="flex-grow min-w-0">
                            <div class="flex items-center gap-2 mb-1">
                                <span class="font-mono text-slate-300 font-bold">${this.escapeHTML(c.id)}</span>
                                <span class="text-slate-500">|</span>
                                <span class="text-slate-300">${this.escapeHTML(c.date)}</span>
                            </div>
                            <div class="flex items-center gap-2 flex-wrap mb-1">
                                <p class="text-white font-bold text-xs uppercase break-words">${this.escapeHTML(c.itemName)} (x${c.qty || 1})</p>
                                ${typeof this.renderB2BFairPriceBadge === 'function' ? this.renderB2BFairPriceBadge(c.itemName, c.itemId, c.price, c.qty) : ''}
                            </div>
                            <p class="text-slate-200 uppercase text-xs break-words">
                                Vendedor: <strong class="text-mars-cyan">${this.escapeHTML(c.sellerName)}</strong> ➔ Comprador: <strong class="text-mars-yellow">${this.escapeHTML(c.buyerName)}</strong>
                            </p>
                            ${(() => {
                                const sellReason = c.sellReason || (state.data.b2bMarket || []).find(o => o && o.id === c.offerId)?.sellReason || '';
                                return sellReason ? `<p class="text-[11px] text-slate-300 font-sans mt-1">Motivo vendedor: <em>${this.escapeHTML(sellReason)}</em></p>` : '';
                            })()}
                            <div class="mt-2 flex flex-wrap gap-2">
                                ${c.buyerDriveUrl ? `
                                    <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(c.buyerDriveUrl) : encodeURI(c.buyerDriveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/50">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>DOC_9 Adquisición (Comprador) ↗</span></a>
                                    ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(c.buyerDriveUrl) : ''}
                                ` : ''}
                                ${(() => {
                                    const sellerDriveUrl = c.driveUrl || (state.data.b2bMarket || []).find(o => o && o.id === c.offerId)?.driveUrl || '';
                                    if (!sellerDriveUrl) return '';
                                    return `
                                    <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(sellerDriveUrl) : encodeURI(sellerDriveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-amber-950/40 text-amber-300 border border-amber-500/30 rounded font-mono hover:bg-amber-900/50">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Memoria Venta (Vendedor) ↗</span></a>
                                    ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(sellerDriveUrl) : ''}`;
                                })()}
                            </div>
                        </div>
                        <div class="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end shrink-0 border-t sm:border-t-0 border-slate-800 pt-2 sm:pt-0">
                            <span class="text-mars-green font-mono font-black text-base">${Number(c.price).toFixed(2)} €v</span>
                            <div class="flex gap-2">
                                <button onclick="ui.resolveB2BContract('${this.escapeJsArg(c.id)}', true)" class="min-h-[44px] bg-mars-green text-black px-4 py-2 font-black uppercase text-xs hover:bg-white transition-colors">Aprobar</button>
                                <button onclick="ui.modalDenyB2B('${this.escapeJsArg(c.id)}')" class="min-h-[44px] bg-mars-magenta/20 border border-mars-magenta text-red-300 px-3 py-2 font-black uppercase text-xs hover:bg-mars-magenta hover:text-white transition-colors">Rechazar</button>
                            </div>
                        </div>
                    </div>`).join('') || '<p class="text-slate-300 text-xs italic">No hay contratos B2B retenidos en la Aduana en este momento.</p>'}
                </div>
                ${(!onlyPending && resolvedB2B.length > 0) ? `
                <details class="mt-4 border border-slate-800 bg-slate-950/70 rounded">
                    <summary class="min-h-[44px] px-3 py-2.5 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-mars-yellow select-none">
                        <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('folder', 'w-4 h-4 shrink-0') : ''}<span>Histórico de Traspasos B2B Resueltos (${resolvedB2B.length})</span></span>
                        <span class="text-mars-yellow shrink-0">▼ Ver histórico</span>
                    </summary>
                    <div class="overflow-x-auto max-h-72 overflow-y-auto border-t border-slate-800">
                        <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                            <thead class="sticky top-0 z-20 bg-slate-950 text-[10px] font-mono uppercase text-slate-400">
                                <tr><th class="p-2.5 border-b border-slate-800">Fecha</th><th class="p-2.5 border-b border-slate-800">Pieza</th><th class="p-2.5 border-b border-slate-800">Vendedor ➔ Comprador</th><th class="p-2.5 border-b border-slate-800">Importe</th><th class="p-2.5 border-b border-slate-800">Estado</th><th class="p-2.5 border-b border-slate-800">Documentos</th></tr>
                            </thead>
                            <tbody>
                                ${resolvedB2B.map(c => {
                                    const st = String(c.status || '').toUpperCase();
                                    const stCls = (st === 'APROBADO' || st === 'CONTRATO_VALIDADO')
                                        ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50'
                                        : 'bg-red-950/70 text-red-300 border-mars-magenta/50';
                                    const sUrl = c.driveUrl || (state.data.b2bMarket || []).find(o => o && o.id === c.offerId)?.driveUrl || '';
                                    const bSafe = c.buyerDriveUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(c.buyerDriveUrl) : encodeURI(c.buyerDriveUrl).replace(/"/g, '&quot;')) : '';
                                    const sSafe = sUrl ? (this.sanitizeDriveUrl ? this.sanitizeDriveUrl(sUrl) : encodeURI(sUrl).replace(/"/g, '&quot;')) : '';
                                    return `<tr class="border-b border-slate-800/70">
                                        <td class="p-2.5 font-mono text-slate-400">${this.escapeHTML(c.date || '--')}</td>
                                        <td class="p-2.5 font-bold text-white">${this.escapeHTML(c.itemName || '')} (x${c.qty || 1})</td>
                                        <td class="p-2.5 text-slate-200">${this.escapeHTML(c.sellerName || '')} ➔ ${this.escapeHTML(c.buyerName || '')}</td>
                                        <td class="p-2.5 font-mono text-mars-green">${Number(c.price || 0).toFixed(2)} €v</td>
                                        <td class="p-2.5 font-mono text-[10px]">
                                            <span class="px-2 py-0.5 border rounded ${stCls}">${this.escapeHTML(st)}</span>
                                            ${(st === 'RECHAZADO' && c.rejectionReason) ? `<span class="block text-[10px] text-red-300 font-sans mt-1 whitespace-normal max-w-[220px]">${this.escapeHTML(c.rejectionReason)}</span>` : ''}
                                        </td>
                                        <td class="p-2.5"><div class="flex items-center gap-1.5">${bSafe ? `<a href="${bSafe}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-cyan-950/40 text-cyan-300 border border-cyan-500/40 rounded font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} DOC_9 ↗</a>` : ''}${sSafe ? `<a href="${sSafe}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-amber-950/40 text-amber-300 border border-amber-500/40 rounded font-mono">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} Venta ↗</a>` : ''}</div></td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </details>` : ''}
            </div>`;
        }

        const topAduanasHtml = `
        ${incidentsHtml}
        ${auxDashHtml}
        ${customDashHtml}
        ${nameCustomsHtml}
        ${isCoord ? brandCustomsHtml : ''}
        ${(pendingB2B.length > 0 || (!onlyPending && resolvedB2B.length > 0)) ? b2bCustomsHtml : ''}
        `;

        return topAduanasHtml;
    },

    renderAdminFinance() {
        if (!this.checkCoordinatorAccess()) return '<div class="p-4 text-xs text-red-300">Acceso restringido a Coordinación.</div>';
        const activeFilter = this.currentClassFilter || 'ALL';
        const isCoord = true;
        const canSponsor = state.data.config.teachers[state.user.role]?.canSponsor === true;

        let globalReal = 0;
        let filteredReal = 0;
        for (let c in state.data.companies) {
            const co = state.data.companies[c];
            if (!co) continue;
            co.realCosts = co.realCosts || [];
            const r = this.getCompanyPhysicalSpendEur(co);
            const isTestCo = Boolean(co.isTestCompany || (co.classGroup || 'A') === 'TEST');
            if (!isTestCo) globalReal += r;
            if (activeFilter === 'ALL') {
                if (!isTestCo) filteredReal += r;
            } else if ((co.classGroup || 'A') === activeFilter) {
                filteredReal += r;
            }
        }

        return `
        <div class="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-6">
            <div class="lg:col-span-1 terminal-border bg-mars-card p-6 text-center border-t-4 border-t-mars-magenta flex flex-col justify-center">
                <h3 class="font-orbitron text-mars-magenta text-xs mb-4 uppercase tracking-widest">Inversión FÍSICA ${activeFilter === 'ALL' ? 'GLOBAL' : 'CLASE ' + activeFilter}</h3>
                <p class="text-5xl font-orbitron text-white mb-2 tracking-tighter tabular-nums">${(activeFilter === 'ALL' ? globalReal : filteredReal).toFixed(2)} €</p>
                <p class="text-xs text-slate-300 uppercase font-bold">${activeFilter === 'ALL' ? 'Impacto real Clases A–F (TEST excluida)' : 'Impacto real en Clase ' + activeFilter}</p>
                <button type="button" onclick="ui.modalRealCostsStudy()" class="mt-4 min-h-[44px] px-3 py-2 bg-mars-magenta/20 border border-mars-magenta text-mars-magenta hover:bg-mars-magenta hover:text-white font-bold uppercase text-xs rounded transition-colors inline-flex items-center justify-center gap-1.5 shadow-sm">
                    ${typeof marsIcon === 'function' ? marsIcon('shopping-cart', 'w-4 h-4 shrink-0') : ''}<span>Estudio Precios € / CSV</span>
                </button>
            </div>
            <div class="lg:col-span-3 terminal-border bg-mars-card p-4 sm:p-6 w-full overflow-hidden border-t-4 border-t-mars-cyan">
                <div class="flex justify-between items-center mb-4 flex-wrap gap-2">
                    <h3 class="font-orbitron text-mars-cyan text-xs uppercase tracking-widest">Control Financiero, Patrocinios & Sanciones AEE</h3>
                    <span class="text-xs text-slate-300 uppercase sm:hidden">Desliza ➔</span>
                </div>
                <div class="overflow-x-auto max-h-[65dvh] sm:max-h-[600px] overflow-y-auto w-full">
                    <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                        <thead class="text-slate-300 uppercase sticky top-0 bg-slate-950 z-20 shadow-sm">
                            <tr>
                                <th class="py-3 pr-2.5 sm:pr-4 sticky top-0 left-0 bg-slate-950 z-30 border-b border-mars-border">Empresa</th>
                                <th class="pr-2.5 sm:pr-4 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Bal(€v)</th>
                                <th class="pr-2.5 sm:pr-4 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Gasto(€v)</th>
                                <th class="pr-2.5 sm:pr-4 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Físico(€)</th>
                                <th class="pr-2.5 sm:pr-4 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Patrocinio Fase I</th>
                                <th class="pr-2.5 sm:pr-4 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Radar Misión</th>
                                <th class="pr-2.5 sm:pr-4 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Acción</th>
                                <th class="sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Sanciones AEE</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${(() => {
                                const companyIds = Object.keys(state.data.companies)
                                    .filter(cid => this.matchesClassFilter(state.data.companies[cid], activeFilter));
                                
                                if (companyIds.length === 0) {
                                    return `<tr><td colspan="8" class="text-center py-6 text-slate-400 text-xs font-mono">No hay empresas registradas en esta clase o filtro</td></tr>`;
                                }

                                return companyIds.map(cid => {
                                    const c = state.data.companies[cid];
                                    c.realCosts = c.realCosts || []; 
                                    c.ledger = c.ledger || []; 
                                    
                                    const r = this.getCompanyPhysicalSpendEur(c);
                                    const opCosts = state.getCompanyOperatingCosts ? state.getCompanyOperatingCosts(c) : { gross: (state.getCleanLedger ? state.getCleanLedger(c) : c.ledger).filter(l => l.delta < 0).reduce((s, l) => s + Math.abs(Number(l.delta)||0), 0), sponsorReduction: 0, net: (state.getCleanLedger ? state.getCleanLedger(c) : c.ledger).filter(l => l.delta < 0).reduce((s, l) => s + Math.abs(Number(l.delta)||0), 0) };
                                    
                                    const tierStyles = {
                                        'ORO': 'style="color: var(--mars-tier-oro-fg, #FFD700) !important; border: 1.5px solid var(--mars-tier-oro-bd, #FFD700) !important; background-color: var(--mars-tier-oro-bg, rgba(255, 215, 0, 0.15)) !important;"',
                                        'PLATA': 'style="color: var(--mars-tier-plata-fg, #E2E8F0) !important; border: 1.5px solid var(--mars-tier-plata-bd, #E2E8F0) !important; background-color: var(--mars-tier-plata-bg, rgba(226, 232, 240, 0.15)) !important;"',
                                        'BRONCE': 'style="color: var(--mars-tier-bronce-fg, #CD7F32) !important; border: 1.5px solid var(--mars-tier-bronce-bd, #CD7F32) !important; background-color: var(--mars-tier-bronce-bg, rgba(205, 127, 50, 0.15)) !important;"',
                                        'COBRE': 'style="color: var(--mars-tier-cobre-fg, #E04F33) !important; border: 1.5px solid var(--mars-tier-cobre-bd, #E04F33) !important; background-color: var(--mars-tier-cobre-bg, rgba(224, 79, 51, 0.15)) !important;"',
                                        'COLABORADOR': 'style="color: var(--mars-tier-colab-fg, #00F0FF) !important; border: 1.5px solid var(--mars-tier-colab-bd, #00F0FF) !important; background-color: var(--mars-tier-colab-bg, rgba(0, 240, 255, 0.15)) !important;"'
                                    };
                                    const cl = tierStyles[c.sponsorAwarded] || 'class="text-slate-300 border border-slate-700 bg-slate-900"';

                                    let sponsorHtml = '';
                                    if(canSponsor) {
                                        sponsorHtml = `<button onclick="ui.modalAssignSponsor('${this.escapeJsArg(cid)}')" ${cl} class="min-h-[44px] px-3 py-1.5 font-bold text-xs uppercase hover:bg-white hover:text-black transition-all whitespace-nowrap rounded">${c.sponsorAwarded ? `[${this.escapeHTML(c.sponsorAwarded)}] Editar` : 'Asignar Patrocinio'}</button>`;
                                    } else {
                                        if(c.sponsorAwarded) {
                                            let spName = c.sponsorData?.name ? ` - ${this.escapeHTML(c.sponsorData.name)}` : '';
                                            let spLogo = c.sponsorData?.logo ? `<img src="${this.escapeHTML(c.sponsorData.logo)}" alt="Logo patrocinador" width="16" height="16" class="h-4 inline-block ml-2 rounded-sm object-contain bg-black/50 p-0.5">` : '';
                                            sponsorHtml = `<span ${cl} class="font-bold text-xs uppercase px-2 py-1 flex items-center w-max gap-1 rounded">[PATROCINIO: ${this.escapeHTML(c.sponsorAwarded)}${spName}]${spLogo}</span>`;
                                        } else {
                                            sponsorHtml = `<span class="text-slate-300 font-bold text-xs uppercase border border-slate-700 px-2 py-1 bg-slate-900 block w-max rounded">[SIN PATROCINIO]</span>`;
                                        }
                                    }

                                    const aesaBadge = (c.launchLicense && (c.launchLicense.status === 'APROBADA' || c.launchLicense.status === 'APROBADA_DOCENTE'))
                                        ? `<button type="button" onclick="ui.exportAesaLicensePDF('${this.escapeJsArg(cid)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-emerald-950 hover:bg-emerald-500 text-emerald-300 hover:text-black border border-emerald-500/50 px-2.5 py-1 rounded text-[10px] font-mono font-bold whitespace-nowrap transition-colors" title="Descargar Certificado PDF Licencia AESA">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''} AESA PDF</button>`
                                        : ((c.launchLicense && c.launchLicense.status === 'PENDIENTE_DOCENTE')
                                            ? `<span class="bg-amber-950 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 rounded text-[10px] font-mono whitespace-nowrap inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>AESA Pend.</span></span>`
                                            : `<span class="text-slate-400 text-[10px] font-mono whitespace-nowrap inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Sin AESA</span></span>`);

                                    const hasB2B = (state.data.b2bContracts || []).some(ctr => (ctr.buyerId === cid || ctr.sellerId === cid || ctr.buyerCoId === cid || ctr.sellerCoId === cid) && (ctr.status === 'APROBADO' || ctr.status === 'CONTRATO_VALIDADO'));
                                    const b2bBadge = hasB2B
                                        ? `<span class="bg-cyan-950 text-cyan-300 border border-cyan-500/40 px-1.5 py-0.5 rounded text-[10px] font-mono whitespace-nowrap inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('handshake', 'w-4 h-4 shrink-0') : ''}<span>B2B</span></span>`
                                        : '';

                                    const delivsCount = Object.values(c.deliverables || {}).filter(item => item && (item.status === 'DELIVERED_TO_TEACHER' || (typeof item === 'string' && item.length > 0))).length;
                                    const totalDefsCount = (typeof DELIVERABLES_DEF !== 'undefined' && Array.isArray(DELIVERABLES_DEF)) ? DELIVERABLES_DEF.length : 24;
                                    const delivsBadge = `<span class="bg-slate-800 text-slate-200 border border-slate-700 px-1.5 py-0.5 rounded text-[10px] font-mono whitespace-nowrap inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>${delivsCount}/${totalDefsCount}</span></span>`;

                                    const critBadge = Number(c.balance) < 300
                                        ? `<span class="bg-red-950 text-red-400 border border-red-500/50 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold whitespace-nowrap inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>&lt;300€v</span></span>`
                                        : '';

                                    const phaseClock = this.getPhaseClockMetrics ? this.getPhaseClockMetrics(c) : { isOverdue: false, isTeacherBottleneck: false };
                                    const bottleneckBadge = phaseClock.isOverdue
                                        ? `<span class="bg-red-950/70 text-red-300 border border-red-500/70 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold whitespace-nowrap inline-flex items-center gap-1" title="Plazo vencido en Fase ${this.escapeHTML(phaseClock.phaseInfo.key)}: ${phaseClock.overdueCount} entrega(s) fuera de plazo">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Retraso</span></span>`
                                        : (phaseClock.isTeacherBottleneck
                                            ? `<span class="bg-amber-950/60 text-amber-300 border border-amber-500/70 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold whitespace-nowrap inline-flex items-center gap-1" title="Fase ${this.escapeHTML(phaseClock.phaseInfo.key)}: ${phaseClock.phaseDeliveredCount}/${phaseClock.phaseTotalCount} entregas a ${phaseClock.daysRemaining}d del cierre">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Cierra en ${phaseClock.daysRemaining}d</span></span>`
                                            : '');

                                    return `
                                    <tr class="border-b border-mars-border/30 hover:bg-slate-900/50">
                                        <td class="py-3 font-orbitron text-white font-bold pr-2.5 sm:pr-4 sticky left-0 bg-slate-950 z-10">
                                            <div class="flex items-center gap-1.5 sm:gap-2">
                                            <button onclick="ui.showCompanyLogins('${this.escapeJsArg(cid)}')" class="min-h-[44px] text-mars-cyan hover:text-white transition-colors underline decoration-mars-cyan/50 decoration-dashed underline-offset-4 max-w-[130px] sm:max-w-[240px] truncate inline-flex items-center" title="${this.escapeHTML(c.name)}">${this.escapeHTML(c.name)} [${this.escapeHTML(c.classGroup||'A')}]</button>
                                            ${isCoord ? `<button onclick="ui.promptRenameStartup('${this.escapeJsArg(cid)}')" aria-label="Renombrar Denominación Social" title="Renombrar Denominación Social" class="min-h-[44px] min-w-[44px] bg-slate-800 text-slate-200 px-2 py-1 text-xs hover:bg-mars-yellow hover:text-black transition-colors rounded-sm flex items-center justify-center shrink-0">${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''}</button>` : ''}
                                            </div>
                                        </td>
                                        <td class="py-3 font-mono tabular-nums pr-2.5 sm:pr-4"><span class="text-mars-green font-bold">${Number(c.balance || 0).toFixed(0)} €v</span></td>
                                        <td class="py-3 font-mono tabular-nums pr-2.5 sm:pr-4">
                                            <button onclick="ui.modalVirtualSpend('${this.escapeJsArg(cid)}')" class="min-h-[44px] text-left text-mars-cyan hover:text-white transition-colors underline decoration-mars-cyan/50 decoration-dashed underline-offset-4 inline-flex flex-col justify-center" title="Ver desglose detallado">
                                                <span class="font-bold">${opCosts.net.toFixed(2)} €v</span>
                                                ${opCosts.sponsorReduction > 0 ? `<span class="text-[10px] text-mars-yellow">(Bruto: ${opCosts.gross.toFixed(0)} | -${opCosts.sponsorReduction.toFixed(0)} €v)</span>` : ''}
                                            </button>
                                        </td>
                                        <td class="py-3 font-mono tabular-nums pr-2.5 sm:pr-4">
                                            <button onclick="ui.modalRealSpend('${this.escapeJsArg(cid)}')" class="min-h-[44px] text-left text-mars-magenta hover:text-white transition-colors underline decoration-mars-magenta/50 decoration-dashed underline-offset-4 inline-flex items-center gap-1.5 font-bold" title="Auditar compras físicas y tickets">
                                                <span>${r.toFixed(2)} €</span>
                                                ${r > 25 ? `<span class="bg-amber-950/90 text-amber-300 border border-amber-500/60 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold whitespace-nowrap no-underline inline-flex items-center gap-1" title="Supera el umbral de gasto real familiar (25 €)">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>&gt;25€</span></span>` : ''}
                                                ${typeof marsIcon === 'function' ? marsIcon('search', 'w-4 h-4 shrink-0 text-slate-400') : ''}
                                            </button>
                                        </td>
                                        <td class="py-3 pr-2.5 sm:pr-4">${sponsorHtml}</td>
                                        <td class="py-3 pr-2.5 sm:pr-4">
                                            <div class="flex items-center gap-1.5 flex-wrap">
                                                ${aesaBadge}
                                                ${b2bBadge}
                                                ${delivsBadge}
                                                ${critBadge}
                                                ${bottleneckBadge}
                                            </div>
                                        </td>
                                        <td class="py-3 pr-2.5 sm:pr-4">
                                            <button onclick="ui.goToCompanyEval('${this.escapeJsArg(cid)}')" class="min-h-[44px] px-2.5 py-1 bg-mars-cyan text-black font-bold uppercase text-[11px] hover:bg-white transition-colors flex items-center gap-1 shadow-sm whitespace-nowrap" title="Ir a calificar y revisar entregables de ${this.escapeHTML(c.name)}">
                                                ${typeof marsIcon === 'function' ? marsIcon('file-edit', 'w-4 h-4 shrink-0') : ''}<span>Evaluar</span>
                                            </button>
                                        </td>
                                        <td class="py-3">
                                            <button onclick="ui.modalAEEFine('${this.escapeJsArg(cid)}')" class="min-h-[44px] bg-red-900/30 border border-red-500 text-red-400 px-3 py-1.5 font-bold text-xs uppercase hover:bg-red-500 hover:text-white transition-all shadow-[0_0_5px_red] whitespace-nowrap">Expediente Sancionador</button>
                                        </td>
                                    </tr>`;
                                }).join('');
                            })()}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>`;
    },

    renderAdminStartups() {
        const isCoord = state.user.role.startsWith('COORD');
        if (isCoord && !state._adminCredentialsFetched && !this._fetchingCredentials && typeof state.fetchAdminCredentials === 'function') {
            this._fetchingCredentials = true;
            state.fetchAdminCredentials().then(ok => {
                this._fetchingCredentials = false;
                if (ok && (typeof ui !== 'undefined' && (ui.adminTab === 'startups' || ui.currentSubTab === 'startups'))) {
                    const subContainer = document.getElementById('admin-subtab-container');
                    if (subContainer) subContainer.innerHTML = this.renderAdminStartups();
                }
            }).catch(() => {
                this._fetchingCredentials = false;
            });
        }
        const activeFilterSt = this.currentClassFilter || 'ALL';
        const currentKeychainClass = activeFilterSt;
        const keychainScopeLabel = currentKeychainClass === 'ALL' ? 'Todas A–F' : (currentKeychainClass === 'TEST' ? 'TEST' : `Clase ${currentKeychainClass}`);
        
        const pendingAuxCoIds = Object.keys(state.data.companies).filter(cid => {
            const co = state.data.companies[cid];
            if (!co || !co.auxRoleRequest || co.auxRoleRequest.status !== 'PENDIENTE') return false;
            return this.matchesClassFilter(co, activeFilterSt);
        });

        let auxRequestsHtml = '';
        if (isCoord && pendingAuxCoIds.length > 0) {
            auxRequestsHtml = `
            <div class="terminal-border bg-emerald-950/40 border border-mars-green/50 p-3.5 mb-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs">
                <div class="flex items-center gap-2">
                    ${typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0 text-mars-green') : ''}
                    <span class="text-slate-100 font-sans">Hay <strong class="text-mars-green">${pendingAuxCoIds.length} solicitud(es) de alta de Socio Auxiliar</strong> pendientes de revisar y asignar PIN.</span>
                </div>
                <button type="button" onclick="ui.navigateAdmin('dash', { dashFilter: 'b2b' })" class="min-h-[44px] shrink-0 inline-flex items-center justify-center gap-1.5 bg-mars-green text-black px-4 py-2 font-black uppercase text-xs hover:bg-white transition-colors rounded-sm">
                    ${typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : ''}<span>Revisar en Aduana ➔</span>
                </button>
            </div>`;
        }

        let coordSettingsHtml = '';
        if (isCoord) {
            const teacherPins = Object.keys(state.data.config.teachers || {}).map(tk => {
                const t = state.data.config.teachers[tk];
                return `
                <div class="bg-slate-900 border border-slate-800 p-3 flex justify-between items-center gap-2">
                    <div>
                        <span class="text-xs text-mars-cyan font-bold uppercase block">${this.escapeHTML(tk)}</span>
                        <label for="teacher-pin-${this.escapeHTML(tk)}" class="text-xs text-white font-bold uppercase">${this.escapeHTML(t.name)}</label>
                    </div>
                    <input type="${this.pinsVisible ? 'text' : 'password'}" id="teacher-pin-${this.escapeHTML(tk)}" value="${this.escapeHTML(t.pin)}" maxlength="4" onchange="ui.updateTeacherPin('${this.escapeJsArg(tk)}', this.value)" class="min-h-[44px] w-20 bg-black border border-mars-cyan text-center text-mars-cyan font-mono font-bold text-base sm:text-xs p-1.5">
                </div>`;
            }).join('');

            coordSettingsHtml = `
            <div class="terminal-border bg-mars-card p-6 mt-6 border-t-4 border-t-mars-cyan">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 border-b border-mars-border pb-2 gap-2">
                    <div>
                        <h3 class="font-orbitron text-mars-cyan text-xs sm:text-sm uppercase tracking-widest font-bold flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Credenciales del Claustro Docente</span></h3>
                        <p class="text-xs text-slate-400 uppercase mt-0.5">Gestión desacoplada y persistencia atómica en servidor CDMON.</p>
                    </div>
                    ${isCoord ? `<button onclick="ui.exportTeacherBadgesPDF()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-[#00F0FF] text-black px-4 py-1.5 text-xs font-black uppercase hover:bg-white transition-colors shrink-0">[${typeof marsIcon === 'function' ? marsIcon('user-check', 'w-4 h-4 shrink-0') : ''} Credenciales Claustro PDF]</button>` : ''}
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    ${teacherPins}
                </div>
            </div>`;
        }

        return `
        ${auxRequestsHtml}
        <details class="terminal-border bg-mars-card border-t-4 border-t-mars-cyan mb-6">
            <summary class="cursor-pointer p-4 sm:p-5 flex items-center justify-between gap-2 hover:bg-slate-900/60 transition-colors select-none">
                <span class="font-orbitron text-mars-cyan text-xs uppercase tracking-widest font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('rocket', 'w-4 h-4 shrink-0') : ''}<span>+ Registrar Nueva Startup (2400 €v)</span></span>
                <span class="text-[11px] font-mono text-slate-300">Desplegar formulario ▼</span>
            </summary>
            <div class="p-5 pt-2 border-t border-mars-border/40 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                <div>
                    <label for="new-co-name" class="text-xs text-slate-300 uppercase font-bold block mb-1">Nombre Corporativo</label>
                    <input type="text" id="new-co-name" class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-3 text-base sm:text-xs text-white outline-none focus:border-mars-cyan" placeholder="Nombre Corporativo">
                </div>
                <div>
                    <label for="new-co-cap" class="text-xs text-slate-300 uppercase font-bold block mb-1">Capital Inicial (€v)</label>
                    <input type="number" id="new-co-cap" class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-3 text-base sm:text-xs text-white outline-none focus:border-mars-cyan" placeholder="Capital (€v)" value="2400">
                </div>
                <div>
                    <label for="new-co-class" class="text-xs text-slate-300 uppercase font-bold block mb-1">Grupo de Clase</label>
                    <select id="new-co-class" class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-3 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                        ${['A','B','C','D','E','F'].map(c => `<option value="${c}">Clase ${c}</option>`).join('')}
                    </select>
                </div>
                <button onclick="ui.createStartup()" class="min-h-[44px] w-full bg-mars-cyan text-black font-black py-3 text-xs uppercase tracking-widest hover:shadow-[0_0_10px_#00f0ff] transition-shadow">Registrar (2400 €v)</button>
            </div>
        </details>
        <div class="terminal-border bg-mars-card p-5 sm:p-6 w-full border-t-4 border-t-mars-yellow">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-2">
                <div>
                    <h3 class="font-orbitron text-mars-yellow text-xs uppercase tracking-widest flex items-center gap-2">${typeof marsIcon === 'function' ? marsIcon('key', 'w-4 h-4 shrink-0') : ''}<span>Llavero Maestro: Códigos de Empresa y PINs</span></h3>
                    <p class="text-xs text-slate-300 uppercase mt-0.5">Credenciales desencriptadas para soporte directo al alumnado en el aula.</p>
                </div>
                <div class="flex items-center gap-2 flex-wrap">
                    ${isCoord ? `<button id="toggle-pins-btn" onclick="ui.togglePinsVisibility()" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-800 border border-mars-cyan text-mars-cyan px-4 py-2 text-xs font-black uppercase hover:bg-mars-cyan hover:text-black transition-colors shrink-0">${this.pinsVisible ? `[ ${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Ocultar PINs ]` : `[ ${typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : ''} Revelar PINs ]`}</button>` : ''}
                    ${isCoord ? `<button onclick="ui.promptRegenerateAllStartupsPins('${this.escapeJsArg(currentKeychainClass)}')" id="btn-regen-all-pins" title="Asignar nuevos PINs aleatorios a las empresas del filtro (${this.escapeHTML(keychainScopeLabel)})" class="min-h-[44px] bg-amber-400 text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-colors shrink-0 flex items-center gap-1 shadow-[0_0_10px_rgba(251,191,36,0.2)]">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} PINs Aleatorios (${this.escapeHTML(keychainScopeLabel)})</button>` : ''}
                    ${isCoord ? `<button onclick="ui.generateClassCredentialCards('${this.escapeJsArg(currentKeychainClass)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan/20 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black px-4 py-2 text-xs font-black uppercase transition-colors shrink-0">[${typeof marsIcon === 'function' ? marsIcon('user-check', 'w-4 h-4 shrink-0') : ''} CREDENCIALES ${this.escapeHTML(keychainScopeLabel.toUpperCase())} (PDF)]</button>` : ''}
                    ${isCoord ? `<button onclick="ui.exportCredentialsCSV('${this.escapeJsArg(currentKeychainClass)}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-yellow text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-colors shrink-0">[${typeof marsIcon === 'function' ? marsIcon('download', 'w-4 h-4 shrink-0') : ''} Exportar CSV (${this.escapeHTML(keychainScopeLabel)})]</button>` : ''}
                </div>
            </div>
            <div class="sticky sticky-below-hud z-20 bg-mars-card py-2 flex flex-wrap items-center justify-between gap-2 mb-2">
                <span class="text-xs font-mono text-slate-300 uppercase">Mostrando: <strong class="text-mars-yellow">${this.escapeHTML(keychainScopeLabel)}</strong></span>
                <input aria-label="Buscar empresa o código en el llavero" type="search" id="admin-keychain-search" oninput="ui.filterKeychainRows(this.value)" placeholder="🔍 Buscar empresa o código..." class="min-h-[44px] lg:min-h-[38px] w-full sm:w-64 bg-slate-900 border border-slate-700 px-3 py-1.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan font-mono">
            </div>
            <p class="sm:hidden text-[11px] font-mono text-slate-400 mb-1">↔ Desliza horizontalmente para ver todos los PINs</p>
            <div class="overflow-x-auto w-full max-h-[65dvh] sm:max-h-[580px] overflow-y-auto border border-mars-border/40">
                <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                    <thead class="text-slate-300 uppercase sticky top-0 bg-slate-950 z-20 shadow-sm">
                        <tr>
                            <th class="py-2 pr-3 sticky top-0 left-0 bg-slate-950 z-30 border-b border-mars-border">Empresa</th>
                            <th class="pr-2 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Clase</th>
                            <th class="pr-3 text-mars-yellow sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Código Empresa</th>
                            <th class="pr-2 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">CEO</th>
                            <th class="pr-2 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">TEC</th>
                            <th class="pr-2 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">FIN</th>
                            <th class="pr-2 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">MKT</th>
                            <th class="pr-2 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">OP_IA</th>
                            <th class="pr-3 text-mars-green sticky top-0 bg-slate-950 z-20 border-b border-mars-border">AUX (DPTO)</th>
                            <th class="sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Acción</th>
                        </tr>
                    </thead>
                    <tbody id="admin-keychain-tbody">
                            ${Object.keys(state.data.companies)
                                .filter(cid => this.matchesClassFilter(state.data.companies[cid], currentKeychainClass))
                                .map(cid => {
                                const co = state.data.companies[cid];
                                const coCode = state.getCompanyCode(co);
                                const auxPin = state.getRolePin(co, 'AUXILIAR');
                                const auxDept = co.auxRoleDept || '--';
                                const isRowPinsVisible = Boolean(this.pinsVisible || (this.revealedPinCompanyIds && this.revealedPinCompanyIds[cid]));
                                return `
                                <tr data-cid="${this.escapeHTML(cid)}" class="border-b border-mars-border/30 hover:bg-slate-900/50">
                                    <td class="py-3 font-orbitron text-white font-bold pr-3 sticky left-0 bg-slate-950 z-10">
                                        <div class="flex flex-col items-start gap-0.5">
                                            <button onclick="ui.showCompanyLogins('${this.escapeJsArg(cid)}')" class="min-h-[44px] text-mars-cyan hover:text-white transition-colors underline decoration-mars-cyan/50 decoration-dashed underline-offset-4 max-w-[135px] sm:max-w-[200px] truncate inline-flex items-center" title="${this.escapeHTML(co.name)}">${this.escapeHTML(co.name)}</button>
                                            ${(co.isTestCompany || co.classGroup === 'TEST') ? (co.unlockAllContracts === true
                                                ? `<span class="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/60 text-amber-300 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('unlock', 'w-4 h-4 shrink-0') : ''}<span>Modo Sandbox Libre</span></span>`
                                                : `<span class="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 bg-cyan-950/60 border border-mars-cyan/60 text-mars-cyan rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('graduation-cap', 'w-4 h-4 shrink-0') : ''}<span>Simulación Alumno Real</span></span>`) : ''}
                                        </div>
                                    </td>
                                    <td class="py-3 text-mars-yellow font-bold pr-2">${this.escapeHTML(co.classGroup)}</td>
                                    <td class="py-3 pr-3">
                                        ${isCoord ? `
                                        <div class="flex items-center gap-1">
                                            <input type="text" id="co-code-input-${this.escapeHTML(cid)}" aria-label="Código de empresa ${this.escapeHTML(co.name)}" maxlength="10" value="${this.escapeHTML(coCode)}" onchange="ui.updateCompanyCode('${this.escapeJsArg(cid)}', this.value)" class="min-h-[44px] w-24 bg-black border border-mars-yellow text-center text-mars-yellow font-mono font-black text-base sm:text-xs p-1 outline-none uppercase disabled:opacity-50">
                                            <button id="co-code-regen-${this.escapeHTML(cid)}" onclick="ui.regenerateCompanyCode('${this.escapeJsArg(cid)}')" aria-label="Regenerar código aleatorio" title="Regenerar código aleatorio" class="min-h-[44px] min-w-[44px] bg-slate-800 text-slate-200 px-2 py-1 hover:bg-mars-yellow hover:text-black transition-colors flex items-center justify-center disabled:opacity-50">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}</button>
                                        </div>` : `<span class="text-slate-300 font-mono">***-****</span>`}
                                    </td>
                                    ${['CEO','TECNICO','FINANZAS','MARKETING','OPERACIONES_IA'].map(rol => {
                                        const pinVal = state.getRolePin(co, rol) || '1234';
                                        return `
                                        <td class="py-3 pr-2">
                                            <div class="flex flex-col items-center gap-1.5">
                                                ${isCoord ? `
                                                <div class="flex items-center gap-1">
                                                    <input type="${isRowPinsVisible ? 'text' : 'password'}" id="pin-input-${this.escapeHTML(cid)}-${rol}" aria-label="PIN ${rol} de ${this.escapeHTML(co.name)}" maxlength="4" value="${this.escapeHTML(pinVal)}" onchange="ui.updatePIN('${this.escapeJsArg(cid)}', '${rol}', this.value)" class="min-h-[44px] w-14 bg-black border border-mars-border text-center text-mars-cyan font-bold text-base sm:text-xs p-1 outline-none focus:border-mars-yellow disabled:opacity-50">
                                                    <button onclick="ui.regenerateRolePin('${this.escapeJsArg(cid)}', '${rol}')" id="role-pin-regen-${this.escapeHTML(cid)}-${rol}" aria-label="Nuevo PIN aleatorio para ${rol}" title="Generar nuevo PIN aleatorio para ${rol}" class="min-h-[44px] min-w-[44px] bg-slate-800 text-slate-300 hover:text-black hover:bg-mars-yellow border border-slate-700 px-1 py-1 flex items-center justify-center transition-colors text-xs font-bold disabled:opacity-50">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}</button>
                                                </div>` : `<span class="text-slate-300">****</span>`}
                                                ${isCoord ? `<button onclick="ui.generateRoleCredentialCard('${this.escapeJsArg(cid)}', '${rol}')" aria-label="Credencial PDF ${rol}" title="Emitir Credencial PDF ${rol}" class="min-h-[44px] w-full inline-flex items-center justify-center gap-1 text-xs font-mono font-bold bg-slate-900 border border-slate-700 hover:border-mars-cyan text-slate-300 hover:text-mars-cyan px-2 py-1 rounded-sm transition-colors whitespace-nowrap">${typeof marsIcon === 'function' ? marsIcon('user-check', 'w-4 h-4 shrink-0') : ''} ${rol}</button>` : ''}
                                            </div>
                                        </td>`;
                                    }).join('')}
                                    <td class="py-3 pr-3">
                                        <div class="flex flex-col items-center gap-1.5">
                                            ${isCoord ? `
                                            <div class="flex items-center gap-1">
                                                <input type="${isRowPinsVisible ? 'text' : 'password'}" id="pin-input-${this.escapeHTML(cid)}-AUXILIAR" aria-label="PIN AUXILIAR de ${this.escapeHTML(co.name)}" maxlength="4" placeholder="----" value="${this.escapeHTML(auxPin)}" onchange="ui.updatePIN('${this.escapeJsArg(cid)}', 'AUXILIAR', this.value)" class="min-h-[44px] w-14 bg-black border ${auxPin ? 'border-mars-green text-mars-green' : 'border-slate-700 text-slate-400'} text-center font-bold text-base sm:text-xs p-1 outline-none focus:border-mars-yellow disabled:opacity-50">
                                                ${auxPin ? `<button onclick="ui.regenerateRolePin('${this.escapeJsArg(cid)}', 'AUXILIAR')" id="role-pin-regen-${this.escapeHTML(cid)}-AUXILIAR" aria-label="Nuevo PIN aleatorio para AUXILIAR" title="Generar nuevo PIN aleatorio para AUXILIAR" class="min-h-[44px] min-w-[44px] bg-slate-800 text-slate-300 hover:text-black hover:bg-mars-yellow border border-slate-700 px-1 py-1 flex items-center justify-center transition-colors text-xs font-bold disabled:opacity-50">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''}</button>` : ''}
                                                <span class="text-xs text-slate-300 uppercase">[${this.escapeHTML(auxDept)}]</span>
                                            </div>` : `<span class="text-slate-300">****</span>`}
                                            ${isCoord && auxPin ? `<button onclick="ui.generateRoleCredentialCard('${this.escapeJsArg(cid)}', 'AUXILIAR')" aria-label="Credencial PDF AUXILIAR" title="Emitir Credencial PDF AUXILIAR" class="min-h-[44px] w-full inline-flex items-center justify-center gap-1 text-xs font-mono font-bold bg-slate-900 border border-slate-700 hover:border-mars-green text-slate-300 hover:text-mars-green px-2 py-1 rounded-sm transition-colors whitespace-nowrap">${typeof marsIcon === 'function' ? marsIcon('user-check', 'w-4 h-4 shrink-0') : ''} AUX</button>` : ''}
                                        </div>
                                    </td>
                                    <td class="py-3">
                                        <div class="flex items-center gap-2">
                                            ${state.user?.admin ? `<button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(cid)}', true)" title="Ver Carta Coleccionable y Vitrina de ${this.escapeAttr(co.name)}" class="min-h-[44px] bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan font-bold text-xs px-2.5 py-1 transition-colors whitespace-nowrap">🃏 Carta</button>` : ''}
                                            ${isCoord ? `<button type="button" onclick="ui.modalEditStartupLogo('${this.escapeJsArg(cid)}')" title="Editar logotipo y eslogan oficial de ${this.escapeAttr(co.name)}" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-900 border border-amber-400/60 text-amber-300 hover:bg-amber-400 hover:text-black font-bold text-xs px-2.5 py-1 transition-colors whitespace-nowrap">${typeof marsIcon === 'function' ? marsIcon('image', 'w-4 h-4 shrink-0') : ''} Logo y Eslogan</button>` : ''}
                                            ${isCoord ? `<button type="button" id="row-pin-toggle-${this.escapeHTML(cid)}" onclick="ui.toggleCompanyRowPins('${this.escapeJsArg(cid)}')" aria-pressed="${isRowPinsVisible}" aria-label="${isRowPinsVisible ? 'Ocultar' : 'Revelar'} PINs de ${this.escapeHTML(co.name)}" title="${isRowPinsVisible ? 'Ocultar PINs de esta startup' : 'Revelar PINs solo de esta startup'}" class="min-h-[44px] min-w-[44px] ${isRowPinsVisible ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-slate-800 border-slate-600 text-mars-cyan hover:border-mars-cyan'} border font-bold text-xs px-2.5 py-1 transition-colors flex items-center justify-center">${isRowPinsVisible ? (typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : '') : (typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : '')}</button>` : ''}
                                            ${isCoord ? `<button onclick="ui.regenerateCompanyPins('${this.escapeJsArg(cid)}')" id="co-pins-regen-${this.escapeHTML(cid)}" title="Generar nuevos PINs aleatorios de 4 dígitos para todos los roles de ${this.escapeHTML(co.name)}" class="min-h-[44px] bg-mars-yellow/20 border border-mars-yellow text-mars-yellow hover:bg-mars-yellow hover:text-black font-bold text-xs px-2.5 py-1 transition-colors whitespace-nowrap flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} PINs</button>` : ''}
                                            ${isCoord ? `<button onclick="ui.generateCompanyCredentialCards('${this.escapeJsArg(cid)}')" title="Emitir todas las credenciales de flota de ${this.escapeHTML(co.name)}" class="min-h-[44px] inline-flex items-center justify-center gap-1 bg-mars-cyan/20 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs px-2.5 py-1 transition-colors whitespace-nowrap">${typeof marsIcon === 'function' ? marsIcon('user-check', 'w-4 h-4 shrink-0') : ''} Flota PDF</button>` : ''}
                                            ${isCoord ? (co.isTestCompany || cid === 'sandbox_master' || co.classGroup === 'TEST' ? `${['sandbox_master', 'sandbox_student', 'sandbox_phase2', 'sandbox_phase3', 'sandbox_phase4'].includes(cid) ? `<button type="button" onclick="ui.modalQuickEnterTestCompany('${this.escapeJsArg(cid)}')" title="Entrar como un puesto de ${this.escapeHTML(co.name)} en 1 clic" class="min-h-[44px] bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft hover:bg-mars-pink hover:text-white font-bold text-xs px-2.5 py-1 transition-colors whitespace-nowrap flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('key', 'w-4 h-4 shrink-0') : ''} Entrar</button>` : ''}<button onclick="ui.confirmAction('Resetear Empresa TEST', '¿Resetear la empresa de pruebas TEST a su estado semilla inicial? Se borrarán todos los ensayos, órdenes y entregas manuales.', () => ui.resetTestCompany('${this.escapeJsArg(cid)}'), 'Resetear')" class="min-h-[44px] text-mars-yellow font-bold hover:underline px-2 flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('refresh', 'w-4 h-4 shrink-0') : ''} Resetear</button>` : `<button onclick="ui.confirmAction('Eliminar Startup', '¿Borrar startup irreversiblemente? Esta acción purgará la empresa y todas sus operaciones de forma permanente.', () => ui.deleteStartup('${this.escapeJsArg(cid)}'), 'Eliminar')" class="min-h-[44px] text-mars-magenta font-bold hover:underline px-2">Eliminar</button>`) : `<span class="text-slate-400">Bloqueado</span>`}
                                        </div>
                                    </td>
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
                ${isCoord ? `<p class="text-xs text-slate-300 mt-4 uppercase">* El alumno debe introducir primero el <strong>Código de Empresa</strong> y después el <strong>PIN de 4 dígitos</strong> de su rol. Todas las claves se almacenan cifradas en el navegador.</p>` : `<p class="text-xs text-mars-magenta mt-4 uppercase">Solo Coordinación puede visualizar/modificar el Llavero Maestro o eliminar startups.</p>`}
            </div>
        ${coordSettingsHtml}`;
    },

    filterKeychainRows(query) {
        const q = String(query || '').toLowerCase().trim();
        document.querySelectorAll('#admin-keychain-tbody tr').forEach(tr => {
            if (!q) { tr.style.display = ''; return; }
            const txt = String(tr.textContent || '').toLowerCase();
            let inputMatch = false;
            tr.querySelectorAll('input[type="text"]').forEach(inp => {
                if (String(inp.value || '').toLowerCase().includes(q)) inputMatch = true;
            });
            tr.style.display = (txt.includes(q) || inputMatch) ? '' : 'none';
        });
    },

    filterKeychainClass(cls) {
        if (typeof this.setClassFilter === 'function') {
            return this.setClassFilter(cls);
        }
        this.selectedKeychainClass = cls;
        this.currentClassFilter = cls;
        this.evalClassFilter = cls;
        this.revealedPinCompanyIds = {};
        this.render();
    },

    toggleCompanyRowPins(cid) {
        if (!state.user || !state.user.role || !state.user.role.startsWith('COORD')) return;
        if (!cid) return;
        this.revealedPinCompanyIds = this.revealedPinCompanyIds || {};
        if (this.pinsVisible) {
            this.pinsVisible = false;
            const gBtn = document.getElementById('toggle-pins-btn');
            if (gBtn) gBtn.innerHTML = `[ ${typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : ''} Revelar PINs ]`;
            document.querySelectorAll('input[id^="teacher-pin-"]').forEach(input => {
                input.type = 'password';
            });
            this.revealedPinCompanyIds = { [cid]: true };
        } else if (this.revealedPinCompanyIds[cid]) {
            delete this.revealedPinCompanyIds[cid];
        } else {
            this.revealedPinCompanyIds[cid] = true;
        }

        const showRow = Boolean(this.pinsVisible || this.revealedPinCompanyIds[cid]);
        document.querySelectorAll('tr[data-cid]').forEach(tr => {
            const rowCid = tr.getAttribute('data-cid');
            const rowShown = Boolean(this.pinsVisible || this.revealedPinCompanyIds[rowCid]);
            tr.querySelectorAll('input[id^="pin-input-"]').forEach(inp => {
                inp.type = rowShown ? 'text' : 'password';
            });
            const rowBtn = document.getElementById(`row-pin-toggle-${rowCid}`);
            if (rowBtn) {
                rowBtn.innerHTML = rowShown ? (typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : 'Ocultar') : (typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : 'Ver');
                rowBtn.setAttribute('aria-pressed', String(rowShown));
                rowBtn.className = `min-h-[44px] min-w-[44px] ${rowShown ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-slate-800 border-slate-600 text-mars-cyan hover:border-mars-cyan'} border font-bold text-xs px-2.5 py-1 transition-colors flex items-center justify-center`;
            }
        });
        const coName = state.data.companies?.[cid]?.name || cid;
        this.notify(showRow ? `PINs visibles solo para ${coName}.` : `PINs de ${coName} ocultados.`, "info");
    },

    togglePinsVisibility() {
        this.pinsVisible = !this.pinsVisible;
        if (!this.pinsVisible) {
            this.revealedPinCompanyIds = {};
        }
        const btn = document.getElementById('toggle-pins-btn');
        if (btn) {
            btn.innerHTML = this.pinsVisible ? `[ ${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''} Ocultar PINs ]` : `[ ${typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : ''} Revelar PINs ]`;
        }
        const pinInputs = document.querySelectorAll('input[id^="pin-input-"], input[id^="teacher-pin-"]');
        pinInputs.forEach(input => {
            input.type = this.pinsVisible ? 'text' : 'password';
        });
        document.querySelectorAll('button[id^="row-pin-toggle-"]').forEach(rowBtn => {
            const rowCid = rowBtn.id.replace('row-pin-toggle-', '');
            const rowShown = Boolean(this.pinsVisible || (this.revealedPinCompanyIds && this.revealedPinCompanyIds[rowCid]));
            rowBtn.innerHTML = rowShown ? (typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : 'Ocultar') : (typeof marsIcon === 'function' ? marsIcon('eye', 'w-4 h-4 shrink-0') : 'Ver');
            rowBtn.setAttribute('aria-pressed', String(rowShown));
            rowBtn.className = `min-h-[44px] min-w-[44px] ${rowShown ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-slate-800 border-slate-600 text-mars-cyan hover:border-mars-cyan'} border font-bold text-xs px-2.5 py-1 transition-colors flex items-center justify-center`;
        });
        this.notify(this.pinsVisible ? "PINs visibles temporalmente." : "PINs protegidos (modo contraseña).", "info");
    },

    async saveDeliverableSchedule(docKey) {
        if (!state.user || !state.user.admin) return;
        const def = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(x => x.key === docKey);
        const isCoord = state.user.role && (state.user.role === 'COORD' || state.user.role.startsWith('COORD'));
        const isOwnerTeacher = def && (state.user.role === def.subject || state.user.role === 'DOCENTE');
        if (!isCoord && !isOwnerTeacher) {
            return this.notify("Solo el docente de la materia o Coordinación pueden editar este entregable.", "error");
        }
        const elOpen = document.getElementById(`sched-open-${docKey}`);
        const elDead = document.getElementById(`sched-dead-${docKey}`);
        const elGuide = document.getElementById(`sched-guide-${docKey}`);
        const elRubric = document.getElementById(`sched-rubric-${docKey}`);
        if (!elOpen || !elDead || !elGuide) return;
        if (this.acquireActionLock && !this.acquireActionLock('save-sched-' + docKey, 1500)) return;

        const openDate = elOpen.value.trim() || null;
        const deadline = elDead.value.trim() || null;
        if (openDate && deadline) {
            const openMs = typeof state._parseMadridDateMs === 'function' ? state._parseMadridDateMs(openDate, false) : Date.parse(openDate);
            const deadMs = typeof state._parseMadridDateMs === 'function' ? state._parseMadridDateMs(deadline, true) : Date.parse(deadline);
            if (Number.isFinite(openMs) && Number.isFinite(deadMs) && openMs > deadMs) {
                return this.notify("La fecha de apertura no puede ser posterior al límite de entrega.", "error");
            }
        }
        const guideDocUrl = elGuide.value.trim();
        const rubricUrl = elRubric ? elRubric.value.trim() : '';

        if (guideDocUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(guideDocUrl)) {
            return this.notify("El enlace a la plantilla docente debe ser una URL válida de Google Drive / Docs.", "error");
        }
        if (rubricUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(rubricUrl)) {
            return this.notify("El enlace a la rúbrica de corrección debe ser una URL válida de Google Drive / Docs.", "error");
        }

        const gridEl = document.getElementById('cronograma-cards-grid');
        const prevScrollTop = gridEl ? gridEl.scrollTop : null;

        const now = Date.now();
        const prevSched = state.data?.config?.deliverableSchedule?.[docKey] || {};
        const hasDefaultTpl = Boolean(
            def?.defaultGuideDocUrl ||
            (typeof OFFICIAL_DOC_TEMPLATES !== 'undefined' && OFFICIAL_DOC_TEMPLATES[docKey]?.copyUrl)
        );
        const clearedGuide = !guideDocUrl && Boolean(prevSched.guideDocUrl || prevSched.clearedGuide || hasDefaultTpl);
        const schedEntry = {
            ...prevSched,
            phase: prevSched.phase || (this.getDeliverablePhase ? this.getDeliverablePhase(docKey) : (def?.phase || 'I')),
            openDate,
            deadline,
            guideDocUrl: guideDocUrl || "",
            rubricUrl: rubricUrl || "",
            clearedGuide,
            updatedAt: now
        };

        try {
            const res = await state.saveConfigPatch({
                deliverableSchedule: { [docKey]: schedEntry },
                deadlines: { [docKey]: deadline || null }
            });
            if (res && res.ok) {
                this.notify(`✅ Cronograma y plantilla guardados para ${def?.shortName || docKey}.`, "success");
            } else {
                this.notify(`⚠️ ${res?.error || `Falló la sincronización de ${def?.shortName || docKey}.`}`, "warning");
            }
        } catch (e) {
            console.error("Error al persistir cronograma:", e);
            this.notify("❌ Error al guardar el cronograma en la nube.", "error");
        } finally {
            this.render();
            if (prevScrollTop !== null) {
                const newGridEl = document.getElementById('cronograma-cards-grid');
                if (newGridEl) newGridEl.scrollTop = prevScrollTop;
            }
        }
    },

    promptClearDeliverableTemplate(docKey) {
        if (!state.user || !state.user.admin) return;
        const def = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(x => x.key === docKey);
        const label = def?.shortName || def?.name || docKey;
        this.confirmAction(
            'Quitar Plantilla Oficial',
            `¿Deseas retirar el enlace de plantilla oficial vinculado a «${this.escapeHTML(label)}»? El alumnado dejará de ver la plantilla hasta que guardes un nuevo enlace.`,
            () => this.clearDeliverableTemplate(docKey),
            'Quitar Plantilla',
            true
        );
    },

    async clearDeliverableTemplate(docKey) {
        if (!state.user || !state.user.admin) return;
        const def = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(x => x.key === docKey);
        const isCoord = state.user.role && (state.user.role === 'COORD' || state.user.role.startsWith('COORD'));
        const isOwnerTeacher = def && (state.user.role === def.subject || state.user.role === 'DOCENTE');
        if (!isCoord && !isOwnerTeacher) {
            return this.notify("Solo el docente de la materia o Coordinación pueden modificar este entregable.", "error");
        }

        const gridEl = document.getElementById('cronograma-cards-grid');
        const prevScrollTop = gridEl ? gridEl.scrollTop : null;

        const now = Date.now();
        const prevSched = state.data?.config?.deliverableSchedule?.[docKey] || {};
        const schedEntry = {
            ...prevSched,
            phase: prevSched.phase || (this.getDeliverablePhase ? this.getDeliverablePhase(docKey) : (def?.phase || 'I')),
            guideDocUrl: "",
            clearedGuide: true,
            updatedAt: now
        };

        try {
            const res = await state.saveConfigPatch({
                deliverableSchedule: { [docKey]: schedEntry }
            });
            if (res && res.ok) {
                this.notify(`🗑️ Plantilla oficial retirada de ${def?.shortName || docKey}.`, "info");
            } else {
                this.notify(`⚠️ ${res?.error || 'No se pudo retirar la plantilla en el servidor.'}`, "warning");
            }
        } catch (e) {
            console.error("Error al retirar plantilla:", e);
            this.notify("❌ Error al retirar plantilla de la nube.", "error");
        } finally {
            this.render();
            if (prevScrollTop !== null) {
                const newGridEl = document.getElementById('cronograma-cards-grid');
                if (newGridEl) newGridEl.scrollTop = prevScrollTop;
            }
        }
    },

    promptClearDeliverableRubric(docKey) {
        if (!state.user || !state.user.admin) return;
        const def = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(x => x.key === docKey);
        const label = def?.shortName || def?.name || docKey;
        this.confirmAction(
            'Quitar Rúbrica de Corrección',
            `¿Deseas retirar el enlace de rúbrica vinculado a «${this.escapeHTML(label)}»?`,
            () => this.clearDeliverableRubric(docKey),
            'Quitar Rúbrica',
            true
        );
    },

    async clearDeliverableRubric(docKey) {
        if (!state.user || !state.user.admin) return;
        const def = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).find(x => x.key === docKey);
        const isCoord = state.user.role && (state.user.role === 'COORD' || state.user.role.startsWith('COORD'));
        const isOwnerTeacher = def && (state.user.role === def.subject || state.user.role === 'DOCENTE');
        if (!isCoord && !isOwnerTeacher) {
            return this.notify("Solo el docente de la materia o Coordinación pueden modificar este entregable.", "error");
        }

        const gridEl = document.getElementById('cronograma-cards-grid');
        const prevScrollTop = gridEl ? gridEl.scrollTop : null;

        const now = Date.now();
        const prevSched = state.data?.config?.deliverableSchedule?.[docKey] || {};
        const schedEntry = {
            ...prevSched,
            phase: prevSched.phase || (this.getDeliverablePhase ? this.getDeliverablePhase(docKey) : (def?.phase || 'I')),
            rubricUrl: "",
            updatedAt: now
        };

        try {
            const res = await state.saveConfigPatch({
                deliverableSchedule: { [docKey]: schedEntry }
            });
            if (res && res.ok) {
                this.notify(`🗑️ Rúbrica de corrección retirada de ${def?.shortName || docKey}.`, "info");
            } else {
                this.notify(`⚠️ ${res?.error || 'No se pudo retirar la rúbrica en el servidor.'}`, "warning");
            }
        } catch (e) {
            console.error("Error al retirar rúbrica:", e);
            this.notify("❌ Error al retirar rúbrica de la nube.", "error");
        } finally {
            this.render();
            if (prevScrollTop !== null) {
                const newGridEl = document.getElementById('cronograma-cards-grid');
                if (newGridEl) newGridEl.scrollTop = prevScrollTop;
            }
        }
    },

    async saveAllDeliverableSchedules() {
        if (!state.user || !state.user.admin) return;
        const isCoord = state.user.role && (state.user.role === 'COORD' || state.user.role.startsWith('COORD'));
        const teacherRole = state.user.role;
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        if (this.acquireActionLock && !this.acquireActionLock('save-all-sched', 2000)) return;

        // Validar URLs y coherencia temporal (openDate <= deadline) antes de aplicar cambios masivos
        for (const d of defs) {
            const canEdit = isCoord || (d.subject === teacherRole) || teacherRole === 'DOCENTE';
            if (!canEdit) continue;
            const elOpen = document.getElementById(`sched-open-${d.key}`);
            const elDead = document.getElementById(`sched-dead-${d.key}`);
            const openVal = elOpen ? elOpen.value.trim() : '';
            const deadVal = elDead ? elDead.value.trim() : '';
            if (openVal && deadVal) {
                const openMs = typeof state._parseMadridDateMs === 'function' ? state._parseMadridDateMs(openVal, false) : Date.parse(openVal);
                const deadMs = typeof state._parseMadridDateMs === 'function' ? state._parseMadridDateMs(deadVal, true) : Date.parse(deadVal);
                if (Number.isFinite(openMs) && Number.isFinite(deadMs) && openMs > deadMs) {
                    if (elOpen) elOpen.focus();
                    return this.notify(`La apertura de «${d.shortName || d.key}» no puede ser posterior a su fecha límite.`, "error");
                }
            }
            const elGuide = document.getElementById(`sched-guide-${d.key}`);
            const guideDocUrl = elGuide ? elGuide.value.trim() : '';
            if (guideDocUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(guideDocUrl)) {
                if (elGuide) elGuide.focus();
                return this.notify(`La URL de plantilla de «${d.shortName || d.key}» no es válida de Google Drive / Docs.`, "error");
            }
            const elRubric = document.getElementById(`sched-rubric-${d.key}`);
            const rubricUrl = elRubric ? elRubric.value.trim() : '';
            if (rubricUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(rubricUrl)) {
                if (elRubric) elRubric.focus();
                return this.notify(`La URL de rúbrica de «${d.shortName || d.key}» no es válida de Google Drive / Docs.`, "error");
            }
        }

        const gridEl = document.getElementById('cronograma-cards-grid');
        const prevScrollTop = gridEl ? gridEl.scrollTop : null;

        const now = Date.now();
        const nextSchedPatch = {};
        const nextDeadlinesPatch = {};

        let savedCount = 0;
        defs.forEach(d => {
            const canEdit = isCoord || (d.subject === teacherRole) || teacherRole === 'DOCENTE';
            if (!canEdit) return;
            const elOpen = document.getElementById(`sched-open-${d.key}`);
            const elDead = document.getElementById(`sched-dead-${d.key}`);
            const elGuide = document.getElementById(`sched-guide-${d.key}`);
            const elRubric = document.getElementById(`sched-rubric-${d.key}`);
            if (elOpen && elDead && elGuide) {
                const openDate = elOpen.value.trim() || null;
                const deadline = elDead.value.trim() || null;
                const guideDocUrl = elGuide.value.trim();
                const rubricUrl = elRubric ? elRubric.value.trim() : '';
                const prevSched = state.data?.config?.deliverableSchedule?.[d.key] || {};
                const hasDefaultTpl = Boolean(
                    d.defaultGuideDocUrl ||
                    (typeof OFFICIAL_DOC_TEMPLATES !== 'undefined' && OFFICIAL_DOC_TEMPLATES[d.key]?.copyUrl)
                );
                const clearedGuide = !guideDocUrl && Boolean(prevSched.guideDocUrl || prevSched.clearedGuide || hasDefaultTpl);
                nextSchedPatch[d.key] = {
                    ...prevSched,
                    phase: prevSched.phase || (this.getDeliverablePhase ? this.getDeliverablePhase(d.key) : (d.phase || 'I')),
                    openDate,
                    deadline,
                    guideDocUrl: guideDocUrl || "",
                    rubricUrl: rubricUrl || "",
                    clearedGuide,
                    updatedAt: now
                };
                nextDeadlinesPatch[d.key] = deadline || null;
                savedCount++;
            }
        });

        try {
            const res = await state.saveConfigPatch({
                deliverableSchedule: nextSchedPatch,
                deadlines: nextDeadlinesPatch
            });
            if (res && res.ok) {
                this.notify(`✅ Sincronizados ${savedCount} cronogramas y plantillas en la nube.`, "success");
            } else {
                this.notify(`⚠️ ${res?.error || 'Falló la sincronización de cronogramas con la nube.'}`, "warning");
            }
        } catch (e) {
            console.error("Error al persistir todos los cronogramas:", e);
            this.notify("❌ Error al guardar el cronograma completo en la nube.", "error");
        } finally {
            this.render();
            if (prevScrollTop !== null) {
                const newGridEl = document.getElementById('cronograma-cards-grid');
                if (newGridEl) newGridEl.scrollTop = prevScrollTop;
            }
        }
    },

    async updateDeadline(key, val) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        const res = await state.saveConfigPatch({
            deadlines: { [key]: val || null }
        });
        if (res && res.ok) {
            this.notify("Plazo actualizado en el Cronograma Maestro.", "success");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo actualizar el plazo en el servidor.'}`, "error");
        }
    },

    modalSelectDeliverablePhase(docKey) {
        if (!state.user || !state.user.role || !state.user.role.startsWith('COORD')) {
            return this.notify("Acceso restringido a Coordinación Docente.", "error");
        }
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const def = defs.find(d => d.key === docKey);
        if (!def) return this.notify("Entregable no encontrado.", "error");

        const currPhase = this.getDeliverablePhase(docKey);
        const phaseOptions = [
            { id: 'I', title: 'Fase I: Constitución, Misión y Especificaciones Preliminares', color: 'border-mars-cyan' },
            { id: 'II', title: 'Fase II: Modelo de Negocio, Matemáticas y Prototipado', color: 'border-mars-yellow' },
            { id: 'III', title: 'Fase III: Dossier de Inversores y Modelo Matemático Final', color: 'border-mars-pink/60' },
            { id: 'IV', title: 'Fase IV: Reporte Técnico, Taller, Marca Final y Cierre Contable', color: 'border-mars-green' }
        ];

        const optionsHtml = phaseOptions.map(p => {
            const isSelected = currPhase === p.id;
            return `
            <div class="p-3 border rounded transition-all bg-slate-900 ${isSelected ? p.color + ' border-2 bg-slate-800/80 shadow-[0_0_10px_rgba(0,240,255,0.2)]' : 'border-slate-800 hover:border-slate-600'} flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div class="flex-grow">
                    <span class="text-xs font-black uppercase text-white block">${this.escapeHTML(p.title)}</span>
                    <span class="text-[10px] font-mono ${isSelected ? 'text-mars-cyan font-bold' : 'text-slate-400'}">FASE ${p.id} ${isSelected ? '• [FASE ACTUAL]' : ''}</span>
                </div>
                <button type="button" onclick="ui.setDeliverablePhase('${this.escapeJsArg(docKey)}', '${p.id}')" class="min-h-[44px] px-4 py-2 text-xs font-black uppercase transition-all whitespace-nowrap ${isSelected ? 'bg-mars-cyan text-black' : 'bg-slate-800 border border-slate-700 text-slate-200 hover:bg-white hover:text-black'}">
                    ${isSelected ? '✓ SELECCIONADA' : 'ASIGNAR FASE ' + p.id}
                </button>
            </div>`;
        }).join('');

        const content = `
            <div class="space-y-4">
                <div class="bg-slate-900 border border-mars-cyan/40 p-3 text-xs text-slate-300">
                    <p class="mb-1"><strong class="text-mars-cyan uppercase">${this.escapeHTML(def.name)}</strong> <span class="font-mono text-slate-400">(${this.escapeHTML(def.key)})</span></p>
                    <p class="text-[11px] text-slate-400">Selecciona la fase curricular en la que los alumnos verán y entregarán este hito en su Dossier y vista departamental:</p>
                </div>
                <div class="space-y-2.5">
                    ${optionsHtml}
                </div>
            </div>
        `;

        this.showModal("🗂️ ASIGNAR FASE AL ENTREGABLE", content, "");
    },

    async setDeliverablePhase(docKey, newPhase) {
        if (!state.user || !state.user.role || !state.user.role.startsWith('COORD')) {
            return this.notify("Acceso restringido a Coordinación Docente.", "error");
        }
        const now = Date.now();
        const prevSched = state.data?.config?.deliverableSchedule?.[docKey] || {};
        try {
            const res = await state.saveConfigPatch({
                deliverableSchedule: {
                    [docKey]: { ...prevSched, phase: newPhase, updatedAt: now }
                }
            });
            if (res && res.ok) {
                this.notify(`✅ Entregable ${docKey} reasignado a FASE ${newPhase}.`, "success");
                this.closeModal();
                this.render();
            } else {
                this.notify(`❌ ${res?.error || 'No se pudo persistir la fase en el servidor.'}`, "error");
            }
        } catch(e) {
            console.error("Error al persistir fase del entregable:", e);
            this.notify("Error al persistir la fase en el servidor.", "error");
        }
    },

    modalManagePhases() {
        if (!state.user || !state.user.role.startsWith('COORD')) {
            return this.notify("Acceso restringido a Coordinación Docente.", "error");
        }
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const sched = state.data.config?.deliverableSchedule || {};
        const colorMap = {
            'I': 'border-mars-cyan',
            'II': 'border-mars-yellow',
            'III': 'border-mars-pink/60',
            'IV': 'border-mars-green',
            'V': 'border-amber-400'
        };
        const pDefsSource = typeof PROJECT_PHASES_DEF !== 'undefined' ? PROJECT_PHASES_DEF : {};
        const phases = ['I', 'II', 'III', 'IV'].map(pid => ({
            id: pid,
            title: pDefsSource[pid]?.name || `Fase ${pid}`,
            color: colorMap[pid] || 'border-mars-cyan'
        }));

        const nowIso = typeof state._toMadridDateTimeInput === 'function'
            ? state._toMadridDateTimeInput(Date.now())
            : new Date().toISOString().slice(0, 16);
        const nowMs = Date.now();

        const phasesHtml = phases.map(p => {
            const pDefs = defs.filter(d => (this.getDeliverablePhase ? this.getDeliverablePhase(d.key) : (d.phase || 'I')) === p.id);
            let openCount = 0;
            pDefs.forEach(d => {
                const s = sched[d.key] || {};
                const openD = s.openDate || d.defaultOpenDate;
                const openMs = openD && typeof state._parseMadridDateMs === 'function' ? state._parseMadridDateMs(openD, false) : NaN;
                if (!openD || (Number.isFinite(openMs) ? openMs <= nowMs : openD <= nowIso)) openCount++;
            });

            return `
            <div class="terminal-border bg-slate-900/90 border p-4 rounded mb-4 ${p.color}">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3 border-b border-slate-800 pb-2">
                    <div>
                        <h4 class="font-orbitron font-bold text-xs uppercase text-white">${this.escapeHTML(p.title)}</h4>
                        <span class="text-[10px] text-slate-400 font-mono">${pDefs.length} Entregables • ${openCount}/${pDefs.length} Desbloqueados</span>
                    </div>
                    <div class="flex flex-wrap gap-2 w-full sm:w-auto shrink-0">
                        <button type="button" onclick="ui.batchSetPhaseState('${p.id}', true)" class="min-h-[44px] flex-1 sm:flex-none px-3.5 py-1.5 bg-mars-green text-black font-black uppercase text-xs hover:bg-white transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1">
                            ${marsIcon('unlock', 'w-4 h-4 shrink-0')}<span>Abrir Fase</span>
                        </button>
                        <button type="button" onclick="ui.batchSetPhaseState('${p.id}', false)" class="min-h-[44px] flex-1 sm:flex-none px-3.5 py-1.5 bg-mars-magenta/20 border border-mars-magenta text-red-300 font-black uppercase text-xs hover:bg-mars-magenta hover:text-white transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1">
                            ${marsIcon('lock', 'w-4 h-4 shrink-0')}<span>Bloquear Fase</span>
                        </button>
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    ${pDefs.map(d => {
                        const s = sched[d.key] || {};
                        const openD = s.openDate || d.defaultOpenDate;
                        const openMs = openD && typeof state._parseMadridDateMs === 'function' ? state._parseMadridDateMs(openD, false) : NaN;
                        const isOpen = !openD || (Number.isFinite(openMs) ? openMs <= nowMs : openD <= nowIso);
                        const subjUpper = String(d.subject || '').trim();
                        const weightClean = subjUpper
                            ? String(d.weight || '').replace(new RegExp('\\b' + subjUpper.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), '').trim()
                            : String(d.weight || '');
                        return `
                        <div class="bg-black/60 border border-slate-800 p-2.5 text-xs rounded">
                            <div class="flex justify-between items-center gap-2 mb-1">
                                <span class="font-bold text-slate-200 truncate min-w-0" title="${this.escapeHTML(d.name)}">${this.escapeHTML(d.name)}</span>
                                <span class="text-[10px] font-mono px-1.5 py-0.5 rounded font-bold shrink-0 whitespace-nowrap ${isOpen ? 'bg-emerald-950 text-emerald-400 border border-emerald-500' : 'bg-red-950/70 text-red-300 border border-mars-magenta/60'}">${isOpen ? 'ABIERTO' : 'BLOQUEADO'}</span>
                            </div>
                            <div class="flex justify-between text-[10px] text-slate-400 font-mono">
                                <span>${this.escapeHTML(subjUpper)}</span>
                                <span>${this.escapeHTML(weightClean || d.weight)}</span>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            </div>`;
        }).join('');

        const activePhaseInfo = (typeof this.getCurrentPhaseInfo === 'function') ? this.getCurrentPhaseInfo() : { key: 'I', isManualOverride: false };
        const manualPhase = String(state.data?.config?.currentPhase || '').trim().toUpperCase();
        const phaseBtnsHtml = [
            { id: 'AUTO', label: '🕒 Automática (Fecha)' },
            { id: 'I', label: 'Fase I' },
            { id: 'II', label: 'Fase II' },
            { id: 'III', label: 'Fase III' },
            { id: 'IV', label: 'Fase IV' },
            { id: 'V', label: 'Fase V' }
        ].map(opt => {
            const isSel = opt.id === 'AUTO' ? !manualPhase : manualPhase === opt.id;
            const arg = opt.id === 'AUTO' ? 'null' : `'${opt.id}'`;
            return `<button type="button" onclick="ui.setCurrentPhaseOverride(${arg})" class="min-h-[44px] px-3 py-1.5 text-xs font-mono uppercase rounded border transition-colors ${isSel ? 'bg-mars-cyan text-black border-mars-cyan font-black' : 'bg-black/70 border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white'}">${opt.label}</button>`;
        }).join('');

        const officialSched = (typeof this.getOfficialPhaseSchedule === 'function') ? this.getOfficialPhaseSchedule() : {
            I: { start: '2026-11-02', end: '2026-12-15' },
            II: { start: '2026-12-15', end: '2027-02-15' },
            III: { start: '2027-02-15', end: '2027-03-31' },
            IV: { start: '2027-03-31', end: '2027-05-18' },
            V: { start: '2027-05-19', end: '2027-05-19' }
        };
        const phaseScheduleRowsHtml = ['I', 'II', 'III', 'IV', 'V'].map(pid => {
            const pTitle = pDefsSource[pid]?.name || `Fase ${pid}`;
            const dates = officialSched[pid] || { start: '', end: '' };
            const isAct = activePhaseInfo.key === pid;
            return `
            <tr class="border-b border-slate-800/80">
                <td class="py-2 pr-2 font-mono font-bold text-white whitespace-nowrap">Fase ${pid}${isAct ? ' <span class="ml-1 px-1.5 py-0.5 rounded bg-mars-cyan text-black text-[10px] font-black">ACTIVA</span>' : ''}</td>
                <td class="py-2 pr-2 text-xs text-slate-300">${this.escapeHTML(pTitle)}</td>
                <td class="py-2 pr-2"><input type="date" id="phase-sched-start-${pid}" value="${this.escapeAttr(dates.start)}" aria-label="Inicio Fase ${pid}" class="min-h-[44px] lg:min-h-[36px] bg-black border border-slate-700 text-white text-xs font-mono px-2 py-1 rounded"></td>
                <td class="py-2"><input type="date" id="phase-sched-end-${pid}" value="${this.escapeAttr(dates.end)}" aria-label="Fin Fase ${pid}" class="min-h-[44px] lg:min-h-[36px] bg-black border border-slate-700 text-white text-xs font-mono px-2 py-1 rounded"></td>
            </tr>`;
        }).join('');

        const content = `
            <div class="space-y-4">
                <div class="bg-slate-950 border border-mars-cyan/60 p-4 rounded space-y-2.5">
                    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div>
                            <h4 class="font-orbitron font-bold text-xs uppercase text-mars-cyan flex items-center gap-2">${marsIcon('sliders', 'w-4 h-4 shrink-0')}<span>Fase Oficial Activa del Simulador</span></h4>
                            <p class="text-[11px] text-slate-300 mt-0.5">Ahora mismo activa: <strong class="text-white">Fase ${this.escapeHTML(activePhaseInfo.key)}</strong> (${manualPhase ? 'Selección manual' : 'Automática por calendario'}).</p>
                        </div>
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">${phaseBtnsHtml}</div>
                </div>
                <div class="bg-slate-950 border border-emerald-500/40 p-4 rounded space-y-3">
                    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-800 pb-2.5">
                        <div>
                            <h4 class="font-orbitron font-bold text-xs uppercase text-emerald-300 flex items-center gap-2">${marsIcon('calendar', 'w-4 h-4 shrink-0')}<span>Cronograma Oficial de Fases (I – V)</span></h4>
                            <p class="text-[11px] text-slate-300 mt-0.5">Estas fechas gobiernan la fase automática, la brújula de alumnos, el Dossier, la Hoja de Ruta docente y las Chuletas A4.</p>
                        </div>
                        <div class="flex flex-wrap gap-2 shrink-0">
                            <button type="button" onclick="ui.printStudentRoleCheatSheetPDF('ALL')" class="min-h-[44px] lg:min-h-[36px] px-3 py-1.5 bg-cyan-950/70 border border-cyan-500/60 text-cyan-200 hover:bg-mars-cyan hover:text-black text-xs font-bold uppercase rounded transition-colors inline-flex items-center gap-1">${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>Chuletas Alumnos (5 A4)</span></button>
                            <button type="button" onclick="ui.saveOfficialPhaseSchedule()" class="min-h-[44px] lg:min-h-[36px] px-3.5 py-1.5 bg-mars-green text-black hover:bg-white text-xs font-black uppercase rounded transition-colors inline-flex items-center gap-1">${marsIcon('save', 'w-4 h-4 shrink-0')}<span>Guardar Cronograma</span></button>
                        </div>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-xs">
                            <thead class="text-[10px] font-mono uppercase text-slate-400 border-b border-slate-800">
                                <tr>
                                    <th class="py-1.5 pr-2">Fase</th>
                                    <th class="py-1.5 pr-2">Descripción</th>
                                    <th class="py-1.5 pr-2">Inicio</th>
                                    <th class="py-1.5">Cierre</th>
                                </tr>
                            </thead>
                            <tbody>${phaseScheduleRowsHtml}</tbody>
                        </table>
                    </div>
                    <div class="flex justify-end">
                        <button type="button" onclick="ui.resetOfficialPhaseSchedule()" class="min-h-[44px] lg:min-h-[36px] px-3 py-1 bg-slate-900 border border-slate-700 text-slate-300 hover:text-white text-xs font-bold uppercase rounded transition-colors">↺ Restaurar fechas por defecto</button>
                    </div>
                </div>
                <div class="bg-slate-900 border border-slate-800 p-3 text-xs text-slate-300">
                    <p class="mb-1"><strong class="text-white">Control Rápido de Entregables por Fase:</strong></p>
                    <p>Permite abrir o bloquear masivamente todos los entregables de una fase curricular con un solo clic, sincronizando inmediatamente la configuración en la nube.</p>
                </div>
                ${phasesHtml}
            </div>
        `;

        this.showModal("🎛️ CONTROL RÁPIDO DE FASES (I - V)", content, "", "max-w-4xl");
    },

    async saveOfficialPhaseSchedule() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const nextSched = {};
        for (const pid of ['I', 'II', 'III', 'IV', 'V']) {
            const s = String(document.getElementById(`phase-sched-start-${pid}`)?.value || '').trim();
            const e = String(document.getElementById(`phase-sched-end-${pid}`)?.value || '').trim();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) {
                return this.notify(`⚠️ Revisa las fechas de la Fase ${pid} (deben ser válidas).`, "warning");
            }
            if (s > e) {
                return this.notify(`⚠️ En la Fase ${pid}, la fecha de inicio no puede ser posterior al cierre.`, "warning");
            }
            nextSched[pid] = { start: s, end: e };
        }
        if (this.acquireActionLock && !this.acquireActionLock('save-phase-sched', 800)) return;
        try {
            const res = await state.saveConfigPatch({ phaseSchedule: nextSched });
            if (res && res.ok) {
                this.notify("📅 Cronograma oficial de fases guardado y sincronizado.", "success");
                this.modalManagePhases();
            } else {
                this.notify(`❌ ${res?.error || 'No se pudo guardar el cronograma de fases.'}`, "error");
            }
        } catch (err) {
            this.notify("Error al guardar el cronograma de fases.", "error");
        }
    },

    async resetOfficialPhaseSchedule(skipConfirm = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '↺ Restaurar Fechas Oficiales',
                '¿Seguro que quieres restaurar el cronograma global de fases a las fechas oficiales por defecto?',
                () => this.resetOfficialPhaseSchedule(true),
                'Sí, restaurar fechas',
                true
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('reset-phase-sched', 800)) return;
        try {
            const res = await state.saveConfigPatch({ phaseSchedule: null });
            if (res && res.ok) {
                this.notify("↺ Cronograma oficial restaurado a las fechas por defecto.", "info");
                this.modalManagePhases();
            } else {
                this.notify(`❌ ${res?.error || 'No se pudo restaurar el cronograma.'}`, "error");
            }
        } catch (err) {
            this.notify("Error al restaurar el cronograma de fases.", "error");
        }
    },

    async setCurrentPhaseOverride(phaseOrNull, skipConfirm = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const nextVal = phaseOrNull ? String(phaseOrNull).toUpperCase() : null;
        if (nextVal && !['I', 'II', 'III', 'IV', 'V'].includes(nextVal)) return;
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                nextVal ? `🎛️ Cambiar Fase Global a ${nextVal}` : '🕒 Restaurar Fase Automática',
                nextVal
                    ? `¿Seguro que quieres fijar manualmente la fase activa de todo el instituto en Fase ${nextVal}?`
                    : '¿Seguro que quieres volver al cambio automático de fase según el calendario oficial?',
                () => this.setCurrentPhaseOverride(phaseOrNull, true),
                nextVal ? `Sí, activar Fase ${nextVal}` : 'Sí, modo automático'
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('set-cur-phase', 800)) return;
        try {
            const res = await state.saveConfigPatch({ currentPhase: nextVal });
            if (res && res.ok) {
                this.notify(nextVal ? `🎛️ Fase Oficial Activa fijada manualmente en Fase ${nextVal}.` : `🕒 Fase Oficial Activa restaurada a modo automático por calendario.`, "success");
                this.modalManagePhases();
            } else {
                this.notify(`❌ ${res?.error || 'Error al guardar la fase activa.'}`, "error");
            }
        } catch (e) {
            this.notify("Error al guardar la fase activa.", "error");
        }
    },

    async batchSetPhaseState(phaseNum, isOpen, skipConfirm = false) {
        if (!state.user || !state.user.role.startsWith('COORD')) {
            return this.notify("Acceso restringido a Coordinación Docente.", "error");
        }
        const defs = (typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : []).filter(d => (this.getDeliverablePhase ? this.getDeliverablePhase(d.key) : (d.phase || 'I')) === phaseNum);
        if (defs.length === 0) return this.notify("No se encontraron entregables para la Fase " + phaseNum, "warning");
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                isOpen ? `🔓 Abrir Fase ${phaseNum}` : `🔒 Bloquear Fase ${phaseNum}`,
                isOpen
                    ? `¿Abrir de golpe los ${defs.length} entregables de la Fase ${phaseNum} para todo el alumnado?`
                    : `¿Bloquear de golpe los ${defs.length} entregables de la Fase ${phaseNum}? El alumnado no podrá entregar hasta volver a abrirla.`,
                () => this.batchSetPhaseState(phaseNum, isOpen, true),
                isOpen ? 'Sí, Abrir Fase' : 'Sí, Bloquear Fase',
                !isOpen
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('batch-phase-' + phaseNum, 2000)) return;

        const now = Date.now();
        const openIso = isOpen 
            ? (typeof state._toMadridDateTimeInput === 'function' ? state._toMadridDateTimeInput(now - 3600000) : new Date(now - 3600000).toISOString().slice(0, 16))
            : '2099-12-31T23:59';
        const openMsVal = typeof state._parseMadridDateMs === 'function' ? state._parseMadridDateMs(openIso, false) : Date.parse(openIso);

        const nextSchedPatch = {};
        const nextDeadlinesPatch = {};
        defs.forEach(d => {
            const currentSched = state.data?.config?.deliverableSchedule?.[d.key] || {};
            let currentDeadline = currentSched.deadline || state.data?.config?.deadlines?.[d.key] || d.defaultDate;
            const curDeadMs = currentDeadline && typeof state._parseMadridDateMs === 'function'
                ? state._parseMadridDateMs(currentDeadline, true)
                : Date.parse(currentDeadline);
            if (isOpen && (!currentDeadline || (Number.isFinite(curDeadMs) && Number.isFinite(openMsVal) ? curDeadMs < openMsVal : currentDeadline < openIso))) {
                currentDeadline = typeof state._toMadridDateTimeInput === 'function'
                    ? state._toMadridDateTimeInput(now + 30 * 86400000)
                    : new Date(now + 30 * 86400000).toISOString().slice(0, 16);
            }
            nextSchedPatch[d.key] = {
                ...currentSched,
                openDate: openIso,
                deadline: currentDeadline,
                phase: phaseNum,
                updatedAt: now
            };
            if (currentDeadline) {
                nextDeadlinesPatch[d.key] = currentDeadline;
            }
        });

        try {
            const res = await state.saveConfigPatch({
                deliverableSchedule: nextSchedPatch,
                deadlines: nextDeadlinesPatch
            });
            if (res && res.ok) {
                this.notify(`✅ Fase ${phaseNum} ${isOpen ? 'ABIERTA y desbloqueada' : 'BLOQUEADA'} para todos los alumnos.`, "success");
                this.modalManagePhases();
            } else {
                this.notify(`❌ ${res?.error || 'Error al persistir fase en la nube.'}`, "error");
            }
        } catch(e) {
            console.error("Error al actualizar estado de fase:", e);
            this.notify("Error al persistir fase en la nube.", "error");
        }
    },

    renderAdminContractWindowsTab() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) {
            return '<div class="p-4 text-xs text-red-300">Acceso restringido a Coordinación.</div>';
        }
        return `
        <div class="space-y-6">
            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan">
                <h3 class="font-orbitron text-mars-cyan text-sm uppercase tracking-wider font-bold flex items-center gap-2">${marsIcon('handshake', 'w-4 h-4 shrink-0')}<span>Apertura y Cierre de Formalización de Contratos (Fases I–IV)</span></h3>
                <p class="text-xs text-slate-300 mt-1">Control centralizado de las fechas y horarios en los que las startups pueden suscribir contratos comerciales en cada fase. Los contratos ya firmados permanecen intactos e inmutables.</p>
            </div>
            ${typeof this.renderContractWindowsPanel === 'function' ? this.renderContractWindowsPanel('cfg') : ''}
        </div>`;
    },

    renderAdminGamificationTab() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) {
            return '<div class="p-4 text-xs text-red-300">Acceso restringido a Coordinación.</div>';
        }
        const subTab = ['league', 'medals', 'dividends', 'contest'].includes(this.adminGamifSubTab) ? this.adminGamifSubTab : 'league';
        const subNavHtml = `
        <div class="flex flex-wrap gap-2 mb-5 border-b border-mars-border pb-3" role="tablist" aria-label="Subsecciones Gamificación">
            <button type="button" role="tab" aria-selected="${subTab === 'league'}"
                onclick="ui.adminGamifSubTab = 'league'; ui.render();"
                class="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black uppercase tracking-wider border transition-all ${subTab === 'league' ? 'bg-emerald-400 text-black border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.3)]' : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'}">
                ${typeof marsIcon === 'function' ? marsIcon('trophy', 'w-4 h-4 shrink-0') : ''}<span>Clasificación & IGE</span>
            </button>
            <button type="button" role="tab" aria-selected="${subTab === 'medals'}"
                onclick="ui.adminGamifSubTab = 'medals'; ui.render();"
                class="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black uppercase tracking-wider border transition-all ${subTab === 'medals' ? 'bg-amber-400 text-black border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.3)]' : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'}">
                ${typeof marsIcon === 'function' ? marsIcon('medal', 'w-4 h-4 shrink-0') : ''}<span>Medallas y Exclusivas</span>
            </button>
            <button type="button" role="tab" aria-selected="${subTab === 'dividends'}"
                onclick="ui.adminGamifSubTab = 'dividends'; ui.render();"
                class="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-wider border transition-all ${subTab === 'dividends' ? 'bg-mars-cyan text-black border-mars-cyan shadow-[0_0_10px_rgba(0,240,255,0.3)]' : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'}">
                ${typeof marsIcon === 'function' ? marsIcon('coins', 'w-4 h-4 shrink-0') : ''}<span>Dividendos Fase II</span>
            </button>
            <button type="button" role="tab" aria-selected="${subTab === 'contest'}"
                onclick="ui.adminGamifSubTab = 'contest'; ui.render();"
                class="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-wider border transition-all ${subTab === 'contest' ? 'bg-mars-green text-black border-mars-green shadow-[0_0_10px_rgba(0,255,102,0.3)]' : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'}">
                ${typeof marsIcon === 'function' ? marsIcon('flag', 'w-4 h-4 shrink-0') : ''}<span>Fase V: Concurso Final</span>
            </button>
        </div>`;

        if (subTab === 'league') {
            return `<div class="space-y-5">${subNavHtml}${this.renderAdminGamifLeagueSubTab()}</div>`;
        }
        if (subTab === 'medals') {
            return `<div class="space-y-5">${subNavHtml}${this.renderAdminGamifMedalsSubTab()}</div>`;
        }
        if (subTab === 'contest') {
            const contestHtml = typeof this.renderAdminContest === 'function'
                ? this.renderAdminContest()
                : '<div class="terminal-border bg-mars-card p-6 text-xs text-mars-magenta">Módulo de Fase V no cargado. Recarga la página con Ctrl+F5.</div>';
            return `<div class="space-y-5">${subNavHtml}${contestHtml}</div>`;
        }
        return `
        <div class="space-y-6">
            ${subNavHtml}
            ${typeof this.renderDividendsAdminPanel === 'function' ? this.renderDividendsAdminPanel() : ''}
        </div>`;
    },

    _renderGamifClassFilterBar() {
        const activeCls = this.currentClassFilter || 'ALL';
        const label = activeCls === 'ALL'
            ? `${typeof marsIcon === 'function' ? marsIcon('globe', 'w-3.5 h-3.5 shrink-0') : ''}<span>Promoción (A–F)</span>`
            : (activeCls === 'TEST'
                ? `${typeof marsIcon === 'function' ? marsIcon('flask', 'w-3.5 h-3.5 shrink-0') : ''}<span>TEST</span>`
                : `<span>Clase ${activeCls}</span>`);
        return `<div class="text-xs font-mono text-slate-300 uppercase inline-flex items-center gap-1.5"><span>Filtro activo:</span><strong class="text-mars-cyan inline-flex items-center gap-1">${label}</strong></div>`;
    },

    _getGamifFilteredCompanies() {
        const clsFilter = this.currentClassFilter || 'ALL';
        const companies = state.data?.companies || {};
        return Object.entries(companies).filter(([cid, co]) => {
            if (!co) return false;
            const isTest = Boolean(co.isTestCompany || String(co.classGroup || '').toUpperCase() === 'TEST' || cid === 'sandbox_master' || cid === 'sandbox_student');
            if (clsFilter === 'ALL' || clsFilter === 'PROMO') return !isTest;
            if (clsFilter === 'TEST') return isTest;
            return !isTest && String(co.classGroup || 'A').toUpperCase() === clsFilter;
        });
    },

    renderAdminGamifLeagueSubTab() {
        const filtered = this._getGamifFilteredCompanies();
        const rows = filtered.map(([cid, co]) => {
            const cm = co.cardMetrics || {};
            const ige = Number(cm.ige ?? cm.igePublic ?? 0);
            const igePublicVal = cm.igePublic !== undefined ? Number(cm.igePublic) : null;
            const tierNum = Number(cm.tier || 1);
            const tierMeta = (typeof gamification !== 'undefined' && gamification.getTierMeta) ? gamification.getTierMeta(tierNum) : { badgeLabel: `N${tierNum}/4`, badgeClass: 'bg-slate-800 border-slate-600 text-slate-200' };
            const bestE = Number(cm.bestE ?? 0);
            const medalsCount = Number(cm.medalsCount ?? Object.keys(co.achievements || {}).length);
            const activeTotal = Number(cm.activeMedalsTotal ?? 0);
            const medalsOn = Boolean(typeof gamification !== 'undefined' && gamification.isFeatureEnabled && gamification.isFeatureEnabled('medals', state.data?.config, co, cid));
            const hasBreakdown = Boolean(cm.igeBreakdown);
            return {
                cid,
                co,
                name: co.name || cid,
                cls: String(co.classGroup || 'A').toUpperCase(),
                ige,
                igePublicVal,
                tierMeta,
                bestE,
                medalsCount,
                activeTotal,
                medalsOn,
                hasMetrics: Boolean(co.cardMetrics),
                hasBreakdown
            };
        }).sort((a, b) => (b.ige - a.ige) || (b.bestE - a.bestE) || a.name.localeCompare(b.name, 'es'));

        const isCoordUser = Boolean(this._isCoordUser ? this._isCoordUser() : (state.user?.admin && (state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD'))));
        const lwCfg = (state.data?.config?.leagueWeights && typeof state.data.config.leagueWeights === 'object') ? state.data.config.leagueWeights : {};
        const curFloorH = Number.isFinite(Number(lwCfg.techFloorH)) && Number(lwCfg.techFloorH) > 0 ? Number(lwCfg.techFloorH) : 8000;
        const curFloorHMeters = Math.round((curFloorH / 1000) * 100) / 100;
        const curFloorE = Number.isFinite(Number(lwCfg.techFloorE)) && Number(lwCfg.techFloorE) > 0 ? Number(lwCfg.techFloorE) : 20;
        const curFlightsTarget = Number.isFinite(Number(lwCfg.techFlightsTarget)) && Number(lwCfg.techFlightsTarget) >= 1 ? Math.round(Number(lwCfg.techFlightsTarget)) : 3;
        const fmtNumEs = (n, maxDec = 2) => {
            const p = Math.pow(10, maxDec);
            return String(Math.round(Number(n) * p) / p).replace('.', ',');
        };
        const fmtMetersEs = (mm) => {
            const m = Math.round((Number(mm) / 1000) * 100) / 100;
            return (Number.isInteger(m) ? m.toFixed(1) : String(m)).replace('.', ',');
        };
        const ico = (k, c = 'w-4 h-4') => (typeof marsIcon === 'function' ? marsIcon(k, c) : '');

        const techBenchmarksCardHtml = isCoordUser ? `
            <details id="coord-tech-benchmarks-details" class="bg-slate-950/70 border border-slate-800 rounded">
                <summary class="min-h-[44px] w-full px-3 py-2 cursor-pointer flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-200 hover:text-mars-cyan select-none">
                    <span class="inline-flex items-center gap-1.5 font-bold">${ico('sliders', 'w-4 h-4 text-mars-cyan')}<span>Baremo Técnico (Suelo Mínimo)</span></span>
                    <span class="text-[11px] text-slate-400">Actual: ${this.escapeHTML(fmtMetersEs(curFloorH))} m · E ${this.escapeHTML(fmtNumEs(curFloorE))} · ${this.escapeHTML(String(curFlightsTarget))} vuelos ▾</span>
                </summary>
                <div class="p-3 pt-2 border-t border-slate-800 space-y-3">
                    <p class="text-[11px] font-sans text-slate-300 leading-relaxed">Evita que el primer vuelo de la promoción dispare el IGE Técnico al 100 %. Mientras nadie supere el suelo, se evalúa contra esta referencia; al haber ≥ 5 startups con vuelo verificado en la promoción, se adapta suavemente con 90 % P90 + 10 % Máx (siempre con el suelo como mínimo). Los Duelos ya abiertos mantienen su baremo congelado.</p>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                        <div>
                            <label for="coord-tech-floor-h-m" class="block text-[11px] font-mono uppercase text-slate-300 mb-1">Altura suelo (m · 1–50)</label>
                            <input id="coord-tech-floor-h-m" type="text" inputmode="decimal" value="${this.escapeAttr(fmtNumEs(curFloorHMeters))}" class="min-h-[44px] w-full bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white font-mono rounded outline-none focus:border-mars-cyan">
                        </div>
                        <div>
                            <label for="coord-tech-floor-e" class="block text-[11px] font-mono uppercase text-slate-300 mb-1">Eficiencia E suelo (1–200)</label>
                            <input id="coord-tech-floor-e" type="text" inputmode="decimal" value="${this.escapeAttr(fmtNumEs(curFloorE))}" class="min-h-[44px] w-full bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white font-mono rounded outline-none focus:border-mars-cyan">
                        </div>
                        <div>
                            <label for="coord-tech-flights-target" class="block text-[11px] font-mono uppercase text-slate-300 mb-1">Meta vuelos verif. (1–10)</label>
                            <input id="coord-tech-flights-target" type="number" inputmode="numeric" min="1" max="10" step="1" value="${this.escapeAttr(String(curFlightsTarget))}" class="min-h-[44px] w-full bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white font-mono rounded outline-none focus:border-mars-cyan">
                        </div>
                    </div>
                    <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
                        <button type="button" id="btn-reset-tech-benchmarks" onclick="ui.resetTechBenchmarksDefaults()" class="min-h-[44px] px-3 py-2 bg-slate-900 border border-slate-700 hover:border-mars-cyan text-slate-200 hover:text-white text-xs font-bold uppercase rounded transition-colors inline-flex items-center justify-center gap-1.5">${ico('refresh', 'w-4 h-4')}<span>Restaurar (8 m · E 20 · 3)</span></button>
                        <button type="button" id="btn-save-tech-benchmarks" onclick="ui.saveTechBenchmarksFromUI()" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black hover:bg-white text-xs font-black uppercase rounded transition-colors inline-flex items-center justify-center gap-1.5">${ico('save', 'w-4 h-4')}<span>Guardar y recalcular IGE</span></button>
                    </div>
                </div>
            </details>` : '';

        return `
        <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-emerald-400 space-y-4">
            <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 border-b border-mars-border pb-3">
                <div>
                    <h3 class="font-orbitron text-emerald-300 text-sm uppercase tracking-wider font-bold flex items-center gap-2">${marsIcon('trophy', 'w-4 h-4 shrink-0')}<span>Clasificación General — Liga Aeroespacial (IGE 0–100)</span></h3>
                    <p class="text-xs text-slate-300 mt-0.5">Pulsa cualquier fila para abrir su <strong>Carta Oficial completa</strong> (anverso + reverso exacto + PDF) o usa <strong>🔍 IGE</strong> para inspeccionar el cálculo punto a punto.</p>
                </div>
                ${this._renderGamifClassFilterBar()}
            </div>
            ${techBenchmarksCardHtml}
            ${rows.length === 0 ? `
                <div class="p-6 text-center text-xs text-slate-400 bg-slate-950/60 border border-slate-800 rounded">
                    No hay startups en el filtro seleccionado.
                </div>
            ` : `
            <p class="sm:hidden text-[11px] font-mono text-slate-400 mb-1">↔ Desliza horizontalmente para ver todas las columnas</p>
            <div class="overflow-x-auto table-responsive-container max-h-[65dvh] sm:max-h-[600px] overflow-y-auto border border-slate-800 rounded">
                <table class="w-full text-left border-separate border-spacing-0 text-xs">
                    <thead class="sticky top-0 bg-slate-900 z-20 text-[11px] font-mono uppercase text-slate-300">
                        <tr>
                            <th class="p-2.5 sticky top-0 left-0 bg-slate-900 z-30 border-b border-slate-700"># · Startup</th>
                            <th class="p-2.5 text-center sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Clase</th>
                            <th class="p-2.5 sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Nivel</th>
                            <th class="p-2.5 text-right sticky top-0 bg-slate-900 z-20 border-b border-slate-700">IGE</th>
                            <th class="p-2.5 text-right sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Mejor E</th>
                            <th class="p-2.5 text-center sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Medallas</th>
                            <th class="p-2.5 text-right sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Acciones</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-800/80">
                        ${rows.map((r, idx) => `
                        <tr role="button" tabindex="0" aria-label="Ver carta de ${this.escapeAttr(r.name)}" onclick="ui.openCompanyCardModal('${this.escapeJsArg(r.cid)}', true)" class="cursor-pointer hover:bg-slate-800/60 transition-colors bg-black/40">
                            <td class="p-2.5 sticky left-0 bg-slate-950 z-10 font-bold text-mars-cyan uppercase whitespace-nowrap max-w-[145px] sm:max-w-[220px]">
                                <div class="flex items-center gap-2 min-w-0">
                                    <span class="font-mono font-black w-5 shrink-0 text-center ${idx === 0 ? 'text-amber-300' : (idx === 1 ? 'text-slate-200' : (idx === 2 ? 'text-amber-600' : 'text-slate-400'))}">${idx + 1}</span>
                                    ${this.renderCompanyAvatarHtml(r.co, 'w-7 h-7 sm:w-8 sm:h-8')}
                                    <span class="truncate">${this.escapeHTML(r.name)}</span>
                                </div>
                            </td>
                            <td class="p-2.5 text-center font-mono text-slate-300">${this.escapeHTML(r.cls)}</td>
                            <td class="p-2.5 whitespace-nowrap"><span class="px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${r.tierMeta.badgeClass}">${this.escapeHTML(r.tierMeta.badgeLabel)}</span></td>
                            <td class="p-2.5 text-right font-mono font-black text-white whitespace-nowrap">${r.hasMetrics ? `${r.ige.toFixed(1)}${(r.igePublicVal !== null && r.igePublicVal.toFixed(1) !== r.ige.toFixed(1)) ? `<span class="block text-[10px] font-normal text-slate-400">Púb: ${r.igePublicVal.toFixed(1)}</span>` : ''}` : '--'}</td>
                            <td class="p-2.5 text-right font-mono text-emerald-300 whitespace-nowrap">${r.bestE.toFixed(2)}</td>
                            <td class="p-2.5 text-center font-mono text-amber-300 whitespace-nowrap">${(r.medalsOn && r.activeTotal > 0) ? `<span class="inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('medal', 'w-3.5 h-3.5 shrink-0') : ''}<span>${r.medalsCount} / ${r.activeTotal}</span></span>` : `<span class="inline-flex items-center justify-center gap-1">${typeof marsIcon === 'function' ? marsIcon('medal', 'w-3.5 h-3.5 shrink-0') : ''}<span>Próximamente</span></span>`}</td>
                            <td class="p-2.5 text-right whitespace-nowrap">
                                <div class="inline-flex items-center gap-1.5" onclick="event.stopPropagation()">
                                    <button type="button" onclick="ui.openIgeBreakdownModal('${this.escapeJsArg(r.cid)}')" ${r.hasBreakdown ? '' : 'disabled'} title="Ver desglose detallado del IGE"
                                        class="min-h-[44px] px-2.5 py-1 text-[11px] font-bold uppercase rounded border transition-colors inline-flex items-center gap-1 ${r.hasBreakdown ? 'bg-slate-900 border-emerald-500/60 text-emerald-300 hover:bg-emerald-400 hover:text-black' : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'}">
                                        ${marsIcon('search', 'w-4 h-4 shrink-0')}<span>IGE</span>
                                    </button>
                                    <button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(r.cid)}', true)" title="Abrir Carta Oficial"
                                        class="min-h-[44px] px-2.5 py-1 text-[11px] font-bold uppercase rounded border bg-slate-900 border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black transition-colors inline-flex items-center gap-1">
                                        ${marsIcon('award', 'w-4 h-4 shrink-0')}<span>Carta</span>
                                    </button>
                                </div>
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>`}
        </div>`;
    },

    resetTechBenchmarksDefaults() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const elH = document.getElementById('coord-tech-floor-h-m');
        const elE = document.getElementById('coord-tech-floor-e');
        const elF = document.getElementById('coord-tech-flights-target');
        if (elH) elH.value = '8';
        if (elE) elE.value = '20';
        if (elF) elF.value = '3';
        this.notify('Valores por defecto cargados (8 m · E 20 · 3 vuelos). Pulsa «Guardar y recalcular IGE» para aplicarlos.', 'info');
    },

    async saveTechBenchmarksFromUI() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;

        const elH = document.getElementById('coord-tech-floor-h-m');
        const elE = document.getElementById('coord-tech-floor-e');
        const elF = document.getElementById('coord-tech-flights-target');
        const rawH = String(elH ? elH.value : '').trim().replace(',', '.');
        const rawE = String(elE ? elE.value : '').trim().replace(',', '.');
        const rawF = String(elF ? elF.value : '').trim().replace(',', '.');

        const hMeters = Number(rawH);
        if (!rawH || !Number.isFinite(hMeters) || hMeters < 1 || hMeters > 50) {
            return this.notify('La altura suelo debe estar entre 1 y 50 metros.', 'warning');
        }
        const floorE = Number(rawE);
        if (!rawE || !Number.isFinite(floorE) || floorE < 1 || floorE > 200) {
            return this.notify('La eficiencia E suelo debe estar entre 1 y 200 mm/€v.', 'warning');
        }
        const flightsTarget = Number(rawF);
        if (!rawF || !Number.isFinite(flightsTarget) || !Number.isInteger(flightsTarget) || flightsTarget < 1 || flightsTarget > 10) {
            return this.notify('La meta de vuelos verificados debe ser un número entero entre 1 y 10.', 'warning');
        }

        if (this.acquireActionLock && !this.acquireActionLock('save-tech-benchmarks', 1500)) return;

        const techFloorH = Math.round(hMeters * 1000 * 10) / 10;
        const techFloorE = Math.round(floorE * 100) / 100;
        const hLabel = (Number.isInteger(Math.round((techFloorH / 1000) * 100) / 100)
            ? (Math.round((techFloorH / 1000) * 100) / 100).toFixed(1)
            : String(Math.round((techFloorH / 1000) * 100) / 100)).replace('.', ',');
        const eLabel = String(techFloorE).replace('.', ',');
        const btn = document.getElementById('btn-save-tech-benchmarks');
        if (btn) btn.disabled = true;
        try {
            const res = await state.saveTechBenchmarks({ techFloorH, techFloorE, techFlightsTarget: flightsTarget });
            if (res && res.ok) {
                this.notify(`Baremo técnico actualizado (${hLabel} m · E ${eLabel} · ${flightsTarget} vuelos) e IGE recalculado.`, 'success');
                if (typeof this.render === 'function') this.render();
            } else {
                this.notify(res?.message || 'No se pudo guardar el baremo técnico en el servidor.', 'error');
            }
        } finally {
            if (btn) btn.disabled = false;
        }
    },

    renderAdminGamifMedalsSubTab() {
        const allCompanies = state.data?.companies || {};
        const defs = (typeof ACHIEVEMENTS_DEF !== 'undefined' && Array.isArray(ACHIEVEMENTS_DEF)) ? ACHIEVEMENTS_DEF : [];
        const defMap = {};
        defs.forEach(d => { if (d && d.code) defMap[d.code] = d; });

        // 5 Exclusivas / Robables (EXC_01–05) en Promoción (excluyendo TEST)
        const exclusives = defs.filter(d => d && d.category === 'EXCLUSIVO');
        const excHolders = {};
        Object.entries(allCompanies).forEach(([cid, co]) => {
            if (!co) return;
            const isTest = Boolean(co.isTestCompany || String(co.classGroup || '').toUpperCase() === 'TEST' || cid === 'sandbox_master' || cid === 'sandbox_student');
            if (isTest) return;
            const achs = co.achievements || {};
            exclusives.forEach(ex => {
                if (achs[ex.code]) {
                    excHolders[ex.code] = excHolders[ex.code] || [];
                    excHolders[ex.code].push({ cid, name: co.name || cid, cls: String(co.classGroup || 'A').toUpperCase() });
                }
            });
        });

        const filtered = this._getGamifFilteredCompanies();
        const rows = filtered.map(([cid, co]) => {
            const achs = co.achievements || {};
            const codes = Object.keys(achs);
            let rolCnt = 0, glbCnt = 0, excCnt = 0, secCnt = 0;
            codes.forEach(c => {
                const cat = defMap[c]?.category || '';
                if (cat === 'ROL') rolCnt++;
                else if (cat === 'GLOBAL') glbCnt++;
                else if (cat === 'EXCLUSIVO') excCnt++;
                else if (cat === 'SECRETO') secCnt++;
            });
            const activeTotal = Number(co.cardMetrics?.activeMedalsTotal ?? ((typeof gamification !== 'undefined' && gamification.getActiveAchievementsDef) ? gamification.getActiveAchievementsDef(state.data?.config, co, cid).length : 0));
            return {
                cid,
                co,
                name: co.name || cid,
                cls: String(co.classGroup || 'A').toUpperCase(),
                total: codes.length,
                activeTotal,
                rolCnt,
                glbCnt,
                excCnt,
                secCnt
            };
        }).sort((a, b) => (b.total - a.total) || a.name.localeCompare(b.name, 'es'));

        return `
        <div class="space-y-5">
            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-amber-400 space-y-3">
                <div>
                    <h3 class="font-orbitron text-amber-300 text-sm uppercase tracking-wider font-bold flex items-center gap-2">${marsIcon('award', 'w-4 h-4 shrink-0')}<span>Medallas Exclusivas y Robables (EXC_01–05 · Promoción A–F)</span></h3>
                    <p class="text-xs text-slate-300 mt-0.5">Titulares actuales de las 5 distinciones competitivas de la promoción.</p>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    ${exclusives.map(ex => {
                        const holders = excHolders[ex.code] || [];
                        return `
                        <div class="bg-slate-950/80 border border-slate-800 rounded p-3 space-y-2">
                            <div class="flex items-center justify-between gap-1">
                                <span class="font-mono text-[10px] font-bold text-amber-300">${this.escapeHTML(ex.code)}</span>
                                ${ex.stealable ? '<span class="px-1.5 py-0.5 text-[10px] font-mono bg-red-950/70 border border-mars-magenta/40 text-red-300 rounded uppercase">Robable</span>' : ''}
                            </div>
                            <div class="text-xs font-bold text-white leading-snug">${this.escapeHTML(ex.name)}</div>
                            ${holders.length > 0 ? holders.map(h => `
                                <button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(h.cid)}', true)"
                                    class="min-h-[44px] w-full text-left px-2.5 py-1.5 rounded bg-emerald-950/50 border border-emerald-500/40 text-emerald-200 hover:bg-emerald-900/60 text-[11px] font-bold uppercase transition-colors inline-flex items-center gap-1">
                                    ${typeof marsIcon === 'function' ? marsIcon('medal', 'w-3.5 h-3.5 shrink-0') : ''}<span>${this.escapeHTML(h.name)} (${this.escapeHTML(h.cls)})</span>
                                </button>
                            `).join('') : `<div class="text-[11px] font-mono text-slate-500 py-1">Vacante</div>`}
                        </div>`;
                    }).join('')}
                </div>
            </div>

            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan space-y-4">
                <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 border-b border-mars-border pb-3">
                    <div>
                        <h3 class="font-orbitron text-mars-cyan text-sm uppercase tracking-wider font-bold flex items-center gap-2">${marsIcon('medal', 'w-4 h-4 shrink-0')}<span>Medallero por Empresa</span></h3>
                        <p class="text-xs text-slate-300 mt-0.5">Resumen por categoría (Rol, Global, Exclusivas, Secretas). Pulsa una fila para abrir su Carta y Vitrina.</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        ${this._renderGamifClassFilterBar()}
                        ${(state.user?.isCoordinator || String(state.user?.role || '').toUpperCase().startsWith('COORD')) ? `<button type="button" onclick="ui.recalculateMedalsNow()" class="min-h-[44px] px-3 py-1.5 bg-amber-400 hover:bg-white text-black font-black text-xs uppercase rounded transition-colors inline-flex items-center gap-1">${marsIcon('refresh', 'w-4 h-4 shrink-0')}<span>Recalcular Medallas</span></button>` : ''}
                    </div>
                </div>
                ${rows.length === 0 ? `
                    <div class="p-6 text-center text-xs text-slate-400 bg-slate-950/60 border border-slate-800 rounded">
                        No hay startups en el filtro seleccionado.
                    </div>
                ` : `
                <p class="sm:hidden text-[11px] font-mono text-slate-400 mb-1">↔ Desliza horizontalmente para ver todas las columnas</p>
                <div class="overflow-x-auto table-responsive-container max-h-[65dvh] sm:max-h-[600px] overflow-y-auto border border-slate-800 rounded">
                    <table class="w-full text-left border-separate border-spacing-0 text-xs">
                        <thead class="sticky top-0 bg-slate-900 z-20 text-[11px] font-mono uppercase text-slate-300">
                            <tr>
                                <th class="p-2.5 sticky top-0 left-0 bg-slate-900 z-30 border-b border-slate-700">Startup</th>
                                <th class="p-2.5 text-center sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Clase</th>
                                <th class="p-2.5 text-center sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Total</th>
                                <th class="p-2.5 text-center sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Rol</th>
                                <th class="p-2.5 text-center sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Global</th>
                                <th class="p-2.5 text-center sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Exclusivas</th>
                                <th class="p-2.5 text-center sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Secretas</th>
                                <th class="p-2.5 text-right sticky top-0 bg-slate-900 z-20 border-b border-slate-700">Detalle</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-800/80">
                            ${rows.map(r => `
                            <tr role="button" tabindex="0" aria-label="Ver carta de ${this.escapeAttr(r.name)}" onclick="ui.openCompanyCardModal('${this.escapeJsArg(r.cid)}', true)" class="cursor-pointer hover:bg-slate-800/60 transition-colors bg-black/40">
                                <td class="p-2.5 sticky left-0 bg-slate-950 z-10 font-bold text-mars-cyan uppercase whitespace-nowrap max-w-[135px] sm:max-w-[200px]">
                                <div class="flex items-center gap-2 min-w-0">
                                    ${this.renderCompanyAvatarHtml(r.co, 'w-7 h-7 sm:w-8 sm:h-8')}
                                    <span class="truncate">${this.escapeHTML(r.name)}</span>
                                </div>
                            </td>
                                <td class="p-2.5 text-center font-mono text-slate-300">${this.escapeHTML(r.cls)}</td>
                                <td class="p-2.5 text-center font-mono font-black text-amber-300 whitespace-nowrap">${r.total}${r.activeTotal > 0 ? ` / ${r.activeTotal}` : ''}</td>
                                <td class="p-2.5 text-center font-mono text-slate-200">${r.rolCnt}</td>
                                <td class="p-2.5 text-center font-mono text-slate-200">${r.glbCnt}</td>
                                <td class="p-2.5 text-center font-mono ${r.excCnt > 0 ? 'text-amber-300 font-bold' : 'text-slate-500'}">${r.excCnt}</td>
                                <td class="p-2.5 text-center font-mono ${r.secCnt > 0 ? 'text-mars-pink-soft font-bold' : 'text-slate-500'}">${r.secCnt}</td>
                                <td class="p-2.5 text-right whitespace-nowrap">
                                    <button type="button" onclick="event.stopPropagation(); ui.openCompanyCardModal('${this.escapeJsArg(r.cid)}', true)"
                                        class="min-h-[44px] px-3 py-1 text-[11px] font-bold uppercase rounded border bg-slate-900 border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black transition-colors">
                                        🃏 Vitrina / Carta
                                    </button>
                                </td>
                            </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
                `}
            </div>
        </div>`;
    },

    openIgeBreakdownModal(cid) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const co = state.data?.companies?.[cid];
        const bd = co?.cardMetrics?.igeBreakdown;
        if (!co || !bd) {
            return this.notify("Desglose IGE aún no disponible para esta empresa (recarga o espera a la próxima sincronización).", "info");
        }
        const blocks = Array.isArray(bd.blocks) ? bd.blocks : [];
        const barsBd = (bd.barsBreakdown && typeof bd.barsBreakdown === 'object') ? bd.barsBreakdown : null;
        const barOrder = ['CEO', 'TEC', 'FIN', 'OPS', 'MKT'];
        const barColorClass = (val) => val >= 78 ? 'text-mars-pink-soft' : (val >= 65 ? 'text-amber-400' : (val >= 50 ? 'text-mars-cyan' : 'text-slate-300'));
        const barBgClass = (val) => val >= 78 ? 'bg-mars-magenta' : (val >= 65 ? 'bg-amber-400' : (val >= 50 ? 'bg-mars-cyan' : 'bg-slate-400'));
        const pen = bd.penalties || { totalPts: 0, capPts: 15, items: [] };
        const formatBlockDetail = (b) => {
            const d = b.detail || {};
            if (b.key === 'tech') {
                let normSuffix = '';
                if (d.techNormModeH === 'p90_hybrid' || d.techNormModeE === 'p90_hybrid') {
                    const hPart = d.techNormModeH === 'p90_hybrid'
                        ? `H: P90 ${Number(d.promoP90H || 0).toFixed(0)} / Máx ${Number(d.promoMaxH || 0).toFixed(0)} mm [n=${Number(d.sampleSizeH || 0)}]`
                        : `H: Máx ${Number(d.promoMaxH || 0).toFixed(0)} mm [n=${Number(d.sampleSizeH || 0)}]`;
                    const ePart = d.techNormModeE === 'p90_hybrid'
                        ? `E: P90 ${Number(d.promoP90E || 0).toFixed(2)} / Máx ${Number(d.promoMaxE || 0).toFixed(2)} [n=${Number(d.sampleSizeE || 0)}]`
                        : `E: Máx ${Number(d.promoMaxE || 0).toFixed(2)} [n=${Number(d.sampleSizeE || 0)}]`;
                    normSuffix = ` · Ref. 90% P90 / 10% Máx (${hPart}; ${ePart})`;
                } else if (d.sampleSizeH !== undefined) {
                    const fallbackHint = (d.techNormModeH === 'max_fallback' || d.techNormModeE === 'max_fallback') ? ' < 5' : '';
                    normSuffix = ` · Ref. Máx (nH=${Number(d.sampleSizeH || 0)}, nE=${Number(d.sampleSizeE || 0)}${fallbackHint})`;
                }
                const isV3Floor = !d.techFormulaVersion || d.techFormulaVersion === 'v3_floor_p90';
                const flightsTargetSuffix = (isV3Floor && Number(d.techFlightsTarget || 0) > 0) ? `/${Number(d.techFlightsTarget)}` : '';
                const floorHVal = Math.round((Number(d.techFloorH || 0) / 1000) * 100) / 100;
                const floorHLabel = (Number.isInteger(floorHVal) ? floorHVal.toFixed(1) : String(floorHVal)).replace('.', ',');
                const floorEVal = Math.round(Number(d.techFloorE || 0) * 100) / 100;
                const floorELabel = String(floorEVal).replace('.', ',');
                const floorSuffix = (isV3Floor && (Number(d.techFloorH || 0) > 0 || Number(d.techFloorE || 0) > 0))
                    ? ` · Suelo: ${floorHLabel} m / E ${floorELabel}`
                    : '';
                return `Mejor E: ${Number(d.bestE || 0).toFixed(2)} · Altura máx: ${Number(d.maxHeightMm || 0)} mm · Vuelos verif.: ${Number(d.verifiedFlights || 0)}${flightsTargetSuffix}${Number(d.pendingVideoFlights || 0) > 0 ? ` (+${Number(d.pendingVideoFlights)} pend.)` : ''}${d.tecEarlyRatio !== undefined ? ` · Hitos ing.: ${Math.round(Number(d.tecEarlyRatio || 0) * 100)}%` : ''}${normSuffix}${floorSuffix}`;
            }
            if (b.key === 'econ') return `Saldo: ${Number(d.balance || 0).toFixed(0)} €v · Contratos: ${d.completedContracts || 0}/${d.contractsDenom || 4}${Number(d.signedContracts || 0) > 0 ? ` (+${Number(d.signedContracts)} en curso)` : ''} · Sponsor: ${d.sponsorTier || 'Ninguno'}${Number(d.activeMktCampaigns || 0) > 0 ? ` · Campañas MKT: ${Number(d.activeMktCampaigns)}` : ''}${d.hasFirstPurchase === false ? ' · Liquidez pendiente de 1.ª compra' : (d.purchaseActivityFactor !== undefined && Number(d.purchaseActivityFactor) < 1 ? ` · Actividad compras: ${Math.round(Number(d.purchaseActivityFactor) * 100)}%` : '')}`;
            if (b.key === 'acad') {
                const subEntries = Object.entries(d.bySubject || {}).map(([k, v]) => {
                    const covVal = d.coverageBySubject && d.coverageBySubject[k] !== undefined
                        ? ` (${Math.round(Number(d.coverageBySubject[k]) * 100)}%)`
                        : '';
                    return `${k}: ${Number(v).toFixed(1)}${covVal}`;
                }).join(' · ');
                const covPrefix = d.coveragePct !== undefined ? `Cobertura Acta: ${Number(d.coveragePct).toFixed(1)}% · ` : '';
                const avgPrefix = (d.avg10 !== undefined && Number(d.evaluatedSubjects || 0) > 0) ? `Media eval.: ${Number(d.avg10).toFixed(1)}/10 · ` : '';
                return `${covPrefix}${avgPrefix}Materias evaluadas: ${d.evaluatedSubjects || 0}${subEntries ? ` (${subEntries})` : ''}`;
            }
            if (b.key === 'brand') return `${Number(d.activeMktCampaigns || 0) > 0 ? `Campañas: ${Number(d.activeMktCampaigns)} · ` : ''}Acciones MKT: ${Math.round(Number(d.mktActionRatio || 0) * 100)}% · Identidad (Logo/Eslogan): ${Math.round(Number(d.brandReadyRatio || 0) * 100)}% · Notas prensa pub.: ${d.prPubCount || 0} · Lecturas Órbita: ${d.orbitaReads || 0}`;
            if (b.key === 'culture') return `Medallas: ${d.medalsCount || 0}/${d.activeTotal || 0} · Puntualidad: ${Math.round(Number(d.punctualityRatio || 0) * 100)}% · IA aprob.: ${d.validAiCount || 0}${d.opsWorkshopRatio !== undefined ? ` · Taller/Órdenes: ${Math.round(Number(d.opsWorkshopRatio || 0) * 100)}%` : ''} · B2B: ${d.b2bOps || 0}`;
            return '';
        };

        const html = `
        <div class="space-y-4 text-xs">
            <div class="grid grid-cols-3 gap-2 text-center">
                <div class="bg-slate-950 border border-slate-800 rounded p-2.5">
                    <div class="text-[10px] font-mono text-slate-400 uppercase">Suma Bruta</div>
                    <div class="text-lg font-orbitron font-black text-white">${Number(bd.rawIge || 0).toFixed(1)}</div>
                </div>
                <div class="bg-slate-950 border border-mars-magenta/50 rounded p-2.5">
                    <div class="text-[10px] font-mono text-red-300 uppercase">Penalizaciones</div>
                    <div class="text-lg font-orbitron font-black text-red-300">-${Number(pen.totalPts || 0).toFixed(1)}</div>
                </div>
                <div class="bg-emerald-950/30 border border-emerald-500/50 rounded p-2.5">
                    <div class="text-[10px] font-mono text-emerald-300 uppercase">IGE Final</div>
                    <div class="text-lg font-orbitron font-black text-emerald-300">${Number(bd.finalIge || 0).toFixed(1)}</div>
                </div>
            </div>

            <div class="space-y-2.5">
                ${blocks.map(b => {
                    const pct = b.maxPoints > 0 ? Math.min(100, Math.round((b.points / b.maxPoints) * 100)) : 0;
                    return `
                    <div class="bg-slate-950/80 border border-slate-800 rounded p-3 space-y-1.5">
                        <div class="flex flex-wrap justify-between items-center gap-1">
                            <span class="font-bold text-white uppercase">${this.escapeHTML(b.label)} <span class="text-[10px] font-mono text-slate-400">(peso ${b.weight}%)</span></span>
                            <span class="font-mono font-black text-mars-cyan">${Number(b.points).toFixed(1)} / ${Number(b.maxPoints).toFixed(1)} pts</span>
                        </div>
                        <div class="w-full h-2 bg-slate-900 rounded overflow-hidden">
                            <div class="h-full bg-mars-cyan" style="width: ${pct}%;"></div>
                        </div>
                        <div class="text-[11px] font-mono text-slate-300">${this.escapeHTML(formatBlockDetail(b))}</div>
                    </div>`;
                }).join('')}
            </div>

            ${barsBd ? `
            <div class="bg-slate-950/80 border border-cyan-900/50 rounded p-3 space-y-2">
                <div class="flex flex-wrap justify-between items-center gap-1">
                    <span class="font-bold text-mars-cyan uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Desglose de las 5 Barras Departamentales</span></span>
                    <span class="text-[10px] font-mono text-slate-400">Pincha cada rol para ver su cálculo</span>
                </div>
                <div class="space-y-1.5">
                    ${barOrder.map(rk => {
                        const b = barsBd[rk];
                        if (!b) return '';
                        const val = Number(b.value || 30);
                        const pct = Math.max(0, Math.min(100, Math.round(val)));
                        const acadText = b.acadPts !== null && b.acadPts !== undefined
                            ? `+${Number(b.acadPts).toFixed(1)} (25%)`
                            : 'En espera (sin nota)';
                        const gradesEntries = Object.entries(b.acadGrades || {}).map(([sk, sv]) => {
                            const sCov = b.acadSubjectCoverage && b.acadSubjectCoverage[sk] !== undefined
                                ? ` (${Math.round(Number(b.acadSubjectCoverage[sk]))}%)`
                                : '';
                            return `${sk}: ${Number(sv).toFixed(1)}${sCov}`;
                        }).join(' · ');
                        const roleCovSuffix = (b.acadCoveragePct !== undefined && b.acadPts !== null && b.acadPts !== undefined)
                            ? ` · Cobertura rol: ${Math.round(Number(b.acadCoveragePct))}%`
                            : '';
                        const subjsList = Array.isArray(b.acadSubjects) ? b.acadSubjects.join('/') : '';
                        const comps = Array.isArray(b.components) ? b.components : [];
                        return `
                        <details class="bg-slate-900/80 border border-slate-800 rounded">
                            <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between gap-3 cursor-pointer select-none hover:bg-slate-800/60">
                                <span class="font-mono font-bold text-white text-xs">${this.escapeHTML(rk)} <span class="text-slate-400 font-normal">· ${this.escapeHTML(b.label || rk)}</span></span>
                                <div class="flex items-center gap-2.5 shrink-0">
                                    <div class="w-20 h-2 bg-slate-950 rounded overflow-hidden">
                                        <div class="h-full ${barBgClass(val)}" style="width: ${pct}%;"></div>
                                    </div>
                                    <span class="font-mono font-black text-sm w-7 text-right ${barColorClass(val)}">${val}</span>
                                </div>
                            </summary>
                            <div class="px-3 pb-3 pt-2 border-t border-slate-800/80 space-y-2 text-[11px] font-mono">
                                <div class="text-slate-200 bg-slate-950/70 rounded p-2">
                                    Base <strong>${Number(b.base || 30)}</strong>
                                    + Operativo <strong class="text-mars-cyan">+${Number(b.opPts || 0).toFixed(1)}</strong> (75%)
                                    + Académico <strong class="text-mars-pink-soft">${this.escapeHTML(acadText)}</strong>
                                    + Medallas <strong class="text-amber-300">+${Number(b.medalPts || 0)}</strong> (${Number(b.medalsCount || 0)}×3)
                                    = <strong class="${barColorClass(val)}">${val}</strong>${b.capped ? ' <span class="text-amber-400">(tope 99)</span>' : ''}
                                </div>
                                <div class="space-y-1">
                                    ${comps.map(c => `
                                        <div class="flex justify-between gap-2 text-slate-300">
                                            <span>• ${this.escapeHTML(c.label)} <span class="text-slate-500">(${Number(c.weightPct || 0)}%)</span></span>
                                            <span class="font-bold text-white">${Number(c.ratioPct || 0)}%</span>
                                        </div>
                                    `).join('')}
                                </div>
                                <div class="text-slate-400 pt-1 border-t border-slate-800/60">
                                    Materias (${this.escapeHTML(subjsList)}): <span class="text-slate-200">${gradesEntries ? this.escapeHTML(gradesEntries) : 'Sin evaluar todavía'}</span>${this.escapeHTML(roleCovSuffix)}
                                </div>
                            </div>
                        </details>`;
                    }).join('')}
                </div>
            </div>
            ` : ''}

            <div class="bg-slate-950/80 border border-mars-magenta/40 rounded p-3 space-y-1.5">
                <div class="flex flex-wrap justify-between items-center gap-1">
                    <span class="font-bold text-red-300 uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('scale', 'w-4 h-4 shrink-0') : ''}<span>Penalizaciones (tope -${Number(pen.capPts || 15)} pts)</span></span>
                    <span class="font-mono text-red-300">${pen.sanctionsCount || 0} sanción(es) · ${pen.failedContractsCount || 0} contrato(s) incumplido(s)</span>
                </div>
                ${(pen.items && pen.items.length > 0) ? `
                    <ul class="space-y-1 text-[11px] font-mono text-slate-300">
                        ${pen.items.map(it => `<li class="flex justify-between gap-2"><span>• ${this.escapeHTML(it.label)} (${Number(it.amount || 0).toFixed(0)} €v)</span><span class="text-red-300 font-bold">-${Number(it.pts || 0).toFixed(1)} pts</span></li>`).join('')}
                    </ul>
                ` : `<div class="text-[11px] font-mono text-emerald-400">Sin sanciones ni contratos incumplidos activos.</div>`}
            </div>
            ${!bd.canShowAcadPublic ? `<div class="text-[11px] font-mono text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded p-2 flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('info', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span>En vista pública (rivales / Órbita), el bloque académico aún está oculto (&lt; 2 materias evaluadas). IGE público actual: <strong>${Number(bd.finalIgePublic || 0).toFixed(1)}</strong>.</span></div>` : ''}
        </div>`;

        const actions = `<button type="button" onclick="ui.openCompanyCardModal('${this.escapeJsArg(cid)}', true)" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black text-xs font-black uppercase rounded">🃏 Abrir Carta Oficial</button>`;
        this.showModal(`🔍 Desglose IGE // ${co.name || cid}`, html, actions, 'max-w-2xl');
    },

    renderFeatureFlagsPanel() {
        const flags = (typeof gamification !== 'undefined' && typeof gamification.getFeatureFlags === 'function')
            ? gamification.getFeatureFlags(state.data.config)
            : { medals: 'off', cards: 'off', league: 'off', brent: 'off', duels: 'off' };
        const totalCatalogMedals = (typeof ACHIEVEMENTS_DEF !== 'undefined' && Array.isArray(ACHIEVEMENTS_DEF)) ? ACHIEVEMENTS_DEF.length : 47;
        const defs = [
            { key: 'medals', icon: 'medal', title: `${totalCatalogMedals} Medallas Ocultas`, desc: 'Motor de logros, exclusivas/robables y radar sin spoilers.' },
            { key: 'cards', icon: 'award', title: 'Cartas F1 (4 Niveles)', desc: 'Anverso público y reverso privado de vitrina + lámina PDF.' },
            { key: 'league', icon: 'trophy', title: 'Liga Aeroespacial (IGE)', desc: 'Clasificación global 0–100 y reparto de dividendos.' },
            { key: 'brent', icon: 'fuel', title: 'Índice Energético Brent', desc: 'Precios B2C vinculados al petróleo (L/X/V + lock 72h).' },
            { key: 'duels', icon: 'swords', title: 'Duelos Generales (Fase III)', desc: '4 divisiones de 8 (IGE puro), 2 retos elegibles (+4 pt) y 2 medallas robables.' },
            { key: 'stockMarket', icon: 'trending-up', title: 'Bolsa Escolar (Modo Avanzado)', desc: 'Simulador bursátil individual opcional ($) conectado a Duelos 4×8 (L/X/V 08:00).' }
        ];
        const testCo = state.data.companies?.sandbox_master || { id: 'sandbox_master', isTestCompany: true, classGroup: 'TEST' };
        const realCo = { id: 'astra', isTestCompany: false, classGroup: 'A' };
        const implList = (typeof gamification !== 'undefined' && Array.isArray(gamification.IMPLEMENTED_FEATURES)) ? gamification.IMPLEMENTED_FEATURES : ['medals'];
        const activeTestCount = (typeof gamification !== 'undefined' && typeof gamification.getActiveAchievementsDef === 'function')
            ? gamification.getActiveAchievementsDef(state.data.config, testCo, 'sandbox_master').length
            : 0;
        const activeRealCount = (typeof gamification !== 'undefined' && typeof gamification.getActiveAchievementsDef === 'function')
            ? gamification.getActiveAchievementsDef(state.data.config, realCo, 'astra').length
            : 0;
        const previewCatalogCount = (typeof gamification !== 'undefined' && typeof gamification.getActiveAchievementsDef === 'function')
            ? gamification.getActiveAchievementsDef(state.data.config, testCo, 'sandbox_master', true).length
            : 32;
        const modes = [
            { id: 'off', label: 'Apagado', iconType: 'dot', iconVal: 'red', activeCls: 'bg-red-950/70 border-mars-magenta/60 text-red-300 font-black' },
            { id: 'test', label: 'Solo TEST', iconType: 'svg', iconVal: 'flask', activeCls: 'bg-amber-400 border-amber-300 text-black font-black' },
            { id: 'all', label: 'Activo (A–F)', iconType: 'dot', iconVal: 'green', activeIcon: 'check-circle', activeCls: 'bg-emerald-400 border-emerald-300 text-black font-black' }
        ];

        const medalsMinPhase = ['I', 'II', 'III', 'IV'].includes(String(state.data?.config?.medalsMinPhase || 'II').toUpperCase())
            ? String(state.data.config.medalsMinPhase).toUpperCase()
            : 'II';
        const rawWelcomeMode = String(state.data?.config?.welcomeModalMode || 'once').trim().toLowerCase();
        const welcomeModalMode = ['always', 'once', 'off'].includes(rawWelcomeMode) ? rawWelcomeMode : 'once';
        const welcomeModes = [
            { id: 'always', label: 'Sí', iconType: 'dot', iconVal: 'green', activeIcon: 'check-circle', activeCls: 'bg-emerald-400 border-emerald-300 text-black font-black' },
            { id: 'once', label: 'Solo una vez', iconType: 'svg', iconVal: 'clock', activeCls: 'bg-amber-400 border-amber-300 text-black font-black' },
            { id: 'off', label: 'No', iconType: 'dot', iconVal: 'red', activeCls: 'bg-red-950/70 border-mars-magenta/60 text-red-300 font-black' }
        ];
        const renderFlagModeIcon = (m, isSel) => {
            if (isSel && m.activeIcon) {
                return typeof marsIcon === 'function' ? marsIcon(m.activeIcon, 'w-3.5 h-3.5 shrink-0') : '';
            }
            if (m.iconType === 'dot') {
                return typeof marsDot === 'function' ? marsDot(m.iconVal) : '';
            }
            return typeof marsIcon === 'function' ? marsIcon(m.iconVal, 'w-3.5 h-3.5 shrink-0') : '';
        };
        return `
        <div class="terminal-border bg-mars-card p-5 sm:p-6 border-t-4 border-t-mars-yellow">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-mars-border pb-3 mb-4">
                <div>
                    <h3 class="font-orbitron text-mars-yellow text-sm uppercase tracking-widest font-bold flex items-center gap-2">${marsIcon('sliders', 'w-4 h-4 shrink-0')}<span>Interruptores de Salto a Fase II (Control por Módulo)</span></h3>
                    <p class="text-xs text-slate-300 mt-0.5">Activa cada novedad primero en <strong>Solo TEST</strong> (<code>TEST-0000</code> / <code>TEST-1111</code>) antes de abrirla a las clases <strong>A–F</strong>. Catálogo base listo: <strong>${previewCatalogCount}/${totalCatalogMedals}</strong>.</p>
                </div>
                <div class="flex flex-wrap gap-2 font-mono text-[11px]">
                    <span class="px-2.5 py-1 bg-amber-950/60 border border-amber-500/40 text-amber-200 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-4 h-4 shrink-0') : ''}<span>N_activas TEST: <strong>${activeTestCount}/${totalCatalogMedals}</strong></span></span>
                    <span class="px-2.5 py-1 bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 rounded inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>N_activas A–F: <strong>${activeRealCount}/${totalCatalogMedals}</strong></span></span>
                </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                ${defs.map(item => {
                    const isImpl = implList.includes(item.key);
                    const curMode = isImpl ? (flags[item.key] || 'off') : 'off';
                    const medalsPhaseBlock = item.key === 'medals' ? `
                        <div class="pt-2 border-t border-slate-800 space-y-1.5">
                            <div class="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
                                <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('calendar', 'w-4 h-4 shrink-0') : ''}<span>Vigente desde (Documentos e IA):</span></span>
                                <strong class="text-mars-cyan">Fase ${this.escapeHTML(medalsMinPhase)}</strong>
                            </div>
                            <div class="grid grid-cols-4 gap-1.5">
                                ${['I', 'II', 'III', 'IV'].map(ph => {
                                    const isPhSel = medalsMinPhase === ph;
                                    return `<button type="button" onclick="ui.setMedalsMinPhase('${ph}')" class="min-h-[44px] px-2 py-1 text-[11px] font-mono uppercase border rounded transition-colors ${isPhSel ? 'bg-mars-cyan border-mars-cyan text-black font-black' : 'bg-black/70 border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white'}">Fase ${ph}</button>`;
                                }).join('')}
                            </div>
                            <p class="text-[10px] text-slate-400">Los entregables e IA de fases anteriores no cuentan para medallas; las acciones y GLB_10 sí.</p>
                        </div>` : '';
                    return `
                    <div class="bg-slate-900/90 border border-slate-700 p-3.5 rounded space-y-2.5 ${isImpl ? '' : 'opacity-75'}">
                        <div>
                            <div class="flex items-center justify-between gap-2 flex-wrap">
                                <h4 class="text-xs font-orbitron font-bold text-white uppercase flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon(item.icon, 'w-4 h-4 shrink-0') : ''}<span>${this.escapeHTML(item.title)}</span></h4>
                                ${isImpl ? '' : '<span class="px-2 py-0.5 text-[10px] font-mono bg-slate-800 border border-slate-600 text-slate-300 rounded uppercase">Próximamente (Bloque 3)</span>'}
                            </div>
                            <p class="text-[11px] text-slate-300 mt-0.5">${this.escapeHTML(item.desc)}</p>
                        </div>
                        <div class="grid grid-cols-3 gap-1.5">
                            ${modes.map(m => {
                                const isSel = curMode === m.id;
                                return `<button type="button" ${isImpl ? `onclick="ui.setFeatureFlag('${item.key}', '${m.id}')"` : 'disabled'} class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-mono uppercase border rounded transition-colors ${isSel ? m.activeCls : 'bg-black/70 border-slate-700 text-slate-300'} ${isImpl ? 'hover:border-slate-500 hover:text-white' : 'cursor-not-allowed opacity-50'}">${renderFlagModeIcon(m, isSel)}<span>${m.label}</span></button>`;
                            }).join('')}
                        </div>
                        ${medalsPhaseBlock}
                    </div>`;
                }).join('')}
            </div>
            ${(() => {
                const fcSum = state.data?.finalContest || {};
                const insSum = (typeof state.normalizeContestInsuranceConfig === 'function')
                    ? state.normalizeContestInsuranceConfig(fcSum.insuranceConfig)
                    : { open: Boolean(fcSum.insuranceConfig?.open), override: 'auto', noticeOpenDate: '2027-02-15', purchaseOpenDate: '', purchaseCloseDate: '', standardPrice: 500, premiumPrice: 900 };
                const isOpenSum = (typeof state.isContestInsurancePurchaseOpen === 'function') ? state.isContestInsurancePurchaseOpen(fcSum) : Boolean(insSum.open);
                const isNoticeSum = (typeof state.isContestInsuranceNoticeActive === 'function') ? state.isContestInsuranceNoticeActive(fcSum) : false;
                const finSetSum = (typeof this.getContestFinalistIdSet === 'function') ? this.getContestFinalistIdSet(fcSum) : new Set();
                const insuredCnt = Array.from(finSetSum).filter(cid => Boolean(state.data?.companies?.[cid]?.contestInsurance)).length;
                const statusBadge = isOpenSum
                    ? `<span class="px-2 py-0.5 text-[10px] font-mono bg-emerald-950/60 border border-mars-green text-mars-green rounded uppercase font-black inline-flex items-center gap-1">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>Compra Abierta</span></span>`
                    : (isNoticeSum
                        ? `<span class="px-2 py-0.5 text-[10px] font-mono bg-cyan-950/60 border border-mars-cyan text-mars-cyan rounded uppercase font-black inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('megaphone', 'w-4 h-4 shrink-0') : ''}<span>Aviso F3 Activo</span></span>`
                        : `<span class="px-2 py-0.5 text-[10px] font-mono bg-slate-800 border border-slate-600 text-slate-300 rounded uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('lock', 'w-4 h-4 shrink-0') : ''}<span>Cerrada</span></span>`);
                return `
            <div class="mt-4 bg-slate-900/90 border border-mars-cyan/40 p-3.5 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="space-y-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                        <h4 class="text-xs font-orbitron font-bold text-white uppercase flex items-center gap-1">${marsIcon('shield-check', 'w-4 h-4 shrink-0')}<span>Seguro de 2.º Lanzamiento (Fase V)</span></h4>
                        ${statusBadge}
                    </div>
                    <p class="text-[11px] text-slate-300 font-mono">
                        Tarifas: <strong>${Number(insSum.standardPrice || 500).toFixed(0)} / ${Number(insSum.premiumPrice || 900).toFixed(0)} €v</strong> · Pólizas: <strong>${insuredCnt}/${finSetSum.size}</strong> · Aviso F3+: <strong>${this.escapeHTML(insSum.noticeOpenDate || 'Off')}</strong>
                    </p>
                </div>
                <button type="button" onclick="ui.navigateAdmin('contest', { anchorId: 'contest-insurance-admin-panel' })"
                    class="min-h-[44px] w-full sm:w-auto px-4 py-2 bg-slate-950 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-black text-xs uppercase rounded transition-colors shrink-0 inline-flex items-center justify-center gap-1">
                    ${marsIcon('trophy', 'w-4 h-4 shrink-0')}<span>Gestionar en Fase V →</span>
                </button>
            </div>`;
            })()}
            <div class="mt-4 bg-slate-900/90 border border-slate-700 p-3.5 rounded space-y-2.5">
                <div>
                    <h4 class="text-xs font-orbitron font-bold text-white uppercase flex items-center gap-1">${marsIcon('megaphone', 'w-4 h-4 shrink-0')}<span>Mensaje de inicio de sesión</span></h4>
                    <p class="text-[11px] text-slate-300 mt-0.5">Controla si el aviso de bienvenida aparece automáticamente al entrar (alumnado y docentes). Siempre puede abrirse manualmente desde la Guía.</p>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    ${welcomeModes.map(m => {
                        const isSel = welcomeModalMode === m.id;
                        return `<button type="button" onclick="ui.setWelcomeModalMode('${m.id}')" class="min-h-[44px] inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-mono uppercase border rounded transition-colors ${isSel ? m.activeCls : 'bg-black/70 border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white'}">${renderFlagModeIcon(m, isSel)}<span>${m.label}</span></button>`;
                    }).join('')}
                </div>
            </div>
        </div>`;
    },

    async setFeatureFlag(key, mode, skipConfirm = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const implList = (typeof gamification !== 'undefined' && Array.isArray(gamification.IMPLEMENTED_FEATURES)) ? gamification.IMPLEMENTED_FEATURES : ['medals'];
        if (!implList.includes(String(key))) {
            return this.notify("⏳ Este módulo se activará en el Bloque 3.", "info");
        }
        const validKeys = ['medals', 'cards', 'league', 'brent', 'duels', 'stockMarket'];
        const validModes = ['off', 'test', 'all'];
        if (!validKeys.includes(String(key)) || !validModes.includes(String(mode))) return;
        if (mode === 'all' && !skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                `🟢 Activar módulo «${key}» para A–F`,
                `Vas a abrir el módulo "${key}" para todas las clases reales (A–F). ¿Confirmas que está listo para el alumnado?`,
                () => this.setFeatureFlag(key, mode, true),
                'Sí, activar para A–F'
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('ff-' + key, 800)) return;
        const current = (typeof gamification !== 'undefined' && typeof gamification.getFeatureFlags === 'function')
            ? gamification.getFeatureFlags(state.data.config)
            : { medals: 'off', cards: 'off', league: 'off', brent: 'off', duels: 'off' };
        state.data.config = state.data.config || {};
        const prevFlags = JSON.parse(JSON.stringify(state.data.config.featureFlags || current));
        const prevFfUpd = state.data.config.featureFlagsUpdatedAt;
        const prevCfgUpd = state.data.config.updatedAt;
        const nextFlags = { ...current, [key]: mode };
        state.data.config.featureFlags = nextFlags;
        state.data.config.featureFlagsUpdatedAt = Date.now();
        state.data.config.updatedAt = Date.now();
        this.render();
        const res = typeof state.saveFeatureFlags === 'function' ? await state.saveFeatureFlags(nextFlags) : { ok: false };
        if (res && res.ok) {
            const labelMap = { off: 'Apagado', test: 'Solo TEST', all: 'Activo (A–F)' };
            const unlockedCnt = Number(res.data?.unlockedTotal || 0);
            const extraMsg = (key === 'medals' && unlockedCnt > 0) ? ` (${unlockedCnt} medalla${unlockedCnt > 1 ? 's' : ''} desbloqueada${unlockedCnt > 1 ? 's' : ''} al evaluar)` : '';
            this.notify(`🎛️ Módulo "${key}" actualizado a: ${labelMap[mode] || mode}.${extraMsg}`, "success");
            this.render();
        } else {
            state.data.config.featureFlags = prevFlags;
            state.data.config.featureFlagsUpdatedAt = prevFfUpd;
            state.data.config.updatedAt = prevCfgUpd;
            state.saveLocalOnly();
            this.render();
            this.notify(`❌ No se pudo actualizar el módulo en el servidor (${res?.error || 'sin red'}). Cambio revertido.`, "error");
        }
    },

    async setMedalsMinPhase(phaseKey, skipConfirm = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const ph = String(phaseKey || 'II').toUpperCase();
        if (!['I', 'II', 'III', 'IV'].includes(ph)) return;
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                `📅 Vigencia de Medallas: Fase ${ph}`,
                `¿Confirmas fijar la vigencia global de medallas desde Fase ${ph}? Esto puede recalcular insignias de todas las empresas.`,
                () => this.setMedalsMinPhase(ph, true),
                `Sí, fijar Fase ${ph}`
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('medals-min-phase', 800)) return;
        const current = (typeof gamification !== 'undefined' && typeof gamification.getFeatureFlags === 'function')
            ? gamification.getFeatureFlags(state.data.config)
            : { medals: 'off', cards: 'off', league: 'off', brent: 'off' };
        state.data.config = state.data.config || {};
        const prevMinPhase = state.data.config.medalsMinPhase;
        const prevCfgUpd = state.data.config.updatedAt;
        state.data.config.medalsMinPhase = ph;
        state.data.config.updatedAt = Date.now();
        this.render();
        const res = typeof state.saveFeatureFlags === 'function'
            ? await state.saveFeatureFlags(current, { medalsMinPhase: ph })
            : { ok: false };
        if (res && res.ok) {
            const unlockedCnt = Number(res.data?.unlockedTotal || 0);
            const extraMsg = unlockedCnt > 0 ? ` (${unlockedCnt} medalla${unlockedCnt > 1 ? 's' : ''} nueva${unlockedCnt > 1 ? 's' : ''})` : '';
            this.notify(`📅 Vigencia de medallas fijada desde Fase ${ph}.${extraMsg}`, "success");
            this.render();
        } else {
            state.data.config.medalsMinPhase = prevMinPhase;
            state.data.config.updatedAt = prevCfgUpd;
            state.saveLocalOnly();
            this.render();
            this.notify(`❌ ${res?.error || 'No se pudo guardar la vigencia de medallas.'}`, "error");
        }
    },

    async setWelcomeModalMode(mode) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const m = String(mode || '').trim().toLowerCase();
        if (!['always', 'once', 'off'].includes(m)) return;
        if (this.acquireActionLock && !this.acquireActionLock('welcome-modal-mode', 800)) return;
        const current = (typeof gamification !== 'undefined' && typeof gamification.getFeatureFlags === 'function')
            ? gamification.getFeatureFlags(state.data.config)
            : { medals: 'off', cards: 'off', league: 'off', brent: 'off' };
        state.data.config = state.data.config || {};
        const prevMode = state.data.config.welcomeModalMode;
        const prevWmUpd = state.data.config.welcomeModalModeUpdatedAt;
        const prevCfgUpd = state.data.config.updatedAt;
        state.data.config.welcomeModalMode = m;
        state.data.config.welcomeModalModeUpdatedAt = Date.now();
        state.data.config.updatedAt = Date.now();
        this.render();
        const res = typeof state.saveFeatureFlags === 'function'
            ? await state.saveFeatureFlags(current, { welcomeModalMode: m })
            : { ok: false };
        if (res && res.ok) {
            const labelMap = { always: 'Sí (siempre)', once: 'Mostrar solo una vez', off: 'No' };
            this.notify(`👋 Mensaje de inicio de sesión: ${labelMap[m] || m}.`, "success");
            this.render();
        } else {
            state.data.config.welcomeModalMode = prevMode;
            state.data.config.welcomeModalModeUpdatedAt = prevWmUpd;
            state.data.config.updatedAt = prevCfgUpd;
            state.saveLocalOnly();
            this.render();
            this.notify(`❌ ${res?.error || 'No se pudo guardar el modo del mensaje de inicio.'}`, "error");
        }
    },

    async recalculateMedalsNow() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this._recalcMedalsBusy) return;
        const current = (typeof gamification !== 'undefined' && typeof gamification.getFeatureFlags === 'function')
            ? gamification.getFeatureFlags(state.data.config)
            : { medals: 'off', cards: 'off', league: 'off', brent: 'off' };
        if (current.medals === 'off') {
            return this.notify("Enciende primero el interruptor «47 Medallas Ocultas» en Solo TEST o Activo (A–F).", "warning");
        }
        this._recalcMedalsBusy = true;
        try {
            const ph = String(state.data?.config?.medalsMinPhase || 'II').toUpperCase();
            const res = typeof state.saveFeatureFlags === 'function'
                ? await state.saveFeatureFlags(current, { medalsMinPhase: ph, recalculate: true })
                : { ok: false };
            if (res && res.ok) {
                const cnt = Number(res.data?.unlockedTotal || 0);
                const cos = Number(res.data?.recalculatedCompanies || 0);
                this.notify(`🔄 Medallero recalculado en ${cos} startup${cos !== 1 ? 's' : ''}: ${cnt} medalla${cnt !== 1 ? 's' : ''} nueva${cnt !== 1 ? 's' : ''}.`, "success");
                this.render();
            } else {
                this.notify(`❌ ${res?.error || 'Error al recalcular medallas.'}`, "error");
            }
        } finally {
            this._recalcMedalsBusy = false;
        }
    },

    renderBrentAdminPanel() {
        const brent = state.data?.config?.brent || {};
        const enabled = Boolean(brent.enabled);
        const mode = brent.mode === 'full' ? 'full' : 'capped15';
        const curUsd = Number(brent.currentUsd) > 0 ? Number(brent.currentUsd).toFixed(2) : '';
        const baseUsd = Number(brent.baseUsd) > 0 ? Number(brent.baseUsd).toFixed(2) : '';
        const info = (typeof gamification !== 'undefined' && gamification.getBrentInfo)
            ? gamification.getBrentInfo(state.data?.config, { isTestCompany: true, classGroup: 'TEST' }, 'sandbox_master')
            : { active: false, deltaPct: 0, history: [] };
        const svg = (typeof gamification !== 'undefined' && gamification.renderBrentChartSvg)
            ? gamification.renderBrentChartSvg(brent.history || [], Number(brent.baseUsd || 0), 95, brent.prePhaseHistory || [])
            : '';

        return `
            <div class="terminal-border bg-mars-card p-5 border-t-4 border-t-amber-400 space-y-4">
                <div class="flex flex-wrap justify-between items-start gap-2 border-b border-mars-border pb-2.5">
                    <div>
                        <h3 class="font-orbitron text-amber-300 text-sm uppercase tracking-wider font-bold flex items-center gap-2">${marsIcon('fuel', 'w-4 h-4 shrink-0')}<span>Índice Energético Brent (L/X/V · 08:00)</span></h3>
                        <p class="text-[11px] text-slate-300 mt-0.5">Se consulta y actualiza automáticamente Lunes, Miércoles y Viernes a las 08:00 (con respaldo manual aquí si lo necesitas).</p>
                    </div>
                    <span class="px-2 py-0.5 text-[10px] font-mono font-bold rounded border ${enabled ? 'bg-emerald-950/60 border-emerald-400 text-emerald-300' : 'bg-slate-900 border-slate-600 text-slate-300'}">${enabled ? 'ACTIVO' : 'PAUSADO'}</span>
                </div>
                <div class="grid grid-cols-2 gap-3 text-xs">
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Precio Actual ($/bbl)</label>
                        <input aria-label="Valor actual del índice Brent" type="number" step="0.01" min="10" max="500" id="admin-brent-current" value="${this.escapeAttr(curUsd)}" placeholder="Ej: 74.50" class="min-h-[44px] w-full bg-black border border-slate-700 px-3 text-white font-mono text-base sm:text-xs">
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Base 0 % ($/bbl)</label>
                        <input aria-label="Valor base del índice Brent" type="number" step="0.01" min="10" max="500" id="admin-brent-base" value="${this.escapeAttr(baseUsd)}" placeholder="Ej: 72.00" class="min-h-[44px] w-full bg-black border border-slate-700 px-3 text-white font-mono text-base sm:text-xs">
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-3 text-xs">
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Modo de Oscilación</label>
                        <select aria-label="Modo de actualización del índice Brent" id="admin-brent-mode" class="min-h-[44px] w-full bg-black border border-slate-700 px-2.5 text-white font-mono text-base sm:text-xs">
                            <option value="capped15" ${mode === 'capped15' ? 'selected' : ''}>±15 % Acotado (Defecto)</option>
                            <option value="full" ${mode === 'full' ? 'selected' : ''}>100 % Proporcional</option>
                        </select>
                    </div>
                    <div>
                        <label class="text-[11px] font-mono text-slate-300 uppercase block mb-1">Estado del Índice</label>
                        <select aria-label="Estado del índice energético Brent" id="admin-brent-enabled" class="min-h-[44px] w-full bg-black border border-slate-700 px-2.5 text-white font-mono text-base sm:text-xs">
                            <option value="1" ${enabled ? 'selected' : ''}>🟢 Activado</option>
                            <option value="0" ${!enabled ? 'selected' : ''}>🔴 Pausado (0 %)</option>
                        </select>
                    </div>
                </div>
                <div class="flex flex-wrap gap-2">
                    <button type="button" onclick="ui.refreshBrentAdmin('fetch')" class="min-h-[44px] flex-1 bg-slate-800 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold text-xs uppercase px-3 py-2 rounded transition-colors inline-flex items-center justify-center gap-1">${marsIcon('refresh', 'w-4 h-4 shrink-0')}<span>Consultar Brent</span></button>
                    <button type="button" onclick="ui.refreshBrentAdmin('manual')" class="min-h-[44px] flex-1 bg-amber-400 text-black hover:bg-white font-black text-xs uppercase px-3 py-2 rounded transition-colors inline-flex items-center justify-center gap-1">${marsIcon('save', 'w-4 h-4 shrink-0')}<span>Guardar Brent</span></button>
                </div>
                <div class="p-2.5 bg-slate-950 border border-slate-800 rounded">
                    <div class="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                        <span>Sesión: ${this.escapeHTML(brent.sessionKey || '--')}</span>
                        <span>Impacto efectivo: ${info.deltaPct > 0 ? '+' : ''}${Number(info.deltaPct || 0).toFixed(1)}%</span>
                    </div>
                    ${svg}
                </div>
            </div>`;
    },

    renderDividendsAdminPanel() {
        const divP2 = state.data?.dividendHistory?.phase2 || null;
        const defaultDivScale = [100, 90, 80, 60, 40, 20, 10];
        const divScale = Array.isArray(divP2?.scale) && divP2.scale.length >= 6
            ? (divP2.scale.length >= 7 ? divP2.scale : [...divP2.scale, 0])
            : defaultDivScale;

        return `
            <div class="terminal-border bg-mars-card p-5 border-t-4 border-t-emerald-400 space-y-4">
                <div class="flex flex-wrap justify-between items-start gap-2 border-b border-mars-border pb-2.5">
                    <div>
                        <h3 class="font-orbitron text-emerald-300 text-sm uppercase tracking-wider font-bold flex items-center gap-2">${marsIcon('coins', 'w-4 h-4 shrink-0')}<span>Dividendos de Liga · Clasificación General</span></h3>
                        <p class="text-[11px] text-slate-300 mt-0.5">Reparto por percentil sobre toda la promoción (sin TEST). En caso de empate exacto se suman y dividen a medias.</p>
                    </div>
                    <span class="px-2 py-0.5 text-[10px] font-mono font-bold rounded border ${divP2 ? 'bg-emerald-950/60 border-emerald-400 text-emerald-300' : 'bg-slate-900 border-slate-600 text-slate-300'}">${divP2 ? 'REPARTIDO' : 'PENDIENTE'}</span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                        <label class="text-[10px] font-mono text-amber-300 uppercase block mb-1">🥇 1.º (€v)</label>
                        <input aria-label="Dividendo para 1.º puesto" type="number" min="0" max="100" id="div-scale-1" value="${Number(divScale[0] ?? 100)}" ${divP2 ? 'disabled' : 'oninput="ui.markDividendPreviewStale()"'} class="min-h-[44px] w-full bg-black border border-slate-700 px-2 text-white font-mono">
                    </div>
                    <div>
                        <label class="text-[10px] font-mono text-slate-200 uppercase block mb-1">🥈 2.º (€v)</label>
                        <input aria-label="Dividendo para 2.º puesto" type="number" min="0" max="100" id="div-scale-2" value="${Number(divScale[1] ?? 90)}" ${divP2 ? 'disabled' : 'oninput="ui.markDividendPreviewStale()"'} class="min-h-[44px] w-full bg-black border border-slate-700 px-2 text-white font-mono">
                    </div>
                    <div>
                        <label class="text-[10px] font-mono text-amber-500 uppercase block mb-1">🥉 3.º (€v)</label>
                        <input aria-label="Dividendo para 3.º puesto" type="number" min="0" max="100" id="div-scale-3" value="${Number(divScale[2] ?? 80)}" ${divP2 ? 'disabled' : 'oninput="ui.markDividendPreviewStale()"'} class="min-h-[44px] w-full bg-black border border-slate-700 px-2 text-white font-mono">
                    </div>
                    <div>
                        <label class="text-[10px] font-mono text-emerald-300 uppercase block mb-1">Top 25 %</label>
                        <input aria-label="Dividendo para 4.º puesto" type="number" min="0" max="100" id="div-scale-4" value="${Number(divScale[3] ?? 60)}" ${divP2 ? 'disabled' : 'oninput="ui.markDividendPreviewStale()"'} class="min-h-[44px] w-full bg-black border border-slate-700 px-2 text-white font-mono">
                    </div>
                    <div>
                        <label class="text-[10px] font-mono text-cyan-300 uppercase block mb-1">P 50–75 %</label>
                        <input aria-label="Dividendo para 5.º puesto" type="number" min="0" max="100" id="div-scale-5" value="${Number(divScale[4] ?? 40)}" ${divP2 ? 'disabled' : 'oninput="ui.markDividendPreviewStale()"'} class="min-h-[44px] w-full bg-black border border-slate-700 px-2 text-white font-mono">
                    </div>
                    <div>
                        <label class="text-[10px] font-mono text-slate-300 uppercase block mb-1">P 25–50 %</label>
                        <input aria-label="Dividendo para 6.º puesto" type="number" min="0" max="100" id="div-scale-6" value="${Number(divScale[5] ?? 20)}" ${divP2 ? 'disabled' : 'oninput="ui.markDividendPreviewStale()"'} class="min-h-[44px] w-full bg-black border border-slate-700 px-2 text-white font-mono">
                    </div>
                    <div>
                        <label class="text-[10px] font-mono text-slate-400 uppercase block mb-1">P 0–25 %</label>
                        <input aria-label="Dividendo para 7.º puesto" type="number" min="0" max="100" id="div-scale-7" value="${Number(divScale[6] ?? 10)}" ${divP2 ? 'disabled' : 'oninput="ui.markDividendPreviewStale()"'} class="min-h-[44px] w-full bg-black border border-slate-700 px-2 text-white font-mono">
                    </div>
                </div>
                ${divP2 ? `
                    <div class="p-3 bg-emerald-950/30 border border-emerald-500/40 rounded text-xs text-emerald-200 font-mono space-y-2">
                        <div class="flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span>Dividendos Fase II ya repartidos el ${this.escapeHTML(new Date(divP2.distributedAt).toLocaleString('es-ES'))} (${(divP2.awards || []).length} empresas premiadas).</span></div>
                        ${((divP2.ranking && divP2.ranking.length > 0) || (divP2.awards && divP2.awards.length > 0)) ? `
                        <details class="bg-black/50 border border-emerald-500/30 rounded p-2">
                            <summary class="min-h-[44px] py-2 cursor-pointer font-bold text-emerald-300 select-none"><span class="inline-flex items-center gap-1">${marsIcon('clipboard-list', 'w-4 h-4 shrink-0')}<span>Ver acta del reparto final (${(divP2.awards || []).length} premiadas · ${Number(divP2.totalRanked || (divP2.ranking || divP2.awards || []).length)} clasificadas)</span></span></summary>
                            <div class="mt-2 overflow-y-auto space-y-0.5" style="max-height: 20rem;">
                                ${(Array.isArray(divP2.ranking) && divP2.ranking.length > 0 ? divP2.ranking : (divP2.awards || [])).map(a => {
                                    const amt = Number(a.amount || 0);
                                    const isPaid = amt > 0;
                                    const amtTxt = Number.isInteger(amt) ? String(amt) : amt.toFixed(2).replace('.', ',');
                                    return `<div class="flex justify-between items-center gap-2 text-[11px] font-mono py-1 border-b border-slate-800/80 ${isPaid ? '' : 'opacity-70'}">
                                        <span class="${isPaid ? 'text-white' : 'text-slate-400'}">#${a.rank} · <strong>${this.escapeHTML(a.name)}</strong> (${this.escapeHTML(a.classGroup)}) · <span class="${isPaid ? 'text-cyan-300' : 'text-slate-400'}">${this.escapeHTML(a.tierLabel || '')}</span> · IGE ${Number(a.ige).toFixed(1)}</span>
                                        <span class="${isPaid ? 'text-emerald-400 font-bold' : 'text-slate-500'} shrink-0">${isPaid ? '+' + amtTxt : '0'} €v</span>
                                    </div>`;
                                }).join('')}
                            </div>
                        </details>` : ''}
                    </div>
                ` : `
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="ui.previewPhase2Dividends()" class="min-h-[44px] flex-1 bg-slate-800 border border-emerald-400 text-emerald-300 hover:bg-emerald-400 hover:text-black font-bold text-xs uppercase px-3 py-2 rounded transition-colors inline-flex items-center justify-center gap-1">${marsIcon('eye', 'w-4 h-4 shrink-0')}<span>Previsualizar Reparto</span></button>
                    </div>
                    <div id="dividends-preview-box" class="hidden space-y-2"></div>
                `}
            </div>`;
    },

    renderBrentAndDividendsAdminPanel() {
        return `<div class="grid grid-cols-1 lg:grid-cols-2 gap-5">${this.renderBrentAdminPanel()}${this.renderDividendsAdminPanel()}</div>`;
    },

    setAdminDuelsScope(scope) {
        this.adminDuelsScope = scope === 'test' ? 'test' : 'promo';
        this.render();
    },

    renderDuelsAdminPanel() {
        const scope = this.adminDuelsScope === 'test' ? 'test' : 'promo';
        const isTestScope = scope === 'test';
        const flags = (typeof gamification !== 'undefined' && gamification.getFeatureFlags)
            ? gamification.getFeatureFlags(state.data?.config)
            : (state.data?.config?.featureFlags || {});
        const duelsMode = String(flags.duels || 'off').toLowerCase();
        const scopeEnabled = isTestScope ? (duelsMode === 'test' || duelsMode === 'all') : (duelsMode === 'all');

        const duelWindows = Array.isArray(state.data?.config?.duelWindows) ? state.data.config.duelWindows : [];
        const scopeObj = state.data?.duels?.scopes?.[scope] || { activeWindowId: null, windows: [] };
        const windows = Array.isArray(scopeObj.windows) ? scopeObj.windows.filter(w => w && typeof w === 'object') : [];
        const activeWin = windows.find(w => {
            const st = String(w.status || '').toUpperCase();
            return st === 'OPEN' || st === 'PENDING_SETTLEMENT';
        }) || null;
        const latestSettled = windows.filter(w => String(w.status || '').toUpperCase() === 'SETTLED')
            .sort((a, b) => Number(b.settledAt || 0) - Number(a.settledAt || 0))[0] || null;
        const tableWin = activeWin || latestSettled || null;
        const rawClassFilter = String(this.currentClassFilter || 'ALL').toUpperCase();
        const classFilter = (!isTestScope && rawClassFilter === 'TEST') ? 'ALL' : rawClassFilter;

        const effStatus = activeWin
            ? ((typeof gamification !== 'undefined' && gamification.getDuelWindowEffectiveStatus)
                ? gamification.getDuelWindowEffectiveStatus(activeWin)
                : String(activeWin.effectiveStatus || activeWin.status || 'OPEN'))
            : null;
        const pend = (activeWin && activeWin.pendingReview && typeof activeWin.pendingReview === 'object')
            ? activeWin.pendingReview
            : { pendingFlights: 0, pendingB2b: 0, pendingDeliverables: 0 };
        const pendFlightsB2b = Number(pend.pendingFlights || 0) + Number(pend.pendingB2b || 0);
        const pendDelivs = Number(pend.pendingDeliverables || 0);
        const pendTotal = pendFlightsB2b + pendDelivs;

        const existingSlotIds = new Set(windows.map(w => String(w.slotId || '').trim() || String(w.id || '').replace(/^duel_(promo|test)_/, '')));
        const allEnabledWindowsUsed = duelWindows.length > 0
            && duelWindows.filter(dw => !dw.optional || dw.enabled).every(dw => existingSlotIds.has(String(dw.id)));
        const preview = (!activeWin && typeof gamification !== 'undefined' && gamification.computeDuelDivisionsPreview)
            ? gamification.computeDuelDivisionsPreview(state.data, scope)
            : null;
        const formatIgeComma = (val) => {
            const num = Number(val);
            if (!Number.isFinite(num)) return '0,0';
            return (Math.round(num * 10) / 10).toFixed(1).replace('.', ',');
        };

        let previewSectionHtml = '';
        if (!activeWin && preview) {
            const maxDivCount = preview.divisions.length;
            const divBorderClass = (divNum) => {
                if (divNum === 1) return 'border-t-mars-cyan';
                if (divNum === 2) return 'border-t-mars-green';
                if (divNum === 3) return 'border-t-mars-yellow';
                return 'border-t-slate-600';
            };
            const modeTitle = preview.mode === 'from_settled'
                ? 'Próxima ventana (tras ascensos/descensos)'
                : 'Reparto inicial por IGE público';
            const modeSubtitle = preview.mode === 'from_settled' && preview.sourceWindowLabel
                ? `Proyección calculada a partir de «${this.escapeHTML(preview.sourceWindowLabel)}».`
                : 'Ordenado al 100 % por IGE público descendente (desempate técnico por ID).';

            const classFilterBarHtml = !isTestScope ? `
                <div class="space-y-1.5">
                    <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-1.5 pb-1">
                        ${['ALL', 'A', 'B', 'C', 'D', 'E', 'F'].map(clsKey => {
                            const isSel = classFilter === clsKey;
                            const clsLabel = clsKey === 'ALL' ? '🌐 Todas' : `Clase ${clsKey}`;
                            return `<button type="button" onclick="ui.setClassFilter('${clsKey}')" class="min-h-[44px] px-3 py-1.5 text-[11px] font-mono font-bold uppercase rounded border shrink-0 whitespace-nowrap transition-colors ${isSel ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-mars-cyan'}">${clsLabel}</button>`;
                        }).join('')}
                    </div>
                    ${classFilter !== 'ALL' ? `<p class="text-[11px] font-mono text-mars-cyan">Resaltando Clase ${this.escapeHTML(classFilter)} dentro de sus divisiones (rivales atenuados).</p>` : ''}
                </div>` : '';

            const boundaryTiesHtml = (Array.isArray(preview.boundaryTies) && preview.boundaryTies.length > 0) ? `
                <div class="bg-amber-950/40 border border-mars-yellow/60 rounded p-3 space-y-1 text-xs">
                    <div class="font-mono font-bold text-mars-yellow uppercase text-[11px] flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Empate exacto en corte de división</span></div>
                    ${preview.boundaryTies.map(tie => `<p class="text-[11px] text-slate-200 font-mono">Corte D${tie.upperDiv}/D${tie.lowerDiv} con IGE <strong>${formatIgeComma(tie.igePublic)}</strong>: ${this.escapeHTML(tie.upperCompany)} vs ${this.escapeHTML(tie.lowerCompany)} — desempate técnico por ID.</p>`).join('')}
                </div>` : '';

            const zeroIgeHtml = (Array.isArray(preview.zeroIgeCompanies) && preview.zeroIgeCompanies.length > 0) ? `
                <div class="bg-slate-950/70 border border-slate-700 rounded p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span class="font-mono text-slate-300 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('info', 'w-4 h-4 shrink-0') : ''}<span><strong>${preview.zeroIgeCompanies.length}</strong> ${preview.zeroIgeCompanies.length === 1 ? 'startup tiene' : 'startups tienen'} actualmente <strong>IGE 0,0</strong>.</span></span>
                    <span class="text-[11px] font-mono text-slate-400">Se ordenarán por ID hasta sumar actividad evaluada.</span>
                </div>` : '';

            const cardsHtml = preview.divisions.length === 0
                ? `<div class="bg-black/40 border border-slate-800 rounded p-6 text-center text-xs font-mono text-slate-400">No hay startups activas registradas en este ámbito todavía.</div>`
                : `<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    ${preview.divisions.map(div => {
                        const igeBand = (div.maxIge !== null && div.minIge !== null)
                            ? `IGE ${formatIgeComma(div.maxIge)} – ${formatIgeComma(div.minIge)}`
                            : 'Sin datos IGE';
                        const classPills = Object.entries(div.classCounts || {}).map(([clsKey, cnt]) => {
                            const activePill = (!isTestScope && classFilter !== 'ALL' && clsKey === classFilter);
                            return `<span class="px-2 py-0.5 text-[10px] font-mono font-bold rounded border ${activePill ? 'bg-cyan-950/60 border-mars-cyan text-mars-cyan' : 'bg-slate-900 border-slate-700 text-slate-300'}">${this.escapeHTML(clsKey)}:${Number(cnt)}</span>`;
                        }).join('');
                        const showCutZones = !isTestScope && maxDivCount > 1 && div.realCount >= 4;
                        const hasUpZone = showCutZones && div.division > 1;
                        const hasDownZone = showCutZones && div.division < maxDivCount;
                        const downStartSlot = hasDownZone ? Math.max(1, div.realCount - 1) : -1;

                        const rowsHtml = div.members.map(m => {
                            const isHighlighted = !isTestScope && classFilter !== 'ALL' && !m.isVirtual && m.cls === classFilter;
                            const isDimmed = !isTestScope && classFilter !== 'ALL' && !isHighlighted;
                            const rowClass = isHighlighted
                                ? 'bg-cyan-950/60 border border-mars-cyan/60 ring-1 ring-mars-cyan'
                                : `bg-black/40 border border-slate-800 ${isDimmed ? 'opacity-50' : ''}`;
                            let originBadge = '';
                            if (preview.mode === 'from_settled' && !m.isVirtual) {
                                if (m.origin === 'UP') {
                                    originBadge = `<span class="px-2 py-0.5 text-[10px] font-mono font-bold rounded bg-emerald-950/60 border border-mars-green/60 text-mars-green whitespace-nowrap shrink-0">▲ D${Number(m.fromDivision || 1)}</span>`;
                                } else if (m.origin === 'DOWN') {
                                    originBadge = `<span class="px-2 py-0.5 text-[10px] font-mono font-bold rounded bg-amber-950/60 border border-mars-yellow/60 text-mars-yellow whitespace-nowrap shrink-0">▼ D${Number(m.fromDivision || 1)}</span>`;
                                } else if (m.origin === 'NEW') {
                                    originBadge = `<span class="px-2 py-0.5 text-[10px] font-mono font-bold rounded bg-cyan-950/60 border border-mars-cyan/60 text-mars-cyan whitespace-nowrap shrink-0">NUEVA</span>`;
                                } else {
                                    originBadge = `<span class="px-2 py-0.5 text-[10px] font-mono rounded bg-slate-900 border border-slate-700 text-slate-400 whitespace-nowrap shrink-0">—</span>`;
                                }
                            }
                            const sepUpAfter = (hasUpZone && !m.isVirtual && m.slotIndex === 2)
                                ? `<div class="flex items-center gap-2 py-0.5 px-1 text-[10px] font-mono text-mars-green uppercase"><span>▲ Zona ascenso (Top 2)</span><span class="flex-1 border-b border-mars-green/40"></span></div>`
                                : '';
                            const sepDownBefore = (hasDownZone && !m.isVirtual && m.slotIndex === downStartSlot)
                                ? `<div class="flex items-center gap-2 py-0.5 px-1 text-[10px] font-mono text-mars-yellow uppercase"><span>▼ Zona descenso (Últimos 2)</span><span class="flex-1 border-b border-mars-yellow/40"></span></div>`
                                : '';
                            return `${sepDownBefore}
                            <div class="min-h-[44px] px-2.5 py-1.5 rounded flex items-center gap-2 ${rowClass}">
                                <span class="font-orbitron font-bold text-slate-300 text-xs w-6 shrink-0">#${m.slotIndex}</span>
                                <span class="font-bold text-white text-xs truncate flex-1 min-w-0">${this.escapeHTML(m.name)}</span>
                                <span class="px-2 py-0.5 text-[10px] font-mono rounded border shrink-0 whitespace-nowrap ${m.isVirtual ? 'bg-slate-900 border-slate-700 text-slate-400' : 'bg-slate-900 border-slate-700 text-slate-200'}">${this.escapeHTML(m.cls)}</span>
                                ${originBadge}
                                <span class="font-mono font-bold text-xs tabular-nums text-right shrink-0 whitespace-nowrap ${m.isVirtual ? 'text-slate-500' : 'text-mars-cyan'}">${m.isVirtual ? '—' : formatIgeComma(m.igePublic)}</span>
                            </div>${sepUpAfter}`;
                        }).join('');

                        return `
                        <div class="terminal-border bg-mars-card border-t-4 ${divBorderClass(div.division)} p-4 space-y-3">
                            <div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
                                <div>
                                    <h5 class="font-orbitron font-bold text-white text-sm uppercase">${this.escapeHTML(div.label)}</h5>
                                    <div class="text-[11px] font-mono text-slate-400 mt-0.5">${div.realCount} ${div.realCount === 1 ? 'equipo' : 'equipos'} · ${this.escapeHTML(igeBand)}</div>
                                </div>
                                <div class="flex flex-wrap gap-1">${classPills}</div>
                            </div>
                            <div class="space-y-1.5">${rowsHtml}</div>
                        </div>`;
                    }).join('')}
                </div>`;

            previewSectionHtml = `
            <div class="terminal-border bg-mars-card p-4 sm:p-5 border-t-4 border-t-mars-cyan space-y-4">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-mars-border pb-3">
                    <div>
                        <h4 class="font-orbitron text-mars-cyan text-xs sm:text-sm uppercase tracking-wider font-bold flex items-center gap-1">${marsIcon('eye', 'w-4 h-4 shrink-0')}<span>Vista previa de divisiones · ${this.escapeHTML(modeTitle)}</span></h4>
                        <p class="text-[11px] font-mono text-slate-300 mt-0.5">${modeSubtitle}</p>
                        ${allEnabledWindowsUsed ? `<p class="text-[11px] font-mono text-mars-yellow mt-1">Nota: ya están liquidadas todas las ventanas habilitadas del calendario actual.</p>` : ''}
                    </div>
                    <span class="px-2.5 py-1 text-[10px] font-mono font-bold uppercase rounded bg-cyan-950/60 border border-mars-cyan/60 text-mars-cyan shrink-0">Solo Coordinación · En vivo</span>
                </div>
                <p class="text-[11px] font-mono text-slate-400">Cálculo en vivo, no visible para alumnos hasta abrir ventana (${preview.totalCompanies} ${preview.totalCompanies === 1 ? 'startup activa' : 'startups activas'}).</p>
                ${classFilterBarHtml}
                ${boundaryTiesHtml}
                ${zeroIgeHtml}
                ${cardsHtml}
            </div>`;
        }

        let tableRowsHtml = '';
        if (tableWin) {
            const groups = Array.isArray(tableWin.groups) ? tableWin.groups : [];
            const resultsMap = (tableWin.results && typeof tableWin.results === 'object') ? tableWin.results : {};
            const vStats = (tableWin.virtualStats && typeof tableWin.virtualStats === 'object')
                ? tableWin.virtualStats
                : { deltaIge: 0, bonusPts: 0, totalPts: 0 };
            const allRows = [];
            groups.forEach(grp => {
                const divNum = Number(grp.division || 1);
                const memberListAdm = Array.isArray(grp.memberIds) ? grp.memberIds : [];
                const defRankAdm = Math.max(1, memberListAdm.length || 8);
                const groupRows = memberListAdm.map(rawMid => {
                    const mid = String(rawMid || '');
                    const isVirtual = mid === 'AEE_INDEX_VIRTUAL';
                    const coItem = isVirtual ? null : (state.data?.companies?.[mid] || null);
                    const cls = isVirtual ? 'AEE' : String(coItem?.classGroup || 'A').toUpperCase();
                    const rData = isVirtual ? null : (resultsMap[mid] || {});
                    return {
                        mid,
                        divNum,
                        rank: isVirtual ? defRankAdm : Number(rData.rank || defRankAdm),
                        name: isVirtual ? 'Índice AEE (Virtual)' : String(coItem?.name || mid),
                        cls,
                        coItem,
                        deltaIge: isVirtual ? Number(vStats.deltaIge || 0) : Number(rData.deltaIge || 0),
                        bonusPts: isVirtual ? Number(vStats.bonusPts || 0) : Number(rData.bonusPts || 0),
                        totalPts: isVirtual ? Number(vStats.totalPts || 0) : Number(rData.totalPts || 0),
                        movement: isVirtual ? 'STAY' : String(rData.movement || 'STAY').toUpperCase(),
                        prizeEurV: isVirtual ? 0 : Number(rData.prizeEurV || 0),
                        isVirtual,
                        retired: Boolean(rData?.retired)
                    };
                });
                const hasVirtual = groupRows.some(r => r.isVirtual);
                if (hasVirtual) {
                    groupRows.sort((a, b) => {
                        if (a.retired !== b.retired) return a.retired ? 1 : -1;
                        if (b.totalPts !== a.totalPts) return b.totalPts - a.totalPts;
                        if (b.bonusPts !== a.bonusPts) return b.bonusPts - a.bonusPts;
                        if (a.isVirtual !== b.isVirtual) return a.isVirtual ? 1 : -1;
                        return a.rank - b.rank;
                    });
                    groupRows.forEach((r, idx) => {
                        if (!r.retired) r.rank = idx + 1;
                    });
                } else {
                    groupRows.sort((a, b) => (a.rank - b.rank) || (b.totalPts - a.totalPts));
                }
                groupRows.forEach(r => {
                    if (!isTestScope && classFilter !== 'ALL' && r.cls !== classFilter) return;
                    if (!isTestScope && !r.isVirtual && r.coItem && typeof gamification !== 'undefined' && gamification.isTestCompany && gamification.isTestCompany(r.coItem, r.mid)) return;
                    allRows.push(r);
                });
            });
            allRows.sort((a, b) => (a.divNum - b.divNum) || (a.rank - b.rank));
            tableRowsHtml = allRows.length === 0
                ? `<tr><td colspan="9" class="p-6 text-center text-xs font-mono text-slate-400">Sin equipos para el filtro de clase actual (${this.escapeHTML(classFilter)}).</td></tr>`
                : allRows.map(r => {
                    const moveIcon = r.movement === 'UP'
                        ? '<span class="text-mars-green font-bold">▲</span>'
                        : (r.movement === 'DOWN'
                            ? '<span class="text-mars-yellow font-bold">▼</span>'
                            : '<span class="text-slate-400">—</span>');
                    const dStr = (typeof gamification !== 'undefined' && gamification.formatSignedDeltaIge) ? gamification.formatSignedDeltaIge(r.deltaIge) : r.deltaIge.toFixed(1);
                    const tStr = r.retired ? '—' : ((typeof gamification !== 'undefined' && gamification.formatSignedDeltaIge) ? gamification.formatSignedDeltaIge(r.totalPts) : r.totalPts.toFixed(1));
                    return `
                    <tr class="border-b border-slate-800/80 ${r.retired ? 'opacity-60' : 'hover:bg-slate-900/60'}">
                        <td class="sticky left-0 bg-slate-950 z-10 p-2 font-bold text-white max-w-[170px] truncate">${this.escapeHTML(r.name)}</td>
                        <td class="p-2 font-mono font-bold text-mars-cyan whitespace-nowrap">D${r.divNum}</td>
                        <td class="p-2 font-orbitron font-bold text-slate-200 whitespace-nowrap">${r.retired ? '—' : `#${r.rank}`}</td>
                        <td class="p-2 font-mono text-slate-300 whitespace-nowrap">${this.escapeHTML(r.cls)}</td>
                        <td class="p-2 font-mono text-right tabular-nums whitespace-nowrap ${r.deltaIge > 0 ? 'text-mars-green' : (r.deltaIge < 0 ? 'text-mars-yellow' : 'text-slate-300')}">${r.retired ? '—' : this.escapeHTML(dStr)}</td>
                        <td class="p-2 font-mono text-right tabular-nums text-mars-cyan whitespace-nowrap">${r.retired ? '—' : `+${r.bonusPts}/4`}</td>
                        <td class="p-2 font-orbitron font-black text-right tabular-nums text-white whitespace-nowrap">${this.escapeHTML(tStr)}</td>
                        <td class="p-2 text-center whitespace-nowrap">${moveIcon}</td>
                        <td class="p-2 font-mono text-right tabular-nums text-mars-green whitespace-nowrap">${r.prizeEurV > 0 ? `+${r.prizeEurV} €v` : '0 €v'}</td>
                    </tr>`;
                }).join('');
        }

        return `
        <div class="space-y-5">
            <div class="terminal-border bg-mars-card p-5 border-t-4 border-t-mars-cyan space-y-4">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-mars-border pb-3">
                    <div>
                        <h3 class="font-orbitron text-mars-cyan text-sm uppercase tracking-widest font-bold flex items-center gap-2">${marsIcon('swords', 'w-4 h-4 shrink-0')}<span>Duelos Generales de Fase III (4 Divisiones de 8)</span></h3>
                        <p class="text-xs text-slate-300 mt-0.5">Reparto 100 % por IGE público, cierre semiasistido y liquidación atómica de primas (+60 / +40 / +25 / +15 €v · 2 suben / 2 bajan) y medallas robables.</p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="ui.setAdminDuelsScope('promo')" class="min-h-[44px] px-3 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors inline-flex items-center gap-1 ${!isTestScope ? 'bg-emerald-400 border-emerald-300 text-black' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-mars-cyan'}">${!isTestScope ? (typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : '') : (typeof marsDot === 'function' ? marsDot('green') : '')}<span>Promoción (A–F)</span></button>
                        <button type="button" onclick="ui.setAdminDuelsScope('test')" class="min-h-[44px] px-3 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors inline-flex items-center gap-1 ${isTestScope ? 'bg-amber-400 border-amber-300 text-black' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-amber-400'}">${marsIcon('flask', 'w-4 h-4 shrink-0')}<span>Pruebas (TEST)</span></button>
                    </div>
                </div>

                ${!scopeEnabled ? `
                <div class="bg-amber-950/40 border border-mars-yellow/60 rounded p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                    <span class="text-mars-yellow font-mono">El interruptor de Duelos está en <strong>${this.escapeHTML(duelsMode.toUpperCase())}</strong>. Actívalo para abrir ventanas en <strong>${isTestScope ? 'TEST' : 'A–F'}</strong>.</span>
                    <button type="button" onclick="ui.navigateAdmin('gamif_flags')" class="min-h-[44px] px-3 py-2 bg-slate-900 border border-mars-yellow text-mars-yellow hover:bg-mars-yellow hover:text-black font-bold uppercase rounded whitespace-nowrap shrink-0 inline-flex items-center gap-1">${marsIcon('sliders', 'w-4 h-4 shrink-0')}<span>Ir a Módulos Activos</span></button>
                </div>` : ''}

                <!-- Bloque de ventana activa / acciones -->
                ${activeWin ? `
                <div class="bg-black/50 border ${effStatus === 'PENDING_SETTLEMENT' ? 'border-mars-yellow' : 'border-mars-cyan/60'} rounded p-4 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <span class="px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded ${effStatus === 'PENDING_SETTLEMENT' ? 'bg-amber-950/70 border border-mars-yellow text-mars-yellow' : 'bg-cyan-950/70 border border-mars-cyan text-mars-cyan'}">${effStatus === 'PENDING_SETTLEMENT' ? 'Pendiente de cierre' : 'En curso'}</span>
                            <h4 class="font-orbitron font-bold text-white text-sm mt-1">${this.escapeHTML(activeWin.label || activeWin.id)}</h4>
                            <p class="text-[11px] font-mono text-slate-400">Cierre previsto: ${this.escapeHTML(activeWin.endsAt || '—')}</p>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="px-2.5 py-1 text-xs font-mono rounded border ${pendTotal > 0 ? 'bg-amber-950/50 border-mars-yellow/70 text-mars-yellow' : 'bg-emerald-950/50 border-mars-green/60 text-mars-green'}">
                                ${pendTotal > 0 ? `Pendiente de revisión: ${Number(pend.pendingFlights || 0)} vuelos · ${Number(pend.pendingB2b || 0)} aduanas B2B · ${Number(pend.pendingDeliverables || 0)} entregas` : '✅ Sin pendientes de revisión'}
                            </span>
                            ${pendFlightsB2b > 0 ? `<button type="button" onclick="ui.navigateAdmin('dash', { dashFilter: 'PENDING' })" class="min-h-[44px] px-2.5 py-1.5 bg-slate-900 border border-mars-yellow/70 text-mars-yellow hover:bg-mars-yellow hover:text-black text-[11px] font-mono font-bold uppercase rounded whitespace-nowrap shrink-0 inline-flex items-center gap-1">${marsIcon('shield-check', 'w-4 h-4 shrink-0')}<span>Ir a Trámites</span></button>` : ''}
                            ${pendDelivs > 0 ? `<button type="button" onclick="ui.navigateAdmin('eval')" class="min-h-[44px] px-2.5 py-1.5 bg-slate-900 border border-mars-cyan/70 text-mars-cyan hover:bg-mars-cyan hover:text-black text-[11px] font-mono font-bold uppercase rounded whitespace-nowrap shrink-0 inline-flex items-center gap-1">${marsIcon('file-edit', 'w-4 h-4 shrink-0')}<span>Ir a Evaluación</span></button>` : ''}
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="ui.extendAdminDuelWindow('${this.escapeJsArg(scope)}', '${this.escapeJsArg(activeWin.id)}', 24)" class="min-h-[44px] px-3 py-2 bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan text-xs font-mono font-bold uppercase rounded">+24 h</button>
                        <button type="button" onclick="ui.extendAdminDuelWindow('${this.escapeJsArg(scope)}', '${this.escapeJsArg(activeWin.id)}', 48)" class="min-h-[44px] px-3 py-2 bg-slate-900 border border-slate-600 text-slate-200 hover:border-mars-cyan text-xs font-mono font-bold uppercase rounded">+48 h</button>
                        <button type="button" onclick="ui.confirmCloseDuelWindow('${this.escapeJsArg(scope)}', '${this.escapeJsArg(activeWin.id)}', ${pendTotal})" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black hover:bg-white text-xs font-orbitron font-black uppercase rounded ml-auto inline-flex items-center gap-1">${marsIcon('flag', 'w-4 h-4 shrink-0')}<span>Cerrar y Liquidar Ventana</span></button>
                    </div>
                </div>` : `
                <div class="bg-black/40 border border-slate-800 rounded p-4 space-y-2">
                    <div class="text-xs font-mono text-slate-300">No hay ninguna ventana abierta ahora mismo en <strong>${isTestScope ? 'TEST' : 'Promoción A–F'}</strong>.</div>
                    <div class="flex flex-wrap gap-2">
                        ${duelWindows.map(dw => {
                            const used = existingSlotIds.has(String(dw.id));
                            const disabled = !scopeEnabled || used || (dw.optional && !dw.enabled);
                            const labelBtn = used ? `✓ ${dw.id.toUpperCase()} liquidada` : `▶️ Abrir ${dw.id.toUpperCase()}`;
                            return `<button type="button" ${disabled ? 'disabled' : `onclick="ui.confirmOpenDuelWindow('${this.escapeJsArg(scope)}', '${this.escapeJsArg(dw.id)}')"`} class="min-h-[44px] px-3 py-2 text-xs font-mono font-bold uppercase rounded border transition-colors ${disabled ? 'bg-slate-900 border-slate-800 text-slate-500 cursor-not-allowed' : 'bg-mars-cyan text-black border-mars-cyan hover:bg-white'}">${this.escapeHTML(labelBtn)}</button>`;
                        }).join('')}
                        ${isTestScope ? `<button type="button" onclick="ui.confirmResetTestDuels()" class="min-h-[44px] px-3 py-2 bg-red-950/60 border border-mars-magenta/60 text-mars-magenta hover:bg-mars-magenta hover:text-white text-xs font-mono font-bold uppercase rounded ml-auto inline-flex items-center gap-1">${marsIcon('refresh', 'w-4 h-4 shrink-0')}<span>Resetear Duelos TEST</span></button>` : ''}
                    </div>
                </div>`}

                <!-- Calendario editable (3 ventanas) -->
                <details class="bg-black/40 border border-slate-800 rounded text-xs" ${windows.length === 0 ? 'open' : ''}>
                    <summary class="min-h-[44px] px-3 py-2 flex items-center justify-between cursor-pointer text-mars-cyan font-mono font-bold select-none">
                        <span class="inline-flex items-center gap-1">${marsIcon('calendar', 'w-4 h-4 shrink-0')}<span>Calendario de Ventanas (Europe/Madrid)</span></span>
                        <span class="shrink-0">▾</span>
                    </summary>
                    <div class="px-3 pb-3 pt-2 border-t border-slate-800 space-y-3">
                        ${duelWindows.map(dw => {
                            const used = existingSlotIds.has(String(dw.id));
                            const chList = (typeof gamification !== 'undefined' && gamification.getDuelChallengesForWindow)
                                ? gamification.getDuelChallengesForWindow(dw)
                                : [];
                            return `
                        <div class="grid grid-cols-1 md:grid-cols-12 gap-2 items-end bg-slate-950/70 border border-slate-800 p-3 rounded">
                            <div class="md:col-span-4 space-y-1.5">
                                <div class="text-xs font-bold text-white">${this.escapeHTML(dw.label || dw.id)}</div>
                                <div class="flex flex-wrap gap-1">
                                    ${chList.map(ch => `<span class="px-2 py-0.5 text-[10px] font-mono bg-cyan-950/60 border border-mars-cyan/50 text-mars-cyan rounded">${this.escapeHTML(ch.icon)} ${this.escapeHTML(ch.shortLabel || ch.title)}</span>`).join('')}
                                </div>
                                <div class="flex flex-wrap items-center gap-2">
                                    <button type="button" ${used ? 'disabled' : `onclick="ui.openDuelChallengesModal('${this.escapeJsArg(dw.id)}')"`} class="min-h-[44px] px-2.5 py-1.5 text-[11px] font-mono font-bold uppercase rounded border transition-colors ${used ? 'bg-slate-900 border-slate-800 text-slate-500 cursor-not-allowed' : 'bg-slate-900 border-mars-cyan/70 text-mars-cyan hover:bg-mars-cyan hover:text-black'}">
                                        🎯 Elegir Desafíos
                                    </button>
                                    ${dw.optional ? `<label class="inline-flex items-center gap-2 min-h-[44px] cursor-pointer text-[11px] font-mono text-mars-yellow"><input type="checkbox" id="duel-win-enabled-${this.escapeAttr(dw.id)}" ${dw.enabled ? 'checked' : ''} class="w-5 h-5"> Opcional (F4)</label>` : `<span class="text-[10px] font-mono text-slate-400">Obligatoria</span>`}
                                </div>
                            </div>
                            <div class="md:col-span-4">
                                <label class="block text-[10px] font-mono uppercase text-slate-400 mb-1">Apertura</label>
                                <input aria-label="Fecha de apertura de la ventana de duelos" type="datetime-local" id="duel-win-open-${this.escapeAttr(dw.id)}" value="${this.escapeAttr(String(dw.opensAt || '').slice(0, 16))}" style="font-size:16px;" class="min-h-[44px] w-full bg-black border border-slate-700 px-2.5 text-white font-mono rounded">
                            </div>
                            <div class="md:col-span-4">
                                <label class="block text-[10px] font-mono uppercase text-slate-400 mb-1">Cierre</label>
                                <input aria-label="Fecha de cierre de la ventana de duelos" type="datetime-local" id="duel-win-end-${this.escapeAttr(dw.id)}" value="${this.escapeAttr(String(dw.endsAt || '').slice(0, 16))}" style="font-size:16px;" class="min-h-[44px] w-full bg-black border border-slate-700 px-2.5 text-white font-mono rounded">
                            </div>
                        </div>`;
                        }).join('')}
                        <div class="flex justify-end">
                            <button type="button" onclick="ui.saveAdminDuelConfig()" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black hover:bg-white text-xs font-orbitron font-black uppercase rounded inline-flex items-center gap-1">${marsIcon('save', 'w-4 h-4 shrink-0')}<span>Guardar Calendario</span></button>
                        </div>
                    </div>
                </details>
            </div>

            ${previewSectionHtml}

            ${tableWin ? (activeWin ? `
            <div class="terminal-border bg-mars-card p-5 border-t-4 border-t-slate-600 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h4 class="font-orbitron text-white text-xs sm:text-sm uppercase font-bold">Tabla de Divisiones · ${this.escapeHTML(tableWin.label || tableWin.id)}</h4>
                    <span class="text-[10px] font-mono text-slate-400 uppercase">Filtro de clase: ${this.escapeHTML(classFilter)}</span>
                </div>
                ${!isTestScope ? `
                <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-1.5 pb-1">
                    ${['ALL', 'A', 'B', 'C', 'D', 'E', 'F'].map(clsKey => {
                        const isSel = classFilter === clsKey;
                        const clsLabel = clsKey === 'ALL' ? '🌐 Todas' : `Clase ${clsKey}`;
                        return `<button type="button" onclick="ui.setClassFilter('${clsKey}')" class="min-h-[44px] px-3 py-1.5 text-[11px] font-mono font-bold uppercase rounded border shrink-0 whitespace-nowrap transition-colors ${isSel ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-mars-cyan'}">${clsLabel}</button>`;
                    }).join('')}
                </div>` : ''}
                <p class="sm:hidden text-[11px] font-mono text-slate-400">↔ Desliza horizontalmente para ver todas las columnas</p>
                <div class="table-responsive-container max-h-[560px] overflow-y-auto overflow-x-auto border border-slate-800 rounded">
                    <table class="w-full text-left border-separate border-spacing-0 text-xs">
                        <thead class="sticky top-0 bg-slate-900 text-slate-300 font-mono uppercase text-[10px] z-20">
                            <tr>
                                <th class="sticky top-0 left-0 bg-slate-900 z-30 p-2 border-b border-slate-700 max-w-[170px]">Startup</th>
                                <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 whitespace-nowrap">Div.</th>
                                <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 whitespace-nowrap">#</th>
                                <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 whitespace-nowrap">Clase</th>
                                <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 text-right whitespace-nowrap">ΔIGE</th>
                                <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 text-right whitespace-nowrap">Bonus</th>
                                <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 text-right whitespace-nowrap">Total</th>
                                <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 text-center whitespace-nowrap">Mov.</th>
                                <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 text-right whitespace-nowrap">Prima</th>
                            </tr>
                        </thead>
                        <tbody>${tableRowsHtml}</tbody>
                    </table>
                </div>
            </div>` : `
            <details class="terminal-border bg-mars-card border-t-4 border-t-slate-600">
                <summary class="min-h-[44px] p-4 flex items-center justify-between gap-2 cursor-pointer font-orbitron text-slate-200 text-xs sm:text-sm uppercase font-bold select-none">
                    <span class="inline-flex items-center gap-1">${marsIcon('bar-chart', 'w-4 h-4 shrink-0')}<span>Última ventana liquidada · ${this.escapeHTML(tableWin.label || tableWin.id)}</span></span>
                    <span class="shrink-0 text-slate-400">▾</span>
                </summary>
                <div class="px-4 pb-4 pt-2 border-t border-slate-800 space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-[11px] font-mono text-slate-400">Resultados históricos cerrados.</span>
                        <span class="text-[10px] font-mono text-slate-400 uppercase">Filtro de clase: ${this.escapeHTML(classFilter)}</span>
                    </div>
                    ${!isTestScope ? `
                    <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-1.5 pb-1">
                        ${['ALL', 'A', 'B', 'C', 'D', 'E', 'F'].map(clsKey => {
                            const isSel = classFilter === clsKey;
                            const clsLabel = clsKey === 'ALL' ? '🌐 Todas' : `Clase ${clsKey}`;
                            return `<button type="button" onclick="ui.setClassFilter('${clsKey}')" class="min-h-[44px] px-3 py-1.5 text-[11px] font-mono font-bold uppercase rounded border shrink-0 whitespace-nowrap transition-colors ${isSel ? 'bg-mars-cyan border-mars-cyan text-black' : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-mars-cyan'}">${clsLabel}</button>`;
                        }).join('')}
                    </div>` : ''}
                    <p class="sm:hidden text-[11px] font-mono text-slate-400">↔ Desliza horizontalmente para ver todas las columnas</p>
                    <div class="table-responsive-container max-h-[560px] overflow-y-auto overflow-x-auto border border-slate-800 rounded">
                        <table class="w-full text-left border-separate border-spacing-0 text-xs">
                            <thead class="sticky top-0 bg-slate-900 text-slate-300 font-mono uppercase text-[10px] z-20">
                                <tr>
                                    <th class="sticky top-0 left-0 bg-slate-900 z-30 p-2 border-b border-slate-700 max-w-[170px]">Startup</th>
                                    <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 whitespace-nowrap">Div.</th>
                                    <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 whitespace-nowrap">#</th>
                                    <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 whitespace-nowrap">Clase</th>
                                    <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 text-right whitespace-nowrap">ΔIGE</th>
                                    <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 text-right whitespace-nowrap">Bonus</th>
                                    <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 text-right whitespace-nowrap">Total</th>
                                    <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 text-center whitespace-nowrap">Mov.</th>
                                    <th class="sticky top-0 bg-slate-900 z-20 p-2 border-b border-slate-700 text-right whitespace-nowrap">Prima</th>
                                </tr>
                            </thead>
                            <tbody>${tableRowsHtml}</tbody>
                        </table>
                    </div>
                </div>
            </details>`) : ''}
        </div>`;
    },

    openDuelChallengesModal(slotId) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const base = Array.isArray(state.data?.config?.duelWindows) ? state.data.config.duelWindows : [];
        const dw = base.find(w => w && String(w.id) === String(slotId));
        if (!dw) return;
        const initialIds = (typeof gamification !== 'undefined' && gamification.resolveDuelWindowChallengeIds)
            ? gamification.resolveDuelWindowChallengeIds(dw)
            : ['f3_flights', 'eff_boost'];
        this._duelChallengeDraft = { slotId: String(dw.id), ids: [...initialIds] };
        this._renderDuelChallengesModalBody(dw);
    },

    _renderDuelChallengesModalBody(dw) {
        const draft = this._duelChallengeDraft || { slotId: dw.id, ids: [] };
        const selected = new Set(draft.ids || []);
        const catalog = (typeof gamification !== 'undefined' && gamification.getDuelChallengesCatalog)
            ? gamification.getDuelChallengesCatalog()
            : [];
        const presets = (typeof DUEL_CHALLENGE_PRESETS !== 'undefined')
            ? Object.values(DUEL_CHALLENGE_PRESETS)
            : [
                { id: 'engineering', label: 'Ingeniería', icon: '🚀', ids: ['f3_flights', 'eff_boost'] },
                { id: 'commercial', label: 'Comercial', icon: '♻️', ids: ['b2b_trade', 'deliverables_on_time'] },
                { id: 'final_sprint', label: 'Sprint Final', icon: '📣', ids: ['mkt_or_orbita', 'deliverables_on_time'] }
            ];
        const countSel = selected.size;
        const html = `
        <div class="space-y-3 text-xs">
            <div class="bg-slate-900/90 border border-slate-800 rounded p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <div class="font-bold text-white">${this.escapeHTML(dw.label || dw.id)}</div>
                    <p class="text-[11px] text-slate-300">Elige exactamente <strong>2 desafíos</strong> (+2 pt cada uno, tope <strong>+4 pt</strong>). Se congelarán al abrir la ventana.</p>
                </div>
                <span class="px-2.5 py-1 rounded font-mono font-black border ${countSel === 2 ? 'bg-emerald-950/60 border-mars-green text-mars-green' : 'bg-amber-950/60 border-amber-400 text-amber-300'}">${countSel}/2</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[10px] font-mono uppercase text-slate-400 mr-1">Packs rápidos:</span>
                ${presets.map(p => `<button type="button" onclick="ui._applyDuelChallengePreset('${this.escapeJsArg(p.id)}')" class="min-h-[44px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono font-bold uppercase rounded bg-slate-900 border border-slate-700 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(`${this.escapeHTML(p.icon)} ${this.escapeHTML(p.label)}`, 'w-3.5 h-3.5 shrink-0') : `${this.escapeHTML(p.icon)} ${this.escapeHTML(p.label)}`}</button>`).join('')}
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${catalog.map(ch => {
                    const isSel = selected.has(ch.id);
                    return `
                    <button type="button" onclick="ui._toggleDuelChallengePick('${this.escapeJsArg(ch.id)}')" class="min-h-[44px] flex flex-col text-left p-3 rounded border transition-colors ${isSel ? 'bg-cyan-950/50 border-mars-cyan text-white' : 'bg-black/60 border-slate-800 text-slate-300 hover:border-slate-600'}">
                        <div class="flex items-center justify-between gap-2">
                            <span class="font-bold text-xs inline-flex items-center gap-1">${typeof this._formatCompassEmojiSvg === 'function' ? this._formatCompassEmojiSvg(`${this.escapeHTML(ch.icon)} ${this.escapeHTML(ch.title)}`, 'w-3.5 h-3.5 shrink-0') : `${this.escapeHTML(ch.icon)} ${this.escapeHTML(ch.title)}`}</span>
                            <span class="text-[10px] font-mono font-black px-1.5 py-0.5 rounded shrink-0 ${isSel ? 'bg-mars-cyan text-black' : 'bg-slate-900 text-slate-400'}">${isSel ? '✓ +2 pt' : '+2 pt'}</span>
                        </div>
                        <p class="text-[11px] text-slate-300 mt-1 leading-snug">${this.escapeHTML(ch.rule)}</p>
                    </button>`;
                }).join('')}
            </div>
        </div>`;
        const actions = `
        <div class="flex flex-wrap items-center justify-end gap-2 w-full">
            <button type="button" ${countSel === 2 ? '' : 'disabled'} onclick="ui.saveDuelChallengesFromModal('${this.escapeJsArg(dw.id)}')" class="min-h-[44px] px-4 py-2 font-black text-xs uppercase rounded inline-flex items-center gap-1 ${countSel === 2 ? 'bg-mars-cyan text-black hover:bg-white' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">${marsIcon('save', 'w-4 h-4 shrink-0')}<span>Guardar Desafíos (${countSel}/2)</span></button>
            <button type="button" onclick="ui.closeModal()" class="min-h-[44px] px-4 py-2 bg-slate-800 border border-slate-600 text-white hover:bg-slate-700 font-bold text-xs uppercase rounded">Cancelar</button>
        </div>`;
        this.showModal('🎯 Elegir Desafíos de Duelo', html, actions, 'max-w-2xl');
    },

    _toggleDuelChallengePick(chId) {
        if (!this._duelChallengeDraft) return;
        const base = Array.isArray(state.data?.config?.duelWindows) ? state.data.config.duelWindows : [];
        const dw = base.find(w => w && String(w.id) === String(this._duelChallengeDraft.slotId));
        if (!dw) return;
        const idStr = String(chId || '').trim();
        const cur = Array.isArray(this._duelChallengeDraft.ids) ? [...this._duelChallengeDraft.ids] : [];
        const idx = cur.indexOf(idStr);
        if (idx >= 0) {
            cur.splice(idx, 1);
        } else if (cur.length < 2) {
            cur.push(idStr);
        } else {
            return this.notify('Solo puedes elegir 2 desafíos por ventana (desmarca uno primero).', 'warning');
        }
        this._duelChallengeDraft.ids = cur;
        this._renderDuelChallengesModalBody(dw);
    },

    _applyDuelChallengePreset(presetKey) {
        if (!this._duelChallengeDraft) return;
        const base = Array.isArray(state.data?.config?.duelWindows) ? state.data.config.duelWindows : [];
        const dw = base.find(w => w && String(w.id) === String(this._duelChallengeDraft.slotId));
        if (!dw) return;
        const map = {
            engineering: ['f3_flights', 'eff_boost'],
            commercial: ['b2b_trade', 'deliverables_on_time'],
            final_sprint: ['mkt_or_orbita', 'deliverables_on_time']
        };
        const presetIds = (typeof DUEL_CHALLENGE_PRESETS !== 'undefined' && DUEL_CHALLENGE_PRESETS[presetKey])
            ? [...DUEL_CHALLENGE_PRESETS[presetKey].ids]
            : (map[presetKey] || null);
        if (!presetIds) return;
        this._duelChallengeDraft.ids = presetIds.slice(0, 2);
        this._renderDuelChallengesModalBody(dw);
    },

    async saveDuelChallengesFromModal(slotId) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this.acquireActionLock && !this.acquireActionLock('duels-save-challenges', 1000)) return;
        const draft = this._duelChallengeDraft;
        if (!draft || String(draft.slotId) !== String(slotId) || !Array.isArray(draft.ids) || draft.ids.length !== 2) {
            return this.notify('Selecciona exactamente 2 desafíos.', 'warning');
        }
        const base = Array.isArray(state.data?.config?.duelWindows) ? state.data.config.duelWindows : [];
        const next = base.map(dw => ({
            id: dw.id,
            opensAt: dw.opensAt,
            endsAt: dw.endsAt,
            enabled: dw.optional ? Boolean(dw.enabled) : true,
            bonusChallengeIds: String(dw.id) === String(slotId)
                ? draft.ids.slice(0, 2)
                : ((typeof gamification !== 'undefined' && gamification.resolveDuelWindowChallengeIds) ? gamification.resolveDuelWindowChallengeIds(dw) : dw.bonusChallengeIds)
        }));
        const res = await state.saveDuelConfig(next);
        if (res && res.ok) {
            this.closeModal();
            this.notify('🎯 Desafíos de la ventana guardados.', 'success');
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudieron guardar los desafíos.'}`, 'error');
        }
    },

    async saveAdminDuelConfig() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this.acquireActionLock && !this.acquireActionLock('duels-save-cfg', 1000)) return;
        const base = Array.isArray(state.data?.config?.duelWindows) ? state.data.config.duelWindows : [];
        const next = base.map(dw => {
            const openEl = document.getElementById(`duel-win-open-${dw.id}`);
            const endEl = document.getElementById(`duel-win-end-${dw.id}`);
            const enEl = document.getElementById(`duel-win-enabled-${dw.id}`);
            return {
                id: dw.id,
                opensAt: openEl ? String(openEl.value || dw.opensAt) : dw.opensAt,
                endsAt: endEl ? String(endEl.value || dw.endsAt) : dw.endsAt,
                enabled: dw.optional ? Boolean(enEl ? enEl.checked : dw.enabled) : true,
                bonusChallengeIds: (typeof gamification !== 'undefined' && gamification.resolveDuelWindowChallengeIds)
                    ? gamification.resolveDuelWindowChallengeIds(dw)
                    : dw.bonusChallengeIds
            };
        });
        const res = await state.saveDuelConfig(next);
        if (res && res.ok) {
            this.notify('✅ Calendario de Duelos guardado.', 'success');
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo guardar el calendario.'}`, 'error');
        }
    },

    confirmOpenDuelWindow(scope, slotId) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const scopeLabel = scope === 'test' ? 'Pruebas (TEST)' : 'Promoción (A–F)';
        this.confirmAction(
            '⚔️ Abrir Ventana de Duelo',
            `Se abrirá la ventana ${String(slotId).toUpperCase()} en ámbito ${scopeLabel} y se congelará la foto de salida (IGE y contadores).\n\n¿Deseas continuar?`,
            async () => {
                if (this.acquireActionLock && !this.acquireActionLock('duels-open', 1200)) return;
                const res = await state.openDuelWindow(scope, slotId);
                if (res && res.ok) {
                    this.notify(`⚔️ Ventana ${String(slotId).toUpperCase()} abierta.`, 'success');
                    this.render();
                } else {
                    this.notify(`❌ ${res?.error || 'No se pudo abrir la ventana.'}`, 'error');
                }
            },
            'Abrir ventana',
            false
        );
    },

    async extendAdminDuelWindow(scope, windowId, addHours) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this.acquireActionLock && !this.acquireActionLock('duels-extend', 1000)) return;
        const res = await state.extendDuelWindow(scope, windowId, Number(addHours) || 24);
        if (res && res.ok) {
            this.notify(`⏳ Ventana prorrogada +${Number(addHours) || 24} h.`, 'success');
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo prorrogar la ventana.'}`, 'error');
        }
    },

    confirmCloseDuelWindow(scope, windowId, pendingTotal = 0) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const scopeLabel = scope === 'test' ? 'Pruebas (TEST)' : 'Promoción (A–F)';
        const warnPend = Number(pendingTotal) > 0
            ? `\n\n⚠️ Quedan ${Number(pendingTotal)} elemento(s) pendientes de revisión. Conviene validarlos antes si corresponden a esta quincena.`
            : '';
        this.confirmAction(
            '🏁 Cerrar y Liquidar Ventana',
            `Se cerrará y liquidará la ventana en ${scopeLabel}: se abonarán las primas (Top 4: +60 / +40 / +25 / +15 €v), se actualizarán las victorias permanentes y se reconciliarán las medallas robables.${warnPend}`,
            async () => {
                if (this.acquireActionLock && !this.acquireActionLock('duels-close', 1500)) return;
                const res = await state.closeDuelWindow(scope, windowId);
                if (res && res.ok) {
                    this.notify('🏁 Ventana de Duelo cerrada y liquidada.', 'success');
                    this.render();
                } else {
                    this.notify(`❌ ${res?.error || 'No se pudo liquidar la ventana.'}`, 'error');
                }
            },
            'Cerrar y liquidar',
            false
        );
    },

    confirmResetTestDuels() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        this.confirmAction(
            '🔄 Resetear Duelos TEST',
            'Se purgarán todas las ventanas de Duelos del ámbito TEST, sus primas en el Libro Mayor de TEST y las medallas de duelo en empresas TEST.\n\nNo afecta a las clases A–F. ¿Continuar?',
            async () => {
                if (this.acquireActionLock && !this.acquireActionLock('duels-reset-test', 1500)) return;
                const res = await state.resetTestDuels();
                if (res && res.ok) {
                    this.notify('🔄 Duelos TEST reseteados.', 'success');
                    this.render();
                } else {
                    this.notify(`❌ ${res?.error || 'No se pudo resetear TEST.'}`, 'error');
                }
            },
            'Resetear TEST',
            true
        );
    },

    _getCoordAuthHeaders() {
        const token = state.user?.authToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '') || '';
        const headers = {
            'Content-Type': 'application/json',
            'X-Marsket-Auth': token
        };
        if (typeof auth !== 'undefined' && typeof auth.getSessionToken === 'function') {
            const tk = auth.getSessionToken();
            if (tk) headers['Authorization'] = `Bearer ${tk}`;
        }
        return headers;
    },

    async refreshBrentAdmin(actionType = 'manual') {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this.acquireActionLock && !this.acquireActionLock('brent-admin-refresh', 12000)) return;
        const curEl = document.getElementById('admin-brent-current');
        const baseEl = document.getElementById('admin-brent-base');
        const modeEl = document.getElementById('admin-brent-mode');
        const enEl = document.getElementById('admin-brent-enabled');
        const payload = {
            action: actionType,
            mode: modeEl ? modeEl.value : 'capped15',
            enabled: enEl ? (enEl.value === '1') : true
        };
        if (actionType !== 'fetch') {
            if (curEl && curEl.value) {
                const parsedCur = Number(String(curEl.value).replace(',', '.'));
                if (Number.isFinite(parsedCur)) payload.currentUsd = parsedCur;
            }
            if (baseEl && baseEl.value) {
                const parsedBase = Number(String(baseEl.value).replace(',', '.'));
                if (Number.isFinite(parsedBase)) payload.baseUsd = parsedBase;
            }
        } else {
            this.notify("⏳ Consultando cotización oficial del Brent...", "info");
        }
        try {
            const headers = this._getCoordAuthHeaders();
            if (!headers['X-Marsket-Auth'] && !headers['Authorization']) {
                return this.notify("❌ Sesión de Coordinación expirada. Vuelve a iniciar sesión.", "error");
            }
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/brent/refresh', { method: 'POST', headers, body: JSON.stringify(payload) });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) return this.notify("❌ " + (data.message || data.error || `Error HTTP ${res.status} actualizando Brent.`), "error");
            if (data.brent && typeof data.brent === 'object') {
                state.data.config = state.data.config || {};
                state.data.config.brent = data.brent;
                if (data.configUpdatedAt) state.data.config.updatedAt = Number(data.configUpdatedAt);
                if (data.version) state.data.version = Number(data.version);
                if (typeof state.saveLocalOnly === 'function') state.saveLocalOnly();
            }
            await state.fetchFromCloud(true);
            this.render();
            if (data.warning) this.notify("⚠️ " + data.warning, "warning");
            else if (Number(data.brent?.currentUsd || 0) > 0) this.notify(`✅ Índice Brent actualizado (${Number(data.brent.currentUsd).toFixed(2)} $/bbl).`, "success");
            else this.notify(`✅ Configuración Brent guardada (${data.brent?.enabled ? 'Activado' : 'Pausado'}).`, "success");
        } catch (e) {
            this.notify("❌ Error de red al consultar Brent.", "error");
        } finally {
            if (this.releaseActionLock) this.releaseActionLock('brent-admin-refresh');
        }
    },

    _readDividendScaleFromInputs() {
        const defaults = [100, 90, 80, 60, 40, 20, 10];
        return defaults.map((defVal, idx) => {
            const raw = document.getElementById(`div-scale-${idx + 1}`)?.value;
            if (raw === undefined || raw === null || String(raw).trim() === '') return defVal;
            const parsed = Number(raw);
            if (!Number.isFinite(parsed)) return defVal;
            return Math.max(0, Math.min(100, Math.round(parsed)));
        });
    },

    markDividendPreviewStale() {
        const box = document.getElementById('dividends-preview-box');
        if (!box || box.classList.contains('hidden')) return;
        this._lastDividendPreviewScale = null;
        const warn = document.getElementById('dividends-stale-warning');
        if (warn) warn.classList.remove('hidden');
        const btn = document.getElementById('btn-execute-dividends');
        if (btn) {
            btn.disabled = true;
            btn.classList.add('opacity-40', 'cursor-not-allowed');
        }
    },

    async previewPhase2Dividends() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const scale = this._readDividendScaleFromInputs();
        this._lastDividendPreviewScale = scale;
        try {
            const headers = this._getCoordAuthHeaders();
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/distribute-dividends', { method: 'POST', headers, body: JSON.stringify({ action: 'preview', scale }) });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) return this.notify("❌ " + (data.message || data.error || "Error al previsualizar dividendos."), "error");
            const box = document.getElementById('dividends-preview-box');
            if (!box) return;
            const fullList = Array.isArray(data.ranking) && data.ranking.length > 0 ? data.ranking : (data.awards || []);
            const totalCount = Number(data.totalRanked || fullList.length);
            const awardedCount = (data.awards || []).length;
            const zeroCount = Math.max(0, totalCount - awardedCount);
            const totalPayout = Number(data.totalPayout ?? (data.awards || []).reduce((acc, a) => acc + Number(a.amount || 0), 0));
            const timeStr = new Date(data.computedAt || Date.now()).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            const payoutStr = Number.isInteger(totalPayout) ? String(totalPayout) : totalPayout.toFixed(2).replace('.', ',');
            const summaryHtml = `<div class="flex flex-wrap justify-between items-center gap-2 text-[11px] font-mono bg-slate-900/90 border border-slate-700 px-2.5 py-1.5 rounded text-slate-200">
                <span>Promoción: <strong class="text-white">${totalCount}</strong> empresas (sin TEST) · <strong class="text-emerald-300">${awardedCount}</strong> con dividendo · <strong class="text-slate-400">${zeroCount}</strong> con 0 €v</span>
                <span class="text-emerald-300 font-bold">Total: ${payoutStr} €v · <span class="text-cyan-300 font-normal">En vivo ${this.escapeHTML(timeStr)}</span></span>
            </div>`;
            const rows = fullList.map(a => {
                const amt = Number(a.amount || 0);
                const isPaid = amt > 0;
                const amtTxt = Number.isInteger(amt) ? String(amt) : amt.toFixed(2).replace('.', ',');
                return `<div class="flex justify-between items-center gap-2 text-[11px] font-mono py-1 border-b border-slate-800 ${isPaid ? '' : 'opacity-70'}">
                    <span class="${isPaid ? 'text-white' : 'text-slate-400'}">#${a.rank} · <strong>${this.escapeHTML(a.name)}</strong> (${this.escapeHTML(a.classGroup)}) · <span class="${isPaid ? 'text-cyan-300' : 'text-slate-400'}">${this.escapeHTML(a.tierLabel || '')}</span> · IGE ${Number(a.ige).toFixed(1)}</span>
                    <span class="${isPaid ? 'text-emerald-400 font-bold' : 'text-slate-500'} shrink-0">${isPaid ? '+' + amtTxt : '0'} €v</span>
                </div>`;
            }).join('') || '<p class="text-xs text-slate-400">Sin empresas elegibles.</p>';
            box.classList.remove('hidden');
            const alreadyDone = Boolean(data.alreadyDistributed);
            const execBtn = (!alreadyDone && (data.awards || []).length > 0)
                ? `<button type="button" id="btn-execute-dividends" onclick="ui.confirmAction('Repartir Dividendos Fase II', '¿Confirmar el abono oficial en €v según la Clasificación General (${scale.join('/')} €v) y congelar el IGE final de Fase II? Esta operación es única e irreversible.', () => ui.executePhase2Dividends(ui._lastDividendPreviewScale), 'Ejecutar Reparto')" class="min-h-[44px] w-full bg-emerald-400 text-black hover:bg-white font-black text-xs uppercase px-4 py-2 rounded transition-colors inline-flex items-center justify-center gap-1">${marsIcon('coins', 'w-4 h-4 shrink-0')}<span>Ejecutar Reparto Oficial</span></button>`
                : (alreadyDone ? `<p class="text-[11px] font-mono text-emerald-400 font-bold flex items-center justify-center gap-1 py-1">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Reparto oficial de Fase II ya ejecutado.</span></p>` : '');
            box.innerHTML = `
                ${summaryHtml}
                <div id="dividends-stale-warning" class="hidden text-[11px] font-mono text-amber-300 bg-amber-950/50 border border-amber-500/50 px-2.5 py-1.5 rounded"><span class="inline-flex items-start gap-1.5">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0 mt-0.5') : ''}<span>Escala modificada — pulsa «Previsualizar Reparto» para recalcular antes de ejecutar.</span></span></div>
                <div class="overflow-y-auto bg-black/70 border border-slate-700 p-2.5 rounded" style="max-height: 20rem;">${rows}</div>
                ${execBtn}
            `;
        } catch (e) {
            this.notify("❌ Error de red al previsualizar dividendos.", "error");
        }
    },

    async executePhase2Dividends(scaleOverride = null) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this.acquireActionLock && !this.acquireActionLock('exec-dividends', 3000)) return;
        const btnDiv = document.getElementById('btn-execute-dividends');
        if (btnDiv) btnDiv.disabled = true;
        const scale = Array.isArray(scaleOverride) && scaleOverride.length === 7
            ? scaleOverride
            : (Array.isArray(this._lastDividendPreviewScale) && this._lastDividendPreviewScale.length === 7
                ? this._lastDividendPreviewScale
                : this._readDividendScaleFromInputs());
        try {
            const headers = this._getCoordAuthHeaders();
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/distribute-dividends', { method: 'POST', headers, body: JSON.stringify({ action: 'execute', scale }) });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) return this.notify("❌ " + (data.message || data.error || "No se pudo ejecutar el reparto."), "error");
            await state.fetchFromCloud(true);
            this.render();
            this.notify(`✅ Dividendos Fase II repartidos a ${(data.awards || []).length} startups.`, "success");
        } catch (e) {
            this.notify("❌ Error de red al ejecutar reparto de dividendos.", "error");
        } finally {
            if (btnDiv) btnDiv.disabled = false;
        }
    },

    renderAdminSettings() {
        const isCoord = state.user && state.user.role && state.user.role.startsWith('COORD');
        const subTab = (isCoord && (this.adminSettingsSubTab === 'announcement' || this.adminSettingsSubTab === 'drive_verifier'))
            ? this.adminSettingsSubTab
            : 'schedule';
        const settingsSubNavHtml = isCoord ? `
        <div class="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 mb-5 border-b border-mars-border pb-3" role="tablist" aria-label="Subsecciones Fases y Plazos">
            <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible items-center gap-2 pb-1 sm:pb-0">
                <button type="button" role="tab" aria-selected="${subTab === 'schedule'}"
                    onclick="ui.adminSettingsSubTab = 'schedule'; ui.render();"
                    class="shrink-0 min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-black uppercase tracking-wider border transition-all whitespace-nowrap ${subTab === 'schedule' ? 'bg-mars-cyan text-black border-mars-cyan shadow-[0_0_10px_rgba(0,240,255,0.3)]' : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'}">
                    ${typeof marsIcon === 'function' ? marsIcon('calendar', 'w-4 h-4 shrink-0') : ''}<span>Cronograma Maestro (24 Entregables)</span>
                </button>
                <button type="button" role="tab" aria-selected="${subTab === 'announcement'}"
                    onclick="ui.adminSettingsSubTab = 'announcement'; ui.render();"
                    class="shrink-0 min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-wider border transition-all whitespace-nowrap ${subTab === 'announcement' ? 'bg-mars-magenta text-white border-mars-magenta shadow-sm' : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'}">
                    ${typeof marsIcon === 'function' ? marsIcon('megaphone', 'w-4 h-4 shrink-0') : ''}<span>Comunicado de Fase</span>
                </button>
                <button type="button" role="tab" aria-selected="${subTab === 'drive_verifier'}"
                    onclick="ui.adminSettingsSubTab = 'drive_verifier'; ui.render();"
                    class="shrink-0 min-h-[44px] px-3 py-2 text-xs font-bold uppercase tracking-wider border transition-all whitespace-nowrap ${subTab === 'drive_verifier' ? 'bg-mars-green text-black border-mars-green font-black' : 'bg-mars-card text-slate-300 border-mars-border hover:text-white'}">
                    🔐 Verificador Drive
                </button>
            </div>
        </div>` : '';

        if (isCoord && subTab === 'announcement') {
            return `<div class="space-y-5">${settingsSubNavHtml}${this.renderAdminGamifAnnouncementSubTab()}</div>`;
        }
        if (isCoord && subTab === 'drive_verifier') {
            return `<div class="space-y-5">${settingsSubNavHtml}${this.renderAdminDriveVerifierSubTab()}</div>`;
        }

        const dl = state.data.config.deadlines || {};
        const schedule = state.data.config?.deliverableSchedule || {};
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];

        const phaseOrder = { 'I': 1, 'II': 2, 'III': 3, 'IV': 4 };
        const sortedDefs = [...defs].sort((a, b) => {
            const pA = phaseOrder[this.getDeliverablePhase ? this.getDeliverablePhase(a.key) : (a.phase || 'I')] || 99;
            const pB = phaseOrder[this.getDeliverablePhase ? this.getDeliverablePhase(b.key) : (b.phase || 'I')] || 99;
            return pA - pB;
        });

        const templatesCount = sortedDefs.filter(d => Boolean(this.getDeliverableTemplateUrl ? this.getDeliverableTemplateUrl(d.key) : (schedule[d.key]?.guideDocUrl || d.defaultGuideDocUrl))).length;

        const activePhaseFilter = this.settingsPhaseFilter || 'ALL';
        const scheduleCards = sortedDefs.map(d => {
            const currPhase = this.getDeliverablePhase ? this.getDeliverablePhase(d.key) : (d.phase || 'I');
            const isHiddenPhase = (activePhaseFilter !== 'ALL' && currPhase !== activePhaseFilter);
            const sched = schedule[d.key] || {};
            const openVal = sched.openDate || d.defaultOpenDate || '';
            const deadVal = sched.deadline || dl[d.key] || d.defaultDate || '';
            const guideVal = (this.getDeliverableTemplateUrl ? this.getDeliverableTemplateUrl(d.key) : (sched.guideDocUrl || d.defaultGuideDocUrl || '')) || '';
            const guideTestHref = guideVal ? (this.isDocsEditorUrl && this.isDocsEditorUrl(guideVal) ? this.getGoogleViewUrl(guideVal) : guideVal) : '';
            const rubricVal = (this.getDeliverableRubricUrl ? this.getDeliverableRubricUrl(d.key) : (sched.rubricUrl || '')) || '';
            const rubricTestHref = rubricVal ? (this.isDocsEditorUrl && this.isDocsEditorUrl(rubricVal) ? this.getGoogleViewUrl(rubricVal) : rubricVal) : '';
            const critInfo = typeof this.getCriterionForDocKey === 'function' ? this.getCriterionForDocKey(d.key) : null;
            const structRubric = critInfo && typeof this.getStructuredRubric === 'function' ? this.getStructuredRubric(critInfo.subject, critInfo.critId) : null;
            const canEdit = isCoord || (state.user && state.user.admin && (d.subject === (state.user.role || '') || state.user.role === 'DOCENTE'));

            return `
            <div data-phase="${this.escapeHTML(currPhase)}" class="${isHiddenPhase ? 'hidden ' : ''}bg-slate-900 border ${canEdit ? 'border-mars-cyan/40 bg-slate-900/90' : 'border-slate-800 opacity-90'} p-3.5 flex flex-col justify-between space-y-2.5 rounded">
                <div>
                    <div class="flex justify-between items-center gap-1.5 flex-wrap mb-1">
                        <span class="text-xs font-black uppercase px-2 py-0.5 bg-mars-cyan/10 text-mars-cyan border border-mars-cyan/40">${this.escapeHTML(d.subject)} • ${this.escapeHTML(d.weight)}</span>
                        <div class="flex items-center gap-1.5 flex-wrap">
                            ${guideVal ? `<span class="text-[10px] font-black uppercase px-2 py-0.5 bg-mars-green/15 text-mars-green border border-mars-green/50 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Plantilla Activa</span></span>` : `<span class="text-[10px] font-mono uppercase px-2 py-0.5 bg-slate-800 text-slate-400 border border-slate-700 rounded">Sin plantilla</span>`}
                            ${structRubric ? `<span class="text-[10px] font-black uppercase px-2 py-0.5 bg-cyan-950/80 text-mars-cyan border border-mars-cyan/60 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Rúbrica CSV activa (v${Number(structRubric.version || 1)})</span></span>` : (critInfo ? `<span class="text-[10px] font-mono uppercase px-2 py-0.5 bg-slate-800 text-slate-400 border border-slate-700 rounded">Sin rúbrica CSV</span>` : '')}
                            ${rubricVal ? `<span class="text-[10px] font-black uppercase px-2 py-0.5 bg-mars-pink/15 text-mars-pink-soft border border-mars-pink/50 rounded inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('clipboard-list', 'w-4 h-4 shrink-0') : ''}<span>Drive</span></span>` : ''}
                            <span class="text-[10px] text-slate-400 font-mono uppercase">${this.escapeHTML(d.key)}</span>
                        </div>
                    </div>
                    <h4 class="text-xs text-white font-bold uppercase leading-snug">${this.escapeHTML(d.name)}</h4>
                </div>
                <div class="space-y-1">
                    <label for="sched-open-${this.escapeHTML(d.key)}" class="text-[10px] text-mars-cyan uppercase font-bold block">1. Apertura (Desbloqueo)</label>
                    <input type="datetime-local" id="sched-open-${this.escapeHTML(d.key)}" value="${this.escapeHTML(openVal)}" ${canEdit ? '' : 'disabled'} class="input-open-date min-h-[44px] w-full bg-black border border-slate-700 p-2 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-cyan disabled:opacity-50">
                </div>
                <div class="space-y-1">
                    <label for="sched-dead-${this.escapeHTML(d.key)}" class="text-[10px] text-mars-yellow uppercase font-bold block">2. Cierre (Límite Entrega)</label>
                    <input type="datetime-local" id="sched-dead-${this.escapeHTML(d.key)}" value="${this.escapeHTML(deadVal)}" ${canEdit ? '' : 'disabled'} class="input-deadline min-h-[44px] w-full bg-black border border-slate-700 p-2 text-base sm:text-xs text-mars-yellow font-mono outline-none focus:border-mars-yellow disabled:opacity-50">
                </div>
                <details class="border border-slate-800 bg-slate-950/60 rounded">
                    <summary class="min-h-[44px] px-3 py-2 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono font-bold text-slate-200 hover:text-mars-cyan select-none">
                        <span>📄 Plantilla y Rúbrica</span>
                        <span class="text-mars-cyan text-[11px] shrink-0">▾ Desplegar</span>
                    </summary>
                    <div class="p-3 pt-2 border-t border-slate-800 space-y-2.5">
                        <div class="space-y-1">
                            <label for="sched-guide-${this.escapeAttr(d.key)}" class="text-[10px] text-mars-green uppercase font-bold block">3. Plantilla Oficial Drive (Opcional)</label>
                            <input type="url" id="sched-guide-${this.escapeAttr(d.key)}" value="${this.escapeAttr(guideVal)}" placeholder="https://docs.google.com/document/d/..." ${canEdit ? `onkeydown="if(event.key==='Enter'){event.preventDefault();ui.saveDeliverableSchedule('${this.escapeJsArg(d.key)}');}"` : 'disabled'} class="input-guide-url min-h-[44px] w-full bg-black border border-slate-700 p-2 text-base sm:text-xs text-mars-green font-mono outline-none focus:border-mars-green disabled:opacity-50">
                        </div>
                        <div class="space-y-1">
                            <label for="sched-rubric-${this.escapeAttr(d.key)}" class="text-[10px] text-mars-pink-soft uppercase font-bold block">4. Rúbrica de Corrección Drive (Opcional)</label>
                            <input type="url" id="sched-rubric-${this.escapeAttr(d.key)}" value="${this.escapeAttr(rubricVal)}" placeholder="https://docs.google.com/document/d/..." ${canEdit ? `onkeydown="if(event.key==='Enter'){event.preventDefault();ui.saveDeliverableSchedule('${this.escapeJsArg(d.key)}');}"` : 'disabled'} class="input-rubric-url min-h-[44px] w-full bg-black border border-slate-700 p-2 text-base sm:text-xs text-mars-pink-soft font-mono outline-none focus:border-mars-pink/60 disabled:opacity-50">
                        </div>
                        ${(critInfo && canEdit) ? `
                        <div class="p-2 bg-black/50 border border-mars-cyan/30 rounded space-y-1.5">
                            <span class="text-[10px] font-mono font-bold uppercase text-mars-cyan flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bar-chart', 'w-4 h-4 shrink-0') : ''}<span>Rúbrica Interactiva CSV (Prioritaria)</span></span>
                            <div class="flex flex-wrap gap-1.5">
                                <button type="button" onclick="ui.triggerCronogramaCsvUpload('${this.escapeJsArg(d.key)}')" class="min-h-[44px] flex-1 bg-mars-pink/15 hover:bg-mars-pink hover:text-black border border-mars-pink/60 text-mars-pink-soft text-[11px] font-mono font-bold uppercase px-2 py-1 rounded transition-colors inline-flex items-center justify-center gap-1">${marsIcon('folder', 'w-4 h-4 shrink-0')}<span>Subir CSV</span></button>
                                <button type="button" onclick="ui.openRubricEditorModal('${this.escapeJsArg(critInfo.subject)}', '${this.escapeJsArg(critInfo.critId)}')" class="min-h-[44px] bg-slate-800 hover:bg-mars-cyan hover:text-black border border-slate-600 text-slate-200 text-[11px] font-mono font-bold uppercase px-2.5 py-1 rounded transition-colors inline-flex items-center justify-center gap-1">${marsIcon('file-edit', 'w-4 h-4 shrink-0')}<span>Editar</span></button>
                                <button type="button" onclick="ui.downloadRubricCsvTemplate()" class="min-h-[44px] bg-emerald-950/60 hover:bg-emerald-400 hover:text-black border border-emerald-500/60 text-emerald-200 text-[11px] font-mono font-bold uppercase px-2.5 py-1 rounded transition-colors inline-flex items-center justify-center gap-1" title="Descargar Plantilla CSV">${marsIcon('download', 'w-4 h-4 shrink-0')}<span>Plantilla</span></button>
                            </div>
                        </div>` : ''}
                        ${guideTestHref ? `
                        <div class="flex items-center gap-2">
                            <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(guideTestHref) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] flex-1 bg-cyan-950/50 hover:bg-cyan-900/60 border border-mars-cyan/60 text-mars-cyan font-bold text-xs uppercase px-2.5 py-2 flex items-center justify-center gap-1 transition-colors rounded">
                                ${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>Probar Plantilla ↗</span>
                            </a>
                            ${canEdit ? `
                            <button type="button" onclick="ui.promptClearDeliverableTemplate('${this.escapeJsArg(d.key)}')" class="min-h-[44px] shrink-0 bg-red-950/40 hover:bg-red-900/60 border border-red-500/60 text-red-300 font-bold text-xs uppercase px-3 py-2 flex items-center justify-center gap-1 transition-colors rounded">
                                ${marsIcon('trash', 'w-4 h-4 shrink-0')}<span>Quitar</span>
                            </button>
                            ` : ''}
                        </div>
                        ` : ''}
                        ${rubricTestHref ? `
                        <div class="flex items-center gap-2">
                            <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(rubricTestHref) : '#'}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] flex-1 bg-mars-pink/15 hover:bg-mars-pink/15 border border-mars-pink/60 text-mars-pink-soft font-bold text-xs uppercase px-2.5 py-2 flex items-center justify-center gap-1 transition-colors rounded">
                                ${marsIcon('clipboard-list', 'w-4 h-4 shrink-0')}<span>Ver Rúbrica ↗</span>
                            </a>
                            ${canEdit ? `
                            <button type="button" onclick="ui.promptClearDeliverableRubric('${this.escapeJsArg(d.key)}')" class="min-h-[44px] shrink-0 bg-red-950/40 hover:bg-red-900/60 border border-red-500/60 text-red-300 font-bold text-xs uppercase px-3 py-2 flex items-center justify-center gap-1 transition-colors rounded">
                                ${marsIcon('trash', 'w-4 h-4 shrink-0')}<span>Quitar</span>
                            </button>
                            ` : ''}
                        </div>
                        ` : ''}
                    </div>
                </details>
                <div class="pt-1.5 border-t border-slate-800 space-y-2">
                    <button type="button" ${isCoord ? `onclick="ui.modalSelectDeliverablePhase('${this.escapeJsArg(d.key)}')"` : 'disabled'} class="min-h-[44px] w-full bg-slate-800/90 hover:bg-slate-800 border border-mars-cyan/40 hover:border-mars-cyan text-mars-cyan font-bold text-xs uppercase px-2.5 py-2 flex items-center justify-between transition-colors disabled:opacity-50">
                        <span class="inline-flex items-center gap-1">${marsIcon('folder', 'w-4 h-4 shrink-0')}<span>Fase Actual: FASE ${this.escapeHTML(currPhase)}</span></span>
                        ${isCoord ? `<span class="text-[10px] text-amber-400 font-mono">Cambiar Fase ➔</span>` : ''}
                    </button>
                    ${canEdit ? `
                    <button type="button" onclick="ui.saveDeliverableSchedule('${this.escapeJsArg(d.key)}')" class="min-h-[44px] w-full bg-mars-green/20 hover:bg-mars-green/30 border border-mars-green text-mars-green font-bold text-xs uppercase px-2 py-1.5 flex items-center justify-center gap-1.5 transition-colors">
                        ${marsIcon('save', 'w-4 h-4 shrink-0')}<span>Guardar Plantilla y Fechas</span>
                    </button>
                    ` : ''}
                </div>
            </div>`;
        }).join('');

        return `
        <div class="space-y-6">
            ${settingsSubNavHtml}
            <input aria-label="Subir archivo CSV de rúbrica" type="file" id="cronograma-rubric-csv-input" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" class="hidden" onchange="ui.handleCronogramaCsvUpload(this)">
            <div class="terminal-border bg-mars-card p-6 border-t-4 border-t-mars-cyan">
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 border-b border-mars-border pb-3 gap-2">
                    <div>
                        <h3 class="font-orbitron text-mars-cyan text-sm uppercase tracking-widest font-bold flex items-center gap-2">${marsIcon('clock', 'w-4 h-4 shrink-0')}<span>Cronograma Maestro: Entregables Curriculares y Candados</span></h3>
                        <p class="text-xs text-slate-300 uppercase mt-0.5">Control centralizado de aperturas automáticas, plazos de entrega y plantillas Google Docs (${defs.length} Hitos).</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        ${isCoord ? `<button type="button" onclick="ui.modalManagePhases()" class="min-h-[44px] bg-mars-yellow text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all shadow-[0_0_10px_rgba(255,204,0,0.3)] inline-flex items-center gap-1">${marsIcon('sliders', 'w-4 h-4 shrink-0')}<span>Control Rápido de Fases (I–V)</span></button>` : ''}
                        ${isCoord ? `<button type="button" onclick="ui.modalPhaseDeliverablesReport()" class="min-h-[44px] bg-slate-900 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black px-3 py-2 text-xs font-black uppercase transition-all inline-flex items-center gap-1">${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>Informe de Fase</span></button>` : ''}
                        <button type="button" onclick="ui.saveAllDeliverableSchedules()" class="min-h-[44px] bg-mars-cyan text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all shadow-[0_0_10px_rgba(0,255,204,0.3)] inline-flex items-center gap-1">${marsIcon('save', 'w-4 h-4 shrink-0')}<span>Guardar Cronograma</span></button>
                        <span class="min-h-[44px] inline-flex items-center gap-1 bg-mars-green/10 border border-mars-green text-mars-green px-3 py-1 text-xs font-black uppercase font-mono">${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>${templatesCount}/${defs.length} con Plantilla</span></span>
                        <span class="min-h-[44px] inline-flex items-center bg-mars-cyan/10 border border-mars-cyan text-mars-cyan px-3 py-1 text-xs font-black uppercase font-mono">${defs.length} Entregables</span>
                    </div>
                </div>
                <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible items-center gap-2 mb-3 pb-1 sm:pb-0">
                    <span class="text-xs text-slate-300 font-bold uppercase shrink-0">Filtrar por Fase:</span>
                    ${['ALL', 'I', 'II', 'III', 'IV'].map(p => `
                        <button type="button" data-settings-phase-btn="${p}" onclick="ui.filterSettingsPhaseDOM('${p}');" class="shrink-0 whitespace-nowrap min-h-[44px] lg:min-h-[36px] px-3 py-1 text-xs font-bold uppercase border transition-colors ${activePhaseFilter === p ? 'bg-mars-cyan text-black border-mars-cyan font-black' : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'}">
                            ${p === 'ALL' ? 'Todas' : `Fase ${p}`}
                        </button>
                    `).join('')}
                </div>
                <div id="cronograma-cards-grid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 max-h-[700px] overflow-y-auto pr-2">
                    ${scheduleCards}
                </div>
            </div>
        </div>`;
    },

    filterSettingsPhaseDOM(phase) {
        this.settingsPhaseFilter = phase || 'ALL';
        const grid = document.getElementById('cronograma-cards-grid');
        if (grid) {
            grid.querySelectorAll('[data-phase]').forEach(card => {
                const ph = card.getAttribute('data-phase') || '';
                card.classList.toggle('hidden', this.settingsPhaseFilter !== 'ALL' && ph !== this.settingsPhaseFilter);
            });
        }
        document.querySelectorAll('[data-settings-phase-btn]').forEach(btn => {
            const p = btn.getAttribute('data-settings-phase-btn');
            const isActive = (p === this.settingsPhaseFilter);
            btn.classList.toggle('bg-mars-cyan', isActive);
            btn.classList.toggle('text-black', isActive);
            btn.classList.toggle('border-mars-cyan', isActive);
            btn.classList.toggle('font-black', isActive);
            btn.classList.toggle('bg-slate-900', !isActive);
            btn.classList.toggle('text-slate-300', !isActive);
            btn.classList.toggle('border-slate-700', !isActive);
        });
    },

    renderAdminDriveVerifierSubTab() {
        const isCoord = Boolean(state.user?.admin && String(state.user?.role || '').startsWith('COORD'));
        if (!isCoord) return '';

        if (!this._driveVerifierAdmin && !this._driveVerifierAdminLoading && typeof fetch === 'function') {
            this.loadDriveVerifierConfig();
        }

        const cfg = this._driveVerifierAdmin || null;
        const isLoading = Boolean(this._driveVerifierAdminLoading);
        const isActive = Boolean(cfg && cfg.enabled);
        const statusBadge = isLoading
            ? `<span class="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-mono font-bold uppercase bg-slate-800 border border-slate-600 text-slate-200 rounded whitespace-nowrap">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Consultando servidor...</span></span>`
            : isActive
                ? `<span class="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-mono font-bold uppercase bg-emerald-950/60 border border-emerald-500/60 text-emerald-300 rounded whitespace-nowrap">${typeof marsDot === 'function' ? marsDot('green') : ''}<span>Activo</span></span>`
                : `<span class="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-mono font-bold uppercase bg-slate-900 border border-slate-600 text-slate-300 rounded whitespace-nowrap">${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>Desactivado</span></span>`;

        const savedUrl = cfg?.scriptUrl ? String(cfg.scriptUrl) : '';
        const hasToken = Boolean(cfg?.hasToken);
        const tokenPreview = cfg?.tokenPreview ? String(cfg.tokenPreview) : '';
        const updatedInfo = (cfg?.updatedAt && cfg.updatedAt > 0)
            ? `Última actualización: ${this.escapeHTML(new Date(Number(cfg.updatedAt)).toLocaleString('es-ES'))}${cfg.updatedBy ? ' · ' + this.escapeHTML(String(cfg.updatedBy)) : ''}`
            : 'Sin configurar todavía en el servidor.';

        return `
        <div class="terminal-border bg-mars-card p-6 border-t-4 border-t-mars-cyan space-y-5">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-mars-border pb-3">
                <div>
                    <h3 class="font-orbitron text-mars-cyan text-sm uppercase tracking-widest font-bold flex items-center gap-2">${marsIcon('lock', 'w-4 h-4 shrink-0')}<span>Verificador Automático de Permisos Google Drive</span></h3>
                    <p class="text-xs text-slate-300 font-sans mt-1 leading-relaxed">
                        Conecta tu servidor CDMON con un Google Apps Script privado de tu cuenta de Fomento para comprobar si cada documento entregado tiene acceso real de lectura.
                        <strong>100 % Zero-PII</strong> (solo viaja el ID del documento) y <strong>sin bloquear nunca la clase</strong> si Google tarda o falla.
                    </p>
                </div>
                <div class="shrink-0">${statusBadge}</div>
            </div>

            <div class="bg-slate-900/90 border border-slate-700 p-4 rounded space-y-4">
                <label class="mars-checkbox-label flex items-start gap-2.5 cursor-pointer p-2.5 bg-black/50 border border-slate-700 rounded min-h-[44px]">
                    <input type="checkbox" id="drv-verif-enabled" class="mars-touch-input" ${isActive ? 'checked' : ''}>
                    <span class="mars-checkbox-visual mt-0.5"></span>
                    <span class="text-xs text-slate-200 font-sans">
                        <strong>Activar verificación automática</strong> en entregas de alumnos y panel de evaluación docente.
                    </span>
                </label>

                <div class="space-y-1.5">
                    <label for="drv-verif-url" class="text-xs text-mars-cyan uppercase font-bold block">1. URL de la aplicación web (Google Apps Script /exec)</label>
                    <input type="url" id="drv-verif-url" value="${this.escapeAttr(savedUrl)}" placeholder="https://script.google.com/macros/s/.../exec"
                        class="min-h-[44px] w-full bg-black border border-slate-700 p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-cyan rounded">
                </div>

                <div class="space-y-1.5">
                    <label for="drv-verif-token" class="text-xs text-mars-yellow uppercase font-bold block">2. Clave secreta compartida (SECRET_TOKEN)</label>
                    <input type="password" id="drv-verif-token" autocomplete="new-password" placeholder="${hasToken ? 'Dejar vacío para conservar la clave actual' : 'Genera o pega tu clave secreta privada'}"
                        class="min-h-[44px] w-full bg-black border border-slate-700 p-2.5 text-base sm:text-xs text-mars-yellow font-mono outline-none focus:border-mars-yellow rounded">
                    <p class="text-[11px] text-slate-400 font-sans">
                        ${hasToken
                            ? `Clave guardada en el servidor (cifrada): <span class="font-mono text-emerald-300">${this.escapeHTML(tokenPreview)}</span>. Deja el campo vacío si no quieres cambiarla.`
                            : 'Aún no hay ninguna clave guardada en el servidor. Se cifra en SQLite y nunca se sube a GitHub.'}
                    </p>
                </div>

                <div id="drv-verif-generated-box" class="hidden p-3 bg-emerald-950/40 border border-emerald-500/60 rounded text-xs font-sans text-emerald-200 space-y-1">
                    <p class="font-bold flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('check-circle', 'w-4 h-4 shrink-0') : ''}<span>Nueva clave generada (cópiala en tu Apps Script y pulsa «Guardar configuración»):</span></p>
                    <p id="drv-verif-generated-value" class="font-mono text-white break-words bg-black/60 p-2 rounded border border-emerald-500/40"></p>
                </div>

                <div class="flex flex-wrap items-center gap-2 pt-1">
                    <button type="button" onclick="ui.generateDriveVerifierSecretToken()"
                        class="min-h-[44px] px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-bold uppercase rounded transition-colors inline-flex items-center gap-1">
                        ${marsIcon('key', 'w-4 h-4 shrink-0')}<span>Generar clave segura</span>
                    </button>
                    <button type="button" onclick="ui.copyDriveVerifierAppsScriptTemplate()"
                        class="min-h-[44px] px-3 py-2 bg-cyan-950/60 hover:bg-cyan-900/70 border border-mars-cyan/60 text-mars-cyan text-xs font-bold uppercase rounded transition-colors inline-flex items-center gap-1">
                        ${marsIcon('clipboard-list', 'w-4 h-4 shrink-0')}<span>Copiar código Apps Script</span>
                    </button>
                    <button type="button" onclick="ui.saveDriveVerifierConfig()"
                        class="min-h-[44px] px-4 py-2 bg-mars-green text-black hover:bg-white text-xs font-black uppercase rounded transition-colors inline-flex items-center gap-1">
                        ${marsIcon('save', 'w-4 h-4 shrink-0')}<span>Guardar configuración</span>
                    </button>
                </div>
                <p class="text-[11px] text-slate-400 font-mono">${updatedInfo}</p>
            </div>

            <div class="bg-black/40 border border-mars-cyan/40 p-4 rounded space-y-3">
                <h4 class="text-xs font-orbitron font-bold uppercase text-mars-cyan tracking-wider flex items-center gap-1">${marsIcon('flask', 'w-4 h-4 shrink-0')}<span>Banco de Prueba en Vivo</span></h4>
                <p class="text-xs text-slate-300 font-sans">Pega el enlace de un Google Doc individual (Docs, Sheets o Slides) para comprobar que el servidor CDMON se comunica correctamente con tu script.</p>
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="url" id="drv-verif-test-doc" aria-label="Enlace de documento Google Drive para probar conexión" placeholder="https://docs.google.com/document/d/..."
                        class="min-h-[44px] flex-1 bg-black border border-slate-700 p-2.5 text-base sm:text-xs text-white font-mono outline-none focus:border-mars-cyan rounded">
                    <button type="button" onclick="ui.testDriveVerifierConnection()"
                        class="min-h-[44px] shrink-0 px-4 py-2 bg-mars-cyan text-black hover:bg-white text-xs font-black uppercase rounded transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1">
                        ${marsIcon('flask', 'w-4 h-4 shrink-0')}<span>Probar conexión ahora</span>
                    </button>
                </div>
                <div id="drv-verif-test-result" class="text-xs font-sans"></div>
            </div>

            <details class="bg-slate-900/70 border border-slate-700 rounded p-3 text-xs font-sans text-slate-300">
                <summary class="cursor-pointer font-bold text-slate-100 min-h-[44px] flex items-center gap-2">
                    ${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>Guía rápida: cómo actualizar la clave en tu Google Apps Script (3 pasos)</span>
                </summary>
                <ol class="list-decimal list-inside space-y-1.5 mt-2 pl-1 text-slate-300 leading-relaxed">
                    <li>Pulsa <strong>«Generar clave segura»</strong> y después <strong>«Copiar código Apps Script»</strong>.</li>
                    <li>En <strong>script.google.com</strong>, reemplaza todo el código por el que acabas de copiar, guarda y pulsa <strong>Implementar → Gestionar implementaciones → Editar → Nueva versión → Implementar</strong>.</li>
                    <li>Vuelve aquí, pega la URL <code>/exec</code> (si cambió), marca <strong>Activar</strong>, pulsa <strong>«Guardar configuración»</strong> y valida con el <strong>Banco de Prueba en Vivo</strong>.</li>
                </ol>
            </details>
        </div>`;
    },

    async loadDriveVerifierConfig() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        this._driveVerifierAdminLoading = true;
        const token = state.user?.authToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '') || '';
        try {
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/drive-verifier', {
                method: 'GET',
                headers: {
                    'Cache-Control': 'no-cache',
                    ...(token ? { 'X-Marsket-Auth': token } : {})
                },
                cache: 'no-store'
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data && data.ok) {
                this._driveVerifierAdmin = data;
            } else {
                this._driveVerifierAdmin = { enabled: false, scriptUrl: '', hasToken: false, tokenPreview: '', updatedAt: 0, updatedBy: '' };
                if (data?.message && typeof this.notify === 'function') this.notify(data.message, 'warning');
            }
        } catch (err) {
            this._driveVerifierAdmin = { enabled: false, scriptUrl: '', hasToken: false, tokenPreview: '', updatedAt: 0, updatedBy: '' };
        } finally {
            this._driveVerifierAdminLoading = false;
            if (this.adminSettingsSubTab === 'drive_verifier' && typeof this.render === 'function') {
                this.render();
            }
        }
    },

    generateDriveVerifierSecretToken() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
        let body = '';
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
            const bytes = new Uint8Array(28);
            crypto.getRandomValues(bytes);
            for (let i = 0; i < bytes.length; i++) body += alphabet[bytes[i] % alphabet.length];
        } else {
            for (let i = 0; i < 28; i++) body += alphabet[Math.floor(Math.random() * alphabet.length)];
        }
        const generated = `MKT_drv_${body}`;
        const tokEl = document.getElementById('drv-verif-token');
        if (tokEl) tokEl.value = generated;
        const box = document.getElementById('drv-verif-generated-box');
        const valEl = document.getElementById('drv-verif-generated-value');
        if (valEl) valEl.textContent = generated;
        if (box && box.classList) box.classList.remove('hidden');
        this.notify('Nueva clave generada. Copia el código Apps Script y guarda la configuración.', 'success');
        return generated;
    },

    async copyDriveVerifierAppsScriptTemplate() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const tokEl = document.getElementById('drv-verif-token');
        const tok = tokEl ? String(tokEl.value || '').trim() : '';
        if (!tok) {
            this.notify('Genera o escribe primero la clave secreta para incluirla en el código.', 'warning');
            if (tokEl && typeof tokEl.focus === 'function') tokEl.focus();
            return;
        }
        const scriptCode = [
            `const SECRET_TOKEN = ${JSON.stringify(tok)};`,
            '',
            'function doGet(e) {',
            '  const token = (e && e.parameter && e.parameter.token) ? String(e.parameter.token) : \'\';',
            '  const fileId = (e && e.parameter && e.parameter.id) ? String(e.parameter.id).trim() : \'\';',
            '',
            '  if (token !== SECRET_TOKEN) {',
            '    return jsonOut({ ok: false, status: \'UNAUTHORIZED\' });',
            '  }',
            '  if (!/^[a-zA-Z0-9_-]{10,80}$/.test(fileId)) {',
            '    return jsonOut({ ok: false, status: \'INVALID_ID\' });',
            '  }',
            '',
            '  try {',
            '    const file = DriveApp.getFileById(fileId);',
            '    if (file.isTrashed()) {',
            '      return jsonOut({ ok: true, status: \'TRASHED\' });',
            '    }',
            '    const access = String(file.getSharingAccess());',
            '    const perm = String(file.getSharingPermission());',
            '',
            '    let status = \'RESTRICTED\';',
            '    if (access === \'DOMAIN_WITH_LINK\' || access === \'DOMAIN\') {',
            '      status = (perm === \'VIEW\' || perm === \'COMMENT\' || perm === \'EDIT\') ? \'OK_DOMAIN\' : \'RESTRICTED\';',
            '    } else if (access === \'ANYONE_WITH_LINK\' || access === \'ANYONE\') {',
            '      status = \'PUBLIC_TOO_OPEN\';',
            '    }',
            '',
            '    return jsonOut({ ok: true, status: status, access: access, perm: perm });',
            '  } catch (err) {',
            '    const msg = String(err && err.message ? err.message : err);',
            '    const notFound = /No item with the given ID|not found/i.test(msg);',
            '    return jsonOut({',
            '      ok: true,',
            '      status: notFound ? \'NOT_FOUND\' : \'RESTRICTED_OR_NO_ACCESS\'',
            '    });',
            '  }',
            '}',
            '',
            'function jsonOut(obj) {',
            '  return ContentService',
            '    .createTextOutput(JSON.stringify(obj))',
            '    .setMimeType(ContentService.MimeType.JSON);',
            '}'
        ].join('\n');

        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(scriptCode);
                this.notify('Código Apps Script copiado al portapapeles con tu clave secreta.', 'success');
            } else {
                this.notify('Tu navegador bloqueó el portapapeles automático. Copia la clave manualmente.', 'warning');
            }
        } catch (err) {
            this.notify('No se pudo copiar automáticamente al portapapeles.', 'warning');
        }
        return scriptCode;
    },

    async saveDriveVerifierConfig() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const enabledEl = document.getElementById('drv-verif-enabled');
        const urlEl = document.getElementById('drv-verif-url');
        const tokEl = document.getElementById('drv-verif-token');
        const enabled = Boolean(enabledEl && enabledEl.checked);
        const scriptUrl = urlEl ? String(urlEl.value || '').trim() : '';
        const newToken = tokEl ? String(tokEl.value || '').trim() : '';
        const authToken = state.user?.authToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '') || '';

        try {
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/drive-verifier', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(authToken ? { 'X-Marsket-Auth': authToken } : {})
                },
                body: JSON.stringify({ action: 'save', enabled, scriptUrl, token: newToken })
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data || !data.ok) {
                this.notify(data?.message || 'No se pudo guardar la configuración del verificador Drive.', 'error');
                return null;
            }
            this._driveVerifierAdmin = data;
            this._driveAccessClientCache = null;
            this._teacherDriveBadgeCache = null;
            this._lastRestrictedUrls = null;
            if (tokEl) tokEl.value = '';
            this.notify(data.enabled ? 'Verificador Drive guardado y ACTIVADO.' : 'Configuración guardada (verificador desactivado).', 'success');
            if (this.adminSettingsSubTab === 'drive_verifier' && typeof this.render === 'function') {
                this.render();
            }
            return data;
        } catch (err) {
            this.notify('Error de conexión al guardar la configuración.', 'error');
            return null;
        }
    },

    async testDriveVerifierConnection() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const urlEl = document.getElementById('drv-verif-url');
        const tokEl = document.getElementById('drv-verif-token');
        const docEl = document.getElementById('drv-verif-test-doc');
        const outEl = document.getElementById('drv-verif-test-result');
        const scriptUrl = urlEl ? String(urlEl.value || '').trim() : '';
        const token = tokEl ? String(tokEl.value || '').trim() : '';
        const testDocUrl = docEl ? String(docEl.value || '').trim() : '';
        const authToken = state.user?.authToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '') || '';

        if (!testDocUrl) {
            this.notify('Pega primero el enlace de un documento de prueba.', 'warning');
            if (docEl && typeof docEl.focus === 'function') docEl.focus();
            return null;
        }
        if (outEl) {
            outEl.innerHTML = `<div class="p-3 bg-slate-900 border border-slate-600 rounded text-slate-200 flex items-center gap-1.5">${typeof marsIcon === 'function' ? marsIcon('clock', 'w-4 h-4 shrink-0') : ''}<span>Comprobando conexión con Google Apps Script...</span></div>`;
        }

        try {
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/drive-verifier', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(authToken ? { 'X-Marsket-Auth': authToken } : {})
                },
                body: JSON.stringify({ action: 'test', scriptUrl, token, testDocUrl })
            });
            const data = await res.json().catch(() => null);
            const diag = String(data?.diagCode || 'ERROR');
            const msg = String(data?.message || 'No se pudo completar la prueba.');
            const lat = Number(data?.latencyMs || 0);
            const isGreen = Boolean(data?.ok && data?.status === 'OK_DOMAIN' && data?.perm !== 'EDIT');
            const isAmber = Boolean(data?.ok && (data?.status === 'PUBLIC_TOO_OPEN' || (data?.status === 'OK_DOMAIN' && data?.perm === 'EDIT')));
            const boxCls = isGreen
                ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'
                : isAmber
                    ? 'bg-amber-950/60 border-amber-500/60 text-amber-200'
                    : 'bg-red-950/60 border-red-500/60 text-red-200';
            const dotTone = isGreen ? 'green' : (isAmber ? 'amber' : 'red');
            const metaLine = (data?.access || data?.perm || lat > 0)
                ? `<p class="text-[11px] font-mono opacity-80 mt-1">${this.escapeHTML([diag, data?.access, data?.perm, lat > 0 ? `${lat} ms` : ''].filter(Boolean).join(' · '))}</p>`
                : '';
            if (outEl) {
                outEl.innerHTML = `<div class="p-3 border rounded ${boxCls}"><strong class="inline-flex items-center gap-1.5">${typeof marsDot === 'function' ? marsDot(dotTone) : ''}<span>${this.escapeHTML(msg)}</span></strong>${metaLine}</div>`;
            }
            return data;
        } catch (err) {
            if (outEl) {
                outEl.innerHTML = `<div class="p-3 border rounded bg-red-950/60 border-red-500/60 text-red-200"><strong class="inline-flex items-center gap-1.5">${typeof marsDot === 'function' ? marsDot('red') : ''}<span>Error de red al contactar con el servidor CDMON.</span></strong></div>`;
            }
            return null;
        }
    },

    renderAdminInbox() {
        const isCoord = Boolean(state.user?.admin && String(state.user?.role || '').startsWith('COORD'));
        const suggestions = state.data.suggestionsToAlex || [];
        const isResolvedStatus = (s) => s.status === 'IMPLEMENTADO' || s.status === 'RESUELTO' || s.resolved === true;
        const activeSuggs = suggestions.filter(s => !isResolvedStatus(s));
        const resolvedSuggs = suggestions.filter(s => isResolvedStatus(s));
        const activeFilter = this.inboxCategoryFilter || 'ALL';

        const bugsCount = activeSuggs.filter(s => (s.category || 'MEJORA') === 'BUG').length;
        const mejorasCount = activeSuggs.filter(s => (s.category || 'MEJORA') === 'MEJORA').length;
        const reglasCount = activeSuggs.filter(s => (s.category || 'MEJORA') === 'REGLAS').length;

        const filteredActive = activeFilter === 'ALL'
            ? activeSuggs
            : activeSuggs.filter(s => (s.category || 'MEJORA') === activeFilter);

        const renderSuggItem = (sugg) => {
            const cat = sugg.category || 'MEJORA';
            const status = sugg.status || 'RECIBIDO';
            const catBadge = cat === 'BUG' ? 'text-mars-magenta border-mars-magenta bg-mars-magenta/10' : (cat === 'REGLAS' ? 'text-mars-cyan border-mars-cyan bg-mars-cyan/10' : 'text-mars-yellow border-mars-yellow bg-mars-yellow/10');
            return `
            <div class="bg-slate-900 border border-mars-border p-4 text-xs mb-2">
                <div class="flex justify-between items-center mb-2 flex-wrap gap-2">
                    <div class="flex items-center gap-2">
                        <span class="text-xs font-black uppercase px-2 py-0.5 border ${catBadge}">${this.escapeHTML(cat)}</span>
                        <span class="text-white font-bold uppercase break-words">${this.escapeHTML(sugg.author)}</span>
                    </div>
                    <div class="flex items-center gap-2">
                        ${isCoord ? `
                        <select aria-label="Estado de sugerencia" onchange="ui.updateSuggestionStatus('${this.escapeJsArg(sugg.id)}', this.value)" class="min-h-[44px] bg-black border border-slate-700 text-white p-1.5 text-xs uppercase font-bold outline-none">
                            <option value="RECIBIDO" ${status==='RECIBIDO'?'selected':''}>Recibido</option>
                            <option value="EN_REVISION" ${status==='EN_REVISION'?'selected':''}>En Revisión</option>
                            <option value="IMPLEMENTADO" ${status==='IMPLEMENTADO'?'selected':''}>Implementado</option>
                        </select>
                        <button onclick="ui.confirmAction('Eliminar Consulta', '¿Estás seguro de que deseas eliminar permanentemente esta consulta o sugerencia?', () => ui.deleteSuggestion('${this.escapeJsArg(sugg.id)}'), 'Eliminar', true)" aria-label="Eliminar sugerencia" class="min-h-[44px] min-w-[44px] text-mars-magenta hover:text-white font-bold px-2 border border-mars-magenta/40">X</button>` : `
                        <span class="text-[10px] uppercase font-bold px-2 py-1 bg-black border border-slate-700 text-slate-300">[${this.escapeHTML(status)}]</span>`}
                    </div>
                </div>
                <p class="text-slate-200 italic mb-2 bg-black/50 p-2 border border-slate-800 break-words">"${this.escapeHTML(sugg.text)}"</p>
                ${(() => { const safeSuggUrl = this.sanitizeDriveUrl(sugg.driveUrl); return safeSuggUrl ? `
                <div class="mb-2 flex flex-wrap items-center gap-2">
                    <a href="${safeSuggUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-xs text-mars-cyan hover:underline font-mono bg-mars-cyan/10 px-2.5 py-1.5 border border-mars-cyan/40 min-h-[44px]">
                        ${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>Abrir Evidencia / Detalle en Google Drive ↗</span>
                    </a>
                    ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(sugg.driveUrl) : ''}
                </div>` : ''; })()}
                <span class="text-xs text-slate-300 block text-right">${this.escapeHTML(sugg.date)}</span>
            </div>`;
        };

        const activeHtml = filteredActive.map(renderSuggItem).join('') || `<p class="text-slate-300 italic text-xs">No hay consultas activas pendientes${activeFilter !== 'ALL' ? ` en la categoría ${this.escapeHTML(activeFilter)}` : ' en el buzón'}.</p>`;
        const resolvedHtml = resolvedSuggs.map(renderSuggItem).join('') || '<p class="text-slate-400 italic text-xs">No hay consultas resueltas registradas.</p>';

        return `
        <div class="space-y-6">
            <div class="terminal-border bg-mars-card p-6 border-t-4 border-t-mars-yellow">
            <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 border-b border-mars-border pb-3 gap-2">
                <div>
                    <h3 class="font-orbitron text-mars-yellow text-sm uppercase tracking-widest font-bold flex items-center gap-2">${marsIcon('lightbulb', 'w-4 h-4 shrink-0')}<span>Buzón de Consultas, Bugs y Sugerencias</span></h3>
                    <p class="text-xs text-slate-300 uppercase mt-0.5">Incidencias técnicas, dudas de reglamento y propuestas de mejora enviadas desde el aula.</p>
                </div>
                <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-xs bg-mars-yellow/15 border border-mars-yellow/50 text-mars-yellow px-2.5 py-1 font-bold font-mono">${activeSuggs.length} Activas</span>
                    <span class="text-xs text-slate-400 font-mono">/ ${suggestions.length} Total</span>
                    ${isCoord ? `
                    <button type="button" onclick="ui.confirmAction('Purgar Mensajes', '¿Deseas purgar permanentemente todos los mensajes resueltos o con más de 7 días del buzón?', () => ui.purgeResolvedSuggestions(), 'Purgar', true)" class="min-h-[44px] bg-red-950/40 border border-red-500 text-red-300 font-bold px-3 py-1.5 text-xs uppercase hover:bg-red-700 hover:text-white transition-all inline-flex items-center gap-1">
                        ${marsIcon('trash', 'w-4 h-4 shrink-0')}<span>Purgar Resueltos / Antiguos</span>
                    </button>` : ''}
                </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 mb-4">
                ${[
                    { id: 'ALL', label: `Todas (${activeSuggs.length})` },
                    { id: 'BUG', label: `${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Bugs (${bugsCount})</span>` },
                    { id: 'MEJORA', label: `${typeof marsIcon === 'function' ? marsIcon('star', 'w-4 h-4 shrink-0') : ''}<span>Mejoras (${mejorasCount})</span>` },
                    { id: 'REGLAS', label: `${typeof marsIcon === 'function' ? marsIcon('file-text', 'w-4 h-4 shrink-0') : ''}<span>Reglas (${reglasCount})</span>` }
                ].map(f => `
                    <button type="button" onclick="ui.inboxCategoryFilter='${f.id}'; ui.render();" class="min-h-[44px] lg:min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold uppercase border transition-colors ${activeFilter === f.id ? 'bg-mars-yellow text-black border-mars-yellow font-black' : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'}">
                        ${f.label}
                    </button>
                `).join('')}
            </div>
            <div class="space-y-2 max-h-[600px] overflow-y-auto pr-2">
                ${activeHtml}
            </div>
            <details class="border border-cyan-500/20 bg-mars-card rounded-lg mt-4 p-3">
                <summary class="min-h-[44px] cursor-pointer font-orbitron text-xs text-mars-cyan uppercase tracking-wider font-bold select-none flex items-center justify-between">
                    <span>CONSULTAS Y SUGERENCIAS RESUELTAS</span>
                    <span class="bg-cyan-950/80 text-mars-cyan border border-cyan-500/30 px-2 py-0.5 rounded text-[11px] font-mono">[${resolvedSuggs.length} RESUELTAS]</span>
                </summary>
                <div class="space-y-2 mt-3 pt-2 border-t border-cyan-500/20">
                    ${resolvedHtml}
                </div>
            </details>
        </div>
        </div>`;
    },

    // TODO: En la versión v1.1.04 se deberá crear un panel exclusivo y un endpoint (/api/admin/credentials) para que solo los Coordinadores puedan ver y editar estos PINs, ya que actualmente están blindados y son inmutables desde el cliente.
    async updateTeacherPin(tk, val) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        const clean = this.cleanInput(val);
        if (!/^\d{4}$/.test(clean)) return this.notify("El PIN docente debe tener exactamente 4 dígitos numéricos.", "error");
        if (state.data.config.teachers && state.data.config.teachers[tk]) {
            const inputEl = document.getElementById(`teacher-pin-${tk}`);
            if (inputEl) inputEl.disabled = true;
            try {
                const ok = await state.updateTeacherPin(tk, clean);
                if (ok) {
                    this.notify(`✅ PIN actualizado y sincronizado en el servidor para ${tk}.`, "success");
                } else {
                    this.notify(`❌ No se pudo guardar el PIN de ${tk} en el servidor. Cambio revertido.`, "error");
                }
            } finally {
                if (inputEl) inputEl.disabled = false;
            }
        }
    },

    async updateCompanyCode(cid, newCode) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        const clean = this.cleanInput(newCode).toUpperCase();
        if (clean.length < 4) return this.notify("Código demasiado corto.", "warning");
        const co = state.data.companies[cid];
        if (!co) return;
        if (this.acquireActionLock && !this.acquireActionLock('co-code-' + cid, 1500)) return;
        const inputEl = document.getElementById('co-code-input-' + cid);
        if (inputEl) inputEl.disabled = true;
        try {
            const ok = await state.updateCompanyCode(cid, clean);
            this.render();
            if (ok) {
                this.notify(`✅ Código de empresa actualizado a ${clean} y sincronizado en el servidor.`, "success");
            } else {
                this.notify(`❌ No se pudo guardar el código ${clean} en el servidor. Cambio revertido.`, "error");
            }
        } finally {
            if (inputEl) inputEl.disabled = false;
        }
    },

    async regenerateCompanyCode(cid, skipConfirm = false) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        const co = state.data.companies[cid];
        if (!co) return;
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🔄 Regenerar Código de Empresa',
                `¿Generar un nuevo código de acceso para "${co.name}"? El código anterior dejará de funcionar de inmediato.`,
                () => this.regenerateCompanyCode(cid, true),
                'Sí, Regenerar Código',
                true
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('co-code-regen-' + cid, 1500)) return;
        const newCode = state.generateCompanyCode(co.name);
        const btnEl = document.getElementById(`co-code-regen-${cid}`);
        if (btnEl) btnEl.disabled = true;
        try {
            const ok = await state.updateCompanyCode(cid, newCode);
            this.render();
            if (ok) {
                this.notify(`✅ Nuevo código ${newCode} generado y sincronizado en el servidor.`, "success");
            } else {
                this.notify(`❌ No se pudo guardar el código ${newCode} en el servidor. Cambio revertido.`, "error");
            }
        } finally {
            if (btnEl) btnEl.disabled = false;
        }
    },


    async regenerateRolePin(cid, role, skipConfirm = false) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        const co = state.data.companies[cid];
        if (!co) return;
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🎲 Regenerar PIN de Rol',
                `¿Asignar un nuevo PIN aleatorio de 4 dígitos al rol ${role} de "${co.name}"?`,
                () => this.regenerateRolePin(cid, role, true),
                'Sí, Regenerar PIN',
                true
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('role-pin-regen-' + cid + '-' + role, 1500)) return;

        const allRoles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
        const existingPins = allRoles.map(r => state.getRolePin(co, r)).filter(Boolean);
        const newPin = state.generateRandomPin(existingPins);

        const btnEl = document.getElementById(`role-pin-regen-${cid}-${role}`);
        const inputEl = document.getElementById(`pin-input-${cid}-${role}`);
        if (btnEl) btnEl.disabled = true;
        if (inputEl) inputEl.disabled = true;

        try {
            const ok = await state.updatePin(cid, role, newPin);
            if (ok) {
                if (inputEl) {
                    inputEl.value = newPin;
                    inputEl.classList.add('border-amber-400', 'shadow-[0_0_10px_rgba(251,191,36,0.6)]');
                    setTimeout(() => {
                        inputEl.classList.remove('border-amber-400', 'shadow-[0_0_10px_rgba(251,191,36,0.6)]');
                    }, 2000);
                }
                this.notify(`✅ Nuevo PIN aleatorio para ${role} (${co.name}) sincronizado en el servidor. Pulsa 👁️ en la fila para verlo.`, "success", 7000);
            } else {
                this.notify(`❌ No se pudo sincronizar el nuevo PIN de ${role} (${co.name}). Cambio revertido.`, "error", 7000);
            }
        } finally {
            if (btnEl) btnEl.disabled = false;
            if (inputEl) inputEl.disabled = false;
        }
    },

    async regenerateCompanyPins(cid, skipConfirm = false) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        const co = state.data.companies[cid];
        if (!co) return;
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🎲 Regenerar PINs de Flota',
                `¿Regenerar TODOS los PINs de acceso de "${co.name}"? Los alumnos necesitarán las nuevas claves.`,
                () => this.regenerateCompanyPins(cid, true),
                'Sí, Regenerar Todos',
                true
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('co-pins-regen-' + cid, 1500)) return;

        const newPins = state.generateCompanyPins(co);
        const btnEl = document.getElementById(`co-pins-regen-${cid}`);
        if (btnEl) btnEl.disabled = true;

        try {
            const ok = await state.updateCompanyPins(cid, newPins);
            this.render();
            if (ok) {
                this.notify(`✅ Nuevos PINs de flota generados y sincronizados para ${co.name}.`, "success");
            } else {
                this.notify(`❌ No se pudieron sincronizar los nuevos PINs de ${co.name}. Cambio revertido.`, "error");
            }
        } finally {
            if (btnEl) btnEl.disabled = false;
        }
    },

    promptRegenerateAllStartupsPins(targetClass = null) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        const cls = targetClass || this.selectedKeychainClass || this.currentClassFilter || 'A';
        const cosInClass = Object.keys(state.data.companies).filter(cid => this.matchesClassFilter(state.data.companies[cid], cls));
        if (cosInClass.length === 0) return this.notify(`No hay startups registradas en la Clase ${cls}.`, "warning");

        const msg = cls === 'ALL'
            ? `Se generarán nuevos PINs de 4 dígitos totalmente aleatorios y distintos para todos los roles de las ${cosInClass.length} startups registradas en la misión. Esta acción evitará claves por defecto (1234). ¿Deseas continuar?`
            : `Se generarán nuevos PINs de 4 dígitos totalmente aleatorios para todos los roles de las ${cosInClass.length} startups de la Clase ${cls}. Las demás clases mantendrán sus PINs intactos. ¿Deseas continuar?`;

        this.confirmAction(
            `Regenerar PINs ${cls === 'ALL' ? 'de TODAS las Startups' : 'de la Clase ' + cls}`,
            msg,
            async () => {
                if (this.acquireActionLock && !this.acquireActionLock('regen-all-pins-' + cls, 3000)) return;
                let successCount = 0;
                for (const cid of cosInClass) {
                    const co = state.data.companies[cid];
                    const newPins = state.generateCompanyPins(co);
                    const ok = await state.updateCompanyPins(cid, newPins);
                    if (ok) successCount++;
                }
                this.render();
                if (successCount === 0) {
                    this.notify(`❌ No se pudo sincronizar ningún PIN con el servidor (0/${cosInClass.length}). Comprueba tu conexión.`, "error");
                } else if (successCount < cosInClass.length) {
                    this.notify(`⚠️ PINs actualizados solo en ${successCount}/${cosInClass.length} startups de la Clase ${cls}. Revisa las pendientes.`, "warning");
                } else {
                    this.notify(`✅ Asignados nuevos PINs aleatorios a ${successCount}/${cosInClass.length} startups de la Clase ${cls}.`, "success");
                }
            },
            `Regenerar PINs (Clase ${cls})`
        );
    },

    async exportCredentialsCSV(targetClass = null) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        const cls = targetClass || this.selectedKeychainClass || this.currentClassFilter || 'A';
        if (typeof state.fetchAdminCredentials === 'function') {
            await state.fetchAdminCredentials().catch(() => {});
        }
        let csv = '\uFEFF' + ['Empresa', 'Clase', 'Codigo_Empresa', 'PIN_CEO', 'PIN_TECNICO', 'PIN_FINANZAS', 'PIN_MARKETING', 'PIN_OPERACIONES_IA', 'PIN_AUXILIAR', 'DPTO_AUXILIAR'].map(h => this.escapeCSVCell(h)).join(',') + '\n';
        const cos = Object.values(state.data.companies).filter(co => this.matchesClassFilter(co, cls));
        if (cos.length === 0) return this.notify(`No hay startups registradas en la Clase ${cls}.`, "warning");

        cos.forEach(co => {
            const code = state.getCompanyCode(co);
            const pCeo = state.getRolePin(co, 'CEO') || '';
            const pTec = state.getRolePin(co, 'TECNICO') || '';
            const pFin = state.getRolePin(co, 'FINANZAS') || '';
            const pMkt = state.getRolePin(co, 'MARKETING') || '';
            const pOps = state.getRolePin(co, 'OPERACIONES_IA') || '';
            const pAux = state.getRolePin(co, 'AUXILIAR') || 'INACTIVO';
            const dAux = co.auxRoleDept || 'N/A';
            csv += [co.name || '', co.classGroup || 'A', code, pCeo, pTec, pFin, pMkt, pOps, pAux, dAux].map(v => this.escapeCSVCell(v)).join(',') + '\n';
        });
        const filename = cls === 'ALL'
            ? 'marsket_llavero_credenciales_empresas.csv'
            : `marsket_llavero_credenciales_clase_${String(cls).toLowerCase()}.csv`;
        this.downloadFile(csv, 'csv', filename);
        this.notify(`✅ Llavero CSV de Clase ${cls} exportado con éxito.`, "success");
    },

    async resolveAuxRoleRequest(cid, isApproved, skipConfirm = false, overridePin = null) {
        if (!state.user || !state.user.role.startsWith('COORD')) return this.notify("Solo Coordinación puede autorizar el Rol Auxiliar.", "error");
        const co = state.data.companies[cid];
        if (!co || !co.auxRoleRequest) return;
        const pinInput = overridePin !== null ? null : document.getElementById(`approve-aux-pin-${cid}`);
        const capturedPin = isApproved
            ? (overridePin !== null ? String(overridePin) : (pinInput ? this.cleanInput(pinInput.value) : String(co.auxRoleRequest.pin || '')))
            : '';
        if (isApproved && !/^\d{4}$/.test(capturedPin)) {
            return this.notify("El PIN debe tener exactamente 4 dígitos numéricos.", "error");
        }
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                isApproved ? '👁️ Aprobar Socio Auxiliar' : '✕ Denegar Socio Auxiliar',
                isApproved
                    ? `¿Confirmas activar el puesto de Socio Auxiliar en ${co.name} (departamento ${co.auxRoleRequest.dept}) con PIN ${capturedPin}?`
                    : `¿Seguro que quieres denegar la solicitud de Socio Auxiliar de ${co.name}?`,
                () => this.resolveAuxRoleRequest(cid, isApproved, true, capturedPin),
                isApproved ? 'Sí, aprobar y activar' : 'Sí, denegar',
                !isApproved
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('resolve-aux-' + cid, 1500)) return;

        const now = Date.now();
        const prevAuxDept = co.auxRoleDept;
        const prevAuxReq = JSON.parse(JSON.stringify(co.auxRoleRequest));
        const prevCoUpd = co.updatedAt;
        if (isApproved) {
            const finalPin = capturedPin;

            if (pinInput) pinInput.disabled = true;
            try {
                co.auxRoleDept = co.auxRoleRequest.dept;
                co.auxRoleRequest.status = 'APROBADO';
                co.auxRoleRequest.pin = finalPin;
                co.auxRoleRequest.updatedAt = now;
                co.updatedAt = now;

                const pinOk = await state.updatePin(cid, 'AUXILIAR', finalPin, { auxRoleDept: co.auxRoleDept, auxRoleRequest: co.auxRoleRequest, skipAuthStamp: true });
                if (!pinOk) {
                    const coFresh = state.data.companies?.[cid] || co;
                    coFresh.auxRoleDept = prevAuxDept;
                    coFresh.auxRoleRequest = prevAuxReq;
                    coFresh.updatedAt = prevCoUpd;
                    state.saveLocalOnly();
                    this.render();
                    return this.notify("❌ No se pudo activar el PIN del Rol Auxiliar en el servidor. Inténtalo de nuevo.", "error");
                }
                ui.pushNotification(cid, 'CEO', `Coordinación ha APROBADO el Rol Auxiliar vinculado a ${co.auxRoleDept}. PIN de acceso activado: ${finalPin}`, 'success', { view: 'resolutions' });
                state.save(cid);
                clearTimeout(state.syncTimer);
                if (typeof state.pushToCloud === 'function') await state.pushToCloud(false);
                this.notify(`✅ Rol Auxiliar activado en ${co.name} con PIN ${finalPin}.`, "success");
            } catch (err) {
                const coFresh = state.data.companies?.[cid] || co;
                coFresh.auxRoleDept = prevAuxDept;
                coFresh.auxRoleRequest = prevAuxReq;
                coFresh.updatedAt = prevCoUpd;
                state.saveLocalOnly();
                this.notify("❌ Error al activar el PIN del Rol Auxiliar. Inténtalo de nuevo.", "error");
            } finally {
                if (pinInput) pinInput.disabled = false;
            }
        } else {
            co.auxRoleRequest.status = 'RECHAZADO';
            co.auxRoleRequest.updatedAt = now;
            co.updatedAt = now;
            const pinOk = await state.updatePin(cid, 'AUXILIAR', '', { auxRoleDept: co.auxRoleDept || '', auxRoleRequest: co.auxRoleRequest, skipAuthStamp: true });
            if (!pinOk) {
                const coFresh = state.data.companies?.[cid] || co;
                coFresh.auxRoleDept = prevAuxDept;
                coFresh.auxRoleRequest = prevAuxReq;
                coFresh.updatedAt = prevCoUpd;
                state.saveLocalOnly();
                this.render();
                return this.notify("❌ No se pudo registrar la denegación del Rol Auxiliar en el servidor.", "error");
            }
            ui.pushNotification(cid, 'CEO', `Tu solicitud de alta para el Rol Auxiliar ha sido DENEGADA por Coordinación.`, 'error', { view: 'resolutions' });
            state.save(cid);
            clearTimeout(state.syncTimer);
            if (typeof state.pushToCloud === 'function') await state.pushToCloud(false);
            this.notify(`Solicitud de Rol Auxiliar denegada para ${co.name}.`, "warning");
        }
        this.render();
    },

    getTelemetryPercentileColor(value, maxVal, allPositiveSorted = []) {
        const val = Number(value) || 0;
        const max = Number(maxVal) || 0;
        if (val <= 0 || max <= 0) {
            return {
                cls: 'text-mars-magenta bg-mars-magenta/10',
                pctOfMax: 0,
                percentile: 0,
                tierLabel: 'Sin accesos (0%)'
            };
        }
        const pctOfMax = Math.min(100, Math.round((val / max) * 100));
        let percentile = pctOfMax;
        if (Array.isArray(allPositiveSorted) && allPositiveSorted.length > 0) {
            const leqCount = allPositiveSorted.filter(v => v <= val).length;
            percentile = Math.round((leqCount / allPositiveSorted.length) * 100);
        }
        let cls = 'text-amber-300 bg-amber-950/60';
        let tierLabel = '< 25% del máx. (Bajo)';
        if (pctOfMax >= 75) {
            cls = 'text-mars-green bg-emerald-950/40';
            tierLabel = '≥ 75% del máx. (Alto)';
        } else if (pctOfMax >= 50) {
            cls = 'text-mars-cyan bg-cyan-950/35';
            tierLabel = '50–74% del máx. (Medio-alto)';
        } else if (pctOfMax >= 25) {
            cls = 'text-mars-yellow bg-amber-950/35';
            tierLabel = '25–49% del máx. (Medio-bajo)';
        }
        return { cls, pctOfMax, percentile, tierLabel };
    },

    renderTelemetryMatrixRows(filterClass = 'ALL') {
        let matRows = '';
        const targetClass = filterClass || 'ALL';
        const allCos = state.data.companies || {};
        const companies = Object.keys(allCos).filter(cid => this.matchesClassFilter(allCos[cid], targetClass));

        if (companies.length === 0) {
            this._telemetryLastScale = { maxRole: 0, maxTotal: 0 };
            return `<tr><td colspan="9" class="py-4 text-center text-slate-400 italic text-xs">No hay startups registradas en el grupo seleccionado.</td></tr>`;
        }

        const nonTestCos = companies.filter(cid => {
            const co = allCos[cid];
            return co && !co.isTestCompany && String(co.classGroup || '').toUpperCase() !== 'TEST';
        });
        const refCos = (targetClass === 'ALL' && nonTestCos.length > 0) ? nonTestCos : companies;
        const roleKeys = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];

        const totalDist = [];
        const roleDist = [];
        refCos.forEach(cid => {
            const co = allCos[cid];
            const s = co?.loginStats || { totalLogins: 0, roles: {} };
            const tVal = Number(s.totalLogins) || 0;
            if (tVal > 0) totalDist.push(tVal);
            const hasAux = Boolean(co?.auxRoleDept || co?.auxRoleRequest?.status === 'APROBADO');
            roleKeys.forEach(r => {
                const c = Number(s.roles?.[r]?.count) || 0;
                if (r === 'AUXILIAR' && !hasAux && c === 0) return;
                if (c > 0) roleDist.push(c);
            });
        });
        totalDist.sort((a, b) => a - b);
        roleDist.sort((a, b) => a - b);

        const maxTotal = totalDist.length > 0 ? totalDist[totalDist.length - 1] : 0;
        const maxRole = roleDist.length > 0 ? roleDist[roleDist.length - 1] : 0;
        this._telemetryLastScale = { maxRole, maxTotal, excludeTest: (targetClass === 'ALL' && nonTestCos.length > 0) };

        companies.forEach(cid => {
            const co = allCos[cid];
            const s = co.loginStats || { totalLogins: 0, roles: {} };
            const hasAux = Boolean(co.auxRoleDept || co.auxRoleRequest?.status === 'APROBADO');
            const totVal = Number(s.totalLogins) || 0;
            const totMeta = this.getTelemetryPercentileColor(totVal, maxTotal, totalDist);
            matRows += `<tr class="border-b border-mars-border/30 hover:bg-slate-900/50">
                <td class="py-3 font-orbitron text-white font-bold pr-4 max-w-[220px] truncate sticky left-0 bg-slate-950 z-10" title="${this.escapeHTML(co.name)}">${this.escapeHTML(co.name)} <span class="text-[10px] text-slate-400 font-mono">[Clase ${this.escapeHTML(co.classGroup || 'A')}]</span></td>
                <td class="py-3 font-mono ${totMeta.cls} font-bold pr-4 pl-2 text-center border-r border-mars-border/50" title="${totVal} accesos · ${totMeta.pctOfMax}% del máx. (${maxTotal}) · Percentil P${totMeta.percentile} (${totMeta.tierLabel})">${totVal} <span class="text-[9px] opacity-75">(${totMeta.pctOfMax}%)</span></td>`;
            roleKeys.forEach(r => {
                const count = Number(s.roles?.[r]?.count) || 0;
                if (r === 'AUXILIAR' && !hasAux && count === 0) {
                    matRows += `<td class="py-3 font-mono text-slate-500 text-center font-bold px-2" title="Startup sin rol Auxiliar activo">--</td>`;
                } else {
                    const meta = this.getTelemetryPercentileColor(count, maxRole, roleDist);
                    matRows += `<td class="py-3 font-mono ${meta.cls} text-center font-bold px-2" title="${count} accesos · ${meta.pctOfMax}% del máx. rol (${maxRole}) · Percentil P${meta.percentile} (${meta.tierLabel})">${count}</td>`;
                }
            });
            matRows += `<td class="py-2 px-2 text-center"><button type="button" onclick="ui.exportCompanyLoginsPDF('${this.escapeJsArg(cid)}')" class="min-h-[44px] px-2.5 py-1 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-[11px] font-mono font-bold uppercase inline-flex items-center gap-1" title="Exportar informe de logins en PDF de ${this.escapeAttr(co.name)}">${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>PDF</span></button></td>`;
            matRows += `</tr>`;
        });
        return matRows;
    },

    onTelemetryClassFilterChange(cls) {
        if (typeof this.setClassFilter === 'function') {
            return this.setClassFilter(cls);
        }
        this.telemetryClassFilter = cls;
    },

    _getTelemetryPrintColor(value, maxVal) {
        const val = Number(value) || 0;
        const max = Number(maxVal) || 0;
        if (val <= 0 || max <= 0) {
            return { bg: '#fff1f2', fg: '#be123c', pct: 0, label: 'Sin accesos' };
        }
        const pct = Math.min(100, Math.round((val / max) * 100));
        if (pct >= 75) return { bg: '#dcfce7', fg: '#15803d', pct, label: 'Alto (75–100%)' };
        if (pct >= 50) return { bg: '#e0f2fe', fg: '#0369a1', pct, label: 'Medio-alto (50–74%)' };
        if (pct >= 25) return { bg: '#fef3c7', fg: '#b45309', pct, label: 'Medio-bajo (25–49%)' };
        return { bg: '#ffedd5', fg: '#c2410c', pct, label: 'Bajo (1–24%)' };
    },

    _isCoordUser() {
        return Boolean(state.user?.admin && String(state.user?.role || '').toUpperCase().startsWith('COORD'));
    },

    _resolveDeliverablePhaseReportStatus(co, def) {
        const key = String(def?.key || '');
        const lenPrFallbackPh = { lenPressRelease: 'I', lenAd: 'II', lenReportage: 'III', lenNews: 'IV' }[key];
        const rawDoc = co?.deliverables?.[key];
        const rawUrl = typeof rawDoc === 'string'
            ? rawDoc.trim()
            : String(rawDoc?.driveUrl || rawDoc?.url || '').trim();
        const isDriveUrl = (u) => {
            if (!u) return false;
            if (typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX instanceof RegExp) {
                return GOOGLE_DRIVE_REGEX.test(u);
            }
            if (this.sanitizeDriveUrl) {
                const s = this.sanitizeDriveUrl(u);
                return Boolean(s && /^https:\/\/(docs|drive)\.google\.com\//i.test(s));
            }
            return /^https:\/\/(docs|drive)\.google\.com\//i.test(u);
        };
        const validUrl = isDriveUrl(rawUrl);

        if (!rawUrl && lenPrFallbackPh) {
            const pr = co?.pressReleases?.[lenPrFallbackPh];
            const prUrl = String(pr?.driveUrl || '').trim();
            if (pr && isDriveUrl(prUrl)) {
                const prStatus = String(pr.status || '').trim().toUpperCase();
                if (prStatus === 'RETURNED' || prStatus === 'RETURNED_BY_TEACHER') {
                    return { missing: true, code: 'RETURNED', label: '↩️ Devuelto / Subsanar', badgeBg: '#fee2e2', badgeFg: '#991b1b' };
                }
                return { missing: false, code: 'DELIVERED', label: '✅ Entregado' };
            }
        }

        if (!rawDoc || !validUrl) {
            return { missing: true, code: 'NOT_DELIVERED', label: '⚪ Sin entregar', badgeBg: '#f1f5f9', badgeFg: '#334155' };
        }
        if (typeof rawDoc === 'string') {
            return { missing: false, code: 'DELIVERED', label: '✅ Entregado' };
        }

        const st = String(rawDoc.status || 'DELIVERED_TO_TEACHER').trim().toUpperCase();
        if (rawDoc.returnByTeacher === true || st === 'CEO_REVISION' || st === 'DEVUELTO_A_TECNICO' || st === 'RETURNED' || st === 'RETURNED_BY_TEACHER') {
            return { missing: true, code: 'RETURNED', label: '↩️ Devuelto / Subsanar', badgeBg: '#fee2e2', badgeFg: '#991b1b' };
        }
        if (st === 'DRAFT_TECNICO') {
            return { missing: true, code: 'DRAFT', label: '⚪ Sin entregar (borrador)', badgeBg: '#f1f5f9', badgeFg: '#334155' };
        }
        if (st === 'EN_TALLER_OPERARIO') {
            return { missing: true, code: 'WORKSHOP', label: '🔧 En taller', badgeBg: '#ffedd5', badgeFg: '#9a3412' };
        }
        if (st === 'SUBMITTED_TO_CEO' || st === 'PENDIENTE_CEO' || st === 'PENDIENTE_REVISION_CEO') {
            return { missing: true, code: 'CEO', label: '⏳ En manos del CEO', badgeBg: '#fef3c7', badgeFg: '#92400e' };
        }
        if (st === 'DELIVERED_TO_TEACHER') {
            return { missing: false, code: 'DELIVERED', label: '✅ Entregado' };
        }
        return { missing: false, code: 'DELIVERED', label: '✅ Entregado' };
    },

    buildPhaseDeliverablesReportData(phaseId, classFilter = 'ALL', onlyMissing = false) {
        const upPhase = String(phaseId || '').trim().toUpperCase();
        const phase = ['I', 'II', 'III', 'IV'].includes(upPhase) ? upPhase : 'I';
        const defs = typeof DELIVERABLES_DEF !== 'undefined' ? DELIVERABLES_DEF : [];
        const schedule = state.data?.config?.deliverableSchedule || {};
        const phaseDefs = defs.filter(d => {
            const dPhase = this.getDeliverablePhase
                ? this.getDeliverablePhase(d.key)
                : (schedule[d.key]?.phase || d.phase || 'I');
            return String(dPhase || 'I').toUpperCase() === phase;
        });

        const allCos = state.data?.companies || {};
        const cids = Object.keys(allCos)
            .filter(cid => this.matchesClassFilter(allCos[cid], classFilter))
            .sort((a, b) => {
                const ca = allCos[a];
                const cb = allCos[b];
                const clsA = String(ca.classGroup || 'A').toUpperCase();
                const clsB = String(cb.classGroup || 'A').toUpperCase();
                if (clsA !== clsB) {
                    if (clsA === 'TEST') return 1;
                    if (clsB === 'TEST') return -1;
                    return clsA.localeCompare(clsB, 'es');
                }
                return String(ca.name || a).localeCompare(String(cb.name || b), 'es');
            });

        const groupMap = new Map();
        let okCompanies = 0;
        let missingCompanies = 0;

        cids.forEach(cid => {
            const co = allCos[cid];
            const cls = String(co.classGroup || 'A').toUpperCase();
            if (!groupMap.has(cls)) {
                groupMap.set(cls, { classGroup: cls, totalCompanies: 0, okCompanies: 0, missingCompanies: 0, rows: [] });
            }
            const grp = groupMap.get(cls);
            grp.totalCompanies += 1;

            const missing = [];
            phaseDefs.forEach(def => {
                const st = this._resolveDeliverablePhaseReportStatus(co, def);
                if (st.missing) {
                    missing.push({
                        key: def.key,
                        subject: def.subject || '',
                        name: def.name || def.key,
                        shortName: def.shortName || def.name || def.key,
                        role: def.role || '',
                        status: st
                    });
                }
            });

            if (missing.length === 0) {
                okCompanies += 1;
                grp.okCompanies += 1;
            } else {
                missingCompanies += 1;
                grp.missingCompanies += 1;
            }

            if (!onlyMissing || missing.length > 0) {
                grp.rows.push({
                    cid,
                    name: co.name || cid,
                    classGroup: cls,
                    missing,
                    deliveredCount: phaseDefs.length - missing.length
                });
            }
        });

        const groups = Array.from(groupMap.values()).filter(g => g.rows.length > 0);
        return {
            phase,
            classFilter,
            onlyMissing: Boolean(onlyMissing),
            totalCompanies: cids.length,
            okCompanies,
            missingCompanies,
            totalDeliverables: phaseDefs.length,
            phaseDefs,
            groups
        };
    },

    modalPhaseDeliverablesReport() {
        if (!this._isCoordUser()) {
            return this.notify('Solo Coordinación puede generar este informe.', 'error');
        }
        const curPhRaw = String(state.data?.config?.currentPhase || '').trim().toUpperCase();
        const defPhase = ['I', 'II', 'III', 'IV'].includes(curPhRaw) ? curPhRaw : 'I';
        const defClass = String(this.currentClassFilter || 'ALL').toUpperCase();

        const baseClasses = ['A', 'B', 'C', 'D', 'E', 'F'];
        const extraClasses = new Set();
        Object.values(state.data?.companies || {}).forEach(co => {
            const c = String(co?.classGroup || '').trim().toUpperCase();
            if (c && c !== 'TEST' && !baseClasses.includes(c)) extraClasses.add(c);
        });
        const classOpts = [
            { value: 'ALL', label: 'Todas las clases (A–F, sin TEST)' },
            ...baseClasses.concat(Array.from(extraClasses).sort()).map(c => ({ value: c, label: `Clase ${c}` })),
            { value: 'TEST', label: 'TEST (Empresas de prueba)' }
        ];

        const html = `
        <div class="space-y-3 text-xs font-sans text-slate-200">
            <p class="text-slate-300 leading-relaxed">Genera un informe PDF (A4, fondo blanco) agrupado por clase con las empresas y los entregables que aún les faltan en la fase seleccionada.</p>
            <div>
                <label for="phase-report-phase" class="block text-[11px] font-bold uppercase text-mars-cyan mb-1">Fase del proyecto</label>
                <select id="phase-report-phase" class="min-h-[44px] w-full bg-black border border-slate-700 text-white px-3 py-2 text-xs font-bold rounded outline-none focus:border-mars-cyan">
                    ${['I', 'II', 'III', 'IV'].map(p => `<option value="${p}" ${defPhase === p ? 'selected' : ''}>Fase ${p}</option>`).join('')}
                </select>
            </div>
            <div>
                <label for="phase-report-class" class="block text-[11px] font-bold uppercase text-mars-cyan mb-1">Filtro de clases</label>
                <select id="phase-report-class" class="min-h-[44px] w-full bg-black border border-slate-700 text-white px-3 py-2 text-xs font-bold rounded outline-none focus:border-mars-cyan">
                    ${classOpts.map(o => `<option value="${this.escapeAttr(o.value)}" ${defClass === o.value ? 'selected' : ''}>${this.escapeHTML(o.label)}</option>`).join('')}
                </select>
            </div>
            <label class="min-h-[44px] flex items-center gap-2.5 px-3 py-2 bg-slate-900/80 border border-slate-700 rounded cursor-pointer select-none">
                <input type="checkbox" id="phase-report-only-missing" class="w-4 h-4 accent-mars-cyan">
                <span class="text-xs text-slate-200 font-semibold">Ocultar empresas al día (mostrar solo con faltas)</span>
            </label>
            <p class="text-[11px] text-slate-400 leading-snug">ℹ️ Cuenta como pendiente todo entregable no enviado aún al docente (sin entregar, en CEO, en taller o devuelto para subsanar). Los ya entregados pendientes de calificar cuentan como al día.</p>
        </div>`;

        const actions = `<button type="button" onclick="ui.exportPhaseDeliverablesReportPDF(document.getElementById('phase-report-phase')?.value, document.getElementById('phase-report-class')?.value, Boolean(document.getElementById('phase-report-only-missing')?.checked))" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black font-black text-xs uppercase rounded hover:bg-white transition-colors inline-flex items-center gap-1">${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>Abrir Informe PDF (A4)</span></button>`;
        this.showModal('📄 Informe de Fase — Entregables', html, actions, 'max-w-md');
    },

    exportPhaseDeliverablesReportPDF(phaseId, classFilter = 'ALL', onlyMissing = false) {
        if (!this._isCoordUser()) {
            return this.notify('Solo Coordinación puede generar este informe.', 'error');
        }
        const rep = this.buildPhaseDeliverablesReportData(phaseId, classFilter, onlyMissing);
        if (rep.totalCompanies === 0) {
            return this.notify('No hay empresas en el filtro actual para exportar.', 'warning');
        }
        if (rep.totalDeliverables === 0) {
            return this.notify('No hay entregables asignados a esa fase.', 'warning');
        }

        const scopeLabel = rep.classFilter === 'ALL'
            ? 'Todas las Clases (A–F, sin TEST)'
            : (rep.classFilter === 'TEST' ? 'Empresas TEST' : `Clase ${rep.classFilter}`);
        const nowStr = new Date().toLocaleString('es-ES');

        const sectionsHtml = (rep.onlyMissing && rep.groups.length === 0)
            ? `<div style="padding:14px;border:1px solid #86efac;background:#f0fdf4;color:#166534;font-weight:700;border-radius:4px;margin-top:10px;">🎉 Todas las empresas del filtro seleccionado están al día en la Fase ${this.escapeHTML(rep.phase)}.</div>`
            : rep.groups.map(grp => {
                const rowsHtml = grp.rows.map(r => {
                    const statusBadge = r.missing.length === 0
                        ? `<span style="display:inline-block;padding:2px 6px;border-radius:3px;background:#dcfce7;color:#166534;font-weight:800;font-size:10px;">✅ Al día</span>`
                        : `<span style="display:inline-block;padding:2px 6px;border-radius:3px;background:#fee2e2;color:#991b1b;font-weight:800;font-size:10px;">${r.missing.length}/${rep.totalDeliverables} faltan</span>`;
                    const missingHtml = r.missing.length === 0
                        ? `<span style="color:#166534;font-weight:600;">Todos los entregables de la fase enviados al docente.</span>`
                        : `<ul style="margin:0;padding-left:14px;list-style:disc;">${r.missing.map(m => `
                            <li style="margin:2px 0;">
                                <strong>[${this.escapeHTML(m.subject)}]</strong> ${this.escapeHTML(m.shortName)}
                                <span style="display:inline-block;margin-left:4px;padding:1px 5px;border-radius:3px;background:${this.escapeAttr(m.status.badgeBg)};color:${this.escapeAttr(m.status.badgeFg)};font-size:9.5px;font-weight:700;">${this.escapeHTML(m.status.label)}</span>
                            </li>`).join('')}</ul>`;
                    return `
                    <tr style="break-inside:avoid;">
                        <td style="font-weight:700;vertical-align:top;width:24%;">${this.escapeHTML(r.name)}</td>
                        <td style="text-align:center;vertical-align:top;width:15%;white-space:nowrap;">${statusBadge}</td>
                        <td style="vertical-align:top;">${missingHtml}</td>
                    </tr>`;
                }).join('');

                return `
                <h2 style="margin:14px 0 6px 0;font-size:12.5px;text-transform:uppercase;letter-spacing:0.04em;color:#0f172a;border-bottom:2px solid #0f172a;padding-bottom:3px;">
                    Clase ${this.escapeHTML(grp.classGroup)} — ${grp.totalCompanies} empresas · ${grp.okCompanies} al día · ${grp.missingCompanies} con pendientes
                </h2>
                <table>
                    <thead>
                        <tr>
                            <th style="text-align:left;width:24%;">Startup</th>
                            <th style="text-align:center;width:15%;">Estado</th>
                            <th style="text-align:left;">Entregables pendientes en Fase ${this.escapeHTML(rep.phase)}</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>`;
            }).join('');

        const docHtml = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Informe de Fase ${this.escapeHTML(rep.phase)} — ${this.escapeHTML(scopeLabel)}</title>
    <style>
        @page { size: A4 portrait; margin: 12mm; }
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        tr { break-inside: avoid; page-break-inside: avoid; }
        body { font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; margin: 0; padding: 16px; font-size: 11px; }
        .no-print { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 14px; background: #0f172a; color: #ffffff; margin-bottom: 14px; border-radius: 4px; }
        .btn-print { background: #22c55e; color: #000; border: 0; padding: 8px 14px; font-weight: 800; cursor: pointer; text-transform: uppercase; font-size: 11px; }
        h1 { margin: 0 0 4px 0; font-size: 17px; text-transform: uppercase; letter-spacing: 0.04em; }
        .meta { color: #475569; font-size: 10px; margin-bottom: 10px; }
        .legend { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; font-size: 9.5px; font-weight: 700; }
        .legend span { padding: 2px 7px; border: 1px solid #cbd5e1; border-radius: 3px; }
        table { width: 100%; border-collapse: collapse; font-size: 10.5px; margin-bottom: 10px; }
        th, td { border: 1px solid #cbd5e1; padding: 5px 6px; }
        th { background: #f1f5f9; text-transform: uppercase; font-size: 9.5px; }
        @media print { body { padding: 0; } .no-print { display: none !important; } }
    </style>
</head>
<body>
    <div class="no-print">
        <span>Informe PDF Fase ${this.escapeHTML(rep.phase)} (${this.escapeHTML(scopeLabel)}) · Fondo blanco ahorro de tinta</span>
        <button class="btn-print" onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
    </div>
    <h1>MARS-KET OS · Informe de Entregables — Fase ${this.escapeHTML(rep.phase)} (${this.escapeHTML(scopeLabel)})</h1>
    <div class="meta">
        Emitido: ${this.escapeHTML(nowStr)} · Empresas analizadas: <strong>${rep.totalCompanies}</strong> · Al día: <strong style="color:#166534;">${rep.okCompanies}</strong> · Con pendientes: <strong style="color:#991b1b;">${rep.missingCompanies}</strong> · Entregables de la fase: <strong>${rep.totalDeliverables}</strong>${rep.onlyMissing ? ' · Filtro: solo empresas con faltas' : ''}
    </div>
    <div class="legend">
        <span style="background:#dcfce7;color:#166534;">✅ Al día</span>
        <span style="background:#f1f5f9;color:#334155;">⚪ Sin entregar</span>
        <span style="background:#fef3c7;color:#92400e;">⏳ En manos del CEO</span>
        <span style="background:#ffedd5;color:#9a3412;">🔧 En taller</span>
        <span style="background:#fee2e2;color:#991b1b;">↩️ Devuelto / Subsanar</span>
    </div>
    ${sectionsHtml}
</body>
</html>`;
        const win = window.open('', '_blank');
        if (!win) return this.notify('El navegador bloqueó la ventana del PDF. Permite ventanas emergentes.', 'warning');
        win.document.open();
        win.document.write(docHtml);
        win.document.close();
        try { win.opener = null; } catch (_e) {}
    },

    exportLoginsReportPDF() {
        const targetClass = this.telemetryClassFilter || 'ALL';
        const allCos = state.data.companies || {};
        const cids = Object.keys(allCos).filter(cid => this.matchesClassFilter(allCos[cid], targetClass)).sort((a, b) => {
            const ca = allCos[a];
            const cb = allCos[b];
            return String(ca.classGroup || 'A').localeCompare(String(cb.classGroup || 'A')) || String(ca.name || '').localeCompare(String(cb.name || ''));
        });

        if (cids.length === 0) {
            return this.notify('No hay empresas en el filtro actual para exportar.', 'warning');
        }

        const nonTestCids = cids.filter(cid => {
            const co = allCos[cid];
            return co && !co.isTestCompany && String(co.classGroup || '').toUpperCase() !== 'TEST';
        });
        const refCids = (targetClass === 'ALL' && nonTestCids.length > 0) ? nonTestCids : cids;
        const roleKeys = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];

        let maxTotal = 0;
        let maxRole = 0;
        refCids.forEach(cid => {
            const co = allCos[cid];
            const s = co?.loginStats || { totalLogins: 0, roles: {} };
            const tVal = Number(s.totalLogins) || 0;
            if (tVal > maxTotal) maxTotal = tVal;
            const hasAux = Boolean(co?.auxRoleDept || co?.auxRoleRequest?.status === 'APROBADO');
            roleKeys.forEach(r => {
                const c = Number(s.roles?.[r]?.count) || 0;
                if (r === 'AUXILIAR' && !hasAux && c === 0) return;
                if (c > maxRole) maxRole = c;
            });
        });

        const rowsHtml = cids.map(cid => {
            const co = allCos[cid];
            const s = co.loginStats || { totalLogins: 0, roles: {} };
            const hasAux = Boolean(co.auxRoleDept || co.auxRoleRequest?.status === 'APROBADO');
            const tot = Number(s.totalLogins) || 0;
            const totStyle = this._getTelemetryPrintColor(tot, maxTotal);
            const roleCells = roleKeys.map(r => {
                const cnt = Number(s.roles?.[r]?.count) || 0;
                if (r === 'AUXILIAR' && !hasAux && cnt === 0) {
                    return '<td style="text-align:center;color:#94a3b8;">--</td>';
                }
                const st = this._getTelemetryPrintColor(cnt, maxRole);
                return `<td style="text-align:center;font-weight:700;background:${st.bg};color:${st.fg};">${cnt}</td>`;
            }).join('');
            return `
                <tr>
                    <td style="font-weight:700;">${this.escapeHTML(co.name || cid)}</td>
                    <td style="text-align:center;">${this.escapeHTML(co.classGroup || 'A')}</td>
                    <td style="text-align:center;font-weight:700;background:${totStyle.bg};color:${totStyle.fg};">${tot} (${totStyle.pct}%)</td>
                    ${roleCells}
                </tr>`;
        }).join('');

        const vipData = this._adminVipTelemetry || null;
        const vipLastStr = vipData?.lastLoginAt
            ? new Date(vipData.lastLoginAt * 1000).toLocaleString('es-ES')
            : '--';
        const vipPdfHtml = vipData ? `
            <div style="margin-top:14px;padding:10px 12px;border:1px solid #cbd5e1;background:#f8fafc;">
                <strong style="font-size:11px;text-transform:uppercase;">Lector Invitado · Órbita (VIP-0000 / Familias / QR)</strong>
                <div style="margin-top:4px;font-size:10.5px;color:#334155;">
                    Accesos totales: <strong>${Number(vipData.totalLogins || 0)}</strong> ·
                    Hoy: <strong>${Number(vipData.todayLogins || 0)}</strong> ·
                    Últimos 7 días: <strong>${Number(vipData.last7DaysLogins || 0)}</strong> ·
                    Último acceso: <strong>${this.escapeHTML(vipLastStr)}</strong>
                </div>
            </div>` : '';

        const scopeLabel = targetClass === 'ALL' ? 'Todas las Clases' : `Clase ${targetClass}`;
        const nowStr = new Date().toLocaleString('es-ES');
        const docHtml = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Informe de Logins — ${this.escapeHTML(scopeLabel)}</title>
    <style>
        @page { size: A4 portrait; margin: 12mm; }
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        tr { break-inside: avoid; page-break-inside: avoid; }
        body { font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; margin: 0; padding: 16px; font-size: 11px; }
        .no-print { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 14px; background: #0f172a; color: #ffffff; margin-bottom: 14px; border-radius: 4px; }
        .btn-print { background: #22c55e; color: #000; border: 0; padding: 8px 14px; font-weight: 800; cursor: pointer; text-transform: uppercase; font-size: 11px; }
        h1 { margin: 0 0 4px 0; font-size: 18px; text-transform: uppercase; letter-spacing: 0.04em; }
        .meta { color: #475569; font-size: 10px; margin-bottom: 10px; }
        .legend { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; font-size: 9.5px; font-weight: 700; }
        .legend span { padding: 2px 7px; border: 1px solid #cbd5e1; }
        table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
        th, td { border: 1px solid #cbd5e1; padding: 5px 6px; }
        th { background: #f1f5f9; text-transform: uppercase; font-size: 9.5px; }
        @media print { body { padding: 0; } .no-print { display: none !important; } }
    </style>
</head>
<body>
    <div class="no-print">
        <span>Informe PDF de Accesos (${this.escapeHTML(scopeLabel)}) · Fondo blanco ahorro de tinta</span>
        <button class="btn-print" onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
    </div>
    <h1>MARS-KET OS · Informe de Accesos y Logins (${this.escapeHTML(scopeLabel)})</h1>
    <div class="meta">
        Emitido: ${this.escapeHTML(nowStr)} · Empresas incluidas: ${cids.length} · Logins globales sistema: ${Number(state.data.telemetry?.totalLogins || 0)} · Referencia máx.: ${maxRole} por rol / ${maxTotal} por empresa${(targetClass === 'ALL' && nonTestCids.length > 0) ? ' (sin TEST)' : ''}
    </div>
    <div class="legend">
        <span style="background:#dcfce7;color:#15803d;">75–100% del máx. (Alto)</span>
        <span style="background:#e0f2fe;color:#0369a1;">50–74% (Medio-alto)</span>
        <span style="background:#fef3c7;color:#b45309;">25–49% (Medio-bajo)</span>
        <span style="background:#ffedd5;color:#c2410c;">1–24% (Bajo)</span>
        <span style="background:#fff1f2;color:#be123c;">0 (Sin accesos)</span>
    </div>
    <table>
        <thead>
            <tr>
                <th style="text-align:left;">Startup</th>
                <th>Clase</th>
                <th>Total (% máx.)</th>
                <th>CEO</th>
                <th>TEC</th>
                <th>FIN</th>
                <th>MKT</th>
                <th>OP_IA</th>
                <th>AUX</th>
            </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
    </table>
    ${vipPdfHtml}
</body>
</html>`;
        const win = window.open('', '_blank');
        if (!win) return this.notify('El navegador bloqueó la ventana del PDF. Permite ventanas emergentes.', 'warning');
        win.document.open();
        win.document.write(docHtml);
        win.document.close();
        try { win.opener = null; } catch (_e) {}
    },

    exportCompanyLoginsPDF(cid) {
        const allCos = state.data.companies || {};
        const co = allCos[cid];
        if (!co) return;
        const s = co.loginStats || { totalLogins: 0, roles: {} };
        const hasAux = Boolean(co.auxRoleDept || co.auxRoleRequest?.status === 'APROBADO');
        const roleKeys = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'];
        const roleLabels = {
            CEO: 'CEO / Dirección General',
            TECNICO: 'Técnico / I+D',
            FINANZAS: 'Finanzas / Economía',
            MARKETING: 'Marketing / Marca',
            OPERACIONES_IA: 'Operaciones e IA',
            AUXILIAR: 'Rol Auxiliar'
        };

        const refCids = Object.keys(allCos).filter(k => {
            const c = allCos[k];
            return c && !c.isTestCompany && String(c.classGroup || '').toUpperCase() !== 'TEST';
        });
        const pool = refCids.length > 0 ? refCids : Object.keys(allCos);
        let maxRole = 0;
        let maxTotal = 0;
        pool.forEach(k => {
            const c = allCos[k];
            const st = c?.loginStats || { totalLogins: 0, roles: {} };
            if ((Number(st.totalLogins) || 0) > maxTotal) maxTotal = Number(st.totalLogins) || 0;
            roleKeys.forEach(r => {
                const cnt = Number(st.roles?.[r]?.count) || 0;
                if (cnt > maxRole) maxRole = cnt;
            });
        });

        const tot = Number(s.totalLogins) || 0;
        const totStyle = this._getTelemetryPrintColor(tot, maxTotal);
        const roleRows = roleKeys.map(r => {
            const info = s.roles?.[r] || { count: 0, lastLogin: null };
            const cnt = Number(info.count) || 0;
            const inactiveAux = (r === 'AUXILIAR' && !hasAux && cnt === 0);
            const st = this._getTelemetryPrintColor(cnt, maxRole);
            return `
                <tr>
                    <td style="font-weight:700;">${this.escapeHTML(roleLabels[r] || r)}</td>
                    <td style="text-align:center;font-weight:700;${inactiveAux ? 'color:#94a3b8;' : `background:${st.bg};color:${st.fg};`}">${inactiveAux ? 'No activado' : cnt}</td>
                    <td style="text-align:center;">${inactiveAux ? '--' : `${st.pct}%`}</td>
                    <td>${this.escapeHTML(info.lastLogin || '--')}</td>
                    <td>${inactiveAux ? 'Inactivo' : this.escapeHTML(st.label)}</td>
                </tr>`;
        }).join('');

        const coNameLower = String(co.name || '').trim().toLowerCase();
        const cidLower = String(cid || '').trim().toLowerCase();
        const sessions = (Array.isArray(state.data.telemetry?.sessions) ? state.data.telemetry.sessions : [])
            .filter(sess => {
                const ent = String(sess?.entity || '').trim().toLowerCase();
                return ent === coNameLower || ent === cidLower;
            })
            .slice(0, 25);

        const sessionsHtml = sessions.length === 0
            ? '<p style="color:#64748b;font-style:italic;">No hay sesiones recientes registradas en el historial táctico.</p>'
            : `<table>
                <thead><tr><th style="text-align:left;">Fecha / Hora</th><th style="text-align:left;">Rol</th><th style="text-align:left;">Actividad</th></tr></thead>
                <tbody>
                    ${sessions.map(sess => {
                        const evs = (sess.events || []).map(ev => `[${ev.time}] ${ev.action}: ${ev.details}`).join(' · ') || 'Sin eventos registrados';
                        return `<tr>
                            <td style="white-space:nowrap;">${this.escapeHTML((sess.timestamp || '').replace('T', ' ').slice(0, 19))}</td>
                            <td style="font-weight:700;">${this.escapeHTML((sess.role || '').replace('_', ' '))}</td>
                            <td>${this.escapeHTML(evs)}</td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>`;

        const code = typeof state.getCompanyCode === 'function' ? (state.getCompanyCode(co) || cid) : cid;
        const nowStr = new Date().toLocaleString('es-ES');
        const docHtml = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Informe Logins — ${this.escapeHTML(co.name || cid)}</title>
    <style>
        @page { size: A4 portrait; margin: 12mm; }
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        tr { break-inside: avoid; page-break-inside: avoid; }
        body { font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; margin: 0; padding: 16px; font-size: 11px; }
        .no-print { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 14px; background: #0f172a; color: #ffffff; margin-bottom: 14px; border-radius: 4px; }
        .btn-print { background: #22c55e; color: #000; border: 0; padding: 8px 14px; font-weight: 800; cursor: pointer; text-transform: uppercase; font-size: 11px; }
        h1 { margin: 0 0 4px 0; font-size: 18px; text-transform: uppercase; }
        h2 { margin: 16px 0 6px 0; font-size: 13px; text-transform: uppercase; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
        .meta { color: #475569; font-size: 10.5px; margin-bottom: 12px; }
        .kpi { display: inline-block; padding: 8px 14px; border: 1px solid #cbd5e1; background: ${totStyle.bg}; color: ${totStyle.fg}; font-weight: 800; margin-bottom: 12px; }
        table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px; }
        th { background: #f1f5f9; text-transform: uppercase; font-size: 9.5px; }
        @media print { body { padding: 0; } .no-print { display: none !important; } }
    </style>
</head>
<body>
    <div class="no-print">
        <span>Auditoría Individual de Accesos — ${this.escapeHTML(co.name || cid)}</span>
        <button class="btn-print" onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
    </div>
    <h1>MARS-KET OS · Auditoría de Accesos: ${this.escapeHTML(co.name || cid)}</h1>
    <div class="meta">Clase: <strong>${this.escapeHTML(co.classGroup || 'A')}</strong> · Código empresa: <strong>${this.escapeHTML(code)}</strong> · Emitido: ${this.escapeHTML(nowStr)}</div>
    <div class="kpi">Total conexiones: ${tot} (${totStyle.pct}% del máx. de aula: ${maxTotal})</div>
    <h2>Desglose por Departamento</h2>
    <table>
        <thead>
            <tr>
                <th style="text-align:left;">Departamento</th>
                <th>Accesos</th>
                <th>% del Máx. (${maxRole})</th>
                <th style="text-align:left;">Última Conexión</th>
                <th style="text-align:left;">Nivel</th>
            </tr>
        </thead>
        <tbody>${roleRows}</tbody>
    </table>
    <h2>Últimas Sesiones Registradas (máx. 25)</h2>
    ${sessionsHtml}
</body>
</html>`;
        const win = window.open('', '_blank');
        if (!win) return this.notify('El navegador bloqueó la ventana del PDF. Permite ventanas emergentes.', 'warning');
        win.document.open();
        win.document.write(docHtml);
        win.document.close();
        try { win.opener = null; } catch (_e) {}
    },

    async loadAdminVipTelemetry(forceToast = false) {
        try {
            const token = (typeof auth !== 'undefined' && typeof auth.getSessionToken === 'function' && auth.getSessionToken())
                || state.user?.authToken
                || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '')
                || '';
            const headers = token ? { 'X-Marsket-Auth': token } : {};
            const resp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(`/api/telemetry/vip?t=${Date.now()}`, { method: 'GET', headers, cache: 'no-store' });
            if (resp.ok) {
                const data = await resp.json();
                this._adminVipTelemetry = data || null;
                this._adminVipTelemetryLoadedAt = Date.now();
                const box = document.getElementById('telemetry-vip-container');
                if (box) box.innerHTML = this.renderAdminVipTelemetryContent();
                if (forceToast) this.notify('📰 Accesos VIP-0000 actualizados.', 'success');
            } else if (forceToast) {
                this.notify(`⚠️ Error al cargar accesos VIP-0000 (HTTP ${resp.status}).`, 'warning');
            }
        } catch (e) {
            if (forceToast) this.notify('No se pudieron cargar los accesos de VIP-0000.', 'warning');
        }
    },

    renderAdminVipTelemetryContent() {
        const d = this._adminVipTelemetry;
        if (!d) {
            return `<p class="text-xs font-mono text-slate-400">Cargando accesos del lector VIP-0000...</p>`;
        }
        const total = Number(d.totalLogins) || 0;
        const today = Number(d.todayLogins) || 0;
        const week = Number(d.last7DaysLogins) || 0;
        const lastStr = d.lastLoginAt
            ? new Date(d.lastLoginAt * 1000).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            : 'Sin accesos';
        const daily = Array.isArray(d.dailySummary) ? d.dailySummary : [];
        const recent = Array.isArray(d.recentAccesses) ? d.recentAccesses : [];

        return `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <div class="bg-slate-900/70 border border-slate-700 p-3 text-center">
                    <p class="text-2xl font-orbitron text-mars-cyan font-bold tabular-nums">${total}</p>
                    <p class="text-[10px] text-slate-300 uppercase font-mono mt-1">Accesos Totales VIP</p>
                </div>
                <div class="bg-slate-900/70 border border-slate-700 p-3 text-center">
                    <p class="text-2xl font-orbitron text-mars-green font-bold tabular-nums">${today}</p>
                    <p class="text-[10px] text-slate-300 uppercase font-mono mt-1">Hoy</p>
                </div>
                <div class="bg-slate-900/70 border border-slate-700 p-3 text-center">
                    <p class="text-2xl font-orbitron text-amber-300 font-bold tabular-nums">${week}</p>
                    <p class="text-[10px] text-slate-300 uppercase font-mono mt-1">Últimos 7 días</p>
                </div>
                <div class="bg-slate-900/70 border border-slate-700 p-3 text-center flex flex-col justify-center">
                    <p class="text-xs sm:text-sm font-mono text-white font-bold tabular-nums">${this.escapeHTML(lastStr)}</p>
                    <p class="text-[10px] text-slate-300 uppercase font-mono mt-1">Último Acceso</p>
                </div>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="border border-slate-800 bg-black/40 p-3">
                    <h4 class="text-[11px] font-mono text-mars-cyan uppercase font-bold mb-2">Accesos por Día (Últimos 14 días)</h4>
                    ${daily.length === 0 ? `<p class="text-xs text-slate-400 italic">Todavía no hay accesos registrados con VIP-0000.</p>` : `
                        <div class="max-h-40 overflow-y-auto">
                            <table class="w-full text-left text-xs border-separate border-spacing-0">
                                <thead class="text-slate-400 border-b border-slate-800 text-[10px] uppercase sticky top-0 bg-slate-900 z-10"><tr><th class="py-1 sticky top-0 bg-slate-900">Fecha</th><th class="py-1 text-right sticky top-0 bg-slate-900">Entradas VIP</th></tr></thead>
                                <tbody>
                                    ${daily.map(row => `<tr class="border-b border-slate-800/50"><td class="py-1.5 font-mono text-slate-200">${this.escapeHTML(row.date)}</td><td class="py-1.5 text-right font-mono font-bold text-mars-cyan">${Number(row.count) || 0}</td></tr>`).join('')}
                                </tbody>
                            </table>
                        </div>`}
                </div>
                <div class="border border-slate-800 bg-black/40 p-3">
                    <h4 class="text-[11px] font-mono text-amber-300 uppercase font-bold mb-2">Últimas Conexiones VIP-0000 (máx. 30)</h4>
                    ${recent.length === 0 ? `<p class="text-xs text-slate-400 italic">Sin conexiones registradas.</p>` : `
                        <div class="max-h-40 overflow-y-auto flex flex-wrap gap-1.5">
                            ${recent.map(ts => {
                                const lbl = new Date(Number(ts) * 1000).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
                                return `<span class="px-2 py-0.5 bg-slate-900 border border-slate-700 text-[11px] font-mono text-slate-200">${this.escapeHTML(lbl)}</span>`;
                            }).join('')}
                        </div>`}
                </div>
            </div>`;
    },

    async loadAdminNewsTelemetry(forceToast = false) {
        try {
            const resp = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(`/api/news/top?limit=200&t=${Date.now()}`, { method: 'GET', cache: 'no-store' });
            if (resp.ok) {
                const data = await resp.json();
                this._adminNewsTelemetryItems = Array.isArray(data?.items) ? data.items : [];
                this._adminNewsTelemetryLoadedAt = Date.now();
                const box = document.getElementById('telemetry-news-reads-container');
                if (box) box.innerHTML = this.renderAdminNewsTelemetryContent();
                if (forceToast) this.notify('📰 Lecturas de Órbita actualizadas.', 'success');
            } else if (forceToast) {
                this.notify(`⚠️ Error al cargar lecturas de Órbita (HTTP ${resp.status}).`, 'warning');
            }
        } catch (e) {
            if (forceToast) this.notify('No se pudieron cargar las lecturas del servidor.', 'warning');
        }
    },

    setAdminNewsTelemetryFilter(mode) {
        this.adminNewsTelemetryFilter = mode || 'all';
        const box = document.getElementById('telemetry-news-reads-container');
        if (box) box.innerHTML = this.renderAdminNewsTelemetryContent();
    },

    renderAdminNewsTelemetryContent() {
        const items = Array.isArray(this._adminNewsTelemetryItems) ? this._adminNewsTelemetryItems : [];
        const viewsMap = new Map(items.map(it => [String(it.articleId), { views: Number(it.views) || 0, vipViews: Number(it.vipViews) || 0, updatedAt: Number(it.updatedAt) || 0 }]));
        const published = (Array.isArray(state.data.news) ? state.data.news : []).filter(n => n && n.status !== 'DRAFT');

        const rows = [];
        const seenIds = new Set();
        published.forEach(art => {
            const id = String(art.id);
            seenIds.add(id);
            const stats = viewsMap.get(id) || { views: 0, vipViews: 0, updatedAt: 0 };
            const secMeta = typeof this.getOrbitaSectionMeta === 'function' ? this.getOrbitaSectionMeta(art.section) : { shortLabelEs: art.section || 'Órbita' };
            rows.push({
                id,
                title: art.title || id,
                section: secMeta.shortLabelEs || art.section || 'Órbita',
                publishedDate: art.publishedDate || '',
                publishedAt: Number(art.publishedAt) || 0,
                views: stats.views,
                vipViews: stats.vipViews,
                updatedAt: stats.updatedAt,
                archived: false
            });
        });

        items.forEach(it => {
            const id = String(it.articleId);
            if (seenIds.has(id)) return;
            rows.push({
                id,
                title: `(Artículo archivado / antiguo · ${id})`,
                section: 'Histórico',
                publishedDate: '--',
                publishedAt: 0,
                views: Number(it.views) || 0,
                vipViews: Number(it.vipViews) || 0,
                updatedAt: Number(it.updatedAt) || 0,
                archived: true
            });
        });

        rows.sort((a, b) => (b.views - a.views) || (b.publishedAt - a.publishedAt));

        const totalReads = rows.reduce((sum, r) => sum + r.views, 0);
        const vipTotalReads = rows.reduce((sum, r) => sum + (Number(r.vipViews) || 0), 0);
        const readArticles = rows.filter(r => r.views > 0).length;
        const maxViews = rows.reduce((mx, r) => Math.max(mx, r.views), 0);
        const avgReads = rows.length > 0 ? (totalReads / rows.length).toFixed(1) : '0.0';
        const filterMode = this.adminNewsTelemetryFilter || 'all';
        const filteredRows = rows.filter(r => {
            if (filterMode === 'read') return r.views > 0;
            if (filterMode === 'unread') return r.views === 0;
            return true;
        });

        return `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <div class="bg-slate-900/70 border border-slate-700 p-3 text-center">
                    <p class="text-2xl font-orbitron text-mars-cyan font-bold">${totalReads}</p>
                    <p class="text-[10px] text-slate-300 uppercase font-mono mt-1">Lecturas Totales${vipTotalReads > 0 ? ` <span class="text-amber-300">(VIP: ${vipTotalReads})</span>` : ''}</p>
                </div>
                <div class="bg-slate-900/70 border border-slate-700 p-3 text-center">
                    <p class="text-2xl font-orbitron text-mars-green font-bold">${readArticles}/${rows.length}</p>
                    <p class="text-[10px] text-slate-300 uppercase font-mono mt-1">Noticias Leídas</p>
                </div>
                <div class="bg-slate-900/70 border border-slate-700 p-3 text-center">
                    <p class="text-2xl font-orbitron text-amber-300 font-bold">${maxViews}</p>
                    <p class="text-[10px] text-slate-300 uppercase font-mono mt-1">Máx. en 1 Noticia</p>
                </div>
                <div class="bg-slate-900/70 border border-slate-700 p-3 text-center">
                    <p class="text-2xl font-orbitron text-white font-bold">${avgReads}</p>
                    <p class="text-[10px] text-slate-300 uppercase font-mono mt-1">Media / Noticia</p>
                </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div class="flex flex-wrap gap-1.5">
                    <button type="button" onclick="ui.setAdminNewsTelemetryFilter('all')" class="min-h-[44px] px-3 py-1 text-xs font-mono font-bold uppercase border ${filterMode === 'all' ? 'bg-mars-cyan text-black border-mars-cyan' : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-white'}">Todas (${rows.length})</button>
                    <button type="button" onclick="ui.setAdminNewsTelemetryFilter('read')" class="min-h-[44px] px-3 py-1 text-xs font-mono font-bold uppercase border ${filterMode === 'read' ? 'bg-mars-green text-black border-mars-green' : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-white'}">Con lecturas (${readArticles})</button>
                    <button type="button" onclick="ui.setAdminNewsTelemetryFilter('unread')" class="min-h-[44px] px-3 py-1 text-xs font-mono font-bold uppercase border ${filterMode === 'unread' ? 'bg-mars-magenta text-white border-mars-magenta' : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-white'}">Sin lecturas (${rows.length - readArticles})</button>
                </div>
                <span class="text-[10px] font-mono text-slate-400">Nota: cuenta 1 lectura por artículo y sesión abierta (incluye VIP-0000).</span>
            </div>
            <div class="overflow-x-auto max-h-[320px] overflow-y-auto border border-slate-800">
                <table class="w-full text-left text-xs border-separate border-spacing-0">
                    <thead class="text-slate-300 uppercase bg-slate-900 sticky top-0 z-20">
                        <tr>
                            <th class="py-2.5 px-3 w-12 text-center whitespace-nowrap sticky top-0 left-0 bg-slate-900 z-30 border-b border-mars-border">#</th>
                            <th class="p-2.5 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Sección</th>
                            <th class="p-2.5 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Titular</th>
                            <th class="p-2.5 whitespace-nowrap sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Publicada</th>
                            <th class="p-2.5 whitespace-nowrap sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Última lectura</th>
                            <th class="p-2.5 text-right whitespace-nowrap sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Lecturas</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filteredRows.length === 0 ? `<tr><td colspan="6" class="p-4 text-center text-slate-400 italic">No hay noticias en este filtro.</td></tr>` : filteredRows.map((r, idx) => {
                            const pct = maxViews > 0 ? Math.round((r.views / maxViews) * 100) : 0;
                            const meta = this.getTelemetryPercentileColor(r.views, maxViews);
                            const lastReadStr = r.updatedAt ? new Date(r.updatedAt * 1000).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '--';
                            return `
                            <tr class="border-b border-slate-800/70 hover:bg-slate-900/50">
                                <td class="py-2.5 px-3 text-center font-mono text-slate-400 whitespace-nowrap sticky left-0 bg-slate-950 z-10">${idx + 1}</td>
                                <td class="p-2.5 font-mono text-[10px] uppercase text-mars-cyan whitespace-nowrap">${this.escapeHTML(r.section)}</td>
                                <td class="p-2.5 text-white font-medium max-w-[360px] truncate ${r.archived ? 'italic text-slate-400' : ''}" title="${this.escapeAttr(r.title)}">${this.escapeHTML(r.title)}</td>
                                <td class="p-2.5 font-mono text-[11px] text-slate-400 whitespace-nowrap">${this.escapeHTML(r.publishedDate)}</td>
                                <td class="p-2.5 font-mono text-[11px] text-slate-300 whitespace-nowrap">${this.escapeHTML(lastReadStr)}</td>
                                <td class="p-2.5 text-right whitespace-nowrap">
                                    <div class="inline-flex items-center gap-2 justify-end">
                                        ${r.vipViews > 0 ? `<span class="px-1.5 py-0.5 bg-amber-950/60 border border-amber-500/50 text-amber-300 text-[10px] font-mono font-bold" title="Lecturas desde VIP-0000">VIP ${r.vipViews}</span>` : ''}
                                        <div class="w-16 h-1.5 bg-slate-800 overflow-hidden hidden sm:block"><div class="h-full ${r.views > 0 ? 'bg-mars-cyan' : 'bg-transparent'}" style="width:${pct}%"></div></div>
                                        <span class="px-2 py-0.5 font-mono font-bold ${meta.cls}">${r.views}</span>
                                    </div>
                                </td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>`;
    },

    renderAdminTelemetry() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) {
            return '<div class="terminal-border bg-mars-card p-8 text-center text-amber-400 font-mono text-xs uppercase font-bold border-l-4 border-l-amber-400">⚠️ Acceso Restringido: La telemetría global está reservada a roles de Coordinación (COORD_*).</div>';
        }

        const currentFilter = this.currentClassFilter || 'ALL';
        this.telemetryClassFilter = currentFilter;
        const matrixRowsHtml = this.renderTelemetryMatrixRows(currentFilter);
        const scale = this._telemetryLastScale || { maxRole: 0, maxTotal: 0, excludeTest: false };

        const allSessions = Array.isArray(state.data.telemetry?.sessions) ? state.data.telemetry.sessions : [];
        const visibleSessions = allSessions.slice(0, 100);

        if (!this._adminNewsTelemetryLoadedAt || (Date.now() - this._adminNewsTelemetryLoadedAt) > 15000) {
            setTimeout(() => this.loadAdminNewsTelemetry(false), 30);
        }
        if (!this._adminVipTelemetryLoadedAt || (Date.now() - this._adminVipTelemetryLoadedAt) > 15000) {
            setTimeout(() => this.loadAdminVipTelemetry(false), 45);
        }

        const totalGlobalLogins = Number(state.data.telemetry?.totalLogins || 0);
        const filteredLoginsCount = currentFilter === 'ALL'
            ? totalGlobalLogins
            : Object.values(state.data.companies || {}).reduce((acc, co) => {
                if (!co || !this.matchesClassFilter(co, currentFilter)) return acc;
                const ls = co.loginStats || {};
                const roleSum = Object.values(ls.roles || {}).reduce((s, v) => s + (Number(v?.count ?? v) || 0), 0);
                return acc + (Number(ls.totalLogins) || roleSum || 0);
            }, 0);
        const loginsKpiLabel = currentFilter === 'ALL' ? 'Logins Globales' : (currentFilter === 'TEST' ? 'Logins Pruebas' : `Logins Clase ${this.escapeHTML(currentFilter)}`);

        return `
        <div class="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <div class="terminal-border bg-mars-card p-6 border-t-4 border-t-mars-cyan text-center flex flex-col justify-center">
                <p class="text-5xl font-orbitron text-mars-cyan tabular-nums">${filteredLoginsCount}</p>
                <p class="text-xs text-slate-300 uppercase mt-2 font-bold tracking-widest">${loginsKpiLabel}</p>
                ${currentFilter !== 'ALL' ? `<p class="text-[11px] font-mono text-slate-400 mt-1">Globales: ${totalGlobalLogins}</p>` : ''}
            </div>
            <div class="md:col-span-3 terminal-border bg-mars-card p-6 w-full overflow-hidden">
                <div class="flex justify-between items-center mb-3 flex-wrap gap-2">
                    <div>
                        <h3 class="font-orbitron text-mars-yellow text-xs uppercase tracking-widest font-bold">Matriz de Conexiones por Departamento</h3>
                        <span id="telemetry-scale-summary" class="text-[10px] font-mono text-slate-400">Referencia máxima actual: ${scale.maxRole} accesos por rol / ${scale.maxTotal} total empresa${scale.excludeTest ? ' (sin contar TEST)' : ''}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" onclick="ui.exportLoginsReportPDF()" class="min-h-[44px] px-3 py-2 bg-mars-cyan text-black font-black text-xs uppercase hover:bg-white transition-colors inline-flex items-center gap-1">${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>Informe PDF Logins</span></button>
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-2 mb-3 text-[10px] font-mono">
                    <span class="px-2 py-0.5 bg-emerald-950/50 text-mars-green border border-mars-green/40 font-bold">75–100% del máx. (Alto)</span>
                    <span class="px-2 py-0.5 bg-cyan-950/40 text-mars-cyan border border-mars-cyan/40 font-bold">50–74% (Medio-alto)</span>
                    <span class="px-2 py-0.5 bg-amber-950/40 text-mars-yellow border border-mars-yellow/40 font-bold">25–49% (Medio-bajo)</span>
                    <span class="px-2 py-0.5 bg-amber-950/60 text-amber-300 border border-amber-500/40 font-bold">1–24% (Bajo)</span>
                    <span class="px-2 py-0.5 bg-mars-magenta/10 text-mars-magenta border border-mars-magenta/40 font-bold">0 (Sin accesos)</span>
                </div>
                <div class="overflow-x-auto max-h-[420px] overflow-y-auto w-full border border-slate-800/80">
                    <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                        <thead class="text-slate-300 uppercase bg-slate-900 sticky top-0 z-20"><tr><th class="py-2 pr-4 sticky top-0 left-0 bg-slate-900 z-30 border-b border-mars-border">Startup</th><th class="pr-4 text-center border-r border-mars-border/50 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Total</th><th class="text-center px-2 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">CEO</th><th class="text-center px-2 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">TEC</th><th class="text-center px-2 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">FIN</th><th class="text-center px-2 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">MKT</th><th class="text-center px-2 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">OP_IA</th><th class="text-center px-2 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">AUX</th><th class="text-center px-2 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">PDF</th></tr></thead>
                        <tbody id="telemetry-matrix-tbody">${matrixRowsHtml}</tbody>
                    </table>
                </div>
            </div>
        </div>
        <div class="terminal-border bg-mars-card p-6 mb-6 border-t-4 border-t-mars-cyan">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4 border-b border-mars-border/50 pb-3">
                <div>
                    <h3 class="font-orbitron text-mars-cyan text-xs sm:text-sm uppercase tracking-widest font-bold flex items-center gap-2">${marsIcon('newspaper', 'w-4 h-4 shrink-0')}<span>Accesos Lector Invitado (VIP-0000 · Familias / QR)</span></h3>
                    <p class="text-[11px] text-slate-300 mt-0.5">Entradas registradas con el código público VIP-0000 / PIN 0000 desde el QR del periódico o la web.</p>
                </div>
                <button type="button" onclick="ui.loadAdminVipTelemetry(true)" class="min-h-[44px] px-3.5 py-2 bg-mars-cyan text-black font-black text-xs uppercase hover:bg-white transition-colors inline-flex items-center gap-1">${marsIcon('refresh', 'w-4 h-4 shrink-0')}<span>Actualizar VIP</span></button>
            </div>
            <div id="telemetry-vip-container">${this.renderAdminVipTelemetryContent()}</div>
        </div>
        <div class="terminal-border bg-mars-card p-6 mb-6 border-t-4 border-t-amber-400">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4 border-b border-mars-border/50 pb-3">
                <div>
                    <h3 class="font-orbitron text-amber-300 text-xs sm:text-sm uppercase tracking-widest font-bold flex items-center gap-2">${marsIcon('newspaper', 'w-4 h-4 shrink-0')}<span>Telemetría de Lecturas de «Órbita.»</span></h3>
                    <p class="text-[11px] text-slate-300 mt-0.5">Seguimiento real de cuántas veces se ha abierto cada noticia publicada en el periódico.</p>
                </div>
                <button type="button" onclick="ui.loadAdminNewsTelemetry(true)" class="min-h-[44px] px-3.5 py-2 bg-amber-400 text-black font-black text-xs uppercase hover:bg-white transition-colors inline-flex items-center gap-1">${marsIcon('refresh', 'w-4 h-4 shrink-0')}<span>Actualizar lecturas</span></button>
            </div>
            <div id="telemetry-news-reads-container">${this.renderAdminNewsTelemetryContent()}</div>
        </div>
        <details class="terminal-border bg-mars-card">
            <summary class="cursor-pointer p-4 sm:p-5 flex justify-between items-center flex-wrap gap-2 hover:bg-slate-900/60 transition-colors select-none">
                <h3 class="font-orbitron text-mars-cyan text-xs uppercase tracking-widest font-bold flex items-center gap-2">${marsIcon('clipboard-list', 'w-4 h-4 shrink-0')}<span>Registro Táctico de Sesiones (Últimas 100)</span></h3>
                <div class="flex items-center gap-2">
                    <span class="text-xs text-slate-300 font-mono">${allSessions.length > 100 ? `Mostrando 100 de ${allSessions.length} sesiones` : `${allSessions.length} sesiones`}</span>
                    <span class="text-[11px] font-mono text-mars-cyan">Desplegar ▼</span>
                </div>
            </summary>
            <div class="p-5 pt-2 border-t border-mars-border/40 overflow-y-auto max-h-[420px]">
                <div class="space-y-4">
                    ${visibleSessions.map(sess => `
                    <div class="border border-mars-border/50 bg-slate-900/30 p-3 text-xs">
                        <div class="flex justify-between items-center border-b border-mars-border/30 pb-2 mb-2 flex-wrap gap-2">
                            <span class="text-mars-cyan font-bold uppercase break-words">${this.escapeHTML(sess.entity)} | ${this.escapeHTML((sess.role || '').replace('_',' '))}</span>
                            <span class="text-xs text-slate-300 bg-black px-2 py-0.5">${this.escapeHTML((sess.timestamp || '').replace('T',' ').slice(0,19))}</span>
                        </div>
                        <ul class="text-slate-200 space-y-1">
                            ${(sess.events || []).map(ev => `<li class="flex gap-2 flex-wrap"><span class="text-mars-yellow shrink-0">[${this.escapeHTML(ev.time)}]</span><span class="font-bold text-white shrink-0">${this.escapeHTML(ev.action)}:</span><span class="text-slate-300 break-words">${this.escapeHTML(ev.details)}</span></li>`).join('') || '<li class="text-slate-300 italic">Sesión sin eventos clave.</li>'}
                        </ul>
                    </div>`).join('') || '<p class="text-slate-300 text-xs italic">No hay datos de telemetría.</p>'}
                </div>
            </div>
        </details>`;
    },

    renderAdminHR() {
        const activeFilter = this.currentClassFilter || 'ALL';
        let allReports = [];
        Object.keys(state.data.companies).forEach(cid => {
            const co = state.data.companies[cid];
            if (!this.matchesClassFilter(co, activeFilter)) return;
            (co.inactivityReports || []).forEach(r => allReports.push({...r, cid, coName: co.name, classGroup: co.classGroup || 'A'}));
        });
        allReports.sort((a, b) => String(b?.id || '').localeCompare(String(a?.id || '')));

        const pendingReports = allReports.filter(r => r.status === 'PENDIENTE');
        const resolvedReports = allReports.filter(r => r.status !== 'PENDIENTE');
        const pendingHR = pendingReports.length;

        const renderHrReportCard = (r) => `
                <div class="bg-slate-900/50 border ${r.status === 'PENDIENTE' ? 'border-mars-magenta' : 'border-mars-green/50'} p-4 text-xs mb-4 transition-colors w-full">
                    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-700 pb-2 mb-3 gap-2">
                        <span class="font-bold text-white uppercase text-sm break-words">${this.escapeHTML(r.coName)} <span class="text-xs font-mono text-mars-cyan">[Clase ${this.escapeHTML(r.classGroup)}]</span></span>
                        <span class="text-xs text-slate-300 bg-black px-2 py-1">${this.escapeHTML(r.date)}</span>
                    </div>
                    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-3 gap-2 bg-black/50 p-2 border border-mars-border/30">
                        <span class="text-mars-magenta font-bold uppercase inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>Reportado: ${this.escapeHTML(r.reportedDept)}</span></span>
                        <details class="text-left sm:text-right">
                            <summary class="min-h-[44px] py-2 cursor-pointer text-slate-400 hover:text-mars-yellow uppercase text-[11px] font-bold select-none"><span class="inline-flex items-center gap-1">${marsIcon('eye', 'w-4 h-4 shrink-0')}<span>Ver emisor confidencial (no abrir en proyector)</span></span></summary>
                            <span class="text-slate-200 uppercase font-bold block mt-1">Emisor: ${this.escapeHTML((r.reportingRole || '').replace('_', ' '))}</span>
                        </details>
                    </div>
                    <p class="text-slate-200 italic bg-black p-3 border border-slate-800 mb-3 leading-relaxed break-words">"${this.escapeHTML(r.reason)}"</p>
                    ${(r.driveUrl && (!this.sanitizeDriveUrl || this.sanitizeDriveUrl(r.driveUrl))) ? `
                    <div class="mb-3 flex flex-wrap items-center gap-2">
                        <a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(r.driveUrl) : encodeURI(r.driveUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 rounded font-mono hover:bg-cyan-900/50">${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>Abrir Expediente HR en Google Drive ↗</span></a>
                        ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(r.driveUrl) : ''}
                    </div>` : `<p class="mb-3 text-[11px] font-mono text-slate-400">ℹ️ Aviso enviado sin expediente Drive adjunto.</p>`}
                    <div class="flex justify-between items-center mt-2 border-t border-slate-800 pt-3 flex-wrap gap-2">
                        <div class="flex items-center gap-2 flex-wrap">
                            <span class="text-xs font-bold uppercase ${r.status === 'PENDIENTE' ? 'text-mars-magenta' : 'text-mars-green'}">[ESTADO: ${this.escapeHTML(r.status)}]</span>
                            ${r.warnedAt ? `<span class="text-[10px] font-mono bg-amber-950/60 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded">✓ Aviso enviado</span>` : ''}
                        </div>
                        <div class="flex flex-wrap gap-2">
                            <button type="button" onclick="ui.showCompanyLogins('${this.escapeJsArg(r.cid)}')" class="min-h-[44px] bg-slate-800 text-cyan-300 border border-cyan-500/40 px-3 py-2 font-bold uppercase hover:bg-cyan-950 transition-colors inline-flex items-center gap-1">${marsIcon('bar-chart', 'w-4 h-4 shrink-0')}<span>Ver accesos del equipo</span></button>
                            ${r.status === 'PENDIENTE' ? `
                                <button type="button" onclick="ui.sendHrWarningToDept('${this.escapeJsArg(r.cid)}', '${this.escapeJsArg(r.reportedDept)}', '${this.escapeJsArg(r.id)}')" class="min-h-[44px] bg-amber-950/60 text-amber-300 border border-amber-500/60 px-3 py-2 font-bold uppercase hover:bg-amber-500 hover:text-black transition-colors inline-flex items-center gap-1">${marsIcon('alert-triangle', 'w-4 h-4 shrink-0')}<span>Enviar aviso de participación</span></button>
                                <button type="button" onclick="ui.resolveInactivityReport('${this.escapeJsArg(r.cid)}', '${this.escapeJsArg(r.id)}')" class="min-h-[44px] bg-mars-magenta/20 text-mars-magenta border border-mars-magenta px-4 py-2 font-bold uppercase hover:bg-mars-magenta hover:text-white transition-colors inline-flex items-center gap-1">${marsIcon('check-circle', 'w-4 h-4 shrink-0')}<span>Cerrar aviso (Claustro)</span></button>
                            ` : ''}
                        </div>
                    </div>
                </div>`;

        let reportsHtml = '';
        if (allReports.length === 0) {
            reportsHtml = `<p class="text-slate-300 text-xs italic">No hay reportes confidenciales HR en ${activeFilter === 'ALL' ? 'ninguna clase' : 'la Clase ' + this.escapeHTML(activeFilter)}.</p>`;
        } else {
            reportsHtml = pendingReports.length > 0
                ? pendingReports.map(renderHrReportCard).join('')
                : `<p class="text-emerald-300 text-xs font-mono bg-emerald-950/30 border border-emerald-500/40 p-3 rounded">✅ No hay avisos pendientes en ${activeFilter === 'ALL' ? 'ninguna clase' : 'la Clase ' + this.escapeHTML(activeFilter)}.</p>`;
            if (resolvedReports.length > 0) {
                reportsHtml += `
                <details class="mt-4 bg-slate-950/60 border border-slate-800 rounded overflow-hidden">
                    <summary class="min-h-[44px] px-4 py-2.5 cursor-pointer select-none flex items-center justify-between gap-2 text-xs font-mono font-bold uppercase text-mars-green hover:bg-slate-900/60 transition-colors">
                        <span class="inline-flex items-center gap-1">${marsIcon('check-circle', 'w-4 h-4 shrink-0')}<span>Avisos resueltos (${resolvedReports.length}) — Ver historial</span></span>
                        <span class="text-slate-400 text-[11px]">Mostrar / Ocultar ▾</span>
                    </summary>
                    <div class="p-3 pt-2 border-t border-slate-800 space-y-2">
                        ${resolvedReports.map(renderHrReportCard).join('')}
                    </div>
                </details>`;
            }
        }

        return `
        <div class="terminal-border bg-mars-card p-5 border-t-4 border-t-mars-magenta">
            <div class="flex justify-between items-center mb-4 border-b border-mars-border/50 pb-3 flex-wrap gap-2">
                <h3 class="font-orbitron text-mars-magenta text-lg uppercase tracking-widest flex items-center gap-2">${marsIcon('heart-handshake', 'w-4 h-4 shrink-0')}<span>Avisos Confidenciales de Participación · ${activeFilter === 'ALL' ? 'Todas las Clases' : 'Clase ' + this.escapeHTML(activeFilter)}</span></h3>
                <span class="bg-mars-magenta/10 text-mars-magenta border border-mars-magenta px-3 py-1 font-bold text-xs">${pendingHR} Pendientes</span>
            </div>
            <p class="text-xs text-slate-300 mb-5 leading-relaxed">Aquí llegan los avisos cuando un alumno reporta falta de participación en su equipo. El CEO y los demás alumnos nunca ven estos mensajes; puedes revisar sus accesos, enviar un aviso o cerrar el caso tras hablar con el grupo.</p>
            <div class="space-y-2">
                ${reportsHtml}
            </div>
        </div>`;
    },

    async sendHrWarningToDept(cid, dept, repId, confirmed = false) {
        const co = state.data.companies[cid];
        if (!co) return;
        const cleanDept = (dept || '').trim().split(/\s+/)[0].toUpperCase();
        const normalizedDept = cleanDept === 'OPERACIONES' ? 'OPERACIONES_IA' : cleanDept;
        const validDepts = ['CEO', 'FINANZAS', 'TECNICO', 'OPERACIONES_IA', 'MARKETING', 'AUXILIAR'];
        const targetRole = validDepts.includes(normalizedDept) ? normalizedDept : 'CEO';

        if (!confirmed && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                'Confirmar aviso de participación',
                `¿Enviar un aviso confidencial al departamento ${targetRole} de "${co.name || cid}" recordando que ponga al día sus tareas?`,
                () => this.sendHrWarningToDept(cid, dept, repId, true),
                'Enviar aviso'
            );
        }

        if (this.acquireActionLock && !this.acquireActionLock('hr-warn-' + cid + '-' + repId, 1500)) return;
        const res = await state.executeAction('WARN_HR_REPORT', {
            coId: cid,
            reportId: repId
        });
        if (res && res.ok) {
            this.notify(`Aviso de participación enviado a ${targetRole} de ${co.name || cid}.`, "success");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo enviar el aviso confidencial HR.'}`, "error");
        }
    },

    resolveInactivityReport(cid, repId, confirmed = false) {
        return this.resolveHRReport(cid, repId, confirmed);
    },

    async resolveHRReport(cid, repId, confirmed = false) {
        const co = state.data.companies[cid];
        if (!co || !Array.isArray(co.inactivityReports)) return;
        const rep = co.inactivityReports.find(r => r.id === repId);
        if (!rep) return;

        if (!confirmed && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                'Cerrar aviso de participación',
                `¿Marcar como resuelto este aviso de "${co.name || cid}" para todo el claustro?`,
                () => this.resolveHRReport(cid, repId, true),
                'Cerrar aviso'
            );
        }

        if (this.acquireActionLock && !this.acquireActionLock('hr-resolve-' + cid + '-' + repId, 1500)) return;
        const res = await state.executeAction('RESOLVE_HR_REPORT', {
            coId: cid,
            reportId: repId
        });
        if (res && res.ok) {
            this.notify("Aviso de participación cerrado por el Claustro.", "success");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo cerrar el aviso HR en el servidor.'}`, "error");
        }
    },

    renderAdminCatalog() {
        const activeFilter = this.currentClassFilter || 'ALL';
        const catalogScopeFilter = activeFilter === 'TEST' ? 'TEST' : 'ALL';
        const cat = Array.isArray(state.data.catalog) ? state.data.catalog : [];
        const pendingCustomList = (Array.isArray(state.data.pendingCustom) ? state.data.pendingCustom : []).filter(p => {
            if (!p) return false;
            const co = state.data.companies?.[p.company || p.coId];
            return this.matchesClassFilter(co, catalogScopeFilter);
        });
        const pendingCustomItemsHtml = pendingCustomList.map(p => this._renderPendingCustomCardHtml(p)).join('');

        const pendingCustomTopBlockHtml = (catalogScopeFilter === 'TEST' ? `
        <div class="mb-4 p-3 rounded border border-amber-500/60 bg-amber-950/40 text-amber-200 text-xs font-sans flex flex-wrap items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('flask', 'w-4 h-4 shrink-0') : ''}<span><strong>Ámbito I+D activo:</strong> mostrando solo empresas <strong>TEST</strong> (las clases reales A–F están ocultas por tu filtro previo).</span></span>
            <button type="button" onclick="ui.setClassFilter('ALL')" class="min-h-[44px] px-3 py-1.5 bg-amber-400 text-black hover:bg-white font-black uppercase text-[11px] rounded shrink-0">Ver clases A–F</button>
        </div>` : '') + (pendingCustomList.length > 0 ? `
        <div class="terminal-border bg-mars-card p-5 border-t-4 border-t-mars-cyan mb-6 shadow-[0_0_15px_rgba(0,240,255,0.14)]">
            <div class="flex justify-between items-center mb-4 border-b border-mars-border pb-2 flex-wrap gap-2">
                <h3 class="font-orbitron text-cyan-300 text-xs sm:text-sm uppercase tracking-widest font-bold flex items-center gap-2">${marsIcon('wrench', 'w-4 h-4 shrink-0')}<span>Solicitudes de Material Externo / I+D</span></h3>
                <span class="bg-mars-cyan/15 border border-slate-700 text-cyan-300 px-3 py-1 text-xs font-black uppercase">${pendingCustomList.length} Pendiente(s)</span>
            </div>
            ${this._renderPendingCustomDatalistsHtml()}
            <div class="space-y-3">
                ${pendingCustomItemsHtml}
            </div>
            ${this._renderSpecialItemsHistoryDetails(catalogScopeFilter)}
        </div>` : `
        <details class="terminal-border bg-mars-card/80 border border-slate-800 mb-6 rounded">
            <summary class="min-h-[44px] px-4 py-3 cursor-pointer flex items-center justify-between gap-2 text-xs font-mono text-slate-300 hover:text-cyan-300 select-none">
                <span class="inline-flex items-center gap-1">${marsIcon('wrench', 'w-4 h-4 shrink-0')}<span>Solicitudes de Material Externo / I+D (0 pendientes)</span></span>
                <span class="text-cyan-300 shrink-0">▼ Ver</span>
            </summary>
            <div class="p-4 pt-1 border-t border-slate-800/80">
                <p class="text-slate-300 text-xs italic">Nada pendiente.</p>
                ${this._renderSpecialItemsHistoryDetails(catalogScopeFilter)}
            </div>
        </details>`);

        return `
        ${pendingCustomTopBlockHtml}
        <details class="terminal-border bg-mars-card border-t-4 border-t-mars-cyan mb-6">
            <summary class="cursor-pointer p-4 sm:p-5 flex items-center justify-between gap-2 hover:bg-slate-900/60 transition-colors select-none">
                <span class="font-orbitron text-mars-cyan text-xs uppercase tracking-widest font-bold inline-flex items-center gap-1">${marsIcon('package', 'w-4 h-4 shrink-0')}<span>+ Añadir Nuevo Artículo al Catálogo Oficial</span></span>
                <span class="text-[11px] font-mono text-slate-300">Desplegar formulario ▼</span>
            </summary>
            <div class="p-5 pt-2 border-t border-mars-border/40">
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                        <label for="new-cat-id" class="text-xs text-slate-300 uppercase font-bold block mb-1">ID Artículo</label>
                        <input type="text" id="new-cat-id" placeholder="ID (Ej: F06)" class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                    </div>
                    <div>
                        <label for="new-cat-name" class="text-xs text-slate-300 uppercase font-bold block mb-1">Nombre Completo</label>
                        <input type="text" id="new-cat-name" placeholder="Nombre completo" class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                    </div>
                    <div>
                        <label for="new-cat-price" class="text-xs text-slate-300 uppercase font-bold block mb-1">Precio (€v)</label>
                        <input type="number" id="new-cat-price" placeholder="Precio (€v)" class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                    </div>
                    <div>
                        <label for="new-cat-unit" class="text-xs text-slate-300 uppercase font-bold block mb-1">Unidad de Medida</label>
                        <input type="text" id="new-cat-unit" placeholder="Unidad (Ej: Unidad, Gramo)" class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                    </div>
                    <div>
                        <label for="new-cat-category" class="text-xs text-slate-300 uppercase font-bold block mb-1">Categoría</label>
                        <select id="new-cat-category" class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                            <option value="Cuerpo del Cohete (Estructura Principal)">Cuerpo del Cohete (Estructura Principal)</option>
                            <option value="Propulsión y Reactivos">Propulsión y Reactivos</option>
                            <option value="Aerodinámica">Aerodinámica</option>
                            <option value="Sistema de Reacción">Sistema de Reacción</option>
                            <option value="Sellado y Unión (Estanquidad y Montaje)">Sellado y Unión (Estanquidad y Montaje)</option>
                            <option value="Elementos Extra">Elementos Extra</option>
                            <option value="Fuselaje">Fuselaje</option>
                            <option value="Propulsión">Propulsión</option>
                            <option value="Sellado">Sellado</option>
                            <option value="Externo">Externo</option>
                        </select>
                    </div>
                    <div>
                        <label for="new-cat-origin" class="text-xs text-slate-300 uppercase font-bold block mb-1">Origen</label>
                        <input type="text" id="new-cat-origin" placeholder="Origen (Ej: España)" class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan">
                    </div>
                </div>
                <div class="p-2.5 bg-black/50 border border-slate-800 rounded mt-3 mb-3 space-y-2">
                    <label class="text-[11px] text-mars-cyan uppercase font-bold block font-mono">🖼️ Imagen del Componente (Opcional)</label>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2 items-center">
                        <input aria-label="Subir imagen del nuevo artículo" type="file" id="new-cat-img-file" accept="image/*" onchange="ui.processNanoBananaImageFile(this, 'new-cat-img-data', 'new-cat-img-preview')" class="w-full text-[11px] text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:border-0 file:text-[11px] file:font-bold file:uppercase file:bg-mars-cyan file:text-black cursor-pointer">
                        <input aria-label="Enlace URL de imagen del nuevo artículo" type="url" id="new-cat-img-url" oninput="ui.previewNanoBananaUrl(this.value, 'new-cat-img-preview')" placeholder="O pega enlace URL de imagen..." class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-2 text-xs text-white outline-none font-mono">
                    </div>
                    <input type="hidden" id="new-cat-img-data" value="">
                    <div id="new-cat-img-preview" class="hidden"></div>
                </div>
                <button onclick="ui.addCatalogItem()" class="min-h-[44px] w-full sm:w-auto px-6 bg-mars-cyan text-black font-black py-3 text-xs uppercase tracking-widest hover:shadow-[0_0_10px_#00f0ff] transition-shadow">Añadir al Catálogo</button>
            </div>
        </details>
        <div class="terminal-border bg-mars-card p-5 sm:p-6 w-full border-t-4 border-t-mars-yellow">
                <div class="flex justify-between items-center mb-4 flex-wrap gap-2">
                    <div>
                        <h3 class="font-orbitron text-mars-yellow text-xs uppercase tracking-widest">Gestión de Precios y Catálogo Global</h3>
                        <span class="text-xs text-slate-300 font-mono">${cat.length} Artículos Registrados</span>
                    </div>
                    <div class="flex items-center gap-2 flex-wrap">
                        <button type="button" onclick="ui.exportOfficialCatalogPDF()" class="min-h-[44px] bg-mars-cyan text-black px-4 py-2 text-xs font-black uppercase hover:bg-white transition-all shadow-[0_0_10px_#00f0ff] flex items-center gap-2">
                            ${marsIcon('file-text', 'w-4 h-4 shrink-0')} <span>Descargar Catálogo PDF (Sin I+D)</span>
                        </button>
                        <button type="button" onclick="ui.exportOfficialCatalogCSV()" class="min-h-[44px] bg-slate-800 text-slate-200 border border-slate-700 hover:border-mars-yellow hover:text-mars-yellow px-3 py-2 text-xs font-bold uppercase transition-colors flex items-center gap-1" title="Exportar catálogo oficial a hoja de cálculo CSV">
                            ${marsIcon('bar-chart', 'w-4 h-4 shrink-0')} <span>CSV</span>
                        </button>
                    </div>
                </div>
                <div class="mb-3">
                    <input aria-label="Buscar artículo en el catálogo" type="search" id="admin-catalog-search" oninput="const q=this.value.toLowerCase().trim(); document.querySelectorAll('#admin-catalog-tbody tr').forEach(tr => tr.style.display = (!q || tr.innerText.toLowerCase().includes(q)) ? '' : 'none');" placeholder="🔍 Buscar en catálogo por ID, nombre o categoría..." class="min-h-[44px] w-full bg-slate-900 border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-cyan font-mono">
                </div>
                <div class="overflow-x-auto max-h-[480px] overflow-y-auto w-full border border-slate-800/80">
                    <table class="w-full text-left text-xs whitespace-nowrap min-w-max border-separate border-spacing-0">
                        <thead class="text-slate-300 uppercase bg-slate-900 sticky top-0 z-20">
                            <tr>
                                <th class="py-2 pr-4 sticky top-0 left-0 bg-slate-900 z-30 border-b border-mars-border">ID</th>
                                <th class="pr-4 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Nombre</th>
                                <th class="pr-4 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Categoría</th>
                                <th class="pr-4 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Unidad / Origen</th>
                                <th class="pr-4 sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Precio (€v)</th>
                                <th class="sticky top-0 bg-slate-900 z-20 border-b border-mars-border">Acciones</th>
                            </tr>
                        </thead>
                        <tbody id="admin-catalog-tbody">
                            ${cat.map((item, idx) => {
                                const linkedPeers = this._getLinkedCatalogPeers(item);
                                const linkedNames = linkedPeers.map(lp => state.data.companies?.[lp.exclusiveFor]?.name || lp.exclusiveFor || lp.id).join(', ');
                                return `
                            <tr class="border-b border-mars-border/30 hover:bg-slate-900/50">
                                <td class="py-2 text-slate-300 font-mono pr-4 sticky left-0 bg-slate-950 z-10">${this.escapeHTML(item.id)}</td>
                                <td class="py-2 font-bold text-white pr-4 uppercase break-words">${this.escapeHTML(item.name)}${item.exclusiveFor ? ` <span class="ml-1.5 inline-block px-1.5 py-0.5 text-[10px] font-mono bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 rounded normal-case">I+D · ${this.escapeHTML(state.data.companies?.[item.exclusiveFor]?.name || item.exclusiveFor)}</span>` : ''}${linkedPeers.length > 0 ? ` <span class="ml-1 inline-block px-1.5 py-0.5 text-[10px] font-mono bg-amber-950/60 border border-amber-500/40 text-amber-300 rounded normal-case" title="Vinculado con: ${this.escapeAttr(linkedNames)}">Vinculado (${linkedPeers.length + 1} emp.)</span>` : ''}</td>
                                <td class="py-2 text-mars-cyan uppercase pr-4">${this.escapeHTML(item.category)}</td>
                                <td class="py-2 text-slate-300 pr-4">${this.escapeHTML(item.unit || 'Ud')} (${this.escapeHTML(item.origin || '--')})</td>
                                <td class="py-2 pr-4">
                                    <input type="number" id="price-${this.escapeHTML(item.id)}" data-cat-idx="${idx}" aria-label="Precio de ${this.escapeHTML(item.name)}" value="${item.price}" step="0.5" min="0" class="min-h-[44px] w-24 bg-black border border-mars-border text-center text-mars-green font-mono font-bold text-base sm:text-xs p-1 outline-none focus:border-mars-yellow">
                                </td>
                                <td class="py-2">
                                    <div class="flex items-center gap-2">
                                        <button type="button" onclick="ui.modalCatalogItemImage('${this.escapeJsArg(item.id)}')" aria-label="Imagen de ${this.escapeHTML(item.name)}" class="min-h-[44px] min-w-[44px] px-2.5 py-1.5 text-xs font-bold border inline-flex items-center justify-center gap-1 ${item.imageUrl ? 'bg-cyan-950/60 border-cyan-400 text-cyan-300' : 'bg-slate-900 border-slate-700 text-slate-300'} hover:bg-mars-cyan hover:text-black transition-colors" title="Subir o cambiar foto del componente">${typeof marsIcon === 'function' ? marsIcon('image', 'w-4 h-4') : ''}${item.imageUrl ? '<span>✓</span>' : ''}</button>
                                        <button onclick="ui.saveCatalogPrice('${this.escapeJsArg(item.id)}', ${idx})" aria-label="Guardar precio de ${this.escapeHTML(item.name)}" class="min-h-[44px] bg-mars-yellow/20 text-mars-yellow border border-mars-yellow/50 px-3 py-1.5 font-bold hover:bg-mars-yellow hover:text-black transition-colors">Guardar</button>
                                        <button onclick="ui.deleteCatalogItem('${this.escapeJsArg(item.id)}')" aria-label="Eliminar ${this.escapeHTML(item.name)}" class="min-h-[44px] min-w-[44px] text-mars-magenta font-bold px-2.5 py-1.5 border border-mars-magenta hover:bg-mars-magenta hover:text-white transition-colors" title="Eliminar artículo del catálogo">✕</button>
                                    </div>
                                </td>
                            </tr>`;
                            }).join('') || `<tr><td colspan="6" class="py-4 text-center text-slate-400 italic">No hay artículos en el catálogo.</td></tr>`}
                        </tbody>
                    </table>
                </div>
            </div>`;
    },

    async saveCatalogPrice(itemId, idx, propagateChoice = null, overridePrice = null) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        let p = overridePrice !== null && overridePrice !== undefined ? Number(overridePrice) : NaN;
        if (!Number.isFinite(p)) {
            const el = document.getElementById(`price-${itemId}`) || (idx !== undefined ? document.querySelector(`input[data-cat-idx="${idx}"]`) : null);
            if (el) p = parseFloat(el.value);
        }
        if (isNaN(p) || p < 0) return this.notify("Precio inválido. Debe ser un número mayor o igual a 0.", "error");

        const normalizedPrice = Math.round((p + Number.EPSILON) * 100) / 100;
        const catItem = (state.data.catalog || []).find(i => i && String(i.id) === String(itemId));
        if (!catItem) return this.notify("Artículo de catálogo no localizado.", "error");

        const linkedPeers = this._getLinkedCatalogPeers(catItem);
        if (propagateChoice === null && linkedPeers.length > 0 && typeof this.showModal === 'function') {
            const totalEmp = linkedPeers.length + 1;
            const peerList = linkedPeers.map(lp => `<li><strong>${this.escapeHTML(state.data.companies?.[lp.exclusiveFor]?.name || lp.exclusiveFor || lp.id)}</strong>: ${this.escapeHTML(lp.name || lp.id)}</li>`).join('');
            const safeIdJs = this.escapeJsArg(itemId);
            const body = `
                <div class="space-y-3 text-xs font-sans">
                    <p class="text-slate-200">Este artículo I+D está vinculado con <strong>${linkedPeers.length}</strong> empresa(s) más. ¿Aplicar el nuevo precio de <strong class="text-mars-green">${normalizedPrice.toFixed(2)} €v</strong> también a las vinculadas?</p>
                    <ul class="list-disc pl-5 text-slate-300 space-y-1">${peerList}</ul>
                    <p class="text-[11px] text-amber-300">El nombre personalizado de cada empresa se mantiene 100% intacto.</p>
                </div>`;
            const actions = `
                <button type="button" onclick="ui.closeModal(); ui.saveCatalogPrice('${safeIdJs}', undefined, false, ${normalizedPrice});" class="min-h-[44px] bg-slate-800 border border-slate-600 text-slate-200 px-4 py-2 text-xs font-bold uppercase rounded hover:bg-slate-700">Solo esta empresa</button>
                <button type="button" onclick="ui.closeModal(); ui.saveCatalogPrice('${safeIdJs}', undefined, true, ${normalizedPrice});" class="min-h-[44px] bg-mars-cyan text-black px-4 py-2 text-xs font-black uppercase rounded hover:bg-white">Aplicar a las ${totalEmp} empresas</button>`;
            this.showModal('Actualizar precio en artículos vinculados', body, actions);
            return;
        }

        if (this.acquireActionLock && !this.acquireActionLock('save-cat-price-' + itemId, 1500)) return;
        const doPropagate = Boolean(propagateChoice && linkedPeers.length > 0);
        const prevCatSnap = JSON.parse(JSON.stringify(state.data.catalog || []));

        // 1. Bloquear el ciclo de polling durante la operación para evitar rehidrataciones desactualizadas
        state.pausePolling = true;
        if (state.heartbeatTimer) {
            clearInterval(state.heartbeatTimer);
            state.heartbeatTimer = null;
        }

        try {
            // 2. Esperar confirmación res.ok del servidor antes de manipular el estado en memoria
            let serverOk = false;
            try {
                const token = state.getAuthToken(state.user, state.data);
                const headers = {
                    'Content-Type': 'application/json',
                    ...(token ? { 'X-Marsket-Auth': token } : {})
                };
                let res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(`/api/catalog/${encodeURIComponent(itemId)}`, {
                    method: 'PATCH',
                    headers,
                    body: JSON.stringify({
                        id: itemId,
                        version: Number(state.data.version) || 1,
                        changes: { price: normalizedPrice },
                        price: normalizedPrice,
                        propagateLinked: doPropagate
                    })
                });
                if (res.status === 409) {
                    const conflictJson = await res.json().catch(() => ({}));
                    const freshVersion = conflictJson.serverVersion || Number(state.data.version) || 1;
                    state.data.version = freshVersion;

                    res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(`/api/catalog/${encodeURIComponent(itemId)}`, {
                        method: 'PATCH',
                        headers,
                        body: JSON.stringify({
                            id: itemId,
                            version: freshVersion,
                            changes: { price: normalizedPrice },
                            price: normalizedPrice,
                            propagateLinked: doPropagate,
                            force: true
                        })
                    });
                }
                if (res.ok) {
                    const resJson = await res.json().catch(() => ({}));
                    if (resJson.version && typeof state.applyPartialServerVersion === 'function') {
                        state.applyPartialServerVersion(resJson.version, resJson.sharedUpdatedAt || 0);
                    }
                    serverOk = true;
                }
            } catch(e) {}

            const nowP = Date.now();
            const freshItem = (state.data.catalog || []).find(i => i && String(i.id) === String(itemId));
            const grpId = String(freshItem?.linkedGroupId || '').trim();
            if (freshItem) {
                freshItem.price = normalizedPrice;
                freshItem.updatedAt = nowP;
            }
            let updatedCount = 1;
            if (doPropagate && grpId) {
                (state.data.catalog || []).forEach(peer => {
                    if (peer && String(peer.id) !== String(itemId) && String(peer.linkedGroupId || '').trim() === grpId) {
                        peer.price = normalizedPrice;
                        peer.updatedAt = nowP;
                        updatedCount++;
                    }
                });
            }
            state.saveLocalOnly();

            if (!serverOk) {
                const pushed = await state.pushToCloud(false);
                if (!pushed) {
                    state.data.catalog = prevCatSnap;
                    if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
                    state.saveLocalOnly();
                    this.notify("❌ No se pudo guardar el precio en el servidor. Cambio revertido.", "error");
                    this.render();
                    return;
                }
            }

            this.notify(
                updatedCount > 1
                    ? `Precio actualizado en ${updatedCount} empresas vinculadas (${normalizedPrice} €v).`
                    : `Precio de "${itemId}" sincronizado y persistido en el servidor (${normalizedPrice} €v).`,
                "success"
            );
            this.render();
        } finally {
            // 3. Reanudar ciclo de polling
            state.resumePolling();
        }
    },

    updateCatalogPrice(idx, val) {
        // Desactivado el guardado automático en onchange para evitar carreras con saveCatalogPrice (S3-ALTO-07)
        return;
    },

    async deleteCatalogItem(target, skipConfirm = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (!Array.isArray(state.data.catalog)) return;
        let idx = -1;
        let itemId = null;
        if (typeof target === 'number') {
            idx = target;
            itemId = state.data.catalog[idx]?.id;
        } else if (typeof target === 'string') {
            itemId = target;
            idx = state.data.catalog.findIndex(i => String(i.id) === target);
            if (idx === -1 && !isNaN(parseInt(target, 10)) && String(parseInt(target, 10)) === target) {
                const numericIdx = parseInt(target, 10);
                if (numericIdx >= 0 && numericIdx < state.data.catalog.length) {
                    idx = numericIdx;
                    itemId = state.data.catalog[idx]?.id;
                }
            }
        }
        if (idx < 0 || idx >= state.data.catalog.length || !itemId) {
            return this.notify("No se pudo localizar el artículo a eliminar.", "error");
        }
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            const itemName = state.data.catalog[idx]?.name || itemId;
            return this.confirmAction(
                '🗑️ Eliminar Artículo del Catálogo',
                `¿Seguro que quieres eliminar "${itemName}" del catálogo oficial?`,
                () => this.deleteCatalogItem(String(itemId), true),
                'Sí, Eliminar Artículo',
                true
            );
        }

        // 1. Bloquear el ciclo de polling durante la operación de borrado
        state.pausePolling = true;
        if (state.heartbeatTimer) {
            clearInterval(state.heartbeatTimer);
            state.heartbeatTimer = null;
        }

        try {
            // 2. Esperar confirmación res.ok del servidor antes de manipular el estado en memoria
            let serverOk = false;
            try {
                const token = state.getAuthToken(state.user, state.data);
                const headers = {
                    'Content-Type': 'application/json',
                    ...(token ? { 'X-Marsket-Auth': token } : {})
                };
                let res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(`/api/catalog/${encodeURIComponent(itemId)}`, {
                    method: 'DELETE',
                    headers,
                    body: JSON.stringify({
                        id: itemId,
                        version: Number(state.data.version) || 1
                    })
                });

                if (res.status === 409) {
                    const conflictJson = await res.json().catch(() => ({}));
                    const freshVersion = conflictJson.serverVersion || Number(state.data.version) || 1;
                    state.data.version = freshVersion;

                    res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)(`/api/catalog/${encodeURIComponent(itemId)}`, {
                        method: 'DELETE',
                        headers,
                        body: JSON.stringify({
                            id: itemId,
                            version: freshVersion,
                            force: true
                        })
                    });
                }

                if (res.ok) {
                    const resJson = await res.json().catch(() => ({}));
                    if (resJson.version && typeof state.applyPartialServerVersion === 'function') {
                        state.applyPartialServerVersion(resJson.version, resJson.sharedUpdatedAt || 0);
                    }
                    serverOk = true;
                }
            } catch(e) {}

            // Registrar en lista negra persistente local y global para evitar cualquier resurrección
            if (typeof state.recordDeletedCatalogItem === 'function') {
                state.recordDeletedCatalogItem(itemId);
            }

            // Purgar de la memoria local
            state.data.catalog = state.data.catalog.filter(i => String(i?.id) !== String(itemId));
            state.saveLocalOnly();

            if (!serverOk) {
                const pushed = await state.pushToCloud(false);
                if (!pushed) {
                    this.notify(`Artículo "${itemId}" purgado en local (pendiente de subir al servidor).`, "warning");
                    this.render();
                    return;
                }
            }

            this.notify(`Artículo "${itemId}" purgado y confirmado en el servidor.`, "info");
            this.render();
        } finally {
            // 3. Reanudar ciclo de polling
            state.resumePolling();
        }
    },

    async addCatalogItem() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const elId = document.getElementById('new-cat-id');
        const elName = document.getElementById('new-cat-name');
        const elPrice = document.getElementById('new-cat-price');
        const elUnit = document.getElementById('new-cat-unit');
        const elCat = document.getElementById('new-cat-category');
        const elOrigin = document.getElementById('new-cat-origin');

        if (!elId || !elName || !elPrice || !elUnit || !elCat || !elOrigin) return;

        const id = this.cleanInput(elId.value).toUpperCase() || ('X' + Math.floor(10+Math.random()*89));
        const name = this.cleanInput(elName.value);
        const price = parseFloat(elPrice.value);
        const unit = this.cleanInput(elUnit.value);
        const category = elCat.value;
        const origin = this.cleanInput(elOrigin.value);

        if(!id || !name || isNaN(price) || price < 0 || !unit || !origin) return this.notify("Rellene todos los campos correctamente.", "warning");
        if(state.data.catalog.find(i => i.id === id)) return this.notify("El ID ya existe en el catálogo.", "error");
        if (this.acquireActionLock && !this.acquireActionLock('add-cat-item', 1500)) return;
        if (typeof this.waitForMediaUpload === 'function') {
            await this.waitForMediaUpload('new-cat-img-data');
        }

        const prevCatSnap = JSON.parse(JSON.stringify(state.data.catalog || []));
        const prevDelCatSnap = Array.isArray(state.data.deletedCatalogIds) ? [...state.data.deletedCatalogIds] : [];
        const wasPreviouslyDeleted = typeof state.getDeletedCatalogItems === 'function' && state.getDeletedCatalogItems().includes(String(id));
        if (typeof state.unrecordDeletedCatalogItem === 'function') {
            state.unrecordDeletedCatalogItem(id);
        } else if (Array.isArray(state.data.deletedCatalogIds)) {
            state.data.deletedCatalogIds = state.data.deletedCatalogIds.filter(x => String(x) !== String(id));
        }
        const elImgData = document.getElementById('new-cat-img-data');
        const elImgUrl = document.getElementById('new-cat-img-url');
        const imageUrl = (elImgData && elImgData.value) ? elImgData.value : (elImgUrl ? elImgUrl.value.trim() : '');
        state.data.catalog.push({ id, name, price, unit, category, origin, ...(imageUrl ? { imageUrl } : {}), updatedAt: Date.now(), ...(wasPreviouslyDeleted ? { recreatedAt: Date.now() } : {}) });
        state.saveLocalOnly();
        const pushed = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (pushed === false) {
            state.data.catalog = prevCatSnap;
            state.data.deletedCatalogIds = prevDelCatSnap;
            if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
            state.saveLocalOnly();
            this.render();
            return this.notify("❌ No se pudo añadir el artículo al catálogo en el servidor.", "error");
        }
        this.notify("Artículo añadido al catálogo global.", "success");
        this.render();
    },

    modalCatalogItemImage(itemId) {
        if (!this.checkCoordinatorAccess()) return;
        const item = (state.data.catalog || []).find(i => i && String(i.id) === String(itemId));
        if (!item) return this.notify("Artículo no encontrado.", "warning");
        const curImg = item.imageUrl || '';
        const html = `
            <div class="space-y-4 text-xs font-sans">
                <div class="p-3 bg-slate-900 border border-slate-700 rounded">
                    <span class="font-mono text-mars-cyan font-bold">[${this.escapeHTML(item.id)}]</span>
                    <strong class="text-white uppercase ml-1">${this.escapeHTML(item.name)}</strong>
                </div>
                ${curImg ? `
                    <div class="p-2 bg-black border border-cyan-500/40 rounded flex items-center justify-between gap-3">
                        <img src="${this.escapeAttr(curImg)}" alt="${this.escapeAttr(item.name)}" class="w-20 h-20 object-contain bg-slate-950 border border-slate-800 rounded">
                        <button type="button" onclick="document.getElementById('edit-cat-img-data').value=''; document.getElementById('edit-cat-img-url').value=''; ui.notify('Imagen marcada para eliminar al guardar.', 'info');" class="min-h-[44px] px-3 py-1.5 bg-red-950/60 border border-red-500 text-red-300 font-bold uppercase text-xs inline-flex items-center gap-1">${marsIcon('trash', 'w-4 h-4 shrink-0')}<span>Quitar Foto</span></button>
                    </div>
                ` : ''}
                <div>
                    <label class="text-xs text-mars-cyan uppercase font-bold block mb-1 font-mono">Subir Imagen desde el Ordenador / Móvil</label>
                    <input aria-label="Subir nueva imagen del artículo" type="file" id="edit-cat-img-file" accept="image/*" onchange="ui.processNanoBananaImageFile(this, 'edit-cat-img-data', 'edit-cat-img-preview')" class="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-4 file:border-0 file:text-xs file:font-black file:uppercase file:bg-mars-cyan file:text-black cursor-pointer">
                </div>
                <div>
                    <label for="edit-cat-img-url" class="text-xs text-slate-300 uppercase font-bold block mb-1 font-mono">O Pegar Enlace URL de Imagen</label>
                    <input type="url" id="edit-cat-img-url" value="${curImg && !String(curImg).startsWith('data:') ? this.escapeAttr(curImg) : ''}" oninput="if(this.value.trim()){const d=document.getElementById('edit-cat-img-data');if(d)d.value='';} ui.previewNanoBananaUrl(this.value, 'edit-cat-img-preview')" placeholder="https://..." class="min-h-[44px] w-full bg-slate-900 border border-slate-700 p-2.5 text-xs text-white font-mono outline-none focus:border-mars-cyan">
                </div>
                <input type="hidden" id="edit-cat-img-data" value="${this.escapeAttr(curImg)}">
                <div id="edit-cat-img-preview" class="hidden"></div>
            </div>
        `;
        const actions = `
            <button type="button" onclick="ui.saveCatalogItemImage('${this.escapeJsArg(item.id)}')" class="min-h-[44px] px-5 py-2 bg-mars-cyan text-black font-black text-xs uppercase hover:bg-white inline-flex items-center gap-1">${marsIcon('save', 'w-4 h-4 shrink-0')}<span>Guardar Imagen</span></button>
        `;
        this.showModal(`🖼️ Imagen de Componente // ${this.escapeHTML(item.name)}`, html, actions);
    },

    async saveCatalogItemImage(itemId, propagateChoice = null, overrideImg = undefined) {
        if (!this.checkCoordinatorAccess()) return;
        const item = (state.data.catalog || []).find(i => i && String(i.id) === String(itemId));
        if (!item) return;

        let nextImg;
        if (overrideImg !== undefined) {
            nextImg = overrideImg;
        } else if (propagateChoice !== null && this._pendingLinkedCatalogImg && String(this._pendingLinkedCatalogImg.itemId) === String(itemId)) {
            nextImg = this._pendingLinkedCatalogImg.nextImg;
        } else {
            const elData = document.getElementById('edit-cat-img-data');
            const elUrl = document.getElementById('edit-cat-img-url');
            if (elData && elData.dataset.uploading === '1') {
                this.notify("⏳ Esperando a que termine la subida al servidor...", "info");
                for (let i = 0; i < 50 && elData.dataset.uploading === '1'; i++) {
                    await new Promise(r => setTimeout(r, 200));
                }
            }
            nextImg = (elData && elData.value) ? elData.value : (elUrl ? elUrl.value.trim() : '');
        }

        const linkedPeers = this._getLinkedCatalogPeers(item);
        if (propagateChoice === null && linkedPeers.length > 0 && typeof this.showModal === 'function') {
            this._pendingLinkedCatalogImg = { itemId: String(itemId), nextImg };
            const totalEmp = linkedPeers.length + 1;
            const peerList = linkedPeers.map(lp => `<li><strong>${this.escapeHTML(state.data.companies?.[lp.exclusiveFor]?.name || lp.exclusiveFor || lp.id)}</strong>: ${this.escapeHTML(lp.name || lp.id)}</li>`).join('');
            const safeIdJs = this.escapeJsArg(itemId);
            const body = `
                <div class="space-y-3 text-xs font-sans">
                    <p class="text-slate-200">Este artículo I+D está vinculado con <strong>${linkedPeers.length}</strong> empresa(s) más. ¿Aplicar ${nextImg ? 'esta foto' : 'la retirada de foto'} también a las vinculadas?</p>
                    <ul class="list-disc pl-5 text-slate-300 space-y-1">${peerList}</ul>
                    <p class="text-[11px] text-amber-300">El nombre personalizado de cada empresa se mantiene 100% intacto.</p>
                </div>`;
            const actions = `
                <button type="button" onclick="ui.saveCatalogItemImage('${safeIdJs}', false);" class="min-h-[44px] bg-slate-800 border border-slate-600 text-slate-200 px-4 py-2 text-xs font-bold uppercase rounded hover:bg-slate-700">Solo esta empresa</button>
                <button type="button" onclick="ui.saveCatalogItemImage('${safeIdJs}', true);" class="min-h-[44px] bg-mars-cyan text-black px-4 py-2 text-xs font-black uppercase rounded hover:bg-white">Aplicar a las ${totalEmp} empresas</button>`;
            this.showModal('Actualizar imagen en artículos vinculados', body, actions);
            return;
        }

        if (this.acquireActionLock && !this.acquireActionLock('save-cat-img-' + itemId, 1500)) return;
        const doPropagate = Boolean(propagateChoice && linkedPeers.length > 0);
        const prevCatSnap = JSON.parse(JSON.stringify(state.data.catalog || []));
        try {
            const nowImg = Date.now();
            const grpId = String(item.linkedGroupId || '').trim();
            item.imageUrl = nextImg || null;
            item.updatedAt = nowImg;
            let updatedCount = 1;
            if (doPropagate && grpId) {
                (state.data.catalog || []).forEach(peer => {
                    if (peer && String(peer.id) !== String(itemId) && String(peer.linkedGroupId || '').trim() === grpId) {
                        peer.imageUrl = nextImg || null;
                        peer.updatedAt = nowImg;
                        updatedCount++;
                    }
                });
            }
            state.saveLocalOnly();
            const pushed = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
            if (pushed === false) {
                state.data.catalog = prevCatSnap;
                if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
                state.saveLocalOnly();
                this.closeModal();
                return this.notify("❌ No se pudo guardar la imagen en el servidor.", "error");
            }
            this.closeModal();
            this.render();
            this.notify(
                updatedCount > 1
                    ? (nextImg ? `Imagen actualizada en ${updatedCount} empresas vinculadas.` : `Imagen retirada en ${updatedCount} empresas vinculadas.`)
                    : (nextImg ? "✅ Imagen del componente guardada y sincronizada." : "🗑️ Imagen retirada del componente."),
                "success"
            );
        } finally {
            this._pendingLinkedCatalogImg = null;
        }
    },

    modalDenySpecialItem(pid) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const req = (state.data.pendingCustom || []).find(p => p.id == pid);
        if (!req) return this.notify("Solicitud no encontrada.", "error");
        const coName = state.data.companies[req.company || req.coId]?.name || 'Empresa';

        const html = `
            <div class="space-y-4">
                <div class="p-3 bg-red-950/20 border border-red-500/40 rounded">
                    <p class="text-xs text-red-300 font-bold uppercase mb-1">Empresa: <span class="text-white">${this.escapeHTML(coName)}</span></p>
                    <p class="text-xs text-slate-300">Material solicitado: <span class="text-white font-mono">${this.escapeHTML(req.name || 'Componente Especial')}</span></p>
                    ${(() => { const safeReqUrl = this.sanitizeDriveUrl(req.driveUrl); return safeReqUrl ? `
                    <div class="mt-2 flex flex-wrap items-center gap-2">
                        <a href="${safeReqUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 text-xs text-mars-cyan hover:underline font-mono bg-mars-cyan/10 px-2.5 py-1.5 border border-mars-cyan/40 min-h-[44px]">
                            <span>📄 Abrir Solicitud del Alumno en Google Drive ↗</span>
                        </a>
                        ${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(req.driveUrl) : ''}
                    </div>` : ''; })()}
                </div>

                <div>
                    <label for="deny-response-reason" class="block text-xs font-mono uppercase text-mars-yellow font-bold mb-1">
                        Motivo de la denegación (texto libre exclusivo de Coordinación): *
                    </label>
                    <p class="text-[11px] text-slate-400 mb-2 font-sans leading-relaxed">
                        Explica brevemente al equipo Técnico por qué se rechaza la solicitud para que pueda reformularla o elegir un componente del catálogo.
                    </p>
                    <textarea id="deny-response-reason" rows="3" maxlength="500" placeholder="Ej: Material no disponible en laboratorio ni sustituible con seguridad..." class="min-h-[44px] w-full bg-black border border-slate-700 p-2.5 text-base sm:text-xs font-sans text-white outline-none focus:border-red-400 rounded"></textarea>
                </div>
            </div>`;

        const actions = `
            <button type="button" onclick="ui.confirmDenySpecialItem('${this.escapeJsArg(pid)}')" class="min-h-[44px] px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-black uppercase text-xs transition-colors shadow-[0_0_10px_rgba(239,68,68,0.4)] border border-red-500">[ ❌ Confirmar Denegación y Notificar al Técnico ]</button>
        `;

        this.showModal("🔴 Denegar Solicitud de Material I+D", html, actions);
    },

    async confirmDenySpecialItem(pid) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const reqIdx = (state.data.pendingCustom || []).findIndex(p => p.id == pid);
        if (reqIdx === -1) return this.notify("Solicitud no encontrada.", "error");

        const elReason = document.getElementById('deny-response-reason');
        const denialReason = elReason ? elReason.value.trim().slice(0, 500) : '';

        if (!denialReason) {
            return this.notify("Debes indicar el motivo de la denegación antes de confirmar.", "warning");
        }
        if (this.acquireActionLock && !this.acquireActionLock('deny-special-' + pid, 1500)) return;

        const req = state.data.pendingCustom[reqIdx];
        const coId = req.company || req.coId;
        const prevPendingSnap = JSON.parse(JSON.stringify(state.data.pendingCustom || []));
        const prevDelPendingSnap = Array.isArray(state.data.deletedPendingCustomIds) ? [...state.data.deletedPendingCustomIds] : [];
        const prevCoSpecSnap = state.data.companies?.[coId]?.specialItemRequests ? JSON.parse(JSON.stringify(state.data.companies[coId].specialItemRequests)) : null;
        const prevCoNotifSnap = state.data.companies?.[coId]?.notifications ? JSON.parse(JSON.stringify(state.data.companies[coId].notifications)) : null;
        const prevCoUpd = state.data.companies?.[coId]?.updatedAt;

        if (state.data.companies && state.data.companies[coId]) {
            state.data.companies[coId].specialItemRequests = state.data.companies[coId].specialItemRequests || [];
            const specList = state.data.companies[coId].specialItemRequests;
            const existingIdx = specList.findIndex(x => String(x.id) === String(req.id));
            const updatedReq = {
                id: req.id,
                name: req.name || 'Componente Especial I+D',
                driveUrl: req.driveUrl || '',
                date: req.date || new Date().toLocaleDateString('es-ES'),
                status: 'DENEGADA',
                responseDriveUrl: '',
                denialReason,
                resolvedAt: Date.now(),
                updatedAt: Date.now()
            };
            if (existingIdx >= 0) specList[existingIdx] = Object.assign({}, specList[existingIdx], updatedReq);
            else specList.unshift(updatedReq);
            state.data.companies[coId].updatedAt = Date.now();
        }

        ui.pushNotification(coId, 'TECNICO', `Tu solicitud de I+D Especial "${req.name || 'Componente'}" ha sido DENEGADA. Consulta el motivo de Coordinación en SUPER-MARSKET (Especiales I+D).`, 'error', { view: 'market', marketTab: 'SPECIAL', anchorId: 'tech-special-items-panel' });

        state.data.deletedPendingCustomIds = Array.isArray(state.data.deletedPendingCustomIds) ? state.data.deletedPendingCustomIds : [];
        if (req.id !== undefined && req.id !== null && !state.data.deletedPendingCustomIds.includes(String(req.id))) {
            state.data.deletedPendingCustomIds.push(String(req.id));
        }
        state.data.pendingCustom.splice(reqIdx, 1);
        state.saveLocalOnly();
        const pushed = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (pushed === false) {
            state.data.pendingCustom = prevPendingSnap;
            state.data.deletedPendingCustomIds = prevDelPendingSnap;
            if (state.data.companies && state.data.companies[coId]) {
                if (prevCoSpecSnap !== null) state.data.companies[coId].specialItemRequests = prevCoSpecSnap;
                if (prevCoNotifSnap !== null) state.data.companies[coId].notifications = prevCoNotifSnap;
                state.data.companies[coId].updatedAt = prevCoUpd;
            }
            if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
            state.saveLocalOnly();
            this.render();
            return this.notify("❌ No se pudo registrar la denegación de I+D en el servidor.", "error");
        }
        if (this._pendingCustomDrafts) delete this._pendingCustomDrafts[String(pid)];
        this.closeModal();
        this.notify("Solicitud de I+D denegada y dictamen adjuntado.", "info");
        this.render();
    },

    async teacherValidate(pid, ok, skipConfirm = false, overrideValidatedRows = null) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (!ok) {
            return this.modalDenySpecialItem(pid);
        }
        const pidKey = String(pid);
        const reqIdx = (Array.isArray(state.data.pendingCustom) ? state.data.pendingCustom : []).findIndex(p => p && String(p.id) === pidKey);
        if (reqIdx === -1) return;

        const req = state.data.pendingCustom[reqIdx];
        const coId = req.company || req.coId;

        let validatedRows = Array.isArray(overrideValidatedRows) ? overrideValidatedRows : null;
        if (!validatedRows) {
            const hasMultiDom = Boolean(document.getElementById(`val-name-${pidKey}-0`) || document.getElementById(`val-price-${pidKey}-0`));
            const hasDraft = Boolean(this._pendingCustomDrafts && Array.isArray(this._pendingCustomDrafts[pidKey]) && this._pendingCustomDrafts[pidKey].length > 0);
            let draftRows = [];
            if (hasMultiDom || hasDraft) {
                draftRows = this._syncPendingCustomDraftFromDom(pidKey);
                if (typeof this.waitForMediaUpload === 'function') {
                    for (let idx = 0; idx < draftRows.length; idx++) {
                        await this.waitForMediaUpload(`val-img-data-${pidKey}-${idx}`);
                    }
                    draftRows = this._syncPendingCustomDraftFromDom(pidKey);
                }
            } else {
                const elPrice = document.getElementById(`val-price-${pidKey}`);
                const elName = document.getElementById(`val-name-${pidKey}`);
                if (!elPrice) return;
                draftRows = [{
                    name: elName && elName.value.trim() ? elName.value.trim() : (req.name || 'Componente Especial I+D'),
                    price: elPrice.value,
                    category: 'Externo',
                    unit: 'Especial',
                    origin: 'I+D Local',
                    imageUrl: ''
                }];
            }

            validatedRows = [];
            for (let idx = 0; idx < draftRows.length; idx++) {
                const r = draftRows[idx] || {};
                const rawName = String(r.name || '').trim();
                const cleanName = this.cleanInput ? this.cleanInput(rawName) : rawName;
                if (!cleanName) {
                    return this.notify(`Componente #${idx + 1}: indica un nombre oficial de catálogo.`, "warning");
                }
                const parsedPrice = parseFloat(r.price);
                if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
                    return this.notify(`Componente #${idx + 1}: introduce un precio €v válido mayor que cero.`, "warning");
                }
                const normalizedPrice = Math.round((parsedPrice + Number.EPSILON) * 100) / 100;
                const cleanImgUrl = String(r.imageUrl || '').trim();
                if (cleanImgUrl && !/^(https?:\/\/|\/api\/media\/|data:image\/)/i.test(cleanImgUrl)) {
                    return this.notify(`Componente #${idx + 1}: la URL de imagen debe empezar por https://, /api/media/ o data:image/.`, "warning");
                }
                const cleanCategory = (this.cleanInput ? this.cleanInput(r.category || '') : String(r.category || '').trim()) || 'Externo';
                const cleanUnit = (this.cleanInput ? this.cleanInput(r.unit || '') : String(r.unit || '').trim()) || 'Especial';
                const cleanOrigin = (this.cleanInput ? this.cleanInput(r.origin || '') : String(r.origin || '').trim()) || 'I+D Local';
                validatedRows.push({
                    cleanName,
                    catalogName: cleanName.toUpperCase().startsWith('[ESP]') ? cleanName : `[ESP] ${cleanName}`,
                    price: normalizedPrice,
                    category: cleanCategory,
                    unit: cleanUnit,
                    origin: cleanOrigin,
                    imageUrl: cleanImgUrl,
                    linkedCatalogId: String(r.linkedCatalogId || '').trim(),
                    linkedGroupId: String(r.linkedGroupId || '').trim()
                });
            }
        }

        if (!skipConfirm && typeof this.confirmAction === 'function') {
            const coName = state.data.companies?.[coId]?.name || coId;
            const summaryTxt = validatedRows.map(v => `${v.cleanName} (${v.price.toFixed(2)} €v/${v.unit})`).join(', ');
            return this.confirmAction(
                `🛠️ Aprobar Material I+D (${validatedRows.length})`,
                `¿Confirmas integrar en catálogo exclusivo de ${coName}: ${summaryTxt}?`,
                () => this.teacherValidate(pidKey, true, true, validatedRows),
                'Sí, aprobar e integrar'
            );
        }

        if (this.acquireActionLock && !this.acquireActionLock('val-special-' + pidKey, 1500)) return;

        const nowVal = Date.now();
        const prevCatSnap = JSON.parse(JSON.stringify(state.data.catalog || []));
        const prevDelCatSnap = Array.isArray(state.data.deletedCatalogIds) ? [...state.data.deletedCatalogIds] : [];
        const prevPendingSnap = JSON.parse(JSON.stringify(state.data.pendingCustom || []));
        const prevDelPendingSnap = Array.isArray(state.data.deletedPendingCustomIds) ? [...state.data.deletedPendingCustomIds] : [];
        const prevCoSpecSnap = state.data.companies?.[coId]?.specialItemRequests ? JSON.parse(JSON.stringify(state.data.companies[coId].specialItemRequests)) : null;
        const prevCoNotifSnap = state.data.companies?.[coId]?.notifications ? JSON.parse(JSON.stringify(state.data.companies[coId].notifications)) : null;
        const prevCoUpd = state.data.companies?.[coId]?.updatedAt;

        state.data.catalog = Array.isArray(state.data.catalog) ? state.data.catalog : [];
        const usedIds = new Set(state.data.catalog.filter(Boolean).map(i => String(i.id)));
        const createdItems = validatedRows.map((vr, idx) => {
            const baseId = validatedRows.length === 1 ? `CUST-${pidKey}` : `CUST-${pidKey}-${idx + 1}`;
            let custId = baseId;
            let suffix = 2;
            while (usedIds.has(custId)) {
                custId = `${baseId}-${suffix++}`;
            }
            usedIds.add(custId);
            if (typeof state.unrecordDeletedCatalogItem === 'function') {
                state.unrecordDeletedCatalogItem(custId);
            } else if (Array.isArray(state.data.deletedCatalogIds)) {
                state.data.deletedCatalogIds = state.data.deletedCatalogIds.filter(x => String(x) !== custId);
            }
            let linkMeta = {};
            const reqLinkedId = String(vr.linkedCatalogId || '').trim();
            if (reqLinkedId) {
                const srcItem = state.data.catalog.find(it => it && String(it.id) === reqLinkedId && (it.isCustom || it.isSpecial || String(it.id).startsWith('CUST-')) && it.exclusiveFor && String(it.exclusiveFor) !== String(coId));
                if (srcItem) {
                    const grpId = String(srcItem.linkedGroupId || `LNK-${srcItem.id}`);
                    if (!srcItem.linkedGroupId) {
                        srcItem.linkedGroupId = grpId;
                        srcItem.updatedAt = nowVal;
                    }
                    linkMeta = {
                        linkedGroupId: grpId,
                        linkedFromCatalogId: String(srcItem.id)
                    };
                }
            }
            return {
                id: custId,
                name: vr.catalogName,
                price: vr.price,
                unit: vr.unit,
                category: vr.category,
                origin: vr.origin,
                exclusiveFor: coId,
                isCustom: true,
                isSpecial: true,
                sourceRequestId: String(req.id),
                driveUrl: req.driveUrl || '',
                ...(vr.imageUrl ? { imageUrl: vr.imageUrl } : {}),
                ...linkMeta,
                recreatedAt: nowVal,
                updatedAt: nowVal
            };
        });

        state.data.catalog.unshift(...createdItems);

        const approvedItemsMeta = createdItems.map(it => ({
            id: it.id,
            name: it.name,
            price: it.price,
            unit: it.unit,
            category: it.category,
            origin: it.origin
        }));
        const firstCleanName = validatedRows[0].cleanName;
        const summaryReqName = createdItems.length === 1
            ? firstCleanName
            : createdItems.map(i => String(i.name || '').replace(/^\[ESP\]\s*/i, '')).join(' · ');

        if (state.data.companies && state.data.companies[coId]) {
            state.data.companies[coId].specialItemRequests = state.data.companies[coId].specialItemRequests || [];
            const specList = state.data.companies[coId].specialItemRequests;
            const existingIdx = specList.findIndex(x => String(x.id) === String(req.id));
            const updatedReq = {
                id: req.id,
                name: summaryReqName,
                driveUrl: req.driveUrl || '',
                date: req.date || new Date().toLocaleDateString('es-ES'),
                status: 'APROBADA',
                price: createdItems.length === 1 ? createdItems[0].price : null,
                approvedItems: approvedItemsMeta,
                responseDriveUrl: '',
                resolvedAt: nowVal,
                updatedAt: nowVal
            };
            if (existingIdx >= 0) specList[existingIdx] = Object.assign({}, specList[existingIdx], updatedReq);
            else specList.unshift(updatedReq);
            state.data.companies[coId].updatedAt = nowVal;
        }

        const notifMsg = createdItems.length === 1
            ? `Tu solicitud de I+D Especial "${firstCleanName}" ha sido APROBADA e integrada al catálogo por ${createdItems[0].price} €v (${createdItems[0].unit}).`
            : `Tu solicitud I+D ha sido APROBADA (${createdItems.length} componentes): ${createdItems.map(it => `${String(it.name || '').replace(/^\[ESP\]\s*/i, '')} (${it.price} €v/${it.unit})`).join(', ')}.`;
        ui.pushNotification(coId, 'TECNICO', notifMsg, 'success', { view: 'market', marketTab: 'SPECIAL', anchorId: 'tech-special-items-panel' });

        if (state.data.companies && state.data.companies[coId]) {
            state.data.companies[coId].updatedAt = nowVal;
        }
        state.data.deletedPendingCustomIds = Array.isArray(state.data.deletedPendingCustomIds) ? state.data.deletedPendingCustomIds : [];
        if (req.id !== undefined && req.id !== null && !state.data.deletedPendingCustomIds.includes(String(req.id))) {
            state.data.deletedPendingCustomIds.push(String(req.id));
        }
        state.data.pendingCustom.splice(reqIdx, 1);
        state.saveLocalOnly();
        const pushed = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (pushed === false) {
            state.data.catalog = prevCatSnap;
            state.data.deletedCatalogIds = prevDelCatSnap;
            state.data.pendingCustom = prevPendingSnap;
            state.data.deletedPendingCustomIds = prevDelPendingSnap;
            if (state.data.companies && state.data.companies[coId]) {
                if (prevCoSpecSnap !== null) state.data.companies[coId].specialItemRequests = prevCoSpecSnap;
                if (prevCoNotifSnap !== null) state.data.companies[coId].notifications = prevCoNotifSnap;
                state.data.companies[coId].updatedAt = prevCoUpd;
            }
            if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
            state.saveLocalOnly();
            this.render();
            return this.notify("❌ No se pudo aprobar e integrar el componente I+D en el servidor.", "error");
        }
        if (this._pendingCustomDrafts) delete this._pendingCustomDrafts[pidKey];
        const okMsg = createdItems.length === 1
            ? `✅ Material I+D "${firstCleanName}" aprobado e integrado en catálogo (${createdItems[0].price} €v).`
            : `✅ Solicitud I+D aprobada: ${createdItems.length} componentes integrados en catálogo.`;
        this.notify(okMsg, "success");
        this.render();
    },

    async createStartup() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const elName = document.getElementById('new-co-name');
        const elCap = document.getElementById('new-co-cap');
        const elClass = document.getElementById('new-co-class');
        if (!elName || !elCap || !elClass) return;
        
        const name = this.cleanInput(elName.value);
        const cap = parseFloat(elCap.value);
        const classGroup = elClass.value || 'A';
        
        if (!name || !Number.isFinite(cap) || cap <= 0) {
            return this.notify("Introduce un nombre válido y un capital inicial mayor que 0 €v.", "warning");
        }
        if (ui.hasForbiddenWords(name, 'Creación Startup', elName)) return;
        if (this.acquireActionLock && !this.acquireActionLock('create-startup', 2000)) return;

        const cid = 'co_' + Date.now();
        const generatedCode = state.generateCompanyCode(name);

        const newCo = { 
            id: cid, name, initialBalance: cap, balance: cap, logo: null, sponsorAwarded: null, sponsorData: {name: null, logo: null}, valueProposition: "", slogan: "", classGroup,
            brandApproval: { status: 'APROBADO', pendingLogo: null, pendingSlogan: "", feedback: "", driveUrl: "", expId: "", updatedAt: 0 },
            auxRoleRequest: { status: 'INACTIVO', dept: '', pin: '', updatedAt: 0 },
            roles: {}, authVault: { code: '', roles: {} },
            aiPrompts: [], executiveResolutions: [], flightTests: [], votingMotions: [], cart: [], orders: [], ledger: [], realCosts: [], grades: {}, marketingCampaigns: [], inactivityReports: [], notifications: [], sanctions: [], crisisAlerts: [], bom: [],
            loginStats: { totalLogins: 0, roles: { CEO:{count:0}, TECNICO:{count:0}, FINANZAS:{count:0}, MARKETING:{count:0}, OPERACIONES_IA:{count:0} } },
            deliverables: {}
        };

        state.setCompanyCode(newCo, generatedCode);
        const initialPins = { CEO: '1234', TECNICO: '1234', FINANZAS: '1234', MARKETING: '1234', OPERACIONES_IA: '1234' };
        ['CEO','TECNICO','FINANZAS','MARKETING','OPERACIONES_IA'].forEach(r => state.setRolePin(newCo, r, initialPins[r]));

        state.data.companies[cid] = newCo;
        state.saveLocalOnly();
        state.pausePolling = true;
        let credOk = false;
        try {
            const pushOk = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
            if (pushOk === false) {
                delete state.data.companies[cid];
                state.saveLocalOnly();
                this.render();
                return this.notify("❌ No se pudo guardar la startup en el servidor. Inténtalo de nuevo.", "error");
            }
            const token = state.getAuthToken(state.user, state.data);
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/credentials', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { 'X-Marsket-Auth': token } : {})
                },
                body: JSON.stringify({
                    type: 'company',
                    id: cid,
                    newCode: generatedCode,
                    roles: initialPins
                })
            });
            if (!res.ok) {
                const errJson = await res.json().catch(() => null);
                delete state.data.companies[cid];
                state.saveLocalOnly();
                this.render();
                return this.notify(`❌ ${errJson?.message || 'Error al registrar credenciales iniciales de la startup.'}`, "error");
            }
            const resJson = await res.json().catch(() => null);
            if (resJson && resJson.newVersion && typeof state.applyPartialServerVersion === 'function') {
                state.applyPartialServerVersion(resJson.newVersion, resJson.sharedUpdatedAt || 0);
            }
            credOk = true;
        } catch (e) {
            console.warn("[STARTUP] Error persistiendo credenciales iniciales en /api/admin/credentials:", e);
            if (!credOk) {
                delete state.data.companies[cid];
                state.saveLocalOnly();
                this.render();
                return this.notify("❌ Error de red al crear la startup en el servidor.", "error");
            }
        } finally {
            state.pausePolling = false;
        }

        this.notify(`Startup "${name}" creada. Código Privado: ${generatedCode}`, "success");
        this.render();
    },

    async deleteStartup(cid) { 
        if (!state.user || !state.user.role || !state.user.role.startsWith('COORD')) {
            return this.notify("Solo Coordinación puede eliminar startups.", "error");
        }
        const co = state.data.companies?.[cid];
        if (!co) return;

        if (['sandbox_master', 'sandbox_student', 'sandbox_phase2', 'sandbox_phase3', 'sandbox_phase4'].includes(cid) || co.isTestCompany || co.classGroup === 'TEST') {
            return this.resetTestCompany(cid);
        }
        if (this.acquireActionLock && !this.acquireActionLock('delete-startup-' + cid, 2000)) return;

        const prevSnapDel = {
            co: JSON.parse(JSON.stringify(co)),
            b2bContracts: Array.isArray(state.data.b2bContracts) ? JSON.parse(JSON.stringify(state.data.b2bContracts)) : [],
            b2bMarket: Array.isArray(state.data.b2bMarket) ? JSON.parse(JSON.stringify(state.data.b2bMarket)) : [],
            pendingCustom: Array.isArray(state.data.pendingCustom) ? JSON.parse(JSON.stringify(state.data.pendingCustom)) : [],
            deletedPendingCustomIds: Array.isArray(state.data.deletedPendingCustomIds) ? [...state.data.deletedPendingCustomIds] : [],
            catalog: Array.isArray(state.data.catalog) ? JSON.parse(JSON.stringify(state.data.catalog)) : [],
            deletedCatalogIds: Array.isArray(state.data.deletedCatalogIds) ? [...state.data.deletedCatalogIds] : [],
            deletedCatalogAt: state.data.deletedCatalogAt ? JSON.parse(JSON.stringify(state.data.deletedCatalogAt)) : {},
            pressReleases: Array.isArray(state.data.pressReleases) ? JSON.parse(JSON.stringify(state.data.pressReleases)) : [],
            suggestionsToAlex: Array.isArray(state.data.suggestionsToAlex) ? JSON.parse(JSON.stringify(state.data.suggestionsToAlex)) : [],
            deletedCompanyIds: Array.isArray(state.data.deletedCompanyIds) ? [...state.data.deletedCompanyIds] : [],
            finalContest: state.data.finalContest ? JSON.parse(JSON.stringify(state.data.finalContest)) : null,
            evalSelectedCo: this.evalSelectedCo,
            touchedCompanies: {}
        };
        const snapTouched = (otherCid) => {
            if (otherCid && otherCid !== cid && !prevSnapDel.touchedCompanies[otherCid] && state.data.companies?.[otherCid]) {
                prevSnapDel.touchedCompanies[otherCid] = JSON.parse(JSON.stringify(state.data.companies[otherCid]));
            }
        };

        const coName = co.name || cid;
        const now = Date.now();

        // 1. Reembolso o liberación automática en Mercado Secundario B2B (vendedora o compradora en Aduana)
        if (Array.isArray(state.data.b2bContracts)) {
            state.data.b2bContracts.forEach(c => {
                if (!c || c.status !== 'PENDIENTE_ADUANA') return;
                if (c.sellerCoId === cid) {
                    c.status = 'CANCELADO_BAJA';
                    c.updatedAt = now;
                    const price = parseFloat(c.price) || 0;
                    const buyerCo = state.data.companies[c.buyerCoId];
                    if (buyerCo) {
                        snapTouched(c.buyerCoId);
                        if (price > 0) {
                            const refundTxId = `REFUND-DELCO-${c.id}`;
                            buyerCo.ledger = Array.isArray(buyerCo.ledger) ? buyerCo.ledger : [];
                            const alreadyRefunded = buyerCo.ledger.some(tx => tx && (String(tx.id || tx.tx_id || '') === refundTxId || String(tx.id || tx.tx_id || '').includes(String(c.id))));
                            if (!alreadyRefunded) {
                                buyerCo.ledger.unshift({
                                    id: refundTxId,
                                    tx_id: refundTxId,
                                    date: new Date().toLocaleString(),
                                    concept: `[REEMBOLSO B2B] Cancelación por baja de empresa vendedora (${coName}): ${c.itemName}`,
                                    dept: 'ADUANA_B2B',
                                    delta: Math.round(price * 100) / 100,
                                    timestamp: now,
                                    updatedAt: now
                                });
                                if (typeof state.recalculateBalance === 'function') state.recalculateBalance(buyerCo);
                                buyerCo.ledger[0].final = buyerCo.balance;
                                buyerCo.updatedAt = now;
                            }
                        }
                        const buyerOrd = (buyerCo.orders || []).find(o => (c.buyerOrderId && String(o.id) === String(c.buyerOrderId)) || (o.b2bContractId && o.b2bContractId === c.id) || (o.offerId && o.offerId === c.offerId));
                        if (buyerOrd) buyerOrd.status = 'CANCELADO_DOCENTE';
                        ui.pushNotification(c.buyerCoId, 'FINANZAS', `La compra B2B de "${c.itemName}" ha sido cancelada por baja de la startup vendedora. Fondos reembolsados (+${price.toFixed(2)} €v).`, 'warning', { view: 'finance' });
                    }
                } else if (c.buyerCoId === cid && c.sellerCoId && c.sellerCoId !== cid) {
                    c.status = 'CANCELADO_BAJA';
                    c.updatedAt = now;
                    const hasOther = state.data.b2bContracts.some(oc =>
                        oc && oc !== c && oc.status === 'PENDIENTE_ADUANA' && oc.buyerCoId !== cid &&
                        ((c.offerId && oc.offerId === c.offerId) || (c.sourceOrderKey && oc.sourceOrderKey === c.sourceOrderKey && oc.sellerCoId === c.sellerCoId))
                    );
                    if (!hasOther) {
                        const mktOff = (state.data.b2bMarket || []).find(m =>
                            m && ((c.offerId && m.id === c.offerId) || (c.sourceOrderKey && m.sourceOrderKey === c.sourceOrderKey && m.sellerCoId === c.sellerCoId))
                        );
                        if (mktOff && mktOff.status === 'EN_ADUANA') {
                            mktOff.status = 'EN_VENTA';
                            delete mktOff.buyerCoId;
                            delete mktOff.buyerName;
                            mktOff.updatedAt = now;
                        }
                        const sellerCo = state.data.companies[c.sellerCoId];
                        if (sellerCo && c.sourceOrderKey && Array.isArray(sellerCo.orders)) {
                            snapTouched(c.sellerCoId);
                            const lastDash = String(c.sourceOrderKey).lastIndexOf('-');
                            const sOrdId = lastDash >= 0 ? String(c.sourceOrderKey).slice(0, lastDash) : String(c.sourceOrderKey);
                            const sIdx = lastDash >= 0 ? parseInt(String(c.sourceOrderKey).slice(lastDash + 1), 10) : -1;
                            const sOrd = sellerCo.orders.find(o => String(o?.id || '') === sOrdId);
                            if (sOrd && sOrd.items?.[sIdx]) {
                                sOrd.items[sIdx].b2bStatus = 'EN_VENTA';
                                sOrd.updatedAt = now;
                            }
                            ui.pushNotification(c.sellerCoId, 'TECNICO', `La compra B2B de "${c.itemName}" fue cancelada por baja de la compradora (${coName}). Tu lote vuelve a estar EN VENTA.`, 'info', { view: 'market' });
                        }
                    }
                }
            });
        }

        // 2. Limpieza de Mercado Secundario B2B (y liberación de ofertas huérfanas EN_ADUANA de la compradora borrada)
        if (Array.isArray(state.data.b2bMarket)) {
            state.data.b2bMarket.forEach(item => {
                if (item && item.sellerCoId !== cid && item.buyerCoId === cid && item.status === 'EN_ADUANA') {
                    item.status = 'EN_VENTA';
                    delete item.buyerCoId;
                    delete item.buyerName;
                    item.updatedAt = now;
                }
            });
            state.data.b2bMarket = state.data.b2bMarket.filter(item => item && item.sellerCoId !== cid);
        }

        // 3. Limpieza de solicitudes especiales de I+D (pendingCustom)
        if (Array.isArray(state.data.pendingCustom)) {
            state.data.deletedPendingCustomIds = Array.isArray(state.data.deletedPendingCustomIds) ? state.data.deletedPendingCustomIds : [];
            state.data.pendingCustom.forEach(req => {
                if (req && (req.company === cid || req.coId === cid) && req.id !== undefined && req.id !== null) {
                    if (!state.data.deletedPendingCustomIds.includes(String(req.id))) {
                        state.data.deletedPendingCustomIds.push(String(req.id));
                    }
                }
            });
            state.data.pendingCustom = state.data.pendingCustom.filter(req => req && req.company !== cid && req.coId !== cid);
        }

        // 3B. Limpieza de ítems exclusivos de catálogo I+D (CUST-*) de la empresa borrada
        if (Array.isArray(state.data.catalog)) {
            state.data.deletedCatalogIds = Array.isArray(state.data.deletedCatalogIds) ? state.data.deletedCatalogIds : [];
            state.data.deletedCatalogAt = (state.data.deletedCatalogAt && typeof state.data.deletedCatalogAt === 'object') ? state.data.deletedCatalogAt : {};
            state.data.catalog = state.data.catalog.filter(catIt => {
                if (catIt && String(catIt.exclusiveFor || '') === String(cid)) {
                    const catId = String(catIt.id || '');
                    if (catId) {
                        if (!state.data.deletedCatalogIds.includes(catId)) state.data.deletedCatalogIds.push(catId);
                        state.data.deletedCatalogAt[catId] = now;
                    }
                    return false;
                }
                return true;
            });
        }

        // 4. Limpieza de notas de prensa publicadas
        if (Array.isArray(state.data.pressReleases)) {
            state.data.pressReleases = state.data.pressReleases.filter(pr => pr && pr.authorCoId !== cid && pr.coId !== cid);
        }

        // 5. Limpieza de sugerencias
        if (Array.isArray(state.data.suggestionsToAlex)) {
            state.data.suggestionsToAlex = state.data.suggestionsToAlex.filter(s => s && s.coId !== cid);
        }

        // 6. Lista negra persistente para evitar resurrecciones de sincronización
        state.data.deletedCompanyIds = Array.isArray(state.data.deletedCompanyIds) ? state.data.deletedCompanyIds : [];
        if (!state.data.deletedCompanyIds.includes(cid)) {
            state.data.deletedCompanyIds.push(cid);
        }

        // 7. Borrado efectivo de la empresa en memoria local
        delete state.data.companies[cid];

        // 7B. Limpieza de referencias en Concurso Final (Fase V)
        if (state.data.finalContest && typeof state.normalizeFinalContest === 'function') {
            state.data.finalContest = state.normalizeFinalContest(
                state.data.finalContest,
                state.data.companies || {},
                state.data.deletedCompanyIds || []
            );
            state.data.finalContest.updatedAt = Date.now();
            if (!state.data.config) state.data.config = {};
            state.data.config.updatedAt = Date.now();
        }

        // 8. Limpiar selección docente si apuntaba a esta empresa
        if (this.evalSelectedCo === cid) {
            this.evalSelectedCo = '';
        }

        state.saveLocalOnly();
        const okDel = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
        if (okDel === false) {
            state.data.companies[cid] = prevSnapDel.co;
            Object.entries(prevSnapDel.touchedCompanies).forEach(([tCid, tCo]) => {
                state.data.companies[tCid] = tCo;
            });
            state.data.b2bContracts = prevSnapDel.b2bContracts;
            state.data.b2bMarket = prevSnapDel.b2bMarket;
            state.data.pendingCustom = prevSnapDel.pendingCustom;
            state.data.deletedPendingCustomIds = prevSnapDel.deletedPendingCustomIds;
            state.data.catalog = prevSnapDel.catalog;
            state.data.deletedCatalogIds = prevSnapDel.deletedCatalogIds;
            state.data.deletedCatalogAt = prevSnapDel.deletedCatalogAt;
            state.data.pressReleases = prevSnapDel.pressReleases;
            state.data.suggestionsToAlex = prevSnapDel.suggestionsToAlex;
            state.data.deletedCompanyIds = prevSnapDel.deletedCompanyIds;
            if (prevSnapDel.finalContest !== null) state.data.finalContest = prevSnapDel.finalContest;
            this.evalSelectedCo = prevSnapDel.evalSelectedCo;
            state.saveLocalOnly();
            this.render();
            return this.notify(`❌ No se pudo eliminar "${coName}" en el servidor. Cambios revertidos.`, "error");
        }
        state.save();
        this.notify(`Startup "${coName}" eliminada completamente del sistema.`, "success");
        this.render(); 
    },

    modalQuickEnterTestCompany(cid) {
        if (!state.user || !state.user.role || !state.user.role.startsWith('COORD')) {
            return this.notify("Solo Coordinación puede usar el acceso rápido TEST.", "error");
        }
        const allowed = ['sandbox_master', 'sandbox_student', 'sandbox_phase2', 'sandbox_phase3', 'sandbox_phase4'];
        if (!allowed.includes(cid)) {
            return this.notify("Empresa TEST no válida.", "error");
        }
        const co = state.data.companies?.[cid];
        if (!co) return;
        const coCode = (typeof state.getCompanyCode === 'function' ? state.getCompanyCode(co) : '') || cid;
        const roles = [
            { id: 'CEO', label: '👑 CEO / Dirección' },
            { id: 'TECNICO', label: '⚙️ Técnico (I+D)' },
            { id: 'FINANZAS', label: '💰 Finanzas (ECO)' },
            { id: 'MARKETING', label: '🎨 Marketing (LYE)' },
            { id: 'OPERACIONES_IA', label: '📦 Operaciones e IA' },
            { id: 'AUXILIAR', label: '🛠️ Socio Auxiliar' }
        ];
        const btnsHtml = roles.map(r => {
            const rawPin = (typeof state.getRolePin === 'function' ? state.getRolePin(co, r.id) : '') || '1234';
            return `<button type="button" onclick="ui.closeModal(); auth.quickLoginTestCompanyRole('${this.escapeJsArg(cid)}', '${r.id}', '${this.escapeJsArg(rawPin)}');" class="min-h-[44px] w-full px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-mars-cyan hover:text-mars-cyan text-left text-xs font-bold text-slate-200 flex items-center justify-between gap-2 transition-colors">
                <span>${r.label}</span>
                <span class="font-mono text-[11px] text-slate-400">PIN ${this.escapeHTML(rawPin)} ➔</span>
            </button>`;
        }).join('');
        const body = `
            <div class="space-y-3 text-xs">
                <p class="text-slate-300 leading-relaxed">Elige con qué puesto quieres entrar ahora en <strong class="text-white">${this.escapeHTML(co.name)}</strong> (<span class="font-mono text-mars-pink-soft">${this.escapeHTML(coCode)}</span>). Para volver a Coordinación, pulsa <strong>🚪 Salir</strong> arriba.</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${btnsHtml}</div>
            </div>`;
        this.showModal(`🔑 Acceso Rápido · ${this.escapeHTML(coCode)}`, body);
    },

    async resetTestCompany(cid = 'sandbox_master') {
        if (!state.user || !state.user.role || !state.user.role.startsWith('COORD')) {
            return this.notify("Solo Coordinación puede resetear la empresa de pruebas.", "error");
        }
        const allowedTestIds = ['sandbox_master', 'sandbox_student', 'sandbox_phase2', 'sandbox_phase3', 'sandbox_phase4'];
        if (!allowedTestIds.includes(cid)) {
            return this.notify("Solo se permite resetear empresas TEST oficiales (TEST-0000 a TEST-4444).", "error");
        }
        const co = state.data.companies?.[cid];
        const coName = co?.name || cid;

        const headers = {
            'Content-Type': 'application/json',
            'X-Marsket-Auth': state.user?.authToken || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('marsket_token') : '') || ''
        };
        if (typeof auth !== 'undefined' && typeof auth.getSessionToken === 'function') {
            const t = auth.getSessionToken();
            if (t) headers['Authorization'] = `Bearer ${t}`;
        }

        try {
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/reset-test-company', {
                method: 'POST',
                headers,
                body: JSON.stringify({ coId: cid })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                return this.notify(`❌ ${data.message || data.error || 'Error al resetear empresa de pruebas en el servidor.'}`, "error");
            }
            if (typeof state.fetchFromCloud === 'function') {
                await state.fetchFromCloud(true);
            }
            state.saveLocalOnly();
            const resetMsg = co?.simulatedPhase
                ? `🔄 Empresa "${coName}" reseteada a su estado semilla de Fase ${co.simulatedPhase} (fases anteriores completadas).`
                : `🔄 Empresa "${coName}" reseteada atómicamente a estado limpio de fábrica (2400 €v).`;
            this.notify(resetMsg, "success");
            this.render();
        } catch (e) {
            console.warn('[RESET TEST] Error:', e);
            this.notify("❌ Error de red al resetear empresa TEST.", "error");
        }
    },

    async updatePIN(coId, role, val) { 
        if(!state.user || !state.user.role.startsWith('COORD')) return this.notify("Solo Coordinación puede modificar PINs.", "error");
        const clean = this.cleanInput(val);
        const inputEl = document.getElementById(`pin-input-${coId}-${role}`);
        if (role === 'AUXILIAR' && clean === '') {
            const co = state.data.companies[coId];
            if (co) {
                if (inputEl) inputEl.disabled = true;
                try {
                    const ok = await state.updatePin(coId, 'AUXILIAR', '');
                    this.render();
                    if (ok) this.notify(`✅ Rol Auxiliar desactivado en ${co.name} y sincronizado en el servidor.`, "success");
                    else this.notify(`⚠️ Rol Auxiliar desactivado localmente en ${co.name}.`, "warning");
                } finally {
                    if (inputEl) inputEl.disabled = false;
                }
            }
            return;
        }
        if(!/^\d{4}$/.test(clean)) return this.notify("El PIN debe tener exactamente 4 dígitos numéricos.", "error"); 
        const co = state.data.companies[coId];
        if (co) {
            if (inputEl) inputEl.disabled = true;
            try {
                const ok = await state.updatePin(coId, role, clean);
                if (ok) {
                    this.notify(`✅ PIN de ${role} (${co.name}) actualizado y sincronizado en el servidor.`, "success");
                } else {
                    this.notify(`❌ No se pudo guardar el PIN de ${role} (${co.name}) en el servidor. Cambio revertido.`, "error");
                }
            } finally {
                if (inputEl) inputEl.disabled = false;
            }
        }
    },

    showCompanyLogins(cid) {
        const co = state.data.companies[cid];
        if (!co) return;
        const s = co.loginStats || { totalLogins: 0, roles: {} };
        
        let html = `
        <div class="space-y-4">
            <div class="bg-slate-900 p-4 border border-mars-cyan text-center">
                <p class="text-xs text-slate-300 uppercase font-bold mb-1">Total Conexiones</p>
                <p class="text-3xl font-orbitron text-mars-cyan">${s.totalLogins}</p>
            </div>
            <div class="overflow-x-auto max-w-full">
                <table class="w-full text-left text-xs whitespace-nowrap">
                    <thead class="text-slate-300 uppercase border-b border-mars-border">
                        <tr><th class="py-2">Rol</th><th class="py-2">Último acceso</th><th class="text-right">Logins</th></tr>
                    </thead>
                    <tbody>
                        ${['CEO','TECNICO','FINANZAS','MARKETING','OPERACIONES_IA','AUXILIAR'].map(r => `
                        <tr class="border-b border-mars-border/30">
                            <td class="py-2 font-bold text-white">${this.escapeHTML(r)}</td>
                            <td class="py-2 text-slate-400 font-mono text-[11px]">${this.escapeHTML(s.roles[r]?.lastLogin || '--')}</td>
                            <td class="py-2 text-right font-mono text-mars-yellow">${s.roles[r]?.count || 0}</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>`;
        const actions = `
            <button type="button" onclick="ui.exportCompanyLoginsPDF('${this.escapeJsArg(cid)}')" class="min-h-[44px] px-4 py-2 bg-mars-cyan text-black font-black text-xs uppercase hover:bg-white inline-flex items-center gap-1">${marsIcon('file-text', 'w-4 h-4 shrink-0')}<span>Exportar PDF Empresa</span></button>
        `;
        this.showModal(`Auditoría Conexiones: ${this.escapeHTML(co.name)}`, html, actions);
    },

    async resolveSecurityIncident(id) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        if (this.acquireActionLock && !this.acquireActionLock('res-sec-' + id, 1500)) return;
        const inc = (state.data.securityIncidents || []).find(i => i.id === id);
        if (inc) {
            const prevResolved = inc.resolved;
            const prevUpd = inc.updatedAt;
            inc.resolved = true;
            inc.updatedAt = Date.now();
            state.saveLocalOnly();
            const pushed = (typeof state.pushToCloud === 'function') ? await state.pushToCloud(false) : true;
            if (pushed === false) {
                inc.resolved = prevResolved;
                inc.updatedAt = prevUpd;
                if (typeof state._markUnsyncedDirty === 'function') state._markUnsyncedDirty(false);
                state.saveLocalOnly();
                this.render();
                return this.notify("❌ No se pudo resolver la incidencia de seguridad en el servidor.", "error");
            }
            this.notify("✅ Incidencia de seguridad marcada como resuelta.", "success");
            this.render();
        }
    },

    promptDenyBrand(cid) {
        const reasons = (typeof BRAND_DENIAL_REASONS_DEF !== 'undefined' ? BRAND_DENIAL_REASONS_DEF : [
            { id: "SIMILITUD_MARCA", label: "Similitud o conflicto con marcas comerciales existentes" },
            { id: "FILTRO_LEXICO", label: "Incumplimiento del filtro léxico o valores del centro educativo" },
            { id: "DOC_11_ACCESO", label: "Modelo oficial DOC_11 en Google Drive sin permisos o inaccesible" },
            { id: "DEFICIT_ARGUMENTAL", label: "Falta de justificación estratégica o lingüística en el dossier" },
            { id: "FORMATO_INADECUADO", label: "Resolución o formato gráfico del logotipo no apto para el HUD" }
        ]);

        const opts = reasons.map(r => `<option value="${this.escapeHTML(r.label)}">${this.escapeHTML(r.label)}</option>`).join('');

        const html = `
            <div class="space-y-3 font-mono text-xs">
                <div class="bg-mars-magenta/10 border-l-4 border-mars-magenta p-3">
                    <p class="text-white font-bold mb-1">Rechazo de Identidad Corporativa (Coordinación Docente)</p>
                    <p class="text-slate-300">Conforme a la directiva Zero-Text y blindaje RGPD, selecciona un motivo tipificado.</p>
                </div>
                <div>
                    <label for="deny-brand-reason" class="text-xs text-mars-magenta uppercase font-bold block mb-1">Motivo del rechazo</label>
                    <select id="deny-brand-reason" class="w-full min-h-[44px] bg-black border border-mars-magenta p-2.5 text-base sm:text-xs text-white outline-none focus:border-white">
                        ${opts}
                    </select>
                </div>
                <div>
                    <label for="deny-brand-drive-url" class="text-xs text-slate-300 uppercase font-bold block mb-1">Enlace a Google Docs con correcciones (Opcional)</label>
                    <input type="url" id="deny-brand-drive-url" placeholder="https://docs.google.com/... (Opcional)" class="w-full min-h-[44px] bg-black border border-slate-700 p-2.5 text-base sm:text-xs text-white outline-none focus:border-mars-magenta font-mono">
                </div>
            </div>
        `;
        const btn = `<button onclick="ui.finalizeDenyBrand('${this.escapeJsArg(cid)}')" class="min-h-[44px] bg-mars-magenta text-white px-6 py-2 text-xs font-bold uppercase hover:bg-white hover:text-mars-magenta transition-colors">Confirmar Rechazo</button>`;
        this.showModal("Rechazar Identidad Corporativa", html, btn);
    },

    async finalizeDenyBrand(cid) {
        const el = document.getElementById('deny-brand-reason');
        if(!el) return;
        const reason = this.cleanInput(el.value);
        if(!reason) return this.notify("Debes especificar un motivo para el rechazo.", "warning");

        const elUrl = document.getElementById('deny-brand-drive-url');
        const driveUrl = elUrl ? this.cleanInput(elUrl.value) : '';
        if (driveUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && !GOOGLE_DRIVE_REGEX.test(driveUrl)) {
            return this.notify("El enlace opcional debe ser una URL válida de Google Drive.", "error");
        }

        const co = state.data.companies[cid];
        if (!co || !co.brandApproval) return;
        if (typeof state.executeAction !== 'function') {
            return this.notify("⚠️ Sincronización atómica no disponible.", "error");
        }
        if (this.acquireActionLock && !this.acquireActionLock('brand-decide-' + cid, 2000)) return;

        const res = await state.executeAction('COORDINATOR_DECIDE_BRAND', {
            coId: cid,
            approved: false,
            reason,
            returnDriveUrl: driveUrl || ''
        });
        if (!res || !(res.success || res.ok)) {
            return this.notify(`⚠️ ${res?.error || 'No se pudo registrar el rechazo en el servidor.'}`, "error");
        }
        this.closeModal();
        this.notify(`Propuesta de marca de ${co.name} rechazada.`, "info");
        this.render();
    },

    async resolveBrandApproval(cid, skipConfirm = false, overrideSlogan = null) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const co = state.data.companies[cid];
        if (!co || !co.brandApproval) return;

        const inputEl = overrideSlogan !== null ? null : document.getElementById('coord-official-slogan-' + cid);
        const officialSlogan = overrideSlogan !== null
            ? String(overrideSlogan)
            : ((inputEl && inputEl.value.trim()) ? this.cleanInput(inputEl.value) : (co.brandApproval.pendingSlogan || co.slogan || ''));

        if (!officialSlogan && !co.brandApproval.pendingLogo && !co.logo) {
            return this.notify("Debes escribir o confirmar el slogan oficial aprobado.", "warning");
        }
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🛡️ Aprobar Identidad Corporativa',
                `¿Confirmas registrar el logotipo y el eslogan "${officialSlogan || 'sin texto'}" como identidad oficial de ${co.name}?`,
                () => this.resolveBrandApproval(cid, true, officialSlogan),
                'Sí, aprobar y registrar'
            );
        }
        if (typeof state.executeAction !== 'function') {
            return this.notify("⚠️ Sincronización atómica no disponible.", "error");
        }
        if (this.acquireActionLock && !this.acquireActionLock('brand-decide-' + cid, 2000)) return;

        const res = await state.executeAction('COORDINATOR_DECIDE_BRAND', {
            coId: cid,
            approved: true,
            officialSlogan: officialSlogan || '',
            logo: co.brandApproval.pendingLogo || co.logo || null
        });
        if (!res || !(res.success || res.ok)) {
            return this.notify(`⚠️ ${res?.error || 'No se pudo aprobar la identidad en el servidor.'}`, "error");
        }
        this.notify(`Identidad corporativa de ${co.name} aprobada y registrada.`, "success");
        this.render();
    },

    modalDenyB2B(contractId) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        const c = (state.data.b2bContracts || []).find(x => x.id === contractId);
        if (!c) return;
        const reasons = (typeof B2B_CUSTOMS_DENIAL_REASONS_DEF !== 'undefined' && Array.isArray(B2B_CUSTOMS_DENIAL_REASONS_DEF))
            ? B2B_CUSTOMS_DENIAL_REASONS_DEF
            : [
                'Posible práctica antimonopolio o acaparamiento de mercado',
                'Precio desproporcionado o fuera de valor de mercado (especulación)',
                'Indicios de colusión o traspaso de fondos encubierto entre startups',
                'Material incompatible o inadecuado por criterios técnicos o de seguridad',
                'Operación irregular, duplicada o fuera del calendario operativo',
                'No se acredita disponibilidad real o buen estado físico de la pieza'
            ];
        const optionsHtml = reasons.map(r => `<option value="${this.escapeHTML(r)}">${this.escapeHTML(r)}</option>`).join('');
        const html = `
            <div class="space-y-3 font-mono text-xs">
                <div class="bg-red-950/40 border border-red-500/40 p-3 rounded text-red-200">
                    <strong>Contrato B2B #${this.escapeHTML(c.id)}</strong><br>
                    ${this.escapeHTML(c.sellerName || '')} ➔ ${this.escapeHTML(c.buyerName || '')}<br>
                    Pieza: ${this.escapeHTML(c.itemName)} (x${Number(c.qty) || 1}) · Importe a reembolsar: <strong>${Number(c.price || 0).toFixed(2)} €v</strong>
                </div>
                <div>
                    <label for="deny-b2b-reason" class="text-xs text-mars-yellow uppercase font-bold block mb-1">Motivo Tipificado de Rechazo (Aduana Docente)</label>
                    <select id="deny-b2b-reason" class="w-full min-h-[44px] bg-black border border-slate-700 p-2 text-xs text-white outline-none focus:border-red-400">
                        ${optionsHtml}
                    </select>
                </div>
            </div>`;
        const actions = `
            <button type="button" onclick="ui.confirmDenyB2B('${this.escapeJsArg(contractId)}')" class="min-h-[44px] bg-red-600 text-white font-black px-5 py-2 text-xs uppercase hover:bg-red-500">Confirmar Rechazo y Reembolsar</button>`;
        this.showModal("Rechazar Traspaso B2B", html, actions);
    },

    confirmDenyB2B(contractId) {
        const el = document.getElementById('deny-b2b-reason');
        const reason = el ? el.value : 'Rechazado por Aduana B2B.';
        this.closeModal();
        this.resolveB2BContract(contractId, false, reason);
    },

    async resolveB2BContract(contractId, isApproved, customReason = '', skipConfirm = false) {
        if (!state.user || !state.user.role.startsWith('COORD')) return this.notify("Solo Coordinación puede operar la Aduana B2B.", "error");
        state.data.b2bContracts = state.data.b2bContracts || [];

        const c = state.data.b2bContracts.find(x => x.id === contractId);
        if (!c || c.status !== 'PENDIENTE_ADUANA') return this.notify("Contrato no válido o ya procesado.", "warning");

        if (isApproved && !skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                `🛃 Aprobar Traspaso B2B #${c.id}`,
                `¿Confirmas aprobar el traspaso de ${c.itemName || 'material'} (x${Number(c.qty) || 1}) de ${c.sellerName || ''} a ${c.buyerName || ''} por ${Number(c.price || 0).toFixed(2)} €v?`,
                () => this.resolveB2BContract(contractId, true, customReason, true),
                'Sí, aprobar traspaso'
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('coord-b2b-' + contractId, 1500)) return;

        const res = await state.executeB2BAction('RESOLVE_B2B_CUSTOMS', {
            contractId,
            approved: Boolean(isApproved),
            reason: customReason || ''
        });
        if (res && res.ok) {
            state.saveLocalOnly();
            if (isApproved) {
                const dupCount = Number(res.data?.duplicateCount) || 0;
                const extraMsg = dupCount > 0 ? ` (${dupCount} solicitud(es) duplicada(s) cancelada(s) y reembolsada(s))` : '';
                this.notify(`Traspaso B2B #${c.id} aprobado con éxito.${extraMsg}`, "success");
            } else {
                this.notify(`Contrato B2B #${c.id} rechazado. Fondos reembolsados.`, "warning");
            }
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'Error al resolver contrato B2B en el servidor.'}`, "error");
        }
    },

    modalVirtualSpend(cid) {
        const co = state.data.companies[cid];
        if (!co) return;
        const opCosts = state.getCompanyOperatingCosts ? state.getCompanyOperatingCosts(co) : { gross: (co.ledger || []).filter(l => l.delta < 0).reduce((s, l) => s + Math.abs(Number(l.delta) || 0), 0), sponsorReduction: 0, net: (co.ledger || []).filter(l => l.delta < 0).reduce((s, l) => s + Math.abs(Number(l.delta) || 0), 0) };
        const isCostAdj = (l) => {
            if (!l || !(Number(l.delta) > 0)) return false;
            const lid = String(l.id || l.tx_id || '');
            const c = String(l.concept || '').toUpperCase();
            return lid.startsWith('MKT-ADJ-') || lid.startsWith('REV-SANC-') || lid.startsWith('REV-TX-')
                || c.includes('[AJUSTE TARIFA AEE]') || c.includes('[ANULACIÓN SANCIÓN]') || c.includes('[ANULACIÓN PENALIZACIÓN CONTRATO]');
        };
        const expenses = (co.ledger || []).filter(l => l && (Number(l.delta) < 0 || isCostAdj(l)));

        const rowsHtml = expenses.slice(0, 100).map(e => {
            const dVal = Number(e.delta) || 0;
            const amtCls = dVal > 0 ? 'text-mars-green' : 'text-mars-magenta';
            const amtTxt = dVal > 0 ? `+${dVal.toFixed(2)} €v` : `${dVal.toFixed(2)} €v`;
            return `
            <tr class="border-b border-slate-800">
                <td class="py-2 pr-2 text-slate-300 text-xs">${this.escapeHTML(e.date)}</td>
                <td class="py-2 pr-2 text-white font-bold text-xs break-words">${this.escapeHTML(e.concept)}</td>
                <td class="py-2 pr-2 text-mars-cyan text-xs uppercase">${this.escapeHTML(e.dept)}</td>
                <td class="py-2 text-right font-mono ${amtCls} font-bold text-xs">${amtTxt}</td>
            </tr>`;
        }).join('') || `<tr><td colspan="4" class="py-4 text-center text-slate-300 text-xs italic">Esta startup no registra salidas de capital virtual.</td></tr>`;

        const html = `
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-900 border border-mars-cyan p-3 mb-4">
                <div>
                    <span class="text-[10px] text-slate-400 uppercase font-bold block">Costes Operativos Brutos</span>
                    <span class="text-base font-orbitron text-mars-yellow font-black">-${opCosts.gross.toFixed(2)} €v</span>
                </div>
                <div>
                    <span class="text-[10px] text-mars-cyan uppercase font-bold block">Reducción por Patrocinio</span>
                    <span class="text-base font-orbitron text-mars-green font-black">+${opCosts.sponsorReduction.toFixed(2)} €v</span>
                </div>
                <div>
                    <span class="text-[10px] text-slate-300 uppercase font-bold block">Costes Operativos Netos</span>
                    <span class="text-lg font-orbitron text-mars-magenta font-black">-${opCosts.net.toFixed(2)} €v</span>
                </div>
            </div>
            <div class="max-h-72 overflow-y-auto pr-1 overflow-x-auto max-w-full">
                <table class="w-full text-left border-separate border-spacing-0">
                    <thead class="text-xs text-slate-300 uppercase sticky top-0 bg-slate-950 z-10">
                        <tr><th class="py-1 sticky top-0 bg-slate-950 border-b border-mars-border">Fecha</th><th class="sticky top-0 bg-slate-950 border-b border-mars-border">Concepto</th><th class="sticky top-0 bg-slate-950 border-b border-mars-border">Dpto</th><th class="text-right sticky top-0 bg-slate-950 border-b border-mars-border">Importe</th></tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;
        this.showModal(`Auditoría de Gasto Virtual: ${this.escapeHTML(co.name)}`, html, "");
    },

    modalRealSpend(cid) {
        if (!this.checkCoordinatorAccess()) return;
        const co = state.data.companies?.[cid];
        if (!co) return;
        co.realCosts = co.realCosts || [];
        const realStoreCosts = co.realCosts.filter(i => i && Number(i.eur) > 0 && String(i.shop || '').trim().toUpperCase() !== 'MERCADO B2B');
        const totalReal = realStoreCosts.reduce((s, i) => s + (Number(i.eur) || 0), 0);

        const rowsHtml = realStoreCosts.map(rc => `
            <tr class="border-b border-slate-800">
                <td class="py-2 pr-2 text-slate-300 text-xs">${this.escapeHTML(rc.date || '--')}</td>
                <td class="py-2 pr-2 text-white font-bold text-xs break-words">${this.escapeHTML(rc.item || '')}</td>
                <td class="py-2 pr-2 text-slate-300 text-xs font-mono text-center">x${Number(rc.qty) || 1}</td>
                <td class="py-2 pr-2 text-mars-cyan text-xs uppercase">${this.escapeHTML(rc.shop || '--')}</td>
                <td class="py-2 text-right font-mono text-mars-magenta font-bold text-xs pr-3">${Number(rc.eur || 0).toFixed(2)} €</td>
                <td class="py-2 text-right text-xs">
                    ${(rc.ticketUrl && typeof GOOGLE_DRIVE_REGEX !== 'undefined' && GOOGLE_DRIVE_REGEX.test(rc.ticketUrl))
                        ? `<div class="inline-flex items-center justify-end gap-1.5">${this.sanitizeDriveUrl && !this.sanitizeDriveUrl(rc.ticketUrl) ? '' : `<a href="${this.sanitizeDriveUrl ? this.sanitizeDriveUrl(rc.ticketUrl) : encodeURI(rc.ticketUrl).replace(/"/g, '&quot;')}" target="_blank" rel="noopener noreferrer" class="min-h-[44px] inline-flex items-center gap-1 text-mars-cyan hover:underline font-bold font-mono"><span>Comprobante ↗</span></a>${this.renderTeacherPdfBtnHtml ? this.renderTeacherPdfBtnHtml(rc.ticketUrl, true) : ''}`}</div>`
                        : `<span class="text-slate-500 italic">Sin ticket</span>`
                    }
                </td>
            </tr>
        `).join('') || `<tr><td colspan="6" class="py-4 text-center text-slate-300 text-xs italic">Esta startup no registra compras físicas reales con coste monetario.</td></tr>`;

        const html = `
            <div class="bg-slate-900 border border-mars-magenta p-3 mb-4 flex justify-between items-center flex-wrap gap-2">
                <div>
                    <span class="text-[10px] text-slate-400 uppercase font-bold block">Gasto Físico Real Auditado (€)</span>
                    <span class="text-xs text-slate-300 font-mono">${co.realCosts.length} Adquisiciones registradas en taller</span>
                </div>
                <div class="text-right">
                    <span class="text-xl font-orbitron text-mars-magenta font-black">${totalReal.toFixed(2)} €</span>
                </div>
            </div>
            <div class="max-h-72 overflow-y-auto pr-1 overflow-x-auto max-w-full">
                <table class="w-full text-left text-xs border-separate border-spacing-0">
                    <thead class="text-xs text-slate-300 uppercase sticky top-0 z-10 bg-slate-900">
                        <tr>
                            <th class="py-1.5 pr-2 border-b border-mars-border">Fecha</th>
                            <th class="pr-2 border-b border-mars-border">Componente</th>
                            <th class="pr-2 text-center border-b border-mars-border">Uds</th>
                            <th class="pr-2 border-b border-mars-border">Comercio</th>
                            <th class="text-right pr-3 border-b border-mars-border">Coste Real</th>
                            <th class="text-right border-b border-mars-border">Ticket Drive</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;
        this.showModal(`Auditoría de Compras Físicas: ${this.escapeHTML(co.name)}`, html, "");
    },

    getRealCostsStudyData() {
        const activeFilter = this.currentClassFilter || 'ALL';
        const companies = state.data?.companies || {};
        const shopMap = {};
        const compShopMap = {};
        let totalPurchases = 0;
        let totalUnits = 0;
        let totalEur = 0;
        let overThresholdCount = 0;
        let companiesCount = 0;

        Object.keys(companies).forEach(cid => {
            const co = companies[cid];
            if (!co) return;
            const isTestCo = Boolean(co.isTestCompany || (co.classGroup || 'A') === 'TEST');
            if (activeFilter === 'ALL') {
                if (isTestCo) return;
            } else if ((co.classGroup || 'A') !== activeFilter) {
                return;
            }

            companiesCount++;
            const records = Array.isArray(co.realCosts) ? co.realCosts : [];
            let coPhysicalEur = 0;

            records.forEach(rc => {
                if (!rc) return;
                const eur = Number(rc.eur) || 0;
                const rawShop = String(rc.shop || '').trim();
                const normShop = rawShop.toUpperCase();
                // Excluir compras B2B (sin desembolso físico nuevo) o importes <= 0 €
                if (eur <= 0 || normShop === 'MERCADO B2B') return;

                const qty = Math.max(1, Number(rc.qty) || 1);
                const shopLabel = rawShop || 'Comercio sin especificar';
                const shopKey = shopLabel.toUpperCase();
                const itemLabel = String(rc.item || '').trim() || 'Componente sin nombre';
                const compKey = `${itemLabel.toUpperCase()}|||${shopKey}`;

                coPhysicalEur += eur;
                totalPurchases++;
                totalUnits += qty;
                totalEur += eur;

                if (!shopMap[shopKey]) {
                    shopMap[shopKey] = { shop: shopLabel, purchases: 0, totalUnits: 0, totalEur: 0 };
                }
                shopMap[shopKey].purchases += 1;
                shopMap[shopKey].totalUnits += qty;
                shopMap[shopKey].totalEur += eur;

                if (!compShopMap[compKey]) {
                    compShopMap[compKey] = { item: itemLabel, shop: shopLabel, purchases: 0, totalUnits: 0, totalEur: 0 };
                }
                compShopMap[compKey].purchases += 1;
                compShopMap[compKey].totalUnits += qty;
                compShopMap[compKey].totalEur += eur;
            });

            if (coPhysicalEur > 25) overThresholdCount++;
        });

        const shopSummary = Object.values(shopMap)
            .map(row => ({
                ...row,
                avgTicket: row.purchases > 0 ? (row.totalEur / row.purchases) : 0
            }))
            .sort((a, b) => b.totalEur - a.totalEur || a.shop.localeCompare(b.shop));

        const componentByShop = Object.values(compShopMap)
            .map(row => ({
                ...row,
                avgUnitCost: row.totalUnits > 0 ? (row.totalEur / row.totalUnits) : 0
            }))
            .sort((a, b) => a.item.localeCompare(b.item) || a.avgUnitCost - b.avgUnitCost || a.shop.localeCompare(b.shop));

        const filterLabel = activeFilter === 'ALL'
            ? 'Global (Clases A–F · TEST excluida)'
            : `Clase ${activeFilter}`;

        return {
            activeFilter,
            filterLabel,
            companiesCount,
            overThresholdCount,
            totalPurchases,
            totalUnits,
            totalEur,
            shopSummary,
            componentByShop
        };
    },

    modalRealCostsStudy() {
        if (!this.checkCoordinatorAccess()) return;
        const study = this.getRealCostsStudyData();

        const shopRowsHtml = study.shopSummary.map(row => `
            <tr class="border-b border-slate-800/80 hover:bg-slate-900/60">
                <td class="py-2 pr-3 font-bold text-mars-cyan uppercase">${this.escapeHTML(row.shop)}</td>
                <td class="py-2 pr-3 font-mono text-center text-white">${row.purchases}</td>
                <td class="py-2 pr-3 font-mono text-center text-slate-300">${row.totalUnits}</td>
                <td class="py-2 pr-3 font-mono text-right text-mars-magenta font-bold">${row.totalEur.toFixed(2)} €</td>
                <td class="py-2 font-mono text-right text-amber-300 font-bold">${row.avgTicket.toFixed(2)} €</td>
            </tr>
        `).join('') || `<tr><td colspan="5" class="py-4 text-center text-slate-400 italic">No hay compras físicas registradas (&gt; 0 €, excluyendo Mercado B2B) en este filtro.</td></tr>`;

        const compRowsHtml = study.componentByShop.map(row => `
            <tr class="border-b border-slate-800/80 hover:bg-slate-900/60">
                <td class="py-2 pr-3 font-bold text-white break-words max-w-[240px]">${this.escapeHTML(row.item)}</td>
                <td class="py-2 pr-3 text-mars-cyan uppercase">${this.escapeHTML(row.shop)}</td>
                <td class="py-2 pr-3 font-mono text-center text-slate-300">${row.purchases}</td>
                <td class="py-2 pr-3 font-mono text-center text-slate-300">${row.totalUnits}</td>
                <td class="py-2 pr-3 font-mono text-right text-mars-magenta font-bold">${row.totalEur.toFixed(2)} €</td>
                <td class="py-2 font-mono text-right text-emerald-300 font-bold">${row.avgUnitCost.toFixed(2)} €/ud</td>
            </tr>
        `).join('') || `<tr><td colspan="6" class="py-4 text-center text-slate-400 italic">Sin registros de componentes comparables por comercio todavía.</td></tr>`;

        const html = `
            <div class="space-y-4 font-sans text-xs">
                <div class="bg-slate-900/90 border border-mars-magenta/50 p-3 rounded flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div>
                        <span class="text-[10px] font-mono uppercase text-mars-magenta font-bold block">Alcance Analítico: ${this.escapeHTML(study.filterLabel)}</span>
                        <p class="text-[11px] text-slate-300 mt-0.5">Se excluyen automáticamente recepciones de <strong>Mercado B2B (0,00 €)</strong>${study.activeFilter === 'ALL' ? ' y startups <strong>TEST</strong>' : ''} para obtener precios reales de mercado.</p>
                    </div>
                    <div class="flex flex-wrap gap-2 font-mono text-[11px] shrink-0">
                        <span class="px-2.5 py-1 bg-black border border-slate-700 rounded text-white">Recepciones: <strong>${study.totalPurchases}</strong></span>
                        <span class="px-2.5 py-1 bg-black border border-mars-magenta/50 rounded text-mars-magenta">Total: <strong>${study.totalEur.toFixed(2)} €</strong></span>
                        <span class="px-2.5 py-1 bg-black border ${study.overThresholdCount > 0 ? 'border-amber-500 text-amber-300' : 'border-emerald-500/40 text-emerald-300'} rounded">Alerta &gt;25€: <strong>${study.overThresholdCount}/${study.companiesCount}</strong></span>
                    </div>
                </div>

                <div class="terminal-border bg-black/60 border border-slate-800 p-3 rounded">
                    <h4 class="font-orbitron text-xs text-mars-cyan uppercase font-bold mb-2">1. Resumen por Comercio Oficial</h4>
                    <div class="overflow-x-auto max-h-56 overflow-y-auto">
                        <table class="w-full text-left text-xs whitespace-nowrap border-separate border-spacing-0">
                            <thead class="text-[10px] text-slate-400 uppercase font-mono sticky top-0 z-10 bg-slate-950">
                                <tr>
                                    <th class="py-2 pr-3 border-b border-slate-700">Comercio Oficial</th>
                                    <th class="py-2 pr-3 text-center border-b border-slate-700">Nº Recepciones</th>
                                    <th class="py-2 pr-3 text-center border-b border-slate-700">Uds Totales</th>
                                    <th class="py-2 pr-3 text-right border-b border-slate-700">Gasto Total (€)</th>
                                    <th class="py-2 text-right border-b border-slate-700">Ticket Medio / Compra (€)</th>
                                </tr>
                            </thead>
                            <tbody>${shopRowsHtml}</tbody>
                        </table>
                    </div>
                </div>

                <div class="terminal-border bg-black/60 border border-slate-800 p-3 rounded">
                    <h4 class="font-orbitron text-xs text-emerald-400 uppercase font-bold mb-2">2. Comparativa Componente × Comercio (Coste Medio Unitario)</h4>
                    <div class="overflow-x-auto max-h-72 overflow-y-auto">
                        <table class="w-full text-left text-xs whitespace-nowrap border-separate border-spacing-0">
                            <thead class="text-[10px] text-slate-400 uppercase font-mono sticky top-0 z-10 bg-slate-950">
                                <tr>
                                    <th class="py-2 pr-3 border-b border-slate-700">Componente</th>
                                    <th class="py-2 pr-3 border-b border-slate-700">Comercio</th>
                                    <th class="py-2 pr-3 text-center border-b border-slate-700">Compras</th>
                                    <th class="py-2 pr-3 text-center border-b border-slate-700">Uds Totales</th>
                                    <th class="py-2 pr-3 text-right border-b border-slate-700">Gasto Total (€)</th>
                                    <th class="py-2 text-right border-b border-slate-700">Coste Medio (€/ud)</th>
                                </tr>
                            </thead>
                            <tbody>${compRowsHtml}</tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;

        const actions = `
            <button type="button" onclick="ui.exportRealCostsSummaryCSV()" class="min-h-[44px] px-4 py-2 bg-mars-green text-black font-black uppercase text-xs hover:bg-white transition-colors rounded">
                📥 Exportar Tablas Resumen CSV (€)
            </button>
        `;
        this.showModal('🏪 Estudio Docente de Costes Reales (€) por Comercio', html, actions, 'max-w-5xl');
    },

    exportRealCostsSummaryCSV() {
        if (!this.checkCoordinatorAccess()) return;
        const study = this.getRealCostsStudyData();
        if (study.shopSummary.length === 0 && study.componentByShop.length === 0) {
            return this.notify("No hay compras físicas válidas (> 0 €, sin B2B) para exportar en este filtro.", "warning");
        }

        let csv = '\uFEFF';
        csv += `${this.escapeCSVCell(`TABLA 1: RESUMEN POR COMERCIO OFICIAL (${study.filterLabel})`)}\n`;
        csv += 'Comercio;N_Recepciones;Unidades_Totales;Gasto_Total_EUR;Ticket_Medio_Compra_EUR\n';
        study.shopSummary.forEach(row => {
            csv += `${this.escapeCSVCell(row.shop)};${row.purchases};${row.totalUnits};${row.totalEur.toFixed(2)};${row.avgTicket.toFixed(2)}\n`;
        });

        csv += '\n';
        csv += `${this.escapeCSVCell(`TABLA 2: COMPARATIVA COMPONENTE x COMERCIO (${study.filterLabel})`)}\n`;
        csv += 'Componente;Comercio;Compras;Unidades_Totales;Gasto_Total_EUR;Coste_Medio_EUR_ud\n';
        study.componentByShop.forEach(row => {
            csv += `${this.escapeCSVCell(row.item)};${this.escapeCSVCell(row.shop)};${row.purchases};${row.totalUnits};${row.totalEur.toFixed(2)};${row.avgUnitCost.toFixed(2)}\n`;
        });

        const safeSuffix = String(study.activeFilter || 'ALL').toLowerCase().replace(/[^a-z0-9_-]/g, '');
        const dateStr = new Date().toISOString().slice(0, 10);
        this.downloadFile(csv, 'csv', `marsket_estudio_costes_reales_${safeSuffix}_${dateStr}.csv`);
        this.notify(`✅ Estudio de costes reales (${study.filterLabel}) exportado a CSV.`, "success");
    },

    modalAssignSponsor(cid) {
        const co = state.data.companies[cid];
        if (!co) return;

        const tiersDef = (typeof SPONSOR_TIERS_DEF !== 'undefined') ? SPONSOR_TIERS_DEF : {
            ORO: { id: 'ORO', name: 'Nivel ORO', amount: 500, colorHex: '#FFD700', emoji: '🥇' },
            PLATA: { id: 'PLATA', name: 'Nivel PLATA', amount: 400, colorHex: '#E2E8F0', emoji: '🥈' },
            BRONCE: { id: 'BRONCE', name: 'Nivel BRONCE', amount: 250, colorHex: '#CD7F32', emoji: '🥉' },
            COBRE: { id: 'COBRE', name: 'Nivel COBRE', amount: 150, colorHex: '#E04F33', emoji: '🔶' },
            COLABORADOR: { id: 'COLABORADOR', name: 'Nivel COLABORADOR', amount: 100, colorHex: '#00F0FF', emoji: '🤝' }
        };
        const currentTier = co.sponsorAwarded || 'ORO';
        const currentName = co.sponsorData?.name || '';
        const currentAmount = (co.sponsorData && co.sponsorData.amount !== undefined && co.sponsorData.amount !== null)
            ? co.sponsorData.amount
            : (tiersDef[currentTier]?.amount || 100);

        const html = `
            <p class="text-xs text-slate-300 mb-4 uppercase leading-relaxed">Inyecta capital virtual de patrocinio (Fase I) y personaliza la marca patrocinadora.</p>
            <div class="space-y-3">
                <div>
                    <label for="sp-tier" class="text-xs text-mars-yellow uppercase font-bold block mb-1">Nivel de Patrocinio</label>
                    <select id="sp-tier" onchange="const td = (typeof SPONSOR_TIERS_DEF !== 'undefined' && SPONSOR_TIERS_DEF[this.value]) ? SPONSOR_TIERS_DEF[this.value].amount : 100; document.getElementById('sp-amount').value = td;" class="min-h-[44px] w-full bg-slate-900 border border-mars-yellow p-2.5 text-xs text-white font-bold uppercase outline-none">
                        ${Object.values(tiersDef).map(t => `<option value="${this.escapeAttr(t.id)}" ${currentTier === t.id ? 'selected' : ''}>${t.emoji || ''} ${this.escapeHTML(t.name)} (+${t.amount} €v)</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label for="sp-amount" class="text-xs text-mars-green uppercase font-bold block mb-1">Inyección Económica al Ledger (€v)</label>
                    <input type="number" id="sp-amount" value="${currentAmount}" step="25" class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-2.5 text-sm text-mars-green font-mono font-bold outline-none">
                </div>
                <div>
                    <label for="sp-name" class="text-xs text-mars-cyan uppercase font-bold block mb-1">Nombre de la Corporación Patrocinadora</label>
                    <input type="text" id="sp-name" value="${this.escapeHTML(currentName)}" placeholder="Ej: SpaceX, PLD Space..." class="min-h-[44px] w-full bg-slate-900 border border-mars-border p-2.5 text-base sm:text-xs text-white outline-none">
                </div>
                <div>
                    <label for="sp-logo" class="text-xs text-mars-cyan uppercase font-bold block mb-1">Logotipo del Patrocinador (Opcional, PNG/JPG &lt; 1MB)</label>
                    <input type="file" id="sp-logo" accept="image/png, image/jpeg" class="min-h-[44px] text-xs text-slate-300 w-full">
                </div>
            </div>
        `;
        const actions = `
            ${co.sponsorAwarded ? `<button type="button" onclick="ui.confirmRemoveSponsor('${this.escapeJsArg(cid)}')" class="min-h-[44px] bg-red-950/70 border border-mars-magenta/60 text-red-300 px-4 py-2 text-xs font-bold uppercase hover:bg-mars-magenta hover:text-white transition-all inline-flex items-center gap-1">${marsIcon('trash', 'w-4 h-4 shrink-0')}<span>Retirar Patrocinio</span></button>` : ''}
            <button type="button" onclick="ui.confirmAssignSponsor('${this.escapeJsArg(cid)}')" class="min-h-[44px] bg-mars-yellow text-black px-5 py-2 text-xs font-black uppercase hover:bg-white transition-all">Conceder Patrocinio</button>
        `;
        this.showModal(`Asignar Patrocinio: ${this.escapeHTML(co.name)}`, html, actions);
    },

    async confirmRemoveSponsor(cid, skipConfirm = false) {
        if (!this.checkCoordinatorAccess()) return;
        const co = state.data.companies[cid];
        if (!co) return;
        if (!skipConfirm && typeof this.confirmAction === 'function') {
            return this.confirmAction(
                '🗑️ Retirar Patrocinio',
                `¿Seguro que quieres retirar el patrocinio oficial de ${co.name} y ajustar su libro de cuentas?`,
                () => this.confirmRemoveSponsor(cid, true),
                'Sí, retirar patrocinio',
                true
            );
        }
        if (this.acquireActionLock && !this.acquireActionLock('remove-sponsor-' + cid, 1500)) return;
        const res = await state.executeAction('ASSIGN_SPONSOR', { coId: cid, remove: true });
        if (res && res.ok) {
            state.saveLocalOnly();
            this.closeModal();
            this.notify(`🗑️ Patrocinio retirado en ${co.name} y Ledger ajustado.`, "info");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'Error al retirar patrocinio.'}`, "error");
        }
    },

    confirmAssignSponsor(cid) {
        if (!this.checkCoordinatorAccess()) return;
        const co = state.data.companies[cid];
        if (!co) return;

        const elTier = document.getElementById('sp-tier');
        const elAmount = document.getElementById('sp-amount');
        const elName = document.getElementById('sp-name');
        const elLogo = document.getElementById('sp-logo');
        if (!elTier || !elAmount || !elName) return;

        const tier = elTier.value;
        const amountRaw = parseFloat(String(elAmount.value || '0').trim().replace(',', '.'));
        if (!Number.isFinite(amountRaw) || amountRaw < 0 || amountRaw > 1000000) {
            return this.notify("El importe del patrocinio debe ser un número válido (>= 0 €v).", "error");
        }
        const amount = Math.round(amountRaw * 100) / 100;
        if (this.acquireActionLock && !this.acquireActionLock('assign-sponsor-' + cid, 1500)) return;
        const spName = this.cleanInput(elName.value) || 'Inversor Institucional';
        const file = elLogo && elLogo.files ? elLogo.files[0] : null;

        const finalizeSponsor = async (logoDataUrl) => {
            const res = await state.executeAction('ASSIGN_SPONSOR', {
                coId: cid,
                tier,
                amount,
                name: spName,
                logo: logoDataUrl !== undefined ? logoDataUrl : undefined
            });
            if (res && res.ok) {
                state.saveLocalOnly();
                this.closeModal();
                this.notify(`✅ Patrocinio ${tier} asignado a ${co.name} (+${amount.toFixed(2)} €v).`, "success");
                this.render();
            } else {
                this.notify(`❌ ${res?.error || 'Error al asignar patrocinio en el servidor.'}`, "error");
            }
        };

        if (file) {
            if (file.size > 2 * 1024 * 1024) return this.notify("El logo no debe superar 2MB.", "error");
            const reader = new FileReader();
            reader.onload = (ev) => {
                const rawUrl = ev.target.result;
                if (typeof rawUrl !== 'string' || file.size <= 60 * 1024) {
                    finalizeSponsor(rawUrl);
                    return;
                }
                const img = new Image();
                img.onload = () => {
                    try {
                        let w = img.naturalWidth || img.width || 420;
                        let h = img.naturalHeight || img.height || 420;
                        const maxDim = 420;
                        if (w > maxDim || h > maxDim) {
                            if (w > h) { h = Math.max(1, Math.round((h * maxDim) / w)); w = maxDim; }
                            else { w = Math.max(1, Math.round((w * maxDim) / h)); h = maxDim; }
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        if (ctx) {
                            ctx.imageSmoothingEnabled = true;
                            ctx.imageSmoothingQuality = 'high';
                            ctx.drawImage(img, 0, 0, w, h);
                        }
                        const outUrl = canvas.toDataURL('image/webp', 0.78) || canvas.toDataURL('image/jpeg', 0.78);
                        finalizeSponsor(outUrl || rawUrl);
                    } catch (e) {
                        finalizeSponsor(rawUrl);
                    }
                };
                img.onerror = () => finalizeSponsor(rawUrl);
                img.src = rawUrl;
            };
            reader.readAsDataURL(file);
        } else {
            finalizeSponsor(undefined);
        }
    },

    promptRenameStartup(cid) {
        const co = state.data.companies[cid];
        if (!co) return;
        const html = `
            <p class="text-xs text-slate-300 mb-4 leading-relaxed uppercase">Modifica la denominación social oficial de esta startup forzosamente. El historial contable y rúbricas se mantendrán intactos.</p>
            <label for="rename-startup-input" class="text-xs text-mars-yellow uppercase font-bold block mb-1">Nueva Denominación Social</label>
            <input type="text" id="rename-startup-input" value="${this.escapeHTML(co.name)}" class="min-h-[44px] w-full bg-black border border-mars-yellow p-3 text-base sm:text-xs text-mars-yellow font-orbitron font-bold uppercase outline-none focus:border-white">
        `;
        const actions = `<button onclick="ui.finalizeRenameStartup('${this.escapeJsArg(cid)}')" class="min-h-[44px] bg-mars-yellow text-black px-6 py-2 text-xs font-black uppercase tracking-widest hover:bg-white transition-all">Forzar Cambio</button>`;
        this.showModal(`Renombrar: ${this.escapeHTML(co.name)}`, html, actions);
    },

    async finalizeRenameStartup(cid) {
        const el = document.getElementById('rename-startup-input');
        if (!el) return;
        const newName = this.cleanInput(el.value);
        if (newName.length < 3) return this.notify("El nombre debe tener al menos 3 caracteres.", "warning");
        
        if (ui.hasForbiddenWords && ui.hasForbiddenWords(newName, 'Edición Nombre Empresa', el)) return;

        const co = state.data.companies[cid];
        if (!co) return;
        if (this.acquireActionLock && !this.acquireActionLock('rename-startup-' + cid, 1500)) return;
        const res = await state.executeAction('FORCE_RENAME_STARTUP', {
            coId: cid,
            newName
        });
        if (res && res.ok) {
            this.closeModal();
            this.notify(`✅ Denominación social actualizada a "${newName}".`, "success");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo renombrar la startup en el servidor.'}`, "error");
        }
    },

    modalDenyNameChange(cid) {
        if (!state.user || !state.user.role.startsWith('COORD')) return;
        const co = state.data.companies[cid];
        if (!co || !co.nameChangeRequest) return;
        const reasons = [
            'Nombre comercial no conforme o repetido con otra startup',
            'El documento justificativo en Google Drive no tiene permisos de lectura o está incompleto',
            'Vocabulario inadecuado o ajeno al contexto aeroespacial',
            'Trámite presentado fuera de plazo'
        ];
        const optionsHtml = reasons.map(r => `<option value="${this.escapeHTML(r)}">${this.escapeHTML(r)}</option>`).join('');
        const html = `
            <div class="space-y-3 font-mono text-xs">
                <div class="bg-red-950/40 border border-red-500/40 p-3 rounded text-red-200">
                    <strong>Cambio de Denominación Social</strong><br>
                    Startup: <span class="text-white font-bold">${this.escapeHTML(co.name || cid)}</span>
                </div>
                <div>
                    <label for="deny-name-reason" class="text-xs text-mars-yellow uppercase font-bold block mb-1">Motivo Tipificado de Denegación</label>
                    <select id="deny-name-reason" class="w-full min-h-[44px] bg-black border border-slate-700 p-2 text-xs text-white outline-none focus:border-red-400">
                        ${optionsHtml}
                    </select>
                </div>
            </div>`;
        const actions = `
            <button type="button" onclick="ui.confirmDenyNameChange('${this.escapeJsArg(cid)}')" class="min-h-[44px] bg-red-600 text-white font-black px-5 py-2 text-xs uppercase hover:bg-red-500">Confirmar Denegación</button>`;
        this.showModal("Denegar Denominación Social", html, actions);
    },

    async confirmDenyNameChange(cid) {
        const el = document.getElementById('deny-name-reason');
        const reason = el ? el.value : 'Denegado por Registro Mercantil.';
        const ok = await this.resolveNameChangeRequest(cid, false, reason);
        if (ok) this.closeModal();
    },

    async resolveNameChangeRequest(cid, isApproved, customReason = '', skipConfirm = false, overrideOfficialName = null) {
        if (!state.user || !state.user.role.startsWith('COORD')) return false;
        const co = state.data.companies[cid];
        if (!co || !co.nameChangeRequest || co.nameChangeRequest.status !== 'PENDIENTE') return false;

        let officialName = '';
        if (isApproved) {
            const inputEl = overrideOfficialName !== null ? null : document.getElementById('coord-new-co-name-' + cid);
            officialName = overrideOfficialName !== null
                ? String(overrideOfficialName)
                : (inputEl ? this.cleanInput(inputEl.value) : (co.nameChangeRequest.proposedName || ''));
            if (!officialName || officialName === 'Propuesta en Documento Drive') {
                this.notify("Debes escribir la nueva denominación social oficial para la empresa.", "warning");
                return false;
            }
            if (ui.hasForbiddenWords && ui.hasForbiddenWords(officialName, 'Registro Mercantil (Nombre Oficial)', inputEl)) return false;
            if (!skipConfirm && typeof this.confirmAction === 'function') {
                this.confirmAction(
                    '🏛️ Confirmar Cambio de Nombre',
                    `¿Confirmas renombrar oficialmente "${co.name}" a "${officialName}"?`,
                    () => this.resolveNameChangeRequest(cid, true, customReason, true, officialName),
                    'Sí, registrar nombre'
                );
                return false;
            }
        }

        if (this.acquireActionLock && !this.acquireActionLock('resolve-name-' + cid, 1500)) return false;
        const oldName = co.name;
        const res = await state.executeAction('RESOLVE_NAME_CHANGE', {
            coId: cid,
            approved: Boolean(isApproved),
            officialName,
            reason: customReason
        });
        if (res && res.ok) {
            if (isApproved) {
                this.notify(`La empresa ${oldName} ahora se llama ${officialName}.`, "success");
            } else {
                this.notify(`Solicitud de renombramiento denegada.`, "warning");
            }
            this.render();
            return true;
        }
        this.notify(`❌ ${res?.error || 'No se pudo resolver el cambio de nombre en el servidor.'}`, "error");
        return false;
    },

    modalAEEFine(cid, evalCtx = null) {
        const co = state.data.companies[cid];
        if (!co) return;
        this._pendingSanctionEvalCtx = (evalCtx && evalCtx.subject && evalCtx.critId) ? evalCtx : null;
        const agency = REGULATORY_AGENCIES[state.user.role] || "Agencia Reguladora Central";
        let suggestedFineAmt = -10;
        let effectiveDelayBannerHtml = '';
        if (this._pendingSanctionEvalCtx && typeof gamification !== 'undefined' && typeof gamification.computeEffectiveDelayMs === 'function') {
            const docKeyCtx = this._pendingSanctionEvalCtx.docKey || null;
            const dlDef = (docKeyCtx && typeof DELIVERABLES_DEF !== 'undefined')
                ? DELIVERABLES_DEF.find(d => d && d.key === docKeyCtx)
                : null;
            const dlTs = dlDef && typeof this.getDeliverableDeadlineTs === 'function' ? this.getDeliverableDeadlineTs(dlDef) : 0;
            const docCtx = docKeyCtx ? co.deliverables?.[docKeyCtx] : null;
            const isLegacyDeliveredStr = (typeof docCtx === 'string' && docCtx.trim() !== '');
            const docStUpper = (docCtx && typeof docCtx === 'object') ? String(docCtx.status || '').toUpperCase() : '';
            const isDeliveredDoc = isLegacyDeliveredStr || ['DELIVERED_TO_TEACHER', 'EVALUATED', 'GRADED', 'APPROVED'].includes(docStUpper);
            const rawDocTs = (isDeliveredDoc && docCtx && typeof docCtx === 'object')
                ? (docCtx.firstDeliveredAt || docCtx.deliveredAt || docCtx.updatedAt)
                : null;
            const endTs = rawDocTs
                ? (typeof gamification._parseSafeTsMs === 'function' ? gamification._parseSafeTsMs(rawDocTs) : Date.parse(rawDocTs))
                : Date.now();
            if (Number.isFinite(dlTs) && dlTs > 0 && dlTs < 9000000000000 && Number.isFinite(endTs) && endTs > dlTs) {
                const effMs = gamification.computeEffectiveDelayMs(dlTs, endTs);
                const effHours = effMs / 3600000;
                const effLbl = gamification.formatEffectiveDelayLabel(effMs);
                suggestedFineAmt = effHours <= 24 ? -10 : (effHours <= 168 ? -100 : -200);
                effectiveDelayBannerHtml = `
                <div class="bg-cyan-950/40 border border-mars-cyan/50 p-2.5 text-xs font-mono text-cyan-200 rounded">
                    ⏱️ Retraso efectivo calculado: <strong class="text-white">${this.escapeHTML(effLbl)}</strong> <span class="text-slate-300">(fines de semana = 24 h)</span> · Tramo sugerido: <strong class="text-amber-300">${suggestedFineAmt} €v</strong>
                </div>`;
            }
        }
        const evalBannerHtml = this._pendingSanctionEvalCtx ? `
            <div class="bg-amber-950/50 border border-amber-500/60 p-2.5 text-xs font-mono text-amber-200 rounded">
                📝 Entregable vinculado: <strong class="text-white">${this.escapeHTML(this._pendingSanctionEvalCtx.subject)} · ${this.escapeHTML(this._pendingSanctionEvalCtx.critName || this._pendingSanctionEvalCtx.critId)}</strong>
            </div>${effectiveDelayBannerHtml}` : '';
        const gradePenaltyHtml = this._pendingSanctionEvalCtx ? `
            <div>
                <label for="aee-grade-penalty" class="text-xs text-mars-magenta uppercase font-bold block mb-1">Penalización en la Nota del Entregable</label>
                <select id="aee-grade-penalty" class="min-h-[44px] w-full bg-slate-900 border border-mars-magenta/50 p-2.5 text-xs text-white uppercase outline-none focus:border-mars-magenta">
                    <option value="0">0,00 pt (Sin penalización en nota · solo multa €v)</option>
                    <option value="-0.25">-0,25 pt en la nota del entregable</option>
                    <option value="-0.5">-0,50 pt en la nota del entregable</option>
                    <option value="-1">-1,00 pt en la nota del entregable</option>
                </select>
            </div>` : '';
        const html = `
            <div class="space-y-4">
                <div class="bg-mars-magenta/10 border border-mars-magenta p-3 text-center mb-2">
                    <p class="text-xs text-mars-magenta uppercase font-bold tracking-widest">Organismo Sancionador Competente</p>
                    <p class="text-white font-bold text-xs uppercase mt-1">${this.escapeHTML(agency)}</p>
                </div>
                ${evalBannerHtml}
                <div>
                    <label for="aee-article" class="text-xs text-mars-magenta uppercase font-bold block mb-1">Infracción Tipificada</label>
                    <select id="aee-article" class="min-h-[44px] w-full bg-slate-900 border border-mars-magenta/50 p-2.5 text-xs text-white uppercase outline-none focus:border-mars-magenta">
                        <option value="Art. 12: Incumplimiento de cronograma y plazos oficiales de entrega" ${this._pendingSanctionEvalCtx ? 'selected' : ''}>Art. 12: Incumplimiento de Plazos (&lt;24h, 24h-7d, &gt;7d)</option>
                        <option value="Art. 12-B: Documento de Google Drive inaccesible o sin permisos de lectura del centro">Art. 12-B: Documento Drive Inaccesible / Sin Permisos</option>
                        <option value="Art. 09: Uso de lenguaje no profesional o vulneración del filtro léxico">Art. 09: Filtro Léxico y Tono Formal</option>
                        <option value="Art. 18: Inconsistencia o falta de justificación en la memoria técnica">Art. 18: Defecto en Memoria Técnica</option>
                        <option value="Art. 24: Anomalía en balance o trazabilidad contable">Art. 24: Anomalía Contable</option>
                        <option value="Art. 31: Falta de rigor en protocolos de seguridad técnica y de vuelo">Art. 31: Seguridad Técnica y de Vuelo</option>
                    </select>
                </div>
                <div>
                    <label for="aee-reason" class="text-xs text-mars-magenta uppercase font-bold block mb-1">Dictamen del Inspector</label>
                    <textarea id="aee-reason" class="w-full bg-slate-900 border border-mars-magenta/50 p-2.5 text-base sm:text-xs text-white h-20 outline-none focus:border-mars-magenta" placeholder="Describa el motivo específico de la sanción..."></textarea>
                </div>
                <div>
                    <label for="aee-amount" class="text-xs text-mars-magenta uppercase font-bold block mb-1">Cuantía de la Multa (€v)</label>
                    <select id="aee-amount" class="min-h-[44px] w-full bg-slate-900 border border-mars-magenta/50 p-2.5 text-xs text-white uppercase outline-none focus:border-mars-magenta">
                        <option value="-10" ${suggestedFineAmt === -10 ? 'selected' : ''}>-10 €v (Leve // Retraso &le; 24h / Advertencia)</option>
                        <option value="-100" ${suggestedFineAmt === -100 ? 'selected' : ''}>-100 €v (Moderada // Retraso 24h–7d / Falta de rigor)</option>
                        <option value="-200" ${suggestedFineAmt === -200 ? 'selected' : ''}>-200 €v (Grave // Retraso &gt; 7d / Sin entrega &gt; 7d)</option>
                    </select>
                </div>
                ${gradePenaltyHtml}
            </div>
        `;
        const actions = `<button type="button" onclick="ui.submitAEEFine('${this.escapeJsArg(cid)}')" class="min-h-[44px] bg-red-800 text-white px-6 py-2 text-xs font-black uppercase tracking-widest hover:bg-red-700 transition-all border border-red-500 shadow-[0_0_10px_red]">Tramitar Expediente</button>`;
        this.showModal(`EXPEDIENTE DISCIPLINARIO: ${this.escapeHTML(co.name)}`, html, actions);
    },

    async submitAEEFine(cid) {
        const elArticle = document.getElementById('aee-article');
        const elReason = document.getElementById('aee-reason');
        const elAmount = document.getElementById('aee-amount');
        const elPenalty = document.getElementById('aee-grade-penalty');
        if (!elArticle || !elReason || !elAmount) return;

        const article = elArticle.value;
        const reason = this.cleanInput(elReason.value);
        const amount = parseFloat(elAmount.value);
        const rawPen = elPenalty ? parseFloat(elPenalty.value) : 0;
        const gradePenalty = [-0.25, -0.5, -1].includes(rawPen) ? rawPen : 0;
        if (!reason) return this.notify("El dictamen del inspector es obligatorio.", "warning");

        const co = state.data.companies[cid];
        if (!co) return;
        if (this.acquireActionLock && !this.acquireActionLock('aee-fine-' + cid, 1500)) return;

        const evalCtx = this._pendingSanctionEvalCtx || null;
        const res = await state.executeAction('ISSUE_SANCTION', {
            coId: cid,
            article,
            reason,
            amount,
            gradePenalty,
            subject: evalCtx?.subject || null,
            critId: evalCtx?.critId || null,
            critName: evalCtx?.critName || null
        });
        if (res && res.ok) {
            this._pendingSanctionEvalCtx = null;
            const penNotif = gradePenalty < 0 ? ` y ${gradePenalty.toFixed(2).replace('.', ',')} pt en ${evalCtx?.subject || 'entregable'}` : '';
            this.closeModal();
            this.notify(`⚖️ Sanción registrada (${amount} €v${penNotif}) para ${co.name} y notificada a todo el equipo.`, "warning");
            this.render();
            if (typeof this._syncRubricGraderDirectScoreFromState === 'function') {
                this._syncRubricGraderDirectScoreFromState(cid, evalCtx?.subject || null, evalCtx?.critId || null);
            }
            if (typeof this.renderRubricGraderOverlay === 'function' && this._rubricGraderState) {
                this.renderRubricGraderOverlay();
            }
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo registrar la sanción en el servidor.'}`, "error");
        }
    },

    modalRequestSanctionWithdrawal(cid, sanctionId) {
        const co = state.data.companies?.[cid];
        const s = (co?.sanctions || []).find(x => x && String(x.id) === String(sanctionId));
        if (!co || !s || s.revoked) return;
        const html = `
            <div class="space-y-3 text-xs font-mono">
                <div class="p-3 bg-slate-900 border border-slate-700 rounded space-y-1">
                    <div class="text-white font-bold">${this.escapeHTML(co.name)} · ${Number(s.amount || 0)} €v ${Number(s.gradePenalty || 0) < 0 ? `(${Number(s.gradePenalty).toFixed(2).replace('.', ',')} pt)` : ''}</div>
                    <div class="text-slate-400">${this.escapeHTML(s.article || '')}</div>
                    <div class="text-slate-300">${this.escapeHTML(s.reason || '')}</div>
                </div>
                <div>
                    <label for="sanc-withdraw-reason" class="text-xs text-amber-300 uppercase font-bold block mb-1">Justificación para Coordinación (Texto libre)</label>
                    <textarea id="sanc-withdraw-reason" class="w-full bg-slate-900 border border-amber-500/50 p-2.5 text-base sm:text-xs text-white h-24 outline-none focus:border-amber-400" placeholder="Explica por qué solicitas retirar esta sanción..."></textarea>
                </div>
            </div>`;
        const actions = `<button type="button" onclick="ui.confirmRequestSanctionWithdrawal('${this.escapeJsArg(cid)}', '${this.escapeJsArg(sanctionId)}')" class="min-h-[44px] bg-amber-400 text-black px-5 py-2 text-xs font-black uppercase rounded hover:bg-white inline-flex items-center gap-1">${marsIcon('inbox', 'w-4 h-4 shrink-0')}<span>Enviar Solicitud a Coordinación</span></button>`;
        this.showModal(`Solicitar Retirada de Sanción`, html, actions);
    },

    async confirmRequestSanctionWithdrawal(cid, sanctionId) {
        const elReason = document.getElementById('sanc-withdraw-reason');
        const reason = elReason ? this.cleanInput(elReason.value) : '';
        if (!reason) return this.notify("Escribe un motivo para solicitar la retirada a Coordinación.", "warning");
        const co = state.data.companies?.[cid];
        const s = (co?.sanctions || []).find(x => x && String(x.id) === String(sanctionId));
        if (!co || !s || s.revoked) return;
        if (this.acquireActionLock && !this.acquireActionLock('req-sanc-wdr-' + sanctionId, 1500)) return;

        const res = await state.executeAction('REQUEST_SANCTION_WITHDRAWAL', {
            coId: cid,
            sanctionId,
            reason
        });
        if (res && res.ok) {
            this.closeModal();
            this.notify("📩 Solicitud de retirada enviada a Coordinación.", "success");
            this.render();
            if (typeof this.renderRubricGraderOverlay === 'function' && this._rubricGraderState) {
                this.renderRubricGraderOverlay();
            }
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo enviar la solicitud de retirada.'}`, "error");
        }
    },

    _recalculateSubjectFinalGrade(co, subject) {
        const subjG = co?.grades?.[subject];
        const cfgSubj = typeof RUBRIC_CONFIG !== 'undefined' ? RUBRIC_CONFIG[subject] : null;
        if (!subjG || !cfgSubj || !Array.isArray(cfgSubj.criteria)) return;
        let wSum = 0, eW = 0;
        cfgSubj.criteria.forEach(c => {
            const v = subjG.scores?.[c.id];
            if (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v))) {
                wSum += Number(v) * Number(c.weight || 0);
                eW += Number(c.weight || 0);
            }
        });
        subjG.final = eW > 0 ? Math.round((wSum + Number.EPSILON) * 100) / 100 : null;
    },

    confirmRevokeSanction(cid, sanctionId) {
        if (!this.checkCoordinatorAccess()) return;
        const co = state.data.companies?.[cid];
        const s = (co?.sanctions || []).find(x => x && String(x.id) === String(sanctionId));
        if (!co || !s || s.revoked) return;
        const refundAmt = Math.abs(Number(s.amount || 0));
        const penPts = Number(s.gradePenalty || 0);
        const msg = `¿Retirar definitivamente esta sanción de ${co.name}?${refundAmt > 0 ? ` Se devolverán +${refundAmt.toFixed(2)} €v en el Ledger.` : ''}${penPts < 0 && s.gradePenaltyApplied ? ` Se restaurarán +${Math.abs(penPts).toFixed(2)} pt en ${s.subject}.` : ''}`;
        this.confirmAction('↩️ Retirar Sanción', msg, () => this.executeRevokeSanction(cid, sanctionId), 'Sí, Retirar Sanción');
    },

    async executeRevokeSanction(cid, sanctionId) {
        if (!this.checkCoordinatorAccess()) return;
        const co = state.data.companies?.[cid];
        const s = (co?.sanctions || []).find(x => x && String(x.id) === String(sanctionId));
        if (!co || !s || s.revoked) return;
        if (this.acquireActionLock && !this.acquireActionLock('revoke-sanc-' + sanctionId, 1500)) return;

        const res = await state.executeAction('REVOKE_SANCTION', {
            coId: cid,
            sanctionId
        });
        if (res && res.ok) {
            this.notify(`✅ Sanción retirada en ${co.name}.`, "success");
            this.render();
            if (typeof this._syncRubricGraderDirectScoreFromState === 'function') {
                this._syncRubricGraderDirectScoreFromState(cid, s?.subject || null, s?.critId || null);
            }
            if (typeof this.renderRubricGraderOverlay === 'function' && this._rubricGraderState) {
                this.renderRubricGraderOverlay();
            }
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo retirar la sanción en el servidor.'}`, "error");
        }
    },

    async rejectSanctionWithdrawal(cid, sanctionId) {
        if (!this.checkCoordinatorAccess()) return;
        const co = state.data.companies?.[cid];
        const s = (co?.sanctions || []).find(x => x && String(x.id) === String(sanctionId));
        if (!co || !s || !s.withdrawalRequest) return;
        if (this.acquireActionLock && !this.acquireActionLock('reject-sanc-wdr-' + sanctionId, 1500)) return;

        const res = await state.executeAction('REJECT_SANCTION_WITHDRAWAL', {
            coId: cid,
            sanctionId
        });
        if (res && res.ok) {
            this.notify("Solicitud de retirada denegada. La sanción se mantiene activa.", "info");
            this.render();
        } else {
            this.notify(`❌ ${res?.error || 'No se pudo denegar la solicitud en el servidor.'}`, "error");
        }
    },

    confirmRevokeContractPenalty(cid, txId) {
        if (!this.checkCoordinatorAccess()) return;
        const co = state.data.companies?.[cid];
        const tx = (co?.ledger || []).find(l => l && String(l.id || l.tx_id) === String(txId));
        if (!co || !tx || Number(tx.delta) >= 0) return;
        const refundAmt = Math.abs(Number(tx.delta));
        const linkedContract = Object.values(co.contracts || {}).find(c =>
            c && (String(c.ledgerTxId || '') === String(txId) || (String(c.status || '').toUpperCase() === 'NO_CUMPLIDO' && ((c.title && String(tx.concept || '').includes(c.title)) || (c.company && String(tx.concept || '').includes(c.company)))))
        );
        const rewardNote = linkedContract && Number(linkedContract.reward || 0) > 0
            ? ` El contrato pasará a CUMPLIDO y se abonará también su recompensa (+${Number(linkedContract.reward).toFixed(2)} €v).`
            : '';
        this.confirmAction(
            '↩️ Anular Penalización de Contrato',
            `¿Devolver +${refundAmt.toFixed(2)} €v a ${co.name} por "${tx.concept}"?${rewardNote}`,
            async () => {
                if (this.acquireActionLock && !this.acquireActionLock('revoke-tx-' + txId, 1500)) return;
                const res = await state.executeAction('REVOKE_CONTRACT_PENALTY', {
                    coId: cid,
                    txId
                });
                if (res && res.ok) {
                    this.notify(`✅ Penalización de contrato anulada (+${refundAmt.toFixed(2)} €v).`, "success");
                    this.render();
                } else {
                    this.notify(`❌ ${res?.error || 'No se pudo anular la penalización en el servidor.'}`, "error");
                }
            },
            'Sí, Devolver €v'
        );
    },

    renderAdminSanctions() {
        if (!this.checkCoordinatorAccess()) return '<div class="p-4 text-xs text-red-300">Acceso restringido a Coordinación.</div>';
        const activeCls = this.currentClassFilter || 'ALL';
        const statusFilter = this.adminSanctionsFilter || 'ALL';
        const companies = Object.entries(state.data.companies || {}).filter(([, co]) => {
            if (!co) return false;
            const isT = Boolean(co.isTestCompany || co.classGroup === 'TEST');
            if (activeCls === 'ALL') return !isT;
            return (co.classGroup || 'A') === activeCls;
        });

        const withdrawalRequests = [];
        const allRows = [];

        companies.forEach(([cid, co]) => {
            (co.sanctions || []).forEach(s => {
                if (!s) return;
                const isRevoked = Boolean(s.revoked);
                const hasPendingReq = Boolean(!isRevoked && s.withdrawalRequest && s.withdrawalRequest.status === 'PENDIENTE');
                if (hasPendingReq) {
                    withdrawalRequests.push({ cid, co, s });
                }
                if (statusFilter === 'ACTIVE' && isRevoked) return;
                if (statusFilter === 'WITHDRAWAL' && !hasPendingReq) return;
                if (statusFilter === 'REVOKED' && !isRevoked) return;
                allRows.push({
                    kind: 'SANCTION',
                    ts: Number(s.updatedAt || 0) || 0,
                    cid,
                    co,
                    s,
                    isRevoked,
                    hasPendingReq
                });
            });

            const ledger = Array.isArray(co.ledger) ? co.ledger : [];
            ledger.forEach(tx => {
                if (!tx || tx.dept !== 'CONTRATO_COMERCIAL' || Number(tx.delta) >= 0) return;
                const txId = String(tx.id || tx.tx_id || '');
                const revId = 'REV-TX-' + txId;
                const isRevoked = ledger.some(r => r && (String(r.id) === revId || String(r.tx_id) === revId));
                if (statusFilter === 'ACTIVE' && isRevoked) return;
                if (statusFilter === 'WITHDRAWAL') return;
                if (statusFilter === 'REVOKED' && !isRevoked) return;
                allRows.push({
                    kind: 'CONTRACT',
                    ts: Number(tx.timestamp || 0) || 0,
                    cid,
                    co,
                    tx,
                    txId,
                    isRevoked,
                    hasPendingReq: false
                });
            });
        });

        allRows.sort((a, b) => b.ts - a.ts);

        const requestsHtml = withdrawalRequests.length > 0 ? `
            <div class="terminal-border bg-amber-950/35 border-2 border-amber-400 p-4 mb-4 space-y-3">
                <h3 class="font-orbitron text-xs sm:text-sm font-black text-amber-300 uppercase flex items-center gap-2">${marsIcon('inbox', 'w-4 h-4 shrink-0')}<span>Solicitudes Docentes de Retirada de Sanción (${withdrawalRequests.length})</span></h3>
                <div class="space-y-2">
                    ${withdrawalRequests.map(({ cid, co, s }) => `
                        <div class="bg-black/60 border border-amber-500/40 p-3 rounded flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs font-mono">
                            <div class="space-y-1">
                                <div class="text-white font-bold">🚀 ${this.escapeHTML(co.name)} (Clase ${this.escapeHTML(co.classGroup || 'A')}) · <span class="text-red-300">${Number(s.amount || 0)} €v</span>${Number(s.gradePenalty || 0) < 0 ? ` · <span class="text-red-300">${Number(s.gradePenalty).toFixed(2).replace('.', ',')} pt (${this.escapeHTML(s.subject || '')})</span>` : ''}</div>
                                <div class="text-slate-400">Sanción original: ${this.escapeHTML(s.article || '')} — ${this.escapeHTML(s.reason || '')}</div>
                                <div class="text-amber-200">Solicita <strong class="text-white">${this.escapeHTML(s.withdrawalRequest?.requestedBy || 'DOCENTE')}</strong>: "${this.escapeHTML(s.withdrawalRequest?.reason || '')}"</div>
                            </div>
                            <div class="flex flex-wrap gap-2 shrink-0">
                                <button type="button" onclick="ui.confirmRevokeSanction('${this.escapeJsArg(cid)}', '${this.escapeJsArg(s.id)}')" class="min-h-[44px] px-3 py-1.5 bg-mars-green text-black font-black uppercase rounded hover:bg-white inline-flex items-center gap-1">${marsIcon('check-circle', 'w-4 h-4 shrink-0')}<span>Aprobar Retirada</span></button>
                                <button type="button" onclick="ui.rejectSanctionWithdrawal('${this.escapeJsArg(cid)}', '${this.escapeJsArg(s.id)}')" class="min-h-[44px] px-3 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 font-bold uppercase rounded hover:bg-red-950/70 inline-flex items-center gap-1">${marsIcon('shield-alert', 'w-4 h-4 shrink-0')}<span>Mantener</span></button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>` : '';

        const filterPills = [
            { id: 'ALL', label: 'Todas' },
            { id: 'ACTIVE', label: 'Activas' },
            { id: 'WITHDRAWAL', label: `Solicitudes (${withdrawalRequests.length})` },
            { id: 'REVOKED', label: 'Retiradas' }
        ].map(f => `
            <button type="button" onclick="ui.adminSanctionsFilter = '${f.id}'; ui.render();" class="shrink-0 whitespace-nowrap min-h-[44px] px-3 py-1 text-xs font-mono font-bold uppercase border rounded transition-colors ${statusFilter === f.id ? 'bg-mars-magenta text-white border-mars-magenta/60' : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'}">${f.label}</button>
        `).join('');

        const tableRowsHtml = allRows.map(row => {
            if (row.kind === 'SANCTION') {
                const { cid, co, s, isRevoked, hasPendingReq } = row;
                const penPts = Number(s.gradePenalty || 0);
                const statusBadge = isRevoked
                    ? `<span class="px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">RETIRADA</span>`
                    : (hasPendingReq
                        ? `<span class="px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-500/60">SOLICITUD</span>`
                        : `<span class="px-2 py-0.5 rounded bg-red-950/80 text-red-300 border border-mars-magenta/60">ACTIVA</span>`);
                return `
                    <tr class="border-b border-slate-800/80 ${isRevoked ? 'opacity-60' : 'hover:bg-slate-900/50'}">
                        <td class="p-2.5 sticky left-0 bg-slate-950 z-10"><div class="font-bold text-white">${this.escapeHTML(co.name)}</div><div class="text-[10px] text-mars-cyan">Clase ${this.escapeHTML(co.classGroup || 'A')}</div></td>
                        <td class="p-2.5 text-slate-300 whitespace-nowrap">${this.escapeHTML(s.date || '')}</td>
                        <td class="p-2.5"><div class="text-red-300 font-bold">${this.escapeHTML(s.agency || 'AEE')}</div><div class="text-[11px] text-slate-400">${this.escapeHTML(s.article || '')}</div></td>
                        <td class="p-2.5 text-slate-200 max-w-xs break-words">${this.escapeHTML(s.reason || '')}${s.subject ? `<div class="text-[10px] text-amber-300 mt-0.5">📝 ${this.escapeHTML(s.subject)} · ${this.escapeHTML(s.critName || s.critId || '')}</div>` : ''}</td>
                        <td class="p-2.5 font-mono font-bold whitespace-nowrap"><span class="text-red-300">${Number(s.amount || 0)} €v</span>${penPts < 0 ? `<div class="text-[11px] text-amber-300">${penPts.toFixed(2).replace('.', ',')} pt</div>` : ''}</td>
                        <td class="p-2.5 text-[10px] font-mono">${statusBadge}</td>
                        <td class="p-2.5 text-right whitespace-nowrap">
                            ${!isRevoked ? `<button type="button" onclick="ui.confirmRevokeSanction('${this.escapeJsArg(cid)}', '${this.escapeJsArg(s.id)}')" class="min-h-[44px] px-2.5 py-1 bg-emerald-950/80 border border-emerald-400/70 text-emerald-200 hover:bg-emerald-400 hover:text-black rounded text-[11px] font-bold uppercase">↩️ Retirar</button>` : `<span class="text-[10px] text-slate-400">${this.escapeHTML(s.revokedBy || 'COORD')}</span>`}
                        </td>
                    </tr>`;
            }
            const { cid, co, tx, txId, isRevoked } = row;
            return `
                <tr class="border-b border-slate-800/80 ${isRevoked ? 'opacity-60' : 'hover:bg-slate-900/50'}">
                    <td class="p-2.5 sticky left-0 bg-slate-950 z-10"><div class="font-bold text-white">${this.escapeHTML(co.name)}</div><div class="text-[10px] text-mars-cyan">Clase ${this.escapeHTML(co.classGroup || 'A')}</div></td>
                    <td class="p-2.5 text-slate-300 whitespace-nowrap">${this.escapeHTML(tx.date || '')}</td>
                    <td class="p-2.5"><div class="text-amber-300 font-bold">CONTRATO</div><div class="text-[11px] text-slate-400">Penalización comercial</div></td>
                    <td class="p-2.5 text-slate-200 max-w-xs break-words">${this.escapeHTML(tx.concept || '')}</td>
                    <td class="p-2.5 font-mono font-bold text-red-300 whitespace-nowrap">${Number(tx.delta || 0).toFixed(2)} €v</td>
                    <td class="p-2.5 text-[10px] font-mono">${isRevoked ? '<span class="px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">ANULADA</span>' : '<span class="px-2 py-0.5 rounded bg-red-950/80 text-red-300 border border-mars-magenta/60">ACTIVA</span>'}</td>
                    <td class="p-2.5 text-right whitespace-nowrap">
                        ${!isRevoked && txId ? `<button type="button" onclick="ui.confirmRevokeContractPenalty('${this.escapeJsArg(cid)}', '${this.escapeJsArg(txId)}')" class="min-h-[44px] px-2.5 py-1 bg-emerald-950/80 border border-emerald-400/70 text-emerald-200 hover:bg-emerald-400 hover:text-black rounded text-[11px] font-bold uppercase">↩️ Anular</button>` : ''}
                    </td>
                </tr>`;
        }).join('') || `<tr><td colspan="7" class="p-6 text-center text-slate-400 italic">No hay sanciones registradas para el filtro actual.</td></tr>`;

        const sanctionCompanyOpts = [...companies]
            .sort((a, b) => String(a[1].classGroup || 'A').localeCompare(String(b[1].classGroup || 'A')) || String(a[1].name || '').localeCompare(String(b[1].name || '')))
            .map(([cid, co]) => `<option value="${this.escapeAttr(cid)}">[${this.escapeHTML(co.classGroup || 'A')}] ${this.escapeHTML(co.name || cid)}</option>`)
            .join('');

        const isCoordSanc = Boolean(this.isCoordinatorSession && this.isCoordinatorSession());
        const autoLateOn = Boolean(state.data?.config?.autoLateSanctions);
        const autoLateBarHtml = isCoordSanc ? `
                <div class="bg-slate-950/90 border border-mars-cyan/40 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded">
                    <div class="space-y-0.5 min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="text-xs font-mono font-bold uppercase text-mars-cyan inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('bot', 'w-4 h-4 shrink-0') : ''}<span>Sanciones Automáticas Art. 12</span></span>
                            <span class="px-2 py-0.5 text-[10px] font-mono font-black uppercase rounded border ${autoLateOn ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/60' : 'bg-slate-900 text-slate-300 border-slate-600'}">${autoLateOn ? 'ACTIVADAS' : 'PAUSADAS'}</span>
                        </div>
                        <p class="text-[11px] text-slate-300 font-sans">Al entregar tarde: &le;24h (-10 €v) · 24h–7d (-100 €v) · &gt;7d (-200 €v). Sin entregar: solo -200 €v tras &gt;7d efectivos (fines de semana = 24h).</p>
                    </div>
                    <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                        <button type="button" onclick="ui.toggleAutoLateSanctions()" class="min-h-[44px] px-3.5 py-2 text-xs font-black uppercase rounded border transition-colors ${autoLateOn ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200 hover:bg-emerald-900 hover:text-white' : 'bg-slate-900 border-slate-500 text-slate-200 hover:border-mars-cyan hover:text-mars-cyan'}">${autoLateOn ? '⏸️ Pausar Automático' : '▶️ Activar Automático'}</button>
                        <button type="button" onclick="ui.openRetroactiveLateSanctionsModal()" class="min-h-[44px] px-3.5 py-2 bg-mars-cyan text-black hover:bg-white text-xs font-black uppercase rounded transition-colors inline-flex items-center justify-center gap-1">${marsIcon('search', 'w-4 h-4 shrink-0')}<span>Escáner Retroactivo (Plazos)</span></button>
                    </div>
                </div>` : '';

        return `
            <div class="terminal-border bg-mars-card p-4 sm:p-5 space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-mars-border pb-3">
                    <div>
                        <h2 class="font-orbitron text-base sm:text-lg font-black text-red-300 uppercase flex items-center gap-2">${marsIcon('scale', 'w-4 h-4 shrink-0')}<span>Registro Central de Sanciones</span></h2>
                        <p class="text-xs text-slate-300">Expedientes AEE, sanciones de evaluación y penalizaciones de contratos (solo Coordinación puede retirarlas).</p>
                    </div>
                    <div class="flex flex-nowrap overflow-x-auto sm:flex-wrap sm:overflow-visible gap-1.5 pb-1 sm:pb-0">${filterPills}</div>
                </div>
                ${autoLateBarHtml}
                <div class="bg-slate-950/80 border border-mars-magenta/40 p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                    <span class="text-xs font-mono text-red-300 uppercase font-bold inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('zap', 'w-4 h-4 shrink-0') : ''}<span>Emitir sanción directa:</span></span>
                    <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 sm:max-w-lg justify-end">
                        <select id="sanction-quick-co" aria-label="Seleccionar empresa para sanción" class="min-h-[44px] bg-black border border-mars-magenta/60 text-white text-base sm:text-xs px-2.5 py-1.5 font-mono flex-1">
                            <option value="">Selecciona una startup...</option>
                            ${sanctionCompanyOpts}
                        </select>
                        <button type="button" onclick="const sel=document.getElementById('sanction-quick-co'); if(sel && sel.value) ui.modalAEEFine(sel.value); else ui.notify('Selecciona primero una empresa.', 'warning');" class="min-h-[44px] px-3.5 py-2 bg-mars-magenta hover:bg-white hover:text-black text-white font-black uppercase text-xs transition-colors shrink-0">+ Nuevo Expediente Sancionador</button>
                    </div>
                </div>
                ${requestsHtml}
                <div class="overflow-x-auto overflow-y-auto max-h-[65dvh] border border-slate-800 rounded">
                    <table class="w-full text-left text-xs font-sans border-separate border-spacing-0">
                        <thead class="sticky top-0 z-20 bg-slate-950 text-[11px] font-mono uppercase text-slate-300">
                            <tr>
                                <th class="p-2.5 sticky top-0 left-0 bg-slate-950 z-30 border-b border-mars-border">Startup</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Fecha</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Tipo / Artículo</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Motivo / Entregable</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Impacto</th>
                                <th class="p-2.5 sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Estado</th>
                                <th class="p-2.5 text-right sticky top-0 bg-slate-950 z-20 border-b border-mars-border">Acción</th>
                            </tr>
                        </thead>
                        <tbody>${tableRowsHtml}</tbody>
                    </table>
                </div>
            </div>`;
    },

    async toggleAutoLateSanctions() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this.acquireActionLock && !this.acquireActionLock('toggle-auto-late-sanctions', 1500)) return;
        const nextEnabled = !Boolean(state.data?.config?.autoLateSanctions);
        try {
            const headers = this._getCoordAuthHeaders ? this._getCoordAuthHeaders() : { 'Content-Type': 'application/json' };
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/late-sanctions', {
                method: 'POST',
                headers,
                body: JSON.stringify({ op: 'SET_AUTO', enabled: nextEnabled })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.ok) {
                return this.notify('❌ ' + (data.message || data.error || 'No se pudo actualizar el interruptor automático.'), 'error');
            }
            if (!state.data.config) state.data.config = {};
            state.data.config.autoLateSanctions = Boolean(data.autoEnabled);
            await state.fetchFromCloud(true);
            this.render();
            this.notify(nextEnabled ? '✅ Sanciones automáticas Art. 12 ACTIVADAS.' : '⏸️ Sanciones automáticas Art. 12 PAUSADAS.', 'success');
        } catch (_) {
            this.notify('❌ Error de red al actualizar las sanciones automáticas.', 'error');
        }
    },

    async openRetroactiveLateSanctionsModal() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this.acquireActionLock && !this.acquireActionLock('scan-late-sanctions', 1500)) return;
        this.showModal(
            '🔍 Escáner Retroactivo de Plazos (Art. 12)',
            '<div id="retro-late-sanctions-body" class="text-xs font-mono text-mars-cyan p-4 text-center">⏳ Analizando entregables vencidos y entregas tardías...</div>',
            '<div id="retro-late-sanctions-actions" class="flex flex-wrap items-center gap-2"></div>'
        );
        try {
            const headers = this._getCoordAuthHeaders ? this._getCoordAuthHeaders() : { 'Content-Type': 'application/json' };
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/late-sanctions', {
                method: 'POST',
                headers,
                body: JSON.stringify({ op: 'SCAN' })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.ok) {
                const bodyEl = document.getElementById('retro-late-sanctions-body');
                if (bodyEl) bodyEl.innerHTML = `<div class="p-3 bg-red-950/60 border border-red-500 text-red-200 rounded font-sans">❌ ${this.escapeHTML(data.message || data.error || 'No se pudo completar el escaneo.')}</div>`;
                return;
            }
            const candidates = Array.isArray(data.candidates) ? data.candidates : [];
            const selectedIds = new Set(candidates.filter(c => c && !c.hasManualArt12).map(c => String(c.sancId)));
            this._retroLateSanctionsState = { candidates, selectedIds, applying: false };
            this.renderRetroactiveLateSanctionsModalBody();
        } catch (_) {
            const bodyEl = document.getElementById('retro-late-sanctions-body');
            if (bodyEl) bodyEl.innerHTML = `<div class="p-3 bg-red-950/60 border border-red-500 text-red-200 rounded font-sans">❌ Error de red al escanear plazos vencidos.</div>`;
        }
    },

    toggleRetroLateSanctionItem(sancId, checked) {
        const st = this._retroLateSanctionsState;
        if (!st || !st.selectedIds) return;
        const key = String(sancId || '');
        if (checked) st.selectedIds.add(key);
        else st.selectedIds.delete(key);
        this.renderRetroactiveLateSanctionsModalBody();
    },

    selectRetroLateSanctionsPreset(mode) {
        const st = this._retroLateSanctionsState;
        if (!st || !Array.isArray(st.candidates)) return;
        if (mode === 'ALL') {
            st.selectedIds = new Set(st.candidates.map(c => String(c.sancId)));
        } else if (mode === 'NONE') {
            st.selectedIds = new Set();
        } else {
            st.selectedIds = new Set(st.candidates.filter(c => !c.hasManualArt12).map(c => String(c.sancId)));
        }
        this.renderRetroactiveLateSanctionsModalBody();
    },

    renderRetroactiveLateSanctionsModalBody() {
        const st = this._retroLateSanctionsState;
        const bodyEl = document.getElementById('retro-late-sanctions-body');
        const actionsEl = document.getElementById('retro-late-sanctions-actions');
        if (!bodyEl || !st) return;

        const cands = Array.isArray(st.candidates) ? st.candidates : [];
        if (cands.length === 0) {
            bodyEl.innerHTML = `<div class="p-4 bg-emerald-950/50 border border-emerald-500/60 text-emerald-200 rounded font-sans text-center">🟢 No hay entregables pendientes de sanción automática Art. 12 en este momento.</div>`;
            if (actionsEl) actionsEl.innerHTML = '';
            return;
        }

        const selCount = st.selectedIds ? st.selectedIds.size : 0;
        const lateCount = cands.filter(c => c.mode === 'DELIVERED_LATE').length;
        const missingCount = cands.filter(c => c.mode === 'MISSING_OVER_7D').length;
        const manualWarnCount = cands.filter(c => c.hasManualArt12).length;

        const rowsHtml = cands.map(c => {
            const checked = st.selectedIds.has(String(c.sancId));
            const modeLbl = c.mode === 'MISSING_OVER_7D' ? 'Sin entregar (>7d)' : 'Entrega tardía';
            const modeCls = c.mode === 'MISSING_OVER_7D' ? 'text-red-300 bg-red-950/60 border-red-500/50' : 'text-amber-300 bg-amber-950/50 border-amber-500/50';
            return `
                <tr class="border-b border-slate-800 hover:bg-slate-900/60">
                    <td class="p-2">
                        <label class="mars-checkbox-label flex items-center gap-2 cursor-pointer min-h-[44px]">
                            <input type="checkbox" class="mars-touch-input" ${checked ? 'checked' : ''} onchange="ui.toggleRetroLateSanctionItem('${this.escapeJsArg(c.sancId)}', this.checked)">
                            <span class="mars-checkbox-visual shrink-0"></span>
                            <span class="min-w-0 font-sans">
                                <strong class="text-white block text-xs">${this.escapeHTML(c.companyName || c.cid)}</strong>
                                <span class="text-[10px] font-mono text-slate-400">Clase ${this.escapeHTML(c.classGroup || 'A')}</span>
                            </span>
                        </label>
                    </td>
                    <td class="p-2 text-xs text-slate-200">
                        <div class="font-bold">${this.escapeHTML(c.docLabel || c.docKey)}</div>
                        <div class="text-[10px] font-mono text-slate-400">${this.escapeHTML(c.subject || '')} · F-${this.escapeHTML(c.phase || 'I')}</div>
                    </td>
                    <td class="p-2 text-xs font-mono">
                        <span class="inline-block px-1.5 py-0.5 text-[10px] rounded border ${modeCls}">${modeLbl}</span>
                        <div class="text-slate-200 mt-0.5">+${this.escapeHTML(c.delayLabel || '')}</div>
                        ${c.hasManualArt12 ? `<div class="text-[10px] text-amber-300 font-bold mt-0.5">⚠️ Ya tiene Art. 12 manual</div>` : ''}
                    </td>
                    <td class="p-2 text-right font-mono font-black text-red-300 whitespace-nowrap">${Number(c.amount || 0)} €v</td>
                </tr>`;
        }).join('');

        bodyEl.innerHTML = `
            <div class="space-y-3 text-left font-sans text-xs">
                <div class="bg-slate-950 border border-slate-700 p-2.5 rounded flex flex-wrap items-center justify-between gap-2">
                    <span class="text-slate-200">Detectados: <strong class="text-white">${cands.length}</strong> (${lateCount} tardíos · ${missingCount} sin entregar &gt;7d${manualWarnCount > 0 ? ` · <span class="text-amber-300">${manualWarnCount} con Art. 12 previo</span>` : ''})</span>
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" onclick="ui.selectRetroLateSanctionsPreset('NEW_ONLY')" class="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-[11px] font-bold rounded">Solo nuevos</button>
                        <button type="button" onclick="ui.selectRetroLateSanctionsPreset('ALL')" class="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:border-white text-[11px] font-bold rounded">Todos</button>
                        <button type="button" onclick="ui.selectRetroLateSanctionsPreset('NONE')" class="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 bg-slate-900 border border-slate-600 text-slate-200 hover:border-white text-[11px] font-bold rounded">Ninguno</button>
                    </div>
                </div>
                <div class="overflow-x-auto overflow-y-auto max-h-80 border border-slate-800 rounded">
                    <table class="w-full text-left border-separate border-spacing-0">
                        <thead class="sticky top-0 z-10 bg-slate-950 text-[10px] font-mono uppercase text-slate-300">
                            <tr>
                                <th class="p-2 border-b border-slate-700">Startup</th>
                                <th class="p-2 border-b border-slate-700">Entregable</th>
                                <th class="p-2 border-b border-slate-700">Retraso efectivo</th>
                                <th class="p-2 text-right border-b border-slate-700">Multa</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            </div>`;

        if (actionsEl) {
            actionsEl.innerHTML = `<button type="button" ${selCount === 0 || st.applying ? 'disabled' : ''} onclick="ui.applyRetroactiveLateSanctions()" class="min-h-[44px] px-4 py-2 bg-red-700 hover:bg-white hover:text-red-700 border border-red-500 text-white disabled:opacity-50 disabled:cursor-not-allowed text-xs font-black uppercase rounded transition-colors inline-flex items-center gap-1">${st.applying ? `${marsIcon('clock', 'w-4 h-4 shrink-0')}<span>Aplicando...</span>` : `${marsIcon('scale', 'w-4 h-4 shrink-0')}<span>Aplicar sanciones seleccionadas (${selCount})</span>`}</button>`;
        }
    },

    async applyRetroactiveLateSanctions() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const st = this._retroLateSanctionsState;
        if (!st || st.applying || !st.selectedIds || st.selectedIds.size === 0) return;
        if (this.acquireActionLock && !this.acquireActionLock('apply-retro-late-sanctions', 3000)) return;
        const items = (st.candidates || [])
            .filter(c => c && st.selectedIds.has(String(c.sancId)))
            .map(c => ({ cid: c.cid, docKey: c.docKey }));
        if (items.length === 0) return;

        st.applying = true;
        this.renderRetroactiveLateSanctionsModalBody();
        try {
            const headers = this._getCoordAuthHeaders ? this._getCoordAuthHeaders() : { 'Content-Type': 'application/json' };
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/late-sanctions', {
                method: 'POST',
                headers,
                body: JSON.stringify({ op: 'APPLY_RETROACTIVE', items })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.ok) {
                st.applying = false;
                this.renderRetroactiveLateSanctionsModalBody();
                return this.notify('❌ ' + (data.message || data.error || 'No se pudieron aplicar las sanciones.'), 'error');
            }
            this._retroLateSanctionsState = null;
            this.closeModal();
            await state.fetchFromCloud(true);
            this.render();
            this.notify(`✅ Sanciones aplicadas: ${Number(data.appliedCount || 0)} (omitidas: ${Number(data.skippedCount || 0)}).`, 'success');
        } catch (_) {
            st.applying = false;
            this.renderRetroactiveLateSanctionsModalBody();
            this.notify('❌ Error de red al aplicar las sanciones retroactivas.', 'error');
        }
    },

    getRoleMetadata(role) {
        const map = {
            'CEO': {
                name: 'DIRECCIÓN GENERAL // CEO',
                dept: 'DIRECCIÓN EJECUTIVA & RELACIONES INSTITUCIONALES',
                badge: 'MANDO SUPREMO',
                color: 'text-mars-yellow',
                border: 'border-mars-yellow',
                bgBadge: 'bg-mars-yellow/20',
                hex: '#ffb703'
            },
            'TECNICO': {
                name: 'DIRECCIÓN TÉCNICA // INGENIERÍA',
                dept: 'DESARROLLO AEROESPACIAL & PROPULSIÓN',
                badge: 'I+D / B.O.M.',
                color: 'text-mars-cyan',
                border: 'border-mars-cyan',
                bgBadge: 'bg-mars-cyan/20',
                hex: '#00f0ff'
            },
            'FINANZAS': {
                name: 'DIRECCIÓN FINANCIERA // CFO',
                dept: 'TESORERÍA, BALANCE & PATROCINIOS',
                badge: 'AUDITORÍA & FISCALIDAD',
                color: 'text-mars-green',
                border: 'border-mars-green',
                bgBadge: 'bg-mars-green/20',
                hex: '#00ff66'
            },
            'MARKETING': {
                name: 'DIRECCIÓN MARKETING // CMO',
                dept: 'IDENTIDAD CORPORATIVA & COMUNICACIÓN',
                badge: 'COMUNICACIÓN & BRANDING',
                color: 'text-mars-magenta',
                border: 'border-mars-magenta',
                bgBadge: 'bg-mars-magenta/20',
                hex: '#ff0055'
            },
            'OPERACIONES_IA': {
                name: 'OPERACIONES & IA // COO',
                dept: 'CADENA DE SUMINISTRO & TELEMETRÍA I.A.',
                badge: 'LOGÍSTICA & ALGORITMOS',
                color: 'text-cyan-300',
                border: 'border-slate-700',
                bgBadge: 'bg-mars-cyan/20',
                hex: '#60a5fa'
            },
            'AUXILIAR': {
                name: 'OBSERVADOR // AUXILIAR',
                dept: 'SOPORTE OPERATIVO MULTIDISCIPLINAR',
                badge: 'CONTROL DE CALIDAD',
                color: 'text-mars-pink-soft',
                border: 'border-mars-pink/60',
                bgBadge: 'bg-mars-pink/20',
                hex: '#c084fc'
            }
        };
        return map[role] || {
            name: role,
            dept: 'OPERACIONES GENERALES',
            badge: 'TRIPULACIÓN',
            color: 'text-mars-cyan',
            border: 'border-mars-cyan',
            bgBadge: 'bg-mars-cyan/20',
            hex: '#00f0ff'
        };
    },

    checkCoordinatorAccess() {
        const cu = (typeof currentUser !== 'undefined' ? currentUser : null) || state.currentUser || state.user;
        if (!cu) return false;
        const r = String(cu.role || '').toLowerCase();
        const isCoord = Boolean(cu.admin && (cu.isCoordinator || r === 'coordinador' || r.startsWith('coord')));
        if (!isCoord) {
            if (typeof ui !== 'undefined' && ui.notify) {
                ui.notify("ACCESO DENEGADO // Requiere privilegios de Coordinador.", "error");
            }
            return false;
        }
        return true;
    },

    renderCredentialCardHTML(co, role, code, pin) {
        const meta = this.getRoleMetadata(role);
        const deptName = (role === 'AUXILIAR' && co.auxRoleDept) ? `DPTO: ${co.auxRoleDept}` : meta.dept;
        const matricula = `${code}-${role}`;
        const slogan = co.slogan || "ADVANCED AEROSPACE MISSION 2026";

        // Generación dinámica de código de barras cyberpunk en SVG a partir de la matrícula
        const generateDynamicBarcode = (idStr) => {
            const seed = String(idStr || 'AEE-0000');
            let bars = '';
            let x = 4;
            for (let i = 0; i < seed.length; i++) {
                const c = seed.charCodeAt(i);
                const w1 = ((c * 3) % 4) + 1.2;
                const gap1 = ((c * 2) % 3) + 1.2;
                const w2 = ((c * 5) % 3) + 1.0;
                const gap2 = 1.8;
                bars += `<rect x="${x.toFixed(1)}" y="0" width="${w1.toFixed(1)}" height="32" fill="#FF007F" />`;
                x += w1 + gap1;
                bars += `<rect x="${x.toFixed(1)}" y="0" width="${w2.toFixed(1)}" height="32" fill="#FF007F" />`;
                x += w2 + gap2;
            }
            return `<svg aria-hidden="true" viewBox="0 0 ${Math.max(Math.ceil(x + 4), 160)} 32" class="w-full h-8" preserveAspectRatio="none">${bars}</svg>`;
        };

        const barcodeSvg = generateDynamicBarcode(matricula);

        return `
        <div data-preserve-theme="true" class="credential-card-pair flex flex-col md:flex-row gap-4 justify-center items-center font-mono text-white select-none" style="page-break-inside: avoid; break-inside: avoid;">
            
            <!-- ANVERSO // FRONT CARD -->
            <div class="credential-card relative w-full max-w-[300px] h-[520px] bg-[#07090E] border-2 border-[#1A2333] p-4 flex flex-col justify-between overflow-hidden shadow-[0_0_25px_rgba(0,240,255,0.15)]" style="page-break-inside: avoid; break-inside: avoid;">
                <!-- Trazados de circuito decorativo SVG en esquinas -->
                <svg aria-hidden="true" class="absolute top-0 right-0 w-36 h-36 pointer-events-none opacity-40" viewBox="0 0 100 100">
                    <path d="M 10 0 L 30 20 L 70 20 L 90 40 L 90 90" fill="none" stroke="#1A2333" stroke-width="1.5"/>
                    <path d="M 40 0 L 50 10 L 80 10 L 100 30" fill="none" stroke="#00F0FF" stroke-width="1"/>
                    <circle cx="90" cy="90" r="2.5" fill="#00F0FF"/>
                    <circle cx="100" cy="30" r="2" fill="#FF007F"/>
                </svg>
                <svg aria-hidden="true" class="absolute bottom-0 left-0 w-36 h-36 pointer-events-none opacity-40" viewBox="0 0 100 100">
                    <path d="M 0 60 L 20 80 L 60 80 L 80 100" fill="none" stroke="#1A2333" stroke-width="1.5"/>
                    <circle cx="80" cy="100" r="2.5" fill="#FF007F"/>
                </svg>

                <!-- Cabecera Superior: Matrícula & Clase -->
                <div class="relative z-10 flex justify-between items-center border-b border-[#1A2333] pb-2">
                    <div class="flex items-center gap-1.5">
                        <span class="inline-block w-2 h-2 rounded-full bg-[#00F0FF]"></span>
                        <span class="font-orbitron font-black text-[10px] text-[#00F0FF] tracking-widest uppercase">AEE // ID-CARD</span>
                    </div>
                    <span class="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider">SEC: ${this.escapeHTML(code)}</span>
                </div>

                <!-- Recuadro de Identificación con Avatar Reticular y Bordes Achaflanados -->
                <div class="relative z-10 my-auto flex flex-col items-center">
                    <span class="text-[9px] text-[#00F0FF] tracking-widest uppercase font-mono font-bold mb-1">TACTICAL AVATAR // RETICULAR</span>
                    
                    <!-- Contenedor con borde achaflanado neón magenta (#FF007F) y cian criogénico (#00F0FF) -->
                    <div class="relative w-40 h-44 p-1" style="background: linear-gradient(135deg, #FF007F 0%, #1A2333 45%, #00F0FF 100%); clip-path: polygon(15% 0%, 100% 0%, 100% 85%, 85% 100%, 0% 100%, 0% 15%);">
                        <div class="w-full h-full bg-[#07090E] p-2 flex items-center justify-center relative overflow-hidden" style="clip-path: polygon(15% 0%, 100% 0%, 100% 85%, 85% 100%, 0% 100%, 0% 15%);">
                            <!-- Retícula tech SVG con silueta y ojos brillantes -->
                            <svg aria-hidden="true" viewBox="0 0 160 180" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                                <defs>
                                    <pattern id="reticular-grid-${this.escapeHTML(code)}-${this.escapeHTML(role)}" width="10" height="10" patternUnits="userSpaceOnUse">
                                        <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#1A2333" stroke-width="0.8"/>
                                    </pattern>
                                </defs>
                                <rect width="100%" height="100%" fill="url(#reticular-grid-${this.escapeHTML(code)}-${this.escapeHTML(role)})" />
                                
                                <!-- Silueta humana / tripulante en fondo espacial -->
                                <g fill="#0A0E17" stroke="#FF007F" stroke-width="1.2">
                                    <path d="M 25 175 Q 30 120 55 115 L 65 110 L 95 110 L 105 115 Q 130 120 135 175 Z" />
                                    <path d="M 55 75 Q 52 38 80 35 Q 108 38 105 75 Q 105 105 80 107 Q 55 105 55 75 Z" />
                                    <!-- Visor / ojos brillantes criogénicos -->
                                    <path d="M 66 65 Q 80 63 94 65 Q 92 73 80 74 Q 68 73 66 65 Z" fill="#00F0FF" stroke="#00F0FF" />
                                </g>
                                <circle cx="15" cy="15" r="2" fill="#00F0FF"/>
                                <circle cx="145" cy="15" r="2" fill="#FF007F"/>
                            </svg>
                        </div>
                    </div>
                </div>

                <!-- Bloque de Código de Barras Dinámico con Matrícula -->
                <div class="relative z-10 bg-black/80 border border-[#00F0FF]/60 p-2 my-2">
                    <div class="flex justify-between items-center text-[9px] text-[#00F0FF] font-mono font-bold mb-1">
                        <span>MATRÍCULA: ${this.escapeHTML(matricula)}</span>
                        <span class="text-[#FF007F]">PIN: ${this.escapeHTML(pin)}</span>
                    </div>
                    <div class="w-full bg-[#07090E] p-1 border border-[#1A2333]">
                        ${barcodeSvg}
                    </div>
                </div>

                <!-- Bloque de Nombre y Posición -->
                <div class="relative z-10 border-t border-[#1A2333] pt-2">
                    <h3 class="font-orbitron font-black text-sm text-white uppercase tracking-wider truncate" title="${this.escapeHTML(co.name)}">
                        ${this.escapeHTML(co.name)}
                    </h3>
                    <div class="flex justify-between items-baseline mt-0.5">
                        <span class="text-xs font-bold font-orbitron uppercase text-[#FF007F] tracking-wide">${this.escapeHTML(meta.name)}</span>
                        <span class="text-[9px] bg-mars-yellow text-black px-1.5 py-0.5 font-black uppercase">CLASE ${this.escapeHTML(co.classGroup || 'A')}</span>
                    </div>
                    <p class="text-[9px] text-slate-400 font-mono uppercase truncate mt-0.5">${this.escapeHTML(deptName)}</p>
                </div>
            </div>

            <!-- REVERSO // BACK CARD -->
            <div class="credential-card relative w-full max-w-[300px] h-[520px] bg-[#07090E] border-2 border-[#1A2333] p-4 flex flex-col justify-between overflow-hidden shadow-[0_0_25px_rgba(255,0,127,0.15)]" style="page-break-inside: avoid; break-inside: avoid;">
                <!-- Trazados de circuito superiores -->
                <svg aria-hidden="true" class="absolute top-0 left-0 w-full h-32 pointer-events-none opacity-40" viewBox="0 0 200 80">
                    <path d="M 0 20 L 50 20 L 80 50 L 150 50 L 170 30 L 200 30" fill="none" stroke="#1A2333" stroke-width="1.5"/>
                    <path d="M 30 0 L 40 10 L 70 10 L 90 30 L 140 30" fill="none" stroke="#00F0FF" stroke-width="1"/>
                    <circle cx="80" cy="50" r="2.5" fill="#00F0FF"/>
                    <circle cx="170" cy="30" r="2" fill="#FF007F"/>
                </svg>

                <!-- Encabezado Reverso: Misión y Protocolo -->
                <div class="relative z-10 flex justify-between items-center border-b border-[#1A2333] pb-2">
                    <span class="font-orbitron font-black text-[10px] text-slate-400 uppercase tracking-widest">MARS-KET OS // v${typeof APP_VERSION !== 'undefined' ? APP_VERSION : '2.0.00'}</span>
                    <span class="text-[9px] font-mono text-[#00F0FF] uppercase">ESA / AEE CERTIFIED</span>
                </div>

                <!-- Centro del Reverso: Logo Hexagonal Neón y Eslogan -->
                <div class="relative z-10 my-auto text-center flex flex-col items-center justify-center space-y-3">
                    <!-- Icono Hexagonal Neón Magenta -->
                    <div class="relative w-16 h-16 flex items-center justify-center" style="background: #FF007F; clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%); filter: drop-shadow(0 0 10px #FF007F);">
                        <div class="w-14 h-14 bg-[#07090E] flex items-center justify-center" style="clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);">
                            <span class="font-orbitron font-black text-xl text-[#FF007F]">M</span>
                        </div>
                    </div>

                    <div>
                        <h2 class="font-orbitron font-black text-lg text-[#FF007F] tracking-widest uppercase break-words">${this.escapeHTML(co.name)}</h2>
                        <p class="font-mono text-xs text-slate-300 tracking-wider uppercase mt-1 italic">"${this.escapeHTML(slogan)}"</p>
                    </div>

                    <div class="bg-black/60 border border-[#1A2333] p-2 text-left w-full space-y-1 text-[10px] text-slate-400 font-mono">
                        <div class="flex justify-between"><span>ESCUDERÍA:</span><span class="text-white font-bold">${this.escapeHTML(co.name)}</span></div>
                        <div class="flex justify-between"><span>CÓDIGO ACCESO:</span><span class="text-mars-yellow font-bold">${this.escapeHTML(code)}</span></div>
                        <div class="flex justify-between"><span>ROL ASIGNADO:</span><span class="text-[#00F0FF] font-bold">${this.escapeHTML(role)}</span></div>
                    </div>
                </div>

                <!-- Bloque Inferior CAUTION con Pictograma de Peligro y Protocolo -->
                <div class="relative z-10 border-2 border-[#FF007F] bg-[#FF007F]/10 p-2.5 text-left">
                    <div class="flex items-center gap-2 mb-1">
                        <!-- Pictograma de peligro (triángulo con !) -->
                        <svg aria-hidden="true" class="w-5 h-5 text-[#FF007F] shrink-0" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 2L1 21h22L12 2zm0 3.5l8.5 14.5H3.5L12 5.5zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z"/>
                        </svg>
                        <span class="font-orbitron font-black text-[10px] text-[#FF007F] uppercase tracking-widest">CAUTION: RESTRICTED ACCESS</span>
                    </div>
                    <p class="text-[8px] text-slate-300 font-mono leading-tight tracking-tight uppercase">
                        RESTRICTED ACCESS PROTOCOL // NIVEL AEE-4 // SECURE ID. PROHIBIDA LA DIVULGACIÓN DEL PIN O CESIÓN DE ESTA TARJETA.
                    </p>
                </div>
            </div>

        </div>`;
    },

    async generateRoleCredentialCard(cid, role) {
        if (!this.checkCoordinatorAccess()) return;
        if (typeof state.fetchAdminCredentials === 'function') {
            await state.fetchAdminCredentials().catch(() => {});
        }
        const co = state.data.companies[cid];
        if (!co) return this.notify("Startup no encontrada.", "error");
        const code = state.getCompanyCode(co);
        const pin = state.getRolePin(co, role) || (role === 'AUXILIAR' ? '5555' : '1234');
        const cardHtml = this.renderCredentialCardHTML(co, role, code, pin);
        
        const previewHtml = `
            <div class="space-y-4">
                <div class="bg-slate-900 border border-slate-800 p-2.5 text-xs text-slate-300 flex justify-between items-center flex-wrap gap-2">
                    <span>🪪 Credencial individual Cyberpunk lista para plastificar (A4).</span>
                    <span class="text-mars-cyan font-bold">${this.escapeHTML(co.name)} [${role}]</span>
                </div>
                <div class="max-w-2xl mx-auto w-full flex justify-center">
                    ${cardHtml}
                </div>
            </div>
        `;
        this.showCredentialsModal(`CREDENCIAL OFICIAL // ${role} - ${co.name}`, previewHtml, cardHtml);
    },

    async generateCompanyCredentialCards(cid) {
        if (!this.checkCoordinatorAccess()) return;
        if (typeof state.fetchAdminCredentials === 'function') {
            await state.fetchAdminCredentials().catch(() => {});
        }
        const co = state.data.companies[cid];
        if (!co) return this.notify("Startup no encontrada.", "error");
        const code = state.getCompanyCode(co);
        
        const roles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'];
        const auxPin = state.getRolePin(co, 'AUXILIAR');
        if (auxPin || co.auxRoleDept) {
            roles.push('AUXILIAR');
        }

        const cardsList = roles.map(r => {
            const pin = state.getRolePin(co, r) || '1234';
            return this.renderCredentialCardHTML(co, r, code, pin);
        });

        const cardsGrid = `
            <div class="credentials-grid grid grid-cols-1 gap-6">
                ${cardsList.join('')}
            </div>
        `;

        const previewHtml = `
            <div class="space-y-4">
                <div class="bg-slate-900 border border-slate-800 p-2.5 text-xs text-slate-300 flex justify-between items-center flex-wrap gap-2">
                    <span>🪪 Flota completa de credenciales Cyberpunk (${roles.length} tripulantes) de <strong>${this.escapeHTML(co.name)}</strong>.</span>
                    <span class="text-mars-yellow font-bold uppercase">Clase ${this.escapeHTML(co.classGroup || 'A')}</span>
                </div>
                ${cardsGrid}
            </div>
        `;

        this.showCredentialsModal(`CREDENCIALES DE FLOTA // ${co.name}`, previewHtml, cardsGrid);
    },

    async generateClassCredentialCards(targetClass) {
        if (!this.checkCoordinatorAccess()) return;
        const cls = targetClass || this.selectedKeychainClass || this.currentClassFilter || 'A';
        if (typeof state.fetchAdminCredentials === 'function') {
            await state.fetchAdminCredentials().catch(() => {});
        }
        const cos = Object.keys(state.data.companies || {}).filter(cid => {
            const co = state.data.companies[cid];
            return this.matchesClassFilter(co, cls);
        });
        if (cos.length === 0) return this.notify(`No hay startups registradas en la Clase ${cls}.`, "warning");
        
        let allCardsHtml = '';
        let totalCards = 0;

        cos.forEach(cid => {
            const co = state.data.companies[cid];
            const code = state.getCompanyCode(co);
            const roles = ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA'];
            const auxPin = state.getRolePin(co, 'AUXILIAR');
            if (auxPin || co.auxRoleDept) roles.push('AUXILIAR');

            roles.forEach(r => {
                const pin = state.getRolePin(co, r) || '1234';
                allCardsHtml += this.renderCredentialCardHTML(co, r, code, pin);
                totalCards++;
            });
        });

        const cardsGrid = `
            <div class="credentials-grid grid grid-cols-1 gap-6">
                ${allCardsHtml}
            </div>
        `;

        const previewHtml = `
            <div class="space-y-4">
                <div class="bg-slate-900 border border-slate-800 p-2.5 text-xs text-slate-300 flex justify-between items-center flex-wrap gap-2">
                    <span>🪪 Credenciales oficiales de <strong>Clase ${this.escapeHTML(cls)}</strong>: <strong>${totalCards} credenciales</strong> (${cos.length} startups).</span>
                    <span class="text-mars-green font-bold uppercase">Listo para Impresión A4</span>
                </div>
                ${cardsGrid}
            </div>
        `;

        this.showCredentialsModal(`CREDENCIALES OFICIALES // CLASE ${cls} (${totalCards} TARJETAS)`, previewHtml, cardsGrid);
    },

    async generateAllCompaniesCredentialCards() {
        return this.generateClassCredentialCards('ALL');
    },

    showCredentialsModal(title, previewBody, printCardsHtml) {
        // Guardar en RAM temporal: nunca estacionar PINs en el DOM oculto #credentials-print-area en reposo
        this._pendingCredentialsPrintHtml = printCardsHtml || previewBody;
        const printArea = document.getElementById('credentials-print-area');
        if (printArea) {
            printArea.innerHTML = '';
        }

        const actionButtons = `
            <button type="button" onclick="ui.printCredentialCards()" class="min-h-[44px] bg-mars-cyan text-black px-4 sm:px-5 py-2.5 text-xs font-black uppercase hover:bg-white transition-all shadow-[0_0_10px_#00f0ff] flex items-center gap-2">
                <span>🖨️</span> <span>IMPRIMIR / DESCARGAR PDF</span>
            </button>
        `;

        this.showModal(title, previewBody, actionButtons, 'max-w-5xl');
    },

    printCredentialCards() {
        if (!this.checkCoordinatorAccess()) return;
        const printHtml = this._pendingCredentialsPrintHtml || '';
        const printArea = typeof document !== 'undefined' ? document.getElementById('credentials-print-area') : null;
        if (!printHtml || !printArea || typeof window === 'undefined' || typeof window.print !== 'function') {
            this.notify("La función de impresión no está disponible en este entorno.", "warning");
            return;
        }
        if (this._credentialsPrintClearTimer) {
            clearTimeout(this._credentialsPrintClearTimer);
            this._credentialsPrintClearTimer = null;
        }
        let onFocusClear = null;
        const clearPrintArea = () => {
            if (this._credentialsPrintClearTimer) {
                clearTimeout(this._credentialsPrintClearTimer);
                this._credentialsPrintClearTimer = null;
            }
            if (onFocusClear && typeof window.removeEventListener === 'function') {
                window.removeEventListener('focus', onFocusClear);
                onFocusClear = null;
            }
            if (typeof document !== 'undefined' && document.body && document.body.classList) {
                document.body.classList.remove('printing-credentials');
            }
            if (printArea) printArea.innerHTML = '';
        };
        printArea.innerHTML = printHtml;
        if (typeof document !== 'undefined' && document.body && document.body.classList) {
            document.body.classList.add('printing-credentials');
        }
        if (typeof window.addEventListener === 'function') {
            window.addEventListener('afterprint', clearPrintArea, { once: true });
            onFocusClear = () => clearPrintArea();
            window.addEventListener('focus', onFocusClear, { once: true });
        }
        try {
            window.print();
        } finally {
            this._credentialsPrintClearTimer = setTimeout(clearPrintArea, 60000);
        }
    },

    renderTeacherCredentialCardHTML(tk, teacher) {
        const pin = teacher.pin || '0000';
        const name = teacher.name || tk;
        const matricula = `DOC-${tk}`;

        const generateDynamicBarcode = (idStr) => {
            const seed = String(idStr || 'AEE-0000');
            let bars = '';
            let x = 4;
            for (let i = 0; i < seed.length; i++) {
                const c = seed.charCodeAt(i);
                const w1 = ((c * 3) % 4) + 1.2;
                const gap1 = ((c * 2) % 3) + 1.2;
                const w2 = ((c * 5) % 3) + 1.0;
                const gap2 = 1.8;
                bars += `<rect x="${x.toFixed(1)}" y="0" width="${w1.toFixed(1)}" height="32" fill="#FFB300" />`;
                x += w1 + gap1;
                bars += `<rect x="${x.toFixed(1)}" y="0" width="${w2.toFixed(1)}" height="32" fill="#FFB300" />`;
                x += w2 + gap2;
            }
            return `<svg aria-hidden="true" viewBox="0 0 ${Math.max(Math.ceil(x + 4), 160)} 32" class="w-full h-8" preserveAspectRatio="none">${bars}</svg>`;
        };

        const barcodeSvg = generateDynamicBarcode(matricula);

        return `
        <div data-preserve-theme="true" class="credential-card-pair flex flex-col md:flex-row gap-4 justify-center items-center font-mono text-white select-none my-3" style="page-break-inside: avoid; break-inside: avoid;">
            
            <!-- ANVERSO // FRONT CARD -->
            <div class="credential-card relative w-full max-w-[300px] h-[520px] bg-[#07090E] border-2 border-[#1A2333] p-4 flex flex-col justify-between overflow-hidden shadow-[0_0_25px_rgba(0,240,255,0.15)]" style="page-break-inside: avoid; break-inside: avoid;">
                <!-- Trazados de circuito decorativo SVG en esquinas -->
                <svg aria-hidden="true" class="absolute top-0 right-0 w-36 h-36 pointer-events-none opacity-40" viewBox="0 0 100 100">
                    <path d="M 10 0 L 30 20 L 70 20 L 90 40 L 90 90" fill="none" stroke="#1A2333" stroke-width="1.5"/>
                    <path d="M 40 0 L 50 10 L 80 10 L 100 30" fill="none" stroke="#00F0FF" stroke-width="1"/>
                    <circle cx="90" cy="90" r="2.5" fill="#00F0FF"/>
                    <circle cx="100" cy="30" r="2" fill="#FF007F"/>
                </svg>
                <svg aria-hidden="true" class="absolute bottom-0 left-0 w-36 h-36 pointer-events-none opacity-40" viewBox="0 0 100 100">
                    <path d="M 0 60 L 20 80 L 60 80 L 80 100" fill="none" stroke="#1A2333" stroke-width="1.5"/>
                    <circle cx="80" cy="100" r="2.5" fill="#FF007F"/>
                </svg>

                <!-- Cabecera Superior: Matrícula & Claustro -->
                <div class="relative z-10 flex justify-between items-center border-b border-[#1A2333] pb-2">
                    <div class="flex items-center gap-1.5">
                        <span class="inline-block w-2 h-2 rounded-full bg-[#00F0FF]"></span>
                        <span class="font-orbitron font-black text-[10px] text-[#00F0FF] tracking-widest uppercase">AEE // FACULTY ID</span>
                    </div>
                    <span class="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider">${this.escapeHTML(tk)}</span>
                </div>

                <!-- Recuadro de Identificación con Avatar Reticular y Bordes Achaflanados -->
                <div class="relative z-10 my-auto flex flex-col items-center">
                    <span class="text-[9px] text-[#00F0FF] tracking-widest uppercase font-mono font-bold mb-1">FACULTY CREDENTIAL // AEE</span>
                    
                    <!-- Contenedor con borde achaflanado neón magenta (#FF007F) y cian criogénico (#00F0FF) -->
                    <div class="relative w-40 h-44 p-1" style="background: linear-gradient(135deg, #FF007F 0%, #1A2333 45%, #00F0FF 100%); clip-path: polygon(15% 0%, 100% 0%, 100% 85%, 85% 100%, 0% 100%, 0% 15%);">
                        <div class="w-full h-full bg-[#07090E] p-2 flex items-center justify-center relative overflow-hidden" style="clip-path: polygon(15% 0%, 100% 0%, 100% 85%, 85% 100%, 0% 100%, 0% 15%);">
                            <svg aria-hidden="true" viewBox="0 0 160 180" class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                                <defs>
                                    <pattern id="reticular-grid-teach-${this.escapeHTML(tk)}" width="10" height="10" patternUnits="userSpaceOnUse">
                                        <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#1A2333" stroke-width="0.8"/>
                                    </pattern>
                                </defs>
                                <rect width="100%" height="100%" fill="url(#reticular-grid-teach-${this.escapeHTML(tk)})" />
                                <g fill="#0A0E17" stroke="#00F0FF" stroke-width="1.2">
                                    <path d="M 25 175 Q 30 120 55 115 L 65 110 L 95 110 L 105 115 Q 130 120 135 175 Z" />
                                    <path d="M 55 75 Q 52 38 80 35 Q 108 38 105 75 Q 105 105 80 107 Q 55 105 55 75 Z" />
                                    <path d="M 66 65 Q 80 63 94 65 Q 92 73 80 74 Q 68 73 66 65 Z" fill="#FFB300" stroke="#FFB300" />
                                </g>
                                <circle cx="15" cy="15" r="2" fill="#FF007F"/>
                                <circle cx="145" cy="15" r="2" fill="#00F0FF"/>
                            </svg>
                        </div>
                    </div>
                </div>

                <!-- Bloque de Código de Barras Dinámico con Identificador y PIN destacado en ámbar -->
                <div class="relative z-10 bg-black/80 border border-[#00F0FF]/60 p-2 my-2">
                    <div class="flex justify-between items-center text-[9px] text-[#00F0FF] font-mono font-bold mb-1">
                        <span>MATRÍCULA: ${this.escapeHTML(matricula)}</span>
                        <span class="text-[#FFB300] font-black text-xs font-mono">PIN: ${this.escapeHTML(pin)}</span>
                    </div>
                    <div class="w-full bg-[#07090E] p-1 border border-[#1A2333]">
                        ${barcodeSvg}
                    </div>
                </div>

                <!-- Bloque de Nombre y Posición -->
                <div class="relative z-10 border-t border-[#1A2333] pt-2">
                    <h3 class="font-orbitron font-black text-sm text-white uppercase tracking-wider truncate" title="${this.escapeHTML(name)}">
                        ${this.escapeHTML(name)}
                    </h3>
                    <div class="flex justify-between items-baseline mt-0.5">
                        <span class="text-xs font-bold font-orbitron uppercase text-[#FF007F] tracking-wide">CLAUSTRO EVALUADOR</span>
                        <span class="text-[9px] bg-mars-yellow text-black px-1.5 py-0.5 font-black uppercase">DOCENTE</span>
                    </div>
                    <p class="text-[9px] text-slate-400 font-mono uppercase truncate mt-0.5">ESTADO: ACTIVO // AEE-AUTORIZADO</p>
                </div>
            </div>

            <!-- REVERSO // BACK CARD -->
            <div class="credential-card relative w-full max-w-[300px] h-[520px] bg-[#07090E] border-2 border-[#1A2333] p-4 flex flex-col justify-between overflow-hidden shadow-[0_0_25px_rgba(255,0,127,0.15)]" style="page-break-inside: avoid; break-inside: avoid;">
                <svg aria-hidden="true" class="absolute top-0 left-0 w-full h-32 pointer-events-none opacity-40" viewBox="0 0 200 80">
                    <path d="M 0 20 L 50 20 L 80 50 L 150 50 L 170 30 L 200 30" fill="none" stroke="#1A2333" stroke-width="1.5"/>
                    <path d="M 30 0 L 40 10 L 70 10 L 90 30 L 140 30" fill="none" stroke="#00F0FF" stroke-width="1"/>
                    <circle cx="80" cy="50" r="2.5" fill="#00F0FF"/>
                    <circle cx="170" cy="30" r="2" fill="#FF007F"/>
                </svg>

                <div class="relative z-10 flex justify-between items-center border-b border-[#1A2333] pb-2">
                    <span class="font-orbitron font-black text-[10px] text-slate-400 uppercase tracking-widest">MARS-KET OS // v${typeof APP_VERSION !== 'undefined' ? APP_VERSION : '2.0.00'}</span>
                    <span class="text-[9px] font-mono text-[#00F0FF] uppercase">AEE FACULTY PROTOCOL</span>
                </div>

                <div class="relative z-10 my-auto text-center flex flex-col items-center justify-center space-y-3">
                    <div class="relative w-16 h-16 flex items-center justify-center" style="background: #FF007F; clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%); filter: drop-shadow(0 0 10px #FF007F);">
                        <div class="w-14 h-14 bg-[#07090E] flex items-center justify-center" style="clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);">
                            <span class="font-orbitron font-black text-xl text-[#00F0FF]">D</span>
                        </div>
                    </div>

                    <div>
                        <h2 class="font-orbitron font-black text-lg text-[#00F0FF] tracking-widest uppercase break-words">${this.escapeHTML(name)}</h2>
                        <p class="font-mono text-xs text-slate-300 tracking-wider uppercase mt-1 italic">"AGENCIA ESPACIAL ESPAÑOLA - MISIÓN MARS-KET"</p>
                    </div>

                    <div class="bg-black/60 border border-[#1A2333] p-2 text-left w-full space-y-1 text-[10px] text-slate-400 font-mono">
                        <div class="flex justify-between"><span>IDENTIFICADOR:</span><span class="text-white font-bold">${this.escapeHTML(tk)}</span></div>
                        <div class="flex justify-between"><span>PERMISO:</span><span class="text-mars-yellow font-bold">EVALUACIÓN & CONTROL</span></div>
                        <div class="flex justify-between"><span>PIN AUTORIZADO:</span><span class="text-[#FFB300] font-bold font-mono text-xs">${this.escapeHTML(pin)}</span></div>
                    </div>
                </div>

                <div class="relative z-10 border-2 border-[#FF007F] bg-[#FF007F]/10 p-2.5 text-left">
                    <div class="flex items-center gap-2 mb-1">
                        <svg aria-hidden="true" class="w-5 h-5 text-[#FF007F] shrink-0" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 2L1 21h22L12 2zm0 3.5l8.5 14.5H3.5L12 5.5zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z"/>
                        </svg>
                        <span class="font-orbitron font-black text-[10px] text-[#FF007F] uppercase tracking-widest">CAUTION: CLASSIFIED TEACHER ACCESS</span>
                    </div>
                    <p class="text-[8px] text-slate-300 font-mono leading-tight tracking-tight uppercase">
                        RESTRICTED ACCESS PROTOCOL // NIVEL AEE-DOCENTE // CREDENCIAL CLASIFICADA. PROHIBIDA LA DIVULGACIÓN DEL PIN O CESIÓN DE ESTA TARJETA.
                    </p>
                </div>
            </div>

        </div>`;
    },

    async exportTeacherBadgesPDF() {
        if (!state.user || (!state.user.role.startsWith('COORD') && state.user.role !== 'coordinador')) {
            console.error('[SECURITY_VIOLATION] Intento de acceso no autorizado a exportTeacherBadgesPDF.');
            if (typeof this.notify === 'function') this.notify("❌ Acceso restringido exclusivamente a Coordinación docente.", "error");
            throw new Error("SECURITY_EXCEPTION: Permisos de Coordinador requeridos");
        }

        let teachers = state.data.config?.teachers || {};
        try {
            const token = state.getAuthToken(state.user, state.data);
            const res = await (typeof state !== 'undefined' && typeof state.fetchWithTimeout === 'function' ? state.fetchWithTimeout.bind(state) : fetch)('/api/admin/credentials', {
                headers: {
                    ...(token ? { 'X-Marsket-Auth': token } : {})
                }
            });
            if (res.ok) {
                const creds = await res.json().catch(() => null);
                if (creds && creds.teachers) {
                    teachers = creds.teachers;
                    if (state.data.config) state.data.config.teachers = teachers;
                }
            }
        } catch(e) {
            console.warn("Aviso: usando credenciales locales para PDF:", e);
        }

        const teacherKeys = Object.keys(teachers).filter(tk => String(tk).toUpperCase() !== 'BIO');
        if (teacherKeys.length === 0) {
            return this.notify("No hay profesores registrados en el sistema.", "warning");
        }

        const cardsList = teacherKeys.map(tk => {
            return this.renderTeacherCredentialCardHTML(tk, teachers[tk]);
        });

        const cardsGrid = `
            <div class="credentials-grid grid grid-cols-1 gap-6">
                ${cardsList.join('')}
            </div>
        `;

        const previewHtml = `
            <div class="space-y-4">
                <div class="bg-slate-900 border border-slate-800 p-2.5 text-xs text-slate-300 flex justify-between items-center flex-wrap gap-2">
                    <span>🪪 Acreditaciones oficiales del Claustro Docente (${teacherKeys.length} tarjetas).</span>
                    <span class="text-mars-cyan font-bold uppercase">Nivel AEE Docente</span>
                </div>
                ${cardsGrid}
            </div>
        `;

        this.showCredentialsModal(`CREDENCIALES OFICIALES // CLAUSTRO DOCENTE (${teacherKeys.length})`, previewHtml, cardsGrid);
    },

    isCustomOrIdCatalogItem(item) {
        if (!item) return false;
        const id = String(item.id || '').toUpperCase();
        const cat = String(item.category || '').toUpperCase();
        const orig = String(item.origin || '').toUpperCase();
        const name = String(item.name || '').toUpperCase();
        
        return id.startsWith('CUST-') || 
               cat === 'EXTERNO' || 
               cat === 'I+D' || 
               cat === 'I+D LOCAL' ||
               orig.includes('I+D') || 
               name.startsWith('[ESP]') || 
               Boolean(item.exclusiveFor) ||
               Boolean(item.isCustom) ||
               Boolean(item.isSpecial);
    },

    openPrintCatalogWindow() {
        if (!state.user || !state.user.admin) return;
        if (!this._lastCatalogDocHtml) return;
        const printWin = window.open('', '_blank');
        if (printWin) {
            printWin.document.open();
            printWin.document.write(this._lastCatalogDocHtml);
            printWin.document.close();
            try { printWin.opener = null; } catch (_e) {}
        }
    },

    exportOfficialCatalogCSV() {
        if (!this.checkCoordinatorAccess()) return;
        const catalog = Array.isArray(state.data.catalog) && state.data.catalog.length > 0 
            ? state.data.catalog 
            : (typeof DEFAULT_STATE !== 'undefined' ? DEFAULT_STATE.catalog : []);
        
        const delCatExport = new Set(typeof state.getDeletedCatalogItems === 'function' ? state.getDeletedCatalogItems().map(String) : (state.data.deletedCatalogIds || []).map(String));
        const officialItems = catalog.filter(item => item && !delCatExport.has(String(item.id)) && !this.isCustomOrIdCatalogItem(item));
        if (officialItems.length === 0) return this.notify("No hay artículos oficiales para exportar.", "warning");

        let csv = '\uFEFF';
        csv += ['ID', 'Componente', 'Categoría', 'Unidad', 'Origen', 'Precio (€v)'].map(h => this.escapeCSVCell(h)).join(',') + '\n';
        officialItems.forEach(it => {
            const price = Number(it.price || 0).toFixed(2);
            csv += [it.id || '', it.name || '', it.category || '', it.unit || 'Unidad', it.origin || 'España'].map(v => this.escapeCSVCell(v)).join(',') + `,${price}\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `MARSKET_Catalogo_Oficial_Sin_ID_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        this.notify("Catálogo Oficial exportado en formato CSV.", "success");
    },

    exportOfficialCatalogPDF() {
        if (!state.user || !state.user.admin) {
            this.notify("Acceso reservado al Claustro Docente.", "error");
            return;
        }

        const catalog = Array.isArray(state.data.catalog) && state.data.catalog.length > 0 
            ? state.data.catalog 
            : (typeof DEFAULT_STATE !== 'undefined' ? DEFAULT_STATE.catalog : []);

        const delCatExport = new Set(typeof state.getDeletedCatalogItems === 'function' ? state.getDeletedCatalogItems().map(String) : (state.data.deletedCatalogIds || []).map(String));
        const officialItems = catalog.filter(item => item && !delCatExport.has(String(item.id)) && !this.isCustomOrIdCatalogItem(item));

        if (officialItems.length === 0) {
            return this.notify("No hay artículos oficiales en el catálogo.", "warning");
        }

        const categoriesMap = {};
        officialItems.forEach(item => {
            const cat = (item.category && item.category.trim()) || 'General / Varios';
            if (!categoriesMap[cat]) categoriesMap[cat] = [];
            categoriesMap[cat].push(item);
        });

        const canonicalOrder = [
            'Cuerpo del Cohete (Estructura Principal)',
            'Fuselaje',
            'Propulsión y Reactivos',
            'Propulsión',
            'Aerodinámica',
            'Sistema de Reacción',
            'Sellado y Unión (Estanquidad y Montaje)',
            'Sellado',
            'Elementos Extra',
            'Otros'
        ];

        const sortedCategoryNames = Object.keys(categoriesMap).sort((a, b) => {
            const idxA = canonicalOrder.indexOf(a);
            const idxB = canonicalOrder.indexOf(b);
            if (idxA !== -1 && idxB !== -1) return idxA - idxB;
            if (idxA !== -1) return -1;
            if (idxB !== -1) return 1;
            return a.localeCompare(b);
        });

        const dateStr = new Date().toLocaleDateString('es-ES', { 
            day: '2-digit', 
            month: 'long', 
            year: 'numeric' 
        });

        let tablesHtml = '';
        sortedCategoryNames.forEach((catName, catIdx) => {
            const items = categoriesMap[catName];
            items.sort((a, b) => String(a.id || '').localeCompare(String(b.id || '')));

            tablesHtml += `
            <div class="cat-section" style="margin-bottom: 24px; page-break-inside: avoid;">
                <div style="background: #0f172a; color: #ffffff; padding: 8px 12px; border-left: 4px solid #00f0ff; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <h3 style="margin: 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 800;">
                        ${catIdx + 1}. ${this.escapeHTML(catName)}
                    </h3>
                    <span style="font-size: 11px; color: #94a3b8; font-family: monospace;">${items.length} artículo(s)</span>
                </div>
                <table style="width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 6px;">
                    <thead>
                        <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1; text-transform: uppercase; color: #475569; font-size: 10px;">
                            <th style="padding: 6px 8px; text-align: left; width: 65px;">Código</th>
                            <th style="padding: 6px 8px; text-align: left;">Artículo / Descripción</th>
                            <th style="padding: 6px 8px; text-align: center; width: 110px;">Unidad de Venta</th>
                            <th style="padding: 6px 8px; text-align: center; width: 110px;">Origen / Fabricante</th>
                            <th style="padding: 6px 8px; text-align: right; width: 105px;">Precio Base Oficial</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map((it, i) => `
                        <tr style="border-bottom: 1px solid #e2e8f0; background: ${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                            <td style="padding: 6px 8px; font-family: monospace; font-weight: bold; color: #0284c7;">${this.escapeHTML(it.id || '--')}</td>
                            <td style="padding: 6px 8px; font-weight: 600; color: #0f172a;">${this.escapeHTML(it.name || '--')}</td>
                            <td style="padding: 6px 8px; text-align: center; color: #64748b;">${this.escapeHTML(it.unit || 'Unidad')}</td>
                            <td style="padding: 6px 8px; text-align: center; color: #64748b;">${this.escapeHTML(it.origin || 'España')}</td>
                            <td style="padding: 6px 8px; text-align: right; font-family: monospace; font-weight: bold; color: #059669; font-size: 12px;">
                                ${Number(it.price || 0).toFixed(2)} €v
                            </td>
                        </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            `;
        });

        const docHtml = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Catálogo Oficial de Suministros y Materiales - MARS-KET OS</title>
    <style>
        @page {
            size: A4 portrait;
            margin: 14mm 12mm 14mm 12mm;
        }
        * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
        }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            background: #ffffff;
            color: #0f172a;
            margin: 0;
            padding: 0;
            line-height: 1.4;
        }
        .no-print {
            position: sticky;
            top: 0;
            z-index: 999;
            background: #0b0f19;
            color: #ffffff;
            padding: 12px 20px;
            border-bottom: 2px solid #00f0ff;
            display: flex;
            justify-content: space-between;
            align-items: center;
            box-shadow: 0 4px 15px rgba(0,0,0,0.3);
            font-family: monospace;
        }
        .btn-print {
            background: #00f0ff;
            color: #000000;
            font-weight: 800;
            padding: 8px 18px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            transition: all 0.2s;
        }
        .btn-print:hover {
            background: #ffffff;
        }
        .btn-close {
            background: #334155;
            color: #ffffff;
            font-weight: 600;
            padding: 8px 14px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
        }
        .doc-container {
            max-width: 800px;
            margin: 0 auto;
            padding: 24px 20px;
            background: #ffffff;
        }
        @media print {
            .no-print {
                display: none !important;
            }
            .doc-container {
                max-width: 100% !important;
                padding: 0 !important;
            }
            .cat-section {
                page-break-inside: avoid !important;
                break-inside: avoid !important;
            }
        }
        .header-box {
            border: 2px solid #0f172a;
            padding: 16px 20px;
            margin-bottom: 20px;
            background: #f8fafc;
        }
        .footer-box {
            margin-top: 28px;
            padding: 14px 18px;
            border: 1px solid #cbd5e1;
            background: #f8fafc;
            font-size: 10px;
            color: #475569;
            page-break-inside: avoid;
        }
    </style>
</head>
<body>
    <div class="no-print">
        <div>
            <strong style="color: #00f0ff; font-size: 13px;">🚀 MARS-KET OS // AGENCIA ESPACIAL ESCOLAR (AEE)</strong>
            <span style="color: #94a3b8; font-size: 12px; margin-left: 12px;">Catálogo Oficial Imprimible (${officialItems.length} artículos)</span>
        </div>
        <div style="display: flex; gap: 8px;">
            <button class="btn-print" onclick="window.print()">🖨️ Guardar como PDF / Imprimir</button>
            <button class="btn-close" onclick="window.close()">✕ Cerrar</button>
        </div>
    </div>

    <div class="doc-container">
        <!-- Membrete Oficial -->
        <div class="header-box">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 12px; flex-wrap: wrap; gap: 10px;">
                <div>
                    <span style="font-family: monospace; font-size: 10px; font-weight: bold; color: #0284c7; text-transform: uppercase; letter-spacing: 0.1em; display: block;">
                        PROGRAMA MARS-KET OS 2026/2027 // EDUCACIÓN SECUNDARIA & BACHILLERATO
                    </span>
                    <h1 style="margin: 4px 0 0 0; font-size: 18px; font-weight: 900; color: #0f172a; text-transform: uppercase; letter-spacing: -0.02em;">
                        AGENCIA ESPACIAL ESCOLAR (AEE)
                    </h1>
                    <h2 style="margin: 2px 0 0 0; font-size: 13px; font-weight: 700; color: #475569; text-transform: uppercase;">
                        Catálogo Oficial de Suministros, Materiales y Componentes
                    </h2>
                </div>
                <div style="text-align: right;">
                    <span style="display: inline-block; background: #0f172a; color: #00f0ff; font-family: monospace; font-weight: 800; font-size: 11px; padding: 4px 10px; border-radius: 2px; text-transform: uppercase;">
                        DOCUMENTO OFICIAL
                    </span>
                    <span style="display: block; font-family: monospace; font-size: 10px; color: #64748b; margin-top: 4px;">
                        REF: AEE-CAT-${Date.now().toString(36).toUpperCase()}
                    </span>
                </div>
            </div>

            <!-- Fila de Metadatos -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; font-size: 10.5px; font-family: monospace;">
                <div>
                    <span style="color: #64748b; display: block; text-transform: uppercase;">Fecha de Emisión:</span>
                    <strong style="color: #0f172a;">${dateStr}</strong>
                </div>
                <div>
                    <span style="color: #64748b; display: block; text-transform: uppercase;">Moneda de Operación:</span>
                    <strong style="color: #059669;">€v (Eurovirtuales)</strong>
                </div>
                <div>
                    <span style="color: #64748b; display: block; text-transform: uppercase;">Artículos Homologados:</span>
                    <strong style="color: #0284c7;">${officialItems.length} componentes</strong>
                </div>
                <div>
                    <span style="color: #64748b; display: block; text-transform: uppercase;">Ámbito de Fabricación:</span>
                    <strong style="color: #0f172a;">Prototipos Agua & Aire</strong>
                </div>
            </div>
            <div style="margin-top: 10px; padding: 8px 10px; background: #fffbeb; border-left: 3px solid #d97706; font-size: 10.5px; color: #78350f; line-height: 1.4;">
                <strong>ℹ️ Nota sobre precios (Tarifas Base):</strong> Los importes de este documento corresponden a los <strong>precios iniciales oficiales de referencia</strong> (Fase I: Informe Preliminar y Presupuesto Inicial). Cuando el Índice Brent esté activo en fases posteriores (Hoja de Taller y compras reales B2C), el precio efectivo de cada pedido varía según la cotización vigente el día de la compra.
            </div>
        </div>

        <!-- Tablas por Categorías -->
        ${tablesHtml}

        <!-- Nota Normativa y Firmas -->
        <div class="footer-box">
            <h4 style="margin: 0 0 6px 0; font-size: 11px; font-weight: bold; text-transform: uppercase; color: #0f172a;">
                ⚖️ Normativa de Compras Oficiales (B2C) y Registro de Materiales
            </h4>
            <p style="margin: 0 0 8px 0; line-height: 1.45;">
                1. <strong>Precios Base de Referencia y Fluctuación Brent:</strong> Todos los pedidos realizados en la tienda oficial se liquidan exclusivamente en Eurovirtuales (€v) a través de MARS-KET OS. Este documento recoge las tarifas base iniciales; en Fases II–III, si el Índice Brent está activo, cada compra queda registrada al precio efectivo vigente en la fecha del pedido.
            </p>
            <p style="margin: 0 0 8px 0; line-height: 1.45;">
                2. <strong>Componentes Fuera de Catálogo (I+D):</strong> Queda terminantemente prohibido incorporar materiales no contemplados en este catálogo oficial sin tramitar previamente la <em>Solicitud Especial de Material I+D (Plantilla Oficial DOC_13)</em> debidamente avalada por el CEO y visada por la Dirección Técnica y el Claustro Docente de Física y Química.
            </p>
            <p style="margin: 0 0 14px 0; line-height: 1.45;">
                3. <strong>Sostenibilidad y Hoja de Taller (BOM):</strong> Cada unidad adquirida debe justificarse técnicamente en la Hoja de Montaje (BOM) y balancearse en el Libro Diario contable de la empresa.
            </p>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; border-top: 1px dashed #cbd5e1; padding-top: 14px; margin-top: 10px;">
                <div style="text-align: center;">
                    <div style="height: 38px;"></div>
                    <span style="border-top: 1px solid #475569; display: block; width: 80%; margin: 0 auto; padding-top: 4px; font-size: 10px; text-transform: uppercase; font-weight: bold; color: #334155;">
                        Dirección Técnica y Logística AEE
                    </span>
                </div>
                <div style="text-align: center;">
                    <div style="height: 38px;"></div>
                    <span style="border-top: 1px solid #475569; display: block; width: 80%; margin: 0 auto; padding-top: 4px; font-size: 10px; text-transform: uppercase; font-weight: bold; color: #334155;">
                        Coordinación General del Proyecto
                    </span>
                </div>
            </div>
        </div>
    </div>

    <script>
        window.onload = function() {
            setTimeout(function() {
                window.focus();
                window.print();
            }, 350);
        };
    </script>
</body>
</html>`;

        this._lastCatalogDocHtml = docHtml;

        const printWin = window.open('', '_blank');
        if (printWin) {
            printWin.document.open();
            printWin.document.write(docHtml);
            printWin.document.close();
            try { printWin.opener = null; } catch (_e) {}
            this.notify("Generando Catálogo Oficial PDF en ventana de impresión...", "success");
        } else {
            const modalBody = `
                <div class="space-y-4">
                    <p class="text-xs text-amber-300">El navegador bloqueó la apertura automática de la ventana emergente. Pulsa el botón inferior para abrir el visor e imprimir el catálogo:</p>
                    <div class="max-h-96 overflow-y-auto bg-white text-black p-4 rounded text-xs">
                        ${tablesHtml}
                    </div>
                </div>
            `;
            const actionButtons = `
                <button type="button" onclick="ui.openPrintCatalogWindow()" class="min-h-[44px] bg-mars-cyan text-black px-4 py-2 font-black uppercase text-xs hover:bg-white transition-all shadow-[0_0_10px_#00f0ff]">
                    🖨️ Abrir Ventana de Impresión / Guardar PDF
                </button>
            `;
            this.showModal("CATÁLOGO OFICIAL DE SUMINISTROS (SIN I+D)", modalBody, actionButtons);
        }
    },

    _canEditStartupBrandIdentity() {
        const u = state.user;
        if (!u || !u.admin) return false;
        const r = String(u.role || '').trim().toUpperCase();
        return Boolean(u.isCoordinator || r === 'COORDINADOR' || r.startsWith('COORD') || r === 'LYE');
    },

    modalEditStartupLogo(cid) {
        if (!this._canEditStartupBrandIdentity()) {
            return this.notify("Solo Coordinación o el profesorado de LYE pueden gestionar el logotipo y eslogan de una startup.", "error");
        }
        const co = state.data?.companies?.[cid];
        if (!co) return this.notify("Empresa no encontrada.", "error");
        const curLogo = (typeof co.logo === 'string') ? co.logo.trim() : '';
        const curSlogan = (typeof co.slogan === 'string') ? co.slogan.trim() : '';
        const curPreview = curLogo ? (this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(curLogo) : curLogo) : '';
        const html = `
            <div class="space-y-3 font-mono text-xs">
                <p class="text-slate-300">Identidad oficial para <strong class="text-white">${this.escapeHTML(co.name || cid)}</strong> (${this.escapeHTML(co.classGroup || 'A')}). El logo se sube a CDMON para cargar en todos los móviles, Cartas y PDFs sin depender de permisos de Drive.</p>
                <div>
                    <label for="startupslogan-input" class="text-[11px] text-mars-cyan uppercase flex items-center gap-1 mb-1 font-bold">${typeof marsIcon === 'function' ? marsIcon('star', 'w-3.5 h-3.5 shrink-0') : ''}<span>Eslogan / Tagline oficial (máx. 140 caracteres)</span></label>
                    <input type="text" id="startupslogan-input" maxlength="140" value="${this.escapeAttr(curSlogan)}" placeholder="Ej: Más allá del polvo rojo" class="min-h-[44px] w-full bg-slate-950 border border-mars-cyan/60 p-2 text-xs text-white font-sans outline-none focus:border-mars-cyan">
                </div>
                <div>
                    <label for="startuplogo-file" class="text-[11px] text-amber-300 uppercase block mb-1 font-bold">Subir imagen PNG / JPG / WebP</label>
                    <input type="file" id="startuplogo-file" accept="image/*" onchange="ui.processNanoBananaImageFile(this, 'startuplogo-data', 'startuplogo-preview', 'startuplogo-url')" class="min-h-[44px] w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 p-2 file:mr-2 file:py-1.5 file:px-3 file:border-0 file:text-xs file:font-black file:uppercase file:bg-amber-400 file:text-black cursor-pointer">
                </div>
                <div>
                    <label for="startuplogo-url" class="text-[11px] text-slate-300 uppercase block mb-1">O pegar URL directa (/api/media/... o https://...)</label>
                    <input type="url" id="startuplogo-url" value="${this.escapeAttr(curLogo && !curLogo.startsWith('data:') ? curLogo : '')}" oninput="ui.previewNanoBananaUrl(this.value, 'startuplogo-preview')" placeholder="https://..." class="min-h-[44px] w-full bg-slate-950 border border-slate-700 p-2 text-xs text-white font-mono">
                </div>
                <input type="hidden" id="startuplogo-data" value="${this.escapeAttr(curLogo && curLogo.startsWith('data:') ? curLogo : '')}">
                <div id="startuplogo-preview" class="${curPreview ? '' : 'hidden'} bg-slate-900 p-3 border border-slate-600 rounded flex items-center justify-center">
                    ${curPreview ? `<img src="${this.escapeAttr(curPreview)}" alt="${this.escapeAttr(co.name || cid)}" onerror="this.onerror=null;this.src='logo.png';" class="max-h-28 object-contain">` : ''}
                </div>
            </div>
        `;
        const actions = `
            <button type="button" onclick="ui.clearStartupLogo('${this.escapeJsArg(cid)}')" class="min-h-[44px] px-4 py-2 bg-red-950 border border-red-600 text-red-200 text-xs font-bold uppercase hover:bg-red-800">Quitar Logo</button>
            <button type="button" onclick="ui.saveStartupLogo('${this.escapeJsArg(cid)}')" class="min-h-[44px] px-6 py-2 bg-amber-400 text-black text-xs font-black uppercase hover:bg-white">Guardar Logo y Eslogan</button>
        `;
        this.showModal(`🖼️ Logo y Eslogan // ${co.name || cid}`, html, actions);
    },

    async saveStartupLogo(cid) {
        if (!this._canEditStartupBrandIdentity()) return;
        const co = state.data?.companies?.[cid];
        if (!co) return this.notify("Empresa no encontrada.", "error");
        if (typeof this.waitForMediaUpload === 'function') {
            await this.waitForMediaUpload('startuplogo-data');
        }
        const urlVal = (document.getElementById('startuplogo-url')?.value || '').trim();
        const dataVal = (document.getElementById('startuplogo-data')?.value || '').trim();
        const sloganEl = document.getElementById('startupslogan-input');
        const sloganVal = (sloganEl ? sloganEl.value : '').trim().slice(0, 140);
        const curLogo = (typeof co.logo === 'string') ? co.logo.trim() : '';
        const curSlogan = (typeof co.slogan === 'string') ? co.slogan.trim() : '';
        const logoUrl = urlVal || dataVal || '';
        const hasNewLogo = Boolean(logoUrl && logoUrl !== curLogo);
        const hasSloganChange = Boolean(sloganEl && sloganVal !== curSlogan);

        if (!hasNewLogo && !hasSloganChange) {
            return this.notify("No hay cambios en el logotipo ni en el eslogan para guardar (o pulsa Quitar Logo).", "warning");
        }
        const payload = { coId: cid };
        if (hasNewLogo) payload.logoUrl = logoUrl;
        if (hasSloganChange) payload.slogan = sloganVal;

        if (this.acquireActionLock && !this.acquireActionLock('set-logo-' + cid, 1500)) return;
        const res = await state.executeAction('SET_COMPANY_LOGO', payload);
        if (res && res.ok) {
            this.closeModal();
            this.render();
            this.notify("✅ Identidad oficial (logo / eslogan) guardada en el servidor.", "success");
        } else {
            this.notify(`❌ No se pudo guardar la identidad oficial: ${(res && res.error) || 'Error de servidor'}`, "error");
        }
    },

    async clearStartupLogo(cid) {
        if (!this._canEditStartupBrandIdentity()) return;
        if (this.acquireActionLock && !this.acquireActionLock('clear-logo-' + cid, 1500)) return;
        const res = await state.executeAction('SET_COMPANY_LOGO', { coId: cid, logoUrl: '', clearLogo: true });
        if (res && res.ok) {
            this.closeModal();
            this.render();
            this.notify("🗑️ Logotipo oficial retirado.", "info");
        } else {
            this.notify(`❌ No se pudo retirar el logotipo: ${(res && res.error) || 'Error de servidor'}`, "error");
        }
    },

    getPhaseAnnouncementPresets() {
        return {
            II: {
                phase: 'II',
                title: '¡Despega la Fase II: Prototipado, Vuelos y Competición!',
                subtitle: 'Del papel al Banco de Pruebas: vuestro cohete empieza a competir.',
                intro: 'Arranca la segunda fase de MARS-KET 2.0. Ya podéis validar vuestros lanzamientos reales, firmar nuevos contratos de fase y seguir vuestra evolución en el ecosistema aeroespacial.',
                imageUrl: '',
                highlights: [
                    { icon: '🚀', title: 'Banco de Pruebas y Eficiencia E', text: 'Montad el prototipo en Taller y registrad vuestros vuelos con enlace de vídeo para validar vuestra eficiencia E = Altura / Coste.', requiresFeature: '' },
                    { icon: '🤝', title: 'Contratos Comerciales Fase II', text: 'Nuevas misiones disponibles en 🚀 MI STARTUP. Revisad bien requisitos y fechas límite antes de firmar.', requiresFeature: '' },
                    { icon: '🃏', title: 'Cartas Coleccionables de Startup', text: '¡Pulsa sobre el logo de tu empresa para abrir vuestra Carta Oficial con sus 5 barras y exportar la lámina en PDF!', requiresFeature: 'cards' },
                    { icon: '🏅', title: '45 Medallas de Logro', text: 'Desbloquead insignias de departamento, globales, secretas y exclusivas robables a otras startups.', requiresFeature: 'medals' },
                    { icon: '🏆', title: 'Liga Aeroespacial (IGE 0–100)', text: 'Clasificación general de toda la promoción con reparto de dividendos en €v al cierre de la Fase II.', requiresFeature: 'league' },
                    { icon: '🛢️', title: 'Índice Energético Brent', text: 'Los precios del Catálogo B2C fluctúan Lunes, Miércoles y Viernes a las 08:00 según el barril Brent (con bloqueo de 72 h al pedir).', requiresFeature: 'brent' }
                ],
                roleTips: {
                    CEO: 'Coordina los Contratos de Fase II, vigila las fechas límite y revisa que ningún departamento quede bloqueado.',
                    TECNICO: 'En tu nueva pestaña Ingeniería tienes SUPER-MARSKET, Taller y Banco I+D. Monta el BOM antes de registrar vuelos.',
                    FINANZAS: 'Revisa precios del catálogo antes de autorizar compras B2C, controla el saldo de tesorería y prepara el Libro de registro de ingresos y gastos FII.',
                    MARKETING: 'Prepara los mensajes comerciales de fase y coordina las campañas en Órbita. para ganar visibilidad.',
                    OPERACIONES_IA: 'Recepciona piezas a tiempo, documenta la Bitácora IA y colabora con el Técnico en la Hoja de Taller.',
                    AUXILIAR: 'Apoya al departamento asignado y mantén al día las entregas para evitar retrasos de fase.'
                }
            },
            III: {
                phase: 'III',
                title: '¡Arranca la Fase III: Producción, Finanzas y Mercado B2B!',
                subtitle: 'Consolidamos la ingeniería y ajustamos cuentas reales.',
                intro: 'Entramos en la fase de producción y control financiero. Toca cerrar la Hoja de Taller definitiva, cuadrar los ingresos y gastos reales y optimizar vuestros recursos.',
                imageUrl: '',
                highlights: [
                    { icon: '🔧', title: 'Hoja de Taller Definitiva (FYQ)', text: 'Elevad el histórico de montaje al CEO y al profesorado de Física y Química con las tolerancias y el BOM final.', requiresFeature: '' },
                    { icon: '⚖️', title: 'Mercado Secundario B2B', text: 'Podéis vender lotes sobrantes (incluso por unidades separadas) o comprar componentes a otras startups pasando por Aduana.', requiresFeature: '' },
                    { icon: '💰', title: 'Libro de registro de ingresos y gastos FIII (ECO)', text: 'Toca cuadrar la contabilidad real en Finanzas y demostrar la rentabilidad de vuestra startup.', requiresFeature: '' },
                    { icon: '🏆', title: 'Carrera por el IGE y Dividendos', text: 'Cada entrega, vuelo verificado y medalla sigue sumando en la Clasificación General.', requiresFeature: 'league' }
                ],
                roleTips: {
                    CEO: 'Supervisa la elevación de la Hoja de Taller y firma los contratos de Fase III sin perder de vista el Dossier.',
                    TECNICO: 'Cierra los últimos ensayos de vuelo y documenta cada ajuste mecánico en la Hoja de Taller.',
                    FINANZAS: 'Audita el Libro Mayor, autoriza operaciones B2B rentables y presenta el Libro de registro de ingresos y gastos FIII.',
                    MARKETING: 'Lanza las acciones promocionales de Fase III y prepara el Reportaje para Lengua.',
                    OPERACIONES_IA: 'Verifica el montaje final junto al Técnico y registra los prompts clave en la Bitácora IA.',
                    AUXILIAR: 'Refuerza los entregables críticos de tu área para llegar al cierre sin penalizaciones.'
                }
            },
            IV: {
                phase: 'IV',
                title: '¡Fase IV: Validación Científica y Rumbo a la Final!',
                subtitle: 'Última recta para pulir resultados y elegir finalista de clase.',
                intro: 'Llegamos a la fase decisiva antes del Gran Concurso Final. Es el momento de comparar previsiones contra realidad y defender vuestro proyecto.',
                imageUrl: '',
                highlights: [
                    { icon: '📊', title: 'Análisis y reflexión económica (ECO)', text: 'Comparad vuestro presupuesto inicial frente al resultado real obtenido y justificad vuestras decisiones.', requiresFeature: '' },
                    { icon: '📰', title: 'Noticia Final y Dossier', text: 'Completad las últimas entregas de Lengua, Inglés y Dossier para optar a la selección final de vuestra clase.', requiresFeature: '' },
                    { icon: '🏆', title: 'Selección de Finalistas (1 por clase)', text: 'Solo una startup por clase representará a su grupo en el Concurso Final de Fase V.', requiresFeature: '' }
                ],
                roleTips: {
                    CEO: 'Asegura el cierre limpio de todos los entregables y lidera la preparación del Pitch.',
                    TECNICO: 'Resume vuestras mejores marcas verificadas de altura y eficiencia E para la defensa técnica.',
                    FINANZAS: 'Redacta el Análisis y reflexión económica con datos exactos de tesorería, compras, B2B y toma de decisiones.',
                    MARKETING: 'Pule la identidad visual, la noticia final y el atractivo comercial del equipo.',
                    OPERACIONES_IA: 'Cierra la Bitácora IA de abril con evidencias reales de mejora durante el proyecto.',
                    AUXILIAR: 'Revisa que no quede ningún trámite pendiente en tu departamento.'
                }
            },
            V: {
                phase: 'V',
                title: '¡Gran Concurso Final — Fase V!',
                subtitle: 'Lanzamiento oficial y entrega de galardones MARS-KET 2.0.',
                intro: 'Las startups finalistas de cada clase se miden hoy en el Concurso Final. ¡Mucha suerte a todos los equipos en el lanzamiento oficial y la defensa ante el jurado!',
                imageUrl: '',
                highlights: [
                    { icon: '🚀', title: 'Lanzamiento Oficial en Vivo', text: 'Validación final de eficiencia E ante el claustro y la promoción completa.', requiresFeature: '' },
                    { icon: '🏅', title: '6 Galardones Oficiales', text: 'MarsKet Gold, Dirección General CEO, Innovación Técnica, Excelencia Financiera, Mejor Estrategia Marketing y Excelencia Operativa e IA.', requiresFeature: '' }
                ],
                roleTips: {
                    CEO: 'Defiende la visión global de la startup ante el jurado.',
                    TECNICO: '¡Todo listo en la rampa de lanzamiento para clavar la eficiencia E!',
                    FINANZAS: 'Ten a mano los datos clave de costes y rentabilidad para el Pitch.',
                    MARKETING: 'Haz brillar vuestra marca e historia ante toda la promoción.',
                    OPERACIONES_IA: 'Asegura que el prototipo y la logística de lanzamiento estén al 100 %.',
                    AUXILIAR: 'Apoya al equipo en cada detalle de la presentación final.'
                }
            }
        };
    },

    _getPhaseAnnDraft() {
        if (!this._phaseAnnDraft) {
            const saved = state.data?.config?.phaseAnnouncement;
            if (saved && typeof saved === 'object') {
                this._phaseAnnDraft = JSON.parse(JSON.stringify(saved));
            } else {
                const preset = this.getPhaseAnnouncementPresets().II;
                this._phaseAnnDraft = { id: 'ANN-' + Date.now(), mode: 'off', ...JSON.parse(JSON.stringify(preset)) };
            }
        }
        this._phaseAnnDraft.highlights = Array.isArray(this._phaseAnnDraft.highlights) ? this._phaseAnnDraft.highlights : [];
        this._phaseAnnDraft.roleTips = (this._phaseAnnDraft.roleTips && typeof this._phaseAnnDraft.roleTips === 'object') ? this._phaseAnnDraft.roleTips : {};
        return this._phaseAnnDraft;
    },

    setPhaseAnnouncementMode(mode) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const draft = this._readPhaseAnnouncementFormData(false);
        draft.mode = ['off', 'test', 'all'].includes(mode) ? mode : 'off';
        this._phaseAnnDraft = draft;
        this.render();
    },

    loadPhaseAnnouncementPreset() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const ph = document.getElementById('phase-ann-preset-select')?.value || 'II';
        const presets = this.getPhaseAnnouncementPresets();
        const preset = presets[ph] || presets.II;
        const curDraft = this._getPhaseAnnDraft();
        this._phaseAnnDraft = {
            id: curDraft.id || ('ANN-' + Date.now()),
            mode: curDraft.mode || 'off',
            ...JSON.parse(JSON.stringify(preset))
        };
        this.render();
        this.notify(`⚡ Plantilla de Fase ${ph} cargada en el editor (recuerda pulsar Guardar).`, "info");
    },

    clearPhaseAnnouncementImage() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const draft = this._readPhaseAnnouncementFormData(false);
        draft.imageUrl = '';
        this._phaseAnnDraft = draft;
        this.render();
    },

    _readPhaseAnnouncementFormData(forceNewId = false) {
        const cur = this._getPhaseAnnDraft();
        const getV = (id) => (document.getElementById(id)?.value ?? '').trim();
        const highlights = [];
        for (let i = 0; i < 6; i++) {
            const title = getV(`phase-ann-hl-title-${i}`);
            const text = getV(`phase-ann-hl-text-${i}`);
            if (!title && !text) continue;
            highlights.push({
                icon: getV(`phase-ann-hl-icon-${i}`) || '🚀',
                title,
                text,
                requiresFeature: getV(`phase-ann-hl-req-${i}`)
            });
        }
        const roleTips = {};
        ['CEO', 'TECNICO', 'FINANZAS', 'MARKETING', 'OPERACIONES_IA', 'AUXILIAR'].forEach(rk => {
            roleTips[rk] = getV(`phase-ann-tip-${rk}`);
        });
        const imgUrlEl = document.getElementById('phase-ann-img-url');
        const imgUrlInput = getV('phase-ann-img-url');
        const imgDataInput = getV('phase-ann-img-data');
        const resolvedImg = imgUrlEl ? (imgUrlInput || imgDataInput || '') : (cur.imageUrl || '');
        const newId = (forceNewId || !cur.id) ? ('ANN-' + Date.now()) : cur.id;
        return {
            id: newId,
            phase: getV('phase-ann-phase') || cur.phase || 'II',
            mode: cur.mode || 'off',
            title: getV('phase-ann-title'),
            subtitle: getV('phase-ann-subtitle'),
            intro: getV('phase-ann-intro'),
            imageUrl: resolvedImg,
            highlights,
            roleTips,
            updatedAt: Date.now()
        };
    },

    async previewPhaseAnnouncementFromForm() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (typeof this.waitForMediaUpload === 'function') {
            await this.waitForMediaUpload('phase-ann-img-data');
        }
        const draft = this._readPhaseAnnouncementFormData(false);
        this._phaseAnnDraft = draft;
        const previewRole = document.getElementById('phase-ann-preview-role')?.value || 'CEO';
        if (typeof this.showPhaseAnnouncementModal === 'function') {
            this.showPhaseAnnouncementModal(false, draft, previewRole);
        }
    },

    async savePhaseAnnouncementFromForm(forceNewId = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (typeof this.waitForMediaUpload === 'function') {
            await this.waitForMediaUpload('phase-ann-img-data');
        }
        const payload = this._readPhaseAnnouncementFormData(forceNewId);
        if (!payload.title) {
            return this.notify("Escribe un título para el comunicado antes de guardar.", "warning");
        }
        if (this.acquireActionLock && !this.acquireActionLock('save-phase-ann', 1500)) return;
        const res = await state.saveConfigPatch({ phaseAnnouncement: payload });
        if (res && res.ok) {
            this._phaseAnnDraft = JSON.parse(JSON.stringify(res.data?.config?.phaseAnnouncement || payload));
            this.render();
            this.notify(
                forceNewId
                    ? "🔄 Comunicado guardado con nuevo ID: volverá a mostrarse 1 vez al alumnado."
                    : "✅ Comunicado de Fase guardado en el servidor.",
                "success"
            );
        } else {
            this.notify(`❌ Error al guardar comunicado: ${(res && res.error) || 'Error de servidor'}`, "error");
        }
    },

    renderAdminGamifAnnouncementSubTab() {
        const draft = this._getPhaseAnnDraft();
        const mode = ['off', 'test', 'all'].includes(draft.mode) ? draft.mode : 'off';
        const curImg = draft.imageUrl ? (this.getDirectDriveImageUrl ? this.getDirectDriveImageUrl(draft.imageUrl) : draft.imageUrl) : '';
        const hls = Array.isArray(draft.highlights) ? draft.highlights : [];
        const roleLabels = [
            { key: 'CEO', label: 'CEO / Dirección General' },
            { key: 'TECNICO', label: 'Técnico (I+D)' },
            { key: 'FINANZAS', label: 'Finanzas & ECO' },
            { key: 'MARKETING', label: 'Marketing & Marca' },
            { key: 'OPERACIONES_IA', label: 'Operaciones e IA' },
            { key: 'AUXILIAR', label: 'Auxiliar' }
        ];

        const hlRows = Array.from({ length: 6 }, (_, i) => {
            const h = hls[i] || { icon: '🚀', title: '', text: '', requiresFeature: '' };
            return `
            <div class="bg-slate-950/80 border border-slate-800 p-3 rounded grid grid-cols-1 lg:grid-cols-12 gap-2 items-center">
                <div class="lg:col-span-1">
                    <label for="phase-ann-hl-icon-${i}" class="text-[10px] text-slate-400 uppercase block">Icono</label>
                    <input type="text" id="phase-ann-hl-icon-${i}" value="${this.escapeAttr(h.icon || '🚀')}" maxlength="6" class="min-h-[44px] w-full bg-black border border-slate-700 text-center text-base p-1 text-white">
                </div>
                <div class="lg:col-span-3">
                    <label for="phase-ann-hl-title-${i}" class="text-[10px] text-slate-400 uppercase block">Título tarjeta ${i + 1}</label>
                    <input type="text" id="phase-ann-hl-title-${i}" value="${this.escapeAttr(h.title || '')}" placeholder="Ej. Liga Aeroespacial..." class="min-h-[44px] w-full bg-black border border-slate-700 px-2.5 py-1 text-xs text-white">
                </div>
                <div class="lg:col-span-5">
                    <label for="phase-ann-hl-text-${i}" class="text-[10px] text-slate-400 uppercase block">Descripción</label>
                    <input type="text" id="phase-ann-hl-text-${i}" value="${this.escapeAttr(h.text || '')}" placeholder="Texto breve para el alumnado..." class="min-h-[44px] w-full bg-black border border-slate-700 px-2.5 py-1 text-xs text-slate-200">
                </div>
                <div class="lg:col-span-3">
                    <label for="phase-ann-hl-req-${i}" class="text-[10px] text-slate-400 uppercase block">Visibilidad</label>
                    <select id="phase-ann-hl-req-${i}" class="min-h-[44px] w-full bg-black border border-slate-700 px-2 py-1 text-xs text-amber-300 font-mono">
                        <option value="" ${!h.requiresFeature ? 'selected' : ''}>Mostrar siempre</option>
                        <option value="medals" ${h.requiresFeature === 'medals' ? 'selected' : ''}>Solo si Medallas activo</option>
                        <option value="cards" ${h.requiresFeature === 'cards' ? 'selected' : ''}>Solo si Cartas activo</option>
                        <option value="league" ${h.requiresFeature === 'league' ? 'selected' : ''}>Solo si Liga activo</option>
                        <option value="brent" ${h.requiresFeature === 'brent' ? 'selected' : ''}>Solo si Brent activo</option>
                    </select>
                </div>
            </div>`;
        }).join('');

        return `
        <div class="terminal-border bg-mars-card p-5 space-y-5 border-t-4 border-t-mars-magenta">
            <div class="flex flex-wrap justify-between items-start gap-3 border-b border-mars-border pb-4">
                <div>
                    <h3 class="text-base font-orbitron font-black text-white uppercase flex items-center gap-2">${marsIcon('megaphone', 'w-4 h-4 shrink-0')}<span>Comunicado de Novedades de Fase</span></h3>
                    <p class="text-xs text-slate-300 mt-1">Modal de bienvenida que aparece <strong>1 sola vez</strong> al entrar cada alumno. Oculta automáticamente las tarjetas cuyos interruptores sigan apagados.</p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="ui.setPhaseAnnouncementMode('off')" class="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black uppercase border rounded-sm ${mode === 'off' ? 'bg-slate-200 text-black border-white' : 'bg-slate-900 text-slate-300 border-slate-700'}">${typeof marsDot === 'function' ? marsDot('slate') : ''}<span>Apagado</span></button>
                    <button type="button" onclick="ui.setPhaseAnnouncementMode('test')" class="min-h-[44px] px-3.5 py-2 text-xs font-black uppercase border rounded-sm inline-flex items-center gap-1 ${mode === 'test' ? 'bg-amber-400 text-black border-amber-300' : 'bg-slate-900 text-amber-300 border-slate-700'}">${marsIcon('flask', 'w-4 h-4 shrink-0')}<span>Solo TEST</span></button>
                    <button type="button" onclick="ui.setPhaseAnnouncementMode('all')" class="min-h-[44px] px-3.5 py-2 text-xs font-black uppercase border rounded-sm inline-flex items-center gap-1 ${mode === 'all' ? 'bg-mars-green text-black border-mars-green' : 'bg-slate-900 text-emerald-300 border-slate-700'}">${marsIcon('rocket', 'w-4 h-4 shrink-0')}<span>Activo A–F</span></button>
                </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-950/70 border border-slate-800 p-3 rounded">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="text-xs font-mono text-mars-cyan font-bold uppercase">Plantillas rápidas:</span>
                    <select id="phase-ann-preset-select" aria-label="Seleccionar plantilla de fase" class="min-h-[44px] bg-black border border-slate-700 px-3 py-1.5 text-xs text-white font-mono">
                        <option value="II" ${draft.phase === 'II' ? 'selected' : ''}>Fase II — Prototipado, Vuelos y Liga</option>
                        <option value="III" ${draft.phase === 'III' ? 'selected' : ''}>Fase III — Producción, Taller y B2B</option>
                        <option value="IV" ${draft.phase === 'IV' ? 'selected' : ''}>Fase IV — Validación y Finalistas</option>
                        <option value="V" ${draft.phase === 'V' ? 'selected' : ''}>Fase V — Gran Concurso Final</option>
                    </select>
                    <button type="button" onclick="ui.loadPhaseAnnouncementPreset()" class="min-h-[44px] px-4 py-2 bg-mars-cyan/20 border border-mars-cyan text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-black uppercase rounded-sm transition-colors inline-flex items-center gap-1">${marsIcon('zap', 'w-4 h-4 shrink-0')}<span>Cargar plantilla</span></button>
                </div>
                <span class="text-[11px] font-mono text-slate-400">ID activo: ${this.escapeHTML(draft.id || 'Nuevo')}</span>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-4 gap-3">
                <div>
                    <label for="phase-ann-phase" class="text-xs text-slate-300 uppercase font-bold block mb-1">Fase</label>
                    <select id="phase-ann-phase" class="min-h-[44px] w-full bg-black border border-slate-700 p-2 text-xs text-white font-mono">
                        ${['I', 'II', 'III', 'IV', 'V'].map(p => `<option value="${p}" ${draft.phase === p ? 'selected' : ''}>Fase ${p}</option>`).join('')}
                    </select>
                </div>
                <div class="lg:col-span-3">
                    <label for="phase-ann-title" class="text-xs text-slate-300 uppercase font-bold block mb-1">Título del comunicado</label>
                    <input type="text" id="phase-ann-title" value="${this.escapeAttr(draft.title || '')}" class="min-h-[44px] w-full bg-black border border-slate-700 p-2 text-xs text-white font-bold">
                </div>
                <div class="col-span-full">
                    <label for="phase-ann-subtitle" class="text-xs text-slate-300 uppercase font-bold block mb-1">Subtítulo breve</label>
                    <input type="text" id="phase-ann-subtitle" value="${this.escapeAttr(draft.subtitle || '')}" class="min-h-[44px] w-full bg-black border border-slate-700 p-2 text-xs text-amber-300">
                </div>
                <div class="col-span-full">
                    <label for="phase-ann-intro" class="text-xs text-slate-300 uppercase font-bold block mb-1">Mensaje introductorio</label>
                    <textarea id="phase-ann-intro" rows="3" class="w-full bg-black border border-slate-700 p-2.5 text-xs text-slate-200">${this.escapeHTML(draft.intro || '')}</textarea>
                </div>
            </div>

            <div class="bg-slate-950/70 border border-slate-800 p-3 rounded space-y-2">
                <span class="text-xs text-amber-300 uppercase font-bold flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('image', 'w-4 h-4 shrink-0') : ''}<span>Imagen opcional de cabecera</span></span>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <input aria-label="Seleccionar archivo de imagen" type="file" accept="image/*" onchange="ui.processNanoBananaImageFile(this, 'phase-ann-img-data', 'phase-ann-img-preview', 'phase-ann-img-url')" class="min-h-[44px] w-full text-xs text-slate-300 bg-black border border-slate-700 p-2 file:mr-2 file:py-1.5 file:px-3 file:border-0 file:text-xs file:font-black file:uppercase file:bg-amber-400 file:text-black cursor-pointer">
                    <div class="flex gap-2">
                        <input aria-label="Enlace URL de imagen del anuncio de fase" type="url" id="phase-ann-img-url" value="${this.escapeAttr(draft.imageUrl && !String(draft.imageUrl).startsWith('data:') ? draft.imageUrl : '')}" oninput="ui.previewNanoBananaUrl(this.value, 'phase-ann-img-preview')" placeholder="https://... o /api/media/..." class="min-h-[44px] flex-1 bg-black border border-slate-700 p-2 text-xs text-white font-mono">
                        ${curImg ? `<button type="button" onclick="ui.clearPhaseAnnouncementImage()" class="min-h-[44px] px-3 bg-red-950/70 border border-mars-magenta/60 text-red-300 text-xs font-bold uppercase">Quitar</button>` : ''}
                    </div>
                </div>
                <input type="hidden" id="phase-ann-img-data" value="${this.escapeAttr(draft.imageUrl && String(draft.imageUrl).startsWith('data:') ? draft.imageUrl : '')}">
                <div id="phase-ann-img-preview" class="${curImg ? '' : 'hidden'} bg-black p-2 border border-slate-700 rounded flex justify-center">
                    ${curImg ? `<img src="${this.escapeAttr(curImg)}" alt="Cabecera anuncio" class="max-h-36 object-contain">` : ''}
                </div>
            </div>

            <div class="space-y-2">
                <h4 class="text-xs font-orbitron font-bold text-mars-cyan uppercase flex items-center gap-1">${marsIcon('star', 'w-4 h-4 shrink-0')}<span>Tarjetas de Novedades (máx. 6)</span></h4>
                ${hlRows}
            </div>

            <div class="space-y-2">
                <h4 class="text-xs font-orbitron font-bold text-emerald-300 uppercase flex items-center gap-1">${marsIcon('target', 'w-4 h-4 shrink-0')}<span>Guiño final personalizado por rol</span></h4>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    ${roleLabels.map(r => `
                    <div class="bg-slate-950/70 border border-slate-800 p-2.5 rounded">
                        <label for="phase-ann-tip-${r.key}" class="text-[11px] font-mono text-emerald-300 uppercase font-bold block mb-1">${r.label}</label>
                        <input type="text" id="phase-ann-tip-${r.key}" value="${this.escapeAttr(draft.roleTips?.[r.key] || '')}" class="min-h-[44px] w-full bg-black border border-slate-700 px-2.5 py-1 text-xs text-slate-200">
                    </div>`).join('')}
                </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-mars-border">
                <div class="flex flex-wrap items-center gap-2">
                    <select id="phase-ann-preview-role" aria-label="Rol para vista previa" class="min-h-[44px] bg-black border border-slate-700 px-2.5 py-1 text-xs text-slate-200 font-mono">
                        ${roleLabels.map(r => `<option value="${r.key}">Vista previa: ${r.label}</option>`).join('')}
                    </select>
                    <button type="button" onclick="ui.previewPhaseAnnouncementFromForm()" class="min-h-[44px] px-4 py-2 bg-slate-800 border border-slate-500 text-white hover:border-mars-cyan text-xs font-bold uppercase rounded-sm inline-flex items-center gap-1">${marsIcon('eye', 'w-4 h-4 shrink-0')}<span>Vista previa</span></button>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="ui.savePhaseAnnouncementFromForm(false)" class="min-h-[44px] px-5 py-2 bg-mars-cyan text-black hover:bg-white text-xs font-black uppercase rounded-sm inline-flex items-center gap-1">${marsIcon('save', 'w-4 h-4 shrink-0')}<span>Guardar Comunicado</span></button>
                    <button type="button" onclick="ui.savePhaseAnnouncementFromForm(true)" class="min-h-[44px] px-5 py-2 bg-mars-magenta text-white hover:bg-white hover:text-black text-xs font-black uppercase rounded-sm inline-flex items-center gap-1">${marsIcon('refresh', 'w-4 h-4 shrink-0')}<span>Guardar y Volver a Mostrar</span></button>
                </div>
            </div>
        </div>`;
    },

    _stockGuestsList: null,
    _stockGuestsLoading: false,
    _stockGuestsError: null,
    _stockGuestLastCreated: null,

    renderStockGuestsAdminSection() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return '';
        if (this._stockGuestsList === null && !this._stockGuestsLoading && !this._stockGuestsError && typeof state.adminStockMarketAction === 'function') {
            this.loadStockGuestsAdmin();
        }
        const list = Array.isArray(this._stockGuestsList) ? this._stockGuestsList : [];
        const last = this._stockGuestLastCreated;
        const lastBanner = (last && last.code && last.plainPin) ? `
        <div id="stock-guest-created-banner" class="rounded-lg border border-emerald-400/70 bg-emerald-950/50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-sans">
            <div class="text-emerald-200">
                <span class="inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('key', 'w-4 h-4 shrink-0') : ''}<strong>Credenciales listas para ${this.escapeHTML(last.alias || last.code)}:</strong></span>
                Código <strong class="font-mono text-white">${this.escapeHTML(last.code)}</strong> ·
                PIN <strong class="font-mono text-white">${this.escapeHTML(last.plainPin)}</strong>
                <span class="block text-emerald-300 mt-0.5">Guárdalo ahora: por seguridad el PIN no se vuelve a mostrar.</span>
            </div>
            <button type="button" onclick="ui.copyStockGuestCredentials('${this.escapeJsArg(last.code)}', '${this.escapeJsArg(last.plainPin)}')" class="min-h-[44px] px-3.5 py-2 rounded-lg bg-emerald-400 text-black hover:bg-white font-black text-xs uppercase shrink-0 inline-flex items-center gap-1">${marsIcon('clipboard-list', 'w-4 h-4 shrink-0')}<span>Copiar</span></button>
        </div>` : '';

        return `
        <section id="stock-guests-admin-panel" class="terminal-border bg-mars-card rounded-xl p-4 sm:p-5 space-y-4 border-t-4 border-t-mars-pink">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                <div>
                    <h4 class="font-orbitron text-xs sm:text-sm font-bold text-mars-pink-soft uppercase flex items-center gap-2">${marsIcon('users', 'w-4 h-4 shrink-0')}<span>Perfiles Invitados Externos (PROF-XXXX)</span></h4>
                    <p class="text-xs text-slate-300 font-sans mt-0.5">Para docentes o invitados externos: acceso único a <strong>Bolsa</strong> (Liga Claustro) y <strong>Órbita.</strong> Sin datos del alumnado ni impacto en precios.</p>
                </div>
                <button type="button" onclick="ui.loadStockGuestsAdmin(true)" class="min-h-[44px] px-3 rounded-lg bg-slate-900 border border-slate-700 hover:border-mars-cyan text-xs font-bold text-mars-cyan inline-flex items-center gap-1">${marsIcon('refresh', 'w-4 h-4 shrink-0')}<span>Actualizar lista</span></button>
            </div>

            ${lastBanner}

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end text-xs font-sans">
                <div class="space-y-1">
                    <label for="stock-guest-alias-input" class="block font-bold text-slate-200">Alias visible en Claustro (adulto)</label>
                    <input id="stock-guest-alias-input" type="text" maxlength="28" placeholder="Ej: Profe Lengua" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white">
                </div>
                <div class="space-y-1">
                    <label for="stock-guest-pin-input" class="block font-bold text-slate-200">PIN 4 dígitos (opcional)</label>
                    <input id="stock-guest-pin-input" type="text" inputmode="numeric" maxlength="4" placeholder="Auto si se deja vacío" class="w-full min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-950 text-white font-mono">
                </div>
                <button type="button" onclick="ui.handleCreateStockGuest()" class="min-h-[44px] px-4 py-2 rounded-lg bg-mars-cyan text-black hover:bg-white font-black text-xs uppercase transition-colors inline-flex items-center justify-center gap-1">${marsIcon('user-check', 'w-4 h-4 shrink-0')}<span>Crear invitado PROF</span></button>
            </div>

            ${this._stockGuestsLoading && list.length === 0 ? `
            <p class="text-xs text-slate-400 font-sans">Cargando invitados...</p>` : (this._stockGuestsError && list.length === 0 ? `
            <div id="stock-guests-error-box" class="bg-red-950/40 border border-red-500/60 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-sans">
                <span class="text-red-200 inline-flex items-center gap-1">${typeof marsIcon === 'function' ? marsIcon('alert-triangle', 'w-4 h-4 shrink-0') : ''}<span>${this.escapeHTML(this._stockGuestsError)}</span></span>
                <button type="button" onclick="ui.loadStockGuestsAdmin(true)" class="min-h-[44px] px-3 rounded-lg bg-slate-900 border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black font-bold inline-flex items-center gap-1">${marsIcon('refresh', 'w-4 h-4 shrink-0')}<span>Reintentar</span></button>
            </div>` : (list.length === 0 ? `
            <p class="text-xs text-slate-400 font-sans bg-slate-950/70 border border-slate-800 rounded-lg p-3">Todavía no hay perfiles invitados creados.</p>` : `
            <div class="bg-slate-950 border border-slate-800 rounded-xl overflow-x-auto max-h-[65dvh] overflow-y-auto">
                <table class="w-full text-left border-separate border-spacing-0 text-xs" style="min-width: 540px">
                    <thead class="sticky top-0 z-10 bg-slate-900 text-slate-300 font-mono uppercase">
                        <tr>
                            <th class="py-2.5 px-3 border-b border-slate-700">Código</th>
                            <th class="py-2.5 px-3 border-b border-slate-700">Alias</th>
                            <th class="py-2.5 px-3 border-b border-slate-700">Estado</th>
                            <th class="py-2.5 px-3 text-right border-b border-slate-700">Acciones</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-800">
                        ${list.map(g => {
                            const active = Boolean(g.active);
                            return `
                            <tr>
                                <td class="py-2.5 px-3 font-mono font-bold text-white border-b border-slate-800">${this.escapeHTML(g.code || '')}</td>
                                <td class="py-2.5 px-3 text-slate-200 border-b border-slate-800">${this.escapeHTML(g.alias || '')}</td>
                                <td class="py-2.5 px-3 border-b border-slate-800">
                                    <span class="px-2 py-0.5 rounded border text-[11px] font-bold ${active ? 'bg-emerald-950 border-emerald-500/60 text-emerald-300' : 'bg-red-950 border-red-500/60 text-red-300'}">${active ? 'Activo' : 'Revocado'}</span>
                                </td>
                                <td class="py-2.5 px-3 border-b border-slate-800">
                                    <div class="flex items-center justify-end gap-1.5">
                                        <button type="button" onclick="ui.handleToggleStockGuest('${this.escapeJsArg(g.id)}', ${active ? 'false' : 'true'})" class="min-h-[44px] px-2.5 rounded border text-xs font-bold whitespace-nowrap ${active ? 'border-amber-500/60 text-amber-300 hover:bg-amber-400 hover:text-black' : 'border-emerald-500/60 text-emerald-300 hover:bg-emerald-400 hover:text-black'}">${active ? 'Revocar' : 'Reactivar'}</button>
                                        <button type="button" onclick="ui.handleResetStockGuestPin('${this.escapeJsArg(g.id)}')" class="min-h-[44px] px-2.5 rounded border border-mars-cyan/60 text-mars-cyan hover:bg-mars-cyan hover:text-black text-xs font-bold whitespace-nowrap inline-flex items-center gap-1">${marsIcon('key', 'w-4 h-4 shrink-0')}<span>PIN</span></button>
                                        <button type="button" onclick="ui.handleDeleteStockGuest('${this.escapeJsArg(g.id)}')" class="min-h-[44px] px-2.5 rounded border border-mars-magenta/60 text-mars-magenta hover:bg-mars-magenta hover:text-white text-xs font-bold whitespace-nowrap">Borrar</button>
                                    </div>
                                </td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>`))}
        </section>`;
    },

    async loadStockGuestsAdmin(force = false) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        if (this._stockGuestsLoading) return;
        if (!force && this._stockGuestsList !== null) return;
        if (typeof state.adminStockMarketAction !== 'function') return;
        this._stockGuestsLoading = true;
        this._stockGuestsError = null;
        try {
            const res = await state.adminStockMarketAction('LIST_GUESTS', {});
            if (res && res.ok && Array.isArray(res.data?.guests)) {
                this._stockGuestsList = res.data.guests;
                this._stockGuestsError = null;
            } else {
                this._stockGuestsError = String(res?.error || 'No se pudo cargar la lista de invitados. Revisa tu conexión o sesión.');
            }
        } catch (e) {
            this._stockGuestsError = 'No se pudo cargar la lista de invitados. Revisa tu conexión o sesión.';
        } finally {
            this._stockGuestsLoading = false;
        }
        if (this.current === 'admin' && this.adminTab === 'gamif_stock') {
            this.render();
        }
    },

    async handleCreateStockGuest() {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess()) return;
        const aliasEl = document.getElementById('stock-guest-alias-input');
        const pinEl = document.getElementById('stock-guest-pin-input');
        const alias = String(aliasEl ? aliasEl.value : '').trim();
        const pin = String(pinEl ? pinEl.value : '').trim();
        if (alias.length < 2 || alias.length > 28) {
            return this.notify('El alias debe tener entre 2 y 28 caracteres.', 'warning');
        }
        if (pin !== '' && !/^\d{4}$/.test(pin)) {
            return this.notify('El PIN debe tener exactamente 4 dígitos o dejarse vacío.', 'warning');
        }
        if (this.acquireActionLock && !this.acquireActionLock('stock-guest-create', 800)) return;
        const res = await state.adminStockMarketAction('CREATE_GUEST', { alias, ...(pin ? { pin } : {}) });
        if (!res || !res.ok) {
            return this.notify(res?.error || 'No se pudo crear el perfil invitado.', 'error');
        }
        this._stockGuestsList = Array.isArray(res.data?.guests) ? res.data.guests : [];
        this._stockGuestLastCreated = {
            code: res.data?.guest?.code || '',
            alias: res.data?.guest?.alias || alias,
            plainPin: res.data?.plainPin || ''
        };
        if (aliasEl) aliasEl.value = '';
        if (pinEl) pinEl.value = '';
        this.notify(`✅ Invitado ${this._stockGuestLastCreated.code} creado.`, 'success');
        if (this.current === 'admin') this.render();
    },

    async handleToggleStockGuest(guestId, nextActive) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess() || !guestId) return;
        if (this.acquireActionLock && !this.acquireActionLock('stock-guest-toggle-' + guestId, 700)) return;
        const res = await state.adminStockMarketAction('TOGGLE_GUEST', { guestId, active: Boolean(nextActive) });
        if (!res || !res.ok) {
            return this.notify(res?.error || 'No se pudo actualizar el invitado.', 'error');
        }
        this._stockGuestsList = Array.isArray(res.data?.guests) ? res.data.guests : [];
        this.notify(nextActive ? 'Perfil invitado reactivado.' : 'Acceso revocado al instante.', 'info');
        if (this.current === 'admin') this.render();
    },

    async handleResetStockGuestPin(guestId) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess() || !guestId) return;
        if (this.acquireActionLock && !this.acquireActionLock('stock-guest-pin-' + guestId, 800)) return;
        const res = await state.adminStockMarketAction('RESET_GUEST_PIN', { guestId });
        if (!res || !res.ok) {
            return this.notify(res?.error || 'No se pudo regenerar el PIN.', 'error');
        }
        this._stockGuestsList = Array.isArray(res.data?.guests) ? res.data.guests : [];
        this._stockGuestLastCreated = {
            code: res.data?.guest?.code || '',
            alias: res.data?.guest?.alias || '',
            plainPin: res.data?.plainPin || ''
        };
        this.notify('🔑 Nuevo PIN generado. Las sesiones anteriores quedan cerradas.', 'success');
        if (this.current === 'admin') this.render();
    },

    handleDeleteStockGuest(guestId) {
        if (!this.checkCoordinatorAccess || !this.checkCoordinatorAccess() || !guestId) return;
        const run = async () => {
            if (this.acquireActionLock && !this.acquireActionLock('stock-guest-del-' + guestId, 800)) return;
            const res = await state.adminStockMarketAction('DELETE_GUEST', { guestId });
            if (!res || !res.ok) {
                return this.notify(res?.error || 'No se pudo eliminar el invitado.', 'error');
            }
            this._stockGuestsList = Array.isArray(res.data?.guests) ? res.data.guests : [];
            this.notify('Perfil invitado eliminado junto con sus órdenes pendientes.', 'info');
            if (this.current === 'admin') this.render();
        };
        if (typeof this.confirmAction === 'function') {
            this.confirmAction(
                'Eliminar perfil invitado',
                '¿Eliminar este perfil PROF-XXXX y su cartera de la Liga Claustro? Esta acción no se puede deshacer.',
                run,
                'Sí, eliminar',
                true
            );
        } else {
            run();
        }
    },

    async copyStockGuestCredentials(code, pin) {
        const txt = `Acceso Bolsa Escolar MARS-KET — Código: ${code} · PIN: ${pin}`;
        try {
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(txt);
                this.notify('📋 Credenciales copiadas al portapapeles.', 'success');
                return;
            }
        } catch (e) {}
        this.notify(txt, 'info');
    }
});

window.exportOfficialCatalogPDF = function() {
    if (typeof ui !== 'undefined' && ui.exportOfficialCatalogPDF) {
        return ui.exportOfficialCatalogPDF();
    }
};

window.exportOfficialCatalogCSV = function() {
    if (typeof ui !== 'undefined' && ui.exportOfficialCatalogCSV) {
        return ui.exportOfficialCatalogCSV();
    }
};

window.exportBadgePDF = function() {
  if (!state.user || (!state.user.role.startsWith('COORD') && state.user.role !== 'coordinador' && state.user.role !== 'DOCENTE')) {
    console.error('[SECURITY_VIOLATION] Intento de acceso no autorizado a credenciales.');
    if (typeof ui !== 'undefined' && ui.notify) ui.notify('Acceso denegado. Se requiere nivel de Coordinador.', 'error');
    throw new Error("SECURITY_EXCEPTION: Permisos de Coordinador requeridos");
  }
  return ui.printCredentialCards();
};

window.exportTeacherBadgesPDF = function() {
  if (!state.user || (!state.user.role.startsWith('COORD') && state.user.role !== 'coordinador')) {
    console.error('[SECURITY_VIOLATION] Intento de acceso no autorizado a exportTeacherBadgesPDF.');
    if (typeof ui !== 'undefined' && ui.notify) ui.notify('Acceso denegado. Se requiere nivel de Coordinador.', 'error');
    throw new Error("SECURITY_EXCEPTION: Permisos de Coordinador requeridos");
  }
  return ui.exportTeacherBadgesPDF();
};
